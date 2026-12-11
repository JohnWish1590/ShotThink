# Changelog

All notable changes to ShotThink.

Version numbers follow [Semantic Versioning](https://semver.org/):

- **MAJOR** — incompatible changes that require the user to act (data migration,
  permission changes, dropped features).
- **MINOR** — new features, backwards compatible.
- **PATCH** — bug fixes and internal changes only.

The version in `manifest.json` follows the release being distributed.

---

## [2.0.6] - 2026-12-11

### Fixed

- Fix ChatGPT `reasoningControl()` falsely matching the sidebar `切换模式，当前模式：ChatGPT` button and `chatgpt-citation` links ahead of the composer's `选择 ChatGPT 模型` (`6.2 高`) button; now excludes `nav, aside` and `<a>` elements and prioritizes explicit model/reasoning switcher controls so `6.2 高` reliably switches down to `6.2 即时`.
- Update Gemini `ensureFastMode()` to automatically switch to **Auto (`自动`)** mode on the new Gemini 4 mode picker (e.g. from `Hydrogen 高` / `Neon` / `Carbon`), while retaining fallback to `Fast / 快速` on legacy Gemini UI.

## [2.0.5] - 2026-12-11

### Fixed

- Support ChatGPT 6.2's new `[data-reasoning-slider="true"]` effort slider (`6.2 高` → `6.2 中` → `6.2 即时`) in `ensureInstantMode()`, using Radix pointer open + `ArrowLeft` steps + `Escape` dismissal so sends no longer stay stuck in multi-minute High thinking mode.
- Fix ChatGPT daily conversation renaming failing with "回答尚未结束" or "找不到重命名选项": extend the post-send generation wait timeout to 5 minutes, dismiss any stale open `[role="menu"]` before locating the rename menu, wait after expanding a collapsed sidebar, and support ChatGPT's header title dropdown menu (`header button[aria-haspopup="menu"]`) with automatic fallback across candidate menus.

## [2.0.4] - 2026-12-06

### Fixed

- Fix Gemini daily conversation rename race condition on new conversations: expand `generating()` detection to cover Chinese/English stop labels (`停止回答`, `停止响应`, `Stop response`, `.stop-icon`, `mat-icon[fonticon="stop"]`) and active progress indicators, wait for the latest `model-response` completion actions and Gemini's initial auto-title to settle before renaming, auto-retry if Gemini overwrites the date title right after saving, and schedule a 10-second delayed background title re-verification in `src/gemini.js`.

## [2.0.3] - 2026-12-04

### Fixed

- Deduplicate open tabs that are already today's daily ChatGPT/Gemini conversations from the context menu and capture target list so they do not repeat beneath the two "当日对话" defaults.

## [2.0.2] - 2026-12-04

### Fixed

- Reuse existing ChatGPT and Gemini tabs in the current browser window (by canonical URL or open home tab) instead of opening a new tab on each send, and stop spawning background tabs to repair old unnamed historical days.
- Fix ChatGPT daily rename failing with "找不到标题编辑框" when ChatGPT renders its inline rename `<input>` inside the `<nav>` sidebar without an explicit `type="text"` attribute.
- Fix Gemini daily rename title confirmation (`data-test-id="conversation-title"`, prefix/suffix `Gemini -` titles, active sidebar row, and Angular `InputEvent` submission retry).

## [2.0.1] - 2026-12-04

### Fixed

- Stop counting already-sent history records toward the 30-item active queue limit (which silently blocked all new sends once 30 sent records accumulated), and automatically trim sent history past 100 entries.
- Surface visible in-page and badge error notifications when selected-text context-menu or shortcut sends fail instead of swallowing errors in the console.
- Properly await Chrome MV3 callback-style `contextMenus.removeAll`/`create` when rebuilding menus so stale menu items never collide.
- Harden ChatGPT daily rename menu detection (hover-reveal sidebar actions and expanded button labels/testids).

## [2.0.0] - 2026-12-04

### Added

- Redesign the capture overlay inside an isolated Shadow DOM with a frosted dark toolbar, animated marching-ants selection frame, and a single Split-Button send CTA.
- Add reusable Quick Prompt Presets (`src/presets.js`) available in both the capture toolbar and the selected-text context menu, with full add/edit/reorder/toggle management in Settings.
- Enforce fast-response mode before sending for both providers: ChatGPT switches back to `Chat + Instant` (avoiding Work and heavy reasoning even in existing chats), and Gemini switches back to `Fast` mode (and dismisses active Deep Research/Canvas chips).
- Add keyboard shortcuts to send selected text to the most recently active AI tab (`Alt+Shift+1`) and repeat the last target + preset action (`Alt+Shift+2`).
- Redesign Settings (`ui/options.html`) with a 4-section sidebar layout (General & Shortcuts, Prompt Presets, AI & Fast Mode, Activity & Diagnostics), status filters, and collapsible rename diagnostic logs.

### Fixed

- Replace Firefox-only `contextMenus.onShown` reliance with reactive Chrome MV3 tab/storage event syncing so right-click menus stay up to date with open AI tabs and presets.
- Fix queue concurrency handling so queueing a second job never clobbers a legitimately pending in-flight job on a live tab into `uncertain`.
- Fix long-capture annotation coordinate scaling after `fitTallCanvas()`, per-annotation text wrap font sizing, and global `window` listener cleanup on overlay teardown.
- Add concurrency locking and live title verification to ChatGPT daily naming, matching Gemini's naming guardrails.

## [1.9.1] - 2026-11-29

### Fixed

- Remove the on-page sending status pop-up after a capture is queued.

## [1.9.0] - 2026-11-22

### Added

- Keep local daily conversation naming diagnostics for GPT and Gemini, including failures followed by successful retries.

## [1.8.1] - 2026-11-21

### Fixed

- Recognize ChatGPT's rename menu item when its keyboard shortcut is shown.
- Recognize Gemini's dated browser title and keep GPT naming warnings separate from Gemini records.

## [1.8.0] - 2026-11-21

### Added

- Choose a GPT or Gemini daily or existing conversation when sending selected text from the context menu.

## [1.7.0] - 2026-11-19

### Changed

- Update the capture toolbar and group open and historical conversation targets.
- Make the optional question field collapsible and remove the sent confirmation.

### Fixed

- Verify Gemini daily titles before skipping a rename and avoid concurrent naming.
- Wait for the Gemini rename button and locate the current conversation menu.

## [1.6.0] - 2026-11-15

### Added

- Add Gemini as a second browser-delivery target alongside ChatGPT.
- Keep separate Gemini and ChatGPT conversation lists and daily conversations.
- Add a default-AI setting for right-click selected-text sending; screenshots can
  switch target in the capture toolbar.
- Add provider-aware queue routing, delivery checks, manual review, and local
  provider URL validation.

## [1.5.5] - 2026-11-11

### Fixed

- Use the Chrome browser language for the capture UI, context-menu labels, and
  built-in rules: Chinese browser locales use Chinese; all other locales use
  English. The web page's own language is no longer inspected.

## [1.5.4] - 2026-11-11

### Changed

- Use the ShotThink `◈` mark instead of a camera emoji in the screenshot
  context-menu entry.
- Default capture UI and built-in analysis language to Chinese only for Chinese
  web pages; English pages and other languages default to English.

## [1.5.3] - 2026-11-11

### Changed

- Label the screenshot send action `GPT` after the send arrow to make its
  destination clear without changing the sending behavior.

## [1.5.2] - 2026-11-11

### Fixed

- Prevent the conversation target control from shrinking to one character per
  line when the toolbar runs out of horizontal space.

## [1.5.1] - 2026-11-11

### Fixed

- Move the conversation picker after the send action in the toolbar.
- Make the picker width follow the selection and keep long conversation names
  readable instead of clipping them.
- Flip the picker above the toolbar when there is not enough room below it, and
  let each option grow to the text height before the list scrolls.

## [1.5.0] - 2026-11-11

### Added

- Add a conversation target picker beside the capture send action.
- Keep `当日对话` as the default and list visible ChatGPT conversations when
  the picker is opened.
- Send to a selected conversation without renaming it; the daily route keeps
  its existing date archive and rename behavior.
- Align the toolbar to the selection's left edge when a narrow selection cannot
  contain the full toolbar.

## [1.4.1] - 2026-11-11

### Changed

- Shorten the capture action to `发送` and use a send icon, so the toolbar
  does not repeat the AI label already shown by the destination.

## [1.4.0] - 2026-11-11

### Added

- Add a camera-marked capture menu label with the `Alt+Shift+S` shortcut.
- Show a capture hint while the page is masked, then fade it when selection
  starts.
- Show the default destination, today's chat, beside the send action.

## [1.3.4] - 2026-11-11

### Fixed

- Use separate context-menu entries for selected text and page capture, so the
  visible label matches the action without relying on an unsupported dynamic
  menu event.

## [1.3.3] - 2026-11-11

### Changed

- Replace the nested context-menu entries with one direct AI entry.
- Show “发送给 AI” when text is selected and “截图给 AI” otherwise.
- Keep the existing selected-text and screenshot workflows unchanged.

## [1.3.2] - 2026-11-10

### Fixed

- Restore the proven 1.2 Work → Chat activation path instead of treating
  generic active CSS classes as mode state.
- Refresh the injected sender when the extension version changes, so an open
  ChatGPT tab cannot keep an older sender implementation.
- Settle a preparation task that has timed out instead of leaving it forever in
  “Preparing daily chat”.

## [1.3.1] - 2026-11-10

### Fixed

- Keep the original Work → Chat flow, but recognize more selected states and
  activate the Chat control with pointer events before confirming the switch.
- Remove the obsolete Chrome toolbar-icon capture entry; the context menu and
  `Alt+Shift+S` shortcut remain available.

## [1.3.0] - 2026-11-10

### Added

- Start a screenshot from the webpage context menu.
- Show today's chat as the screenshot send destination.
- Add an optional question for this screenshot without changing saved rules.
- Show delivery progress on the source page and open the confirmed conversation.

## [1.2.0] - 2026-11-04

### Changed

- Clarified the extension name and description so the main workflow is visible
  in Chrome, the store listing, and search results.
- Updated the product page and download links to the 1.2.0 package.

## [1.1.0] - 2026-10-18

### Added

- **Shortcut section on the options page.** It shows the shortcut that is
  actually bound and has a button that opens `chrome://extensions/shortcuts`.

  This is a button rather than a plain link because neither obvious route works:
  an `<a href="chrome://...">` is blocked by the renderer, and MV3 has no
  `chrome.commands.update`, so an extension cannot change its own shortcut.
  `chrome.tabs.create` from an extension page is the one route that opens it.

  An unbound command is reported as "not bound" rather than left blank, since a
  missing shortcut is the most common reason the keyboard route silently fails.

## [1.0.0] - 2026-10-18

First public release. Free for anyone to download and use.

### Capture

- Region capture of the visible page via `chrome.tabs.captureVisibleTab`,
  DPR-aware so the output matches what is on screen at any display scaling.
- Annotation: rectangle, ellipse, arrow, pen, text and mosaic, with undo.
- Text annotation opens where the mouse is, sized to the selection, and wraps
  the same way the canvas draws it.
- Long capture: scrolls the page, samples each viewport, and stitches by exact
  `scrollY`. Sticky headers are suppressed for the duration so they do not repeat
  in every slice.
- Save to a PNG download, copy to the clipboard, or send to ChatGPT.

### Delivery

- Sends to the ChatGPT account already signed in to the browser. No API key, no
  OAuth, no cookie access, no subscription — this is why the extension is free.
- One conversation per day, named `YYYY-MM-DD`, with later captures appended.
- Selected text can be sent through the right-click menu.
- Queue survives a closed browser; delivery resumes when Chrome reopens.

### Safety

- A send whose outcome is unknown is never retried automatically. It is marked
  `uncertain` and the user checks the conversation. A duplicate screenshot in
  someone's chat is worse than asking them to look.
- An existing draft is never overwritten.
- A previous answer that is still generating pauses the queue instead of being
  interrupted.
- Restricted pages (`chrome://`, the Web Store, the PDF viewer) are detected
  before injection is attempted.

### Interface

- Chinese and English, defaulting to the browser language with a manual override.
- Light, dark, and follow-system themes.
- Toolbar size: 22 / 26 / 31 px.
- Annotation colour and font size are remembered between captures.

### Notes

- The initial release was distributed as an unpacked extension.
- Requires a Chromium browser. Firefox is not supported.

---

## Development history before 1.0.0

These were internal iterations, not public releases. They are recorded here
because the changelog is also the design history.

### 0.9.0

- Fixed: switching the interface language back did not restore the original
  text, because translation overwrote text nodes in place. Sources are now
  cached and every call translates from the cache.
- Fixed: stale "date naming unfinished" warnings persisted on old job records.
- Added: `nameDaily` asks the page whether the title is already correct before
  recording a failure.

### 0.8.0

- Fixed: a completed rename was reported as failed. The title is now checked on
  entry and again after waiting; a visible Rename item counts as an open menu;
  the document title, header, or sidebar row each confirm completion.
- Fixed: explanatory notes stayed Chinese in the English UI.
- Fixed: short translation keys (`标签页`, `是`, `权限`) were substring-replaced
  inside longer sentences. They moved to a whole-string-only table.
- Added: `data-i18n` so a sentence containing inline markup translates as a
  whole.

### 0.7.0

- Fixed: committed text reflowed differently from the editor. The editor records
  its wrap width and the canvas wraps at the same point.
- Changed: the editor frame follows the annotation colour instead of a fixed
  blue.
- Added: default analysis rules in both languages, a rule-language switch
  independent of the interface language, and a reset button.

### 0.6.0

- Fixed: the editor opened at a fixed centre instead of the mouse position.
- Fixed: the editor was invisible on a white page; a thin frame and a 6% fill
  were restored.

### 0.5.0

- Fixed: picking the text tool opens the editor immediately, with the caret in
  it.
- Fixed: canvas text sat too low (`textBaseline` was `'top'`).
- Changed: the editor became transparent and centred.

### 0.4.0

- Fixed: the text colour in the editor did not match what was committed.
- Fixed: characters rendered with gaps (`white-space: pre` preserved soft wraps).
- Changed: toolbar default 22px; annotation font sizes `[12…48]` defaulting to
  16px; colour and size remembered.

### 0.3.0

- Added: language switch, theme switch, toolbar size setting.
- Fixed: the send-history row collapsed the "open chat" link to one character.

### 0.2.0

- Fixed: a failed capture produced no visible response. Failures now set a badge
  and are surfaced on a diagnostics page.
- Fixed: `.st-toolbar { display: flex }` overrode `[hidden]`, so the toolbar and
  colour panel appeared before any selection.
- Fixed: the toolbar was oversized on a scaled display.
- Fixed: `Ctrl+Shift+S` is reserved by Chrome for "Save page as"; the default
  became `Alt+Shift+S`.

### 0.1.0

- Initial scaffold: MV3 manifest, queue and daily routing ported from Mouse4,
  IndexedDB image store, region capture with the full annotation set, Mouse4-style
  toolbar, scroll-stitched long capture.
