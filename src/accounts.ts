import { exit, kill, output, write } from "ardia/process";
import { mkdir, paths } from "ardia/fs";
import { get, set } from "ardia/storage";
import { open } from "ardia/tabs";
import { after, cancel } from "./after";
import type { Timer } from "./after";
import { AGY, AGY_ARGS, greet, signInto, sit } from "./antigravity";
import { change, dismiss, seat, state, using } from "./chat";
import { FOLDER, LineSplitter, PROGRAM, QUIET, claudeAsk } from "./claude";
import { CODEX, CODEX_ARGS, HELLO, codexLimits } from "./codex";
import { carried, configured, fallbackModel, forget, keyOf as openaiKey, listModels, read as readEndpoint } from "./endpoint";
import { heard, say } from "./link";
import { lookAgain, notFound, start } from "./programs";
import { PROVIDERS, antigravityModels, claudeAccount, claudeModels, codexAccount, codexModels, fields, isId, words } from "./providers";
import type { Account, Id, Model } from "./providers";
import { limitsOf } from "./usage";

type Fields = { [key: string]: unknown };
type Got = { result: Fields; problem: string; code: number };
const SHORT = 15_000;
const SIGNING = 300_000;
const FRESH = 20_000;

// Claude Code puts its answers in an envelope of its own.
function unwrapped(message: Fields | null): Fields | null {
  if (message?.type !== "control_response") return message;
  const inside = fields(message.response);
  return { id: inside.request_id, ...(inside.subtype === "success" ? { result: inside.response } : { error: { message: inside.error } }) };
}

// A program that is only asked a few things, apart from the ones that answer chats.
class Asked {
  private pid = 0;
  private lines = new LineSplitter();
  private waiting = new Map<string, (got: Got) => void>();
  private count = 0;
  private over = false;
  private whole = "";
  private ended: ((out: string) => void) | null = null;
  private grumble = "";
  onTold: (method: string, params: Fields) => void = () => {};
  onEnd: () => void = () => {};

  private static all = new Map<number, Asked>();
  private static early: { id: number; data?: string }[] = [];
  private static starting = 0;
  private static listening = false;

  private static listen(): void {
    if (Asked.listening) return;
    Asked.listening = true;
    output.on((event: { id: number; stream: string; data: string }) => {
      const one = Asked.all.get(event.id);
      if (event.stream === "stderr") {
        if (one) one.grumble = event.data.trim().split("\n").at(-1) ?? "";
        return;
      }
      if (one) one.hear(event.data);
      else if (Asked.starting) Asked.early.push({ id: event.id, data: event.data });
    });
    exit.on((event: { id: number }) => {
      const one = Asked.all.get(event.id);
      if (one) one.end();
      else if (Asked.starting) Asked.early.push({ id: event.id });
    });
  }

  static async start(program: string, args: string[]): Promise<Asked> {
    Asked.listen();
    const one = new Asked();
    Asked.starting += 1;
    try {
      await mkdir(FOLDER, { recursive: true });
      const { id } = await start(program, args, { cwd: FOLDER });
      one.pid = id;
      Asked.all.set(id, one);
      for (const event of Asked.early.filter((other) => other.id === id)) event.data === undefined ? one.end() : one.hear(event.data);
    } finally {
      Asked.starting -= 1;
      if (!Asked.starting) Asked.early = [];
    }
    return one;
  }

  private hear(data: string): void {
    this.whole = (this.whole + data).slice(-200_000);
    for (const line of this.lines.push(data)) {
      const message = unwrapped(heard(line));
      if (!message) continue;
      if (typeof message.method === "string") {
        if (message.id === undefined) this.onTold(message.method, fields(message.params));
        else this.tell({ id: message.id, error: { code: -32601, message: "Not available here." } });
        continue;
      }
      const error = fields(message.error);
      this.waiting.get(String(message.id))?.({ result: fields(message.result), problem: message.error === undefined ? "" : words(error.message) || "It reported an error.", code: typeof error.code === "number" ? error.code : 0 });
    }
  }

  private end(): void {
    this.over = true;
    Asked.all.delete(this.pid);
    for (const give of [...this.waiting.values()]) give(this.quit());
    this.ended?.(this.whole);
    this.onEnd();
  }

  // What a program says last before it quits is usually why.
  private quit(): Got {
    return { result: {}, problem: `It stopped before it could answer. ${words(this.grumble)}`.trim(), code: 0 };
  }

  tell(message: Fields): void {
    if (!this.over) void Promise.resolve(write(this.pid, say(message))).catch(() => {});
  }

