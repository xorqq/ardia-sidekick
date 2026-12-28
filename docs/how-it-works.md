# How Sidekick for Ardia works

A chat with your own Claude Code beside the page, in Ardia's look. Codex and Antigravity can answer in it too, and so can a custom OpenAI-compatible server.

- On a website, Cmd+E opens and closes it beside the page. Drag its left edge to resize it.
- On Ardia's start page, Cmd+E swaps the address box for Claude's own box, and the chat then fills the page. Cmd+E again
  goes back to the address box. The arrows button beside the page opens the same chat on its own page.
  - Going back swaps the tab for a new start page in the same place: Ardia doesn't carry out a plugin's change of address
    in a tab that has already loaded something. Closed chat pages can show up in Ardia's recently closed tabs.
  - Once a chat has started, the page is a column of 832 points and a flat reply box as wide as the text.
  - The chat's tab carries the chat's title, or "Chat" before the first message, through the `ardia` command's rename (`src/drive.ts`).
    A name you give the tab yourself wins. Never draw over Ardia's tab rows: an earlier version did, and clicks in all of
    Ardia stopped working after that tab was dragged (likely cause, never proven).
  - `src/logo.ts` draws Ardia's own logo above the box.
- One drawer and one chat follow you to every tab. The drawer hides on a new tab and on the chat's own page.
- Pointing at a message of yours shows its time, copy and edit. Editing puts it in the reply box. The last question is asked
  again in its place, and Claude's memory of the old one is dropped. An earlier one goes on in a branch, so nothing is lost.
- The branch button under an answer makes a new chat with everything up to there (`branchOf` in `src/chat.ts`), named
  "… (Branch 1)". Its first question carries what was said so far, up to 40,000 characters, but not the pages read back then.
- Ardia drops clicks and hovers that arrive while a view is being redrawn. While the pointer is on a button or a menu is open,
  a running answer is drawn 4 times a second instead of 30 (`steady` in `src/panel.tsx`), so Stop works at the first click.
- Type @ to add an open tab: arrows choose, Return adds (Ardia keeps Tab for itself), Escape closes the list (`src/mention.ts`). Up to 4 tabs.
- Type / for a skill, a short guide for one job or one website. The list works like the one for tabs, and Return sends when the name is
  typed out. Further on in a message only names count, so a path like /cart is left alone.
  - `src/builtins.ts` has the ones that come along. They may only name tools and commands that Sidekick has: `src/suite.ts` turns
    the rest away, and `test/skills.test.ts` checks every one of them.
  - Your own go in `~/.config/ardia/sidekick/skills`, a folder each with a `SKILL.md`, and take the place of a built-in one with the same
    name. Skills of other agents (`~/.claude/skills`, `~/.agents/skills`) aren't read: they need a shell, and 55 of them made the
    instructions that go along with every question six times as long. Ardia's own skill is one of those too.
  - Claude always has the names and descriptions of the general ones. Those for a site are mentioned once in a chat, when you're on that
    site or name it. It reads the guide itself with `read_skill` only when it needs it (`src/skills.ts`).
  - Turning one on or off, or changing your folder, starts Claude Code anew with the next question, because its instructions changed.
  - Antigravity has no tools here, so it only gets the ones you call, whole.
- Claude can open a website in a new tab or switch to an open one, and carries on there. It opens without a question,
  unless the address could carry something out of your pages (see Asking below). Ardia's blue ring marks a tab only while Claude
  opens, clicks or types in it, and goes away when the answer ends. Reading a page never shows it. The ring, the tab's name and
  Ardia's own page commands use the `ardia` command; without it the rest of the chat works the same.
- Asked for several tabs, or to gather something from a few sites, Claude opens them in the background and the chat stays
  in front. On the chat's own page they show as cards on the right: click one to go there, its X closes it. The list button
  at the top right hides and shows the column (shown unless you hide it, and that is remembered). `src/beside.tsx`; up to
  8 at a time, and if one of them has to be asked, the question lists every address you didn't name yourself. Claude can also
  change and close these tabs, never your own; closing asks first unless you said to close. A changed tab is a new tab in the old one's place and number.
  It scrolls, reads and looks at its own tabs by their numbers, all in one go and in the background, whichever tab you have in
  front (`inTabs` in `src/act.ts`). They are held live meanwhile, so feeds keep loading.
