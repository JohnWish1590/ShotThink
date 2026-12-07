import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ URL, console });
vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), context);

assert.equal(vm.runInContext("normalizeProvider('gemini')", context), 'gemini');
assert.equal(vm.runInContext("normalizeProvider('unknown')", context), 'chatgpt');
assert.equal(
  vm.runInContext("canonicalProviderTarget('https://chatgpt.com/c/gpt-thread?model=x', 'chatgpt')", context),
  'https://chatgpt.com/c/gpt-thread'
);
assert.equal(
  vm.runInContext("canonicalProviderTarget('https://gemini.google.com/app/gem-thread?hl=zh', 'gemini')", context),
  'https://gemini.google.com/app/gem-thread'
);
assert.equal(
  vm.runInContext("canonicalProviderTarget('https://gemini.google.com/u/0/app/gem-thread', 'gemini')", context),
  'https://gemini.google.com/u/0/app/gem-thread'
);
assert.equal(
  vm.runInContext("canonicalProviderTarget('https://example.com/c/not-allowed', 'chatgpt')", context),
  ''
);
assert.equal(
  vm.runInContext("isProviderConversationUrl('https://gemini.google.com/app/gem-thread', 'gemini')", context),
  true
);

const created = [];
const geminiDays = { '2026-11-16': { nextOrdinal: 1, tabId: 123 } };
const dailyContext = vm.createContext({
  URL, console, setTimeout,
  localDate: () => '2026-11-16',
  mutate: async fn => fn([{ id: 'job-1' }]),
  waitForProviderTab: async () => {},
  chrome: {
    storage: { local: {
      get: async () => ({ geminiDays }),
      set: async () => {}
    } },
    tabs: {
      get: async () => ({ id: 123, url: 'https://gemini.google.com/app/other-chat' }),
      create: async options => {
        created.push(options);
        return { id: 456, url: options.url };
      }
    },
    scripting: { executeScript: async () => [{ result: 'ready' }] }
  }
});
vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), dailyContext);
vm.runInContext(fs.readFileSync(new URL('../src/gemini.js', import.meta.url), 'utf8'), dailyContext);
dailyContext.job = { id: 'job-1', created: Date.now(), captureDate: '2026-11-16' };
await vm.runInContext('prepareGeminiDaily(job)', dailyContext);
assert.equal(created.length, 1);
assert.equal(created[0].url, 'https://gemini.google.com/app');

console.log('Provider routing passed: GPT/Gemini URL isolation and legacy default.');
