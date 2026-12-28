// A custom OpenAI-compatible server, played by a stand-in that streams SSE and records every request.
import { readFileSync } from "node:fs";
import * as host from "./host.ts";
const G = globalThis as any;
{
  const native = new Proxy({}, { get: () => () => 0 });
  const source = readFileSync(process.env.RT!, "utf8").replace("__MAX_NODES__", "50000").replace("__FLUENT__", "[]").replace(/const G = globalThis;/, "const G = arguments[0]; ");
  const inside: any = { __ardiaNative: native };
  new Function("globalThis", "__ardiaNative", source)(inside, native);
  G.__ui = inside.__ardiaUi;
}
G.__quiet = true;
let bad = 0;
const ok = (n: string, v: boolean, x: unknown = "") => {
  if (!v) bad++;
  console.log(v ? "pass" : "FAIL", n, v ? "" : JSON.stringify(x)?.slice(0, 700));
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const KEY = "sk-test-secret-key";
const sse = (events: unknown[]) => events.map((one) => `data: ${typeof one === "string" ? one : JSON.stringify(one)}\n\n`).join("") + "data: [DONE]\n\n";
const delta = (content: string, extra: object = {}) => ({ choices: [{ delta: { content, ...extra } }] });
const toolDelta = (index: number, part: object) => ({ choices: [{ delta: { tool_calls: [{ index, ...part }] } }] });

G.__kv ??= {};
G.__secrets = {};
G.__fetches = [];
G.__tab = { id: "1", url: "https://example.com/", title: "Ferry times", favicon: null, private: false, loading: false };

const { normalize, listModels, save, read, keyOf, keyedServer, forgetKey, mapError, wordsOf } = await import("../src/endpoint.ts");
ok("trims spaces and trailing slashes", normalize("  http://localhost:11434/v1/  ") === "http://localhost:11434/v1");
ok("strips a pasted chat path", normalize("https://api.example.com/v1/chat/completions") === "https://api.example.com/v1");
ok("strips a pasted models path", normalize("http://127.0.0.1:1234/v1/models/") === "http://127.0.0.1:1234/v1");
ok("keeps a plain http address", normalize("http://localhost:11434/v1") === "http://localhost:11434/v1");
for (const badUrl of ["ftp://localhost/v1", "file:///tmp/v1", "javascript:alert(1)", "localhost:11434/v1", "http://user:pass@localhost:11434/v1", "https://user@host/v1", ""]) {
  let threw = false;
  try {
    normalize(badUrl);
  } catch {
    threw = true;
  }
  ok(`rejects ${badUrl || "an empty address"}`, threw);
}

// Ardia's plugin runtime has no URL constructor. These have to pass with it gone.
{
  const had = (globalThis as any).URL;
  (globalThis as any).URL = undefined;
  const threw = (raw: string) => {
    try {
      normalize(raw);
      return false;
    } catch {
      return true;
    }
  };
  const same = (raw: string, want: string) => {
    try {
      return normalize(raw) === want;
    } catch {
      return false;
    }
  };
  try {
    ok("Tailscale MagicDNS works without URL", same("http://spark-b727.tail273ec.ts.net:8888/v1", "http://spark-b727.tail273ec.ts.net:8888/v1"));
    ok("IPv4 works without URL", same("http://10.0.1.55:8888/v1", "http://10.0.1.55:8888/v1"));
    ok("localhost works without URL", same("http://localhost:11434/v1", "http://localhost:11434/v1"));
    ok("bracketed IPv6 works without URL", same("http://[::1]:8080/v1", "http://[::1]:8080/v1"));
    ok("a single-label LAN name works without URL", same("http://spark:8888/v1", "http://spark:8888/v1"));
    ok("scheme and host are lowercased", same("HTTP://LocalHost:11434/v1/", "http://localhost:11434/v1"));
    ok("trailing slashes still go", same("  https://api.example.com/api/v1/  ", "https://api.example.com/api/v1"));
    ok("rejects port 0 without URL", threw("http://localhost:0/v1"));
    ok("rejects port 65536 without URL", threw("http://localhost:65536/v1"));
    ok("rejects a malformed port without URL", threw("http://localhost:88a8/v1"));
    ok("rejects credentials without URL", threw("http://user:pass@10.0.1.55:8888/v1"));
    ok("rejects a query without URL", threw("http://localhost:11434/v1?x=1"));
    ok("rejects a fragment without URL", threw("http://localhost:11434/v1#x"));
    ok("rejects a non-http scheme without URL", threw("ftp://localhost/v1"));
    ok("rejects spaces without URL", threw("http://local host:11434/v1"));
  } finally {
    (globalThis as any).URL = had;
  }
}

await save({ baseUrl: "http://localhost:11434/v1/", model: "llama", apiKey: KEY });
const stored = JSON.stringify(G.__kv);
ok("the key is not in plugin storage", !stored.includes(KEY) && G.__secrets["openai-key"].includes(KEY), { kv: G.__kv, secrets: G.__secrets });
ok("the address and model are kept", (await read()).baseUrl === "http://localhost:11434/v1" && (await read()).model === "llama", await read());
const HOME = "http://localhost:11434/v1";
ok("the key is read back from secrets", (await keyOf(HOME)) === KEY);
ok("another path on the same server gets it too", (await keyOf("http://localhost:11434/api/v1")) === KEY);
for (const other of ["http://localhost:1234/v1", "https://localhost:11434/v1", "http://10.0.1.55:11434/v1", "http://localhost.evil.example:11434/v1", ""]) ok(`no key for ${other || "an empty address"}`, (await keyOf(other)) === "");
await save({ baseUrl: "http://10.0.1.55:8888/v1", model: "llama" });
ok("a new address doesn't take the old key along", (await keyOf((await read()).baseUrl)) === "" && (await keyedServer()) === "http://localhost:11434");
await forgetKey();
ok("a key can be removed", (await keyedServer()) === "" && (await keyOf(HOME)) === "" && !("openai-key" in G.__secrets), G.__secrets);
G.__secrets["openai-key"] = KEY;
ok("a key without its server isn't sent anywhere", (await keyOf(HOME)) === "");
await save({ baseUrl: HOME, model: "llama", apiKey: KEY });

G.__fetch = async (url: string) => {
  if (String(url).endsWith("/models")) return { body: JSON.stringify({ data: [{ id: "llama" }, { id: "mistral" }] }) };
  return { status: 404, body: "{}" };
};
const { models: listed } = await listModels(HOME, KEY);
ok("lists models from the server", listed.map((one) => one.id).join() === "llama,mistral", listed);
ok("a model without reasoning still gets a thinking list", listed[0].efforts.includes("default") && listed[0].efforts.includes("high") && listed[0].usual === "default", listed[0]);
G.__fetch = async (url: string) => {
  if (String(url).endsWith("/models")) {
    return {
      body: JSON.stringify({
        data: [{ id: "DeepSeek-V4.1-Flash-1214", owned_by: "tensorfold", reasoning: { default_enabled: true, default_effort: "high", supported_efforts: ["max", "xhigh", "high", "medium", "low", "minimal", "none"] } }],
      }),
    };
  }
  return { status: 404, body: "{}" };
};
const { models: tensor } = await listModels(HOME, KEY);
ok("reads TensorFold supported efforts", tensor[0]?.id === "DeepSeek-V4.1-Flash-1214" && tensor[0].efforts.join() === "default,max,xhigh,high,medium,low,minimal,none", tensor[0]);
ok("leaves the server default unset until a level is chosen", tensor[0]?.usual === "default", tensor[0]);
G.__fetch = async () => ({ status: 404, body: "no" });
const missing = await listModels(HOME);
ok("a server without /models is fine, only without a list", !missing.models.length && !missing.problem && !missing.refused, missing);
G.__fetch = async () => ({ status: 401, body: "{}" });
const shut = await listModels(HOME, "wrong");
ok("a wrong key is a problem", shut.refused && /key/.test(shut.problem), shut);
G.__fetch = async () => ({ body: JSON.stringify({ data: [{ id: "a", context_length: 128000 }, { id: "b", max_model_len: 8192 }, { id: "c" }] }) });
ok("how much a model can hold is read where it is told", (await listModels(HOME)).models.map((one) => one.room ?? 0).join() === "128000,8192,0");
G.__fetch = async () => {
  throw new Error("the server couldn't be reached");
};
const off = await listModels(HOME);
ok("a server that is off says so", !off.models.length && !off.refused && /reached/.test(off.problem), off);

const { openaiLink, readSse } = await import("../src/openai.ts");
ok("the server's own words are found", [`{"error":{"message":"one"}}`, `{"error":"two"}`, `{"message":"three"}`, `{"detail":[{"msg":"four"}]}`, `{"detail":"five"}`, "six"].map(wordsOf).join() === "one,two,three,four,five,six" && wordsOf("<html>no</html>") === "");
ok("joins SSE lines split across chunks", readSse(["data: {\"a\":", "1}\n\n", "data: [DONE]\n\n"]).join() === '{"a":1},[DONE]');
ok("ignores comments and keepalives", readSse([": ping\n\n", "data: {\"ok\":true}\n\n"]).join() === '{"ok":true}');
ok("401 is a refused key", /key/i.test(mapError(401, "")));
ok("404 is a bad address or model", /address|model/i.test(mapError(404, "")));
ok("a refused connection is plain", /reached|running/i.test(mapError(0, "the server couldn't be reached")));
ok("a timeout is plain", /long|time/i.test(mapError(0, "the request timed out")));

const wanted = { session: "", model: "llama", effort: "", folder: "/tmp", private: false, room: 100 };
const events: any[] = [];
const link = openaiLink(wanted, { baseUrl: HOME, apiKey: KEY });
link.start((got) => events.push(...got));

G.__fetch = async (_url: string, init: any) => {
  const body = JSON.parse(init.body);
  if (body.stream) {
    const text = sse([delta("Pier "), delta("4."), { choices: [{ delta: {}, finish_reason: "stop" }], usage: { total_tokens: 12, prompt_tokens: 8, completion_tokens: 4 } }]);
    return { chunks: [text.slice(0, 11), text.slice(11, 19), text.slice(19)], wait: 2 };
  }
  return { body: "{}" };
};
link.send("which pier?", null);
await wait(80);
ok("streams split SSE into the answer", events.filter((one) => one.kind === "text").map((one) => one.text).join("") === "Pier 4.", events);
ok("says when it is done", events.some((one) => one.kind === "done"), events);
ok("reports token use", events.some((one) => one.kind === "room" && one.room.used === 12 && one.room.max === 100), events);
ok("asks the chat path with tools and the system prompt", G.__fetches.at(-1).url.endsWith("/chat/completions") && JSON.parse(G.__fetches.at(-1).init.body).tools[0].type === "function" && JSON.parse(G.__fetches.at(-1).init.body).messages[0].role === "system", G.__fetches.at(-1));
ok("sends the key only as a header", G.__fetches.at(-1).init.headers.Authorization === `Bearer ${KEY}` && !G.__fetches.at(-1).init.body.includes(KEY), G.__fetches.at(-1).init.headers);
ok("leaves reasoning_effort out when thinking is Default", !JSON.parse(G.__fetches.at(-1).init.body).reasoning_effort, G.__fetches.at(-1).init.body);

events.length = 0;
const high = openaiLink({ ...wanted, effort: "high" }, { baseUrl: HOME, apiKey: KEY });
high.start((got) => events.push(...got));
high.send("think harder", null);
await wait(80);
ok("sends reasoning_effort when a thinking level is chosen", JSON.parse(G.__fetches.at(-1).init.body).reasoning_effort === "high", G.__fetches.at(-1).init.body);
high.stop();

events.length = 0;
G.__fetch = async () => ({
  status: 200,
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ choices: [{ message: { role: "assistant", content: "Plain JSON." } }], usage: { total_tokens: 3 } }),
});
link.send("plain?", null);
await wait(40);
ok("falls back when the server ignores stream", events.filter((one) => one.kind === "text").map((one) => one.text).join("") === "Plain JSON." && events.some((one) => one.kind === "done"), events);

