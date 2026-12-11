/* Regression tests for tab reuse (no extra tabs) and GPT/Gemini rename fixes. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 1) ChatGPT tab reuse + no background tabs spawned for old historical days
{
  let created = 0;
  let updated = [];
  const openTabs = [
    { id: 10, windowId: 1, url: 'https://chatgpt.com/', active: false, lastAccessed: 100 },
    { id: 11, windowId: 1, url: 'https://chatgpt.com/c/today-id?model=gpt-5-instant', active: false, lastAccessed: 200 }
  ];
  const storage = {
    days: {
      '2026-12-01': { url: 'https://chatgpt.com/c/old-day', named: false, tabId: 999 }
    },
    jobs: [
      { provider: 'chatgpt', day: '2026-12-01', status: 'sent', url: 'https://chatgpt.com/c/old-day' }
    ]
  };
  const ctx = vm.createContext({
    URL, console, setTimeout,
    chrome: {
      tabs: {
        get: async id => {
          const hit = openTabs.find(t => t.id === id);
          if (!hit) throw Error(`No tab with id: ${id}`);
          return hit;
        },
        query: async () => openTabs,
        update: async (id, patch) => { updated.push({ id, ...patch }); return { id, ...patch }; },
        create: async opts => { created += 1; return { id: 900 + created, ...opts }; }
      },
      storage: {
        local: {
          get: async keys => {
            const list = Array.isArray(keys) ? keys : [keys];
            return Object.fromEntries(list.map(k => [k, structuredClone(storage[k])]));
          },
          set: async values => Object.assign(storage, structuredClone(values))
        }
      }
    }
  });
  vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(new URL('../src/daily.js', import.meta.url), 'utf8'), ctx);

  // Reuse existing daily tab even when query string differs
  const t1 = await vm.runInContext("findReusableChatTab({ targetUrl: 'https://chatgpt.com/c/today-id', sourceTabId: 10 })", ctx);
  assert.equal(t1.id, 11);
  assert.equal(created, 0);

  // Reuse existing blank ChatGPT home tab for day's first send
  const t2 = await vm.runInContext("findReusableChatTab({ targetUrl: '', sourceTabId: 10 })", ctx);
  assert.equal(t2.id, 10);
  assert.equal(created, 0);

  // Repairing old historical unnamed days must NOT open new background tabs
  await vm.runInContext('repairDailyTitles()', ctx);
  assert.equal(created, 0, 'repairDailyTitles must never spawn tabs for closed historical days');
}

// 2) Gemini tab reuse + no background tabs spawned for old historical days
{
  let created = 0;
  const openTabs = [
    { id: 20, windowId: 1, url: 'https://gemini.google.com/app', active: false, lastAccessed: 100 },
    { id: 21, windowId: 1, url: 'https://gemini.google.com/app/gem-today?hl=zh-CN#top', active: false, lastAccessed: 200 }
  ];
  const storage = {
    geminiDays: {
      '2026-12-01': { url: 'https://gemini.google.com/app/old-gem', named: false, tabId: 888 }
    },
    jobs: [
      { provider: 'gemini', day: '2026-12-01', status: 'sent', url: 'https://gemini.google.com/app/old-gem' }
    ]
  };
  const ctx = vm.createContext({
    URL, console, setTimeout,
    chrome: {
      tabs: {
        get: async id => {
          const hit = openTabs.find(t => t.id === id);
          if (!hit) throw Error(`No tab with id: ${id}`);
          return hit;
        },
        query: async () => openTabs,
        update: async (id, patch) => ({ id, ...patch }),
        create: async opts => { created += 1; return { id: 950 + created, ...opts }; }
      },
      storage: {
        local: {
          get: async keys => {
            const list = Array.isArray(keys) ? keys : [keys];
            return Object.fromEntries(list.map(k => [k, structuredClone(storage[k])]));
          },
          set: async values => Object.assign(storage, structuredClone(values))
        }
      }
    }
  });
  vm.runInContext(fs.readFileSync(new URL('../src/providers.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(new URL('../src/gemini.js', import.meta.url), 'utf8'), ctx);

  const g1 = await vm.runInContext("findReusableGeminiTab({ targetUrl: 'https://gemini.google.com/app/gem-today', sourceTabId: 20 })", ctx);
  assert.equal(g1.id, 21);
  assert.equal(created, 0);

  const g2 = await vm.runInContext("findReusableGeminiTab({ targetUrl: '', sourceTabId: 20 })", ctx);
  assert.equal(g2.id, 20);
  assert.equal(created, 0);

  await vm.runInContext('repairGeminiDailyTitles()', ctx);
  assert.equal(created, 0, 'repairGeminiDailyTitles must never spawn tabs for closed historical days');
}

// 3) ChatGPT inline rename <input> inside <nav> without explicit type="text"
{
  let listener;
  let opened = false;
  let editing = false;
  let titleText = '旧标题';

  class Input {
    constructor() { this._v = titleText; this.tagName = 'INPUT'; }
    get value() { return this._v; }
    set value(v) { this._v = v; }
    getClientRects() { return [1]; }
    getAttribute() { return null; } // No explicit type attribute!
    closest(sel) { return sel.includes('nav') ? { tagName: 'NAV' } : null; }
    focus() {}
    select() {}
    blur() {}
    dispatchEvent(ev) {
      if (ev.type === 'keydown' && ev.key === 'Enter') {
        titleText = this._v;
        document.title = `${titleText} - ChatGPT`;
      }
    }
  }
  const inlineInput = new Input();
  const renameItem = {
    tagName: 'DIV', innerText: '重命名 R', getClientRects: () => [1], getAttribute: () => null,
    click() { editing = true; document.activeElement = inlineInput; }
  };
  const menuBtn = {
    getClientRects: () => [1], getAttribute: n => n === 'aria-label' ? '打开对话选项' : null,
    dispatchEvent() { opened = true; }, click() { opened = true; }
  };
  const link = {
    href: 'https://chatgpt.com/c/inline-nav', pathname: '/c/inline-nav',
    get textContent() { return titleText; },
    getClientRects: () => [1], getAttribute: () => null, querySelectorAll: () => []
  };
  link.parentElement = { parentElement: null, querySelectorAll: sel => sel === 'button' ? [menuBtn] : [link] };

  const document = {
    title: '旧标题 - ChatGPT',
    activeElement: null,
    querySelector: () => null,
    querySelectorAll(sel) {
      if (sel === 'a[href]') return [link];
      if (sel === '[role="menuitem"], [role="menu"] button') return opened ? [renameItem] : [];
      if (sel === 'nav input, aside input, input') return editing ? [inlineInput] : [];
      return [];
    }
  };
  const ctx = vm.createContext({
    document, URL, setTimeout, HTMLInputElement: Input,
    location: { origin: 'https://chatgpt.com', pathname: '/c/inline-nav', href: 'https://chatgpt.com/c/inline-nav?model=gpt-5' },
    Event: class { constructor(type) { this.type = type; } },
    PointerEvent: class {}, MouseEvent: class {},
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } },
    chrome: { runtime: { id: 'test', getManifest: () => ({ version: '2.0.2' }), onMessage: { addListener: fn => { listener = fn; }, removeListener() {} } } }
  });
  vm.runInContext(fs.readFileSync(new URL('../src/sender.js', import.meta.url), 'utf8'), ctx);
  const res = await new Promise(resolve => listener({ type: 'renameDaily', title: '2026-12-04', url: 'https://chatgpt.com/c/inline-nav' }, { id: 'test' }, resolve));
  assert.equal(res.ok, true, res.error);
  assert.equal(titleText, '2026-12-04');
}

// 4) Gemini prefix title ("Google Gemini - 2026-12-04") and Angular data-test-id="conversation-title"
{
  let listener;
  const headerNode = { textContent: '2026-12-04', getClientRects: () => [1], getAttribute: () => null };
  const document = {
    title: 'Google Gemini - 2026-12-04',
    querySelectorAll(sel) {
      if (sel.includes('data-test-id="conversation-title"')) return [headerNode];
      return [];
    }
  };
  const ctx = vm.createContext({
    document, URL, setTimeout,
    location: { origin: 'https://gemini.google.com', pathname: '/app/gem-title-check', href: 'https://gemini.google.com/app/gem-title-check' },
    chrome: { runtime: { id: 'test', getManifest: () => ({ version: '2.0.2' }), onMessage: { addListener: fn => { listener = fn; }, removeListener() {} } } }
  });
  vm.runInContext(fs.readFileSync(new URL('../src/gemini-sender.js', import.meta.url), 'utf8'), ctx);
  const r1 = await new Promise(resolve => listener({ type: 'verifyTitle', title: '2026-12-04', url: 'https://gemini.google.com/app/gem-title-check' }, { id: 'test' }, resolve));
  assert.equal(r1.ok, true, 'prefix "Google Gemini - YYYY-MM-DD" must be confirmed');
  document.title = 'Google Gemini';
  const r2 = await new Promise(resolve => listener({ type: 'verifyTitle', title: '2026-12-04', url: 'https://gemini.google.com/app/gem-title-check' }, { id: 'test' }, resolve));
  assert.equal(r2.ok, true, 'Angular data-test-id="conversation-title" must be confirmed');
}

// 5) ChatGPT header title dropdown menu rename (when sidebar is collapsed) + stale menu dismissal
{
  let listener;
  let staleMenuOpen = true;
  let headerMenuOpen = false;
  let editing = false;
  let titleText = '分析铜陵有色收益';

  class Input {
    constructor() { this._v = titleText; this.tagName = 'INPUT'; }
    get value() { return this._v; }
    set value(v) { this._v = v; }
    getClientRects() { return [1]; }
    getAttribute() { return null; }
    closest() { return null; }
    focus() {}
    select() {}
    blur() {}
    dispatchEvent(ev) {
      if (ev.type === 'keydown' && ev.key === 'Enter') {
        titleText = this._v;
        document.title = titleText;
      }
    }
  }
  const inlineInput = new Input();
  const staleMenu = { getClientRects: () => staleMenuOpen ? [1] : [], getAttribute: () => null };
  const renameItem = {
    tagName: 'DIV', innerText: '重命名\nR', getClientRects: () => [1], getAttribute: () => null,
    click() { editing = true; headerMenuOpen = false; document.activeElement = inlineInput; }
  };
  const headerTitleBtn = {
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: n => n === 'aria-haspopup' ? 'menu' : (n === 'aria-expanded' ? String(headerMenuOpen) : null),
    get textContent() { return titleText; },
    dispatchEvent(ev) { if (ev.type === 'pointerdown') headerMenuOpen = true; },
    click() { headerMenuOpen = true; }
  };
  const document = {
    title: titleText,
    activeElement: null,
    dispatchEvent(ev) {
      if (ev.type === 'keydown' && ev.key === 'Escape') {
        staleMenuOpen = false;
        headerMenuOpen = false;
      }
    },
    querySelector: () => null,
    querySelectorAll(sel) {
      if (sel === 'header button[aria-haspopup="menu"]') return [headerTitleBtn];
      if (sel === '[role="menu"]') return staleMenuOpen ? [staleMenu] : [];
      if (sel === '[role="menuitem"], [role="menu"] button') return headerMenuOpen ? [renameItem] : [];
      if (sel === 'header input, nav input, aside input, input') return editing ? [inlineInput] : [];
      return [];
    }
  };
  const ctx = vm.createContext({
    document, URL, setTimeout, HTMLInputElement: Input,
    location: { origin: 'https://chatgpt.com', pathname: '/c/header-title-chat', href: 'https://chatgpt.com/c/header-title-chat' },
    Event: class { constructor(type) { this.type = type; } },
    PointerEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    MouseEvent: class {},
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    chrome: { runtime: { id: 'test', getManifest: () => ({ version: '2.0.5' }), onMessage: { addListener: fn => { listener = fn; }, removeListener() {} } } }
  });
  vm.runInContext(fs.readFileSync(new URL('../src/sender.js', import.meta.url), 'utf8'), ctx);
  const res = await new Promise(resolve => listener({ type: 'renameDaily', title: '2026-12-11', url: 'https://chatgpt.com/c/header-title-chat' }, { id: 'test' }, resolve));
  assert.equal(res.ok, true, res.error);
  assert.equal(staleMenuOpen, false, 'stale unrelated menu must be dismissed before opening rename menu');
  assert.equal(titleText, '2026-12-11');
}

console.log('Tab reuse & GPT/Gemini rename regression tests passed.');