  // The line is made with the number it gets, because the two protocols write it differently.
  ask(line: (id: string) => string, most = SHORT): Promise<Got> {
    const id = `ask-${++this.count}`;
    return new Promise((resolve) => {
      const give = (got: Got) => {
        cancel(late);
        this.waiting.delete(id);
        resolve(got);
      };
      const late = after(most, () => give({ result: {}, problem: "It took too long to answer.", code: 0 }));
      if (this.over) return give(this.quit());
      this.waiting.set(id, give);
      void Promise.resolve(write(this.pid, line(id))).catch(() => give(this.quit()));
    });
  }

  all(most = SHORT): Promise<string> {
    return new Promise((resolve) => {
      if (this.over) return resolve(this.whole);
      const late = after(most, () => {
        this.close();
        resolve(this.whole);
      });
      this.ended = (out) => {
        cancel(late);
        resolve(out);
      };
    });
  }

  close(): void {
    if (this.over) return;
    this.over = true;
    Asked.all.delete(this.pid);
    for (const give of [...this.waiting.values()]) give({ result: {}, problem: "Stopped.", code: 0 });
    this.onEnd();
    void Promise.resolve(kill(this.pid, "term")).catch(() => {});
  }
}

const call = (method: string, params: Fields = {}) => (id: string) => say({ method, id, params });
const folder = (): string => `${(paths() as { storageDir: string }).storageDir}/${FOLDER}`;

async function codex(): Promise<Asked> {
  const app = await Asked.start(CODEX, CODEX_ARGS);
  const hello = await app.ask(call("initialize", HELLO));
  if (hello.problem) {
    app.close();
    throw new Error(hello.problem);
  }
  app.tell({ method: "initialized" });
  return app;
}

const now = () => Date.now();
const plain = (state: Account["state"], problem = ""): Account => ({ state, who: "", plan: "", problem, at: now() });

// What is left of the plan, and the models it has. No chat is started for it and nothing is written down.
async function plan(): Promise<void> {
  const app = await Asked.start(PROGRAM, QUIET);
  try {
    const [hello, usage] = await Promise.all([app.ask((id) => claudeAsk(id, { subtype: "initialize" })), app.ask((id) => claudeAsk(id, { subtype: "get_usage", skip_behaviors: true }))]);
    if (!hello.problem) learn("claude", claudeModels(hello.result.models));
    if (!usage.problem) state.limits = limitsOf(usage.result);
  } finally {
    app.close();
  }
}

let planned = 0;
function readPlan(): void {
  if (state.reading || now() - Math.max(planned, state.limits?.at ?? 0) < FRESH) return;
  planned = now();
  state.reading = true;
  void plan()
    .catch(() => {})
    .then(() => change({ reading: false }));
}

// The server the list of custom models came from, once one was asked.
let listed = "";

const LOOK: { [id in Id]: (latest: () => boolean) => Promise<Account> } = {
  async claude() {
    const out = await (await Asked.start(PROGRAM, ["--setting-sources", "", "auth", "status"])).all();
    const from = out.indexOf("{");
    try {
      return claudeAccount(JSON.parse(out.slice(from, out.lastIndexOf("}") + 1)), now());
    } catch {
      return plain("broken", "Claude Code didn’t say who is signed in. It may need an update: run claude update in Terminal.");
    }
  },
  async codex() {
    const app = await codex();
    try {
      const got = await app.ask(call("account/read", { refreshToken: false }));
      if (got.problem) return plain("broken", got.problem);
      const account = codexAccount(got.result, now());
      if (account.state !== "in") return account;
      const [models, limits] = await Promise.all([app.ask(call("model/list", { limit: 60 })), app.ask(call("account/rateLimits/read"))]);
      if (!models.problem) learn("codex", codexModels(models.result.data));
      state.others.codex = limits.problem ? undefined : codexLimits(limits.result.rateLimits);
      return account;
    } finally {
      app.close();
    }
  },
  async antigravity() {
    const app = await Asked.start(AGY, AGY_ARGS);
    try {
      const hello = await app.ask(greet);
      if (hello.problem) return plain("broken", hello.problem);
      const got = await app.ask((id) => sit(id, folder()));
      if (got.code === -32000 || /authentication/i.test(got.problem)) return plain("out");
      if (got.problem) return plain("broken", got.problem);
      learn("antigravity", antigravityModels(got.result.configOptions));
      return plain("in");
    } finally {
      app.close();
    }
  },
  async openai(latest) {
    if (!(await configured())) return plain("out", "Add a Base URL and a model name.");
    const { baseUrl, model } = await readEndpoint();
    const { models, problem, refused } = await listModels(baseUrl, await openaiKey(baseUrl));
    if (!latest()) return plain("checking");
    // A server that is off for a while keeps the list it had, and so the model each chat uses.
    const all = models.length ? models : !listed || listed === baseUrl ? state.models.openai : [];
    listed = baseUrl;
    learn("openai", all.some((one) => one.id === model) ? all : [...all, fallbackModel(model)]);
    if (refused) return plain("out", problem);
    return { state: "in", who: model, plan: models.length || problem ? "" : "Not tried yet", problem, at: now() };
  },
};

