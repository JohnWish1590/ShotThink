/* ShotThink content script: drives the signed-in Gemini page.
 *
 * This keeps the same queue contract as sender.js, but deliberately uses
 * Gemini-specific page checks and selectors. No API key or private endpoint is
 * used; the user's own Gemini tab performs the upload and send.
 */
(() => {
  if (globalThis.shotThinkGeminiSenderListener) {
    chrome.runtime.onMessage.removeListener(globalThis.shotThinkGeminiSenderListener);
  }

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => el && el.getClientRects().length > 0 &&
    el.getAttribute?.('aria-hidden') !== 'true' &&
    (typeof getComputedStyle !== 'function' ||
      (!['hidden', 'collapse'].includes(getComputedStyle(el).visibility) && getComputedStyle(el).display !== 'none'));
  const readText = el => ((el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA')
    ? el.value : (el?.innerText ?? el?.textContent ?? '')).trim();
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const isConversationPage = () => /^\/(?:u\/\d+\/)?app\/[^/]+$/.test(location.pathname || '');
  const canonicalLocation = () => isConversationPage()
    ? `${location.origin}${location.pathname}`
    : '';

  const composer = () => {
    const inputs = [
      ...document.querySelectorAll(
        'textarea, [contenteditable="true"][role="textbox"], [contenteditable="true"], [role="textbox"]'
      )
    ].filter(visible);
    return inputs.find(el => {
      const label = clean(el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('data-placeholder'));
      return !/search|搜索/i.test(label);
    }) || inputs[0];
  };

  const sendButton = () => [...document.querySelectorAll('button,[role="button"]')].find(el => {
    if (!visible(el)) return false;
    const label = clean([
      el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-testid'), el.textContent
    ].filter(Boolean).join(' '));
    return /^(send|send message|发送|发送消息)$/i.test(label) ||
      /send|发送/i.test(label) && /button|submit/i.test(el.getAttribute('type') || '') ||
      /send/i.test(el.getAttribute('data-testid') || '');
  });

  const isStopButton = el => {
    if (!visible(el)) return false;
    const attrs = [
      el.getAttribute?.('aria-label'), el.getAttribute?.('title'),
      el.getAttribute?.('data-test-id'), el.getAttribute?.('data-testid')
    ].map(clean).filter(Boolean);
    const text = clean(el.textContent);
    const exactStop = /^(?:stop|stop\s+(?:generating|responding|response|answer)|停止|停止生成|停止回答|停止响应|停止回复)$/i;
    const containsStop = /stop\s*(?:generating|responding|response|answer)|停止(?:生成|回答|响应|回复)/i;
    if (attrs.some(value => exactStop.test(value) || containsStop.test(value))) return true;
    if (exactStop.test(text) || containsStop.test(text)) return true;
    const cls = String(el.className || '');
    if (/\bstop\b/i.test(cls) && /(?:send|submit|stop-button|stop-icon)/i.test(cls)) return true;
    if (el.querySelector?.('.stop-icon, mat-icon[fonticon="stop"], mat-icon[data-mat-icon-name="stop"]')) return true;
    return false;
  };

  const hasActiveProgressIndicator = () => {
    const responses = [...document.querySelectorAll('model-response')];
    const last = responses.at(-1);
    if (!last) return false;
    const spinner = last.querySelector?.('[role="progressbar"], mat-progress-spinner, .thinking-indicator');
    return Boolean(spinner && visible(spinner));
  };

  const generating = () =>
    [...document.querySelectorAll('button,[role="button"]')].some(isStopButton) ||
    hasActiveProgressIndicator();

  function checkPage() {
    if (location.origin !== 'https://gemini.google.com') throw Error('需要在 Gemini 官方页面登录。');
    const alerts = [...document.querySelectorAll('[role="alert"]')].filter(visible).map(readText).join(' ');
    if (/sign in|登录|无法加载|could not load/i.test(alerts)) throw Error(`Gemini 页面提示：${alerts.slice(0, 200)}`);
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

  function submittedText(id) {
    return [...document.querySelectorAll('user-query .query-text, user-query .query-text-line')]
      .some(el => clean(el.textContent).includes(id));
  }

  function submittedScreenshot(id) {
    return [...document.querySelectorAll('user-query')].some(query =>
      clean(query.querySelector('.query-text')?.textContent).includes(id) &&
      Boolean(query.querySelector('.file-preview-container img, .file-preview-container [role="img"], [data-test-id="uploaded-file"]'))
    );
  }

  const progress = (job, status) => chrome.runtime.sendMessage({ type: 'progress', id: job.id, status });
  const report = (job, patch) => chrome.runtime.sendMessage({ type: 'jobResult', id: job.id, ...patch }).catch(() => {});

  const controlLabel = el => clean([
    el?.getAttribute?.('aria-label'), el?.getAttribute?.('title'),
    el?.getAttribute?.('data-test-id'), el?.getAttribute?.('data-testid'),
    el?.getAttribute?.('data-value'), el?.textContent
  ].filter(Boolean).join(' '));

  const isGeminiAutoLabel = value => {
    const text = clean(value);
    return (/(?:^|\b)auto(?:\b|$)|(?:^|\s)自动(?:\s|$)|当前模式为[“"']?(?:自动|auto)[”"']?|自动\s*根据需求/i.test(text)) &&
      !/(?:\bthinking\b|\bpro\b|\bdeep\s*research\b|hydrogen|neon|carbon|思考|深度思考|深度研究)/i.test(text);
  };

  const isGeminiFastLabel = value => {
    const text = clean(value);
    if (isGeminiAutoLabel(text)) return true;
    return /(?:\bfast\b|\bflash\b|\binstant\b|快速|极速|即时)/i.test(text) &&
      !/(?:\bthinking\b|\bpro\b|\bdeep\s*research\b|hydrogen|neon|carbon|思考|深度思考|深度研究)/i.test(text);
  };

  function geminiModeControl() {
    const dedicated = [
      ...document.querySelectorAll(
        '[data-test-id*="bard-mode"] button, [data-test-id*="model-picker"] button, bard-mode-switcher button, button[data-test-id*="mode"], button[data-testid*="mode"]'
      )
    ].filter(visible);
    if (dedicated.length) return dedicated[0];

    const candidates = [...document.querySelectorAll('button,[role="button"]')].filter(visible);
    return candidates.find(el => {
      if (el.closest?.('nav,aside,[role="menu"],[role="listbox"]')) return false;
      const meta = clean([
        el.getAttribute?.('aria-label'), el.getAttribute?.('title'),
        el.getAttribute?.('data-test-id'), el.getAttribute?.('data-testid')
      ].filter(Boolean).join(' '));
      const label = controlLabel(el);
      const isModeControl = Boolean(el.getAttribute?.('aria-haspopup')) ||
        /(?:mode|model|switcher|模型|模式)/i.test(meta);
      const mentionsModel = /(?:\bauto\b|\bfast\b|\bflash\b|\bthinking\b|\bpro\b|\binstant\b|hydrogen|neon|carbon|自动|快速|极速|思考|深度思考|即时)/i.test(label);
      return isModeControl && mentionsModel;
    }) || null;
  }

  function geminiFastOption() {
    const items = [
      ...document.querySelectorAll(
        '[role="menuitemradio"],[role="option"],[role="menuitem"],[role="radio"],.mat-mdc-menu-item,[data-test-id*="mode-option"],button'
      )
    ].filter(visible);
    const trigger = geminiModeControl();
    // Prefer Gemini's Auto ("自动") mode first; fall back to Fast/Flash on legacy Gemini UI.
    return items.find(el => el !== trigger && isGeminiAutoLabel(controlLabel(el))) ||
      items.find(el => el !== trigger && isGeminiFastLabel(controlLabel(el))) ||
      null;
  }

  function closeGeminiModeMenu(trigger) {
    const open = trigger?.getAttribute?.('aria-expanded') === 'true' ||
      [...document.querySelectorAll('[role="menu"],[role="listbox"],.mat-mdc-menu-panel')].some(visible);
    if (trigger && open) {
      try { trigger.click(); } catch {}
    }
  }

  function dismissActiveSpecialTools() {
    // If Gemini composer currently has an active Deep Research / Canvas tool chip
    // with a close/deselect button, turn it off so quick capture asks normally.
    const buttons = [...document.querySelectorAll('button,[role="button"]')].filter(visible);
    for (const button of buttons) {
      const label = clean([button.getAttribute?.('aria-label'), button.getAttribute?.('title')].filter(Boolean).join(' '));
      if (/(?:deselect|remove|close|cancel|取消|移除|关闭).*(?:deep\s*research|canvas|深度研究)/i.test(label)) {
        try { button.click(); } catch {}
      }
    }
  }

  async function ensureFastMode() {
    dismissActiveSpecialTools();
    const trigger = geminiModeControl();
    if (!trigger) return false;
    if (isGeminiFastLabel(controlLabel(trigger))) return true;
    try { trigger.click(); } catch { return false; }
    let option;
    try { option = await waitFor(geminiFastOption, 2500, ''); } catch { closeGeminiModeMenu(trigger); return false; }
    try { option.click(); } catch { closeGeminiModeMenu(trigger); return false; }
    try {
      await waitFor(() => {
        const current = geminiModeControl();
        return current && isGeminiFastLabel(controlLabel(current));
      }, 2500, '');
      return true;
    } catch {
      closeGeminiModeMenu(trigger);
      return false;
    }
  }

  async function prepareComposer(job) {
    await waitFor(composer, 30000, '找不到 Gemini 输入框，请检查是否登录或页面是否加载完成。');
    if (job.targetUrl) {
      if (canonicalLocation() !== job.targetUrl) throw Error('当前页面不是保存的 Gemini 对话，已停止。');
    } else if (isConversationPage() && document.body?.innerText?.trim()) {
      // A daily job without a saved URL must start from Gemini's new-chat page.
      throw Error('当前不是空白 Gemini 对话，已停止，避免发错对话。');
    }
    await waitFor(() => !generating(), 150000, '上一条 Gemini 回答尚未结束，任务已暂停。');
    if (job.forceFastMode !== false) await ensureFastMode();
    const input = await waitFor(composer, 10000, '切换后找不到 Gemini 输入框，已停止。');
    if (readText(input)) {
      const normalize = text => String(text || '').replace(/\s+/g, '').trim();
      const ownFailed = !job.targetUrl && (job.failedPrompts || [])
        .some(prompt => normalize(prompt) === normalize(readText(input)));
      if (!ownFailed) throw Error('发现已有草稿，已停止，避免覆盖。');
      const reset = await chrome.runtime.sendMessage({ type: 'resetFailedDraft', id: job.id });
      if (!reset?.ok) throw Error(reset?.error || 'Gemini 旧失败草稿未清空，已停止。');
      await waitFor(() => { const current = composer(); return current && !readText(current); }, 10000,
        'Gemini 网页未清空旧失败草稿，已停止。');
    }
    return input;
  }

  const draftAttachments = () => [...document.querySelectorAll('uploader-file-preview')]
    .filter(el => visible(el) && !el.closest('user-query'));

  async function attachScreenshot(job) {
    if (draftAttachments().length) throw Error('Gemini 输入框已有附件，已停止，避免混入已有草稿。');
    const blob = await (await fetch(job.dataUrl)).blob();
    const file = new File([blob], job.name, { type: blob.type || 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const editor = await waitFor(composer, 10000, '找不到 Gemini 输入框，未粘贴截图。');
    editor.focus();
    editor.dispatchEvent(new ClipboardEvent('paste', {
      bubbles: true, cancelable: true, clipboardData: transfer
    }));
    await waitFor(() => draftAttachments().length > 0, 45000,
      'Gemini 未显示图片附件，已停止，未发送文字。');
  }

  async function send(job) {
    try {
      const result = await performSend(job);
      await report(job, { ok: true, url: result.url });
      return result;
    } catch (error) {
      await report(job, { ok: false, error: error.message, submissionAttempted: error.submissionAttempted === true });
      throw error;
    }
  }

  async function performSend(job) {
    await prepareComposer(job);
    await progress(job, 'uploading');
    await attachScreenshot(job);

    const inserted = await chrome.runtime.sendMessage({ type: 'insertPrompt', id: job.id });
    if (!inserted?.ok) throw Error(inserted?.error || 'Gemini 编辑器没有确认规则文字。');
    const currentInput = composer();
    if (!currentInput || !readText(currentInput).includes(job.id)) throw Error('无法确认规则已写入 Gemini，已停止。');
    let button = await waitFor(() => {
      const candidate = sendButton();
      return candidate && !candidate.disabled && candidate.getAttribute('aria-disabled') !== 'true' ? candidate : null;
    }, 45000, 'Gemini 图片上传未完成或发送按钮不可用，已停止。');
    await progress(job, 'sending');
    button = sendButton();
    const submitInput = composer();
    if (!submitInput || !readText(submitInput).includes(job.id) || !button || button.disabled) {
      throw Error('Gemini 发送内容未就绪，未发送。');
    }
    try {
      button.click();
      await waitFor(() => submittedScreenshot(job.id) && isConversationPage(), 30000,
        '已尝试发送，但无法确认 Gemini 截图和规则已入库。请查看标签页，不要重复发送。');
    } catch (error) { error.submissionAttempted = true; throw error; }
    return { ok: true, url: canonicalLocation() || location.href };
  }

  async function sendText(job) {
    try {
      const result = await performSendText(job);
      await report(job, { ok: true, url: result.url });
      return result;
    } catch (error) {
      await report(job, { ok: false, error: error.message, submissionAttempted: error.submissionAttempted === true });
      throw error;
    }
  }

  async function performSendText(job) {
    await prepareComposer(job);
    await progress(job, 'uploading');
    const inserted = await chrome.runtime.sendMessage({ type: 'insertPrompt', id: job.id });
    if (!inserted?.ok) throw Error(inserted?.error || 'Gemini 编辑器没有确认文字内容。');
    const currentInput = composer();
    if (!currentInput || !readText(currentInput).includes(job.id)) throw Error('无法确认文字已写入 Gemini，已停止。');
    let button = await waitFor(() => {
      const candidate = sendButton();
      return candidate && !candidate.disabled && candidate.getAttribute('aria-disabled') !== 'true' ? candidate : null;
    }, 45000, 'Gemini 文字输入未完成或发送按钮不可用，已停止。');
    await progress(job, 'sending');
    button = sendButton();
    if (!button || button.disabled || !readText(composer()).includes(job.id)) throw Error('Gemini 发送内容未就绪，未发送。');
    try {
      button.click();
      await waitFor(() => submittedText(job.id) && isConversationPage(), 30000,
        '已尝试发送，但无法确认 Gemini 文字和规则已入库。请查看标签页，不要重复发送。');
    } catch (error) { error.submissionAttempted = true; throw error; }
    return { ok: true, url: canonicalLocation() || location.href };
  }

  function strippedPageTitle() {
    return clean(document.title)
      .replace(/^\[Cindy\]\s*/i, '')
      .replace(/^(?:Google\s+)?Gemini\s*[-–—|·:]\s*/i, '')
      .replace(/\s*[-–—|·:]\s*(?:Google\s+)?Gemini\s*$/i, '')
      .trim();
  }

  function isGenericGeminiTitle() {
    const title = strippedPageTitle();
    return !title || /^(?:Google\s+)?Gemini$/i.test(title);
  }

  function alreadyNamed(title) {
    if (strippedPageTitle() === title) return true;
    const currentPath = location.pathname;
    const links = [...document.querySelectorAll('a[href]')].filter(a => {
      try { return visible(a) && new URL(a.href).pathname === currentPath; } catch { return false; }
    });
    if (links.some(a => clean(a.textContent) === title || clean(a.getAttribute('title')) === title)) return true;
    const headers = [
      ...document.querySelectorAll('[data-test-id="conversation-title"], [data-test-id*="title"], [data-testid*="title"], .conversation-title, h1, h2')
    ].filter(visible);
    if (headers.some(el => clean(el.textContent) === title)) return true;
    const activeRows = [
      ...document.querySelectorAll('[data-test-id="conversation"].selected, [data-test-id="conversation"][aria-current="page"], [aria-current="page"]')
    ].filter(visible);
    return activeRows.some(el => clean(el.textContent) === title || clean(el.getAttribute('title')) === title);
  }

  function latestTurnCompleted() {
    if (generating()) return false;
    const queries = [...document.querySelectorAll('user-query')];
    if (!queries.length) return true;
    const responses = [...document.querySelectorAll('model-response')];
    if (responses.length < queries.length) return false;
    const last = responses.at(-1);
    if (!last) return false;
    const actionMarker = last.querySelector?.(
      'message-actions, [data-test-id*="copy"], button[aria-label*="复制"], button[aria-label*="Copy"], button[aria-label*="答得好"], button[aria-label*="Good response"]'
    );
    return Boolean(actionMarker && visible(actionMarker));
  }

  async function waitForGeminiTurnReadyForRename(message = {}) {
    await waitFor(() => !generating(), 150000, 'Gemini 回答尚未结束，暂未改名。');
    const queries = [...document.querySelectorAll('user-query')];
    if (!queries.length) return;
    // On a real Gemini page, wait for the latest model-response to finish mounting
    // its completion actions (message-actions / copy) so we never rename mid-stream.
    const completionDeadline = Date.now() + (Number(message.turnWaitMs) || 90000);
    let idleWithTextSince = 0;
    while (Date.now() < completionDeadline) {
      checkPage();
      if (latestTurnCompleted()) break;
      if (generating()) {
        idleWithTextSince = 0;
      } else {
        const responses = [...document.querySelectorAll('model-response')];
        const last = responses.at(-1);
        const hasText = responses.length >= queries.length && Boolean(clean(last?.textContent));
        if (hasText) {
          if (!idleWithTextSince) idleWithTextSince = Date.now();
          // Fallback if Gemini ever changes the message-actions DOM in the future:
          // allow proceeding once response text has been idle with no stop button for 15s.
          if (Date.now() - idleWithTextSince >= (Number(message.fallbackIdleMs) || 15000)) break;
        } else {
          idleWithTextSince = 0;
        }
      }
      await sleep(250);
    }
    if (generating()) throw Error('Gemini 回答尚未结束，暂未改名。');
    // For the first turn of a brand-new conversation, give Gemini's async auto-title
    // a brief window to arrive before renaming so it does not overwrite the date title.
    if (queries.length === 1 && isGenericGeminiTitle()) {
      const titleDeadline = Date.now() + (Number(message.autoTitleWaitMs) || 4000);
      while (Date.now() < titleDeadline) {
        checkPage();
        if (!isGenericGeminiTitle()) break;
        await sleep(250);
      }
    }
  }

  async function applyRenameOnce(title, confirmTimeoutMs = 12000) {
    const menu = await waitFor(menuButtonForCurrentConversation, 10000, '找不到 Gemini 当前对话的操作菜单。');
    try { menu.click(); } catch {}
    const rename = await waitFor(() => [...document.querySelectorAll('[role="menuitem"], [role="menu"] button,button')]
      .find(el => visible(el) && /^(rename|重命名)$/i.test(clean(el.textContent || el.getAttribute('aria-label')))), 5000,
      '找不到 Gemini 重命名选项。');
    rename.click();
    const input = await waitFor(() => [...document.querySelectorAll('input')]
      .find(el => visible(el) && (/rename|重命名|标题|title/i.test(clean([
        el.getAttribute('aria-label'), el.getAttribute('placeholder')
      ].filter(Boolean).join(' '))) || Boolean(el.closest?.('[role="dialog"]')))), 5000, '找不到 Gemini 标题编辑框。');
    try { input.focus?.(); input.select?.(); } catch {}
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, title);
    const inputEvent = typeof InputEvent === 'function'
      ? new InputEvent('input', { bubbles: true, cancelable: true, data: title, inputType: 'insertText' })
      : new Event('input', { bubbles: true });
    input.dispatchEvent(inputEvent);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const dialog = input.closest('[role="dialog"]');
    const findSave = () => [...(dialog?.querySelectorAll('button') || [])].find(button => visible(button) &&
      !button.disabled && button.getAttribute('aria-disabled') !== 'true' &&
      /^(rename|save|done|重命名|保存|完成|确定)$/i.test(clean(button.textContent || button.getAttribute('aria-label'))));
    const save = await waitFor(findSave, 5000, 'Gemini 标题保存按钮未就绪。');
    save.click();
    // If Angular Material dialog didn't close on the first click, retry Enter / click once.
    await sleep(400);
    if (!alreadyNamed(title) && dialog && dialog.isConnected !== false && visible(dialog)) {
      if (typeof KeyboardEvent === 'function') {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
      }
      const retrySave = findSave();
      if (retrySave) retrySave.click();
    }
    await waitFor(() => alreadyNamed(title), confirmTimeoutMs, 'Gemini 网页未确认日期标题。');
  }

  function menuButtonForCurrentConversation() {
    const current = [...document.querySelectorAll('a[href]')].find(a => {
      try { return visible(a) && new URL(a.href).pathname === location.pathname; } catch { return false; }
    });
    const label = el => clean([el.getAttribute('aria-label'), el.getAttribute('title'), el.textContent].filter(Boolean).join(' '));
    const find = root => [...(root?.querySelectorAll('button,[role="button"]') || [])].find(button =>
      visible(button) && /more|options|menu|更多|选项|菜单/i.test(label(button))
    );
    const header = [...document.querySelectorAll('button,[role="button"]')].find(button =>
      visible(button) && /^(打开对话操作菜单[。.]?|open conversation (?:actions |options )?menu[.]?)$/i.test(
        clean(button.getAttribute('aria-label') || button.getAttribute('title'))
      )
    );
    return find(current?.parentElement) || header;
  }

  async function renameDaily(message) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(message.title) || canonicalLocation() !== message.url) {
      throw Error('日期标题或目标 Gemini 对话不匹配，未改名。');
    }
    if (alreadyNamed(message.title)) return { ok: true, alreadyNamed: true };
    await waitForGeminiTurnReadyForRename(message);
    if (alreadyNamed(message.title)) return { ok: true, alreadyNamed: true };
    const hasConversationTurns = document.querySelectorAll('user-query').length > 0;
    const confirmTimeoutMs = Number(message.confirmTimeoutMs) || 12000;
    let retried = false;
    try {
      await applyRenameOnce(message.title, confirmTimeoutMs);
    } catch (error) {
      if (hasConversationTurns && !alreadyNamed(message.title)) {
        retried = true;
        await sleep(300);
        await applyRenameOnce(message.title, confirmTimeoutMs);
      } else {
        throw error;
      }
    }
    // On a real Gemini conversation page, confirm the title was not overwritten
    // immediately afterward by Gemini's asynchronous auto-title generator.
    const settleMs = Number.isFinite(Number(message.settleMs))
      ? Number(message.settleMs)
      : (hasConversationTurns ? 2000 : 0);
    if (settleMs > 0) {
      await sleep(settleMs);
      if (!alreadyNamed(message.title) && !retried) {
        await applyRenameOnce(message.title, confirmTimeoutMs);
      }
    }
    return { ok: true };
  }

  const listener = (message, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message.type === 'verifyReceipt') {
      reply({ ok: isConversationPage() && submittedScreenshot(message.id), url: canonicalLocation() || location.href });
      return;
    }
    if (message.type === 'verifyTextReceipt') {
      reply({ ok: isConversationPage() && submittedText(message.id), url: canonicalLocation() || location.href });
      return;
    }
    if (message.type === 'renameDaily') {
      renameDaily(message).then(reply, error => reply({ ok: false, error: error.message }));
      return true;
    }
    if (message.type === 'verifyTitle') {
      reply({ ok: canonicalLocation() === message.url && alreadyNamed(message.title), url: location.href });
      return;
    }
    if (message.type !== 'sendScreenshot' && message.type !== 'sendText') return;
    const sendJob = message.type === 'sendText' ? sendText : send;
    sendJob(message.job).then(reply, error => reply({ ok: false, error: error.message, submissionAttempted: error.submissionAttempted === true }));
    return true;
  };

  globalThis.shotThinkGeminiSenderListener = listener;
  chrome.runtime.onMessage.addListener(listener);
})();