- Those tabs are in one folder in the sidebar for each chat (`openFolded` in `src/beside.tsx`): folded up, below the tab in front, named after
  the chat, never pinned. Ardia calls it a group, and only its `ardia` command can make one. More tabs go in the same folder; if you closed
  it, the next ones get a new one. Claude leaves the tabs open and closes them only when you ask. In a private window, or with Command Line
  off, they open loose, never next to a pinned tab. A site you ask to open is a normal tab in front of you.
- With Command Line off (`cli` in `src/drive.ts`: the command is gone, or says it finds no way in) a new chat shows a small notice until you
  hide it, the settings show it always, and Claude is told before it asks you anything. It looks again every 5 s while a notice
  shows, and every 20 s after a minute. Commands that come at once share one look.
- Moving to another tab never stops an answer. A site it still has to open then opens in the background, and nothing is
  pulled in front of you. Only clicking and typing wait until you're on that tab. A card's picture is a small one Ardia takes
  of that tab, never of the tab in front, and it stays on this Mac.
- `read_transcript` (`src/transcript.ts`) opens YouTube's own transcript, reads it, closes it and puts the page back, without a question.
  YouTube's subtitles button says "unavailable" on videos that do have one, so nothing goes by that. Just after you go to another video
  the page still holds the last one's transcript: it waits until `ytd-watch-flexy` names the new one.
- Ardia's page commands (`src/suite.ts`): scrolling, reading through a long feed, hovering, links, tables and forms run without a question.
  So do going back and reloading. Keys, double-clicks, dragging, choosing and ticking are weighed like clicks (see Asking below).
  Scripts, cookies, saved logins, storage, network traffic, uploads and downloads are off. What's in private boxes is blanked out of every answer,
  what is typed in any box is left out of the lists of buttons and boxes, and no picture is taken while a private box in view has something in it.
- A new tab always starts a new chat. Each chat tab keeps its own chat, and so does the drawer.
- Claude Code makes the titles: from the question, or from the answer too when the question is only a few words. Chats from
  before this keep their first question as title until their next message.
- The ring in the reply box shows how full the chat is. Click it for the tokens used, when Claude Code shortens the chat by
  itself, and how much is left of your plan's 5-hour and weekly limits. All of it comes from Claude Code (`src/usage.ts`).
  - The box copies Ardia's start page (v0.2.53): its sizes and places.
    `src/intro.ts` plays Ardia's new tab entrance: a light runs around the box and the logo
    rises into place. Coming from the start page, the logo stays where it is and only hops a little.
  - `src/look.ts` asks the `ardia` command for the browser theme's colour, the glass tint, Glass or Classic, and where the address
    bar is, because Ardia doesn't tell plugins. Without that command it goes by Ardia's defaults: the plum theme on plain glass,
    with the bar above the page.
- Everything that floats is made of one part, `src/surface.tsx`. In Glass it is Ardia's own `LiquidGlass`, with a light wash of the
  theme's colour when Ardia tints its glass, because a plugin's glass comes without that tint. In Classic it is Ardia's panel colour.
- `src/size` makes the chat follow Ardia's Interface size. Ardia scales its own icons but not what a plugin draws, so a hidden icon
  serves as the ruler, and every length goes through `src/size/jsx-runtime.ts` (the first line of each view asks for it).
- Text can be selected by dragging, by two clicks (a word) or three (a paragraph), and copied with Cmd+C. Ardia has no selectable text
  for plugins, so `src/select.ts` does it word by word: `src/units.ts` says what a word is and how it is copied.
- The words of an answer fade in as they come (`Flow` in `src/rich.tsx`), over half a second. An `Animated` starts
  out as what it is first drawn as, so a new word is drawn once unseen and again to let it in. Only the newest answer is drawn word by
  word. It goes back to whole lines when you ask the next thing, so no text moves while you read it.
- Settings (`src/settings.tsx`): the gear at the bottom right of the chat's start page, the gear at the top of a chat page and of the drawer,
  or "Configure models" at the bottom of the model menu. It shows which accounts are signed in, how much of each plan is left, the
  default model for new chats, and which models the menu has.
  - It is built from Ardia's own settings parts (`src/form.tsx`): same sizes, and its colours come from the browser theme.
  - An email address is a smudge until you click it, and again the next time. The smudge is drawn from the length alone (`src/smudge.ts`).
  - What is left of the Claude plan is read by a short run of Claude Code that starts no chat and keeps no record.
  - Every chat keeps its own model. A new one starts with the default, or with the last one used when there is none.
