// A server that speaks the OpenAI chat API: a local model, a gateway, or a box on the LAN.
// Page tools still go through the chat, the same way as for Claude and Codex.
import { close, fetch, chunk, end } from "ardia/net";
import { after, cancel } from "./after";
import { TOOLS } from "./claude";
import type { Call, StreamEvent } from "./claude";
import { mapError, wordsOf } from "./endpoint";
import type { Link, Wanted } from "./link";
import { READING, instructions } from "./prompt";
import { fields, many, words } from "./providers";

const TIMEOUT = 300_000;
const ROUNDS = 25;
// How long and how far an error is read, to find out why.
const GRUMBLE = 5_000;
const MOST = 20_000;

export type Config = { baseUrl: string; apiKey?: string };
export type Local = {
  start(emit: (events: StreamEvent[]) => void): void;
  send(text: string, picture: string | null): void;
  result(call: Call, result: unknown): void;
  stop(): void;
};

type Fields = { [key: string]: unknown };
// `pictures` go in front of the words, with `about` to say what they are.
type Said = { role: string; content: string | null; pictures?: string[]; about?: string; tool_calls?: unknown; tool_call_id?: string };
type Piece = { id: string; name: string; args: string };
type Reply = { status: number; headers: { [key: string]: string }; body?: string; id?: number };

class Sse {
  private rest = "";
  private data: string[] = [];

  push(chunk: string): string[] {
    this.rest += chunk;
    const lines = this.rest.split(/\r?\n/);
    this.rest = lines.pop() ?? "";
    return this.take(lines);
  }

  finish(): string[] {
    const last = this.rest;
    this.rest = "";
    const out = last ? this.take([last, ""]) : this.take([""]);
    return out;
  }

  private take(lines: string[]): string[] {
    const out: string[] = [];
    for (const line of lines) {
      if (!line) {
        if (this.data.length) {
          out.push(this.data.join("\n"));
          this.data = [];
        }
        continue;
      }
      if (line.startsWith(":")) continue;
      if (line.startsWith("data:")) this.data.push(line.slice(5).replace(/^ /, ""));
    }
    return out;
  }
}

export function readSse(chunks: string[]): string[] {
  const sse = new Sse();
  return [...chunks.flatMap((part) => sse.push(part)), ...sse.finish()];
}

// Ardia tells about every stream in one place. So one listener is enough, and each answer hears only its own.
type Ear = { chunk(data: string): void; end(error: string | null): void };
type Heard = { id: number; data: string } | { id: number; error: string | null };
const ears = new Map<number, Ear>();
let listening = false;
// What comes in before a request has told its number. Kept only while one is starting.
let starting = 0;
let early: Heard[] = [];

function pass(event: Heard): void {
  const ear = ears.get(event.id);
  if (!ear) {
    if (starting) early.push(event);
  } else if ("data" in event) ear.chunk(event.data);
  else {
    ears.delete(event.id);
    ear.end(event.error);
  }
}

function hush(id: number): void {
  ears.delete(id);
  close(id);
}

// `ready` sees the status first, and says who hears the rest. Nobody means it isn't wanted anymore.
async function stream(url: string, init: Fields, ready: (reply: Reply) => Ear | null): Promise<void> {
  if (!listening) {
    listening = true;
    chunk.on(pass);
    end.on(pass);
  }
  starting += 1;
  try {
    const reply: Reply = await fetch(url, { ...init, stream: true, timeoutMs: TIMEOUT });
    const ear = ready(reply);
    if (ear && reply.body) ear.chunk(reply.body);
    if (typeof reply.id !== "number") return ear?.end(null);
    if (!ear) return hush(reply.id);
    ears.set(reply.id, ear);
    const mine = early.filter((event) => event.id === reply.id);
    early = early.filter((event) => event.id !== reply.id);
    mine.forEach(pass);
  } finally {
    starting -= 1;
    if (!starting) early = [];
  }
}

const tools = TOOLS.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } }));

// What a model turned down once isn't sent to it again. Forgotten when Ardia closes, because a server can change.
type Part = "tools" | "pictures";
const refused = new Map<string, Set<Part>>();
const SIGNS: { [part in Part]: RegExp } = { pictures: /image|vision|multi-?modal|mmproj/i, tools: /\btools?\b|tool[_ -](use|call|choice)|function.?call/i };
const BLIND = "(There was a picture here, but this model can't take pictures. Go by the page's words, and say so if they don't answer it.)";

// Nothing at all is a tool without arguments. Anything that can't be read is null, and never the same as nothing: to close_tabs, nothing means all of them.
function argsOf(text: string): Fields | null {
  if (!text.trim()) return {};
  try {
    const first: unknown = JSON.parse(text);
    const value: unknown = typeof first === "string" ? JSON.parse(first) : first;
    if (value === null) return {};
    return typeof value === "object" && !Array.isArray(value) ? (value as Fields) : null;
  } catch {
    return null;
  }
}
const UNREAD = "Nothing was done: the arguments of this call couldn't be read. Send it again with its arguments as one complete JSON object.";

