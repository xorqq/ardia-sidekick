// Where a custom OpenAI-compatible server is, and which model to ask. The address and the model stay in plugin storage.
// The API key, if there is one, stays in the Keychain and never in storage, a chat, or a log. It is kept with the server it was
// entered for, and no other server is ever sent it.
import { fetch } from "ardia/net";
import { get as secretGet, remove as secretRemove, set as secretSet } from "ardia/secrets";
import { get, set } from "ardia/storage";
import { fields, openaiModels, words } from "./providers";
import type { Id, Model } from "./providers";

export const SECRET = "openai-key";
const PLACE = "openai";
const LOOKUP = 15_000;

export type Endpoint = { baseUrl: string; model: string; effort: string };

const BAD = "That isn't a web address. Use one that starts with http:// or https://.";
const SCHEME = "Use an address that starts with http:// or https://.";
const SECRET_IN = "Leave the user name and password out of the address.";
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4 = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const PATH = /^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/;

// What went wrong, in the server's own words where it gave some. Each kind of server puts them somewhere else.
export function wordsOf(body: string): string {
  try {
    const all = fields(JSON.parse(body));
    const { error, message, detail } = all;
    const first = Array.isArray(detail) ? fields(detail[0]).msg : detail;
    return [fields(error).message, error, message, first].map(words).find(Boolean) ?? "";
  } catch {
    return /^\s*</.test(body) ? "" : words(body);
  }
}

export function mapError(status: number, text: string): string {
  const said = text.trim().slice(0, 300);
  const quoted = said ? ` It said: ${said}` : "";
  // Not in its own words: some servers repeat a part of the key.
  if (status === 401 || status === 403) return "The server refused the API key. Check it in Settings.";
  if (status === 404) return `That address or model wasn't found. Check the Base URL and the model name in Settings.${quoted}`;
  if (status >= 300 && status < 400) return "The server tried to send this request somewhere else. Sidekick stopped so the key stays on this Mac.";
  if (/timed out|timeout/i.test(text)) return "The server took too long to answer. Try again.";
  if (/couldn't be reached|ECONNREFUSED|ENOTFOUND|fetch failed|network/i.test(text)) return "The server couldn't be reached. Check the address and that it's running.";
  if (status >= 500) return `The server had a problem answering. Try again in a moment.${quoted}`;
  return said ? `The server couldn't answer.${quoted}` : "The server couldn't answer.";
}

function portOf(raw: string): string {
  if (!/^\d{1,5}$/.test(raw)) throw new Error("That port isn't valid. Use a number from 1 to 65535.");
  const port = Number(raw);
  if (port < 1 || port > 65535) throw new Error("That port isn't valid. Use a number from 1 to 65535.");
  return String(port);
}

function ipv6Of(raw: string): string {
  const inner = raw.toLowerCase();
  if (!/^[0-9a-f:.]+$/.test(inner) || inner.includes(":::")) throw new Error(BAD);
  const halves = inner.split("::");
  if (halves.length > 2) throw new Error(BAD);
  const parts = halves.flatMap((half) => (half ? half.split(":") : []));
  if (parts.some((part) => part.includes(".") && !IPV4.test(part))) throw new Error(BAD);
  if (parts.some((part) => !part.includes(".") && !/^[0-9a-f]{1,4}$/.test(part))) throw new Error(BAD);
  const extra = parts.some((part) => part.includes(".")) ? 1 : 0;
  if (halves.length === 1 ? parts.length + extra !== 8 : parts.length + extra > 7) throw new Error(BAD);
  return `[${inner}]`;
}

function hostOf(raw: string): string {
  if (raw.startsWith("[")) {
    if (!raw.endsWith("]")) throw new Error(BAD);
    return ipv6Of(raw.slice(1, -1));
  }
  const host = raw.toLowerCase();
  if (IPV4.test(host)) return host;
  if (host.split(".").every((label) => LABEL.test(label))) return host;
  throw new Error(BAD);
}

// Ardia's plugin runtime has no URL constructor, so this reads the address itself.
export function normalize(raw: string): string {
  const text = raw.trim();
  if (!text || /[\s\p{Cc}]/u.test(text)) throw new Error(BAD);
  if (text.includes("?") || text.includes("#")) throw new Error("Leave the query and the fragment out of the address.");
  let cleaned = text.replace(/\/+$/, "");
  cleaned = cleaned.replace(/\/chat\/completions$/i, "").replace(/\/models$/i, "").replace(/\/+$/, "");
  const parts = /^(https?):\/\/([^/]+)(\/.*)?$/i.exec(cleaned);
  if (!parts) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(cleaned)) throw new Error(SCHEME);
    throw new Error(BAD);
  }
  const authority = parts[2];
  if (authority.includes("@")) throw new Error(SECRET_IN);
  let host = authority;
  let port = "";
  if (authority.startsWith("[")) {
    const close = authority.indexOf("]");
    if (close < 0) throw new Error(BAD);
    host = authority.slice(0, close + 1);
    const rest = authority.slice(close + 1);
    if (rest) {
      if (!rest.startsWith(":")) throw new Error(BAD);
      port = portOf(rest.slice(1));
    }
  } else {
    const cut = authority.lastIndexOf(":");
    if (cut >= 0) {
      host = authority.slice(0, cut);
      port = portOf(authority.slice(cut + 1));
    }
  }
  const path = (parts[3] ?? "").replace(/\/+$/, "");
  if (path && path !== "/" && !PATH.test(path)) throw new Error(BAD);
  return `${parts[1].toLowerCase()}://${hostOf(host)}${port ? `:${port}` : ""}${path === "/" ? "" : path}`;
}