const looking = new Map<Id, Promise<void>>();
export function check(id: Id, again = false): Promise<void> {
  if (state.off[id]) return Promise.resolve();
  if (again) lookAgain();
  const had = state.accounts[id];
  const busy = looking.get(id);
  // The address of a custom server can be another one than when that look began, so it starts over.
  if (busy && !(again && id === "openai")) return busy;
  if (!again && had && had.state !== "checking" && now() - had.at < FRESH) return Promise.resolve();
  if (!had) state.accounts[id] = plain("checking");
  const job: Promise<void> = LOOK[id](() => looking.get(id) === job)
    .catch((error: unknown) => {
      const text = error instanceof Error ? error.message : String(error);
      return notFound(error) || /not found/i.test(text) ? plain("missing") : plain("broken", words(text));
    })
    .then((account) => {
      if (looking.get(id) !== job) return looking.get(id);
      looking.delete(id);
      state.accounts[id] = account;
      // What a custom server said is told in its own form, so that one stays open.
      if (id !== "openai" && (account.state === "in" || (id !== "claude" && account.state === "out")) && state.setup === id) state.setup = null;
      settle();
      if (id === "claude" && !state.off.claude && account.state === "in" && (!greeting || state.settings)) readPlan();
      change({});
      keep();
    });
  looking.set(id, job);
  return job;
}

// Off, it isn't in the menus and nothing of it is started or asked. Its sign-in, or its address and key, stay for when it is on again.
export async function turn(id: Id, on: boolean): Promise<void> {
  const { [id]: _, ...others } = state.off;
  state.off = on ? others : { ...others, [id]: true };
  if (!on) {
    if (state.signing === id) stopSigning();
    dismiss(id);
  }
  // On again, the chat you are in goes back to the model it had.
  seat();
  change({});
  keep();
  if (on) await check(id, true);
}

export async function forgetCustom(): Promise<void> {
  await forget();
  listed = "";
  state.models.openai = [];
  if (state.usual?.provider === "openai") state.usual = null;
  await turn("openai", true);
  state.keepChoices?.();
}

export const checkAll = (): void => PROVIDERS.forEach(({ id }) => void check(id));

export function setUp(id: Id): void {
  change({ settings: true, menu: null, setup: id, picking: null, bare: null });
  checkAll();
}

let greeting = false;
// Is there anybody to answer? Asked only until Claude Code is known to be there and signed in.
export function greetNewcomer(): void {
  if (state.accounts.claude?.state === "in") return;
  greeting = true;
  void check("claude").then(() => (greeting = false));
}

export function showSettings(): void {
  change({ settings: true, menu: null, setup: null, picking: null, bare: null });
  checkAll();
}

let signing: Asked | null = null;
let attempt = 0;
export function stopSigning(): void {
  attempt += 1;
  signing?.close();
  signing = null;
  if (state.signing) change({ signing: null });
}

