/* Regression tests for Gemini daily rename race conditions:
 * 1) Detecting Chinese/English stop buttons & active progress indicators.
 * 2) Waiting for first model-response completion + initial auto-title settle.
 * 3) Auto-retrying when Gemini's async auto-title overwrites the date title.
 * 4) Delayed background re-verification in src/gemini.js.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const senderSource = fs.readFileSync(new URL('../src/gemini-sender.js', import.meta.url), 'utf8');
const geminiSource = fs.readFileSync(new URL('../src/gemini.js', import.meta.url), 'utf8');
const providersSource = fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8');

function createGeminiRenameHarness({
  initialTitle = 'Google Gemini',
  stopButtonLabel = '停止回答',
  hasStopButtonInitially = true,
  hasActionsInitially = false,
  overwriteAfterFirstSave = false
} = {}) {
  let listener;
  let stopVisible = hasStopButtonInitially;
  let actionsVisible = hasActionsInitially;
  let menuOpen = false;
  let dialogOpen = false;
  let renameAttempts = 0;
  let renamedWhileStreaming = false;
  let renamedBeforeActions = false;

  const stopBtn = {
    className: 'mdc-icon-button send-button stop',
    textContent: 'stop',
    getClientRects: () => (stopVisible ? [1] : []),
    getAttribute: name => (name === 'aria-label' ? stopButtonLabel : ''),
    querySelector: () => null
  };
  const headerMenu = {
    className: 'mdc-icon-button',
    textContent: '',
    getClientRects: () => [1],
    getAttribute: name => (name === 'aria-label' ? '打开对话操作菜单。' : ''),
    querySelector: () => null,
    click() {
      if (stopVisible) renamedWhileStreaming = true;
      if (!actionsVisible) renamedBeforeActions = true;
      menuOpen = true;
    }
  };
  const renameMenuItem = {
    textContent: '重命名',
    getClientRects: () => [1],
    getAttribute: () => '',
    click() {
      menuOpen = false;
      dialogOpen = true;
    }
  };

  class FakeInput {
    constructor() { this._v = 'AI 与加密威胁分析'; }
    get value() { return this._v; }
    set value(v) { this._v = v; }
    getClientRects() { return [1]; }
    getAttribute(name) { return name === 'aria-label' ? '重命名此对话' : ''; }
    focus() {}
    select() {}
    closest(sel) { return sel === '[role="dialog"]' && dialogOpen ? dialog : null; }
    dispatchEvent(ev) {
      if (ev.type === 'input') saveBtn.disabled = false;
    }
  }
  const input = new FakeInput();
  const saveBtn = {
    disabled: true,
    textContent: '重命名',
    getClientRects: () => [1],
    getAttribute: () => '',
    click() {
      if (this.disabled) return;
      renameAttempts += 1;
      dialogOpen = false;
      this.disabled = true;
      document.title = `${input.value} - Google Gemini`;
      if (overwriteAfterFirstSave && renameAttempts === 1) {
        // Simulate Gemini's async auto-title arriving 80ms after first rename.
        setTimeout(() => {
          document.title = 'AI 与加密威胁分析 - Google Gemini';
        }, 80);
      }
    }
  };
  const dialog = {
    isConnected: true,
    getClientRects: () => (dialogOpen ? [1] : []),
    querySelectorAll: sel => (sel === 'button' ? [saveBtn] : [])
  };
  const actionsNode = {
    getClientRects: () => (actionsVisible ? [1] : []),
    getAttribute: () => ''
  };
  const modelResponse = {
    textContent: '回答内容',
    querySelector(sel) {
      if (sel.includes('message-actions')) return actionsVisible ? actionsNode : null;
      return null;
    }
  };
  const userQuery = { textContent: '问题' };

  const document = {
    title: initialTitle,
    querySelectorAll(sel) {
      if (sel === 'button,[role="button"]') return [stopBtn, headerMenu];
      if (sel === 'user-query') return [userQuery];
      if (sel === 'model-response') return [modelResponse];
      if (sel === '[role="menuitem"], [role="menu"] button,button') return menuOpen ? [renameMenuItem] : [];
      if (sel === 'input') return dialogOpen ? [input] : [];
      return [];
    }
  };

  const ctx = vm.createContext({
    document,
    URL,
    setTimeout,
    clearTimeout,
    HTMLInputElement: FakeInput,
    Event: class { constructor(type) { this.type = type; } },
    InputEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    location: { origin: 'https://gemini.google.com', pathname: '/app/race123', href: 'https://gemini.google.com/app/race123' },
    chrome: {
      runtime: {
        id: 'test-ext',
        onMessage: { addListener: fn => { listener = fn; }, removeListener() {} }
      }
    }
  });
  vm.runInContext(senderSource, ctx);

  return {
    document,
    setStopVisible: v => { stopVisible = v; },
    setActionsVisible: v => { actionsVisible = v; },
    getStats: () => ({ renameAttempts, renamedWhileStreaming, renamedBeforeActions }),
    ask: msg => new Promise(resolve => listener(msg, { id: 'test-ext' }, resolve))
  };
}

// Case 1: Must wait for Chinese "停止回答" stop button + message-actions + initial auto-title before renaming
{
  const h = createGeminiRenameHarness({
    initialTitle: 'Google Gemini',
    stopButtonLabel: '停止回答',
    hasStopButtonInitially: true,
    hasActionsInitially: false
  });
  setTimeout(() => { h.setStopVisible(false); }, 180);
  setTimeout(() => { h.setActionsVisible(true); }, 360);
  setTimeout(() => { h.document.title = 'AI 与加密威胁分析 - Google Gemini'; }, 520);

  const res = await h.ask({
    type: 'renameDaily',
    title: '2026-12-06',
    url: 'https://gemini.google.com/app/race123',
    settleMs: 120,
    autoTitleWaitMs: 1200
  });
  assert.equal(res.ok, true, res.error);
  const stats = h.getStats();
  assert.equal(stats.renamedWhileStreaming, false, 'must NOT open rename menu while 停止回答 is visible');
  assert.equal(stats.renamedBeforeActions, false, 'must NOT open rename menu before model-response finishes');
  assert.equal(stats.renameAttempts, 1);
  assert.equal(h.document.title, '2026-12-06 - Google Gemini');
}

// Case 2a: If Gemini overwrites right after save (within 400ms), retry and succeed
{
  const h = createGeminiRenameHarness({
    initialTitle: 'AI 与加密威胁分析 - Google Gemini',
    stopButtonLabel: 'Stop response',
    hasStopButtonInitially: false,
    hasActionsInitially: true,
    overwriteAfterFirstSave: true
  });

  const res = await h.ask({
    type: 'renameDaily',
    title: '2026-12-06',
    url: 'https://gemini.google.com/app/race123',
    confirmTimeoutMs: 500,
    settleMs: 120
  });
  assert.equal(res.ok, true, res.error);
  const stats = h.getStats();
  assert.equal(stats.renameAttempts, 2, 'must recover from immediate overwrite during save confirmation');
  assert.equal(h.document.title, '2026-12-06 - Google Gemini');
}

// Case 2b: If Gemini's async auto-title overwrites AFTER initial confirmation, settle window catches & retries
{
  const h = createGeminiRenameHarness({
    initialTitle: 'AI 与加密威胁分析 - Google Gemini',
    stopButtonLabel: 'Stop response',
    hasStopButtonInitially: false,
    hasActionsInitially: true,
    overwriteAfterFirstSave: false
  });
  // Overwrite at ~520ms (after first applyRenameOnce's 400ms check confirms, during settleMs=350)
  setTimeout(() => {
    h.document.title = 'AI 与加密威胁分析 - Google Gemini';
  }, 520);

  const res = await h.ask({
    type: 'renameDaily',
    title: '2026-12-06',
    url: 'https://gemini.google.com/app/race123',
    confirmTimeoutMs: 500,
    settleMs: 350
  });
  assert.equal(res.ok, true, res.error);
  const stats = h.getStats();
  assert.equal(stats.renameAttempts, 2, 'must detect overwrite during settle window and rename a second time');
  assert.equal(h.document.title, '2026-12-06 - Google Gemini');
}

// Case 3: Delayed background recheck in src/gemini.js detects late overwrite and repairs once without looping
{
  const calls = [];
  let titleStayedDate = false;
  const storage = { geminiDays: { '2026-12-06': {} }, jobs: [] };
  const ctx = vm.createContext({
    URL,
    setTimeout,
    clearTimeout,
    chrome: {
      storage: {
        local: {
          get: async key => ({ [key]: storage[key] }),
          set: async value => Object.assign(storage, value)
        }
      },
      scripting: { executeScript: async () => [{ result: 'ready' }] },
      tabs: {
        get: async id => ({ id, url: 'https://gemini.google.com/app/race123?pli=1' }),
        sendMessage: async (_tab, message) => {
          calls.push(message.type);
          if (message.type === 'verifyTitle') return { ok: titleStayedDate };
          if (message.type === 'renameDaily') {
            if (calls.filter(c => c === 'renameDaily').length >= 2) titleStayedDate = true;
            return { ok: true };
          }
          return { ok: true };
        }
      }
    },
    waitForProviderTab: async () => {},
    mutate: async fn => fn(storage.jobs),
    normalizeProvider: value => value
  });
  vm.runInContext(providersSource, ctx);
  vm.runInContext(geminiSource, ctx);
  const job = { day: '2026-12-06', ordinal: 1, tabId: 42, url: 'https://gemini.google.com/app/race123' };
  ctx.job = job;
  await vm.runInContext('nameGeminiDaily(job)', ctx);
  assert.deepEqual(calls, ['renameDaily']);
  // Trigger the scheduled recheck with a short test delay.
  vm.runInContext('scheduleGeminiTitleRecheck(job, 60)', ctx);
  await new Promise(resolve => setTimeout(resolve, 260));
  assert.deepEqual(calls, ['renameDaily', 'verifyTitle', 'verifyTitle', 'renameDaily'],
    'late overwrite must trigger one automatic repair without infinite loop');
  assert.equal(storage.geminiDays['2026-12-06'].named, true);
}

console.log('Gemini rename race & auto-title overwrite regression tests passed.');
