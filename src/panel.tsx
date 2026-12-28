/** @jsxImportSource ./size */
import type { ViewContext } from "ardia/ui";
import { Animated, Canvas, Favicon, Icon, NativeSlot, ScrollView, TextInput } from "ardia/widgets";
import { writeText } from "ardia/clipboard";
import { question } from "./act";
import { after } from "./after";
import { dark as isDark } from "./look";
import { menuModels } from "./accounts";
import { PushButton, onInk } from "./form";
import { MAX_ADDED, SHOWN, asking, attached, branch, busy, change, chatsHere, choose, deleteChat, dropHighlight, edit, effortNow, highlighted, keepChoices, leaveEdit, limitsNow, modelNow, openChat, openTabs, originOf, ours, pageOf, redraw, retry, send, showUsage, state, sticks, stop, toggleTab, usePage } from "./chat";
import type { Added, Chat, Desk, Message } from "./chat";
import { hostOf } from "./claude";
import { CLI_OFF, cli, watchCli } from "./drive";
import type { Page } from "./claude";
import { mark } from "./logo";
import { PROVIDERS, effortCalled, planCalled, provider } from "./providers";
import type { Id } from "./providers";
import { Rich, Said, keepOnly } from "./rich";
import { pointer } from "./select";
import { Surface } from "./surface";
import { Back, Mark, Settings, openSettings, openSetup } from "./settings";
import { BORN, RULER, ruled, scaled } from "./size/scale";
import { cut } from "./text";
import { clock, day, span } from "./time";
import { aim, aimSkill, mention, pickSkill, pickTab, skillMenu } from "./mention";
import type { Skill } from "./skills";
import { Written, box, choices, freshChat, handOver, openMenu, submit, takeKeys, wrote } from "./typing";
import { left, short } from "./usage";

type Viewport = { scrollTop: number; viewportHeight: number; contentHeight: number };

export const modelName = () => modelNow()?.name ?? "Pick a model";
export const effortName = () => effortCalled(effortNow());

const entrance = { menu: null as string | null, ready: false };

// Ardia lets the pointer through whatever lies on top, so while a menu is open nothing under it may react.
export const lit = (look: string): string => (state.menu ? "" : look);

export function entered(menu: string | null): boolean {
  if (menu !== entrance.menu) {
    entrance.menu = menu;
    entrance.ready = false;
    if (menu) {
      after(16, () => {
        if (entrance.menu !== menu) return;
        entrance.ready = true;
        change({});
      });
    }
  }
  return entrance.ready;
}

// For every button you may want while an answer comes in.
export const steady = {
  onHover: (event: { hovered: boolean }) => void (state.aimed = event.hovered),
  onMouseMove: () => void (state.aimed = true),
};

export function IconButton(props: { icon: string; size?: number; live: boolean; onPress: () => void }) {
  return (
    <div
      class={`size-[28px] shrink-0 flex items-center justify-center rounded-[8px] ${lit("cursor-pointer hover:bg-surface-hover active:bg-selected")}`}
      onClick={props.live ? () => props.onPress() : undefined}
      {...steady}
    >
      <Icon name={props.icon} size={props.size ?? 15} color="muted" />
    </div>
  );
}

function PageCard(props: { page: Page; live?: boolean; onRemove?: () => void }) {
  return (
    <div class="flex flex-row items-center gap-[9px] w-[212px] max-w-full p-[6px] rounded-[13px] border border-border bg-subtle">
      <div class="size-[32px] shrink-0 flex items-center justify-center rounded-[8px] bg-surface-hover">
        <Favicon url={props.page.url} favicon={props.page.favicon ?? undefined} title={props.page.title} size={20} />
      </div>
      <div class="flex flex-col flex-1 min-w-0">
        <div class="truncate text-[12.5px] leading-[16px] font-medium text-foreground">{props.page.title}</div>
        <div class="truncate text-[11.5px] leading-[15px] text-muted">{hostOf(props.page.url)}</div>
      </div>
      {props.onRemove ? (
        <div class={`size-[20px] shrink-0 flex items-center justify-center rounded-full ${lit("cursor-pointer hover:bg-surface-hover")}`} onClick={props.live ? () => props.onRemove?.() : undefined}>
          <Icon name="xmark" size={9} color="muted" />
        </div>
      ) : null}
    </div>
  );
}

export function TabChip(props: { page: Page; live?: boolean; onRemove?: () => void }) {
  return (
    <div class="flex flex-row items-center gap-[6px] h-[28px] max-w-[212px] min-w-0 px-[8px] rounded-[9px] border border-border bg-subtle">
      <Favicon url={props.page.url} favicon={props.page.favicon ?? undefined} title={props.page.title} size={14} />
      <div class="flex-1 min-w-0 truncate text-[12px] leading-[16px] text-foreground">{props.page.title}</div>
      {props.onRemove ? (
        <div class={`size-[16px] shrink-0 flex items-center justify-center rounded-full ${lit("cursor-pointer hover:bg-surface-hover")}`} onClick={props.live ? () => props.onRemove?.() : undefined}>
          <Icon name="xmark" size={8} color="muted" />
        </div>
      ) : null}
    </div>
  );
}

function Quote(props: { text: string; lines: string; live?: boolean; onRemove?: () => void }) {
  return (
    <div class="flex flex-row items-center gap-[9px] w-full min-w-0 pl-[10px] border-l-2 border-accent">
      <div class={`flex-1 min-w-0 overflow-hidden text-ellipsis ${props.lines} text-[12.5px] leading-[18px] text-muted`}>{cut(props.text.replace(/\s+/g, " "), 400)}</div>
      {props.onRemove ? (
        <div
          class={`size-[20px] shrink-0 flex items-center justify-center rounded-full ${lit("cursor-pointer hover:bg-surface-hover")}`}
          onClick={props.live ? () => props.onRemove?.() : undefined}
        >
          <Icon name="xmark" size={9} color="muted" />
        </div>
      ) : null}
    </div>
  );
}

const copyKey = (message: Message): number => (message.role === "user" ? -message.at : message.at);

function Copy(props: { message: Message; text: string; live: boolean }) {
  const mine = copyKey(props.message);
  const press = () => {
    if (state.over) return;
    writeText(props.text).catch(() => {});
    change({ copied: mine });
    after(1500, () => {
      if (state.copied === mine) change({ copied: 0 });
    });
  };
  return <IconButton icon={state.copied === mine ? "checkmark" : "doc.on.doc"} size={13} live={props.live} onPress={press} />;
}