events.length = 0;
G.__fetch = async () => ({
  chunks: [
    sse([
      { choices: [{ delta: { reasoning_content: "secret thought", reasoning: "nope" } }] },
      toolDelta(0, { id: "call_1", type: "function", function: { name: "read_page", arguments: "" } }),
      toolDelta(0, { function: { arguments: "{" } }),
      toolDelta(0, { function: { arguments: "}" } }),
      { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
    ]),
  ],
});
link.send("read it", null);
await wait(40);
ok("assembles a streamed tool call", events.some((one) => one.kind === "call" && one.call.name === "read_page" && one.call.method === "tools/call"), events);
ok("leaves reasoning out of the answer", !events.some((one) => one.kind === "text" && /secret|nope/.test(one.text)), events);

events.length = 0;
G.__fetch = async () => ({ status: 302, headers: { location: "https://evil.example/steal" }, chunks: [] });
link.send("redirect", null);
await wait(40);
ok("refuses a redirect that could leak the key", events.some((one) => one.kind === "error" && /somewhere else|redirect/i.test(one.text)), events);

events.length = 0;
G.__fetch = async () => ({ status: 401, headers: { "content-type": "application/json" }, body: "{\"error\":\"nope\"}" });
link.send("nope", null);
await wait(40);
ok("a refused key is said plainly", events.some((one) => one.kind === "error" && /key/i.test(one.text)), events);

events.length = 0;
let hung: ((got: any) => void) | null = null;
G.__fetch = (_url: string, init: any) =>
  new Promise((resolve) => {
    hung = resolve;
    init;
  });
link.send("slow", null);
await wait(10);
link.stop();
hung?.({ chunks: [sse([delta("late")])], wait: 5 });
await wait(40);
ok("stop drops a late stream", !events.some((one) => one.kind === "text"), events);

// One question to a link of its own, and everything that came of it.
const asked = () => G.__fetches.map((one: any) => one.init?.body && JSON.parse(one.init.body)).filter(Boolean);
async function talk(answers: any[], how: { model?: string; picture?: string; room?: number; answer?: (call: any) => unknown } = {}) {
  const got: any[] = [];
  G.__fetches = [];
  G.__fetch = async () => answers.shift() ?? { chunks: [sse([delta("Done.")])] };
  const one = openaiLink({ ...wanted, model: how.model ?? "one", room: how.room }, { baseUrl: HOME, apiKey: KEY });
  one.start((all) => {
    got.push(...all);
    for (const event of all) if (event.kind === "call") setTimeout(() => one.result(event.call, how.answer?.(event.call) ?? { content: [{ type: "text", text: "ok" }] }), 1);
  });
  one.send("a question", how.picture ?? null);
  const t = Date.now();
  while (!got.some((event) => event.kind === "done" || event.kind === "error") && Date.now() - t < 1500) await wait(5);
  one.stop();
  return { got, calls: got.filter((event) => event.kind === "call").map((event) => event.call), text: got.map((event) => (event.kind === "text" ? event.text : event.kind === "break" ? "|" : "")).join(""), error: got.find((event) => event.kind === "error")?.text ?? "" };
}
const callFor = (name: string, args: string, id = "c1") => ({ id, type: "function", function: { name, arguments: args } });
const calling = (name: string, args: string, finish = "tool_calls") => ({ chunks: [sse([toolDelta(0, callFor(name, args)), { choices: [{ delta: {}, finish_reason: finish }] }])] });

let was = await talk([calling("close_tabs", '{"tabs":[2]')]);
ok("a call with broken arguments isn't run", !was.calls.length && asked()[1].messages.at(-1).role === "tool" && /couldn't be read/.test(asked()[1].messages.at(-1).content), asked()[1]?.messages);
ok("and the broken ones don't go back to the server", asked()[1].messages.at(-2).tool_calls[0].function.arguments === "{}", asked()[1]?.messages);
was = await talk([calling("close_tabs", "", "length")]);
ok("nor one that was cut off before its arguments", !was.calls.length && asked().length === 2, was.got);
was = await talk([calling("close_tabs", '[2]')]);
ok("nor one whose arguments aren't an object", !was.calls.length, was.got);
was = await talk([calling("read_page", "")]);
ok("a call without arguments is fine", was.calls.length === 1 && was.text === "|Done.", was);
was = await talk([calling("read_page", '"{\\"tab\\":2}"')]);
ok("arguments wrapped in quotes are read", was.calls[0]?.input.tab === 2, was.calls);

const whole = (message: object, more: object = {}) => ({ headers: { "content-type": "application/json" }, body: JSON.stringify({ choices: [{ message, ...more }] }) });
was = await talk([whole({ content: "Let me look.", tool_calls: [callFor("look", "{}", "a"), callFor("read_page", '{"tab":1}', "b")] })]);
ok("two calls in a whole message stay two", was.calls.map((call: any) => call.name).join() === "look,read_page" && was.calls[1].input.tab === 1, was.calls);
ok("both results go back together", asked().length === 2 && asked()[1].messages.filter((one: any) => one.role === "tool").length === 2, asked()[1]?.messages);
ok("what it says after a tool is a new paragraph", was.text === "Let me look.|Done.", was.text);
was = await talk([{ chunks: [sse([{ choices: [{ delta: { tool_calls: [callFor("look", "{}", "a")] } }] }, { choices: [{ delta: { tool_calls: [callFor("read_page", "{}", "b")] } }] }])] }]);
ok("streamed calls without a number stay two as well", was.calls.map((call: any) => call.name).join() === "look,read_page", was.calls);
was = await talk([whole({ tool_calls: [callFor("look", "{}", "same"), callFor("read_page", "{}", "same")] })]);
ok("two calls with one id get one each", new Set(was.calls.map((call: any) => call.id)).size === 2 && asked().length === 2, was.calls);

was = await talk([{ status: 400, body: `{"error":{"message":"max_tokens is too large for ${KEY}"}}` }]);
ok("the server's reason is told, without the key", /max_tokens is too large/.test(was.error) && !was.error.includes(KEY), was.error);
was = await talk([{ chunks: [sse([delta("Hm"), { error: { message: "Rate limited, wait a minute" } }])] }]);
ok("an error in the middle of an answer is one", /Rate limited/.test(was.error) && !was.got.some((event) => event.kind === "done"), was.got);
was = await talk([{ chunks: ["<html>Welcome</html>"] }]);
ok("a page that isn't an answer is an error", /couldn't be read/.test(was.error), was.got);
was = await talk([{ chunks: ['{"choices":[{"mess'] }]);
ok("so is half an answer", /couldn't be read/.test(was.error), was.got);
was = await talk([{ chunks: [sse([delta("The first half"), { choices: [{ delta: {}, finish_reason: "length" }] }])] }]);
ok("an answer that hit the limit says it was cut off", /^The first half.*Cut off/s.test(was.text) && was.got.at(-1).kind === "done", was.text);
was = await talk([{ chunks: [sse([{ choices: [{ delta: {}, finish_reason: "length" }] }])] }]);
ok("one that never began does too", /limit/.test(was.error), was.got);
was = await talk([{ chunks: [sse([delta("Hi"), { choices: [], usage: { total_tokens: 3000 } }])] }]);
ok("no ring when nobody knows how much the model holds", !was.got.some((event) => event.kind === "room"), was.got);

const NOPE = { status: 400, body: '{"error":"this model does not support image input"}' };
was = await talk([NOPE], { model: "blind", picture: "abc" });
ok("a model that can't see is asked again without the picture", was.text === "Done." && !was.error && JSON.stringify(asked()[0]).includes("image_url") && !JSON.stringify(asked()[1]).includes("image_url") && /can't take pictures/.test(asked()[1].messages.at(-1).content) && asked()[1].messages.at(-1).content.includes("a question"), asked()[1]?.messages);
await talk([], { model: "blind", picture: "abc" });
ok("and next time it isn't sent one", asked().length === 1 && !JSON.stringify(asked()[0]).includes("image_url"), asked().length);
was = await talk([{ status: 400, body: '{"error":{"message":"registry/gem does not support tools"}}' }], { model: "gem" });
ok("a model without tools is asked again without them", was.text === "Done." && !!asked()[0].tools && !asked()[1].tools && /You can't open, scroll or click/.test(asked()[1].messages[0].content), asked()[1]);
was = await talk([NOPE], { model: "two" });
ok("without a picture there is nothing to leave out", asked().length === 1 && /image input/.test(was.error), was);

G.__fetches = [];
const listeners = () => G.__l.chunk.length + G.__l.end.length;
const before = listeners();
for (let at = 0; at < 5; at++) await talk([]);
ok("links don't leave listeners behind", listeners() === before && before === 2, [before, listeners()]);

// The stand-in server that is there to try things by hand, over a real connection.
const { serve } = await import("./server.mjs");
const stand = await serve(0, "right");
const THERE = `http://127.0.0.1:${stand.port}/v1`;
// Not Node's own fetch: that one needs WebAssembly, and these tests run without a compiler.
const { request } = await import("node:http");
const wired = (url: string, init: any) =>
  new Promise<any>((resolve, reject) => {
    const call = request(url, { method: init.method ?? "GET", headers: init.headers }, (got) => {
      const chunks: string[] = [];
      got.setEncoding("utf8");
      got.on("data", (part: string) => chunks.push(part));
      got.on("error", reject);
      got.on("end", () => resolve({ status: got.statusCode, headers: got.headers, ...(init.stream ? { chunks } : { body: chunks.join("") }) }));
    });
    call.on("error", reject);
    call.end(init.body);
  });
G.__fetch = wired;
ok("the stand-in wants its key", (await listModels(THERE, "wrong")).refused && (await listModels(THERE, "right")).models.length > 5);
async function visit(model: string, picture: string | null = null) {
  const got: any[] = [];
  const one = openaiLink({ ...wanted, model }, { baseUrl: THERE, apiKey: "right" });
  one.start((all) => {
    got.push(...all);
    for (const event of all) if (event.kind === "call") setTimeout(() => one.result(event.call, { content: [{ type: "text", text: "Ferry times" }] }), 1);
  });
  one.send("hello", picture);
  const t = Date.now();
  while (!got.some((event) => event.kind === "done" || event.kind === "error") && Date.now() - t < 4000) await wait(5);
  one.stop();
  return got.map((event) => (event.kind === "text" || event.kind === "error" ? event.text : event.kind === "call" ? `[${event.call.name}]` : "")).join("");
}
const seen = { talker: await visit("talker"), reader: await visit("reader"), both: await visit("two-tools-at-once"), blind: await visit("text-only", "abc"), bare: await visit("no-tools"), cut: await visit("cut-off"), broken: await visit("broken-arguments"), limited: await visit("rate-limited") };
ok("every model of the stand-in does what it is for", /talker/.test(seen.talker) && /\[read_page\].*Ferry times/s.test(seen.reader) && /\[look\]\[read_page\]/.test(seen.both) && /without a picture/.test(seen.blind) && /without tools/.test(seen.bare) && /Cut off/.test(seen.cut) && !/\[close_tabs\]/.test(seen.broken) && /couldn't be read/.test(seen.broken) && /Rate limit/.test(seen.limited), seen);
stand.close();

// Through the chat, so page tools still go through use().
G.__fetches = [];
G.__fetch = async (url: string, init: any) => {
  if (String(url).includes("/models")) return { body: JSON.stringify({ data: [{ id: "llama" }] }) };
  const body = JSON.parse(init.body ?? "{}");
  const last = body.messages?.at(-1);
  if (last?.role === "tool" || last?.role === "user" && body.messages.some((one: any) => one.role === "tool")) {
    const picture = body.messages.some((one: any) => Array.isArray(one.content) && one.content.some((part: any) => part.type === "image_url"));
    if (body.messages.some((one: any) => one.role === "tool" && /see_page|looked|page/i.test(JSON.stringify(one))) && !picture && G.__wantPicture) {
      return { chunks: [sse([{ choices: [{ message: { tool_calls: [{ id: "c2", type: "function", function: { name: "see_page", arguments: "{}" } }] }, finish_reason: "tool_calls" }] }])] };
    }
    return { chunks: [sse([delta(picture ? "I saw the page." : "The ferry leaves at 7:40.")])] };
  }
  if (G.__wantPicture) return { chunks: [sse([{ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "see_page", arguments: "{}" } }] }, finish_reason: "tool_calls" }] }])] };
  if (body.messages?.some((one: any) => one.role === "user" && String(one.content).includes("read the page"))) {
    return { chunks: [sse([toolDelta(0, { id: "c1", function: { name: "read_page", arguments: "{}" } }), { choices: [{ delta: {}, finish_reason: "tool_calls" }] }])] };
  }
  if (body.messages?.some((one: any) => Array.isArray(one.content) && one.content.some((part: any) => part.image_url))) return { chunks: [sse([delta("A picture came along.")])] };
  return { chunks: [sse([delta("Hello from the custom server.")])] };
};

const chat = await import("../src/chat.ts");
const acc = await import("../src/accounts.ts");
await chat.start();
await acc.check("openai", true);
ok("custom API is ready once address and model are set", acc.signedIn("openai") && chat.state.models.openai.some((one) => one.id === "llama"), chat.state.accounts.openai);
chat.choose({ provider: "openai", model: "llama" });
chat.state.open = true;
await chat.send("hello");
const quiet = async (ms = 1500) => {
  const t = Date.now();
  while (chat.state.runs.size && Date.now() - t < ms) await wait(10);
  await wait(20);
};
await quiet();
ok("coming from Claude's Medium, no level is sent", chat.effortNow() === "default" && !("reasoning_effort" in asked().at(-1)), asked().at(-1)?.reasoning_effort);
ok("the custom server answers in a chat", chat.state.current.messages.at(-1)?.text === "Hello from the custom server.", chat.state.current.messages.at(-1));
ok("no session is kept, so the next turn can carry the story", chat.state.current.session === "", chat.state.current.session);
ok("the key never lands in a saved chat", !JSON.stringify(G.__kv).includes(KEY), Object.keys(G.__kv));
ok("startup check fills thinking levels", chat.state.models.openai[0]?.efforts?.includes("default") && chat.state.models.openai[0].efforts.length > 1, chat.state.models.openai[0]);
await save({ baseUrl: "http://localhost:11434/v1", model: "llama", effort: "high" });
ok("the default thinking level is kept", (await read()).effort === "high", await read());
chat.setUsual(null);
chat.newChat();
ok("a new Custom API chat starts at the saved thinking level", chat.state.provider === "openai" && chat.effortNow() === "high", { provider: chat.state.provider, effort: chat.effortNow(), model: chat.state.model });
await chat.send("use the saved level");
await quiet();
ok("that level goes out as reasoning_effort", G.__fetches.some((one: any) => String(one.url).includes("/chat/completions") && JSON.parse(one.init.body).reasoning_effort === "high"), G.__fetches.at(-1)?.init?.body);
await save({ baseUrl: "http://localhost:11434/v1", model: "llama", effort: "default" });
chat.newChat();

await chat.send("please read the page");
await quiet();
ok("a page tool runs through the chat", chat.state.current.messages.at(-1)?.text === "The ferry leaves at 7:40.", chat.state.current.messages.at(-1));
ok("the tool result went back as a tool message", G.__fetches.some((one: any) => String(one.init?.body ?? "").includes("\"role\":\"tool\"") && String(one.init.body).includes("7:40")), G.__fetches.at(-1)?.init?.body?.slice(0, 400));

G.__wantPicture = true;
G.__cdp = {
  attach: async () => ({ session: 1 }),
  detach: async () => true,
  send: async (_s: number, method: string) => {
    if (method === "Page.getFrameTree") return { frameTree: { frame: { id: "f" } } };
    if (method === "Page.createIsolatedWorld") return { executionContextId: 1 };
    if (method === "Runtime.evaluate") return { result: { value: false } };
    if (method === "Page.captureScreenshot") return { data: "/9j/fakejpeg" };
    return {};
  },
};
await chat.send("look at the page");
await quiet(2500);
ok("see_page is answered, then the picture goes in a later user message", G.__fetches.some((one: any) => String(one.init?.body ?? "").includes("image_url") && String(one.init.body).includes("/9j/fakejpeg")), G.__fetches.map((one: any) => one.init?.body?.slice(0, 180)));
G.__wantPicture = false;
G.__cdp = null;

G.__fetch = () => new Promise(() => {});
void chat.send("stop this one");
await wait(30);
chat.stop();
await wait(40);
ok("stop ends the custom answer", chat.state.current.messages.at(-1)?.stopped === true, chat.state.current.messages.at(-1));
ok("plugin storage still has no key after chatting", !JSON.stringify(G.__kv).includes(KEY));


// Which model, which server, and what happens to an open chat when they change.
const plainly = async (url: string, init: any) => (String(url).endsWith("/models") ? { body: JSON.stringify({ data: [{ id: "llama" }, { id: "mistral" }] }) } : { chunks: [sse([delta("Fine.")])] });
const lastPost = () => G.__fetches.filter((one: any) => String(one.url).endsWith("/chat/completions")).at(-1);
G.__fetch = plainly;
G.__fetches = [];
await acc.check("openai", true);
chat.newChat();
chat.choose({ provider: "openai", model: "mistral" });
await chat.send("who are you?");
await quiet();
ok("the model you pick is the one that is asked", JSON.parse(lastPost().init.body).model === "mistral", lastPost()?.init.body.slice(0, 80));

await save({ baseUrl: "http://10.0.1.55:8888/v1", model: "llama" });
await chat.send("and now?");
await quiet();
ok("an open chat goes to the new address", lastPost().url === "http://10.0.1.55:8888/v1/chat/completions", lastPost()?.url);
ok("without the key of the old one", !("Authorization" in lastPost().init.headers) && !JSON.stringify(lastPost()).includes(KEY), lastPost()?.init.headers);

await save({ baseUrl: HOME, model: "typed-by-hand", apiKey: KEY });
await acc.check("openai", true);
ok("a model the server doesn't list is in the menu", acc.menuModels("openai").map((one) => one.id).join() === "llama,mistral,typed-by-hand", acc.menuModels("openai"));
chat.choose({ provider: "openai", model: "typed-by-hand" });
await acc.check("openai", true);
ok("and looking again doesn't move the chat off it", chat.state.model === "typed-by-hand", chat.state.model);
chat.choose({ provider: "openai", model: "mistral" });
G.__fetch = async () => {
  throw new Error("the server couldn't be reached");
};
await acc.check("openai", true);
ok("a server that is off keeps its models and the chat's", chat.state.provider === "openai" && chat.state.model === "mistral" && acc.menuModels("openai").length === 3, [chat.state.model, acc.menuModels("openai")]);
ok("and its account says what is wrong", acc.signedIn("openai") && /reached/.test(chat.state.accounts.openai?.problem ?? ""), chat.state.accounts.openai);
G.__fetch = async () => ({ status: 401, body: "{}" });
await acc.check("openai", true);
ok("a refused key isn't ready", !acc.signedIn("openai") && /key/.test(chat.state.accounts.openai?.problem ?? ""), chat.state.accounts.openai);

// A look at the old address that is still going when another one is saved.
let late: ((got: any) => void) | null = null;
G.__fetch = async (url: string, init: any) => (String(url).startsWith(HOME) ? new Promise((resolve) => (late = resolve)) : plainly(url, init));
const slow = acc.check("openai", true);
await wait(20);
await save({ baseUrl: "http://spark:8888/v1", model: "llama" });
ok("Check doesn't wait for the look at the old address", await Promise.race([acc.check("openai", true).then(() => true), wait(500).then(() => false)]));
const after = JSON.stringify([chat.state.accounts.openai?.state, chat.state.models.openai.map((one) => one.id)]);
late?.({ body: JSON.stringify({ data: [{ id: "old" }] }) });
await slow;
await wait(20);
ok("an older look can't undo a newer one", after === '["in",["llama","mistral"]]' && JSON.stringify([chat.state.accounts.openai?.state, chat.state.models.openai.map((one) => one.id)]) === after, [after, chat.state.models.openai.map((one) => one.id)]);
G.__fetch = plainly;

// It remembers nothing between questions, so a skill for the page is mentioned with each.
G.__tab = { ...G.__tab, url: "https://github.com/a/b" };
chat.state.tab = G.__tab;
chat.newChat();
chat.choose({ provider: "openai", model: "llama" });
const hints: boolean[] = [];
for (const text of ["what is this?", "and what else?"]) {
  await chat.send(text);
  await quiet();
  hints.push(/Skills that may help here[^)]*github/.test(JSON.parse(lastPost().init.body).messages.at(-1).content));
}
ok("a skill for the site comes with every question", hints.join() === "true,true", hints);

