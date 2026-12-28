// Changed from Ardia's OpenCode Side Chat (Apache 2.0), see NOTICE.
import { kill, write, output, exit } from "ardia/process";
import { active, activeChanged, closed, list, updated } from "ardia/tabs";
import { get, keys, remove as drop, set } from "ardia/storage";
import { mkdir, paths, remove } from "ardia/fs";
import { changed as themeChanged } from "ardia/theme";
import { LOOKED, use } from "./act";
import { after, cancel, every, nap } from "./after";
import type { Timer } from "./after";
import type { Ask, Site } from "./act";
import { forgetThread, learn, recall, settle, signedIn } from "./accounts";
import { antigravityLink } from "./antigravity";
import { carried, keyOf, knownEffort, read as readEndpoint, revision, saveEffort } from "./endpoint";
import { openaiLink } from "./openai";
import type { Local } from "./openai";
import { ASK, FOLDER, LineSplitter, claudeLink, inWords, lostSession, plainAnswer, promptFor, skillBlock, wantsPicture } from "./claude";
import type { Call, Page, Sent, StreamEvent } from "./claude";
import { addresses } from "./weigh";
import { codexLimits, codexLink } from "./codex";
import type { Link, Wanted } from "./link";
import { askLook, recallLook, resetTheme } from "./look";
import { recallScale } from "./size/scale";
import { start as startProgram } from "./programs";
import { FIRST, claudeModels, fields, isId, provider } from "./providers";
import type { Account, Id, Model } from "./providers";
import { enabledSkills, explicitSkills, readSkill, refreshSkills, skillHint, skillsCatalog, skillsForMessage, skillsForUrl } from "./skills";
import type { Skill } from "./skills";
import { MOST, changeBeside, closeBeside, numbered, openBeside, readBeside, remember, renameFolder, settledBeside, startBeside } from "./beside";
import { address, cli, matching, ring, unring } from "./drive";
import type { Folder } from "./drive";
import { Suite } from "./suite";
import { empty, ending, named } from "./keys";
import type { Line } from "./keys";
import * as pages from "./page";
import type { Highlight } from "./page";
import { cut, whole } from "./text";
import { limitsAfter, limitsOf, roomOf } from "./usage";
import type { Limits, Room } from "./usage";

export type Message = {
  role: "user" | "assistant";
  text: string;
  at: number;
  page?: Page | null;
  highlight?: string;
  tabs?: Page[];
  steps?: string[];
  endedAt?: number;
  // How long it stood still for your OK. That isn't work.
  waited?: number;
  error?: boolean;
  problem?: string;
  stopped?: boolean;
};
// Which model answers. Each chat keeps its own, so going back to one doesn't change who answers there.
export type Choice = { provider: Id; model: string; effort: string };
export type Chat = { id: string; pick?: Choice; title: string; named?: boolean; room?: Room; session: string; by?: Id; seen?: string; private?: boolean; beside?: string[]; folder?: Folder; skills?: string[]; from?: Origin; updatedAt: number; messages: Message[] };
// The chat a branch came from, and how many of its messages came along.
export type Origin = { id: string; title: string; at: number };
// Your message that is in the reply box to be changed, and what stood there before.
export type Editing = { message: Message; draft: string; added: Added[] };
export type Menu = "history" | "model" | "tabs" | "usage" | null;
export type Added = Page & { id: string };

export type Tab = { id: string; url: string; title: string; favicon: string | null; private: boolean; loading: boolean } | null;
type Output = { id: number; stream: "stdout" | "stderr"; data: string };
type Exited = { id: number; code: number | null; signal: number | null };
type Run = { others: Map<string, Suite>; held: Set<string>; heldKey: string; heldAt: number; chat: Chat; reply: Message; asked: string; home: string | null; ring: Promise<unknown> | null; suite: Suite; tab: string | null; cut: boolean; free: () => void; still: Promise<string | null>; asking: Ask | null; helper: Helper | null; ask: () => Promise<{ text: string; picture: string | null }>; stopped: boolean; seen: string; retried: boolean; blocks: number[] };
type Helper = { link: Link; local: Local | null; by: Id; chat: Chat; key: string; wanted: Wanted; pid: number; dead: boolean; run: Run | null; stderr: string; splitter: LineSplitter; rest: Timer | null; ready: Promise<void>; tools: Promise<void>; naming: boolean; named: number };
type Asked = { page: Page | null; tab: string | null; highlight: string; added: Added[] };
// What a chat tab keeps for itself, with what was typed but not sent.
// `tab` is the one it is drawn in, if that is another one than in front.
export type Desk = Pick<State, "draft" | "added" | "editing" | "stick"> & { chat: Chat; tab?: Tab };
type State = {
  chats: Chat[];
  loaded: boolean;
  current: Chat;
  tab: Tab;
  open: boolean;
  usePage: boolean;
  highlight: Highlight | null;
  dropped: string;
  added: Added[];
  draft: string;
  editing: Editing | null;
  under: number;
  // The pointer is on a button.
  aimed: boolean;
  menu: Menu;
  provider: Id;
  model: string;
  effort: string;
  last: Choice;
  usual: Choice | null;
  picking: "model" | "effort" | null;
  bare: Id | null;
  reading: boolean;
  accounts: { [id in Id]?: Account };
  off: { [id in Id]?: boolean };
  models: { [id in Id]: Model[] };
  picks: { [key: string]: boolean };
  others: { [id in Id]?: Limits };
  settings: boolean;
  setup: Id | null;
  signing: Id | null;
  older: boolean;
  keepChoices: (() => void) | null;
  cliHidden: boolean;
  // Asks before every click and text, also on sites you allowed.
  careful: boolean;
  opened: { [key: string]: boolean };
  copied: number;
  shown: number;
  scroll: number;
  stick: boolean;
  over: boolean;
  side: boolean;
  aim: number;
  sure: string;
  runs: Map<string, Run>;
  helpers: Map<string, Helper>;
  launching: number;
  early: ({ output: Output } | { exit: Exited })[];
  ticker: Timer | null;
  queued: Timer | null;
  saving: Timer | null;
  redraw: (() => void) | null;
  // The chat page, and the one of private windows.
  full: Map<boolean, () => void>;
  fresh: number;
  stays: boolean;
  ears: Map<string, () => void>;
  line: Line;
  keys: boolean;
  grab: number;
  blink: boolean;
  here: boolean;
  leaving: boolean;
  nudge: number;
  // When Ardia last really drew the drawer. It draws nothing while its own button hides that side.
  drawn: number;
  mention: { from: number; query: string; index: number; closed: number };
  skillPick: { from: number; query: string; index: number; closed: number };
  disabledSkills: Record<string, boolean>;
  limits: Limits | null;
  checking: Timer | null;
  enter: (() => void) | null;
  doors: Map<string, () => void>;
  leavePage: (() => void) | null;
  toPage: (() => void) | null;
  guest: ((secret: boolean) => Desk | null) | null;
  close: (() => void) | null;
  visit: ((to: { url: string; id?: string }) => Promise<string>) | null;
  tabName: string;
  nameTabs: (() => void) | null;
  forget: ((chat: Chat) => void) | null;
};

const MAX_CHATS = 100;
export const MAX_ADDED = 4;
const REST = 180_000;
const FRAME = 33;
const CALM = 240;
const FRESH = 60_000;
const CHECK = 15_000;
const SAVE = 250;
export const SHOWN = 12;
// How much of what was said so far goes along when somebody new answers in a chat, as in a branch.
const RECAP = 40_000;

