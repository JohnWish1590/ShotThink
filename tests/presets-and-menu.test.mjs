/* Quick prompt presets, reactive Chrome MV3 context-menu sync, and quick targets. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const menus = new Map();
const tabListeners = {};
const storageListeners = [];
let messageHandler = null;
let menuClickHandler = null;
const data = {
  jobs: [],
  rules: '默认规则内容',
  defaultProvider: 'gemini',
  promptPresets: [
    { id: 'p-summary', emoji: '📝', name: '三句话总结', prompt: '请用三句话总结核心内容。', enabled: true, order: 0 },
    { id: 'p-off', emoji: '🚫', name: '禁用项', prompt: '不应出现', enabled: false, order: 1 }
  ]
};
const now = new Date();
const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
let openTabs = [
  { id: 101, url: 'https://gemini.google.com/app/live-1', title: '财报分析 - Google Gemini', lastAccessed: 500 },
  { id: 102, url: 'https://chatgpt.com/c/live-2', title: `${todayStr} - ChatGPT`, lastAccessed: 300 }
];

const ctx = vm.createContext({
  console, URL, crypto: { randomUUID }, setTimeout, clearTimeout,
  importScripts() {},
  dataUrlToBlob: async () => ({ size: 32 }),
  imageBytes: async () => ({ bytes: 0, count: 0 }),
  putImage: async () => {},
  deleteImage: async () => {},
  chrome: {
    i18n: { getUILanguage: () => 'zh-CN' },
    scripting: { executeScript: async () => [{ result: '选中的测试段落' }] },
    contextMenus: {
      create: async item => { menus.set(item.id, item); },
      remove: async id => {
        menus.delete(id);
        for (const [k, v] of menus) if (v.parentId === id) menus.delete(k);
      },
      update: async (id, patch) => { if (menus.has(id)) Object.assign(menus.get(id), patch); },
      refresh: async () => {},
      onClicked: { addListener: fn => { menuClickHandler = fn; } }
    },
    tabs: {
      query: async () => openTabs,
      onActivated: { addListener: fn => { tabListeners.activated = fn; } },
      onUpdated: { addListener: fn => { tabListeners.updated = fn; } },
      onRemoved: { addListener: fn => { tabListeners.removed = fn; } }
    },
    storage: {
      local: {
        get: async keys => {
          const list = Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.map(k => [k, structuredClone(data[k])]));
        },
        set: async values => { Object.assign(data, structuredClone(values)); }
      },
      onChanged: { addListener: fn => storageListeners.push(fn) }
    },
    runtime: {
      onMessage: { addListener: fn => { messageHandler = fn; } }
    }
  }
});

for (const file of ['src/i18n.js', 'src/rules.js', 'src/presets.js', 'src/providers.js', 'src/gemini.js']) {
  vm.runInContext(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), ctx);
}
vm.runInContext(
  fs.readFileSync(new URL('../src/background.js', import.meta.url), 'utf8').replace(/^onWorkerStart\(\);/m, ''),
  ctx
);
vm.runInContext('working = true', ctx);

// 1. Initial menu includes open non-daily tabs, active-tab shortcut, and ONLY enabled presets
//    while deduplicating today's daily chat tab so it doesn't repeat under 当日对话.
await vm.runInContext('installTextContextMenu()', ctx);
assert.ok(menus.has('shotthink-text-target:gemini:daily'));
assert.ok(menus.has('shotthink-text-target:gemini:' + encodeURIComponent('https://gemini.google.com/app/live-1')));
assert.ok(!menus.has('shotthink-text-target:chatgpt:' + encodeURIComponent('https://chatgpt.com/c/live-2')), 'today daily chat must not duplicate beneath 当日对话');
assert.ok(menus.has('shotthink-text-active'));
assert.ok(menus.has('shotthink-text-preset-group:p-summary'));
assert.ok(menus.has('shotthink-text-preset:p-summary:gemini:daily'));
assert.ok(!menus.has('shotthink-text-preset-group:p-off'), 'disabled preset must not appear in menu');

// 2. Clicking a preset submenu item enqueues with the preset prompt and saves lastAction
menuClickHandler(
  { menuItemId: 'shotthink-text-preset:p-summary:gemini:' + encodeURIComponent('https://gemini.google.com/app/live-1'), selectionText: '一段英文' },
  { id: 9, url: 'https://example.com/' }
);
await new Promise(r => setTimeout(r, 30));
assert.equal(data.jobs.length, 1);
assert.equal(data.jobs[0].rules, '请用三句话总结核心内容。');
assert.equal(data.jobs[0].presetId, 'p-summary');
assert.equal(data.lastAction.presetId, 'p-summary');

// 3. Reactive MV3 tab update rebuilds menus without needing Firefox-only onShown
openTabs = [
  { id: 103, url: 'https://chatgpt.com/c/brand-new', title: '新开的GPT对话 - ChatGPT', lastAccessed: 999 }
];
tabListeners.updated(103, { status: 'complete' }, openTabs[0]);
await new Promise(r => setTimeout(r, 220));
assert.ok(menus.has('shotthink-text-target:chatgpt:' + encodeURIComponent('https://chatgpt.com/c/brand-new')));
assert.ok(menus.has('shotthink-text-repeat'), 'lastAction should surface repeat menu entry');

// 4. listQuickTargets returns instant zero-injection open targets and active presets
const quick = await new Promise(resolve => messageHandler({ type: 'listQuickTargets' }, { tab: { id: 9 } }, resolve));
assert.equal(quick.ok, true);
assert.equal(quick.openTargets.length, 1);
assert.equal(quick.openTargets[0].title, '新开的GPT对话');
assert.equal(quick.presets.length, 1);
assert.equal(quick.presets[0].id, 'p-summary');

// 5. enqueueCapture with presetId + question composes preset prompt + question
const cap = await new Promise(resolve => messageHandler({
  type: 'enqueueCapture',
  dataUrl: 'data:image/png;base64,AAAA',
  provider: 'gemini',
  presetId: 'p-summary',
  question: '重点看第三列'
}, { tab: { id: 9 } }, resolve));
assert.equal(cap.ok, true);
const lastJob = data.jobs.at(-1);
assert.match(lastJob.rules, /请用三句话总结核心内容/);
assert.match(lastJob.rules, /重点看第三列/);
assert.equal(lastJob.presetId, 'p-summary');

console.log('Presets, reactive Chrome context menus, and quick targets passed.');