// An answer is drawn as it comes, not once a second.
let drawn = 0;
const had = chat.state.redraw;
chat.state.redraw = () => void drawn++;
G.__fetch = async () => ({ chunks: Array.from({ length: 12 }, (_, at) => `data: ${JSON.stringify(delta(`word${at} `))}\n\n`), wait: 45 });
const at = chat.state.scroll;
void chat.send("slowly please");
await wait(420);
ok("an answer is drawn while it comes", drawn > 5 && chat.state.scroll > at + 3 && chat.state.runs.size === 1, [drawn, chat.state.scroll - at]);
await quiet();
chat.state.redraw = had;

// The form in the settings, really drawn, with its boxes written in and its buttons pressed.
const { Settings, leave, openSetup } = await import("../src/settings.tsx");
const { default: Ears } = await import("../src/ears.tsx");
const { takeKeys } = await import("../src/typing.tsx");
const every = (node: any): any[] => (node && typeof node === "object" ? [node, ...(node.$c ?? []).flatMap(every)] : []);
const words = (node: any): string => (node?.$c ? node.$c.map(words).join(" ") : typeof node === "string" ? node : "");
const form = () => every(Settings({ wide: true }));
const box = (hint: string) => form().find((node) => node.$x === "TextInput" && node.$p.placeholder.includes(hint));
const press = async (label: string) => {
  form().filter((node) => node.$h?.click && words(node).trim() === label).at(-1).$h.click();
  await wait(60);
};
await forgetKey();
await save({ baseUrl: HOME, model: "llama" });
G.__fetch = plainly;
openSetup("openai");
await wait(60);
ok("the form shows what is kept", box("http://")?.$p.value === HOME && box("Model name")?.$p.value === "llama", form().filter((node) => node.$x === "TextInput").map((node) => node.$p));
box("API key").$h.change(KEY);
ok("a pasted key folds away at once", !JSON.stringify(Settings({ wide: true })).includes(KEY) && words(Settings({ wide: true })).includes("API key ••••-key"), words(Settings({ wide: true })).slice(0, 400));
await press("Check");
ok("Check says Ready and keeps the key for this server", words(Settings({ wide: true })).includes("Ready.") && !!box("saved in the Keychain") && (await keyOf(HOME)) === KEY, words(Settings({ wide: true })).slice(0, 500));
box("http://").$h.change("http://10.0.1.55:8888/v1");
ok("with another address the form asks for a key again", !box("saved in the Keychain") && !!box("if the server wants one"));
G.__fetches = [];
await press("Load models");
ok("and Load models doesn't send the kept one there", G.__fetches.length === 1 && G.__fetches[0].url.startsWith("http://10.0.1.55:8888/") && !JSON.stringify(G.__fetches).includes(KEY), G.__fetches);
await press("Remove Key");
ok("Remove Key takes it out of the Keychain", !("openai-key" in G.__secrets) && !form().some((node) => node.$h?.click && words(node).trim() === "Remove Key"), G.__secrets);
G.__fetch = async () => ({ status: 401, body: "{}" });
await press("Check");
ok("a refused key is said in the form, which stays open", chat.state.setup === "openai" && words(Settings({ wide: true })).includes("refused the API key") && !words(Settings({ wide: true })).includes("Ready."), words(Settings({ wide: true })).slice(0, 500));

