/* Queue concurrency regression test:
 * A second capture queued while an earlier job is legitimately pending in an
 * open tab must NOT clobber the earlier job into `uncertain`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/background.js', import.meta.url), 'utf8');
const now = Date.now();
const data = {
  jobs: [
    // Active pending ChatGPT job on live tab 42
    { id: 'gpt-pending', provider: 'chatgpt', status: 'sending', tabId: 42, pendingSince: now - 5_000, created: now - 25_000 },
    // Orphan Gemini job whose tab 99 disappeared
    { id: 'gem-orphan', provider: 'gemini', status: 'uploading', tabId: 99, pendingSince: now - 5_000, created: now - 25_000 },
    // Orphan job with no pendingSince (worker crashed mid-run)
    { id: 'gpt-crash', provider: 'chatgpt', status: 'preparing', tabId: 42, pendingSince: 0, created: now - 5_000 }
  ]
};

const ctx = vm.createContext({
  console, URL, setTimeout, clearTimeout,
  importScripts() {},
  chrome: {
    tabs: {
      get: async id => {
        if (id === 42) return { id: 42, url: 'https://chatgpt.com/c/live' };
        throw Error(`No tab with id: ${id}`);
      }
    },
    storage: {
      local: {
        get: async keys => {
          const list = Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.map(k => [k, structuredClone(data[k])]));
        },
        set: async values => { Object.assign(data, structuredClone(values)); }
      }
    },
    runtime: { onMessage: { addListener() {} } }
  }
});

vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), ctx);
vm.runInContext(source.replace(/^onWorkerStart\(\);/m, ''), ctx);

const busy = await vm.runInContext('inspectInFlightJobs()', ctx);
assert.equal(busy.has('chatgpt'), true, 'live pending chatgpt job must keep chatgpt marked busy');
assert.equal(busy.has('gemini'), false, 'dead-tab gemini job must be settled, not busy');

const gptPending = data.jobs.find(j => j.id === 'gpt-pending');
const gemOrphan = data.jobs.find(j => j.id === 'gem-orphan');
const gptCrash = data.jobs.find(j => j.id === 'gpt-crash');

assert.equal(gptPending.status, 'sending', 'active pending job in a live tab must remain intact');
assert.equal(gemOrphan.status, 'uncertain', 'missing-tab job must settle to uncertain');
assert.equal(gptCrash.status, 'uncertain', 'worker-crash orphan without pendingSince must settle to uncertain');

// Regression: 35 historical `sent` records must NOT block new captures or selected-text sends.
const manySent = Array.from({ length: 35 }, (_, i) => ({ id: `sent-${i}`, status: 'sent', created: i }));
ctx.testManySent = manySent;
assert.equal(vm.runInContext('countPendingQueueJobs(testManySent)', ctx), 0, 'sent history must not count against queue limit');
const overLimitSent = Array.from({ length: 120 }, (_, i) => ({ id: `s-${i}`, status: 'sent', created: i }));
ctx.testOverLimit = overLimitSent;
vm.runInContext('trimOldSentHistory(testOverLimit)', ctx);
assert.equal(overLimitSent.length, 100, 'sent history should auto-trim to 100 newest items');
assert.equal(overLimitSent[0].id, 's-20');

console.log('Queue concurrency & history-limit protection passed.');
