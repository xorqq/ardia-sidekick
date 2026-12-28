# What's new

## Next

**New**

- Custom API: point Sidekick at any OpenAI-compatible server, such as a local model, and pick its models in the chat. Addresses such as a Tailscale name or a LAN IP are accepted. A thinking level can be chosen in the chat and as the default for new chats.
  An API key stays in the Keychain and is only sent to the server you enter it for. Emptying the
  address removes it.
- Claude, Codex, Antigravity and Custom API each have a switch in the settings. Turned off, one leaves the menus and isn't started, and
  its sign-in stays for when you turn it on again.
- Skills: short guides Sidekick follows. Type / to pick one, like /summarize, /compare or /fact-check. For GitHub, Gmail, Google Docs and
  Sheets, YouTube and Amazon it gets the right one out by itself. Turn them on and off in the settings, or add your own.
- Ask about a YouTube video, or say summarize, and it reads what is said in it from YouTube's own transcript.
- The tabs Claude opens for you go in one folder in the sidebar, folded up and named after the chat. It stays until you close it.
- Says so when Ardia's Command Line plugin is off, and what turning it on adds.

**Better**

- Far fewer Allow cards. Pages and links just open, and clicking and typing are asked once for each site in a chat. Sending, buying, deleting
  and the like are still asked every time. *Ask before every step* in the settings brings all the cards back.
- The words of an answer fade in as they come, instead of popping up.
- Long lists stay smooth while they come in, and starting up writes nothing down again that was already saved.

## 1.3.0

The first public version.

**New**

- A Chat button on Ardia's new tab. Point at it to see its key, ⌘E.
- Several addresses at once come in one Allow card instead of one after the other.
- A new name: Sidekick for Ardia.

**Better**

- Answers start and scroll faster, and long chats stay light.
- Saving writes only the chat that changed, not all of them.
- The @ list and switching chat tabs stay quick with hundreds of tabs open.
- Scroll up while an answer is being written and it stays where you are.
- Wide tables scroll sideways. Accents, emoji, Japanese and Chinese text break and show properly.
- Two chats side by side, or a chat beside a site, each keep their own.
- "Worked for" no longer counts the time it was waiting for you.
- The pictures of the tabs beside a chat come back after a restart.

**Safer**

- Text on a web page can no longer make Claude Code open files on your Mac.
- More kinds of private boxes are left alone, and what's in them is kept out of every answer.
- Buttons with the same name are told apart, so the one you allowed is the one that gets clicked.
- Private windows are kept apart: their own drawer, their own chats and their own list. Close the last one and it's all gone.

**Fixed**

- The word on the Allow button was hard to read in Glass.
- A long highlighted text ran out of the box.
- In narrow windows and at large interface sizes, menus, settings and the Allow card no longer cut off their text.
- Emoji families and flags stay whole in bold Japanese and Chinese text.
- "Show earlier messages" could get stuck on very long messages.
- Pasting several lines of Japanese, Chinese or Korean no longer leaves you unable to type.
- ⌘E on the Chat button sometimes stayed after the pointer had left.
- Someone new without Claude Code no longer ends up with another model than everyone else.
