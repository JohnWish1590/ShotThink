const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/../src/background.js', 'utf8');
const start = source.indexOf('const AI_SELECTION_MENU_ID');
const end = source.indexOf('/* Startup work:', start);
assert(start >= 0 && end > start);
const menu = new Map(), jobs = [];
let clicked, shown;
const chrome = {
  storage: { local: { get: async keys => Array.isArray(keys) ? { jobs } : { defaultProvider: 'gemini' } } },
  contextMenus: {
    create: async item => { if (menu.has(item.id)) throw Error('duplicate'); menu.set(item.id, item); },
    remove: async id => { if (!menu.has(id)) throw Error('missing'); menu.delete(id); for (const [key,item] of menu) if (item.parentId === id) menu.delete(key); },
    update: async (id, patch) => Object.assign(menu.get(id), patch), refresh: async () => {},
    onShown: { addListener: fn => { shown = fn; } }, onClicked: { addListener: fn => { clicked = fn; } }
  }
};
const ctx = vm.createContext({ chrome, console, URL, crypto: { randomUUID: () => 'job' },
  shotThinkLang: 'zh', shotThinkTextFor: s => s, normalizeProvider: p => p === 'gemini' ? p : 'chatgpt',
  canonicalProviderTarget: (url,p) => url && url.startsWith(p === 'gemini' ? 'https://gemini.google.com/app/' : 'https://chatgpt.com/c/') ? url : '',
  mutate: async fn => fn(jobs), processQueue: async () => {}, startCapture: async () => {},
  isProviderOrigin: () => false, listGeminiTargets: async () => [], shotThinkDefaultRulesFor: () => '',
});
vm.runInContext(source.slice(start, end), ctx);
(async () => {
  await vm.runInContext('installTextContextMenu()', ctx);
  assert.equal([...menu.keys()][1], 'shotthink-text-target:gemini:daily');
  ctx.listAllChatTargets = async () => [{provider:'gemini', url:'https://gemini.google.com/app/abc', title:'测试对话'}];
  shown({selectionText:'hello'}, {id:7});
  await new Promise(r => setTimeout(r, 20));
  const id = 'shotthink-text-target:gemini:' + encodeURIComponent('https://gemini.google.com/app/abc');
  assert(menu.has(id));
  clicked({menuItemId:id, selectionText:'hello'}, {id:7,url:'https://example.com/'});
  await new Promise(r => setTimeout(r,20));
  assert.equal(jobs[0].provider,'gemini');
  assert.equal(jobs[0].targetKind,'conversation');
  assert.equal(jobs[0].targetUrl,'https://gemini.google.com/app/abc');
  clicked({menuItemId:'shotthink-text-target:chatgpt:daily',selectionText:'hello'}, {id:7,url:'https://example.com/'});
  await new Promise(r => setTimeout(r,20));
  assert.equal(jobs[1].provider,'chatgpt');
  assert.equal(jobs[1].targetKind,'daily');
  console.log('Text target menu and routing passed');
})().catch(e => { console.error(e); process.exitCode=1; });