- Four can answer (`src/providers.ts`). Claude Code, Codex and Antigravity each go through their own program on this Mac and
  their own sign-in (`src/accounts.ts`). This plugin sees no password, and writes down only which ones are ready and their models.
  A custom API key, if there is one, stays in the Keychain together with its server, and no other server is sent it
  (`src/endpoint.ts`). Each has a switch in the settings (`turn` in `src/accounts.ts`): one that is off isn't in the menus, and nothing
  of it is started or asked.
  - Claude Code (`src/claude.ts`). Its own list fills the menu, so new models appear by themselves.
  - Codex, through `codex app-server` (`src/codex.ts`). It gets the same page tools as Claude, asked in the same way. Its
    shell, file tools, plugins and own MCP servers are off, and anything else it asks to do is declined.
  - Antigravity, through `agy acp` (`src/antigravity.ts`), the way Google's terms allow: its program runs unchanged and signs in by
    itself. It answers about pages but can't use the page tools. It runs in its own sandbox, every permission it asks for is
    refused, and an answer is stopped as soon as it runs a command or changes a file. Not in private windows: it always keeps a record.
  - Custom API (`src/openai.ts`) talks to a server you choose over `ardia/net`. It uses the same page tools as Claude, asked
    in the same way. The chat keeps no session of its own, so each question carries the story so far. A picture from `see_page`
    goes in a later user message, because many of these servers refuse images in a tool result. A model that refuses pictures or
    tools is asked again without them. A tool call whose arguments can't be read is never run.
  - Changing who answers in the middle of a chat sends the chat so far along with the next question.
  - Codex's page tools (`dynamicTools`) are still marked experimental by OpenAI, so a later Codex can change them.
- While it's open it sees the page in front and the text you highlight there. Nothing is sent to Claude
  until you send a message, and only while the page card is attached (its X detaches it).
- It can also look at a picture of the part of the page you see. That happens when your question is about something
  visual, or when Claude needs it to answer. One is taken when you ask, so Claude can still look if you switch tabs. It
  goes to Claude only if it's needed, and is dropped when the answer is done.
- A question stays with the tab you asked it on, so you can switch tabs while Claude answers. Clicking and typing there
  waits until you're back on that tab.
- When you ask it to do something on the page, Claude can click, type, choose from a dropdown and press Return.
  The card shows the button's or box's own name on the page and the exact text.
- Asking (`src/weigh.ts` weighs each step, `ask` in `src/chat.ts` shows the card):
  - Never: opening, switching, going back, reloading, and links that lead somewhere.
  - Once for each site in a chat: other clicks, typing, keys, and Return in a search box. "Allow on this site" is kept in memory for that
    chat only, for the exact host.
  - Every time: sending, posting, buying, paying, booking, deleting, submitting, downloading, agreeing, signing out. That goes by the form the
    button belongs to, its name (in ten languages or so), a link's address, and Claude's own `final`, which can only add a question.
    A button without a name counts too. A badly named one on a site you allowed can still slip through.
  - An address Claude made up opens only if it is short and in plain words, or a search on a well-known site. Otherwise a page could get it to
    put your words into an address. One from your message, a page it read or a web search opens as it is. Addresses that do something by
    being opened, such as unsubscribe or sign out, are asked.
  - "Ask before every step" in the settings goes back to a card for everything you didn't name yourself.
  - Nothing happens if the page, the button or the tab changed while you decided.
  - It never fills in password, code, card, bank or ID boxes, or file pickers. That is checked in the code.
  - It can't act on other tabs, inside embedded frames, or on private, file and internal pages.
- Claude can also search the web. It can't change files.
- Claude keeps running for 3 minutes after your last message so the next answer starts sooner, then quits.
- The last 100 chats are kept in Ardia's plugin storage on this Mac. The bin in the chat list deletes one for good, with
  Claude Code's own copy of it.
  - Each chat has a place of its own there (`chat:` and its id), and the names of the places are the list. `save(chat)` writes that one
    chat, a deleted one is removed, and `test/storage.test.ts` closes Ardia after every single write to see that nothing gets lost.
  - Ardia writes its whole storage file again for every `set` and `remove`, about 10 ms each, so one change should be one write, and
    a start with nothing new writes nothing (`test/spare.test.ts`).
  - Ardia lets a plugin have 16 calls waiting (storage, files, programs) and turns the next one away. Never start one per chat or per
    tab at once: with 100 chats that read nothing at all. The stand-in in `test/host.ts` has the same limit.
