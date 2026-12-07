import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/gemini-sender.js', import.meta.url), 'utf8');
const listeners = [];
let query = null;
let preview = null;
let draft = '';
let pasteCount = 0;
const id = 'shotthink-gemini-test-id';
const editor = {
  tagName: 'DIV', innerText: '', isConnected: true,
  getClientRects: () => [1], getAttribute: () => '', focus: () => {},
  dispatchEvent(event) {
    if (event.type === 'paste') {
      pasteCount++;
      preview = { getClientRects: () => [1], getAttribute: () => '', closest: () => null };
    }
  }
};
const button = {
  disabled: false, textContent: '发送',
  getClientRects: () => [1], getAttribute: () => '', focus: () => {},
  dispatchEvent: () => {},
  click() {
    query = {
      querySelector(selector) {
        if (selector === '.query-text') return { textContent: draft };
        if (selector.includes('.file-preview-container')) return preview;
        return null;
      }
    };
    context.location.pathname = '/app/test-chat';
  }
};
const context = vm.createContext({
  console, setTimeout, URL,
  window: {},
  location: { origin: 'https://gemini.google.com', pathname: '/app' },
  getComputedStyle: () => ({ visibility: 'visible', display: 'block' }),
  Event: class { constructor(type) { this.type = type; } },
  ClipboardEvent: class { constructor(type, options) { this.type = type; this.clipboardData = options.clipboardData; } },
  MouseEvent: class { constructor(type) { this.type = type; } },
  DataTransfer: class {
    files = [];
    items = { add: file => this.files.push(file) };
  },
  File: class { constructor(parts, name, options) { Object.assign(this, { parts, name, type: options.type }); } },
  fetch: async () => ({ blob: async () => ({ type: 'image/png' }) }),
  document: {
    body: { innerText: id }, // A draft elsewhere in the body is not a receipt.
    querySelector: selector => { if (selector === 'input[type="file"]') throw Error('File input must not be used'); return null; },
    querySelectorAll(selector) {
      if (selector.startsWith('textarea,')) return [editor];
      if (selector === 'uploader-file-preview') return preview && !query ? [preview] : [];
      if (selector === 'user-query .query-text, user-query .query-text-line') {
        return query ? [{ textContent: draft }] : [];
      }
      if (selector === 'user-query') return query ? [query] : [];
      if (selector === 'button,[role="button"]') return [button];
      return [];
    }
  },
  chrome: {
    runtime: {
      id: 'shotthink-test', getManifest: () => ({ version: '1.6.0' }),
      onMessage: {
        addListener: fn => listeners.push(fn),
        removeListener: fn => listeners.splice(listeners.indexOf(fn), 1)
      },
      sendMessage: async message => {
        if (message.type === 'insertPrompt') {
          draft = id;
          editor.innerText = draft;
          return { ok: true };
        }
        return { ok: true };
      }
    }
  }
});

vm.runInContext(source, context);
vm.runInContext(source, context); // Reinjecting the same manifest version replaces the listener.
assert.equal(listeners.length, 1);
const ask = message => new Promise(resolve => listeners[0](message, { id: 'shotthink-test' }, resolve));

assert.equal((await ask({ type: 'verifyTextReceipt', id })).ok, false);
assert.equal((await ask({ type: 'verifyReceipt', id })).ok, false);

const result = await ask({
  type: 'sendScreenshot',
  job: { id, name: 'test.png', dataUrl: 'data:image/png;base64,AA==', targetUrl: '' }
});
if (!result.ok) console.error(result);
assert.equal(result.ok, true);
assert.equal(pasteCount, 1);
assert.equal(result.url, 'https://gemini.google.com/app/test-chat');
assert.equal((await ask({ type: 'verifyTextReceipt', id })).ok, true);
assert.equal((await ask({ type: 'verifyReceipt', id })).ok, true);
preview = null;
assert.equal((await ask({ type: 'verifyReceipt', id })).ok, false);

console.log('Gemini sender: paste attachment, confirmed receipt, no draft false positive.');

// Gemini's confirmation button is in the dialog, outside the input's six nearest ancestors.
let named = '';
let menuOpen = false;
let dialogOpen = false;
let saveClicks = 0;
class RenameInput {
  constructor() { this._value = 'Original'; }
  get value() { return this._value; }
  set value(value) { this._value = value; }
  getClientRects() { return [1]; }
  getAttribute(name) { return name === 'aria-label' ? '重命名此对话' : ''; }
  dispatchEvent(event) { if (event.type === 'input') setTimeout(() => { save.disabled = false; }, 50); }
  closest(selector) { return selector === '[role="dialog"]' && dialogOpen ? dialog : null; }
}
const input = new RenameInput();
let parent = null;
for (let i = 0; i < 6; i++) parent = { parentElement: parent, querySelectorAll: () => [] };
input.parentElement = parent;
const save = {
  disabled: true, textContent: '重命名', getClientRects: () => [1], getAttribute: () => '',
  click() { if (!this.disabled) { saveClicks++; named = input.value; dialogOpen = false; } }
};
const dialog = { querySelectorAll: selector => selector === 'button' ? [save] : [] };
const rename = { textContent: '重命名', getClientRects: () => [1], getAttribute: () => '', click() { dialogOpen = true; } };
const menu = { textContent: '更多选项', getClientRects: () => [1], getAttribute: () => '', click() { menuOpen = true; } };
const link = { href: 'https://gemini.google.com/app/test-chat', get textContent() { return named; },
  getClientRects: () => [1], getAttribute: () => '', parentElement: { querySelectorAll: () => [menu] } };
context.HTMLInputElement = RenameInput;
context.location.href = 'https://gemini.google.com/app/test-chat';
context.document.querySelectorAll = selector => {
  if (selector === 'a[href]') return [link];
  if (selector === 'button,[role="button"]') return [menu];
  if (selector === '[role="menuitem"], [role="menu"] button,button') return menuOpen ? [rename] : [];
  if (selector === 'input') return dialogOpen ? [input] : [];
  return [];
};
const renameResult = await ask({ type: 'renameDaily', title: '2026-11-17', url: context.location.href });
assert.equal(renameResult.ok, true, renameResult.error);
assert.equal(named, '2026-11-17');
assert.equal(saveClicks, 1);
console.log('Gemini rename: confirmation button outside input ancestors.');

// If the sidebar button is unavailable, ignore unrelated "More" buttons.
named = '';
menuOpen = false;
dialogOpen = false;
save.disabled = true;
let unrelatedClicks = 0;
const unrelated = { getClientRects: () => [1], getAttribute: name => name === 'aria-label' ? '更多' : '', textContent: '', click() { unrelatedClicks++; } };
const headerMenu = { getClientRects: () => [1], getAttribute: name => name === 'aria-label' ? '打开对话操作菜单。' : '', textContent: '', click() { menuOpen = true; } };
link.parentElement.querySelectorAll = () => [];
context.document.querySelectorAll = selector => {
  if (selector === 'a[href]') return [link];
  if (selector === 'button,[role="button"]') return [unrelated, headerMenu];
  if (selector === '[role="menuitem"], [role="menu"] button,button') return menuOpen ? [rename] : [];
  if (selector === 'input') return dialogOpen ? [input] : [];
  return [];
};
const headerResult = await ask({ type: 'renameDaily', title: '2026-11-19', url: context.location.href });
assert.equal(headerResult.ok, true, headerResult.error);
assert.equal(named, '2026-11-19');
assert.equal(unrelatedClicks, 0);
console.log('Gemini rename: use current conversation menu, not unrelated More.');
