import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/gemini.js', import.meta.url), 'utf8');
const calls = [];
let titleMatches = true;
const storage = { geminiDays: { '2026-11-19': {} }, jobs: [] };
const ctx = vm.createContext({
  setTimeout,
  chrome: {
    storage: { local: {
      get: async key => ({ [key]: storage[key] }),
      set: async value => Object.assign(storage, value)
    } },
    scripting: { executeScript: async () => [] },
    tabs: { sendMessage: async (_tab, message) => {
      calls.push(message.type);
      await new Promise(resolve => setTimeout(resolve, 40));
      return { ok: message.type === 'verifyTitle' ? titleMatches : true };
    } }
  },
  waitForGeminiPage: async () => {},
  mutate: async fn => fn(storage.jobs),
  normalizeProvider: value => value
});
const start = source.indexOf('const geminiNaming = new Map();');
const end = source.indexOf('async function repairGeminiDailyTitles', start);
assert.ok(start >= 0 && end > start);
vm.runInContext(source.slice(start, end), ctx);
const job = { day: '2026-11-19', tabId: 1, url: 'https://gemini.google.com/app/test' };
ctx.job = job;
await vm.runInContext('Promise.all([nameGeminiDaily(job), nameGeminiDaily(job)])', ctx);
assert.deepEqual(calls, ['renameDaily'], 'simultaneous success reports must share one rename');
assert.equal(storage.geminiDays[job.day].named, true);
await vm.runInContext('nameGeminiDaily(job)', ctx);
assert.deepEqual(calls, ['renameDaily', 'verifyTitle'], 'verify an already named day without renaming');
titleMatches = false;
await vm.runInContext('nameGeminiDaily(job)', ctx);
assert.deepEqual(calls, ['renameDaily', 'verifyTitle', 'verifyTitle', 'renameDaily'], 'repair a stale named flag');
console.log('Gemini naming: concurrent reports, verified title and stale-name repair.');