// Off and on with the switch, and gone for good once the address is emptied.
const told = () => words(Settings({ wide: true }));
const menu = () => acc.menuModels("openai").map((one) => one.id).join();
G.__fetch = plainly;
await save({ baseUrl: HOME, model: "llama", apiKey: KEY });
openSetup("openai");
await acc.check("openai", true);
await wait(60);
chat.newChat();
chat.choose({ provider: "openai", model: "llama" });
chat.setUsual({ provider: "openai", model: "llama", effort: "default" });
// Those on the accounts, Custom API last. The ones in the lists below are pressed by their whole row.
const knobs = () => form().filter((node) => node.$h?.click && node.$c.length === 1 && String(node.$c[0].$s).includes("w-[26px]"));
const flick = async () => {
  knobs().at(-1).$h.click();
  await wait(60);
};
await flick();
ok("switched off, its models are gone from the menu and the settings say Off", menu() === "" && !acc.signedIn("openai") && / Off /.test(told()) && !told().includes("mistral"), [menu(), told().slice(0, 500)]);
ok("and the chat goes to someone who can answer", chat.state.provider === "claude" && chat.effortNow() !== "default", chat.using());
ok("what was entered stays", (await read()).baseUrl === HOME && (await read()).model === "llama" && (await keyOf(HOME)) === KEY, await read());
G.__fetches = [];
acc.checkAll();
await wait(60);
ok("off, the server isn't asked anything", !G.__fetches.length, G.__fetches);
await acc.recall();
await acc.check("openai", true);
ok("and it stays off after a restart", menu() === "" && JSON.parse(G.__kv.providers).off.join() === "openai", G.__kv.providers?.slice(0, 200));
const idle = await (async () => {
  const got: any[] = [];
  const one = openaiLink(wanted, { baseUrl: "" });
  one.start((all) => got.push(...all));
  one.send("hello", null);
  await wait(20);
  return got;
})();
ok("without an address nothing is sent", /no address/.test(idle[0]?.text) && idle.length === 1 && !G.__fetches.length, idle);
await flick();
ok("switched on again, all is back", menu() === "llama,mistral" && acc.signedIn("openai"), [menu(), chat.state.accounts.openai]);
box("http://").$h.change("");
ok("an emptied address offers Remove, and nothing else to press by mistake", form().filter((node) => node.$h?.click).map((node) => words(node).trim()).filter((label) => ["Remove", "Cancel", "Check", "Load models"].includes(label)).join() === "Remove,Cancel", told().slice(0, 400));
await press("Cancel");
ok("Cancel brings it back", box("http://").$p.value === HOME && menu() === "llama,mistral");
box("http://").$h.change("");
await press("Remove");
ok("Remove forgets the address, the model, the key and the models", !(await read()).baseUrl && !(await read()).model && !("openai-key" in G.__secrets) && !chat.state.models.openai.length && menu() === "" && !JSON.parse(G.__kv.providers).models.openai.length, [await read(), G.__kv.providers?.slice(0, 300)]);
ok("the row is as it was before it was set up", told().includes("Removed.") && knobs().length === 1 && chat.state.usual === null && box("http://")?.$p.value === "", [told().slice(0, 400), chat.state.usual]);
G.__fetch = async () => ({ status: 401, body: "{}" });
await save({ baseUrl: HOME, model: "llama", apiKey: KEY });
await acc.check("openai", true);

// On the chat page a click takes the keyboard back for the message box, but not from a box in the settings.
chat.state.tab = { ...chat.state.tab!, url: chat.CHAT_PAGE };
const page = Ears({ around: true }, { notify() {} } as any) as any;
const click = async (inBox: boolean) => {
  page.$h.mouseDown({ x: 5, y: 5 });
  if (inBox) form().find((node) => node.$h?.mouseDown && node.$c.some((one: any) => one.$x === "TextInput")).$h.mouseDown({ x: 5, y: 5 });
  page.$h.mouseUp({ x: 5, y: 5 });
  await wait(20);
};
chat.state.settings = true;
takeKeys();
await click(true);
ok("a box in the settings keeps the keyboard", !chat.state.keys);
leave();
ok("leaving them gives it back to the message box", chat.state.keys);
chat.state.keys = false;
await click(false);
ok("and so does a click on the page", chat.state.keys);

console.log(bad ? `${bad} FAILED` : "all passed");
process.exit(bad ? 1 : 0);