// The server alone, without the path. Empty for something that isn't an address.
export function serverOf(raw: string): string {
  try {
    return /^https?:\/\/[^/]+/.exec(normalize(raw))?.[0] ?? "";
  } catch {
    return "";
  }
}

const NOTHING: Endpoint = { baseUrl: "", model: "", effort: "default" };
let known: Endpoint = NOTHING;
// Set up, whether it is turned on or not.
export const isSaved = (): boolean => known.baseUrl !== "" && known.model !== "";
export const knownEffort = (): string => known.effort || "default";

// Every company names its levels alike, but not every server knows them. So who comes to the custom one starts at the level kept for it.
export const carried = (from: Id, to: Id, effort: string): string => (to === "openai" && from !== "openai" ? knownEffort() : effort);

// A chat that is open goes by the address and the key it started with. This tells it that they aren't the same anymore.
let changes = 0;
export const revision = (): number => changes;

// What is written depends on what is there, so one waits for the other.
let writing: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const mine = writing.then(job);
  writing = mine.catch(() => {});
  return mine;
}

export async function read(): Promise<Endpoint> {
  const kept = fields(await get(PLACE).catch(() => null));
  const baseUrl = typeof kept.baseUrl === "string" ? kept.baseUrl : "";
  const model = typeof kept.model === "string" ? kept.model.trim() : "";
  const effort = typeof kept.effort === "string" && kept.effort ? kept.effort : "default";
  return (known = { baseUrl, model, effort });
}

async function secret(): Promise<{ server: string; key: string }> {
  const value = await secretGet(SECRET).catch(() => null);
  try {
    const { server, key } = fields(JSON.parse(value));
    if (typeof server === "string" && typeof key === "string") return { server, key };
  } catch {}
  return { server: "", key: "" };
}

export async function keyOf(baseUrl: string): Promise<string> {
  const { server, key } = await secret();
  return server && server === serverOf(baseUrl) ? key : "";
}

export const keyedServer = async (): Promise<string> => (await secret()).server;

export const forgetKey = (): Promise<void> =>
  inTurn(async () => {
    await secretRemove(SECRET);
    changes += 1;
  });

export function save(next: { baseUrl: string; model: string; apiKey?: string; effort?: string }): Promise<Endpoint> {
  return inTurn(async () => {
    const baseUrl = normalize(next.baseUrl);
    const model = next.model.trim();
    if (!model) throw new Error("Give the model a name.");
    const kept = { baseUrl, model, effort: (next.effort ?? (await read()).effort) || "default" };
    const key = next.apiKey?.trim();
    try {
      if (key) await secretSet(SECRET, JSON.stringify({ server: serverOf(baseUrl), key }));
      await set(PLACE, kept);
      known = kept;
    } finally {
      changes += 1;
    }
    return kept;
  });
}

export const saveEffort = (effort: string): Promise<void> =>
  inTurn(async () => {
    const kept = { ...(await read()), effort };
    await set(PLACE, kept);
    known = kept;
  });

export const forget = (): Promise<void> =>
  inTurn(async () => {
    await secretRemove(SECRET);
    await set(PLACE, NOTHING);
    known = NOTHING;
    changes += 1;
  });

export async function configured(): Promise<boolean> {
  const { baseUrl, model } = await read();
  return !!model && serverOf(baseUrl) !== "";
}

export const fallbackModel = (id: string): Model => openaiModels([{ id }])[0] ?? { id, name: id, full: id, about: "", efforts: ["default"], usual: "default", older: false };

export type Listed = { models: Model[]; problem: string; refused: boolean };
// Some servers have no /models. Then the user types the name, and that is enough. A server that can't be reached or refuses the key is a problem.
export async function listModels(baseUrl: string, apiKey = ""): Promise<Listed> {
  const none = (problem = "", refused = false): Listed => ({ models: [], problem, refused });
  let place: string;
  try {
    place = `${normalize(baseUrl)}/models`;
  } catch (error) {
    return none(error instanceof Error ? error.message : String(error));
  }
  let got: { status: number; body?: string };
  try {
    got = await fetch(place, { headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}, timeoutMs: LOOKUP });
  } catch (error) {
    return none(mapError(0, error instanceof Error ? error.message : String(error)));
  }
  if (got.status === 401 || got.status === 403) return none(mapError(got.status, ""), true);
  if ((got.status >= 300 && got.status < 400) || got.status === 429 || (got.status >= 500 && got.status !== 501)) return none(mapError(got.status, ""));
  try {
    const data = JSON.parse(got.body ?? "");
    return { ...none(), models: got.status < 300 ? openaiModels(Array.isArray(data) ? data : fields(data).data) : [] };
  } catch {
    return none();
  }
}
