# ShotThink

**English** · **[简体中文](docs/README.zh.md)**

**Capture. Annotate. Ask.**

A free Chrome extension that sends browser screenshots or selected text to your
own signed-in ChatGPT or Gemini conversation. Capture a region, mark it up,
pick a quick prompt preset, and it lands in your dated chat (in fast-response
mode) with zero API keys or subscriptions.

No desktop app. No API key. No subscription. No per-request billing.

<p align="center">
  <img src="docs/demo-en.gif" alt="ShotThink: capture, annotate, apply prompt presets, and send to ChatGPT or Gemini in fast mode" width="860">
</p>

<p align="center">
  <a href="https://johnwish1590.github.io/ShotThink/"><b>Official Website</b></a>
  &nbsp;·&nbsp;
  <a href="https://chromewebstore.google.com/detail/jhfgnoghmgkedofkebeldlholnigmloj"><b>Chrome Web Store</b></a>
  &nbsp;·&nbsp;
  <a href="docs/demo.mp4">Watch the 32-second demo</a>
</p>

---

## Why it is free

ShotThink does not call the OpenAI or Gemini API. It drives the ChatGPT or Gemini
page you are already signed in to: it adds the screenshot, writes your prompt
preset or analysis instructions into the editor, switches to fast-response mode,
and clicks send.

That means it uses whatever access your existing ChatGPT or Gemini account
already provides, instead of billing you per token. There is no key to obtain
and nothing to top up.