// Its place is always kept free, so nothing jumps when the pointer comes by.
function Under(props: { message: Message; live: boolean; big?: boolean }) {
  const { message, live, big } = props;
  const shown = state.under === message.at;
  return (
    <div class={`flex flex-row items-center w-full h-[28px] justify-end mr-[-4px] ${big ? "mt-[-1px]" : "mt-[-4px]"}`}>
      {shown ? <div class={`mr-[3px] ${big ? "text-[13px]" : "text-[12px]"} leading-[16px] text-muted`}>{clock(message.at)}</div> : null}
      {shown ? <Copy message={message} text={message.text} live={live} /> : null}
      {shown && !busy() ? (
        <IconButton
          icon="pencil"
          size={15}
          live={live}
          onPress={() => {
            if (state.over) return;
            edit(message);
            takeKeys(true);
          }}
        />
      ) : null}
    </div>
  );
}

// Over the reply box while it holds a message you already sent.
export function Changing(props: { live: boolean; class: string }) {
  if (!state.editing) return null;
  return (
    <div class={`flex flex-row items-center gap-[7px] w-full h-[24px] ${props.class}`}>
      <Icon name="pencil" size={11} color="muted" />
      <div class="flex-1 min-w-0 truncate text-[12px] leading-[16px] text-muted">Editing your message</div>
      <div class={`size-[20px] shrink-0 flex items-center justify-center rounded-full ${lit("cursor-pointer hover:bg-surface-hover")}`} onClick={props.live ? leaveEdit : undefined}>
        <Icon name="xmark" size={9} color="muted" />
      </div>
    </div>
  );
}

function Branched(props: { chat: Chat; live: boolean; big?: boolean }) {
  const { chat, live, big } = props;
  const origin = originOf(chat);
  const name = origin?.title || chat.from?.title || "Chat";
  return (
    <div class={`flex flex-row items-center gap-[12px] w-full min-w-0 ${big ? "mt-[30px] text-[13px]" : "mt-[20px] text-[12px]"} leading-[18px]`}>
      <div class="grow shrink-0 basis-[16px] h-px bg-border" />
      <div class="flex flex-row items-center gap-[7px] min-w-0">
        <Icon name="arrow.triangle.branch" size={12} color="muted" />
        <div class="shrink-0 font-medium text-muted">Branched from</div>
        <div class={`min-w-0 truncate font-medium ${origin ? `text-accent ${lit("cursor-pointer hover:opacity-80")}` : "text-muted"}`} onClick={origin ? clear(live, () => openChat(origin)) : undefined}>
          {name}
        </div>
      </div>
      <div class="grow shrink-0 basis-[16px] h-px bg-border" />
    </div>
  );
}

// Ardia drops what the pointer does while the view is being redrawn, as it often is while an answer comes in.
// So moving over a message counts as well as entering it, and moving elsewhere as well as leaving it.
let seen = 0;
function point(at: number): void {
  if (at === state.under) return;
  state.under = at;
  redraw();
}
const elsewhere = () => {
  if (Date.now() - seen > 60) point(0);
};

function Sent(props: { message: Message; live: boolean; big?: boolean }) {
  const { message, live } = props;
  const inside = () => {
    seen = Date.now();
    point(message.at);
  };
  const hover = (event: { hovered: boolean }) => {
    if (event.hovered) inside();
    else if (state.under === message.at) point(0);
  };
  return (
    <div class="flex flex-col items-end gap-[7px] w-full" onHover={live ? hover : undefined} onMouseMove={live ? inside : undefined}>
      {props.message.page ? <PageCard page={props.message.page} /> : null}
      {props.message.tabs?.length ? (
        <div class="flex flex-row flex-wrap justify-end gap-[6px] w-full">
          {props.message.tabs.map((tab, index) => (
            <TabChip key={index} page={tab} />
          ))}
        </div>
      ) : null}
      {props.message.highlight ? (
        <div class="w-[88%] min-w-0">
          <Quote text={props.message.highlight} lines="line-clamp-3" />
        </div>
      ) : null}
      <div class={`flex flex-col min-w-0 text-foreground ${props.big ? "max-w-[78%] px-[12px] py-[6px] rounded-[16px] bg-foreground/8 text-[14px] leading-[20px]" : "max-w-[88%] px-[13px] py-[7px] rounded-[17px] bg-selected text-[13.5px] leading-[20px]"}`}>
        <Said owner={message} text={message.text} big={props.big} />
      </div>
      <Under message={message} live={live} big={props.big} />
    </div>
  );
}

const STEPS: [RegExp, string][] = [
  [/^Read/, "doc.plaintext"],
  [/^Used skill/, "sparkles"],
  [/^Looked/, "eye"],
  [/^(Searched|Opened|Switched|Changed)/, "globe"],
  [/^Closed/, "xmark"],
  [/^(No connection|Claude is busy)/, "arrow.clockwise"],
  [/^You said no/, "hand.raised"],
  [/^Scrolled/, "arrow.up.arrow.down"],
  [/^(Went|Reloaded)/, "arrow.clockwise"],
  [/^(Clicked|Double|Chose|Dragged|Ticked|Unticked)/, "cursorarrow"],
];
const stepIcon = (step: string): string => STEPS.find(([sign]) => sign.test(step))?.[1] ?? "keyboard";

// While the pointer is on the button that floats over the chat, what lies under it doesn't react.
const clear = (live: boolean, job: () => void) => (live ? () => void (state.over || job()) : undefined);

