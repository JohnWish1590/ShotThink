// Execute the real worker handlers with browser/storage boundaries stubbed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const listeners = {};
const menus = [];
const menuUpdates = [];
const opened = [];
const images = new Map();
const data = { jobs: [], rules: 'Saved analysis rules' };
const context = vm.createContext({
  console, URL, crypto: { randomUUID }, setTimeout, clearTimeout,
  importScripts() {}, shotThinkChinese: true, shotThinkText: s => s,
  shotThinkTextFor: (text, lang) => lang === 'zh'
    ? text
    : ({ '发送给AI': 'Send to AI', '截图给 AI': 'Screenshot to AI' }[text] || text),
  shotThinkDefaultRulesFor: () => 'Default rules', shotThinkLang: 'en',
  dataUrlToBlob: async () => ({ size: 16 }),
  imageBytes: async () => ({ bytes: 0 }),
  putImage: async (id, blob) => images.set(id, blob),
  deleteImage: async id => images.delete(id),
  chrome: {
    action: { onClicked: { addListener() {} } },
    scripting: { executeScript: async () => [{ result: 'zh-CN' }] },
    contextMenus: {
      remove: async () => {}, create: async menu => menus.push(menu),
      update: async (id, patch) => menuUpdates.push({ id, ...patch }),
      refresh: async () => {},
      onShown: { addListener: fn => { listeners.shown = fn; } },
      onClicked: { addListener: fn => { listeners.menu = fn; } }
    },
    storage: { local: {
      get: async keys => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map(k => [k, structuredClone(data[k])])),
      set: async values => Object.assign(data, structuredClone(values))
    } },
    tabs: { create: async options => { opened.push(options); return { id: 12 }; } },
    runtime: { onMessage: { addListener: fn => { listeners.message = fn; } } }
  }
});
vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), context);
vm.runInContext(fs.readFileSync(new URL('../src/gemini.js', import.meta.url), 'utf8'), context);
// Omit browser startup reconciliation; invoke the actual handlers below.
vm.runInContext(fs.readFileSync(new URL('../src/background.js', import.meta.url), 'utf8').replace(/^onWorkerStart\(\);/m, ''), context);
vm.runInContext('working = true', context); // Keep external ChatGPT delivery outside these unit tests.
const sender = { tab: { id: 7 } };
const dispatch = (message, origin = sender) => new Promise(resolve => listeners.message(message, origin, resolve));

await vm.runInContext('installTextContextMenu()', context);
assert.deepEqual(menus.map(menu => menu.id), ['shotthink-ai-selection', 'shotthink-text-target:chatgpt:daily', 'shotthink-text-target:gemini:daily', 'shotthink-ai-capture']);
assert.equal(menus[0].title, 'Send to AI');
assert.deepEqual([...menus[0].contexts], ['selection']);
assert.equal(menus[3].title, '◈ Screenshot to AI (Alt+Shift+S)');
assert.deepEqual([...menus[3].contexts], ['page', 'link', 'image', 'editable']);
assert.equal(await vm.runInContext('resolveUiLanguage()', context), 'en');
vm.runInContext('listAllChatTargets = async () => []', context);
listeners.shown({ selectionText: 'selected' }, { id: 7 });
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(menuUpdates.at(-2).visible, true);
assert.equal(menuUpdates.at(-1).visible, false);
listeners.shown({ selectionText: '' }, { id: 7 });
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(menuUpdates.at(-2).visible, false);
assert.equal(menuUpdates.at(-1).visible, true);
vm.runInContext('shotThinkLang = "zh"', context);
assert.equal(await vm.runInContext('resolveUiLanguage()', context), 'zh');
data.uiLanguage = 'en';
assert.equal(await vm.runInContext('resolveUiLanguage()', context), 'en');
delete data.uiLanguage;
vm.runInContext('globalThis.captured = null; startCapture = async (id, url) => { captured = { id, url }; }', context);
listeners.menu({ menuItemId: 'shotthink-ai-capture' }, { id: 7, url: 'https://example.com/' });
assert.equal(context.captured.id, 7);

const submit = question => dispatch({ type: 'enqueueCapture', dataUrl: 'data:image/png;base64,AAAA', question });
const first = await submit('  解释红框  ');
assert.equal(first.ok, true);
assert.match(data.jobs[0].rules, /Saved analysis rules[\s\S]*解释红框/);
assert.equal(data.rules, 'Saved analysis rules');
assert.equal(data.jobs[0].sourceTabId, 7);
const blank = await submit('   ');
assert.equal(blank.ok, true);
assert.equal(data.jobs[1].rules, 'Saved analysis rules');
const selected = await dispatch({
  type: 'enqueueCapture',
  dataUrl: 'data:image/png;base64,AAAA',
  targetKind: 'conversation',
  targetUrl: 'https://chatgpt.com/c/selected',
  targetTitle: '选中的对话'
});
assert.equal(selected.ok, true);
assert.equal(data.jobs[2].targetKind, 'conversation');
assert.equal(data.jobs[2].targetUrl, 'https://chatgpt.com/c/selected');
assert.equal(data.jobs[2].targetTitle, '选中的对话');
const gemini = await dispatch({
  type: 'enqueueCapture',
  provider: 'gemini',
  dataUrl: 'data:image/png;base64,AAAA',
  targetKind: 'conversation',
  targetUrl: 'https://gemini.google.com/app/gem-selected',
  targetTitle: 'Gemini 对话'
});
assert.equal(gemini.ok, true);
assert.equal(data.jobs[3].provider, 'gemini');
assert.equal(data.jobs[3].targetUrl, 'https://gemini.google.com/app/gem-selected');
const invalidTarget = await dispatch({
  type: 'enqueueCapture',
  dataUrl: 'data:image/png;base64,AAAA',
  targetKind: 'conversation',
  targetUrl: 'https://example.com/not-chatgpt'
});
assert.equal(invalidTarget.ok, false);
const before = images.size;
assert.equal((await submit('x'.repeat(2001))).ok, false);
assert.equal(images.size, before);
assert.equal((await dispatch({ type: 'captureStatus', id: first.id }, { tab: { id: 8 } })).ok, false);
assert.equal((await dispatch({ type: 'openCaptureConversation', id: first.id })).ok, false);
assert.equal(opened.length, 0);
Object.assign(data.jobs[0], { status: 'sent', url: 'https://chatgpt.com/c/example' });
assert.equal((await dispatch({ type: 'captureStatus', id: first.id })).canOpen, true);
assert.equal((await dispatch({ type: 'openCaptureConversation', id: first.id })).ok, true);
assert.equal(opened[0].url, 'https://chatgpt.com/c/example');
data.jobs[0].url = 'https://example.com/';
assert.equal((await dispatch({ type: 'openCaptureConversation', id: first.id })).ok, false);
listeners.menu({ menuItemId: 'shotthink-text-target:chatgpt:daily', selectionText: '网页中的文字' }, { id: 7, url: 'https://example.com/' });
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(data.jobs.at(-1).inputType, 'text');
assert.equal(data.jobs.at(-1).text, '网页中的文字');
data.defaultProvider = 'gemini';
listeners.menu({ menuItemId: 'shotthink-text-target:gemini:daily', selectionText: 'Gemini 文字' }, { id: 7, url: 'https://example.com/' });
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(data.jobs.at(-1).provider, 'gemini');
console.log('Capture workflow passed: menu routing, default-provider routing, optional question, saved-rule isolation, length limit, receipt ownership, confirmed conversation links.');