The trade-off is that delivery depends on the selected AI's page structure and
on a background tab staying open. Everything in the design follows from taking
that trade-off seriously — see [Safety](#safety) below.

## What it does

| | |
|---|---|
| **Region capture** | Shadow DOM–isolated overlay with animated marching-ants selection, DPR-aware so output matches your screen at any scaling |
| **Annotation** | rectangle, ellipse, arrow, pen, text, mosaic, with undo |
| **Text** | opens where the mouse is, wraps at the selection edge, and draws exactly as it previews |
| **Long capture** | scrolls and stitches by exact `scrollY`; sticky headers suppressed so they do not repeat |
| **Split-Button delivery** | one-click send to ChatGPT or Gemini (Today's chat or any open/historical conversation), reusing existing tabs in the same window |
| **Quick prompt presets** | built-in and customizable one-click prompt templates available in both the capture toolbar and right-click menu |
| **Fast-response mode** | automatically switches ChatGPT back to `Chat + Instant` (including the 6.2 effort slider, avoiding Work / High reasoning) and Gemini back to `Auto` (with `Fast` fallback) before sending |
| **Selected text & shortcuts** | live-updating right-click menu with presets, plus shortcuts for capture (`Alt+Shift+S`), active AI tab (`Alt+Shift+1`), and repeat last action (`Alt+Shift+2`) |
| **Interface** | follows the browser language by default (Chinese / English) with manual override, light/dark/system themes, and a 4-section sidebar Settings hub |

## Install

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/jhfgnoghmgkedofkebeldlholnigmloj).
The store may take time to review new versions. For local testing, load the unpacked extension folder:

1. Obtain the source files and unzip them if needed.
2. Open `chrome://extensions/` in Chrome (or any Chromium browser).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select `chrome-extension/` (or the repo root).
5. Sign in to [chatgpt.com](https://chatgpt.com) and/or [Gemini](https://gemini.google.com/app) in the same browser profile.

Then right-click a webpage and choose the capture action, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>.

> `Ctrl+Shift+S` is reserved by Chrome for "Save page as", so it cannot be used.
> To change any shortcut, visit `chrome://extensions/shortcuts`.

**Requirement:** a Chromium browser. Firefox is not supported — the extension
relies on `captureVisibleTab` and `scripting` as implemented in Chromium.

## Usage

1. **Select** — use the webpage context menu or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>, then drag out a region. The dark frosted toolbar appears beside the selection.
2. **Annotate** — pick a tool and draw. Colours and font size are remembered between captures.
3. **Preset / Question (optional)** — pick a Quick Prompt Preset from the toolbar or open the lightweight question bar to ask something specific for this capture.
4. **Send** — click the amber Split Button to send immediately to the displayed target, or click its chevron (`▾`) to switch between ChatGPT / Gemini daily chats and open or historical conversations. Click **✓** to save and copy to clipboard instead.

ShotThink reuses your existing ChatGPT or Gemini tab in the same browser window and keeps today's sends organized in a single date-named (`YYYY-MM-DD`) conversation per provider.

### Long capture

Click **⤓** in the toolbar. The page scrolls itself, samples each viewport, and
stitches them into one tall image, then puts it back in the editor so you can
annotate and send it like any other capture.

Two limits worth knowing:

- `captureVisibleTab` is throttled to about two calls per second, so a very long
  page takes a few seconds.
- Feeds that destroy off-screen nodes (infinite-scroll timelines) cannot be
  captured completely, because the content no longer exists by the time the
  capture reaches it.

### Settings

Open Settings from the capture toolbar's gear icon, `chrome://extensions/` → **Details** → **Extension options**, or by right-clicking the toolbar icon.

- **General & Shortcuts** — toolbar button size (22 / 26 / 31 px), remember-last-target toggle, and Chrome shortcut bindings (`Alt+Shift+S`, `Alt+Shift+1`, `Alt+Shift+2`).
- **Prompt Presets** — create, edit, toggle, and reorder reusable prompt templates alongside your default analysis instructions (independent rule language preserved across UI language switches).
- **AI & Fast Mode** — choose default AI (ChatGPT or Gemini), toggle automatic `Instant / Auto` switching, and toggle daily `YYYY-MM-DD` auto-naming.
- **Activity & Diagnostics** — filterable send history (All / Manual review / Sent), inline extension status, and collapsible local rename diagnostic logs (latest 200 entries).

## Safety

These are not edge cases that were bolted on; they are the reason the tool is
usable.

- **A send whose outcome is unknown is never retried automatically.** It is
  marked *uncertain* and you check the conversation. A duplicate screenshot in
  your chat is worse than asking you to look.
- **An existing draft is never overwritten.** If the composer has text in it,
  the send stops.
- **A generating answer is never interrupted.** The queue waits for it to finish,
  and queueing a second job never clobbers an active pending job.
- **Restricted pages are detected before injection.** `chrome://`, the Web Store,
  the PDF viewer, and the extension's own pages cannot be captured; the tool says
  so instead of failing silently.

When something does go wrong, the toolbar icon shows a red **!** and the
Activity & Diagnostics panel explains why.

## Permissions

| Permission | Why |
|---|---|
| `activeTab` | Capture and annotate only the tab you explicitly invoke it on. Granted by your click or shortcut — never standing access to every site. |
| `scripting` | Inject the Shadow DOM overlay and selected-text helper into that tab |
| `storage` | Queue metadata, daily-chat mapping, prompt presets, settings, local rename logs |
| `contextMenus` | The live "Send to AI" menu with targets and prompt presets |
| `alarms` | Settle jobs whose page died mid-send |
| `host_permissions: chatgpt.com`, `gemini.google.com` | Upload/paste the screenshot, insert instructions, switch to fast mode, and click send on your behalf |

No `<all_urls>`. No `debugger`. No cookie access. No network requests other than
those the selected ChatGPT or Gemini page makes itself.

Images are stored in IndexedDB, not `chrome.storage.local`: the latter is capped
at 10 MB and holds only text, which would fit about seven screenshots and not
even one long capture.

## How it works

```
page context menu / Alt+Shift+S (or Alt+Shift+1 / Alt+Shift+2)
        │
        ▼
captureVisibleTab ──► frozen bitmap (device pixels)
        │
        ▼
Shadow DOM overlay ──► region select + annotations + preset/target
        │
        ▼
IndexedDB (image) + chrome.storage.local (metadata & presets)
        │
        ▼
background queue ──► provider content script on ChatGPT or Gemini
        │              (fast mode, upload/paste, insert rules, click send)
        ▼
reused tab: today's YYYY-MM-DD conversation or selected existing chat
```

## Development

No build step. Edit the files and reload the extension in `chrome://extensions/`.

```
manifest.json
src/
  background.js    queue, reactive MV3 context menus, shortcuts, capture dispatch
  capture.js       captureVisibleTab wrapper, DPR, long capture, sticky suppression
  overlay.js       Shadow DOM overlay, marching-ants selection, Split Button, annotations
  presets.js       quick prompt presets model and rule composition
  providers.js     ChatGPT / Gemini provider registry and URL canonicalization
  store.js         IndexedDB image store
  daily.js         ChatGPT daily-conversation routing and tab reuse
  gemini.js        Gemini daily-conversation routing and tab reuse
  sender.js        drives the ChatGPT page (Chat + Instant guard, upload, rename)
  gemini-sender.js drives the Gemini page (Auto/Fast mode guard, paste, rename)
  i18n.js          zh/en localization
  rules.js         default analysis instructions
ui/
  options.html     4-section sidebar Settings & Activity hub
  diagnose.html    standalone diagnostics page
tests/             18 regression test suites, zero external dependencies
versions/          archived source snapshots per release version
chrome-extension/  fixed unpacked directory synced to the latest release
```

Version numbers follow
[Semantic Versioning](https://semver.org/); see [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
