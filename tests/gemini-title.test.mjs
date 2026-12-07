import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let listener;
const document={title:'2026-11-21 - Google Gemini',querySelectorAll:()=>[]};
const ctx=vm.createContext({ document, URL, setTimeout,
  location:{origin:'https://gemini.google.com',pathname:'/app/test'},
  chrome:{runtime:{id:'test',onMessage:{addListener:fn=>{listener=fn;},removeListener:()=>{}}}}
});
vm.runInContext(fs.readFileSync(new URL('../src/gemini-sender.js',import.meta.url),'utf8'),ctx);
const verify=()=>new Promise(resolve=>listener({type:'verifyTitle',title:'2026-11-21',url:'https://gemini.google.com/app/test'},{id:'test'},resolve));
assert.equal((await verify()).ok,true);
document.title='[Cindy] 2026-11-21 - Google Gemini';
assert.equal((await verify()).ok,true);
document.title='2026-11-21 extra - Google Gemini';
assert.equal((await verify()).ok,false);
console.log('Gemini recognizes the exact dated browser title with its site suffix.');