- Private windows are a side of their own (`hidden()`, `ours()` and `chatsHere()` in `src/chat.ts`, `cross()` in `src/main.ts`). Their
  chats, drafts, list and open or closed drawer are never seen in normal windows, or the other way round. Nothing of them is written
  down, by Claude Code neither, and `sweep()` drops it all with the last private window.
- Escape closes a menu, then stops the answer. After a click into the drawer's box, Escape goes to Ardia's own text field and never gets here. Up in an empty box brings back your last question. Cmd+Z undoes typing.
- `src/after.ts`: start every timer through it. Ardia drops a timer together with the view whose click or key began it.
- A box with a key, a click or a hover gets a name in Ardia, and what is in it starts over when that name comes or goes. So a box around
  something of Ardia's own (`src/door.tsx`) keeps the same listeners all the time.
- A chat that is drawn anew starts at its end, whatever `scrollNonce` said before. So one you come back to has to follow again (`sitAt()`).
- `isDark()` and `current()` are asked once and kept until Ardia says the theme changed (`src/look.ts`).
- `src/text.ts`: cut every text through it. Half an emoji breaks the view and the saving.
- Two chat tabs side by side in a split show the same chat, the one in front: Ardia draws that page once for both. That's why private
  windows have a page of their own, `ardia-sidekick/private`.
- Ardia also draws the drawer once for all windows, and always as the window in front has it. A normal window and a private one next to
  each other show the same drawer until you click the other one. `registerSlot` takes no `key` for docks, so it can't be told apart there.

`src/page.ts` connects to the page, `src/hands.ts` finds and presses things on it, `src/act.ts` asks you first,
`src/prompt.ts` holds what the AI is told, `src/claude.ts` the tools and limits, `src/chat.ts` runs the chats.

The panel is drawn over Ardia's empty dock (`src/ears.tsx`). In `src/panel.tsx` the dock is clipped to its left edge:
if it reaches under the panel, it takes the keyboard on every click and the message box can't be typed in.

Ardia after 0.2.53 has a button of its own that hides the right side, and then draws no plugin there. `src/main.ts` opens that
side again with `openDock`, which came with the same versions, when you ask for the drawer. Pressing Cmd+E on a drawer that
Ardia has hidden brings it back: `state.drawn` says when the drawer was last really drawn.

`src/programs.ts` starts every program. Ardia reads your PATH only when it starts, so the usual install folders are tried too.
A newcomer without Claude Code, or not signed in, sees that and a Set Up button before asking anything (`Missing` in `src/panel.tsx`).

`src/logos.ts` holds the providers' own marks. They stand only beside a provider's name, never as this plugin's own icon.

`src/full.tsx` is the full-page chat. `src/ears.tsx` hears the keyboard after Cmd+E, because Ardia can't put the cursor in
a plugin's box: `src/typing.tsx` draws what you type and `src/keys.ts` works out what each key does.

## Is it still fast?

`node test/bench.mjs` times drawing, typing, saving and switching tabs, and counts the calls to Ardia. Run it before and after a change.
It uses a stand-in for Ardia and Node without its compiler, so compare the numbers with each other, not with what you feel.

## Trying Custom API without a server

`node test/server.mjs` is a stand-in that listens on this Mac only. It prints the Base URL to put in the settings and a list of
models. Each one does one thing, such as reading the page, turning down pictures or stopping halfway. With `--key secret` it wants that key.

## Checking a new version of Ardia

1. `npm run check` and `npm test`.
2. `ardia plugins check <the full path of this folder>` says whether the manifest still fits.
3. In that Ardia: Cmd+E on a website opens, takes typing at once and closes. Cmd+E on a new tab swaps the address box, and the
   logo and box stay exactly where they were. Drag a chat tab, then click around. Ask it to open a site and to click something.
4. If that Ardia has a button for the right side: hide the drawer with it, then Cmd+E has to bring it back.
5. Switch the theme colour, the glass tint, Glass and Classic, and the Interface size, and move the address bar in Ardia's settings.
   Then compare a new tab with the chat page again. Drag over an answer to select some of it.

Step 4 has only been tried with a stand-in so far: Ardia 0.2.53 has no such button.
