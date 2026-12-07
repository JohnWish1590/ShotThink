import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../src/background.js', import.meta.url), 'utf8');
const start = source.indexOf('async function listAllChatTargets(');
const end = source.indexOf('\nasync function textRules(', start);
assert.ok(start >= 0 && end > start);
const tabs = [
  { id: 1, url: 'https://chatgpt.com/c/one', title: '2026-11-19 - ChatGPT', lastAccessed: 2 },
  { id: 2, url: 'https://gemini.google.com/app/two', title: 'Gemini chat - Google Gemini', lastAccessed: 5 },
  { id: 3, url: 'https://example.com/c/no', title: 'other', lastAccessed: 10 }
];
const ctx = vm.createContext({ URL, chrome: { tabs: { query: async () => tabs } },
  listChatTargets: async () => [{provider:'chatgpt',url:'https://chatgpt.com/c/one',title:'duplicate'}, {provider:'chatgpt',url:'https://chatgpt.com/c/history',title:'history'}],
  listGeminiTargets: async () => [] });
vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), ctx);
vm.runInContext("function normalizeTarget(v,p){ return canonicalProviderTarget(v, normalizeProvider(p)); }",ctx);
vm.runInContext(source.slice(start,end), ctx);
const results=await vm.runInContext('listAllChatTargets()',ctx);
assert.deepEqual(Array.from(results,x=>x.url), ['https://gemini.google.com/app/two','https://chatgpt.com/c/one','https://chatgpt.com/c/history']);
assert.deepEqual(Array.from(results,x=>!!x.isOpen),[true,true,false]);
assert.equal(results[1].title, '2026-11-19');
const onlyGemini=await vm.runInContext("listAllChatTargets('gemini')",ctx);
assert.equal(onlyGemini.length,1);
console.log('Target menu: open tabs first, history retained, URLs deduplicated.');