function Reply(props: { message: Message; id: string; last: boolean; live: boolean; now: number; big?: boolean }) {
  const { message, id, last, live, now, big } = props;
  const working = !message.endedAt;
  const steps = message.steps ?? [];
  const open = state.opened[id] ?? working;
  const took = span((message.endedAt ?? now) - message.at - (message.waited ?? 0));
  const status = working && last && asking() ? "Waiting for you" : working ? `Working for ${took}` : message.stopped ? ((message.endedAt ?? 0) - message.at < 500 ? "Stopped" : `Stopped after ${took}`) : `Worked for ${took}`;
  const held = working && last && asking() !== null;
  // Chats from before this version have the problem in the text itself.
  const problem = message.error ? (message.problem ?? message.text) : "";
  const text = message.error && message.problem === undefined ? "" : message.text;
  const quiet = message.error && !steps.length && !text;
  const again = last && message.stopped && !message.error;
  return (
    <div class="flex flex-col w-full min-w-0">
      {quiet ? null : <div
        class={`flex flex-row items-center gap-[6px] ${big ? "text-[14px]" : "text-[13px]"} leading-[20px] text-muted ${steps.length ? lit("cursor-pointer") : ""}`}
        onClick={clear(live && steps.length > 0, () => change({ opened: { ...state.opened, [id]: !open } }))}
      >
        {working && !message.text && !held ? (
          <Animated opacity={Math.floor(Math.max(0, now - message.at) / 1000) % 2 ? 0.55 : 1} durationMs={950} easing="ease-in-out">
            <div>{status}</div>
          </Animated>
        ) : (
          <div>{status}</div>
        )}
        {steps.length ? <Icon name={open ? "chevron.down" : "chevron.right"} size={9} color="muted" /> : null}
      </div>}
      {open
        ? steps.map((step, index) => (
            <div key={index} class="flex flex-row items-center gap-[9px] mt-[8px] text-[13px] leading-[20px]">
              <Icon name={stepIcon(step)} size={13} color="muted" />
              <div class={`flex-1 min-w-0 truncate ${working && !message.text && index === steps.length - 1 ? "text-foreground" : "text-muted"}`}>{step}</div>
            </div>
          ))
        : null}
      {text ? (
        <div class={`${big ? "mt-[8px]" : "mt-[12px]"} w-full min-w-0`}>
          <Rich owner={message} source={text} growing={working} big={big} />
        </div>
      ) : null}
      {problem ? (
        <div class={`${quiet ? "" : "mt-[12px]"} w-full min-w-0`}>
            <div class="flex flex-row gap-[9px] w-full p-[11px] rounded-[13px] bg-subtle">
              <div class="pt-[3px] shrink-0">
                <Icon name="exclamationmark.circle.fill" size={14} color="danger" />
              </div>
              <div class="flex flex-col flex-1 min-w-0 gap-[6px] text-[13px] leading-[19px] text-foreground">
                <div>{problem}</div>
                {last ? (
                  <div class="flex flex-row flex-wrap gap-y-[4px]">
                    <div class={`font-medium text-accent ${lit("cursor-pointer hover:opacity-80")}`} onClick={clear(live, retry)}>
                      Try Again
                    </div>
                    {/Settings|signed in|couldn't find/.test(problem) ? (
                      <div class={`ml-[14px] font-medium text-accent ${lit("cursor-pointer hover:opacity-80")}`} onClick={clear(live, openSettings)}>
                        Open Settings
                      </div>
                    ) : null}
                    {/Start a new/.test(problem) ? (
                      <div class={`ml-[14px] font-medium text-accent ${lit("cursor-pointer hover:opacity-80")}`} onClick={clear(live, freshChat)}>
                        New Chat
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
        </div>
      ) : null}
      {!working && (text || again) ? (
        <div class={`flex flex-row items-center gap-[4px] ml-[-7px] ${big ? "mt-[12px]" : "mt-[8px]"}`}>
          {text ? <Copy message={message} text={text} live={live} /> : null}
          {text ? (
            <IconButton
              icon="arrow.triangle.branch"
              size={13}
              live={live}
              onPress={() => {
                if (state.over) return;
                branch(message);
                takeKeys(true);
              }}
            />
          ) : null}
          {again ? <IconButton icon="arrow.clockwise" size={13} live={live} onPress={() => void (state.over || retry())} /> : null}
          <div class={`${big ? "text-[13px]" : "text-[12px]"} leading-[16px] text-muted`}>{clock(message.endedAt ?? message.at)}</div>
        </div>
      ) : null}
    </div>
  );
}

// An answer that grows keeps its end in view, until you scroll up. Back near the end it follows again.
let way = 0;
let tall = false;
function turned(event: { dy: number }, seat?: Desk): void {
  if (event.dy) way = event.dy;
  if (way > 0 && tall) sticks(false, seat);
}
function scrolled(view: Viewport, seat?: Desk): void {
  tall = view.contentHeight > view.viewportHeight + 1;
  if (way < 0 && view.contentHeight - view.viewportHeight - view.scrollTop < 48) sticks(true, seat);
}

// Ardia gives up on a view of more than 50,000 pieces, so a very long chat is shown a part at a time. This many letters are safe, also with all of it selected.
const MOST_SHOWN = 60_000;
let part = { of: [] as Message[], many: 0, to: 0 };

export function Talk(props: { chat: Chat; live: boolean; now: number; big?: boolean; seat?: Desk }) {
  const { chat, live, now, big, seat } = props;
  keepOnly(chat);
  // An earlier part is left by itself when you ask something new.
  const to = part.of === chat.messages && part.many === chat.messages.length ? part.to : chat.messages.length;
  let from = to;
  for (let letters = 0; from > 0 && to - from < state.shown; from--) if ((letters += chat.messages[from - 1].text.length) > MOST_SHOWN && from < to) break;
  const full = from > 0 && to - from < state.shown;
  const turn = (to: number, shown: number, stick = false) => {
    part = { of: chat.messages, many: chat.messages.length, to };
    change({ shown, stick, scroll: state.scroll + 1 });
  };
  if (state.stick) state.over = false;
  return (
    <div class="relative flex flex-col flex-1 min-h-0 w-full">
    <ScrollView
      key={chat.id}
      class="flex-1 min-h-0 w-full"
      scrollTop={10_000_000}
      scrollNonce={state.scroll}
      onViewport={(view: Viewport) => scrolled(view, seat)}
      onWheel={(event: { dy: number }) => turned(event, seat)}
    >
      <div class={`flex flex-col w-full min-w-0 ${big ? "items-center px-[14px] pt-[31px] pb-[28px]" : "px-[16px] pt-[8px] pb-[20px]"}`} onMouseMove={live && state.under ? elsewhere : undefined}>
      <div class={`relative flex flex-col w-full min-w-0 ${big ? "max-w-[832px]" : ""}`}>
        <Canvas class="absolute inset-0" commands={[]} {...(live ? pointer : {})} />
        {from ? (
          <div class="flex flex-row justify-center pb-[18px]">
            <div
              class={`px-[10px] py-[4px] rounded-[8px] text-[12px] leading-[16px] text-muted ${lit("cursor-pointer hover:bg-surface-hover")}`}
              onClick={clear(live, () => (full ? turn(Math.min(from + 1, to - 1), state.shown) : change({ shown: state.shown + SHOWN * 2, stick: false })))}
            >
              Show earlier messages
            </div>
          </div>
        ) : null}
        {chat.messages.slice(from, to).map((message, offset) => {
          const index = from + offset;
          const before = chat.messages[index - 1];
          const stamped = message.role === "user" && (!before || message.at - before.at > 600_000);
          return (
            <div key={index} class={`flex flex-col w-full min-w-0 ${offset === 0 ? "" : message.role === "user" ? "mt-[26px]" : big ? "mt-[4px]" : "mt-[-2px]"}`}>
              {index === 0 && chat.from?.at === 0 ? <div class="w-full pb-[26px]"><Branched chat={chat} live={live} big={big} /></div> : null}
              {stamped ? (
                <div class={`flex flex-row justify-center gap-[4px] leading-[16px] text-muted ${big ? "pb-[17px] text-[13px]" : "pb-[14px] text-[12px]"}`}>
                  <div class={big ? "" : "font-medium"}>{day(message.at, now)}</div>
                  <div>{clock(message.at)}</div>
                </div>
              ) : null}
              {message.role === "user" ? <Sent message={message} live={live} big={big} /> : <Reply message={message} id={`${index}`} last={index === chat.messages.length - 1} live={live} now={now} big={big} />}
              {chat.from?.at === index + 1 ? <Branched chat={chat} live={live} big={big} /> : null}
            </div>
          );
        })}
        {to < chat.messages.length ? (
          <div class="flex flex-row justify-center pt-[18px]">
            <div class={`px-[10px] py-[4px] rounded-[8px] text-[12px] leading-[16px] text-muted ${lit("cursor-pointer hover:bg-surface-hover")}`} onClick={clear(live, () => turn(chat.messages.length, SHOWN, true))}>
              Back to the latest
            </div>
          </div>
        ) : null}
      </div>
      </div>
    </ScrollView>
    {state.stick ? null : (
      <div class="absolute bottom-[8px] left-0 right-0 flex flex-row justify-center">
        <div
          class={`relative size-[30px] rounded-full shadow-md ${lit("cursor-pointer")}`}
          onHover={(event: { hovered: boolean }) => (state.over = state.aimed = event.hovered)}
          onClick={live ? () => (to < chat.messages.length ? turn(chat.messages.length, SHOWN, true) : change({ stick: true, scroll: state.scroll + 1 })) : undefined}
        >
          <Surface kind="menu" radius={15} />
          <div class="absolute inset-0 flex items-center justify-center rounded-full border border-border">
            <Icon name="arrow.down" size={12} color="foreground" />
          </div>
        </div>
      </div>
    )}
    </div>
  );
}

// A menu's rows in the order the arrow keys go through them. Pointer and keys light up the same single row.
function add(job: () => void): number {
  return choices.list.push(job) - 1;
}
const aims = (index: number) => (event: { hovered: boolean }) => {
  const aim = event.hovered ? index : state.aim === index ? -1 : state.aim;
  if (aim !== state.aim) change({ aim });
};

// The sheet over a menu closes it, but not when the click landed on something in the menu that keeps it open.
let kept = false;
const keeps = (job: () => void) => () => {
  kept = true;
  job();
};
export function closeMenu(): void {
  after(0, () => {
    if (!kept) change({ menu: null });
    kept = false;
  });
}

function Row(props: { label: string; index: number; icon?: string; page?: Page; note?: string; noteColor?: string; picked: boolean; onPress: () => void; onRemove?: () => void }) {
  const aimed = state.aim === props.index;
  return (
    <div class={`flex flex-row items-center w-full h-[32px] rounded-[8px] cursor-pointer ${props.picked ? (aimed ? "bg-foreground/16" : "bg-selected") : aimed ? "bg-surface-hover" : ""}`} onHover={aims(props.index)}>
      <div class="flex flex-row items-center gap-[8px] flex-1 min-w-0 h-full px-[9px]" onClick={() => props.onPress()}>
        {props.page ? <Favicon url={props.page.url} favicon={props.page.favicon ?? undefined} title={props.page.title} size={16} /> : null}
        {props.icon ? <Icon name={props.icon} size={12} color="muted" /> : null}
        <div class="flex-1 min-w-0 truncate text-[13px] text-foreground">{props.label}</div>
        {props.note && !(aimed && props.onRemove) ? <Icon name={props.note} size={13} color={props.noteColor ?? "muted"} /> : null}
      </div>
      {aimed && props.onRemove ? (
        <div class="shrink-0 size-[24px] mr-[4px] flex items-center justify-center rounded-[6px] hover:bg-surface-hover" onClick={keeps(props.onRemove)}>
          <Icon name="trash" size={12} color="muted" />
        </div>
      ) : null}
    </div>
  );
}

// Deleting a chat can't be undone, so its row asks once more.
function Sure(props: { chat: Chat }) {
  const button = (name: string, look: string, job: () => void) => (
    <div class={`shrink-0 flex items-center h-[24px] px-[9px] rounded-[7px] text-[12.5px] font-medium cursor-pointer bg-surface-hover hover:opacity-80 ${look}`} onClick={keeps(job)}>
      {name}
    </div>
  );
  return (
    <div class="flex flex-row items-center gap-[5px] w-full h-[32px] pl-[9px] pr-[4px] rounded-[8px] bg-selected">
      <div class="flex-1 min-w-0 truncate text-[13px] text-foreground">Delete for good?</div>
      {button("Keep", "text-foreground", () => change({ sure: "" }))}
      {button("Delete", "text-danger", () => deleteChat(props.chat))}
    </div>
  );
}

// The arrows move a list along when they leave what is in view.
const TALL = 428;
const list = { top: 0, at: 0, nonce: 0 };
function bringUp(top: number | undefined): void {
  if (choices.keyed && top !== undefined) {
    const to = top < list.at ? top - 30 : top + 38 > list.at + TALL ? top + 38 - TALL : list.at;
    if (to !== list.at) Object.assign(list, { top: Math.max(0, to), at: Math.max(0, to), nonce: list.nonce + 1 });
  }
  choices.keyed = false;
}

function Sheet(props: { class: string; ready: boolean; tall?: boolean; long?: number; foot?: unknown; children?: unknown }) {
  if (!props.ready) Object.assign(list, { top: 0, at: 0 });
  const long = (props.long ?? 0) > TALL;
  return (
    <Animated class={`absolute rounded-[13px] shadow-xl ${props.class}`} opacity={props.ready ? 1 : 0} durationMs={110} easing="ease-out">
      <Surface kind="menu" radius={13} />
      <div class="relative flex flex-col w-full rounded-[13px] border border-border overflow-hidden">
        {long ? (
          <ScrollView class={`w-full h-[${TALL}px]`} scrollTop={list.top * scaled()} scrollNonce={list.nonce} onViewport={(view: Viewport) => void (list.at = view.scrollTop / scaled())}>
            <div class="flex flex-col w-full p-[5px]">{props.children as never}</div>
          </ScrollView>
        ) : (
          <div class={`flex flex-col w-full p-[5px] ${props.foot ? "max-h-[300px] overflow-y-scroll" : props.tall ? "max-h-[428px] overflow-y-scroll" : ""}`}>{props.children as never}</div>
        )}
        {props.foot ? <div class="h-px w-full bg-border" /> : null}
        {props.foot ? <div class="flex flex-col w-full p-[5px]">{props.foot as never}</div> : null}
      </div>
    </Animated>
  );
}

const Label = (props: { text: string; of?: Id }) => (
  <div class="flex flex-row items-center gap-[7px] px-[9px] pt-[6px] pb-[4px] text-[11.5px] leading-[15px] font-medium text-muted">
    {props.of ? <Mark of={props.of} size={12} /> : null}
    {props.text}
  </div>
);
const Rule = () => <div class="h-px w-full my-[5px] bg-border" />;

export type Mark = { icon: string; color: string };
export function noteOf(chat: Chat): Mark | undefined {
  const last = chat.messages.at(-1);
  const icon = asking(chat) ? "hand.raised" : state.runs.has(chat.id) ? "ellipsis" : last?.error ? "exclamationmark.circle.fill" : last?.stopped ? "stop.circle" : "";
  return icon ? { icon, color: last?.error ? "danger" : asking(chat) ? "accent" : "muted" } : undefined;
}

export function History(props: { now: number; ready: boolean; class?: string }) {
  choices.list = [];
  const chats = chatsHere();
  let ordered = true;
  for (let i = 1; i < chats.length; i++) {
    if (chats[i].updatedAt > chats[i - 1].updatedAt) {
      ordered = false;
      break;
    }
  }
  if (!ordered) chats.sort((a, b) => b.updatedAt - a.updatedAt);
  const todayStart = new Date(props.now).setHours(0, 0, 0, 0);
  const weekDate = new Date(todayStart);
  weekDate.setDate(weekDate.getDate() - 7);
  const weekStart = weekDate.getTime();
  const today: Chat[] = [];
  const week: Chat[] = [];
  const older: Chat[] = [];
  for (const chat of chats) {
    if (chat.updatedAt >= todayStart) today.push(chat);
    else if (chat.updatedAt >= weekStart) week.push(chat);
    else older.push(chat);
  }
  const groups: { name: "Today" | "Previous 7 days" | "Older"; chats: Chat[] }[] = [];
  if (today.length) groups.push({ name: "Today", chats: today });
  if (week.length) groups.push({ name: "Previous 7 days", chats: week });
  if (older.length) groups.push({ name: "Older", chats: older });
  // 32 a row, 25 a heading and 11 a line between two parts.
  let long = 5;
  let aimTop: number | undefined;
  let cursor = 0;
  for (let g = 0; g < groups.length; g++) {
    long += (g ? 11 : 0) + 25;
    const count = groups[g].chats.length;
    if (state.aim >= cursor && state.aim < cursor + count) aimTop = long + (state.aim - cursor) * 32;
    long += count * 32;
    cursor += count;
  }
  bringUp(aimTop);
  return (
    <Sheet ready={props.ready} tall long={long + 5} class={props.class ?? "top-[42px] left-[8px] right-[56px]"}>
      {groups.length === 0 ? <div class="px-[9px] py-[8px] text-[13px] text-muted">No chats yet</div> : null}
      {groups.map((entry, index) => (
        <div key={entry.name} class="flex flex-col shrink-0 w-full">
          {index ? <Rule /> : null}
          <Label text={entry.name} />
          {entry.chats.map((chat) => {
            const note = noteOf(chat);
            const open = () => openChat(chat);
            const index = add(open);
            return state.sure === chat.id ? (
              <Sure key={chat.id} chat={chat} />
            ) : (
              <Row
                key={chat.id}
                index={index}
                label={chat.title || "New chat"}
                note={note?.icon}
                noteColor={note?.color}
                picked={chat.id === state.current.id}
                onPress={open}
                onRemove={() => change({ sure: chat.id })}
              />
            );
          })}
        </div>
      ))}
    </Sheet>
  );
}

// Some models have five levels, too many for five more rows. Pointing at one shows its name.
function thinking(efforts: string[]) {
  const from = choices.list.length;
  for (const effort of efforts) add(() => choose({ effort }));
  const at = state.aim >= from && state.aim < from + efforts.length ? state.aim - from : efforts.indexOf(effortNow());
  return (
    <div key="levels" class="flex flex-col shrink-0 w-full px-[9px] pt-[6px] pb-[3px]">
      <div class="flex flex-row items-center w-full text-[13px] leading-[18px]">
        <div class="flex-1 text-muted">Thinking</div>
        <div class="shrink-0 text-foreground">{effortCalled(efforts[at])}</div>
      </div>
      <div class="flex flex-row w-full mx-[-1.5px]">
        {efforts.map((effort, index) => (
          <div key={effort} class="flex-1 flex items-center h-[24px] px-[1.5px] cursor-pointer" onHover={aims(from + index)} onClick={() => choose({ effort })}>
            <div class={`w-full h-[5px] rounded-full ${index <= at ? "bg-foreground/75" : "bg-foreground/15"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Models(props: { ready: boolean; class?: string }) {
  choices.list = [];
  const row = (id: string, label: string, picked: boolean, pick: () => void) => <Row key={id} index={add(pick)} label={label} note={picked ? "checkmark" : undefined} picked={false} onPress={pick} />;
  const from = PROVIDERS.map(({ id, name }) => ({ id, name, models: menuModels(id) })).filter((one) => one.models.length);
  const efforts = modelNow()?.efforts ?? [];
  const lists = from.map(({ id, name, models }, index) => (
    <div key={id} class="flex flex-col shrink-0 w-full">
      {index ? <Rule /> : null}
      <Label text={from.length > 1 ? name : "Model"} of={from.length > 1 ? id : undefined} />
      {models.map((model) => row(`${id} ${model.id}`, model.name, id === state.provider && model.id === state.model, () => choose({ provider: id, model: model.id })))}
    </div>
  ));
  const levels = efforts.length > 1 ? thinking(efforts) : null;
  const foot = <Row index={add(openSettings)} icon="gearshape" label="Configure models" picked={false} onPress={openSettings} />;
  return (
    <Sheet ready={props.ready} tall foot={[levels, foot]} class={props.class ?? "bottom-[54px] right-[18px] w-[200px] max-w-full"}>
      {lists}
    </Sheet>
  );
}

export function Tabs(props: { ready: boolean; class?: string }) {
  choices.list = [];
  const page = pageOf(state.tab);
  const full = state.added.length >= MAX_ADDED;
  const recent = openTabs();
  const extra = state.added.filter((tab) => !recent.some((other) => other.id === tab.id));
  const tabs = full ? state.added : [...recent, ...extra];
  const row = (of: Page, picked: boolean, pick: () => void) => <Row key={`${choices.list.length}`} index={add(pick)} label={of.title} page={of} note={picked ? "checkmark" : undefined} picked={false} onPress={pick} />;
  return (
    <Sheet ready={props.ready} class={props.class ?? "bottom-[54px] left-[12px] right-[40px]"}>
      {page ? <Label text="This page" /> : null}
      {page ? row(page, state.usePage, () => usePage(!state.usePage)) : null}
      {page && tabs.length ? <Rule /> : null}
      {tabs.length ? <Label text={full ? MOST_TABS : "Other open tabs"} /> : null}
      {tabs.map((tab) => row(tab, state.added.some((other) => other.id === tab.id), () => toggleTab(tab)))}
      {!page && !tabs.length ? <div class="px-[9px] py-[8px] text-[13px] text-muted">No web pages open</div> : null}
    </Sheet>
  );
}

const Fact = (props: { name: string; value: string }) => (
  <div class="flex flex-row items-center justify-between gap-[8px] w-full h-[25.5px] px-[8px] text-[13px] leading-[18px]">
    <div class="min-w-0 truncate text-muted">{props.name}</div>
    <div class="shrink-0 text-foreground">{props.value}</div>
  </div>
);

export function Usage(props: { ready: boolean; class?: string }) {
  choices.list = [];
  const now = Date.now();
  const { room } = state.current;
  const limits = limitsNow();
  const model = modelNow();
  const family = model?.name.split(" ")[0] ?? "";
  const plan = [
    { name: limits?.five?.name ?? "5 hours", value: left(limits?.five, now) },
    { name: limits?.week?.name ?? "Week", value: left(limits?.week, now) },
    { name: `Week, ${family}`, value: left(limits?.own?.[family.toLowerCase()], now) },
  ].flatMap(({ name, value }) => (value === null ? [] : [{ name, value }]));
  return (
    <Sheet ready={props.ready} class={props.class ?? "bottom-[54px] right-[12px] w-[240px] max-w-full"}>
      {room ? <Fact name="Context" value={`${short(room.used)}/${short(room.max)} tokens`} /> : null}
      {room?.compact ? <Fact name="Shortens itself at" value={`${short(room.compact)} tokens`} /> : null}
      {room && plan.length ? <Rule /> : null}
      {plan.length ? <Fact name={`${provider(state.provider).name} ${limits?.plan ? planCalled(limits.plan) : ""}`.trim()} value="" /> : null}
      {plan.map((fact) => (
        <Fact key={fact.name} {...fact} />
      ))}
      {!room && !plan.length ? <Fact name={state.checking ? "Checking…" : "No numbers yet"} value="" /> : null}
    </Sheet>
  );
}

const DOTS = 40;
let ringKey = "";
let ringCommands: object[] = [];

// How full the chat is. It never shows less than a dot, so an almost empty ring still reads as a ring.
export function Ring(props: { live: boolean }) {
  const { room } = state.current;
  const dark = isDark();
  const share = room ? Math.min(1, Math.max(0.04, room.used / room.max)) : 0;
  const key = `${dark ? 1 : 0}:${share ? Math.round(share * 1000) : 0}`;
  if (key !== ringKey) {
    ringKey = key;
    const ink = dark ? "#ffffff" : "#000000";
    if (!share) {
      ringCommands = [{ type: "circle", cx: 7, cy: 7, r: 7, stroke: `${ink}1c`, width: 2 }];
    } else {
      const steps = Math.max(1, Math.ceil(share * DOTS));
      const points = Array.from({ length: steps + 1 }, (_, index) => {
        const turn = (index / steps) * share * 2 * Math.PI;
        return [7 + 6 * Math.sin(turn), 7 - 6 * Math.cos(turn)];
      });
      ringCommands = [
        { type: "circle", cx: 7, cy: 7, r: 7, stroke: `${ink}1c`, width: 2 },
        { type: "polyline", points, stroke: `${ink}b8`, width: 2 },
      ];
    }
  }
  return (
    <div class={`shrink-0 size-[26px] flex items-center justify-center rounded-full ${lit("cursor-pointer hover:bg-foreground/8")}`} onClick={props.live ? showUsage : undefined}>
      <Canvas class="size-[14px]" commands={ringCommands} />
    </div>
  );
}

// The open tabs (while @ is typed) or available skills (while / is typed).
const MOST_TABS = "That’s the most tabs for one message";
export function Mentions(props: { class: string; open?: ReturnType<typeof mention>; skills?: ReturnType<typeof skillMenu> }) {
  const open = props.open !== undefined ? props.open : mention();
  if (open) {
    const pick = (tab: Added) => {
      pickTab(tab);
      takeKeys(true);
    };
    return (
      <Sheet ready class={props.class}>
        <Label text={open.tabs.length ? "Open tabs" : MOST_TABS} />
        {open.tabs.map((tab, index) => (
          <div
            key={tab.id}
            class={`flex flex-row items-center gap-[8px] w-full h-[32px] px-[9px] rounded-[8px] cursor-pointer ${index === open.index ? "bg-selected" : ""}`}
            onHover={(event: { hovered: boolean }) => event.hovered && aim(index)}
            onClick={() => pick(tab)}
          >
            <Favicon url={tab.url} favicon={tab.favicon ?? undefined} title={tab.title} size={16} />
            <div class="flex-1 min-w-0 truncate text-[13px] text-foreground">{tab.title}</div>
            <div class={`shrink-0 max-w-[45%] truncate text-[13px] ${index === open.index ? "text-foreground" : "text-muted"}`}>{hostOf(tab.url)}</div>
          </div>
        ))}
      </Sheet>
    );
  }
  const skills = props.skills !== undefined ? props.skills : skillMenu();
  if (!skills) return null;
  const pick = (skill: Skill) => {
    pickSkill(skill);
    takeKeys(true);
  };
  return (
    <Sheet ready class={props.class}>
      <Label text="Skills" />
      {skills.skills.map((skill, index) => (
        <div
          key={skill.name}
          class={`flex flex-row items-center gap-[8px] w-full h-[32px] px-[9px] rounded-[8px] cursor-pointer ${index === skills.index ? "bg-selected" : ""}`}
          onHover={(event: { hovered: boolean }) => event.hovered && aimSkill(index)}
          onClick={() => pick(skill)}
        >
          <Icon name="sparkles" size={13} color={index === skills.index ? "accent" : "muted"} />
          <div class="shrink-0 text-[13px] font-medium text-foreground">{`/${skill.name}`}</div>
          <div class={`flex-1 min-w-0 truncate text-[12px] ${index === skills.index ? "text-foreground/80" : "text-muted"}`}>{skill.description}</div>
          {skill.siteSpecific ? <div class="shrink-0 text-[11px] text-muted">Site</div> : null}
        </div>
      ))}
    </Sheet>
  );
}

// Claude is waiting for a yes or no in a chat that isn't on screen.
export function Elsewhere(props: { live: boolean }) {
  const run = [...state.runs.values()].find((other) => other.asking && other.chat !== state.current && ours(other.chat));
  if (!run) return null;
  return (
    <div class="shrink-0 px-[10px] pb-[8px]">
      <div class={`flex flex-row items-center gap-[8px] w-full h-[36px] px-[12px] rounded-[12px] bg-subtle border border-border ${lit("cursor-pointer hover:bg-surface-hover")}`} onClick={props.live ? () => openChat(run.chat) : undefined}>
        <Icon name="hand.raised" size={13} color="accent" />
        <div class="flex flex-row flex-1 min-w-0 gap-[4px] text-[13px] text-foreground">
          <div class="min-w-0 truncate">{`“${run.chat.title}”`}</div>
          <div class="shrink-0">needs your OK</div>
        </div>
        <Icon name="chevron.right" size={9} color="muted" />
      </div>
    </div>
  );
}

const SETTLE = 350;

function wrapAsk(text: string, width: number, hard: boolean): string[] {
  const step = Math.max(20, Math.floor(width));
  const chunk = new RegExp(`.{1,${step}}`, "gu");
  if (hard) return text.match(chunk) ?? [];
  const out: string[] = [];
  for (const line of text.split("\n")) {
    if (line.length > step && line.split(/\s+/).some((part) => part.length > step)) out.push(...(line.match(chunk) ?? [line]));
    else out.push(line);
  }
  return out;
}

export function Permission(props: { live: boolean; letters?: number }) {
  const ask = asking();
  if (!ask) return null;
  const decide = (yes: boolean, always = false) => {
    if (Date.now() - ask.at > SETTLE) ask.answer(yes, always);
  };
  // A last step is asked every time, so there it isn't offered.
  const lasts = ask.step === "site" && !state.careful;
  const button = (text: string, strong: boolean, onPress: () => void) => (
    <div
      class={`flex-1 min-w-0 flex items-center justify-center h-[30px] px-[8px] rounded-[10px] ${strong ? `bg-foreground text-[${onInk()}]` : "bg-surface-hover text-foreground"} text-[13px] font-medium ${lit("cursor-pointer hover:opacity-85")}`}
      onClick={props.live ? onPress : undefined}
    >
      <div class="min-w-0 truncate whitespace-nowrap">{text}</div>
    </div>
  );
  // The end of an address says whose it is, so that is the part that has to be seen.
  const host = hostOf(ask.control.to || ask.site);
  const site = host.length > 40 && !host.includes(", ") ? `…${host.slice(-39)}` : host;
  const maxLetters = props.letters ?? Math.floor((box.room - 24) / 7.3);
  return (
    <div class="shrink-0 px-[10px] pb-[8px]">
      <div class="relative w-full rounded-[16px] overflow-hidden">
        <Surface kind="bar" radius={16} />
        <div class="relative flex flex-col w-full p-[12px] rounded-[16px] border border-border">
          <div class="flex flex-row gap-[9px] w-full">
            <div class="pt-[3px] shrink-0">
              <Icon name={ask.action === "open" || ask.action === "switch" ? "globe" : ask.action === "click" || ask.action === "other" || ask.control.kind === "dropdown" ? "cursorarrow" : "keyboard"} size={14} color="accent" />
            </div>
            <div class="flex flex-col flex-1 min-w-0">
              <div class="text-[13.5px] leading-[19px] font-medium text-foreground">{question(ask)}</div>
              <div class="truncate text-[12px] leading-[17px] text-muted">{(ask.action === "click" || ask.action === "return") && ask.control.to ? `Goes to ${site}` : ask.action === "open" ? site : `On ${site}`}{ask.control.near ? `, by “${cut(ask.control.near, 60)}”` : ""}</div>
            </div>
          </div>
          {ask.text ? (
            <div class="flex flex-col w-full max-h-[150px] mt-[10px] px-[10px] py-[7px] rounded-[10px] bg-subtle overflow-y-scroll">
              {wrapAsk(ask.text, maxLetters, ask.action === "open").map((line, index) => (
                <div key={index} class="w-full shrink-0 text-[13px] leading-[19px] text-foreground">{line || " "}</div>
              ))}
            </div>
          ) : null}
          <div class="flex flex-row gap-[8px] w-full mt-[12px]">
            {button("Don’t allow", false, () => decide(false))}
            {button(lasts ? "Allow once" : "Allow", !lasts, () => decide(true))}
          </div>
          {lasts ? <div class="flex flex-row w-full mt-[8px]">{button("Allow on this site", true, () => decide(true, true))}</div> : null}
        </div>
      </div>
    </div>
  );
}

function Composer(props: { live: boolean }) {
  const { live } = props;
  // Ardia's field has one row, so a text of several stays in the drawn box.
  const rows = state.draft.includes("\n");
  // A message that is changed keeps the page it was about.
  const page = state.editing ? null : attached();
  const highlight = state.editing ? null : highlighted();
  const running = busy();
  const ready = state.draft.trim().length > 0;
  const placeholder = state.editing ? "Your message" : highlight ? "Ask about what you highlighted" : state.current.messages.length ? "Reply, @ for tabs, / for skills" : page ? "Ask about this page, or / for skills" : "Ask anything, or / for skills";
  return (
    <div class="shrink-0 px-[10px] pb-[10px]">
      <div class="relative w-full rounded-[18px]">
        <Surface kind="bar" radius={18} />
        <div class="relative flex flex-col w-full p-[10px] rounded-[18px] border border-border">
          <Changing live={live} class="px-[4px] mb-[4px]" />
          {page ? <PageCard page={page} live={live} onRemove={() => usePage(false)} /> : null}
          {state.added.length ? (
            <div class={`flex flex-row flex-wrap gap-[6px] w-full ${page ? "mt-[6px]" : ""}`}>
              {state.added.map((tab) => (
                <TabChip key={tab.id} page={tab} live={live} onRemove={() => toggleTab(tab)} />
              ))}
            </div>
          ) : null}
          {highlight ? (
            <div class="w-full mt-[9px]">
              <Quote text={highlight.text} lines="line-clamp-2" live={live} onRemove={dropHighlight} />
            </div>
          ) : null}
          <div class={`relative w-full ${page ? "mt-[6px]" : ""}`}>
          <Mentions class="left-[-9px] right-[-9px] bottom-full mb-[2px]" />
          <div class="relative flex flex-col justify-end w-full min-h-[34px] max-h-[150px] overflow-hidden" onMouseDown={live ? (rows ? () => takeKeys(true) : handOver) : undefined}>
            {rows ? null : <TextInput
              key="ask"
              class={`w-full h-[34px] px-[4px] border-0 ${state.keys ? "absolute top-0 left-0 opacity-0" : ""}`}
              placeholder={placeholder}
              value={state.draft}
              onChange={wrote}
              onSubmit={submit}
            />}
            {state.keys || rows ? (
              <div class="w-full px-[4px] py-[7px]">
                <Written placeholder={placeholder} look="text-[13px] leading-[20px]" row="min-h-[20px]" caret="h-[16px]" />
              </div>
            ) : null}
          </div>
          </div>
          <div class="flex flex-row items-center w-full mt-[6px]">
            <IconButton icon="plus" size={14} live={live} onPress={() => openMenu("tabs")} />
            <div class="flex-1" />
            <div
              class={`flex flex-row items-center min-w-0 gap-[5px] h-[28px] px-[8px] rounded-[8px] text-[12.5px] ${lit("cursor-pointer hover:bg-surface-hover")}`}
              onClick={live ? () => openMenu("model") : undefined}
              {...steady}
            >
              <div class="min-w-0 truncate font-medium text-muted">{modelName()}</div>
              {effortName() ? <div class="min-w-0 truncate text-muted opacity-70">{effortName()}</div> : null}
              <div class="shrink-0 flex items-center">
                <Icon name="chevron.down" size={8} color="muted" />
              </div>
            </div>
            <div class="shrink-0 mr-[6px]">
              <Ring live={live} />
            </div>
            {running ? (
              <div class={`size-[28px] shrink-0 flex items-center justify-center rounded-full bg-foreground ${lit("cursor-pointer hover:opacity-85")}`} onClick={live ? () => stop() : undefined} {...steady}>
                <div class={`size-[10px] rounded-[2.5px] bg-[${onInk()}]`} />
              </div>
            ) : (
              <div
                class={`size-[28px] shrink-0 flex items-center justify-center rounded-full ${ready ? `bg-foreground ${lit("cursor-pointer hover:opacity-85")}` : "bg-surface-hover"}`}
                onClick={live && ready ? () => void send(state.draft) : undefined}
              >
                <Icon name="arrow.up" size={13} color={ready ? onInk() : "muted"} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

let arriving = false;

// The slide starts only once the panel has really been drawn, or its first steps would be skipped.
function arrive(): void {
  if (state.here || state.leaving || arriving) return;
  arriving = true;
  after(16, () => {
    arriving = false;
    if (!state.leaving) change({ here: true });
  });
}

// For somebody who has just turned this on: says what is missing before they type a question for nothing.
export const missing = (): string => {
  if (state.off[state.provider]) return `${provider(state.provider).name} is turned off`;
  if (state.provider !== "claude") return "";
  const at = state.accounts.claude?.state;
  return at === "missing" ? "Claude Code isn’t on this Mac yet" : at === "out" ? "Claude Code isn’t signed in yet" : "";
};
export function Missing(props: { live: boolean; class?: string }) {
  const text = missing();
  if (!text) return null;
  return (
    <div class={`flex flex-col items-center gap-[10px] ${props.class ?? ""}`}>
      <div class="text-[12px] leading-[16px] text-muted">{text}</div>
      {state.off[state.provider] ? (
        <PushButton text="Open Settings" onPress={() => void (props.live && openSettings())} />
      ) : (
        <PushButton text="Set Up" onPress={() => void (props.live && openSetup("claude"))} />
      )}
    </div>
  );
}

// Only while Ardia's Command Line plugin is off, and until the user hides it. Setting up Claude Code comes first.
export function Boost(props: { live: boolean; class?: string }) {
  if (cli.on !== false || state.cliHidden || missing()) return null;
  watchCli();
  const hide = () => {
    change({ cliHidden: true });
    keepChoices();
  };
  return (
    <div class={`flex flex-row items-start gap-[10px] w-[300px] max-w-full pl-[12px] pr-[6px] py-[8px] rounded-[12px] border border-foreground/5 bg-subtle ${props.class ?? ""}`}>
      <div class="flex flex-col flex-1 min-w-0 gap-[2px]">
        <div class="text-[13px] leading-[16px] font-medium text-foreground">{CLI_OFF.title}</div>
        <div class="text-[12px] leading-[16px] text-muted">{CLI_OFF.note}</div>
      </div>
      <IconButton icon="xmark" size={10} live={props.live} onPress={hide} />
    </div>
  );
}

export default function Panel(_props: {}, cx: ViewContext<{}>) {
  state.redraw = () => cx.notify();
  arrive();
  const live = state.menu === null;
  const ready = entered(state.menu);
  const chat = state.current;
  const now = Date.now();
  return (
    <div class="relative size-full">
      <ScrollView key={BORN} class={`absolute top-0 left-0 w-full h-[${1 + state.nudge}px]`} onViewport={(seen: { viewportWidth: number; contentHeight: number }) => {
        state.drawn = Date.now();
        ruled(seen.contentHeight, redraw);
        box.room = seen.viewportWidth / scaled() - 70;
      }}>
        <Icon name="circle" size={RULER} color="#00000000" />
      </ScrollView>
      <div class="absolute top-0 bottom-0 left-[-3px] w-full overflow-hidden opacity-0">
        <div class="absolute top-0 bottom-0 left-[-100%] w-full ml-[7px] overflow-hidden">
          <div class="absolute top-0 bottom-0 left-full w-full ml-[-4px]">
            <NativeSlot />
          </div>
        </div>
      </div>
      <div class="absolute inset-0 overflow-hidden">
      <Animated class="absolute top-0 bottom-0 w-full" x={state.here ? state.nudge * 0.02 : 28} opacity={state.here ? 1 : 0} durationMs={state.here ? 230 : 150} easing="ease-out">
      <div class="absolute top-0 bottom-0 right-0 left-[4px] flex flex-col">
        <div class="flex flex-row items-center gap-[2px] shrink-0 h-[44px] pl-[8px] pr-[8px]">
          <div class="flex flex-row flex-1 min-w-0">
            {state.settings ? <Back /> : <div
              class={`flex flex-row items-center gap-[6px] min-w-0 h-[28px] px-[8px] rounded-[8px] ${lit("cursor-pointer hover:bg-surface-hover")} ${state.menu === "history" ? "bg-surface-hover" : ""}`}
              onClick={live ? () => openMenu("history") : undefined}
              {...steady}
            >
              <div class={`truncate text-[13px] font-medium ${chat.title ? "text-foreground" : "text-muted"}`}>{chat.title || "New chat"}</div>
              <Icon name="chevron.down" size={9} color="muted" />
            </div>}
          </div>
          {state.settings ? null : <IconButton icon="arrow.up.left.and.arrow.down.right" size={13} live={live} onPress={() => state.toPage?.()} />}
          {state.settings ? null : <IconButton icon="gearshape" live={live} onPress={openSettings} />}
          {state.settings ? null : <IconButton icon="square.and.pencil" live={live} onPress={freshChat} />}
          <IconButton icon="xmark" size={13} live={live} onPress={() => state.close?.()} />
        </div>
        {state.settings ? <Settings /> : chat.messages.length ? (
          <Talk chat={chat} live={live} now={now} />
        ) : (
          <div class="flex-1 min-h-0 flex flex-col items-center justify-center">
            <img class="size-[56px]" src={mark(isDark())} />
            <Missing live={live} class="mt-[18px]" />
            <Boost live={live} class="mt-[22px]" />
          </div>
        )}
        {state.settings ? null : <Permission live={live} />}
        {state.settings ? null : <Elsewhere live={live} />}
        {state.settings ? null : <Composer live={live} />}
        {live ? null : <div class="absolute inset-0" onClick={closeMenu} />}
        {state.menu === "history" ? <History now={now} ready={ready} /> : null}
        {state.menu === "model" ? <Models ready={ready} /> : null}
        {state.menu === "tabs" ? <Tabs ready={ready} /> : null}
        {state.menu === "usage" ? <Usage ready={ready} /> : null}
      </div>
      </Animated>
      </div>
    </div>
  );
}
