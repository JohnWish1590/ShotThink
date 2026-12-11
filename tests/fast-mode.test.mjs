/* Fast-mode enforcement regression tests for ChatGPT and Gemini.
 *
 * Ensures both providers automatically switch back from heavy reasoning / Pro /
 * Work modes to Instant / Fast before sending — even inside an existing chat.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 1) ChatGPT: existing conversation currently on Thinking mode -> switches to Instant
{
  const source = fs.readFileSync(new URL('../src/sender.js', import.meta.url), 'utf8');
  const listeners = [];
  let modeText = 'GPT-5 Thinking';
  let menuOpen = false;
  let instantClicks = 0;
  let draft = '';
  let submitted = false;
  const id = 'st-gpt-fast-1';

  const editor = {
    tagName: 'DIV', innerText: '', isConnected: true,
    getClientRects: () => [1],
    getAttribute: name => name === 'contenteditable' ? 'true' : (name === 'aria-label' ? 'Ask ChatGPT' : ''),
    querySelectorAll: () => []
  };
  const modelTrigger = {
    getClientRects: () => [1],
    getAttribute: name => ({
      'aria-haspopup': 'menu',
      'aria-expanded': String(menuOpen),
      'data-testid': 'model-switcher-dropdown-button'
    }[name] || ''),
    get textContent() { return modeText; },
    click() { menuOpen = !menuOpen; }
  };
  const instantItem = {
    getClientRects: () => menuOpen ? [1] : [],
    getAttribute: name => name === 'data-value' ? 'instant' : '',
    textContent: 'Instant',
    click() {
      instantClicks += 1;
      modeText = 'GPT-5 Instant';
      menuOpen = false;
    }
  };
  const sendBtn = {
    disabled: false, dataset: { testid: 'send-button' },
    getClientRects: () => [1],
    getAttribute: name => name === 'aria-label' ? 'Send message' : '',
    click() { submitted = true; }
  };

  const ctx = vm.createContext({
    console, setTimeout, URL,
    location: { origin: 'https://chatgpt.com', pathname: '/c/existing-chat', href: 'https://chatgpt.com/c/existing-chat' },
    getComputedStyle: () => ({ visibility: 'visible', display: 'block' }),
    document: {
      querySelector: () => null,
      querySelectorAll(selector) {
        if (selector.includes('.ProseMirror')) return [editor];
        if (selector.includes('[data-testid*="model"]')) return [modelTrigger];
        if (selector.includes('[role="menuitem"]')) return menuOpen ? [instantItem] : [];
        if (selector === 'button') return [sendBtn];
        if (selector.includes('[data-message-author-role="user"]')) {
          return submitted ? [{ textContent: draft, closest: () => null }] : [];
        }
        return [];
      }
    },
    chrome: {
      runtime: {
        id: 'test-ext',
        getManifest: () => ({ version: '2.0.0' }),
        onMessage: { addListener: fn => listeners.push(fn), removeListener() {} },
        sendMessage: async msg => {
          if (msg.type === 'insertPrompt') { draft = id; editor.innerText = draft; return { ok: true }; }
          return { ok: true };
        }
      }
    }
  });
  vm.runInContext(source, ctx);
  const res = await new Promise(resolve => listeners[0]({
    type: 'sendText',
    job: { id, targetUrl: 'https://chatgpt.com/c/existing-chat', forceFastMode: true }
  }, { id: 'test-ext' }, resolve));
  assert.equal(res.ok, true);
  assert.equal(instantClicks, 1, 'ChatGPT must switch existing Thinking chat back to Instant');
  assert.equal(modeText, 'GPT-5 Instant');
}

// 2) Gemini: existing conversation on Thinking mode + active Deep Research chip -> switches to Fast
{
  const source = fs.readFileSync(new URL('../src/gemini-sender.js', import.meta.url), 'utf8');
  const listeners = [];
  let modeLabel = 'Thinking with 2.5 Pro';
  let menuOpen = false;
  let fastClicks = 0;
  let deepResearchDismissed = 0;
  let draft = '';
  let submitted = false;
  const id = 'st-gem-fast-1';

  const editor = {
    tagName: 'DIV', innerText: '', isConnected: true,
    getClientRects: () => [1], getAttribute: () => '', focus() {}
  };
  const modeButton = {
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: name => ({ 'aria-haspopup': 'menu', 'aria-expanded': String(menuOpen), 'data-test-id': 'bard-mode-menu-button' }[name] || ''),
    get textContent() { return modeLabel; },
    click() { menuOpen = !menuOpen; }
  };
  const fastOption = {
    getClientRects: () => menuOpen ? [1] : [],
    closest: () => null,
    getAttribute: () => '',
    textContent: '快速 · 2.5 Flash',
    click() {
      fastClicks += 1;
      modeLabel = '快速 · 2.5 Flash';
      menuOpen = false;
    }
  };
  const deepResearchClose = {
    getClientRects: () => deepResearchDismissed ? [] : [1],
    closest: () => null,
    getAttribute: name => name === 'aria-label' ? '取消 Deep Research' : '',
    textContent: '',
    click() { deepResearchDismissed += 1; }
  };
  const sendBtn = {
    disabled: false, textContent: '发送',
    getClientRects: () => [1], closest: () => null, getAttribute: () => '',
    click() { submitted = true; }
  };

  const ctx = vm.createContext({
    console, setTimeout, URL,
    location: { origin: 'https://gemini.google.com', pathname: '/app/existing-gem', href: 'https://gemini.google.com/app/existing-gem' },
    getComputedStyle: () => ({ visibility: 'visible', display: 'block' }),
    document: {
      body: { innerText: 'existing chat' },
      querySelector: () => null,
      querySelectorAll(selector) {
        if (selector.startsWith('textarea,')) return [editor];
        if (selector.includes('bard-mode')) return [modeButton];
        if (selector.includes('mat-mdc-menu-item')) return menuOpen ? [modeButton, fastOption] : [];
        if (selector === 'button,[role="button"]') return [deepResearchClose, modeButton, sendBtn];
        if (selector.includes('user-query')) return submitted ? [{ textContent: draft }] : [];
        return [];
      }
    },
    chrome: {
      runtime: {
        id: 'test-ext',
        getManifest: () => ({ version: '2.0.0' }),
        onMessage: { addListener: fn => listeners.push(fn), removeListener() {} },
        sendMessage: async msg => {
          if (msg.type === 'insertPrompt') { draft = id; editor.innerText = draft; return { ok: true }; }
          return { ok: true };
        }
      }
    }
  });
  vm.runInContext(source, ctx);
  const res = await new Promise(resolve => listeners[0]({
    type: 'sendText',
    job: { id, targetUrl: 'https://gemini.google.com/app/existing-gem', forceFastMode: true }
  }, { id: 'test-ext' }, resolve));
  assert.equal(res.ok, true);
  assert.equal(deepResearchDismissed, 1, 'Gemini must dismiss active Deep Research chip');
  assert.equal(fastClicks, 1, 'Gemini must switch existing Thinking/Pro chat back to Fast');
  assert.match(modeLabel, /快速/);
}

// 3) ChatGPT 6.2 reasoning slider ([data-reasoning-slider="true"]): "6.2 高" (2) -> ArrowLeft -> "6.2 即时" (0)
{
  const source = fs.readFileSync(new URL('../src/sender.js', import.meta.url), 'utf8');
  const listeners = [];
  let sliderLevel = 2;
  const levelNames = ['6.2 即时', '6.2 中', '6.2 高'];
  let menuOpen = false;
  let draft = '';
  let submitted = false;
  const id = 'st-gpt-slider-1';

  const editor = {
    tagName: 'DIV', innerText: '', isConnected: true,
    getClientRects: () => [1],
    getAttribute: name => name === 'contenteditable' ? 'true' : (name === 'aria-label' ? '询问 ChatGPT' : ''),
    querySelectorAll: () => []
  };
  const sidebarModeDecoy = {
    tagName: 'BUTTON',
    getClientRects: () => [1],
    closest: sel => sel.includes('nav') ? { tagName: 'NAV' } : null,
    getAttribute: name => ({
      'aria-haspopup': 'menu',
      'aria-label': '切换模式，当前模式：ChatGPT'
    }[name] || ''),
    textContent: 'ChatGPT',
    click() { throw Error('must never click sidebar ChatGPT mode decoy'); }
  };
  const citationDecoy = {
    tagName: 'A',
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: name => ({
      'aria-haspopup': 'dialog',
      'data-testid': 'chatgpt-citation',
      'aria-label': 'example.com: high growth'
    }[name] || ''),
    textContent: 'citation',
    click() { throw Error('must never click citation link'); }
  };
  const modelTrigger = {
    tagName: 'BUTTON',
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: name => ({
      'aria-haspopup': 'menu',
      'aria-expanded': String(menuOpen),
      'aria-label': '选择 ChatGPT 模型'
    }[name] || ''),
    get textContent() { return levelNames[sliderLevel]; },
    dispatchEvent(ev) { if (ev.type === 'pointerdown') menuOpen = true; },
    click() { menuOpen = !menuOpen; }
  };
  const thumb = {
    getAttribute: name => ({
      'role': 'slider',
      'aria-valuemin': '0',
      'aria-valuemax': '2',
      'aria-valuenow': String(sliderLevel)
    }[name] || '')
  };
  const sliderRow = {
    getClientRects: () => menuOpen ? [1] : [],
    getAttribute: name => name === 'aria-label' ? '强度' : '',
    focus() {},
    querySelector: sel => sel === '[role="slider"]' ? thumb : null,
    dispatchEvent(ev) {
      if (ev.type === 'keydown' && ev.key === 'ArrowLeft' && sliderLevel > 0) {
        sliderLevel -= 1;
      }
    }
  };
  const sendBtn = {
    disabled: false, dataset: { testid: 'send-button' },
    getClientRects: () => [1],
    getAttribute: name => name === 'aria-label' ? '发送' : '',
    click() { submitted = true; }
  };

  const ctx = vm.createContext({
    console, setTimeout, URL,
    PointerEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } },
    location: { origin: 'https://chatgpt.com', pathname: '/c/slider-chat', href: 'https://chatgpt.com/c/slider-chat' },
    getComputedStyle: () => ({ visibility: 'visible', display: 'block' }),
    document: {
      dispatchEvent(ev) { if (ev.type === 'keydown' && ev.key === 'Escape') menuOpen = false; },
      querySelector: sel => sel === '[data-reasoning-slider="true"]' && menuOpen ? sliderRow : null,
      querySelectorAll(selector) {
        if (selector.includes('.ProseMirror')) return [editor];
        if (selector.includes('[data-testid*="model"]')) return [sidebarModeDecoy, citationDecoy, modelTrigger];
        if (selector === 'button') return [sendBtn];
        if (selector.includes('[data-message-author-role="user"]')) {
          return submitted ? [{ textContent: draft, closest: () => null }] : [];
        }
        return [];
      }
    },
    chrome: {
      runtime: {
        id: 'test-ext',
        getManifest: () => ({ version: '2.0.6' }),
        onMessage: { addListener: fn => listeners.push(fn), removeListener() {} },
        sendMessage: async msg => {
          if (msg.type === 'insertPrompt') { draft = id; editor.innerText = draft; return { ok: true }; }
          return { ok: true };
        }
      }
    }
  });
  vm.runInContext(source, ctx);
  const res = await new Promise(resolve => listeners[0]({
    type: 'sendText',
    job: { id, targetUrl: 'https://chatgpt.com/c/slider-chat', forceFastMode: true }
  }, { id: 'test-ext' }, resolve));
  assert.equal(res.ok, true);
  assert.equal(sliderLevel, 0, 'ChatGPT 6.2 reasoning slider must step down from 高 (2) to 即时 (0)');
  assert.equal(menuOpen, false, 'model menu must close cleanly after adjusting slider');
}

// 4) Gemini 4 UI ("Hydrogen 高") -> automatically switches to Auto ("自动")
{
  const source = fs.readFileSync(new URL('../src/gemini-sender.js', import.meta.url), 'utf8');
  const listeners = [];
  let modeText = 'Hydrogen高';
  let modeAria = '打开模式选择器，当前模式为“Hydrogen 高”';
  let menuOpen = false;
  let autoClicks = 0;
  let draft = '';
  let submitted = false;
  const id = 'st-gem-auto-1';

  const editor = {
    tagName: 'DIV', innerText: '', isConnected: true,
    getClientRects: () => [1], getAttribute: () => '', focus() {}
  };
  const modeButton = {
    getClientRects: () => [1],
    closest: () => null,
    getAttribute: name => ({
      'aria-haspopup': 'menu',
      'aria-expanded': String(menuOpen),
      'aria-label': modeAria,
      'data-test-id': 'bard-mode-menu-button'
    }[name] || ''),
    get textContent() { return modeText; },
    click() { menuOpen = !menuOpen; }
  };
  const autoOption = {
    getClientRects: () => menuOpen ? [1] : [],
    closest: () => null,
    getAttribute: name => name === 'data-test-id' ? 'bard-mode-option-8c46e95b1a07cecc' : '',
    textContent: '自动 根据需求调整回答',
    click() {
      autoClicks += 1;
      modeText = '自动';
      modeAria = '打开模式选择器，当前模式为“自动”';
      menuOpen = false;
    }
  };
  const hydrogenOption = {
    getClientRects: () => menuOpen ? [1] : [],
    closest: () => null,
    getAttribute: name => name === 'data-test-id' ? 'bard-mode-option-56fdd199312815e2' : '',
    textContent: '日常帮助 4 Hydrogen',
    click() { throw Error('must pick Auto instead of Hydrogen'); }
  };
  const sendBtn = {
    disabled: false, textContent: '发送',
    getClientRects: () => [1], closest: () => null, getAttribute: () => '',
    click() { submitted = true; }
  };

  const ctx = vm.createContext({
    console, setTimeout, URL,
    location: { origin: 'https://gemini.google.com', pathname: '/app/gem-auto', href: 'https://gemini.google.com/app/gem-auto' },
    getComputedStyle: () => ({ visibility: 'visible', display: 'block' }),
    document: {
      body: { innerText: 'existing chat' },
      querySelector: () => null,
      querySelectorAll(selector) {
        if (selector.startsWith('textarea,')) return [editor];
        if (selector.includes('bard-mode')) return [modeButton];
        if (selector.includes('mat-mdc-menu-item')) return menuOpen ? [autoOption, hydrogenOption] : [];
        if (selector === 'button,[role="button"]') return [modeButton, sendBtn];
        if (selector.includes('user-query')) return submitted ? [{ textContent: draft }] : [];
        return [];
      }
    },
    chrome: {
      runtime: {
        id: 'test-ext',
        getManifest: () => ({ version: '2.0.6' }),
        onMessage: { addListener: fn => listeners.push(fn), removeListener() {} },
        sendMessage: async msg => {
          if (msg.type === 'insertPrompt') { draft = id; editor.innerText = draft; return { ok: true }; }
          return { ok: true };
        }
      }
    }
  });
  vm.runInContext(source, ctx);
  const res = await new Promise(resolve => listeners[0]({
    type: 'sendText',
    job: { id, targetUrl: 'https://gemini.google.com/app/gem-auto', forceFastMode: true }
  }, { id: 'test-ext' }, resolve));
  assert.equal(res.ok, true);
  assert.equal(autoClicks, 1, 'Gemini must switch from Hydrogen 高 to 自动 (Auto)');
  assert.equal(modeText, '自动');
}

console.log('Fast mode enforcement passed for both ChatGPT (Instant + 6.2 slider) and Gemini (Auto + Fast).');