export const blank = (secret = hidden()): Chat => ({ id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`, title: "", session: "", updatedAt: Date.now(), messages: [], ...(secret ? { private: true } : {}) });

const shared = globalThis as unknown as { ardiaSidekick?: State };
const first: State = {
  chats: [],
  loaded: false,
  current: blank(false),
  tab: null,
  open: false,
  usePage: true,
  highlight: null,
  dropped: "",
  added: [],
  draft: "",
  editing: null,
  under: 0,
  aimed: false,
  menu: null,
  provider: "claude",
  model: "opus",
  effort: "medium",
  last: { provider: "claude", model: "opus", effort: "medium" },
  usual: null,
  picking: null,
  bare: null,
  reading: false,
  accounts: {},
  off: {},
  models: { claude: FIRST, codex: [], antigravity: [], openai: [] },
  picks: {},
  others: {},
  settings: false,
  setup: null,
  signing: null,
  older: false,
  keepChoices: null,
  cliHidden: false,
  careful: false,
  opened: {},
  copied: 0,
  shown: SHOWN,
  scroll: 1,
  stick: true,
  over: false,
  side: true,
  aim: -1,
  sure: "",
  runs: new Map(),
  helpers: new Map(),
  launching: 0,
  early: [],
  ticker: null,
  queued: null,
  saving: null,
  redraw: null,
  full: new Map(),
  fresh: 0,
  stays: false,
  ears: new Map(),
  line: empty,
  keys: false,
  grab: 0,
  blink: true,
  here: false,
  leaving: false,
  nudge: 0,
  drawn: 0,
  mention: { from: -1, query: "", index: 0, closed: -1 },
  skillPick: { from: -1, query: "", index: 0, closed: -1 },
  disabledSkills: {},
  limits: null,
  checking: null,
  enter: null,
  doors: new Map(),
  leavePage: null,
  toPage: null,
  guest: null,
  close: null,
  visit: null,
  tabName: "",
  nameTabs: null,
  forget: null,
};
export const state: State = (shared.ardiaSidekick ??= first);

// Private windows are a side of their own. Chats, tabs and the drawer of one side are never seen on the other.
export const hidden = (tab: Tab = state.tab): boolean => tab?.private === true;
export const ours = (chat: Chat): boolean => (chat.private === true) === hidden();
export const chatsHere = (): Chat[] => state.chats.filter(ours);

export const using = (): Choice => ({ provider: state.provider, model: state.model, effort: state.effort });
export const modelOf = (pick: Choice): Model | undefined => state.models[pick.provider]?.find((model) => model.id === pick.model);
export function effortOf(pick: Choice): string {
  const model = modelOf(pick);
  return !model?.efforts.length ? "" : model.efforts.includes(pick.effort) ? pick.effort : model.usual || model.efforts[0];
}
export const modelNow = (): Model | undefined => modelOf(using());
export const effortNow = (): string => effortOf(using());
export const limitsNow = (): Limits | null => (state.provider === "claude" ? state.limits : (state.others[state.provider] ?? null));

// Ardia draws a page once for all windows, so private ones have a page of their own.
export const CHAT_PAGE = "ardia://plugin/ardia-sidekick/chat";
export const PRIVATE_PAGE = "ardia://plugin/ardia-sidekick/private";
export const chatPage = (): string => (hidden() ? PRIVATE_PAGE : CHAT_PAGE);
export const onChatPage = (tab: Tab = state.tab): boolean => tab !== null && (tab.url.startsWith(CHAT_PAGE) || tab.url.startsWith(PRIVATE_PAGE));
export const onNewTab = (tab: Tab = state.tab): boolean => tab !== null && (tab.url === "" || /^(ardia|about|chrome):\/{0,2}newtab\/?$/i.test(tab.url));
// The drawer goes along to every tab, except a new one and the chat's own page.
export const drawerFits = (tab: Tab = state.tab): boolean => !onChatPage(tab) && !onNewTab(tab);

export const nameOfTab = (chat: Chat | undefined = state.current): string => (chat.messages.length && !chat.private && chat.title) || "Chat";

function nameTab(): void {
  const name = nameOfTab();
  if (name === state.tabName) return;
  state.tabName = name;
  state.nameTabs?.();
}

// Ardia keeps the chat page ready all the time, also while no tab shows it, and would draw it along with the drawer.
// Bit 1 = normal chat page visible, bit 2 = private chat page visible.
let paged: number | null = null;
function pagesShown(): number {
  if (!state.full.size) return 0;
  let mask = 0;
  if (state.tab && onChatPage(state.tab)) {
    const secret = hidden(state.tab);
    mask |= secret ? 2 : 1;
    if (state.full.size === 1 && state.full.has(secret)) return mask;
  }
  for (const tab of list() as (NonNullable<Tab> & { active?: boolean; splitId?: string | null })[]) {
    if (onChatPage(tab) && (tab.active || tab.splitId)) mask |= hidden(tab) ? 2 : 1;
    if (mask === 3) break;
  }
  return mask;
}

export function mountFull(secret: boolean, notify: () => void): void {
  if (!state.full.has(secret)) paged = null;
  state.full.set(secret, notify);
}

export function redraw(): void {
  nameTab();
  state.redraw?.();
  if (!state.full.size) return;
  const shown = (paged ??= pagesShown());
  if (shown & 1) state.full.get(false)?.();
  if (shown & 2) state.full.get(true)?.();
}

export function soon(): void {
  // Ardia drops a click that comes in during a redraw, so with a menu open or the pointer on a button an answer is drawn in bigger steps.
  state.queued ??= after((state.aimed || state.menu) && state.runs.size ? CALM : FRAME, () => {
    state.queued = null;
    redraw();
  });
}

export function change(next: Partial<State>): void {
  if ("menu" in next && next.menu !== state.menu) Object.assign(state, { aim: -1, sure: "" });
  const moved = next.current !== undefined && next.current !== state.current;
  Object.assign(state, next);
  if (moved) seat();
  redraw();
}

// A chat goes on with its own model. A new one starts with the default, or with the last one used.
export function seat(): void {
  const { current: chat, usual, last, tab } = state;
  const fresh = !chat.messages.length;
  const fits = (pick: Choice | null | undefined): pick is Choice => !!pick && signedIn(pick.provider) && modelOf(pick) !== undefined && !(fresh && tab?.private && pick.provider === "antigravity");
  const pick = [chat.pick, fresh ? usual : null, last].find(fits);
  if (pick) Object.assign(state, pick);
  // Last used keeps the model, but a new Custom API chat starts at the thinking level chosen in Settings.
  if (fresh && !chat.pick && state.provider === "openai" && !usual) state.effort = knownEffort();
  settle();
}

export function setUsual(usual: Choice | null): void {
  state.usual = usual;
  if (usual?.provider === "openai") void saveEffort(usual.effort).catch(() => {});
  if (!state.current.messages.length) {
    delete state.current.pick;
    seat();
  }
  change({ picking: null });
  keepChoices();
}

export function sticks(stick: boolean, seat: { stick: boolean } = state): void {
  if (stick === seat.stick) return;
  seat.stick = stick;
  soon();
}

// A chat page beside the site in front, or in another window, shows its own chat and not the one you are in.
export function asGuest<T>({ chat, draft, added, editing, stick, tab = state.tab }: Desk, width: number, draw: () => T): T {
  const mine = { ...state };
  // A new number scrolls to the end, so there is one for every length and width. Without a number Ardia leaves the scrolling alone.
  const long = (chat.messages.at(-1)?.text.length ?? 0) + (state.runs.has(chat.id) ? 0 : 0.5);
  const scroll = (stick ? -long - width / 100_000 - 1 : undefined) as number;
  Object.assign(state, { current: chat, tab, highlight: tab === state.tab ? state.highlight : null, draft, added, editing, stick, scroll, menu: null, settings: false, keys: false, opened: {}, shown: SHOWN });
  try {
    return draw();
  } finally {
    Object.assign(state, mine);
  }
}

function follow(chat: Chat): void {
  if (chat !== state.current) {
    if ([...state.full.keys()].some((secret) => state.guest?.(secret)?.chat === chat)) soon();
    return;
  }
  if (state.stick) state.scroll += 1;
  soon();
}

export function pageOf(tab: Tab): Page | null {
  if (!tab || tab.private || !/^https?:/i.test(tab.url)) return null;
  return { url: tab.url, title: tab.title || tab.url, favicon: tab.favicon };
}

export function attached(): Page | null {
  return state.usePage ? pageOf(state.tab) : null;
}

export function highlighted(): Highlight | null {
  return attached() && state.highlight && state.highlight.text !== state.dropped ? state.highlight : null;
}

export function asking(chat: Chat = state.current): Ask | null {
  return state.runs.get(chat.id)?.asking ?? null;
}

export function busy(): boolean {
  return state.runs.has(state.current.id);
}

function look(): void {
  pages.watch(state.open && attached() && state.tab ? state.tab.id : null);
}

export function setOpen(open: boolean): void {
  state.open = open;
  if (!open) state.menu = null;
  look();
}

export function usePage(on: boolean): void {
  if (!on) for (const run of state.runs.values()) if (run.tab === state.tab?.id) run.cut = true;
  change({ usePage: on, dropped: "", menu: null });
  look();
}

export function openTabs(most = 9, secret = hidden()): Added[] {
  if (secret) return [];
  const currentId = state.tab?.id;
  const all = list() as (NonNullable<Tab> & { lastActiveAt: number })[];
  const picked: (NonNullable<Tab> & { lastActiveAt: number })[] = [];
  if (most <= 16) {
    for (const tab of all) {
      if (tab.id === currentId || tab.private || !/^https?:/i.test(tab.url)) continue;
      if (picked.length < most || tab.lastActiveAt > picked[picked.length - 1].lastActiveAt) {
        let at = picked.length;
        while (at > 0 && tab.lastActiveAt > picked[at - 1].lastActiveAt) at--;
        picked.splice(at, 0, tab);
        if (picked.length > most) picked.pop();
      }
    }
  } else {
    for (const tab of all) {
      if (tab.id !== currentId && !tab.private && /^https?:/i.test(tab.url)) picked.push(tab);
    }
    picked.sort((a, b) => b.lastActiveAt - a.lastActiveAt);
    if (picked.length > most) picked.length = most;
  }
  return picked.map((tab) => ({ id: tab.id, url: tab.url, title: tab.title || tab.url, favicon: tab.favicon }));
}

export function toggleTab(tab: Added): void {
  const old = state.added.find((other) => other.id === tab.id);
  if (!old) return state.added.length < MAX_ADDED ? change({ added: [...state.added, tab], menu: null }) : undefined;
  const draft = old.name ? state.draft.replace(`@${old.name} `, "").replace(`@${old.name}`, "") : state.draft;
  change({ added: state.added.filter((other) => other !== old), draft, menu: null });
}

export function dropHighlight(): void {
  change({ dropped: state.highlight?.text ?? "" });
}

function lighter(page: Page): Page {
  return page.favicon && page.favicon.length > 4096 ? { ...page, favicon: null } : page;
}

function light(message: Message): Message {
  if (!message.page && !message.tabs?.length) return message;
  return { ...message, page: message.page && lighter(message.page), tabs: message.tabs?.map(lighter) };
}

// Each chat has a place of its own, so a change writes one chat and not a hundred. Ardia writes its whole file again for every single
// `set` and `remove`, so there is no list of chats beside them: the names of the places are the list.
const KEY = "chat:";
const changed = new Set<string>();
// What is written down, and how each chat looked then. It also finds a change that nobody called `save` for.
const written = new Map<string, string>();
// Up to 1.3.0 all chats were in one place.
const OLD = "chats";
let old = false;
let writing: Promise<void> = Promise.resolve();
let started = false;

function stamp(chat: Chat): string {
  const last = chat.messages.at(-1);
  return `${chat.updatedAt}\0${chat.title}\0${chat.named ? 1 : 0}\0${chat.session}\0${chat.by ?? ""}\0${chat.seen ?? ""}\0${chat.from?.at ?? ""}\0${chat.pick?.provider ?? ""}:${chat.pick?.model ?? ""}:${chat.pick?.effort ?? ""}\0${chat.room?.used ?? 0}:${chat.room?.max ?? 0}:${chat.room?.compact ?? 0}\0${chat.beside?.join(",") ?? ""}\0${chat.folder?.id ?? ""}${chat.folder?.name ?? ""}\0${chat.messages.length}\0${last?.text.length ?? 0}\0${last?.endedAt ?? 0}\0${last?.steps?.length ?? 0}\0${last?.error ? 1 : 0}\0${last?.stopped ? 1 : 0}\0${last?.problem?.length ?? 0}\0${last?.waited ?? 0}`;
}

async function writeChat(chat: Chat): Promise<boolean> {
  const heavy = chat.messages.some((message) => (message.page?.favicon && message.page.favicon.length > 4096) || message.tabs?.some((tab) => tab.favicon && tab.favicon.length > 4096));
  const body = heavy ? { ...chat, messages: chat.messages.map(light) } : chat;
  const key = KEY + chat.id;
  try {
    await set(key, body);
    return true;
  } catch {
    try {
      await set(key, JSON.parse(JSON.stringify(body), (_, value) => (typeof value === "string" ? whole(value) : value)));
      return true;
    } catch {
      return false;
    }
  }
}

async function writeDown(): Promise<void> {
  const chats = state.chats.filter((chat) => !chat.private);
  const here = new Set(chats.map((chat) => chat.id));
  const next = chats.map((chat) => ({ chat, now: stamp(chat) })).filter(({ chat, now }) => changed.has(chat.id) || written.get(chat.id) !== now);
  changed.clear();
  // One after the other: Ardia turns a plugin's calls away when more than 16 are waiting.
  let all = true;
  for (const { chat, now } of next) {
    if (await writeChat(chat)) written.set(chat.id, now);
    else {
      changed.add(chat.id);
      all = false;
    }
  }
  for (const id of [...written.keys()].filter((one) => !here.has(one))) await drop(KEY + id).then(() => void written.delete(id), () => {});
  // The old place goes only when every chat in it has a new one.
  if (old && all) await drop(OLD).then(() => void (old = false), () => {});
}

// Several changes in a row are written once, per changed chat. Nothing is written before old chats are read, or they would be lost.
export function save(chat?: Chat): void {
  if (!state.loaded) return;
  if (chat) {
    if (chat.private) return;
    changed.add(chat.id);
  }
  state.saving ??= after(SAVE, () => {
    state.saving = null;
    writing = writing.then(writeDown).catch(() => {});
  });
}

function pickIn(value: unknown): Choice | null {
  const { provider: by, model, effort } = fields(value);
  return typeof model === "string" ? { provider: isId(by) ? by : "claude", model, effort: typeof effort === "string" ? effort : "medium" } : null;
}

export function choose(next: { provider?: Id; model?: string; effort?: string }): void {
  change({ ...next, effort: next.effort ?? carried(state.provider, next.provider ?? state.provider, state.effort), menu: null });
  state.current.pick = state.last = using();
  if (state.current.messages.length) save(state.current);
  keepChoices();
}

export function keepChoices(): void {
  set("choices", { ...state.last, usual: state.usual, side: state.side, disabledSkills: state.disabledSkills, cliHidden: state.cliHidden, careful: state.careful }).catch(() => {});
}

export function toggleCareful(): void {
  change({ careful: !state.careful });
  keepChoices();
}

export function toggleSkill(name: string): void {
  const { [name]: off, ...others } = state.disabledSkills;
  change({ disabledSkills: off ? others : { ...others, [name]: true } });
  keepChoices();
}

// What the reply box goes back to when you leave a message as it was.
export function unedited(box: Pick<State, "draft" | "added" | "editing">): Pick<State, "draft" | "added" | "editing"> {
  const { editing } = box;
  return editing ? { draft: editing.draft, added: editing.added, editing: null } : { draft: box.draft, added: box.added, editing: null };
}

export function newChat(): void {
  change({ editing: null, current: blank(), settings: false, menu: null, draft: "", usePage: true, dropped: "", added: [], stick: true, opened: {}, shown: SHOWN, under: 0 });
  look();
}

export function openChat(chat: Chat): void {
  change({ ...unedited(state), current: chat, settings: false, menu: null, stick: true, scroll: state.scroll + 1, opened: {}, shown: SHOWN, under: 0 });
}

// Claude Code and Codex keep their own record of a chat, with the pages in it, so that one goes too.
function erase({ session, by }: Pick<Chat, "session" | "by">): void {
  if (!/^[0-9a-f-]{36}$/i.test(session) || by === "antigravity") return;
  if (by === "codex") {
    after(1500, () => void forgetThread(session).catch(() => {}));
    return;
  }
  const { homeDir, storageDir } = paths() as { homeDir: string | null; storageDir: string };
  if (!homeDir) return;
  const record = `${homeDir}/.claude/projects/${`${storageDir}/${FOLDER}`.replace(/[^a-z0-9]/gi, "-")}/${session}`;
  // The folder of the same name holds the pictures Claude looked at.
  after(1500, () => {
    void remove(`${record}.jsonl`).catch(() => {});
    void remove(record, { recursive: true }).catch(() => {});
  });
}

// The oldest go once there are too many. A private one never pushes out one that is saved.
function fewer(chats: Chat[]): Chat[] {
  const saved = chats.filter((chat) => !chat.private).slice(0, MAX_CHATS);
  const secret = chats.filter((chat) => chat.private).slice(0, MAX_CHATS);
  return chats.filter((chat) => (chat.private ? secret : saved).includes(chat));
}

// With the last private window everything asked there is gone, also what was still being answered.
export function dropPrivate(): void {
  for (const chat of state.chats.filter((other) => other.private)) deleteChat(chat);
  for (const helper of [...state.helpers.values()]) if (helper.chat.private) retire(helper);
}

export function deleteChat(chat: Chat): void {
  stop(chat);
  const helper = state.helpers.get(chat.id);
  if (helper) retire(helper);
  state.forget?.(chat);
  const next = state.current === chat ? { ...unedited(state), current: blank(chat.private), opened: {}, shown: SHOWN } : {};
  change({ ...next, chats: state.chats.filter((other) => other.id !== chat.id), sure: "" });
  if (!chat.private) save();
  erase(chat);
}

export function line(): Line {
  if (state.line.text !== state.draft) state.line = ending(state.draft);
  return state.line;
}

export function type(draft: string, quiet = false): void {
  const before = state.draft.trim().length > 0;
  state.draft = draft;
  const now = draft.trim().length > 0;
  const marks = named(draft, state.added);
  const kept = state.added.filter((tab) => !tab.name || marks.some((mark) => mark.id === tab.id));
  const fewer = kept.length < state.added.length;
  if (fewer) state.added = kept;
  if (!quiet && (now !== before || fewer)) redraw();
  // A changed message starts over with a new helper, so the old one isn't woken up for it.
  if (now && !state.editing && !strays() && Date.now() > cold) helperFor(state.current);
}

// After a program couldn't start, the next letters don't try again right away. A question still does.
let cold = 0;
// A chat from outside, in a private window.
const strays = (): boolean => hidden() && !state.current.private && state.current.messages.length > 0;

// The clock of a running answer. Now and then what is there so far is saved, in case Ardia is closed meanwhile.
function tick(): void {
  if (!state.runs.size) {
    cancel(state.ticker);
    state.ticker = null;
  } else {
    let seconds = 0;
    state.ticker ??= every(1000, () => {
      soon();
      if (++seconds % 10 === 0 && [...state.runs.values()].some((run) => !run.chat.private)) save();
    });
  }
}

function retire(helper: Helper): void {
  helper.dead = true;
  cancel(helper.rest);
  if (state.helpers.get(helper.chat.id) === helper) state.helpers.delete(helper.chat.id);
  if (helper.chat.private && helper.by === "claude") erase(helper.chat);
  helper.local?.stop();
  if (helper.pid) kill(helper.pid, "term").catch(() => {});
}

// Whoever is turned off doesn't wait for a next question. An answer that is being written may finish.
export function dismiss(id: Id): void {
  for (const helper of [...state.helpers.values()]) if (helper.by === id && !helper.run) retire(helper);
}

function rest(helper: Helper): void {
  cancel(helper.rest);
  helper.rest = after(REST, () => {
    if (!helper.run) retire(helper);
  });
}

const LINKS: { [id in Id]: (wanted: Wanted) => Link } = { claude: claudeLink, codex: codexLink, antigravity: antigravityLink, openai: (wanted) => openaiLink(wanted, { baseUrl: "" }) };

function helperFor(chat: Chat): Helper {
  // By the time this runs you may be in another chat, with another model.
  const pick = chat === state.current ? using() : (chat.pick ?? using());
  const by = pick.provider;
  const effort = effortOf(pick);
  const secret = chat.private === true;
  // Antigravity has no tool to read one with.
  const skills = by === "antigravity" ? "" : skillsCatalog(enabledSkills(state.disabledSkills));
  // One that keeps a record can't go on once the chat is in a private window.
  const key = `${by} ${pick.model} ${effort} ${secret} ${by === "openai" ? revision() : ""} ${state.off[by] ? "off" : ""} ${skills}`;
  const old = state.helpers.get(chat.id);
  if (old && !old.dead && (old.run || old.key === key)) {
    if (!old.run) rest(old);
    return old;
  }
  if (old && !old.run) retire(old);
  for (const other of [...state.helpers.values()]) if (!other.run && !other.naming) retire(other);
  // Each keeps its own memory of a chat. Someone new in it gets what was said so far along with the question.
  if (chat.session && (chat.by ?? "claude") !== by) {
    erase({ session: chat.session, by: chat.by });
    Object.assign(chat, { session: "", seen: undefined, room: undefined, skills: undefined });
  }
  // Nothing is kept of a private chat, so a new run is told what was said so far, and the record from before goes.
  if (secret && chat.session) {
    if (!old) erase({ session: chat.session, by });
    Object.assign(chat, { session: "", seen: undefined, room: undefined, skills: undefined });
  }
  chat.by = by;
  const { storageDir } = paths() as { storageDir: string };
  const wanted: Wanted = { session: chat.session, model: modelOf(pick)?.full ?? pick.model, effort, folder: `${storageDir}/${FOLDER}`, private: secret, skills, room: modelOf(pick)?.room };
  const helper: Helper = { link: LINKS[by](wanted), local: null, by, chat, key, wanted, pid: 0, dead: false, run: null, stderr: "", splitter: new LineSplitter(), rest: null, ready: Promise.resolve(), tools: Promise.resolve(), naming: false, named: 0 };
  state.helpers.set(chat.id, helper);
  helper.ready = launch(helper);
  helper.ready.catch(() => {
    cold = Date.now() + 5000;
    retire(helper);
    checked();
  });
  rest(helper);
  return helper;
}

async function launch(helper: Helper): Promise<void> {
  if (state.off[helper.by]) throw new Error(`${provider(helper.by).name} is turned off. Turn it on in Settings, or pick another model.`);
  state.launching += 1;
  try {
    await mkdir(FOLDER, { recursive: true });
    if (helper.dead) return;
    if (helper.by === "openai") {
      const { baseUrl } = await readEndpoint();
      const local = openaiLink(helper.wanted, { baseUrl, apiKey: await keyOf(baseUrl) });
      helper.link = local;
      helper.local = local;
      local.start((events) => {
        heard(helper, events);
        if (helper.run) follow(helper.chat);
      });
      return;
    }
    const child = await startProgram(helper.link.program, helper.link.args, { cwd: FOLDER });
    helper.pid = child.id;
    if (helper.dead) {
      kill(child.id, "term").catch(() => {});
      return;
    }
    // If it has ended already, its own last words say more than this error does.
    await write(child.id, helper.link.open()).catch(() => {});
    const early = state.early;
    state.early = [];
    for (const item of early) {
      if ("output" in item && item.output.id === child.id) hear(helper, item.output);
      else if ("exit" in item && item.exit.id === child.id) gone(helper, item.exit);
      else state.early.push(item);
    }
  } finally {
    state.launching -= 1;
    if (!state.launching) state.early = [];
  }
}

function end(run: Run): void {
  if (state.runs.get(run.chat.id) !== run) return;
  run.asking?.answer(false);
  state.runs.delete(run.chat.id);
  run.free();
  run.suite.close();
  for (const suite of run.others.values()) suite.close();
  if (run.ring) run.ring = run.ring.then(() => unring(run.chat.id)).catch(() => {});
  run.reply.endedAt = Date.now();
  state.aimed = false;
  run.reply.text = run.reply.text.trim();
  run.chat.updatedAt = Date.now();
  if (run.helper) {
    run.helper.run = null;
    if (!run.helper.dead) rest(run.helper);
  }
  tick();
  save(run.chat);
  follow(run.chat);
}

function fail(run: Run, text: string): void {
  if (lostSession(text) && !run.retried) {
    run.retried = true;
    run.chat.session = "";
    run.chat.seen = undefined;
    run.chat.skills = undefined;
    if (run.helper) {
      run.helper.run = null;
      retire(run.helper);
    }
    void go(run);
    return;
  }
  Object.assign(run.reply, { error: true, problem: inWords(text, provider(run.helper?.by ?? state.provider).name) });
  run.chat.seen = undefined;
  if (run.helper) retire(run.helper);
  end(run);
}

const over = (run: Run) => run.stopped || state.runs.get(run.chat.id) !== run;

const HOLD_REFRESH = 200_000;

function steer(run: Run, tab = run.tab): Promise<unknown> {
  if (!tab || over(run)) return Promise.resolve();
  if (run.held.has(tab) && Date.now() - run.heldAt < HOLD_REFRESH) return run.ring ?? Promise.resolve();
  run.held.add(tab);
  run.ring = (run.ring ?? Promise.resolve())
    .then(async () => {
      if (over(run)) return;
      const tabs = [...run.held];
      const key = tabs.join("\0");
      if (key === run.heldKey && Date.now() - run.heldAt < HOLD_REFRESH) return;
      await ring(run.chat.id, tabs);
      run.heldKey = key;
      run.heldAt = Date.now();
    })
    .catch(() => {
      run.heldAt = 0;
    });
  return run.ring;
}

// What you allowed in a chat, and the addresses it was given. Never written down: it's gone when Ardia or the chat is.
type Known = { sites: Set<string>; seen: Set<string> };
const MOST_SEEN = 5_000;
const knowing = new WeakMap<Chat, Known>();
function knownIn(chat: Chat): Known {
  let all = knowing.get(chat);
  if (!all) knowing.set(chat, (all = { sites: new Set(), seen: new Set() }));
  return all;
}
function met(chat: Chat, text: string, given = ""): void {
  const { seen } = knownIn(chat);
  for (const url of addresses(text, given)) seen.add(url);
  for (const url of seen) {
    if (seen.size <= MOST_SEEN) break;
    seen.delete(url);
  }
}
// A site is its whole address up to the path, so mail.google.com isn't docs.google.com.
const siteOf = (url: string): string => {
  const to = address(url);
  return to ? to.url.slice(0, to.url.length - (to.rest || "/").length) : "";
};

// Where the user is now, compared to where they asked. Nothing is brought in front of them once they are somewhere else.
const aside = (run: Run): boolean => run.chat !== state.current || state.tab?.id !== run.home || !(state.open || onChatPage());

const tabOf = (id: string | null): Tab => (id === null ? null : id === state.tab?.id ? state.tab : (list() as NonNullable<Tab>[]).find((tab) => tab.id === id)) ?? null;

function siteFor(run: Run): Site {
  const gone = () => {
    if (over(run)) return "The user stopped this.";
    if (!run.tab) return "No page is attached to this message. Ask the user to open the page and attach it.";
    if (run.cut) return "The user detached the page, so leave it alone. Answer from what you already have.";
    const tab = tabOf(run.tab);
    if (!tab) return "The user closed that tab, so its page is gone. Answer from what you already have.";
    return pageOf(tab) ? "" : "That tab has moved to a page you can't read. Answer from what you already have.";
  };
  return {
    get tab() {
      return run.tab ?? "";
    },
    asked: run.asked,
    gone,
    here() {
      const problem = gone();
      if (problem) return problem;
      if (state.tab?.id !== run.tab) return "The user has another tab in front. You can still read and see the page they asked about, but clicking and typing there has to wait until they go back to it. Tell them that.";
      return state.open ? "" : "The user closed the chat beside the page, so you can't click or type there. Tell them.";
    },
    said: run.chat.messages.flatMap(({ role, text }) => (role === "user" ? [text] : [])),
    seen: (url) => knownIn(run.chat).seen.has(url),
    tabFor: (words) => matching(words, openTabs(Infinity, run.chat.private === true)),
    async go(to) {
      const behind = aside(run);
      let id: string | undefined = to.id;
      if (!behind) id = await state.visit?.(to).catch(() => "");
      else if (!id) {
        const [number] = await openBeside(run.chat, [to.url], () => over(run));
        id = run.chat.beside?.[number - 1];
      }
      if (!id) return { problem: "The tab couldn't be opened.", behind };
      if (over(run)) return { problem: "The user stopped this.", behind };
      if (!to.id) remember(run.chat, id);
      run.free();
      Object.assign(run, { tab: id, home: behind ? run.home : id, cut: false, free: pages.keep(id), still: Promise.resolve(null) });
      void steer(run);
      return { problem: "", behind };
    },
    beside: async (urls) => (over(run) ? [] : openBeside(run.chat, urls.slice(0, MOST), () => over(run))),
    readBeside: (number) => readBeside(run.chat, number),
    opened: () => numbered(run.chat).map(({ number, tab }) => ({ number, url: tab.url, title: tab.title })),
    async change(number, url) {
      const old = run.chat.beside?.[number - 1];
      const id = over(run) ? "" : await changeBeside(run.chat, number, url);
      if (id && run.tab === old) {
        run.free();
        Object.assign(run, { tab: id, home: id, cut: false, free: pages.keep(id), still: Promise.resolve(null) });
      }
      return id !== "";
    },
    shut: async (number) => !over(run) && closeBeside(run.chat, number),
    async at(number, job) {
      const id = await settledBeside(run.chat, number);
      if (!id || over(run)) return null;
      let suite = run.others.get(id);
      if (!suite) run.others.set(id, (suite = new Suite(`claude-${run.chat.id}-t${number}`)));
      const free = pages.keep(id);
      try {
        return await job(there(run, id, suite, this));
      } finally {
        free();
      }
    },
    stopped: () => over(run),
    steer: () => steer(run),
    own: false,
    suite: run.suite,
    url: () => tabOf(run.tab)?.url ?? "",
    tabs: () => openTabs(Infinity, run.chat.private === true),
    front: () => state.tab?.id === run.tab,
    still: () => run.still,
    ask: (ask) =>
      new Promise((resolve) => {
        const place = siteOf(ask.site), { sites } = knownIn(run.chat);
        if (!state.careful && (ask.step === "free" || (ask.step === "site" && sites.has(place)))) return resolve(!over(run));
        const answer = (yes: boolean, always = false) => {
          if (run.asking?.answer !== answer) return;
          if (yes && always && ask.step === "site" && place) sites.add(place);
          run.reply.waited = (run.reply.waited ?? 0) + Date.now() - run.asking.at;
          run.asking = null;
          resolve(yes && !over(run));
          soon();
        };
        run.asking = { ...ask, at: Date.now(), answer };
        soon();
      }),
    loading: () => tabOf(run.tab)?.loading === true,
    note(step) {
      if (over(run)) return;
      const steps = (run.reply.steps ??= []);
      if (steps.at(-1) !== step) steps.push(step);
      follow(run.chat);
    },
    readSkill: (name, file) => readSkill(name, file, state.disabledSkills),
    skillsAt(urls) {
      const here = enabledSkills(state.disabledSkills);
      return skillHint(unheard(run.chat, [...new Set(urls.flatMap((url) => skillsForUrl(here, url)))]));
    },
  };
}

// One of the tabs Claude opened, worked on where it is, whichever tab the user has in front.
function there(run: Run, id: string, suite: Suite, site: Site): Site {
  const gone = () => {
    if (over(run)) return "The user stopped this.";
    const tab = tabOf(id);
    return !tab ? "That tab was closed." : pageOf(tab) ? "" : "That tab has a page you can't read.";
  };
  return {
    ...site,
    own: true,
    tab: id,
    suite,
    gone,
    here: () => gone() || (state.tab?.id === id && state.open ? "" : "Clicking, typing and the like need that tab in front of the user. Use switch_tab for it first."),
    steer: () => steer(run, id),
    url: () => tabOf(id)?.url ?? "",
    front: () => state.tab?.id === id,
    loading: () => tabOf(id)?.loading === true,
    asked: run.asked,
  };
}

function answer(helper: Helper, call: Call): void {
  const reply = (result: unknown) => {
    if (helper.dead) return;
    if (helper.local) helper.local.result(call, result);
    else write(helper.pid, helper.link.answer(call, result)).catch(() => {});
  };
  if (call.method !== "tools/call") return reply(plainAnswer(call));
  const run = helper.run;
  helper.tools = helper.tools.then(async () => {
    const refused = { content: [{ type: "text", text: "That couldn't be done." }], isError: true };
    const result = run ? await use(call.name, call.input, siteFor(run)).catch(() => refused) : refused;
    if (run && !("isError" in result && result.isError)) for (const part of result.content) if (part.type === "text" && "text" in part) met(run.chat, part.text, JSON.stringify(call.input));
    reply(result);
  });
}

// Claude Code makes the title. It gives none for a question as short as "whos this", so those wait for the answer.
function nameChat(helper: Helper): void {
  const { chat } = helper;
  if (!helper.link.title || chat.named || helper.naming || helper.dead) return;
  const at = chat.messages.findIndex((message) => message.role === "user");
  const asked = chat.messages[at];
  const reply = chat.messages[at + 1];
  const answered = reply?.endedAt && !reply.error && reply.text;
  const known = answered ? 2 : 1;
  if (!asked || known <= helper.named || (!answered && asked.text.trim().split(/\s+/).length < 5)) return;
  Object.assign(helper, { naming: true, named: known });
  const about = [asked.text.slice(0, 900), asked.page ? `(On the page: ${asked.page.title.slice(0, 200)})` : "", answered ? `Answer: ${reply.text.slice(0, 700)}` : ""];
  write(helper.pid, helper.link.title(about.filter(Boolean).join("\n\n"))).catch(() => {});
}

function checked(): void {
  if (!state.checking) return;
  cancel(state.checking);
  change({ checking: null });
}

export function showUsage(): void {
  cancel(state.checking);
  if (state.provider !== "claude" || strays()) return change({ menu: "usage", checking: null });
  change({ menu: "usage", checking: after(CHECK, checked) });
  const helper = helperFor(state.current);
  const old = Date.now() - (state.limits?.at ?? 0) > FRESH;
  helper.ready.then(() => write(helper.pid, (helper.link.room?.() ?? "") + (old ? (helper.link.limits?.() ?? "") : ""))).catch(() => {});
}

function told(helper: Helper, id: string, data: unknown): void {
  const { chat } = helper;
  if (id === ASK.start) {
    learn("claude", claudeModels(fields(data).models));
  } else if (id === ASK.room) {
    chat.room = roomOf(data) ?? chat.room;
    if (!helper.run && state.chats.includes(chat)) save(chat);
    if (state.limits) checked();
  } else if (id === ASK.limits) {
    if (data) state.limits = limitsOf(data);
    if (chat.room) checked();
    if (!helper.dead && helper.link.room) write(helper.pid, helper.link.room()).catch(() => {});
  } else if (id === ASK.title) {
    helper.naming = false;
    const title = (data as { title?: unknown } | null)?.title;
    if (typeof title !== "string" || !title.trim()) return nameChat(helper);
    Object.assign(chat, { title: title.replace(/\s+/g, " ").trim(), named: true });
    chat.title = cut(chat.title, 80);
    save(chat);
    void renameFolder(chat);
    state.tabName = nameOfTab();
    state.nameTabs?.();
  } else return;
  soon();
}

function heard(helper: Helper, events: StreamEvent[]): void {
  for (const event of events) {
    if (event.kind === "told") {
      told(helper, event.id, event.data);
      continue;
    }
    if (event.kind === "limits") {
      if (helper.by === "codex") state.others.codex = codexLimits(event.info, state.others.codex);
      else state.limits = limitsAfter(state.limits, event.info);
      continue;
    }
    if (event.kind === "write") {
      if (!helper.dead) write(helper.pid, event.text).catch(() => {});
      continue;
    }
    if (event.kind === "models") {
      learn(helper.by, event.models);
      continue;
    }
    if (event.kind === "room") {
      helper.chat.room = event.room;
      soon();
      continue;
    }
    if (event.kind === "call") {
      answer(helper, event.call);
      continue;
    }
    if (event.kind === "session" && event.id !== helper.chat.session) {
      helper.chat.session = event.id;
      if (helper.run) save(helper.chat);
    }
    const run = helper.run;
    if (!run || run.stopped) {
      if (event.kind === "error" && lostSession(event.text)) helper.stderr = event.text;
      continue;
    }
    const reply = run.reply;
    if (event.kind === "text") reply.text += event.text;
    else if (event.kind === "block") run.blocks[event.at] = reply.text.length;
    else if (event.kind === "undo") reply.text = reply.text.slice(0, run.blocks[event.at] ?? 0);
    else if (event.kind === "break") {
      if (reply.text) reply.text = `${reply.text.trimEnd()}\n\n`;
    } else if (event.kind === "step") {
      if (reply.steps?.at(-1) !== event.text) (reply.steps ??= []).push(event.text);
    } else if (event.kind === "found") met(run.chat, event.text);
    else if (event.kind === "error") fail(run, event.text);
    else if (event.kind === "done") {
      if (!reply.text.trim()) reply.text = event.text || `${provider(helper.by).name} had nothing to add.`;
      if (run.seen) run.chat.seen = run.seen;
      end(run);
      nameChat(helper);
      if (helper.link.room) write(helper.pid, helper.link.room()).catch(() => {});
    }
  }
}

function take(helper: Helper, line: string): void {
  heard(helper, helper.link.hear(line));
}

function hear(helper: Helper, event: Output): void {
  if (event.stream === "stderr") helper.stderr = (helper.stderr + event.data).slice(-4096);
  else for (const line of helper.splitter.push(event.data)) take(helper, line);
  if (helper.run) follow(helper.chat);
}

function gone(helper: Helper, _event: Exited): void {
  for (const line of helper.splitter.finish()) take(helper, line);
  helper.dead = true;
  cancel(helper.rest);
  if (state.helpers.get(helper.chat.id) === helper) state.helpers.delete(helper.chat.id);
  if (lostSession(helper.stderr)) Object.assign(helper.chat, { session: "", seen: undefined, skills: undefined });
  if (helper.run && !helper.run.stopped) fail(helper.run, helper.stderr.trim() || `${provider(helper.by).name} stopped before it could finish.`);
}

function helperOf(pid: number): Helper | undefined {
  for (const helper of state.helpers.values()) if (helper.pid === pid) return helper;
  return undefined;
}

export function stop(chat: Chat = state.current): void {
  const run = state.runs.get(chat.id);
  if (!run) return;
  run.stopped = true;
  run.reply.stopped = true;
  run.chat.seen = undefined;
  if (run.helper) retire(run.helper);
  end(run);
}

function mark(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index++) hash = ((hash * 33) ^ text.charCodeAt(index)) >>> 0;
  return `${text.length}:${hash}`;
}

function earlier(chat: Chat): string {
  // Claude Code forgets an answer that was cut off, so what the user saw of it goes along.
  const half = chat.messages.at(-3);
  if (chat.session) return (half?.stopped || half?.error) && half.text ? `You (cut off here): ${half.text}`.slice(-RECAP) : "";
  const before = chat.messages.slice(0, -2).filter((message) => message.text && !message.error);
  return before.map((message) => `${message.role === "user" ? "User" : "You"}: ${message.text}`).join("\n\n").slice(-RECAP);
}

async function go(run: Run): Promise<void> {
  try {
    const helper = helperFor(run.chat);
    run.helper = helper;
    helper.run = run;
    cancel(helper.rest);
    const [prompt] = await Promise.all([run.ask(), helper.ready]);
    if (run.stopped || run.helper !== helper) return;
    if (helper.dead) return fail(run, helper.stderr.trim() || `${provider(helper.by).name} stopped before it could answer.`);
    if (helper.local) helper.local.send(prompt.text, prompt.picture);
    else {
      const line = helper.link.ask(prompt.text, prompt.picture);
      if (line) await write(helper.pid, line);
    }
    nameChat(helper);
  } catch (error) {
    if (run.stopped || !state.runs.has(run.chat.id)) return;
    fail(run, run.helper?.stderr.trim() || (error instanceof Error ? error.message : String(error)));
  }
}

// Each skill is mentioned once in a chat: whoever answers remembers it.
function unheard(chat: Chat, skills: Skill[]): Skill[] {
  const fresh = skills.filter((skill) => !chat.skills?.includes(skill.name));
  if (fresh.length) chat.skills = [...(chat.skills ?? []), ...fresh.map((skill) => skill.name)];
  return fresh;
}

// What went along with a question, so that trying again sends the same.
const sent = new WeakMap<Message, Asked>();

export async function send(raw: string): Promise<void> {
  const text = raw.trim();
  if (!text || busy()) return;
  if (state.editing) return amend(text, state.editing);
  const page = attached();
  const highlight = highlighted()?.text ?? "";
  const { added } = state;
  Object.assign(state, { draft: "", menu: null, dropped: highlight || state.dropped, added: [] });
  await ask(text, { page, tab: page && state.tab ? state.tab.id : null, highlight, added });
}

async function ask(text: string, along: Asked): Promise<void> {
  // What is asked in a private window isn't written down, so a chat from outside goes on in a copy and stays as it was.
  if (strays()) {
    const copy = branchOf(state.current, state.current.messages.length);
    openChat(copy);
  }
  const chat = state.current;
  const { page, tab, highlight, added } = along;
  const now = Date.now();
  chat.pick = using();
  if (!chat.title) chat.title = cut(text.replace(/\s+/g, " "), 80);
  chat.updatedAt = now;
  // Nothing asked in a private window is written down, here or by Claude Code.
  if (hidden()) chat.private = true;
  const asked: Message = { role: "user", text, at: now, page, highlight, tabs: added.map(({ url, title, favicon, name }) => ({ url, title, favicon, name })) };
  sent.set(asked, along);
  chat.messages.push(asked);
  const reply: Message = { role: "assistant", text: "", at: now, steps: [] };
  chat.messages.push(reply);
  state.chats = fewer([chat, ...state.chats.filter((other) => other.id !== chat.id)]);
  const free = tab ? pages.keep(tab) : () => {};
  // Antigravity writes down every chat and offers no way to leave that out.
  if (chat.private && state.provider === "antigravity") {
    Object.assign(reply, { error: true, problem: "Antigravity keeps its own record of every chat, so it isn't used in private windows. Pick another model below.", endedAt: now });
    Object.assign(state, { stick: true, scroll: state.scroll + 1 });
    return free(), redraw();
  }
  const reading = tab ? pages.readPage(tab) : Promise.resolve(null);
  const still = tab ? pages.picture(tab) : Promise.resolve(null);
  const seeing = wantsPicture(text) ? still : Promise.resolve(null);
  const visiting = Promise.all(added.map(async (tab) => ({ page: tab, read: await pages.readTab(tab.id) })));
  void refreshSkills();
  const prompt = async () => {
    const [read, tabs, shown] = await Promise.all([reading, visiting, seeing]);
    met(chat, [text, highlight, ...[read, ...tabs.map((tab) => tab.read)].map((page) => (page ? `${page.url}\n${page.text}` : ""))].join("\n"));
    const here = enabledSkills(state.disabledSkills);
    const called = explicitSkills(here, text);
    let skills = "";
    // Antigravity has no tool to read one with, so those you call go along whole. By now you may be in another chat, with another model.
    const whole = run.helper?.by === "antigravity";
    // A custom server remembers nothing from one question to the next.
    if (run.helper?.by === "openai") chat.skills = undefined;
    if (whole) skills = called.map((skill) => skillBlock(skill.name, skill.body)).join("\n\n");
    else {
      const fitting = skillsForMessage(here, text, [...(page ? [page.url] : []), ...added.map((one) => one.url)]);
      skills = skillHint(unheard(chat, fitting.filter((skill) => !called.includes(skill))), called);
    }
    const all: Sent = { page: null, highlight, earlier: earlier(chat), tabs, own: numbered(chat).map(({ number, tab }) => ({ number, url: tab.url })), skills };
    if (page && !read) all.page = "unreadable";
    else if (read) {
      run.seen = `${read.url} ${mark(read.text)}`;
      all.page = chat.session && chat.seen === run.seen ? "same" : read;
      if (all.page !== "same" && !reply.steps?.length) (reply.steps ??= []).push(highlight ? "Read the page and your highlight" : "Read the page");
    }
    const others = tabs.filter((tab) => tab.read).length;
    if (others && !reply.steps?.some((step) => step.includes("other tab"))) (reply.steps ??= []).push(others === 1 ? "Read 1 other tab" : `Read ${others} other tabs`);
    const picture = shown === pages.PRIVATE ? null : shown;
    if (picture) (reply.steps ??= []).push(LOOKED);
    if (whole) for (const step of called.map((skill) => `Used skill: ${skill.name}`)) if (!reply.steps?.includes(step)) (reply.steps ??= []).push(step);
    return { text: promptFor(text, page, all), picture };
  };
  const run: Run = { chat, reply, asked: text, home: state.tab?.id ?? null, ring: null, suite: new Suite(`claude-${chat.id}`), others: new Map(), held: new Set(), heldKey: "", heldAt: 0, tab, cut: false, free, still, asking: null, helper: null, ask: prompt, stopped: false, seen: "", retried: false, blocks: [] };
  state.runs.set(chat.id, run);
  Object.assign(state, { stick: true, scroll: state.scroll + 1 });
  redraw();
  tick();
  save(chat);
  await go(run);
}

const tabsNow = () => (list() as NonNullable<Tab>[]).filter((tab) => !tab.private && pageOf(tab) !== null);
const openAt = (page: Page, all = tabsNow()) => all.find((tab) => tab.url === page.url);
const tabsAlong = (asked: Message, all = tabsNow()): Added[] =>
  (asked.tabs ?? []).flatMap((page) => {
    const found = openAt(page, all);
    return found ? [{ ...page, id: found.id }] : [];
  });

// Only the first messages of a chat stay. In a branch that can be fewer than came along.
function shorten(chat: Chat, most: number): void {
  chat.messages.splice(most);
  if (chat.from) chat.from.at = Math.min(chat.from.at, most);
}

// A chat of its own with the first messages of another one, which stays as it is.
function branchOf(chat: Chat, most: number): Chat {
  const name = cut(chat.title.replace(/ \(Branch \d+\)$/, ""), 60) || "Chat";
  let number = 1;
  while (chatsHere().some((other) => other.title === `${name} (Branch ${number})`)) number += 1;
  const messages = chat.messages.slice(0, most).map((message) => {
    const copy = { ...message };
    const along = sent.get(message);
    if (along) sent.set(copy, along);
    return copy;
  });
  const made: Chat = { ...blank(), title: `${name} (Branch ${number})`, named: true, from: { id: chat.id, title: chat.title, at: most }, messages };
  if (chat.pick) made.pick = { ...chat.pick };
  if (chat.private) made.private = true;
  state.chats = fewer([made, ...state.chats]);
  return made;
}

export function branch(message: Message): void {
  const at = state.current.messages.indexOf(message);
  if (at < 0) return;
  const made = branchOf(state.current, at + 1);
  openChat(made);
  save(made);
}

export const originOf = (chat: Chat): Chat | undefined => chatsHere().find((other) => other.id === chat.from?.id);

export function edit(message: Message): void {
  if (busy()) return;
  const { draft, added } = unedited(state);
  const open = tabsNow();
  change({ editing: { message, draft, added }, draft: message.text, added: sent.get(message)?.added.filter((tab) => open.some((other) => other.id === tab.id)) ?? tabsAlong(message, open), menu: null });
}

export const leaveEdit = (): void => change(unedited(state));

// The last question is asked again in its place. An earlier one goes on in a branch, so nothing that came after it is lost.
async function amend(text: string, { message }: Editing): Promise<void> {
  const chat = state.current;
  const at = chat.messages.indexOf(message);
  const { added } = state;
  Object.assign(state, unedited(state), { menu: null });
  if (at < 0) return redraw();
  const old = sent.get(message)?.tab;
  const open = message.page ? tabsNow() : [];
  const tab = message.page ? (open.find((other) => other.id === old) ?? openAt(message.page, open) ?? null) : null;
  const along: Asked = { page: message.page ? (pageOf(tab) ?? message.page) : null, tab: tab?.id ?? null, highlight: message.highlight ?? "", added };
  if (at < chat.messages.length - 2) openChat(branchOf(chat, at));
  else {
    const helper = state.helpers.get(chat.id);
    if (helper) retire(helper);
    // Whoever answers still remembers the old question, so the chat goes on with a new memory of what came before it.
    if (chat.session) erase(chat);
    Object.assign(chat, { session: "", seen: undefined, room: undefined, skills: undefined });
    shorten(chat, at);
    if (!at && !chat.from) Object.assign(chat, { title: "", named: undefined });
  }
  await ask(text, along);
}

export function retry(): void {
  const chat = state.current;
  const [asked, reply] = chat.messages.slice(-2);
  if (busy() || !(reply?.error || reply?.stopped) || asked?.role !== "user") return;
  const open = sent.has(asked) ? [] : tabsNow();
  const again = sent.get(asked) ?? {
    page: asked.page ?? null,
    tab: (asked.page && openAt(asked.page, open)?.id) ?? null,
    highlight: asked.highlight ?? "",
    added: tabsAlong(asked, open),
  };
  shorten(chat, chat.messages.length - 2);
  void ask(asked.text, again);
}

function known(value: unknown): Chat[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (chat): chat is Chat =>
      chat !== null && typeof chat === "object" && typeof chat.id === "string" && typeof chat.title === "string" && Array.isArray(chat.messages) && chat.messages.every((message: unknown) => typeof fields(message).text === "string"),
  );
}

function onTab(next: Tab): void {
  const before = state.tab;
  state.tab = next;
  if (next?.id !== before?.id) {
    Object.assign(state, { highlight: null, dropped: "", usePage: true });
    look();
    soon();
    return;
  }
  if (!next || !before) return;
  if ((pageOf(next) === null) !== (pageOf(before) === null)) look();
  if (before.loading && !next.loading) pages.reloaded();
  if (next.url !== before.url || next.title !== before.title || next.favicon !== before.favicon) soon();
}

// Half of the 16 calls Ardia lets wait at once, so there is room for others.
const READS = 8;
// All or nothing: a chat that couldn't be read would look like a deleted one.
async function stored(): Promise<Chat[]> {
  for (let tries = 0; tries < 5; tries++) {
    try {
      const names = ((await keys()) as string[]).filter((name) => name.startsWith(KEY));
      const before = await get(OLD);
      const each: unknown[] = [];
      for (let at = 0; at < names.length; at += READS) each.push(...(await Promise.all(names.slice(at, at + READS).map((name) => get(name)))));
      const chats = known(each);
      const ids = new Set(chats.map((chat) => chat.id));
      written.clear();
      changed.clear();
      for (const chat of chats) written.set(chat.id, stamp(chat));
      old = before !== null && before !== undefined;
      state.loaded = true;
      // Ardia was closed while they moved: what has a new place already is the newer one.
      return [...chats, ...known(before).filter((chat) => !ids.has(chat.id))].sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      await nap(400);
    }
  }
  return [];
}

export async function start(): Promise<void> {
  state.tab = active();
  if (!started) {
    started = true;
    cli.changed = soon;
    pages.start((highlight) => {
      if (!highlight && !state.highlight) return;
      state.highlight = highlight;
      if (!highlight) state.dropped = "";
      soon();
    });
    const look = (tab: Tab) => {
      paged = null;
      if (tab && onChatPage(tab)) soon();
    };
    for (const event of [activeChanged, updated]) event.on(look);
    closed.on(() => void (paged = null));
    activeChanged.on(onTab);
    updated.on((next: Tab) => {
      if (next && next.id === state.tab?.id) onTab(next);
    });
    output.on((event: Output) => {
      const helper = helperOf(event.id);
      if (helper) hear(helper, event);
      else if (state.launching) state.early.push({ output: event });
    });
    exit.on((event: Exited) => {
      const helper = helperOf(event.id);
      if (helper) gone(helper, event);
      else if (state.launching) state.early.push({ exit: event });
    });
    void recallLook(redraw);
    void recallScale(redraw);
    themeChanged.on(() => {
      resetTheme();
      redraw();
      void askLook(redraw);
    });
    startBeside();
    state.keepChoices = keepChoices;
  }
  const [chats, choices] = await Promise.all([stored(), get("choices").catch(() => null), recall(), readEndpoint()]);
  const saved = chats.filter((chat) => !state.chats.some((other) => other.id === chat.id));
  for (const chat of saved) {
    let repaired = false;
    for (const message of chat.messages) {
      if (message.role !== "assistant" || message.endedAt) continue;
      Object.assign(message, { endedAt: message.at, stopped: true });
      repaired = true;
      void unring(chat.id).catch(() => {});
    }
    if (repaired) save(chat);
  }
  const early = state.chats.length > 0;
  state.chats = fewer([...state.chats, ...saved]);
  if (early) save();
  const kept = fields(choices);
  state.side = kept.side !== false;
  state.cliHidden = kept.cliHidden === true;
  state.careful = kept.careful === true;
  state.disabledSkills = Object.fromEntries(Object.entries(fields(kept.disabledSkills)).filter((one): one is [string, true] => one[1] === true));
  state.last = pickIn(kept) ?? state.last;
  state.usual = pickIn(kept.usual);
  Object.assign(state, state.last);
  seat();
  void refreshSkills(true).then((changed) => changed && soon());
  redraw();
}