// Signing in happens on the company's own page. The program on this Mac keeps the key; this plugin never gets it.
export async function signIn(id: Id): Promise<void> {
  if (id === "claude" || id === "openai" || state.signing) return;
  change({ signing: id });
  const mine = ++attempt;
  let app: Asked | null = null;
  let late: Timer | null = null;
  let problem = "";
  try {
    if (id === "codex") {
      app = signing = await codex();
      const done = new Promise<string>((resolve) => {
        const finish = (text: string) => {
          cancel(late);
          late = null;
          resolve(text);
        };
        late = after(SIGNING, () => finish("Signing in took too long."));
        app!.onTold = (method, params) => method === "account/login/completed" && finish(params.success === true ? "" : words(params.error) || "Signing in didn’t work.");
        app!.onEnd = () => finish("Codex stopped before you were signed in.");
      });
      const got = await app.ask(call("account/login/start", { type: "chatgpt", useHostedLoginSuccessPage: true }));
      const url = typeof got.result.authUrl === "string" ? got.result.authUrl : "";
      if (got.problem || !/^https:\/\/([a-z0-9-]+\.)*(openai|chatgpt)\.com\//i.test(url)) throw new Error(got.problem || "Codex gave no page to sign in on.");
      await open(url, {});
      problem = await done;
    } else {
      app = signing = await Asked.start(AGY, AGY_ARGS);
      const hello = await app.ask(greet);
      const got = hello.problem ? hello : await app.ask(signInto, SIGNING);
      problem = got.problem;
    }
  } catch (error) {
    problem = words(error instanceof Error ? error.message : String(error));
  } finally {
    cancel(late);
    app?.close();
    if (signing === app) signing = null;
  }
  if (mine !== attempt) return;
  state.accounts[id] = problem ? plain("out", problem) : plain("checking");
  change({ signing: null });
  if (!problem) await check(id, true);
}

// Codex keeps its own record of a chat. A deleted chat goes there too.
export async function forgetThread(thread: string): Promise<void> {
  const app = await codex();
  try {
    await app.ask(call("thread/delete", { threadId: thread }));
  } finally {
    app.close();
  }
}

// Claude counts until it is known not to be on this Mac, so a chat can say what is missing.
// Whoever is turned off doesn't.
export const signedIn = (id: Id): boolean => !state.off[id] && (id === "claude" ? state.accounts.claude?.state !== "missing" : state.accounts[id]?.state === "in");
export const keyOf = (id: Id, model: Model): string => `${id}:${model.id}`;
export const isShown = (id: Id, model: Model): boolean => state.picks[keyOf(id, model)] ?? !model.older;

export function learn(id: Id, models: Model[]): void {
  if (!models.length || JSON.stringify(models) === JSON.stringify(state.models[id])) return;
  state.models[id] = models;
  settle();
  keep();
}

export const menuModels = (id: Id): Model[] => (signedIn(id) ? state.models[id].filter((model) => isShown(id, model) || (id === state.provider && model.id === state.model)) : []);

// The model in use always has to be one that is there. While nothing is signed in, the choice waits as it is.
export function settle(): void {
  if (signedIn(state.provider) && state.models[state.provider].some((model) => model.id === state.model)) return;
  const ready = (id: Id) => signedIn(id) && state.models[id].length > 0;
  const at = ready(state.provider) ? state.provider : PROVIDERS.find((one) => ready(one.id))?.id;
  if (!at) return;
  const next = state.models[at].find((model) => isShown(at, model)) ?? state.models[at][0];
  if (next) Object.assign(state, { provider: at, model: next.id, effort: carried(state.provider, at, state.effort) });
}

export function flip(id: Id, model: Model): void {
  const on = isShown(id, model);
  const others = PROVIDERS.flatMap((one) => (signedIn(one.id) ? state.models[one.id].filter((other) => isShown(one.id, other) && keyOf(one.id, other) !== keyOf(id, model)).map((other) => ({ id: one.id, other })) : []));
  if (on && !others.length) return;
  state.picks = { ...state.picks, [keyOf(id, model)]: !on };
  if (on && id === state.provider && model.id === state.model) {
    const next = others.find((one) => one.id === id) ?? others[0];
    Object.assign(state, { provider: next.id, model: next.other.id, effort: carried(state.provider, next.id, state.effort) });
    state.current.pick = state.last = using();
    state.keepChoices?.();
  }
  if (on && state.usual?.provider === id && state.usual.model === model.id) {
    state.usual = null;
    state.keepChoices?.();
  }
  change({});
  keep();
}

// Written down without names or addresses: only which ones are signed in or turned off, their models, and what the menu shows.
function keep(): void {
  if (!state.loaded) return;
  set("providers", { in: PROVIDERS.filter((one) => state.accounts[one.id]?.state === "in").map((one) => one.id), off: Object.keys(state.off), models: state.models, picks: state.picks }).catch(() => {});
}

const isModel = (value: unknown): value is Model => {
  const model = fields(value);
  return typeof model.id === "string" && typeof model.name === "string" && typeof model.full === "string" && Array.isArray(model.efforts);
};

export async function recall(): Promise<void> {
  const kept = fields(await get("providers").catch(() => null));
  const models = fields(kept.models);
  for (const { id } of PROVIDERS) {
    const list = models[id];
    if (Array.isArray(list) && list.length && list.every(isModel)) state.models[id] = list;
  }
  for (const [key, on] of Object.entries(fields(kept.picks))) if (typeof on === "boolean") state.picks[key] = on;
  state.off = Object.fromEntries((Array.isArray(kept.off) ? kept.off.filter(isId) : []).map((id) => [id, true]));
  for (const id of Array.isArray(kept.in) ? kept.in.filter(isId) : []) state.accounts[id] ??= { state: "in", who: "", plan: "", problem: "", at: 0 };
}
