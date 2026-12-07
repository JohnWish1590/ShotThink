import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let listener, opened = false, editing = false;
class Input { set value(value) { this.current = value; } get value() { return this.current; } }
const input = new Input();
input.getClientRects = () => [1]; input.getAttribute = () => null;
input.dispatchEvent = () => {}; input.closest = selector => selector === '[role="dialog"]' ? dialog : null;
const document = { title: '旧标题', querySelector: () => null, querySelectorAll(selector) {
  if (selector === 'a[href]') return [link];
  if (selector === 'button') return [];
  if (selector === '[role="menuitem"], [role="menu"] button') return opened ? [rename] : [];
  if (selector === '[role="menu"]') return [];
  if (selector === '[role="dialog"] input, input[type="text"]') return editing ? [input] : [];
  return [];
} };
const save = { tagName:'BUTTON', innerText:'保存', getClientRects:()=>[1], getAttribute:()=>null,
  click() { document.title = input.value; } };
const dialog = { querySelectorAll: () => [save] };
const rename = { tagName:'DIV', innerText:'重命名\nR', getClientRects:()=>[1], getAttribute:()=>null,
  click() { editing = true; } };
const menu = { getClientRects:()=>[1], getAttribute: name => name === 'aria-label' ? '聊天操作' : null,
  dispatchEvent() { opened = true; }, click() { opened = true; } };
const link = { href:'https://chatgpt.com/c/test', pathname:'/c/test', textContent:'旧标题', getClientRects:()=>[1], getAttribute:()=>null, querySelectorAll:()=>[] };
link.parentElement = { parentElement:null, querySelectorAll: selector => selector === 'button' ? [menu] : [link] };
const ctx = vm.createContext({ document, URL, setTimeout, HTMLInputElement:Input,
  location:{origin:'https://chatgpt.com',href:link.href,pathname:link.pathname}, Event:class { constructor(type) { this.type=type; } },
  PointerEvent:class {}, KeyboardEvent:class {}, chrome:{runtime:{id:'test',getManifest:()=>({version:'1'}),
    onMessage:{addListener:fn=>{listener=fn;},removeListener:()=>{}}}} });
vm.runInContext(fs.readFileSync(new URL('../src/sender.js',import.meta.url),'utf8'),ctx);
const result = await new Promise(resolve => listener({type:'renameDaily',title:'2026-11-21',url:link.href},{id:'test'},resolve));
assert.equal(result.ok,true,result.error);
assert.equal(document.title,'2026-11-21');
console.log('GPT rename accepts the visible R shortcut and saves the date.');
