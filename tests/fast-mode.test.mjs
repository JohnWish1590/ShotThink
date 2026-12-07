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

console.log('Fast mode enforcement passed for both ChatGPT (Instant) and Gemini (Fast).');