export function openaiLink({ model, effort, skills, room }: Wanted, { baseUrl, apiKey }: Config): Link & Local {
  const place = `${baseUrl} ${model}`;
  const without = refused.get(place) ?? new Set<Part>();
  let emit: (events: StreamEvent[]) => void = () => {};
  // Goes up with every question and every stop, so what still comes in for an older one is left alone.
  let turn = 0;
  let live: number | null = null;
  let rounds = 0;
  let messages: Said[] = [];
  const pending = new Set<string>();
  let shots: string[] = [];

  const headers = { "content-type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) };
  // A server can repeat what it was sent.
  const clean = (text: string): string => (apiKey ? text.split(apiKey).join("…") : text);

  function wire({ pictures, about, ...message }: Said): Fields {
    if (!pictures) return message;
    if (without.has("pictures")) return { ...message, content: [BLIND, message.content].filter(Boolean).join("\n\n") };
    return { ...message, content: [...pictures.map((url) => ({ type: "image_url", image_url: { url } })), { type: "text", text: [about, message.content].filter(Boolean).join("\n\n") }] };
  }

  function body(): string {
    const able = !without.has("tools");
    const system = `${able ? instructions("Custom API", skills) : READING}\n\nThe user picked your model in the chat: ${model}.`;
    return JSON.stringify({
      model,
      stream: true,
      stream_options: { include_usage: true },
      messages: [{ role: "system", content: system }, ...messages.map(wire)],
      ...(able ? { tools } : {}),
      ...(effort && effort !== "default" ? { reasoning_effort: effort } : {}),
    });
  }

  // Whether there is something to leave out, so that asking again makes sense.
  function drop(status: number, why: string): boolean {
    if (status < 400 || status === 401 || status === 403 || status === 429) return false;
    const can: { [part in Part]: boolean } = { pictures: messages.some((message) => message.pictures), tools: !messages.some((message) => message.tool_calls) };
    const part = (["pictures", "tools"] as const).find((one) => can[one] && !without.has(one) && SIGNS[one].test(why));
    if (!part) return false;
    refused.set(place, without.add(part));
    return true;
  }

  async function post(): Promise<void> {
    if (++rounds > ROUNDS) return emit([{ kind: "error", text: "The model kept using tools without finishing. Ask again with a shorter question." }]);
    await request();
  }

  async function request(): Promise<void> {
    if (!baseUrl) return emit([{ kind: "error", text: "Custom API has no address. Set it up in Settings, or pick another model." }]);
    const mine = turn;
    const over = () => mine !== turn;
    try {
      await stream(`${baseUrl}/chat/completions`, { method: "POST", headers, body: body() }, (reply) => {
        if (over()) return null;
        live = reply.id ?? null;
        return reply.status >= 200 && reply.status < 300 ? answer(over) : grumble(reply.status, over);
      });
    } catch (error) {
      if (!over()) emit([{ kind: "error", text: mapError(0, clean(error instanceof Error ? error.message : String(error))) }]);
    }
  }

  // An answer that isn't one. Its text says why, and comes in pieces too.
  function grumble(status: number, over: () => boolean): Ear {
    let text = "";
    let done = false;
    const tell = () => {
      if (done || over()) return;
      done = true;
      cancel(late);
      if (live !== null) hush(live);
      live = null;
      const why = clean(wordsOf(text));
      if (drop(status, why)) void request();
      else emit([{ kind: "error", text: mapError(status, why) }]);
    };
    const late = after(GRUMBLE, tell);
    return {
      chunk(data) {
        text += data;
        if (text.length > MOST) tell();
      },
      end() {
        live = null;
        tell();
      },
    };
  }

  function answer(over: () => boolean): Ear {
    const sse = new Sse();
    const pieces: Piece[] = [];
    let kind: "" | "stream" | "whole" = "";
    let raw = "";
    let said = "";
    let finish = "";
    let understood = false;
    let failed = false;

    const fail = (text: string) => {
      failed = true;
      if (live !== null) hush(live);
      live = null;
      emit([{ kind: "error", text }]);
    };

    function say(text: unknown): void {
      if (typeof text !== "string" || !text) return;
      // What it says after using a tool is a paragraph of its own.
      emit([...(!said && rounds > 1 ? [{ kind: "break" } as const] : []), { kind: "text", text }]);
      said += text;
    }

    // In a stream the pieces of a call share a number. A whole message has none, and some servers leave it out.
    function addCall(item: Fields, at?: number): void {
      const { id, index } = item;
      const last = pieces.length - 1;
      const other = typeof id === "string" && id !== "" && !!pieces[last]?.id && id !== pieces[last].id;
      const place = at ?? (typeof index === "number" ? index : other ? last + 1 : Math.max(0, last));
      const piece = (pieces[place] ??= { id: "", name: "", args: "" });
      if (typeof id === "string" && id) piece.id = id;
      const { name, arguments: args } = fields(item.function);
      if (typeof name === "string") piece.name += name;
      if (typeof args === "string") piece.args += args;
      else if (args !== undefined && args !== null) piece.args += JSON.stringify(args);
    }

    function payload(data: string): void {
      if (failed || over()) return;
      if (data.trim() === "[DONE]") return void (understood = true);
      let parsed: Fields;
      try {
        parsed = fields(JSON.parse(data));
      } catch {
        return;
      }
      if (parsed.error) return fail(mapError(0, clean(wordsOf(data))));
      understood ||= Array.isArray(parsed.choices);
      const usage = fields(parsed.usage);
      const count = (value: unknown) => (typeof value === "number" ? value : 0);
      const used = count(usage.total_tokens) || count(usage.prompt_tokens) + count(usage.completion_tokens);
      if (used && room) emit([{ kind: "room", room: { used, max: room, compact: 0 } }]);
      const choice = many(parsed.choices)[0];
      if (!choice) return;
      if (typeof choice.finish_reason === "string") finish = choice.finish_reason;
      const delta = fields(choice.delta);
      say(delta.content);
      for (const item of many(delta.tool_calls)) addCall(item);
      const message = fields(choice.message);
      say(message.content);
      const from = pieces.length;
      many(message.tool_calls).forEach((item, at) => addCall(item, from + at));
    }

    function callsNow(): boolean {
      const ready = pieces.filter((piece) => piece?.name);
      if (!ready.length) return false;
      const calls = ready.map((piece, at) => {
        const input = argsOf(piece.args);
        // Cut off before its arguments came, it only looks like a call without any.
        const cut = finish === "length" && at === ready.length - 1 && !piece.args.trim();
        const id = piece.id && ready.findIndex((other) => other.id === piece.id) === at ? piece.id : `call_${rounds}_${at}`;
        return { id, name: piece.name, input: cut ? null : input };
      });
      // Servers read these arguments again, so broken ones don't go back.
      messages.push({ role: "assistant", content: said || null, tool_calls: calls.map(({ id, name, input }) => ({ id, type: "function", function: { name, arguments: JSON.stringify(input ?? {}) } })) });
      const good = calls.flatMap(({ id, name, input }): StreamEvent[] => (input ? [{ kind: "call", call: { request: "", id, method: "tools/call", name, input } }] : []));
      for (const { id, input } of calls) {
        if (input) pending.add(id);
        else messages.push({ role: "tool", tool_call_id: id, content: UNREAD });
      }
      if (good.length) emit(good);
      else void post();
      return true;
    }

    function done(): void {
      if (kind === "whole") payload(raw);
      else for (const item of sse.finish()) payload(item);
      if (failed || over()) return;
      if (!understood) return fail("The server sent an answer that couldn't be read. Check the Base URL in Settings.");
      if (callsNow()) return;
      if (finish === "length" && !said) return fail("The server's limit was reached before the answer began. Give the model more room on the server, or lower Thinking.");
      if (finish === "length") say("\n\n*(Cut off here: the server's limit for one answer was reached.)*");
      if (finish === "content_filter") say(`${said ? "\n\n" : ""}*(The server held back the rest of this answer.)*`);
      emit([{ kind: "done", text: said }]);
    }

    return {
      chunk(data) {
        if (failed || over()) return;
        if (kind === "stream") return sse.push(data).forEach(payload);
        raw += data;
        const start = raw.trimStart();
        if (kind || !start) return;
        // A server that doesn't stream sends the whole answer as one piece of JSON.
        kind = start.startsWith("{") || start.startsWith("[") ? "whole" : "stream";
        if (kind === "stream") sse.push(start).forEach(payload);
      },
      end(error) {
        live = null;
        if (failed || over()) return;
        if (error) return emit([{ kind: "error", text: mapError(0, clean(error)) }]);
        done();
      },
    };
  }

  function quiet(): void {
    turn += 1;
    pending.clear();
    shots = [];
    if (live !== null) hush(live);
    live = null;
  }

  return {
    program: "",
    args: [],
    open: () => "",
    hear: () => [],
    ask: () => "",
    answer: () => "",
    start(next) {
      emit = next;
    },
    send(text, picture) {
      quiet();
      rounds = 0;
      messages = [{ role: "user", content: text, ...(picture ? { pictures: [`data:image/jpeg;base64,${picture}`], about: "(The picture is what the user sees on their screen now.)" } : {}) }];
      void post();
    },
    result(call, result) {
      if (!pending.delete(String(call.id))) return;
      const data = fields(result);
      const parts = many(data.content);
      const text = parts.flatMap((part) => (part.type === "text" && typeof part.text === "string" && part.text ? [part.text] : [])).join("\n");
      messages.push({ role: "tool", tool_call_id: String(call.id), content: text || (data.isError === true ? "That couldn't be done." : "Done.") });
      for (const part of parts) if (part.type === "image" && typeof part.data === "string" && part.data) shots.push(`data:${words(part.mimeType) || "image/jpeg"};base64,${part.data}`);
      if (pending.size) return;
      // Many servers refuse a picture in a tool result, so it comes right after.
      if (shots.length) messages.push({ role: "user", content: "", pictures: shots, about: "(This is the picture from see_page.)" });
      shots = [];
      void post();
    },
    stop: quiet,
  };
}
