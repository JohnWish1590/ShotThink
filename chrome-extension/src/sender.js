/* ShotThink content script: drives ordinary ChatGPT page controls only.
   No cookies, no private APIs, no security overrides.
   Ported from Mouse4's chrome-extension/sender.js. */
(() => {
  const senderRuntimeVersion = chrome.runtime.getManifest?.().version || 'dev';
  if (globalThis.shotThinkSenderInstalled === senderRuntimeVersion) return;
  if(globalThis.shotThinkSenderListener) chrome.runtime.onMessage.removeListener(globalThis.shotThinkSenderListener);
  globalThis.shotThinkSenderInstalled = senderRuntimeVersion;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => el && el.getClientRects().length > 0 && el.getAttribute?.('aria-hidden')!=='true' &&
    (typeof getComputedStyle!=='function' || !['hidden','collapse'].includes(getComputedStyle(el).visibility) && getComputedStyle(el).display!=='none');
  const composer = () => {
    const inputs=[...document.querySelectorAll('.ProseMirror[contenteditable="true"], #prompt-textarea[contenteditable="true"], textarea, [contenteditable="true"][role="textbox"]')].filter(visible);
    return inputs.find(el=>el.getAttribute('contenteditable')==='true') || inputs[0];
  };
  const sendButton = () => [...document.querySelectorAll('button')].find(el => visible(el) && (/send-button|composer-submit/.test(el.dataset.testid || '') || /^(send( message)?|发送(消息)?)$/i.test(el.getAttribute('aria-label') || '')));
  const readText = el => ((el.tagName==='INPUT' || el.tagName==='TEXTAREA') ? el.value : (el.innerText ?? el.textContent ?? '')).trim();
  const messageNodes = () => [...document.querySelectorAll('[data-message-author-role="user"]')];
  const generating = () => [...document.querySelectorAll('button')].some(el=>visible(el) && (/stop-button/.test(el.dataset.testid || '') || /^(stop( generating| response)?|停止(生成|回答)?)$/i.test(el.getAttribute('aria-label') || '')));
  function submittedScreenshot(id) {
    const nodes=[...document.querySelectorAll('[data-message-author-role="user"], [data-testid^="conversation-turn"], article, p, div, span')]
      .filter(el => !el.closest('[contenteditable="true"], textarea') && (el.textContent || '').includes(id));
    for (const node of nodes) {
      for (let parent=node, depth=0; parent && depth<8; parent=parent.parentElement, depth++) {
        if (['MAIN','BODY','HTML'].includes(parent.tagName) || parent.querySelector('[contenteditable="true"],textarea,nav')) break;
        if (parent.querySelector('img,[role="img"]')) return true;
      }
    }
    return false;
  }
  function submittedText(id) {
    return [...document.querySelectorAll('[data-message-author-role="user"], [data-testid^="conversation-turn"], article, p, div, span')]
      .some(el => !el.closest('[contenteditable="true"], textarea') && (el.textContent || '').includes(id));
  }
  const progress = (job, status) => chrome.runtime.sendMessage({type: 'progress', id: job.id, status});

  /*
   * Long waits must not run inside the service worker.
   *
   * Chrome kills an idle MV3 worker after about 30 seconds, and an outstanding
   * `await chrome.tabs.sendMessage` does not count as activity. The 150-second
   * wait for a previous answer to finish used to live behind that call, so a
   * long answer would take the worker down mid-send and strand the job as
   * "uncertain".
   *
   * The content script is not subject to that lifetime, so it owns the wait and
   * reports the outcome itself. The worker only waits a short, bounded time for
   * the reply; anything longer is picked up later by the reconciler.
   */
  const report = (job, patch) =>
    chrome.runtime.sendMessage({ type: 'jobResult', id: job.id, ...patch }).catch(() => {});

  function checkPage() {
    if (location.origin !== 'https://chatgpt.com') throw Error('需要在 ChatGPT 官方页面登录。');
    if (document.querySelector('iframe[src*="challenges.cloudflare.com"], #challenge-running, #challenge-form')) throw Error('页面正在安全验证，请手动完成后重新测试。');
    const alerts = [...document.querySelectorAll('[role="alert"]')].filter(visible).map(readText).join(' ');
    if (alerts) throw Error(`页面提示：${alerts.slice(0, 200)}`);
  }
  async function waitFor(fn, milliseconds, description) {
    const deadline = Date.now() + milliseconds;
    while (Date.now() < deadline) {
      checkPage();
      const result = fn();
      if (result) return result;
      await sleep(200);
    }
    throw Error(description);
  }

  function chatMode() {
    const controls=[...document.querySelectorAll('button,[role="tab"],[role="radio"]')].filter(visible);
    const label=el=>(el.textContent || el.getAttribute('aria-label') || '').trim();
    const paired=(el,other)=>{
      for(let parent=el.parentElement,depth=0;parent && depth<3;parent=parent.parentElement,depth++) {
        if(parent===other.parentElement || parent.contains?.(other))return true;
      }
      return false;
    };
    const chat=controls.find(el=>/^(chat|聊天)$/i.test(label(el)) &&
      !el.closest('nav,aside') && controls.some(other=>/^(work|工作)$/i.test(label(other)) && paired(el,other)));
    const selected=el=>el && (['aria-selected','aria-pressed','aria-checked'].some(name=>el.getAttribute(name)==='true') ||
      /^(active|checked)$/.test(el.getAttribute('data-state') || ''));
    const work=chat && controls.find(el=>paired(chat,el) && /^(work|工作)$/i.test(label(el)));
    const input=composer();
    // The editor's accessible label survives typing; empty-placeholder decorations do not.
    const placeholders=input ? [input.getAttribute('aria-label'),input.getAttribute('aria-placeholder'),
      input.getAttribute('placeholder'),input.getAttribute('data-placeholder'),
      ...[...input.querySelectorAll('[data-placeholder]')].map(el=>el.getAttribute('data-placeholder'))].filter(Boolean).join(' ') : '';
    if(selected(work) || /ChatGPT\s+Work/i.test(placeholders))return {state:'work',chat};
    if(selected(chat))return {state:'chat',chat,confirmedControl:true};
    if(/(?:^|\s)(Ask ChatGPT|Ask anything|Message ChatGPT|询问\s*ChatGPT|问问\s*ChatGPT)(?:[.。?？…]*)(?:$|\s)/i.test(placeholders.trim()))return {state:'chat',chat};
    return {state:'unknown',chat};
  }
  async function ensureChatMode() {
    const mode=await waitFor(()=>{const m=chatMode();return m.state!=='unknown' || m.chat ? m : null;},10000,
      '无法确认 Chat 模式，已停止，未上传截图。');
    // A visible switch is the authoritative control. Select Chat even when a
    // stale placeholder claims Chat, then wait for the page to render it.
    if(mode.state==='chat' && (!mode.chat || mode.confirmedControl))return;
    if(!mode.chat)throw Error('当前是 Work，找不到 Chat 切换按钮，已停止，未上传截图。');
    mode.chat.click();
    await sleep(200);
    await waitFor(()=>chatMode().state==='chat',10000,'未能确认切换到 Chat，已停止，未上传截图。');
  }

  const controlLabel = el => [el?.getAttribute?.('aria-label'), el?.getAttribute?.('title'),
    el?.getAttribute?.('data-testid'), el?.getAttribute?.('data-value'), el?.textContent]
    .filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  const selectedControl = el => el && (['aria-selected','aria-pressed','aria-checked'].some(name=>el.getAttribute?.(name)==='true') ||
    /^(active|checked|on)$/.test(el.getAttribute?.('data-state') || ''));
  const instantLabel = value => /(?:\binstant\b|\bfast\b|即时|快速)/i.test((value || '').trim()) &&
    !/(?:\bthinking\b|\bextended\b|\bheavy\b|\bpro\b|思考|深度思考|推理)/i.test((value || '').trim());

  function reasoningControl() {
    const candidates = [...document.querySelectorAll('button,[role="button"],[data-testid*="model"],[data-testid*="reason"]')]
      .filter(el => visible(el) && el.tagName !== 'A' && !el.closest?.('nav,aside'));
    // Priority 1: explicit ChatGPT model / reasoning switcher controls (never sidebar Chat/Work switcher or citation links).
    const explicit = candidates.find(el => {
      const metadata = [el.getAttribute?.('aria-label'), el.getAttribute?.('title'), el.getAttribute?.('data-testid')].filter(Boolean).join(' ');
      if (/切换模式|chatgpt-citation/i.test(metadata)) return false;
      return /(?:选择\s*ChatGPT\s*模型|select\s*chatgpt\s*model|model-switcher|reasoning|thinking|effort)/i.test(metadata);
    });
    if (explicit) return explicit;
    // Priority 2: composer form dropdown button whose label mentions model or effort level.
    return candidates.find(el => {
      const label = controlLabel(el);
      const metadata = [el.getAttribute?.('aria-label'), el.getAttribute?.('title'), el.getAttribute?.('data-testid')].filter(Boolean).join(' ');
      if (/切换模式|chatgpt-citation/i.test(metadata)) return false;
      const hasModelOrEffort = /(?:model|reasoning|thinking|effort|intelligence|模型|推理|思考)/i.test(metadata) ||
        /(?:gpt|\d\.\d|sol|luna|astra|instant|fast|low|medium|high|max|extra\s+high|light|thinking|pro|即时|快速|低|中|高|极高|思考)/i.test(label);
      return hasModelOrEffort && (el.getAttribute?.('aria-haspopup') === 'menu' || /(?:model|reasoning|thinking|effort|模型|推理|思考)/i.test(metadata));
    });
  }

  function instantOption() {
    return [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"],[role="option"],[role="radio"],button,[data-value]')]
      .filter(visible).find(el=>instantLabel(controlLabel(el)) || /^(?:instant|fast)$/i.test(el.getAttribute?.('data-value') || '') ||
        /^(?:即时|快速)$/i.test((el.getAttribute?.('data-value') || '').trim()));
  }

  function reasoningSlider() {
    const row = document.querySelector?.('[data-reasoning-slider="true"]');
    return visible(row) ? row : null;
  }

  function closeReasoningMenu(trigger) {
    try {
      if (typeof KeyboardEvent === 'function') {
        document.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      }
    } catch {}
    const open = trigger?.getAttribute?.('aria-expanded') === 'true' || reasoningSlider() || instantOption() ||
      [...document.querySelectorAll('[role="menu"],[role="listbox"],[data-radix-menu-content]')].some(visible);
    if (trigger && open) { try { trigger.click(); } catch {} }
  }

  async function openRadixTrigger(trigger) {
    try {
      if (typeof PointerEvent === 'function') {
        trigger.dispatchEvent?.(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1, pointerType: 'mouse' }));
        trigger.dispatchEvent?.(new PointerEvent('pointerup', { bubbles: true, button: 0, buttons: 0, pointerType: 'mouse' }));
        await sleep(180);
      }
    } catch {}
    const opened = trigger?.getAttribute?.('aria-expanded') === 'true' ||
      Boolean(reasoningSlider() || instantOption()) ||
      [...document.querySelectorAll('[role="menu"],[role="listbox"],[data-radix-menu-content]')].some(visible);
    if (!opened) {
      try { trigger.click(); } catch {}
    }
  }

  async function ensureInstantMode() {
    const trigger = reasoningControl();
    if (!trigger) return false;
    if (instantLabel(controlLabel(trigger))) return true;
    await openRadixTrigger(trigger);
    let target;
    try {
      target = await waitFor(() => {
        const slider = reasoningSlider();
        if (slider) return { kind: 'slider', el: slider };
        const opt = instantOption();
        if (opt) return { kind: 'option', el: opt };
        return null;
      }, 2500, '');
    } catch {
      closeReasoningMenu(trigger);
      return false;
    }

    if (target.kind === 'slider') {
      const row = target.el;
      const thumb = () => row.querySelector?.('[role="slider"]');
      const minVal = Number(thumb()?.getAttribute?.('aria-valuemin') ?? 0);
      try { row.focus?.(); } catch {}
      let reachedMin = false;
      for (let step = 0; step < 5; step++) {
        const currentThumb = thumb();
        const nowVal = currentThumb ? Number(currentThumb.getAttribute?.('aria-valuenow')) : NaN;
        if (Number.isFinite(nowVal) && nowVal <= minVal) {
          reachedMin = true;
          break;
        }
        try {
          if (typeof KeyboardEvent === 'function') {
            row.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, bubbles: true, cancelable: true }));
          }
        } catch {}
        await sleep(160);
        const afterThumb = thumb();
        const afterVal = afterThumb ? Number(afterThumb.getAttribute?.('aria-valuenow')) : NaN;
        if (Number.isFinite(afterVal) && afterVal <= minVal) {
          reachedMin = true;
          break;
        }
      }
      if (!reachedMin) {
        const firstStop = row.querySelector?.('span[style*="left: calc(0%"]');
        if (firstStop) {
          try { firstStop.click?.(); } catch {}
          await sleep(180);
        }
      }
      closeReasoningMenu(trigger);
      await sleep(180);
      return reachedMin || instantLabel(controlLabel(reasoningControl()));
    }

    try { target.el.click(); } catch { closeReasoningMenu(trigger); return false; }
    try {
      await waitFor(() => instantLabel(controlLabel(reasoningControl())) || selectedControl(instantOption()), 2500, '');
      return true;
    } catch {
      closeReasoningMenu(trigger);
      return false;
    }
  }

  async function prepareComposer(job) {
    await waitFor(composer, 30000, '找不到聊天输入框，请检查是否登录，或页面结构是否变化。');
    if(job.targetUrl) {
      if(location.href!==job.targetUrl) throw Error('当前页面不是保存的日期对话，已停止。');
    } else if (location.pathname !== '/' || messageNodes().length) throw Error('当前页面不是空白新对话，已停止。');
    await waitFor(()=>!generating(),150000,'上一条回答尚未结束，任务已暂停，不会插入或打断回答。');
    const beforeSwitch=await waitFor(composer,10000,'找不到聊天输入框，请检查是否登录，或页面结构是否变化。');
    if (readText(beforeSwitch)) {
      const normalize=text=>text.replace(/\s+/g,'').trim();
      const ownFailed=!job.targetUrl && (job.failedPrompts || []).some(prompt=>normalize(prompt)===normalize(readText(beforeSwitch)));
      if(!ownFailed)throw Error('发现已有草稿，已停止，避免覆盖。');
      const reset=await chrome.runtime.sendMessage({type:'resetFailedDraft',id:job.id});
      if(!reset?.ok)throw Error(reset?.error || '网页未确认旧失败草稿已清空，已停止。');
      const newChat=[...document.querySelectorAll('button,a')].find(el=>visible(el) &&
        /^(new chat|新聊天)$/i.test((el.getAttribute('aria-label') || el.textContent || '').trim()));
      if(!newChat)throw Error('找不到新聊天按钮，旧失败草稿未改动。');
      newChat.click();
      await waitFor(()=>{const el=composer();return el && !readText(el) && el;},10000,'网页未清空旧失败草稿，已停止。');
    }
    await ensureChatMode();
    // Always switch back to Instant/Fast mode when forceFastMode is enabled
    // (including existing chats that were switched to Thinking/Pro earlier).
    if(job.forceFastMode !== false) await ensureInstantMode();
    const input=await waitFor(composer,10000,'切换后找不到聊天输入框，已停止。');
    if (readText(input)) throw Error('发现已有草稿，已停止，避免覆盖。');
    return input;
  }

  async function send(job) {
    try {
      const result = await performSend(job);
      await report(job, { ok: true, url: result.url });
      return result;
    } catch (error) {
      await report(job, {
        ok: false,
        error: error.message,
        submissionAttempted: error.submissionAttempted === true
      });
      throw error;
    }
  }

  async function performSend(job) {
    await prepareComposer(job);
    const fileInput = await waitFor(() => document.querySelector('input[type="file"]'), 10000, '找不到图片上传控件。');
    await progress(job, 'uploading');
    const blob = await (await fetch(job.dataUrl)).blob();
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], job.name, {type: blob.type}));
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event('change', {bubbles: true}));

    // Require visible attachment evidence as well as an enabled send button.
    // Selectors are intentionally conservative: unknown layouts pause, not submit text-only.
    await waitFor(() => {
      const labels = [...document.querySelectorAll('[data-testid*="attachment"], [data-testid*="file"], [aria-label], [title]')].filter(visible);
      return labels.some(el => [el.textContent, el.getAttribute('aria-label'), el.getAttribute('title')].some(value => value?.includes(job.name)))
        || [...document.querySelectorAll('form img[src^="blob:"], form img[src^="data:image"], [data-testid*="attachment"] img')].some(visible);
    }, 45000, '没有确认到截图附件，已停止，防止只发送文字。');

    const inserted=await chrome.runtime.sendMessage({type:'insertPrompt',id:job.id});
    if(!inserted?.ok) throw Error(inserted?.error || '网页编辑器没有确认规则文字。');
    // Uploading can replace the editor element; never verify a detached old input.
    const currentInput=composer();
    if (!currentInput || !currentInput.isConnected || !readText(currentInput).includes(job.id)) throw Error('无法确认规则写入成功，已停止。');
    let button = await waitFor(() => {
      const button = sendButton();
      const pending = [...document.querySelectorAll('form [role="progressbar"], form progress')].some(visible);
      return button && !button.disabled && button.getAttribute('aria-disabled') !== 'true' && !pending ? button : null;
    }, 45000, '图片上传未完成或发送不可用，已停止。');
    await progress(job, 'sending');
    await ensureChatMode();
    if(chatMode().state!=='chat')throw Error('提交前无法确认 Chat 模式，已停止，未发送；请检查页面草稿。');
    const submitInput=composer();
    button=sendButton();
    if(!submitInput || !readText(submitInput).includes(job.id) || !button || button.disabled || button.getAttribute('aria-disabled')==='true')throw Error('切换 Chat 后发送内容未就绪，未发送。');
    try {
      button.click();
      await waitFor(() => submittedScreenshot(job.id) && /^\/c\/[^/]+/.test(location.pathname) &&
        !decodeURIComponent(location.pathname).includes('local-chatgpt:'), 30000, '已尝试发送，但无法确认截图和规则入库。请查看标签页，不要重复发送。');
    } catch(error) {error.submissionAttempted=true;throw error;}
    return {ok: true, url: location.href};
  }

  async function sendText(job) {
    try {
      const result = await performSendText(job);
      await report(job, { ok: true, url: result.url });
      return result;
    } catch (error) {
      await report(job, {
        ok: false,
        error: error.message,
        submissionAttempted: error.submissionAttempted === true
      });
      throw error;
    }
  }

  async function performSendText(job) {
    await prepareComposer(job);
    await progress(job, 'uploading');
    const inserted=await chrome.runtime.sendMessage({type:'insertPrompt',id:job.id});
    if(!inserted?.ok) throw Error(inserted?.error || '网页编辑器没有确认文字内容。');
    const currentInput=composer();
    if (!currentInput || !currentInput.isConnected || !readText(currentInput).includes(job.id)) throw Error('无法确认文字写入成功，已停止。');
    let button = await waitFor(() => {
      const button = sendButton();
      return button && !button.disabled && button.getAttribute('aria-disabled') !== 'true' ? button : null;
    }, 45000, '文字输入未完成或发送不可用，已停止。');
    await progress(job, 'sending');
    await ensureChatMode();
    if(chatMode().state!=='chat')throw Error('提交前无法确认 Chat 模式，已停止，未发送；请检查页面草稿。');
    const submitInput=composer();
    button=sendButton();
    if(!submitInput || !readText(submitInput).includes(job.id) || !button || button.disabled || button.getAttribute('aria-disabled')==='true')throw Error('切换 Chat 后发送内容未就绪，未发送。');
    try {
      button.click();
      await waitFor(() => submittedText(job.id) && /^\/c\/[^/]+/.test(location.pathname) &&
        !decodeURIComponent(location.pathname).includes('local-chatgpt:'), 30000, '已尝试发送，但无法确认文字和规则入库。请查看标签页，不要重复发送。');
    } catch(error) {error.submissionAttempted=true;throw error;}
    return {ok: true, url: location.href};
  }

  async function renameDaily(message) {
    const currentUrl = `${location.origin}${location.pathname}`;
    let expectedUrl = '';
    try { const parsed = new URL(String(message.url || '')); expectedUrl = `${parsed.origin}${parsed.pathname}`; } catch {}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(message.title) || !expectedUrl || currentUrl!==expectedUrl) throw Error('日期标题或目标对话不匹配，未改名。');

    /*
     * Check the current title before doing anything.
     *
     * The rename is often already applied by a previous attempt that failed
     * later in the sequence (menu closed by a re-render, tab navigated, etc.).
     * Without this the caller reported "naming failed" for a chat that was
     * already correctly named.
     */
    if (alreadyNamed(message.title)) return {ok: true, alreadyNamed: true};

    await waitFor(()=>!generating(),300000,'回答尚未结束，暂未改名。');
    // The title may have been set while we were waiting.
    if (alreadyNamed(message.title)) return {ok: true, alreadyNamed: true};
    // Dismiss any stale popover menu (e.g. model switcher) before locating the conversation menu.
    try {
      if (typeof KeyboardEvent === 'function' && [...document.querySelectorAll('[role="menu"]')].some(visible)) {
        document.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        await sleep(150);
      }
    } catch {}
    const currentRows=()=>[...document.querySelectorAll('a[href]')].filter(a=>{
      try { return !new URL(a.href).hash && new URL(a.href).pathname===location.pathname && visible(a); }
      catch { return false; }
    });
    const isOptionsBtn = b => {
      if (!visible(b)) return false;
      const testid = b.getAttribute?.('data-testid') || '';
      if (/conversation-options-button|history-item-\d+-options/i.test(testid)) return true;
      return [b.getAttribute?.('aria-label'), b.getAttribute?.('title'), b.textContent].some(label =>
        /^(?:打开)?(?:聊天|对话)(?:操作|选项|菜单)|^(?:更多|更多选项|选项)$|^(?:open\s+)?(?:chat|conversation)\s+options$|^(?:more|more\s+options|options)$/i.test((label || '').trim())
      );
    };
    const rowMenu=link=>{
      for(let row=link,depth=0;row && depth<6;row=row.parentElement,depth++) {
        if([...row.querySelectorAll('a[href]')].some(a=>/\/c\//.test(a.pathname) && a.pathname!==location.pathname))break;
        try {
          row.dispatchEvent?.(new PointerEvent('pointerenter', { bubbles: true }));
          row.dispatchEvent?.(new MouseEvent('mouseover', { bubbles: true }));
        } catch {}
        const button=[...row.querySelectorAll('button'), ...row.querySelectorAll('[role="button"]')].find(isOptionsBtn);
        if(button)return button;
      }
      return null;
    };
    const headerTitleMenuBtn = () => [...document.querySelectorAll('header button[aria-haspopup="menu"]')].find(b => {
      if (!visible(b) || b.closest?.('form, nav, aside')) return false;
      const label = [b.getAttribute?.('aria-label'), b.getAttribute?.('title'), b.textContent].filter(Boolean).join(' ').trim();
      if (!label || /(?:选择\s*ChatGPT\s*模型|model|模型|share|分享|profile|账号|账户|account|upgrade|续订|plus|pro)/i.test(label)) return false;
      return true;
    }) || null;
    const findMenuCandidates = () => {
      const list = [];
      for (const link of currentRows()) {
        const button = rowMenu(link);
        if (button && !list.includes(button)) list.push(button);
      }
      const titleBtn = headerTitleMenuBtn();
      if (titleBtn && !list.includes(titleBtn)) list.push(titleBtn);
      const header = document.querySelector('button[data-testid="conversation-options-button"]');
      if (visible(header) && !list.includes(header)) list.push(header);
      const headerFallback = [...document.querySelectorAll('header button, main button')].find(b =>
        visible(b) && !b.closest?.('form') &&
        /^(?:打开)?(?:对话|聊天)(?:操作|选项)|^(?:open\s+)?(?:chat|conversation)\s+options$/i.test((b.getAttribute?.('aria-label') || b.getAttribute?.('title') || '').trim())
      );
      if (headerFallback && !list.includes(headerFallback)) list.push(headerFallback);
      return list;
    };
    const currentLink=()=>currentRows().find(link=>link.textContent.trim()===message.title) || currentRows()[0];
    if(currentLink()?.textContent.trim()===message.title || document.title===message.title)return {ok:true};
    if(!findMenuCandidates().length) {
      const sidebar=[...document.querySelectorAll('button'), ...document.querySelectorAll('[role="button"]')].find(b=>visible(b) && /^(?:显示|打开|展开|切换)侧边栏$|^(?:show|open|toggle)\s+sidebar$/i.test((b.getAttribute?.('aria-label') || b.getAttribute?.('title') || '').trim()));
      if(sidebar) {
        sidebar.click();
        await sleep(350);
      }
    }
    const candidates = await waitFor(() => {
      const found = findMenuCandidates();
      return found.length ? found : null;
    }, 10000, '找不到当前聊天的重命名菜单。');
    const isRenameItem=el=>visible(el) && /^(rename|重命名)(?:\s*r)?$/i.test(readText(el));
    const findRenameItem=()=>[...document.querySelectorAll('[role="menuitem"], [role="menu"] button')].find(isRenameItem) || null;
    const renameItemVisible=()=>Boolean(findRenameItem());
    let rename = null;
    let openedAnyMenu = false;
    for (const menu of candidates) {
      const menuOpened=()=>renameItemVisible() ||
        menu?.getAttribute?.('aria-expanded') === 'true' ||
        [...document.querySelectorAll('[role="menu"]')].some(visible);
      if (!renameItemVisible()) {
        // Radix conversation menus open on pointerdown, not HTMLElement.click().
        menu.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1, pointerType: 'mouse' }));
        menu.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, buttons: 0, pointerType: 'mouse' }));
        await sleep(220);
        if (!menuOpened()) menu.click();
      }
      try {
        await waitFor(menuOpened, 2500, '');
        openedAnyMenu = true;
      } catch {
        continue;
      }
      try {
        rename = await waitFor(findRenameItem, 2500, '');
        if (rename) break;
      } catch {
        // Close this menu and try the next candidate (e.g. header title dropdown vs sidebar row menu).
        try {
          if (typeof KeyboardEvent === 'function') {
            document.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
            await sleep(150);
          }
        } catch {}
      }
    }
    if (!openedAnyMenu) throw Error('当前聊天的操作菜单未展开，日期命名未完成。');
    if (!rename) throw Error('找不到重命名选项。');
    rename.click();
    const isRenameInput = el => {
      if (!visible(el)) return false;
      const type = String(el.getAttribute?.('type') || 'text').toLowerCase();
      if (!['text', 'search', ''].includes(type)) return false;
      if (el.closest?.('form:has(textarea)')) return false;
      const meta = [el.getAttribute?.('aria-label'), el.getAttribute?.('placeholder')].filter(Boolean).join(' ');
      if (/search|搜索/i.test(meta)) return false;
      return true;
    };
    const findRenameInput = () => {
      const active = document.activeElement;
      if (active?.tagName === 'INPUT' && isRenameInput(active)) return active;
      const preferred = [...document.querySelectorAll('[role="dialog"] input, input[type="text"]')].find(isRenameInput);
      if (preferred) return preferred;
      return [...document.querySelectorAll('header input, nav input, aside input, input')].find(isRenameInput) || null;
    };
    const input=await waitFor(findRenameInput,5000,'找不到标题编辑框。');
    try { input.focus?.(); input.select?.(); } catch {}
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,message.title);
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    const dialog=input.closest?.('[role="dialog"]') || input.closest?.('form') || input.parentElement?.parentElement;
    const save=dialog ? [...(dialog.querySelectorAll?.('button') || [])].find(b=>visible(b) && /^(save|保存|确认|rename|重命名)$/i.test(readText(b))) : null;
    if(save)save.click();
    else {
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
      input.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
      try { input.blur?.(); } catch {}
    }
    // Accept either signal. The sidebar link can be stale or virtualised while
    // the document title has already updated, so requiring both was a false
    // negative that reported a completed rename as failed.
    await waitFor(()=>alreadyNamed(message.title),10000,'网页未确认日期标题。');
    return {ok:true};
  }

  /** True when the conversation already carries the target title. */
  function alreadyNamed(title) {
    if (document.title === title) return true;
    const normalizedDocTitle = String(document.title || '')
      .replace(/^\[Cindy\]\s*/i, '')
      .replace(/\s*[-–—|·]\s*ChatGPT\s*$/i, '')
      .trim();
    if (normalizedDocTitle === title) return true;
    // The sidebar row for the current conversation.
    const rows=[...document.querySelectorAll('a[href]')].filter(a=>{
      try { return !new URL(a.href).hash && new URL(a.href).pathname===location.pathname && visible(a); }
      catch { return false; }
    });
    if (rows.some(a=>a.textContent.trim()===title || a.getAttribute?.('title')?.trim()===title)) return true;
    // The header title, which updates before the sidebar does.
    const header=[...document.querySelectorAll('h1,h2,[data-testid*="conversation-title"]')]
      .find(el=>visible(el));
    return !!header && header.textContent.trim()===title;
  }

  const listener=(message, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if(message.type==='verifyReceipt') {
      reply({ok:/^\/c\/[^/]+/.test(location.pathname) && !decodeURIComponent(location.pathname).includes('local-chatgpt:') && submittedScreenshot(message.id),url:location.href});
      return;
    }
    if(message.type==='verifyTextReceipt') {
      reply({ok:/^\/c\/[^/]+/.test(location.pathname) && !decodeURIComponent(location.pathname).includes('local-chatgpt:') && submittedText(message.id),url:location.href});
      return;
    }
    if(message.type==='renameDaily') {
      renameDaily(message).then(reply,error=>reply({ok:false,error:error.message}));return true;
    }
    /*
     * Read-only title check.
     *
     * Used by nameDaily after a reported failure: the rename may have succeeded
     * before the menu closed or the tab navigated, and reporting "naming failed"
     * for an already-named chat is worse than reporting nothing.
     */
    if(message.type==='verifyTitle') {
      reply({ok: alreadyNamed(message.title), url: location.href});
      return;
    }
    if (message.type !== 'sendScreenshot' && message.type !== 'sendText') return;
    const sendJob = message.type === 'sendText' ? sendText : send;
    sendJob(message.job).then(reply, error => reply({ok: false, error: error.message, submissionAttempted: error.submissionAttempted===true}));
    return true;
  };
  globalThis.shotThinkSenderListener=listener;
  chrome.runtime.onMessage.addListener(listener);
})();
