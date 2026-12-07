import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

for (const provider of ['gemini', 'chatgpt']) {
  const source = fs.readFileSync(new URL(`../src/${provider === 'gemini' ? 'gemini' : 'daily'}.js`, import.meta.url), 'utf8');
  const start = source.indexOf(provider === 'gemini' ? 'const geminiNaming = new Map();' : 'async function nameDaily(job)');
  const end = source.indexOf(provider === 'gemini' ? 'async function repairGeminiDailyTitles' : 'async function repairDailyTitles', start);
  assert.ok(start >= 0 && end > start);
  const day = '2026-11-22';
  const storage = { geminiDays: { [day]: {} }, days: { [day]: {} }, jobs: [{ provider, day, status: 'sent' }] };
  const logs = [];
  let fails = true;
  let verifyMatches = false;
  const ctx = vm.createContext({
    chrome: {
      storage: { local: { get: async key => ({ [key]: storage[key] }), set: async value => Object.assign(storage, value) } },
      scripting: { executeScript: async () => [] },
      tabs: { sendMessage: async (_tab, message) => message.type === 'verifyTitle' ? { ok: verifyMatches } : fails ? { ok: false, error: '找不到重命名选项。' } : { ok: true } }
    },
    waitForGeminiPage: async () => {}, waitForTab: async () => {},
    mutate: async fn => fn(storage.jobs), normalizeProvider: value => value,
    recordNamingEvent: async event => logs.push(event)
  });
  vm.runInContext(source.slice(start, end), ctx);
  ctx.job = { day, ordinal: 1, tabId: 1, url: 'https://example.test/chat' };
  const fn = provider === 'gemini' ? 'nameGeminiDaily' : 'nameDaily';
  await vm.runInContext(`${fn}(job)`, ctx);
  fails = false;
  await vm.runInContext(`${fn}(job)`, ctx);
  assert.deepEqual(logs.map(x => x.status), ['开始', '失败', '开始', '成功']);
  assert.equal(logs[1].detail, '找不到重命名选项。');
  assert.equal(logs[1].phase, '网页重命名');
  assert.equal(storage.jobs[0].warning, '');
  storage[provider === 'gemini' ? 'geminiDays' : 'days'][day].named = false;
  fails = true;
  verifyMatches = true;
  const beforeRecheck = logs.length;
  await vm.runInContext(`${fn}(job)`, ctx);
  assert.deepEqual(logs.slice(beforeRecheck).map(x => x.status), ['\u5f00\u59cb', '\u5931\u8d25', '\u6210\u529f']);
  assert.equal(logs[beforeRecheck + 1].detail, '\u627e\u4e0d\u5230\u91cd\u547d\u540d\u9009\u9879\u3002');
  assert.equal(logs[beforeRecheck + 2].detail, '\u590d\u6838\u786e\u8ba4\u6807\u9898\u5df2\u662f\u65e5\u671f');
}
console.log('Naming diagnostics retain a failed attempt after a successful retry for both providers.');
