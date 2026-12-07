import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/daily.js', import.meta.url),'utf8');
const start=source.indexOf('async function nameDaily(job)');
const end=source.indexOf('async function repairDailyTitles',start);
const jobs=[{day:'2026-11-21',provider:'chatgpt',status:'sent',warning:''},
  {day:'2026-11-21',provider:'gemini',status:'sent',warning:'Gemini failure'}];
const days={'2026-11-21':{}};
const ctx=vm.createContext({
  chrome:{storage:{local:{get:async()=>({days}),set:async()=>{}}},
    scripting:{executeScript:async()=>{}},tabs:{sendMessage:async()=>({ok:false,error:'GPT failure'})}},
  waitForTab:async()=>{}, mutate:async fn=>fn(jobs), normalizeProvider:p=>p==='gemini'?'gemini':'chatgpt'
});
vm.runInContext(source.slice(start,end),ctx);
ctx.job={day:'2026-11-21',tabId:1,url:'https://chatgpt.com/c/test'};
await vm.runInContext('nameDaily(job)',ctx);
assert.match(jobs[0].warning,/GPT failure/);
assert.equal(jobs[1].warning,'Gemini failure');
console.log('GPT naming warnings do not overwrite Gemini records.');
