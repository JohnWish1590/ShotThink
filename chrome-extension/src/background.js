importScripts('i18n.js', 'rules.js', 'presets.js', 'providers.js', 'daily.js', 'gemini.js', 'capture.js', 'store.js');

/* ShotThink 2.0 background service worker.
 *
 * Owns capture orchestration, dynamic Chrome MV3 context-menu syncing,
 * quick prompt presets, last-action shortcuts, and the provider-aware queue.
 */

let working = false;
let workRequested = false;
let writes = Promise.resolve();
let namingLogWrites = Promise.resolve();

function recordNamingEvent(event) {
  const next = namingLogWrites.then(async () => {
    const { namingLogs = [] } = await chrome.storage.local.get('namingLogs');
    namingLogs.push({ ...event, time: Date.now() });
    await chrome.storage.local.set({ namingLogs: namingLogs.slice(-200) });
  });
  namingLogWrites = next.catch(() => {});
  return next;
}

const mutate = fn => {
  const next = writes.then(async () => {
    const { jobs = [] } = await chrome.storage.local.get('jobs');
    const result = fn(jobs);
    await chrome.storage.local.set({ jobs });
    return result;
  });
  writes = next.catch(() => {});
  return next;
};

function senderProvider(sender) {
  return providerFromUrl(sender?.url);
}

function jobBelongsToSender(job, sender) {
  const provider = senderProvider(sender);
  return Boolean(job && provider && normalizeProvider(job.provider) === provider);
}

const isManualJob = job => ['failed', 'uncertain'].includes(job?.status);

/* How long the worker is willing to hold a `tabs.sendMessage` open.
   The page keeps working after this; the worker just stops waiting. */
const SEND_REPLY_TIMEOUT_MS = 20_000;

/* A job whose page never reported back is settled as uncertain after this. */
const PENDING_JOB_TTL_MS = 10 * 60_000;
const RECONCILE_ALARM = 'shotthink-reconcile';

function isMissingTabError(error) {
  return /No tab with id/i.test(String(error?.message || ''));
}

function normalizeQueueError(error, provider) {
  if (!isMissingTabError(error)) return error;
  const label = normalizeProvider(provider) === 'gemini' ? 'Gemini' : 'ChatGPT';
  const normalized = Error(`${label} 标签页已关闭，未完成发送。请重新打开 ${label} 页面后重试。`);
  normalized.submissionAttempted = error?.submissionAttempted === true;
  normalized.systemFailure = false;
  return normalized;
}

/* Images live in IndexedDB, not in chrome.storage.local. See src/store.js for
   the measurements behind that decision. The queue keeps only metadata. */
const IMAGE_QUEUE_LIMIT = 30;
const IMAGE_BYTES_LIMIT = 400 * 1024 * 1024;

async function setQueuePaused(error) {
  await chrome.storage.local.set({
    queuePaused: true,
    queuePauseReason: error?.message || '队列已暂停，请检查。'
  });
}
async function clearQueuePaused() {
  await chrome.storage.local.set({ queuePaused: false, queuePauseReason: '' });
}
async function queueIsPaused() {
  const { queuePaused = false } = await chrome.storage.local.get('queuePaused');
  return queuePaused;
}

/* ---------------------------------------------------------- presets & state */

async function loadPromptPresets(language = shotThinkLang) {
  const { promptPresets } = await chrome.storage.local.get('promptPresets');
  if (typeof shotThinkNormalizePresets === 'function') {
    return shotThinkNormalizePresets(promptPresets, language);
  }
  return Array.isArray(promptPresets) ? promptPresets : [];
}

async function saveLastAction(action) {
  if (!action || typeof action !== 'object') return;
  const provider = normalizeProvider(action.provider);
  const targetKind = action.targetKind === 'conversation' && action.targetUrl ? 'conversation' : 'daily';
  const targetUrl = targetKind === 'conversation' ? normalizeTarget(action.targetUrl, provider) : '';
  const record = {
    provider,
    targetKind: targetUrl ? 'conversation' : 'daily',
    targetUrl,
    targetTitle: String(action.targetTitle || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    presetId: String(action.presetId || '').trim().slice(0, 48),
    presetName: String(action.presetName || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    updatedAt: Date.now()
  };
  await chrome.storage.local.set({
    lastAction: record,
    lastTarget: {
      provider: record.provider,
      kind: record.targetKind,
      url: record.targetUrl,
      title: record.targetTitle
    }
  });
}

async function readSelectedTextFromTab(tabId) {
  if (!chrome.scripting?.executeScript) return '';
  try {
    const frames = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => {
        const active = document.activeElement;
        if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
          const start = active.selectionStart ?? 0;
          const end = active.selectionEnd ?? 0;
          if (end > start) return String(active.value || '').slice(start, end).trim();
        }
        const selection = window.getSelection?.();
        return selection ? String(selection.toString() || '').trim() : '';
      }
    });
    const hit = (frames || []).find(frame => typeof frame?.result === 'string' && frame.result.trim());
    return hit ? hit.result.trim() : '';
  } catch {
    return '';
  }
}

/* ---------------------------------------------------------------- capture */

const CAPTURE_MESSAGE = 'shotthink:capture';

/*
 * Pages where no content script can ever run. Detected up front so the user
 * gets a specific message instead of a silent no-op.
 */
function isRestrictedUrl(url = '') {
  return /^(chrome|edge|about|devtools|view-source|chrome-extension|chrome-untrusted|chrome-search):/i.test(url) ||
    /^https:\/\/chromewebstore\.google\.com\//i.test(url) ||
    /^https:\/\/chrome\.google\.com\/webstore\//i.test(url);
}

async function handleQuickTextCommand(command, tab) {
  let current = tab;
  if (!current?.id) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    current = tabs[0];
  }
  if (!current?.id || !/^https?:\/\//i.test(current.url || '')) return;
  const text = await readSelectedTextFromTab(current.id);
  if (!text) {
    await reportCaptureFailure(current.id, shotThinkText('请先在网页中选中要发送的文字。'));
    return;
  }

  const { defaultProvider = 'chatgpt', lastAction = null } = await chrome.storage.local.get(['defaultProvider', 'lastAction']);

  if (command === 'repeat_last_action' && lastAction) {
    const target = {
      provider: normalizeProvider(lastAction.provider),
      kind: lastAction.targetKind === 'conversation' && lastAction.targetUrl ? 'conversation' : 'daily',
      url: lastAction.targetUrl || '',
      title: lastAction.targetTitle || '',
      presetId: lastAction.presetId || ''
    };
    await enqueueSelectedText({ selectionText: text }, current, target);
    return;
  }

  const openTargets = await listOpenChatTargets();
  const activeAi = openTargets[0];
  const target = activeAi
    ? { provider: activeAi.provider, kind: 'conversation', url: activeAi.url, title: activeAi.title }
    : { provider: normalizeProvider(defaultProvider), kind: 'daily', url: '', title: '' };
  await enqueueSelectedText({ selectionText: text }, current, target);
}

if (chrome.commands?.onCommand) {
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'capture') {
      if (tab?.id) { void startCapture(tab.id, tab.url); return; }
      // Some Chrome versions omit the tab argument for commands.
      void chrome.tabs.query({ active: true, currentWindow: true }).then(tabs => {
        const current = tabs[0];
        if (current?.id) void startCapture(current.id, current.url);
      });
      return;
    }
    if (command === 'send_to_last_target' || command === 'repeat_last_action') {
      void handleQuickTextCommand(command, tab).catch(error => notifyTextSendError(tab, error));
    }
  });
}

/**
 * Show a message the user can actually see.
 *
 * The previous version fell back to `alert()` injected into the page, which
 * needs the very permission that just failed, so a failure produced nothing at
 * all on screen. The badge and the stored status do not need page access.
 */
async function reportCaptureFailure(tabId, message) {
  try {
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#D98585' });
    await chrome.action.setTitle({ tabId, title: `ShotThink: ${message}` });
  } catch {
    // setBadgeText also fails on restricted tabs; the status below still lands.
  }
  await chrome.storage.local.set({ lastCaptureError: { message, at: Date.now() } });

  // Best-effort in-page notice; harmless if the page cannot be scripted.
  await chrome.scripting
    .executeScript({
      target: { tabId },
      func: text => {
        const box = document.createElement('div');
        box.textContent = text;
        box.setAttribute('style', [
          'position:fixed', 'top:24px', 'left:50%', 'transform:translateX(-50%)',
          'z-index:2147483647', 'padding:12px 20px', 'border-radius:10px',
          'background:rgba(24,24,27,0.97)', 'color:#E5E5EA',
          'font:600 14px/1.5 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif',
          'border:1px solid rgba(255,255,255,0.16)', 'box-shadow:0 10px 30px rgba(0,0,0,.45)'
        ].join(';'));
        document.documentElement.append(box);
        setTimeout(() => box.remove(), 4000);
      },
      args: [message]
    })
    .catch(() => {});
}

async function clearCaptureFailure(tabId) {
  try {
    await chrome.action.setBadgeText({ tabId, text: '' });
    await chrome.action.setTitle({ tabId, title: 'ShotThink — capture' });
  } catch {}
}

async function startCapture(tabId, tabUrl) {
  let url = tabUrl;
  if (!url) {
    try {
      url = (await chrome.tabs.get(tabId))?.url;
    } catch {}
  }

  // The extension's own pages can never be scripted. Check this before the
  // generic restricted-URL branch, which also matches chrome-extension:, so the
  // user gets the specific reason instead of "this page cannot be captured".
  if (/^chrome-extension:\/\//i.test(url || '')) {
    await reportCaptureFailure(tabId, shotThinkText('扩展自身的页面无法截图。请切换到普通网页后再试。'));
    return;
  }

  if (isRestrictedUrl(url)) {
    await reportCaptureFailure(tabId, shotThinkText('此页面无法截图。'));
    return;
  }

  try {
    // i18n.js must land before overlay.js: the overlay calls shotThinkText()
    // while building its toolbar, and would otherwise throw on first paint.
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['src/i18n.js', 'src/overlay.js']
    });
    const tab = await chrome.tabs.get(tabId);
    const reply = await chrome.tabs.sendMessage(tabId, {
      type: CAPTURE_MESSAGE,
      windowId: tab.windowId
    });
    if (reply?.ok) {
      await clearCaptureFailure(tabId);
    } else {
      await reportCaptureFailure(tabId, reply?.error || shotThinkText('截图失败，请刷新页面后重试。'));
    }
  } catch (error) {
    const raw = error?.message || '';
    // Distinguish the two very different causes. "Cannot access contents" on a
    // normal http(s) page almost always means the activeTab grant was not
    // applied — the user clicked before the page finished loading, the tab was
    // opened before the extension was installed, or the command fired without
    // a tab argument. Telling them "this page cannot be captured" would be
    // wrong and unhelpful.
    const message = /Cannot access contents|must request permission/i.test(raw)
      ? shotThinkText('还没有权限访问这个标签页。请刷新页面，或先点一下页面再按快捷键。')
      : /permission/i.test(raw)
        ? shotThinkText('此页面无法截图。')
        : `${shotThinkText('截图失败，请刷新页面后重试。')} ${raw}`;
    console.error('ShotThink capture could not start', error);
    await reportCaptureFailure(tabId, message);
  }
}

/* ------------------------------------------------------- selected text menu */

const AI_SELECTION_MENU_ID = 'shotthink-ai-selection';
const AI_TEXT_TARGET_PREFIX = 'shotthink-text-target:';
const AI_TEXT_PRESET_PREFIX = 'shotthink-text-preset:';
const AI_TEXT_PRESET_GROUP_PREFIX = 'shotthink-text-preset-group:';
const AI_TEXT_ACTIVE_ID = 'shotthink-text-active';
const AI_TEXT_REPEAT_ID = 'shotthink-text-repeat';
const AI_CAPTURE_MENU_ID = 'shotthink-ai-capture';
const AI_MENU_ID = 'shotthink-ai';
const LEGACY_TEXT_MENU_ID = 'shotthink-send-selected-text';
const LEGACY_CAPTURE_MENU_ID = 'shotthink-capture-page';
const CAPTURE_SHORTCUT = 'Alt+Shift+S';
const CAPTURE_MENU_MARK = '◈';
let menuBuildWrites = Promise.resolve();
let menuRebuildTimer = null;

function captureMenuTitle(language = shotThinkLang) {
  const label = shotThinkTextFor('截图给 AI', language);
  return language === 'zh'
    ? `${CAPTURE_MENU_MARK} ${label}（${CAPTURE_SHORTCUT}）`
    : `${CAPTURE_MENU_MARK} ${label} (${CAPTURE_SHORTCUT})`;
}

function normalizeUiLanguage(value) {
  return value === 'en' || value === 'zh' ? value : shotThinkLang;
}

async function resolveUiLanguage() {
  const { uiLanguage = '' } = await chrome.storage.local.get('uiLanguage');
  return normalizeUiLanguage(uiLanguage);
}

const defaultTextRules = (language = shotThinkLang) =>
  language === 'zh'
    ? '请分析选中的文字：先给出简短结论，区分事实、推断和待核实信息；检查数字和逻辑；看不清或缺少上下文时明确说明，不要编造。'
    : 'Analyze the selected text: start with a brief conclusion, distinguish facts, inferences, and items to verify; check numbers and logic; state clearly when context is missing; do not invent details.';

function safeMenuTitle(text, max = 72) {
  return String(text || '').replace(/\s+/g, ' ').trim().replace(/%/g, '%%').slice(0, max);
}

function installTextContextMenu(explicitTargets = null) {
  const next = menuBuildWrites.then(() => rebuildContextMenus(explicitTargets));
  menuBuildWrites = next.catch(() => {});
  return next;
}

function scheduleContextMenuRebuild() {
  if (!chrome.contextMenus?.create) return;
  if (menuRebuildTimer) clearTimeout(menuRebuildTimer);
  menuRebuildTimer = setTimeout(() => {
    menuRebuildTimer = null;
    void installTextContextMenu();
  }, 150);
}

async function clearExistingContextMenus() {
  if (typeof chrome.contextMenus?.removeAll === 'function') {
    await new Promise(resolve => {
      try {
        const ret = chrome.contextMenus.removeAll(() => resolve());
        if (ret && typeof ret.then === 'function') ret.then(resolve, resolve);
      } catch {
        resolve();
      }
    });
    return;
  }
  for (const id of [AI_SELECTION_MENU_ID, AI_CAPTURE_MENU_ID, AI_MENU_ID, LEGACY_TEXT_MENU_ID, LEGACY_CAPTURE_MENU_ID]) {
    try { await chrome.contextMenus.remove(id); } catch {}
  }
}

async function createMenuItem(props) {
  await new Promise((resolve, reject) => {
    try {
      const ret = chrome.contextMenus.create(props, () => {
        if (chrome.runtime?.lastError) reject(Error(chrome.runtime.lastError.message));
        else resolve();
      });
      if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
    } catch (error) {
      reject(error);
    }
  });
}

async function rebuildContextMenus(explicitTargets = null) {
  if (!chrome.contextMenus?.create) return;
  const { uiLanguage = '' } = await chrome.storage.local.get('uiLanguage');
  const language = normalizeUiLanguage(uiLanguage);
  const targets = Array.isArray(explicitTargets) ? explicitTargets : await listOpenChatTargets();
  await clearExistingContextMenus();
  try {
    await createMenuItem({
      id: AI_SELECTION_MENU_ID,
      title: shotThinkTextFor('发送给AI', language),
      contexts: ['selection'],
      documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
    await createTextTargetItems(language, targets);
    await createMenuItem({
      id: AI_CAPTURE_MENU_ID,
      title: captureMenuTitle(language),
      contexts: ['page', 'link', 'image', 'editable'],
      documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
  } catch (error) {
    console.error('ShotThink AI context menu setup failed', error);
  }
}

async function getTodayDailyTargetSet() {
  const today = typeof localDate === 'function'
    ? localDate(Date.now())
    : (() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      })();
  const urls = new Set();
  if (chrome.storage?.local?.get) {
    try {
      const { days = {} } = await chrome.storage.local.get('days');
      const gptUrl = days?.[today]?.url ? normalizeTarget(days[today].url, 'chatgpt') : '';
      if (gptUrl) urls.add(gptUrl);
    } catch {}
    try {
      const { geminiDays = {} } = await chrome.storage.local.get('geminiDays');
      const gemUrl = geminiDays?.[today]?.url ? normalizeTarget(geminiDays[today].url, 'gemini') : '';
      if (gemUrl) urls.add(gemUrl);
    } catch {}
  }
  return { today, urls };
}

function isTodayDailyItem(item, todayDaily) {
  if (!item || !todayDaily) return false;
  const provider = normalizeProvider(item.provider);
  const url = normalizeTarget(item.url, provider);
  if (url && todayDaily.urls.has(url)) return true;
  const title = String(item.title || '').replace(/\s+/g, ' ').trim();
  return Boolean(title && title === todayDaily.today);
}

async function createTextTargetItems(language, targets = []) {
  const { defaultProvider = 'chatgpt' } = await chrome.storage.local.get('defaultProvider');
  const { lastAction = null } = await chrome.storage.local.get('lastAction');
  const { promptPresets } = await chrome.storage.local.get('promptPresets');
  const todayDaily = await getTodayDailyTargetSet();
  const providers = [['chatgpt', 'GPT'], ['gemini', 'Gemini']];
  if (defaultProvider === 'gemini') providers.reverse();

  // 1. Daily conversations first (ShotThink signature workflow).
  for (const [provider, label] of providers) {
    await createMenuItem({
      id: `${AI_TEXT_TARGET_PREFIX}${provider}:daily`,
      parentId: AI_SELECTION_MENU_ID,
      title: `${label}：${shotThinkTextFor('当日对话', language)}`,
      contexts: ['selection']
    });
  }

  // 2. Open/known non-daily conversations (deduplicate today's daily chats so they never repeat).
  const dedupTargets = [];
  const seenUrls = new Set();
  for (const item of targets || []) {
    const provider = normalizeProvider(item.provider);
    const url = normalizeTarget(item.url, provider);
    if (!url || !item.title || seenUrls.has(url)) continue;
    if (isTodayDailyItem({ provider, url, title: item.title }, todayDaily)) continue;
    seenUrls.add(url);
    dedupTargets.push({ provider, url, title: item.title, isOpen: item.isOpen !== false });
    if (dedupTargets.length >= 12) break;
  }

  for (const item of dedupTargets) {
    const label = item.provider === 'gemini' ? 'Gemini' : 'GPT';
    await createMenuItem({
      id: `${AI_TEXT_TARGET_PREFIX}${item.provider}:${encodeURIComponent(item.url)}`,
      parentId: AI_SELECTION_MENU_ID,
      title: `${label}：${safeMenuTitle(item.title, 64)}`,
      contexts: ['selection']
    });
  }

  // 3. Quick-repeat & most recently active open AI tab (inspired by Allow Copy+).
  const activeOpen = dedupTargets.find(item => item.isOpen);
  if (activeOpen || lastAction?.provider) {
    await createMenuItem({
      id: 'shotthink-text-sep-quick',
      parentId: AI_SELECTION_MENU_ID,
      type: 'separator',
      contexts: ['selection']
    });
  }
  if (activeOpen) {
    const label = activeOpen.provider === 'gemini' ? 'Gemini' : 'GPT';
    await createMenuItem({
      id: AI_TEXT_ACTIVE_ID,
      parentId: AI_SELECTION_MENU_ID,
      title: `🎯 ${shotThinkTextFor('最近活跃', language)}：${label} · ${safeMenuTitle(activeOpen.title, 44)}`,
      contexts: ['selection']
    });
  }
  if (lastAction?.provider) {
    const pLabel = normalizeProvider(lastAction.provider) === 'gemini' ? 'Gemini' : 'GPT';
    const dest = lastAction.targetKind === 'conversation' && lastAction.targetTitle
      ? safeMenuTitle(lastAction.targetTitle, 32)
      : shotThinkTextFor('当日对话', language);
    const presetTag = lastAction.presetName ? `${safeMenuTitle(lastAction.presetName, 20)} → ` : '';
    await createMenuItem({
      id: AI_TEXT_REPEAT_ID,
      parentId: AI_SELECTION_MENU_ID,
      title: `⚡ ${shotThinkTextFor('重复上次', language)}：${presetTag}${pLabel} · ${dest}`,
      contexts: ['selection']
    });
  }

  // 4. Quick prompt presets submenu (core feature: one-click preset + target).
  const activePresets = Array.isArray(promptPresets)
    ? (typeof shotThinkNormalizePresets === 'function'
        ? shotThinkNormalizePresets(promptPresets, language)
        : promptPresets
      ).filter(item => item.enabled !== false)
    : (typeof shotThinkDefaultPresetsFor === 'function' && typeof chrome.tabs?.query === 'function'
        ? shotThinkDefaultPresetsFor(language).filter(item => item.enabled !== false)
        : []);

  if (activePresets.length > 0) {
    await createMenuItem({
      id: 'shotthink-text-sep-presets',
      parentId: AI_SELECTION_MENU_ID,
      type: 'separator',
      contexts: ['selection']
    });
    for (const preset of activePresets.slice(0, 8)) {
      const groupId = `${AI_TEXT_PRESET_GROUP_PREFIX}${preset.id}`;
      const presetTitle = safeMenuTitle(
        typeof shotThinkPresetLabel === 'function' ? shotThinkPresetLabel(preset) : preset.name,
        48
      );
      await createMenuItem({
        id: groupId,
        parentId: AI_SELECTION_MENU_ID,
        title: presetTitle,
        contexts: ['selection']
      });
      for (const [provider, label] of providers) {
        await createMenuItem({
          id: `${AI_TEXT_PRESET_PREFIX}${preset.id}:${provider}:daily`,
          parentId: groupId,
          title: `${label}：${shotThinkTextFor('当日对话', language)}`,
          contexts: ['selection']
        });
      }
      for (const item of dedupTargets.slice(0, 6)) {
        const label = item.provider === 'gemini' ? 'Gemini' : 'GPT';
        await createMenuItem({
          id: `${AI_TEXT_PRESET_PREFIX}${preset.id}:${item.provider}:${encodeURIComponent(item.url)}`,
          parentId: groupId,
          title: `${label}：${safeMenuTitle(item.title, 52)}`,
          contexts: ['selection']
        });
      }
    }
  }
}

async function updateContextMenu(info = {}) {
  if (!chrome.contextMenus?.update) return;
  const language = await resolveUiLanguage();
  const hasSelection = Boolean(String(info.selectionText || '').trim());
  if (hasSelection) {
    const targets = await listAllChatTargets();
    await chrome.contextMenus.remove(AI_SELECTION_MENU_ID);
    await chrome.contextMenus.create({
      id: AI_SELECTION_MENU_ID, title: shotThinkTextFor('发送给AI', language),
      contexts: ['selection'], documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
    await createTextTargetItems(language, targets);
  }
  await Promise.all([
    chrome.contextMenus.update(AI_SELECTION_MENU_ID, {
      title: shotThinkTextFor('发送给AI', language),
      visible: hasSelection
    }),
    chrome.contextMenus.update(AI_CAPTURE_MENU_ID, {
      title: captureMenuTitle(language),
      visible: !hasSelection
    })
  ]);
  await chrome.contextMenus.refresh?.();
}

if (chrome.contextMenus?.onShown?.addListener) {
  chrome.contextMenus.onShown.addListener((info, tab) => {
    if (tab?.id) void updateContextMenu(info).catch(error =>
      console.debug('ShotThink could not update context-menu language', error)
    );
  });
}

/* Chrome MV3 does not support contextMenus.onShown: keep the menu synchronized
 * reactively whenever AI tabs or relevant user settings change. */
if (chrome.tabs?.onActivated?.addListener) {
  chrome.tabs.onActivated.addListener(() => scheduleContextMenuRebuild());
}
if (chrome.tabs?.onUpdated?.addListener) {
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
    const url = changeInfo.url || tab?.url || '';
    const supported = typeof isSupportedProviderOrigin === 'function'
      ? isSupportedProviderOrigin(url)
      : /^https:\/\/(?:chatgpt\.com|gemini\.google\.com)\//i.test(url);
    if ((changeInfo.status === 'complete' || changeInfo.title || changeInfo.url) && supported) {
      scheduleContextMenuRebuild();
    }
  });
}
if (chrome.tabs?.onRemoved?.addListener) {
  chrome.tabs.onRemoved.addListener(() => scheduleContextMenuRebuild());
}
if (chrome.storage?.onChanged?.addListener) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.uiLanguage || changes.defaultProvider || changes.promptPresets || changes.lastAction) {
      scheduleContextMenuRebuild();
    }
  });
}

function normalizeChatTarget(value) {
  return canonicalProviderTarget(value, 'chatgpt');
}

function normalizeTarget(value, provider) {
  return canonicalProviderTarget(value, normalizeProvider(provider));
}

async function listOpenChatTargets(provider = '') {
  if (!chrome.tabs?.query) return [];
  const selected = provider === 'gemini' ? 'gemini' : provider === 'chatgpt' ? 'chatgpt' : '';
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch {
    return [];
  }
  const seen = new Set();
  const open = [];
  const sorted = [...tabs]
    .filter(tab => tab?.id && isSupportedProviderOrigin(tab.url || '') && (!selected || isProviderOrigin(tab.url, selected)))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  for (const tab of sorted) {
    const prov = isProviderOrigin(tab.url, 'gemini') ? 'gemini' : 'chatgpt';
    const url = normalizeTarget(tab.url, prov);
    const title = typeof stripProviderTitleSuffix === 'function'
      ? stripProviderTitleSuffix(tab.title)
      : String(tab.title || '').replace(/\s*[|·—-]\s*(?:Google Gemini|ChatGPT)\s*$/i, '').trim();
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    open.push({ provider: prov, url, title, isOpen: true, tabId: tab.id, lastAccessed: tab.lastAccessed || 0 });
  }
  return open;
}

async function listChatTargets() {
  const tabs = await chrome.tabs.query({});
  const candidates = tabs
    .filter(tab => /^https:\/\/chatgpt\.com\//i.test(tab.url || ''))
    .sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)));
  const items = [];
  const seen = new Set();
  for (const tab of candidates) {
    if (!tab.id) continue;
    try {
      const [{ result = [] } = {}] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const visible = element => element.getClientRects().length > 0;
          const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
          const links = [...document.querySelectorAll('a[href]')]
            .filter(link => visible(link))
            .map(link => {
              let url;
              try { url = new URL(link.href, location.href); } catch { return null; }
              if (url.origin !== 'https://chatgpt.com' || !/^\/c\/[^/]+$/.test(url.pathname)) return null;
              const title = clean(link.getAttribute('title') || link.textContent);
              return title ? { url: `${url.origin}${url.pathname}`, title } : null;
            })
            .filter(Boolean);
          const current = /^\/c\/[^/]+$/.test(location.pathname)
            ? { url: `${location.origin}${location.pathname}`, title: clean(document.title.replace(/\s*[|—-].*$/, '')) }
            : null;
          return current ? [current, ...links] : links;
        }
      });
      for (const item of result) {
        const url = normalizeChatTarget(item?.url);
        const title = String(item?.title || '').replace(/\s+/g, ' ').trim();
        if (!url || !title || seen.has(url)) continue;
        seen.add(url);
        items.push({ provider: 'chatgpt', url, title });
        if (items.length >= 30) return items;
      }
    } catch {
      // A tab may navigate or be restricted between query and injection.
    }
  }
  return items;
}

async function listAllChatTargets(provider = '') {
  const selected = provider === 'gemini' ? 'gemini' : provider === 'chatgpt' ? 'chatgpt' : '';
  const lists = selected === 'gemini'
    ? [await listGeminiTargets()]
    : selected === 'chatgpt'
      ? [await listChatTargets()]
      : await Promise.all([listChatTargets(), listGeminiTargets()]);
  const tabs = await chrome.tabs.query({});
  const open = tabs
    .filter(tab => tab.id && (!selected || isProviderOrigin(tab.url, selected)))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))
    .map(tab => {
      const provider = isProviderOrigin(tab.url, 'gemini') ? 'gemini' : 'chatgpt';
      const url = normalizeTarget(tab.url, provider);
      const title = String(tab.title || '').replace(/\s*[|·—-]\s*(?:Google Gemini|ChatGPT)\s*$/i, '').trim();
      return url && title ? { provider, url, title, isOpen: true } : null;
    }).filter(Boolean);
  const seen = new Set();
  return [...open, ...lists.flat()].map(item => ({ ...item, provider: normalizeProvider(item.provider) }))
    .filter(item => { if (seen.has(item.url)) return false; seen.add(item.url); return true; });
}

async function textRules(language = shotThinkLang) {
  const { rules = '', jobs = [] } = await chrome.storage.local.get(['rules', 'jobs']);
  if (typeof rules === 'string' && rules.trim()) return rules.trim();
  const previous = [...jobs].reverse().find(job => typeof job.rules === 'string' && job.rules.trim());
  return previous?.rules?.trim() || defaultTextRules(language);
}

/**
 * The rule text to attach to a capture.
 *
 * Stored setting wins. Otherwise the built-in default is used in the current
 * interface language, so an English interface does not send Chinese
 * instructions to ChatGPT.
 */
async function captureRules(override, language = shotThinkLang) {
  if (typeof override === 'string' && override.trim()) return override.trim();
  const { rules = '' } = await chrome.storage.local.get('rules');
  if (typeof rules === 'string' && rules.trim()) return rules.trim();
  return shotThinkDefaultRulesFor(language);
}

/** The built-in rule text for the current interface language. */
function defaultCaptureRules() {
  return shotThinkDefaultRulesFor(shotThinkLang);
}

async function resolvePresetById(presetId, language = shotThinkLang) {
  const cleanId = String(presetId || '').trim();
  if (!cleanId) return null;
  const presets = await loadPromptPresets(language);
  return presets.find(item => item.id === cleanId) || null;
}

const SENT_HISTORY_LIMIT = 100;

function countPendingQueueJobs(jobs) {
  return jobs.filter(job => !job.archived && job.status !== 'sent').length;
}

function trimOldSentHistory(jobs) {
  const sent = jobs.filter(job => !job.archived && job.status === 'sent');
  if (sent.length <= SENT_HISTORY_LIMIT) return;
  const drop = new Set(sent.slice(0, sent.length - SENT_HISTORY_LIMIT));
  for (let i = jobs.length - 1; i >= 0; i -= 1) {
    if (drop.has(jobs[i])) jobs.splice(i, 1);
  }
}

async function enqueueSelectedText(info, tab, target) {
  const text = String(info.selectionText || '').trim();
  if (!text || !tab?.id || !/^https?:\/\//i.test(tab.url || '')) return;
  if (text.length > 50000) throw Error('选中文字过长，请分段发送。');
  const language = await resolveUiLanguage();
  const preset = target.presetId ? await resolvePresetById(target.presetId, language) : null;
  const rules = preset?.prompt ? preset.prompt : await textRules(language);
  const provider = normalizeProvider(target.provider);
  const targetUrl = target.kind === 'conversation' ? normalizeTarget(target.url, provider) : '';
  if (target.kind === 'conversation' && !targetUrl) throw Error('选中的对话地址无效，未发送。');
  const targetTitle = String(target.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const presetName = preset ? (typeof shotThinkPresetLabel === 'function' ? shotThinkPresetLabel(preset) : preset.name) : '';
  await mutate(jobs => {
    trimOldSentHistory(jobs);
    if (countPendingQueueJobs(jobs) >= 30) throw Error('发送队列已满，请先处理待发送或异常记录。');
    jobs.push({
      id: crypto.randomUUID(),
      provider,
      sourceTabId: tab.id,
      targetKind: targetUrl ? 'conversation' : 'daily',
      ...(targetUrl ? { targetUrl, targetTitle } : {}),
      ...(preset ? { presetId: preset.id, presetName } : {}),
      name: presetName
        ? `${presetName} · ${language === 'zh' ? '选中文字' : 'Selected text'}`
        : (language === 'zh' ? '浏览器选中文字' : 'Selected browser text'),
      inputType: 'text',
      text,
      rules,
      status: 'queued',
      created: Date.now()
    });
  });
  if (typeof saveLastAction === 'function') {
    await saveLastAction({
      provider,
      targetKind: targetUrl ? 'conversation' : 'daily',
      targetUrl,
      targetTitle,
      presetId: preset?.id || '',
      presetName
    }).catch(() => {});
  }
  void processQueue();
}

function parseTextMenuDestination(rest) {
  const separator = rest.indexOf(':');
  if (separator < 0) return null;
  const provider = rest.slice(0, separator);
  const encoded = rest.slice(separator + 1);
  if (!['chatgpt', 'gemini'].includes(provider) || !encoded) return null;
  let url = '';
  try { if (encoded !== 'daily') url = decodeURIComponent(encoded); } catch { return null; }
  return { provider, kind: encoded === 'daily' ? 'daily' : 'conversation', url };
}

function notifyTextSendError(tab, error) {
  console.error('ShotThink selected-text send failed', error);
  if (tab?.id && typeof reportCaptureFailure === 'function') {
    void reportCaptureFailure(tab.id, shotThinkText(error?.message || '发送失败，请到设置页查看记录。'));
  }
}

if (chrome.contextMenus?.onClicked?.addListener) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    const id = String(info.menuItemId || '');
    if (!tab?.id) return;
    if (id.startsWith(AI_TEXT_TARGET_PREFIX)) {
      const target = parseTextMenuDestination(id.slice(AI_TEXT_TARGET_PREFIX.length));
      if (!target) return;
      void enqueueSelectedText(info, tab, target).catch(error => notifyTextSendError(tab, error));
    } else if (id.startsWith(AI_TEXT_PRESET_PREFIX)) {
      const rest = id.slice(AI_TEXT_PRESET_PREFIX.length);
      const firstColon = rest.indexOf(':');
      if (firstColon < 1) return;
      const presetId = rest.slice(0, firstColon);
      const target = parseTextMenuDestination(rest.slice(firstColon + 1));
      if (!target) return;
      void enqueueSelectedText(info, tab, { ...target, presetId }).catch(error => notifyTextSendError(tab, error));
    } else if (id === AI_TEXT_ACTIVE_ID) {
      void (async () => {
        const openTargets = await listOpenChatTargets();
        const active = openTargets[0];
        if (!active) return;
        await enqueueSelectedText(info, tab, {
          provider: active.provider,
          kind: 'conversation',
          url: active.url,
          title: active.title
        });
      })().catch(error => notifyTextSendError(tab, error));
    } else if (id === AI_TEXT_REPEAT_ID) {
      void (async () => {
        const { lastAction = null } = await chrome.storage.local.get('lastAction');
        if (!lastAction?.provider) return;
        await enqueueSelectedText(info, tab, {
          provider: normalizeProvider(lastAction.provider),
          kind: lastAction.targetKind === 'conversation' && lastAction.targetUrl ? 'conversation' : 'daily',
          url: lastAction.targetUrl || '',
          title: lastAction.targetTitle || '',
          presetId: lastAction.presetId || ''
        });
      })().catch(error => notifyTextSendError(tab, error));
    } else if (id === AI_CAPTURE_MENU_ID) {
      void startCapture(tab.id, tab.url);
    }
  });
}

/* Startup work: the menu has to exist, and the image store may need repair. */
function onWorkerStart() {
  void installTextContextMenu();
  void reconcileImageStore();
  void reconcilePendingJobs();
  void clearStaleNamingWarnings();
}

/**
 * Settle jobs that the worker stopped waiting for.
 */
async function reconcilePendingJobs() {
  try {
    const { jobs = [] } = await chrome.storage.local.get('jobs');
    const now = Date.now();
    const stranded = jobs.filter(job =>
      !job.archived &&
      ['preparing', 'uploading', 'sending'].includes(job.status) &&
      now - (job.pendingSince || job.created || now) > PENDING_JOB_TTL_MS
    );
    if (!stranded.length) return 0;

    for (const job of stranded) {
      if (job.status === 'preparing') {
        await mutate(stored => {
          const record = stored.find(j => j.id === job.id);
          if (!record) return;
          record.status = 'failed';
          record.manual = true;
          record.submissionAttempted = false;
          record.pendingSince = 0;
          record.error = '准备日期聊天超时，未上传截图，请重试。';
        });
        continue;
      }
      if (job.tabId) {
        try {
          await chrome.tabs.get(job.tabId);
          continue;
        } catch {
          // Tab is gone, so nothing will ever report for it.
        }
      }
      await mutate(stored => {
        const record = stored.find(j => j.id === job.id);
        if (!record) return;
        record.status = 'uncertain';
        record.manual = true;
        record.submissionAttempted = true;
        record.error = '发送进程中断，请查看对应标签页；不会自动重发。';
      });
      await markDailyUncertainForProvider({ ...job, day: job.day || job.captureDate }).catch(() => {});
    }
    return stranded.length;
  } catch (error) {
    console.error('ShotThink could not reconcile pending jobs', error);
    return 0;
  }
}

if (chrome.alarms?.create) {
  chrome.alarms.create(RECONCILE_ALARM, { periodInMinutes: 1 });
}
if (chrome.alarms?.onAlarm?.addListener) {
  chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name !== RECONCILE_ALARM) return;
    void reconcilePendingJobs();
    void reconcileImageStore();
  });
}

if (chrome.runtime.onInstalled?.addListener) chrome.runtime.onInstalled.addListener(onWorkerStart);
if (chrome.runtime.onStartup?.addListener) chrome.runtime.onStartup.addListener(onWorkerStart);
onWorkerStart();

/* ------------------------------------------------------- message handling */

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const run = async () => {
    if (message.type === 'openOptionsPage' && sender.tab?.id) {
      await chrome.runtime.openOptionsPage?.();
      return { ok: true };
    }
    if (message.type === 'clearNamingLogs' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      const next = namingLogWrites.then(() => chrome.storage.local.set({ namingLogs: [] }));
      namingLogWrites = next.catch(() => {});
      await next;
      return { ok: true };
    }
    if (message.type === 'listQuickTargets' && sender.tab?.id) {
      const language = await resolveUiLanguage();
      const { defaultProvider = 'chatgpt', lastTarget = null, lastAction = null, forceFastMode = true } =
        await chrome.storage.local.get(['defaultProvider', 'lastTarget', 'lastAction', 'forceFastMode']);
      const [rawOpenTargets, presets, todayDaily] = await Promise.all([
        listOpenChatTargets(message.provider || ''),
        loadPromptPresets(language),
        getTodayDailyTargetSet()
      ]);
      const openTargets = rawOpenTargets.filter(item => !isTodayDailyItem(item, todayDaily));
      return {
        ok: true,
        defaultProvider: normalizeProvider(defaultProvider),
        openTargets,
        lastTarget,
        lastAction,
        presets: presets.filter(item => item.enabled !== false),
        forceFastMode: forceFastMode !== false
      };
    }
    if (message.type === 'listChatTargets' && sender.tab?.id) {
      const [items, todayDaily] = await Promise.all([
        listAllChatTargets(message.provider || ''),
        getTodayDailyTargetSet()
      ]);
      return { ok: true, items: items.filter(item => !isTodayDailyItem(item, todayDaily)) };
    }
    // Kept for backwards compatibility with any caller inspecting a source-tab receipt.
    if (['captureStatus', 'openCaptureConversation'].includes(message.type) && sender.tab?.id) {
      const { jobs = [] } = await chrome.storage.local.get('jobs');
      const job = jobs.find(j => j.id === message.id && j.sourceTabId === sender.tab.id);
      if (!job) throw Error('截图记录不存在。');
      const provider = normalizeProvider(job.provider);
      if (message.type === 'captureStatus') {
        return { ok: true, status: job.status, error: job.error || '', canOpen: job.status === 'sent' && isProviderConversationUrl(job.url, provider) };
      }
      if (job.status !== 'sent' || !isProviderConversationUrl(job.url, provider)) throw Error('对话尚未确认，未打开。');
      await chrome.tabs.create({ url: job.url });
      return { ok: true };
    }
    /* The overlay asks for the frozen viewport bitmap it will paint on.
       UI preferences and active prompt presets ride along in one round trip. */
    if (message.type === 'captureFrame' && sender.tab?.id) {
      const windowId = message.windowId ?? sender.tab.windowId;
      const frame = await captureFrameForOverlay(sender.tab.id, windowId);
      const {
        uiLanguage = '', toolbarScale = 22, annotateColor = '', annotateFontSize = 16,
        defaultProvider = 'chatgpt', lastTarget = null, rememberLastTarget = false
      } = await chrome.storage.local.get([
        'uiLanguage', 'toolbarScale', 'annotateColor', 'annotateFontSize',
        'defaultProvider', 'lastTarget', 'rememberLastTarget'
      ]);
      const language = normalizeUiLanguage(uiLanguage);
      const presets = (await loadPromptPresets(language)).filter(item => item.enabled !== false);
      return {
        ok: true,
        ...frame,
        prefs: {
          language,
          toolbarScale,
          annotateColor: typeof annotateColor === 'string' && /^#[0-9a-f]{6}$/i.test(annotateColor)
            ? annotateColor
            : '',
          annotateFontSize: Number(annotateFontSize) || 16,
          defaultProvider: normalizeProvider(defaultProvider),
          lastTarget: rememberLastTarget ? lastTarget : null,
          presets
        }
      };
    }

    /* Long capture: scroll, sample, and hand the slices back to the overlay. */
    if (message.type === 'captureLongPage' && sender.tab?.id) {
      const windowId = message.windowId ?? sender.tab.windowId;
      const restore = await suppressStickyElements(sender.tab.id, message.selection);
      try {
        const result = await captureLongPage(sender.tab.id, windowId, {
          maxSlices: message.maxSlices,
          onProgress: progress => {
            void chrome.tabs
              .sendMessage(sender.tab.id, { type: 'shotthink:longProgress', ...progress })
              .catch(() => {});
          }
        });
        return { ok: true, ...result };
      } finally {
        await restore();
      }
    }

    /* The overlay hands back a finished PNG after the user confirms. */
    if (message.type === 'enqueueCapture' && sender.tab?.id) {
      const { dataUrl, name } = message;
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl || '')) {
        throw Error('截图数据无效，未发送。');
      }

      const blob = await dataUrlToBlob(dataUrl);
      if (blob.size > 50 * 1024 * 1024) throw Error('截图超过 50 MB，未发送。');

      const question = String(message.question || '').trim();
      if (question.length > 2000) throw Error('本次问题不能超过 2000 字。');
      const language = await resolveUiLanguage();
      const provider = normalizeProvider(message.provider);
      const targetUrl = normalizeTarget(message.targetUrl, provider);
      const targetKind = targetUrl ? 'conversation' : 'daily';
      if (message.targetKind === 'conversation' && !targetUrl) {
        throw Error('选中的对话地址无效，未发送。');
      }
      const targetTitle = String(message.targetTitle || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const preset = message.presetId ? await resolvePresetById(message.presetId, language) : null;
      const presetName = preset ? (typeof shotThinkPresetLabel === 'function' ? shotThinkPresetLabel(preset) : preset.name) : '';
      const baseRules = await captureRules(message.rules, language);
      const rules = typeof shotThinkComposeRules === 'function'
        ? shotThinkComposeRules({ baseRules, preset, question, language })
        : (question
            ? `${preset?.prompt || baseRules}\n\n${language === 'zh' ? '本次截图的问题（请优先回答）：' : 'Question for this screenshot (answer this first):'}\n${question}`
            : (preset?.prompt || baseRules));

      const { jobs = [] } = await chrome.storage.local.get('jobs');
      if (countPendingQueueJobs(jobs) >= IMAGE_QUEUE_LIMIT) {
        throw Error('发送队列已满，请先处理待发送或异常记录。');
      }

      const id = crypto.randomUUID();
      const usage = await imageBytes();
      if (usage.bytes + blob.size > IMAGE_BYTES_LIMIT) {
        throw Error('图片存储空间不足，请清理旧记录。');
      }

      await putImage(id, blob);
      try {
        await mutate(stored => {
          trimOldSentHistory(stored);
          stored.push({
            id,
            provider,
            name: name || 'shotthink.png',
            sourceTabId: sender.tab.id,
            rules,
            ...(preset ? { presetId: preset.id, presetName } : {}),
            status: 'queued',
            created: Date.now(),
            hasImage: true,
            bytes: blob.size,
            targetKind,
            ...(targetUrl ? { targetUrl, targetTitle } : {})
          });
        });
      } catch (error) {
        await deleteImage(id).catch(() => {});
        throw error;
      }

      await saveLastAction({
        provider,
        targetKind,
        targetUrl,
        targetTitle,
        presetId: preset?.id || '',
        presetName
      }).catch(() => {});

      void processQueue();
      return { ok: true, id };
    }

    if (message.type === 'progress' && sender.tab && isSupportedProviderOrigin(sender.url)) {
      await mutate(jobs => {
        const job = jobs.find(j => j.id === message.id && j.tabId === sender.tab.id);
        if (jobBelongsToSender(job, sender) && ['preparing', 'uploading', 'sending'].includes(message.status)) {
          job.status = message.status;
          job.pendingSince = 0;
        }
      });
      return { ok: true };
    }

    if (message.type === 'jobResult' && sender.tab && isSupportedProviderOrigin(sender.url)) {
      const { jobs = [] } = await chrome.storage.local.get('jobs');
      const job = jobs.find(j => j.id === message.id && j.tabId === sender.tab.id);
      if (!job || !jobBelongsToSender(job, sender)) return { ok: true, ignored: true };
      if (message.ok) {
        if (job.targetKind !== 'conversation') {
          try {
            await saveDailyReceiptForProvider(job, message.url);
          } catch (error) {
            await mutate(stored => {
              const record = stored.find(j => j.id === job.id);
              if (record) record.warning = error.message;
            });
          }
        }
        await mutate(stored => {
          const record = stored.find(j => j.id === job.id);
          if (!record) return;
          Object.assign(record, {
            status: 'sent', manual: false, url: message.url,
            dataUrl: '', text: '', error: '', pendingSince: 0, completed: Date.now()
          });
        });
        await deleteImage(job.id).catch(() => {});
        if (job.targetKind !== 'conversation') {
          void nameDailyForProvider({ ...job, url: message.url }).catch(() => {});
        }
      } else {
        const attempted = message.submissionAttempted === true || job.status === 'sending';
        await mutate(stored => {
          const record = stored.find(j => j.id === job.id);
          if (!record) return;
          record.status = attempted ? 'uncertain' : 'failed';
          record.manual = true;
          record.submissionAttempted = attempted;
          record.pendingSince = 0;
          record.error = message.error || '发送结果未知。';
        });
        if (attempted) {
          await markDailyUncertainForProvider({ ...job, day: job.day || job.captureDate }).catch(() => {});
        }
      }
      void processQueue();
      return { ok: true };
    }

    if (message.type === 'insertPrompt' && sender.tab && isSupportedProviderOrigin(sender.url)) {
      const { jobs = [] } = await chrome.storage.local.get('jobs');
      const job = jobs.find(j => j.id === message.id && j.tabId === sender.tab.id && j.status === 'uploading');
      if (!job || !jobBelongsToSender(job, sender)) throw Error('任务与当前标签页不匹配。');
      const prompt = promptFor(job);
      const execution = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id },
        world: 'MAIN',
        func: async prompt => {
          try {
            const findInput = () => {
              const inputs = [
                ...document.querySelectorAll(
                  '.ProseMirror[contenteditable="true"],#prompt-textarea[contenteditable="true"],textarea,[contenteditable="true"][role="textbox"],[contenteditable="true"]'
                )
              ].filter(el =>
                el.getClientRects().length &&
                el.getAttribute('aria-hidden') !== 'true' &&
                !['hidden', 'collapse'].includes(getComputedStyle(el).visibility) &&
                getComputedStyle(el).display !== 'none'
              );
              return inputs.find(el => el.getAttribute('contenteditable') === 'true') || inputs[0];
            };
            let input = findInput();
            if (!input) throw Error('找不到编辑器。');
            const text = () => (input.value ?? input.innerText ?? '').trim();
            if (text() === prompt) return { ok: true, method: 'existing-matching-prompt' };
            if (text()) throw Error('编辑器已有草稿，停止写入。');
            input.focus();
            await new Promise(resolve => setTimeout(resolve, 100));
            input = findInput();
            if (!input) throw Error('编辑器在获得焦点后消失，停止写入。');
            if (text() === prompt) return { ok: true, method: 'existing-matching-prompt' };
            if (text()) throw Error('编辑器获得焦点后出现草稿，停止写入。');
            let method = 'native-input';
            if (input.editor?.commands?.setContent) {
              input.editor.commands.setContent(
                prompt.split('\n').map(line => ({
                  type: 'paragraph',
                  content: line ? [{ type: 'text', text: line }] : []
                })),
                true
              );
              method = 'editor-command';
            } else if (input.tagName === 'TEXTAREA') {
              Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, prompt);
              input.dispatchEvent(new Event('input', { bubbles: true }));
            } else {
              const range = document.createRange();
              range.selectNodeContents(input);
              const selection = window.getSelection();
              selection.removeAllRanges();
              selection.addRange(range);
              const clipboard = new DataTransfer();
              clipboard.setData('text/plain', prompt);
              input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }));
              await new Promise(resolve => setTimeout(resolve, 100));
              if (!text().includes(prompt.split('\n').at(-1))) {
                if (!document.execCommand('insertText', false, prompt)) throw Error('网页编辑器拒绝文字写入。');
                method = 'page-world-insertText';
              } else {
                method = 'page-world-paste';
              }
            }
            await new Promise(resolve => setTimeout(resolve, 350));
            input = findInput();
            if (!input) return { ok: false, method, detail: 'current editor missing' };
            const editorText = input.editor?.state?.doc?.textContent;
            return {
              ok: text().includes(prompt.split('\n').at(-1)) &&
                (editorText === undefined || editorText.includes(prompt.split('\n').at(-1))),
              method,
              detail: JSON.stringify({
                tag: input.tagName,
                connected: input.isConnected,
                domLength: text().length,
                domMatches: text().includes(prompt.split('\n').at(-1)),
                stateMatches: editorText === undefined ? null : editorText.includes(prompt.split('\n').at(-1))
              })
            };
          } catch (error) {
            return { ok: false, detail: error.message };
          }
        },
        args: [prompt]
      });
      const result = execution[0]?.result;
      if (!result?.ok) {
        throw Error(`网页编辑器没有确认规则文字，停止发送。${result?.detail || JSON.stringify(execution)}`);
      }
      await mutate(stored => {
        stored.find(j => j.id === job.id).inputMethod = result.method;
      });
      return result;
    }

    if (message.type === 'resetFailedDraft' && sender.tab && isSupportedProviderOrigin(sender.url)) {
      const { jobs = [] } = await chrome.storage.local.get('jobs');
      if (!jobs.some(j => j.id === message.id && j.tabId === sender.tab.id && j.status === 'preparing' && jobBelongsToSender(j, sender))) {
        throw Error('任务与草稿页面不匹配，未改动。');
      }
      const allowed = jobs.filter(j => j.status === 'failed').map(promptFor);
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id },
        world: 'MAIN',
        args: [allowed],
        func: async allowed => {
          const inputs = [...document.querySelectorAll('.ProseMirror[contenteditable="true"],textarea,[contenteditable="true"]')]
            .filter(el => el.getClientRects().length);
          const input = inputs.find(el => el.getAttribute('contenteditable') === 'true') || inputs[0];
          const text = () => (input?.value ?? input?.innerText ?? '').trim();
          const normalize = value => value.replace(/\s+/g, '').trim();
          if (!input || !allowed.some(value => normalize(value) === normalize(text()))) {
            return { ok: false, error: '草稿不属于已核对的 ShotThink 失败任务，未改动。' };
          }
          const form = input.closest('form') || input.parentElement.parentElement;
          if (input.editor?.commands?.clearContent) {
            input.editor.commands.clearContent(true);
          } else if (input.tagName === 'TEXTAREA') {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, '');
            input.dispatchEvent(new Event('input', { bubbles: true }));
          } else {
            input.focus();
            const range = document.createRange();
            range.selectNodeContents(input);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            if (!document.execCommand('delete')) return { ok: false, error: '网页未接受旧失败草稿清理。' };
          }
          for (const button of form.querySelectorAll('button')) {
            if (/^(remove|delete).*(file|attachment|image)|^(移除|删除).*(文件|图片|附件)/i.test(button.getAttribute('aria-label') || '')) {
              button.click();
            }
          }
          await new Promise(resolve => setTimeout(resolve, 200));
          return { ok: !text() };
        }
      });
      return result;
    }

    if (message.type === 'resume' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      await clearQueuePaused();
      void processQueue();
      return { ok: true };
    }

    if (message.type === 'clearJob' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      let removedId = null;
      await mutate(jobs => {
        const job = jobs.find(item => item.id === message.id && isManualJob(item) && !item.archived);
        if (!job) throw Error('找不到可移出的人工处理记录。');
        if (job.status === 'uncertain' && message.confirmed !== true) {
          throw Error('结果待核对的任务需要先确认对应对话。');
        }
        job.archived = true;
        job.archivedAt = Date.now();
        removedId = job.id;
      });
      if (removedId) await deleteImage(removedId).catch(() => {});
      return { ok: true };
    }

    if (message.type === 'clear' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      const doomed = [];
      await mutate(jobs => {
        const kept = jobs.filter(j => j.status !== 'sent' || j.archived);
        for (const job of jobs) {
          if (!kept.includes(job) && job.hasImage) doomed.push(job.id);
        }
        jobs.splice(0, jobs.length, ...kept);
      });
      await deleteImages(doomed).catch(() => {});
      return { ok: true };
    }

    if (message.type === 'saveAnnotatePrefs' && sender.tab?.id) {
      const patch = {};
      if (typeof message.color === 'string' && /^#[0-9a-f]{6}$/i.test(message.color)) {
        patch.annotateColor = message.color;
      }
      const size = Number(message.fontSize);
      if ([12, 16, 20, 24, 32, 40, 48].includes(size)) patch.annotateFontSize = size;
      if (Object.keys(patch).length) await chrome.storage.local.set(patch);
      return { ok: true };
    }

    if (message.type === 'storageUsage' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      return { ok: true, ...(await imageBytes()) };
    }

    if (message.type === 'verify' && sender.url === chrome.runtime.getURL('ui/options.html')) {
      const { jobs = [] } = await chrome.storage.local.get('jobs');
      for (const job of jobs.filter(j => j.status === 'uncertain' && j.tabId).reverse()) {
        try {
          const provider = normalizeProvider(job.provider);
          await chrome.scripting.executeScript({ target: { tabId: job.tabId }, files: [providerSender(provider)] });
          const receiptType = job.inputType === 'text' ? 'verifyTextReceipt' : 'verifyReceipt';
          const receipt = await chrome.tabs.sendMessage(job.tabId, { type: receiptType, id: job.id });
          if (receipt?.ok) {
            if (job.day && job.targetKind !== 'conversation') await saveDailyReceiptForProvider(job, receipt.url);
            await mutate(stored => Object.assign(stored.find(j => j.id === job.id), {
              status: 'sent', url: receipt.url, dataUrl: '', text: '', error: '', diagnostic: '', completed: Date.now()
            }));
            await deleteImage(job.id).catch(() => {});
            continue;
          }
          await mutate(stored => {
            stored.find(j => j.id === job.id).diagnostic = job.inputType === 'text'
              ? '尚未确认到完整规则与文字，不会自动重发。'
              : '尚未确认到完整规则与截图，不会自动重发。';
          });
        } catch (error) {
          await mutate(stored => {
            stored.find(j => j.id === job.id).diagnostic = `无法检查此标签页：${error.message}`;
          });
        }
      }
      return { ok: true };
    }

    throw Error('不支持的请求。');
  };
  run().then(reply, error => reply({ ok: false, error: shotThinkText(error.message) }));
  return true;
});

/* --------------------------------------------------------------- queue run */

async function reconcileImageStore() {
  try {
    const { jobs = [] } = await chrome.storage.local.get('jobs');

    const migrated = await migrateInlineImages(jobs);
    if (migrated) {
      await chrome.storage.local.set({ jobs });
      console.info(`ShotThink moved ${migrated} inline image(s) into IndexedDB`);
    }

    const liveIds = jobs
      .filter(job => !job.archived && job.hasImage && ['queued', 'preparing', 'uploading', 'sending', 'failed', 'uncertain'].includes(job.status))
      .map(job => job.id);
    const pruned = await pruneOrphanImages(liveIds);
    if (pruned) console.info(`ShotThink dropped ${pruned} orphaned image(s)`);
  } catch (error) {
    console.error('ShotThink could not reconcile the image store', error);
  }
}

const STALE_NAMING_WARNINGS = [
  '截图已发送；日期命名未完成：当前聊天的操作菜单未展开，日期命名未完成。',
  '截图已发送；日期命名未完成：网页未确认日期标题。'
];

async function clearStaleNamingWarnings() {
  const stale = new Set(STALE_NAMING_WARNINGS);
  const cleaned = await mutate(jobs => {
    let count = 0;
    for (const job of jobs) {
      if (job.warning && stale.has(job.warning)) {
        job.warning = '';
        count++;
      }
    }
    return count;
  });
  if (cleaned) {
    const { days = {} } = await chrome.storage.local.get('days');
    let touched = false;
    for (const entry of Object.values(days)) {
      if (entry.warning && stale.has(entry.warning)) {
        entry.warning = '';
        touched = true;
      }
    }
    if (touched) await chrome.storage.local.set({ days });
    console.info(`ShotThink cleared ${cleaned} stale naming warning(s)`);
  }
  return cleaned;
}

async function repairKnownUnsent() {
  const repaired = await mutate(jobs => {
    for (const job of jobs) {
      if (job.status === 'uncertain' && job.error === '提交前无法确认 Chat 模式，已停止，未发送；请检查页面草稿。') {
        job.status = 'failed';
        job.submissionAttempted = false;
        job.manual = true;
      }
    }
    return jobs.some(job => job.status === 'failed' && job.manual);
  });
  return repaired;
}

async function prepareQueueTab(job, selectedConversation) {
  const prepare = selectedConversation
    ? prepareSelectedConversationForProvider
    : prepareDailyForProvider;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const tab = await prepare(job);
      await waitForProviderTab(tab.id, job.provider);
      return tab;
    } catch (error) {
      if (!isMissingTabError(error) || attempt === 1) throw error;
    }
  }
}

/**
 * Inspect in-flight jobs before starting a queue pass.
 *
 * A job handed off to a still-open tab (`pendingSince > 0` within TTL) must
 * NOT be clobbered into `uncertain` just because the user queued a second item;
 * its provider is marked busy until `jobResult` arrives or the tab disappears.
 */
async function inspectInFlightJobs() {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  const inFlight = jobs.filter(job => !job.archived && ['preparing', 'uploading', 'sending'].includes(job.status));
  const now = Date.now();
  const busyProviders = new Set();
  const orphanIds = new Set();

  for (const job of inFlight) {
    const hasFreshPending = Boolean(job.pendingSince) && (now - job.pendingSince <= PENDING_JOB_TTL_MS);
    if (hasFreshPending && job.tabId) {
      try {
        await chrome.tabs.get(job.tabId);
        busyProviders.add(normalizeProvider(job.provider));
        continue;
      } catch {
        // Tab disappeared; settle as orphan below.
      }
    }
    orphanIds.add(job.id);
  }

  if (orphanIds.size) {
    await mutate(stored => {
      for (const job of stored) {
        if (!orphanIds.has(job.id)) continue;
        job.status = 'uncertain';
        job.manual = true;
        job.submissionAttempted = true;
        job.pendingSince = 0;
        job.error = '发送进程中断，请查看对应标签页；不会自动重发。';
      }
    });
  }
  return busyProviders;
}

async function processQueue() {
  if (working) { workRequested = true; return; }
  if (await queueIsPaused()) return;
  working = true;
  workRequested = false;
  let paused = false;
  const namedDays = new Set();
  const namedGeminiDays = new Set();
  try {
    await repairKnownUnsent();
    const busyProviders = await inspectInFlightJobs();

    while (true) {
      const job = await mutate(jobs => {
        const next = jobs.find(j => !j.archived && j.status === 'queued' && !busyProviders.has(normalizeProvider(j.provider)));
        if (next) next.status = 'preparing';
        return next ? { ...next } : null;
      });
      if (!job) {
        if (!busyProviders.size) await repairDailyTitlesForProvider(namedDays, namedGeminiDays);
        break;
      }

      let tab;
      try {
        job.provider = normalizeProvider(job.provider);
        const { forceFastMode = true } = await chrome.storage.local.get('forceFastMode');
        job.forceFastMode = forceFastMode !== false;
        const selectedConversation = job.targetKind === 'conversation';
        tab = await prepareQueueTab(job, selectedConversation);
        job.tabId = tab.id;
        await mutate(jobs => {
          const stored = jobs.find(j => j.id === job.id);
          stored.tabId = tab.id;
          stored.provider = job.provider;
        });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [providerSender(job.provider)] });
        const { jobs: previousJobs = [] } = await chrome.storage.local.get('jobs');
        job.failedPrompts = previousJobs
          .filter(j => j.status === 'failed' && j.id !== job.id && normalizeProvider(j.provider) === job.provider)
          .map(promptFor);

        if (job.inputType !== 'text') {
          const dataUrl = await imageDataUrl(job.id);
          if (!dataUrl) {
            throw Error('本地截图已丢失，未发送。');
          }
          job.dataUrl = dataUrl;
        }

        let response;
        try {
          const sendType = job.inputType === 'text' ? 'sendText' : 'sendScreenshot';
          response = await Promise.race([
            chrome.tabs.sendMessage(tab.id, { type: sendType, job }),
            new Promise(resolve => setTimeout(() => resolve({ pending: true }), SEND_REPLY_TIMEOUT_MS))
          ]);
        } catch (channelError) {
          try {
            await waitForProviderTab(tab.id, job.provider);
            await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [providerSender(job.provider)] });
            const receiptType = job.inputType === 'text' ? 'verifyTextReceipt' : 'verifyReceipt';
            const receipt = await chrome.tabs.sendMessage(tab.id, { type: receiptType, id: job.id });
            if (receipt?.ok && isProviderConversationUrl(receipt.url, job.provider)) {
              response = receipt;
            }
          } catch {}
          if (!response) throw channelError;
        }

        if (response?.pending) {
          job.pendingSince = Date.now();
          busyProviders.add(job.provider);
          await mutate(stored => {
            const record = stored.find(j => j.id === job.id);
            if (record) record.pendingSince = job.pendingSince;
          });
          continue;
        }

        if (!response?.ok) {
          const error = Error(response?.error || '发送结果未知。');
          error.submissionAttempted = response?.submissionAttempted;
          error.systemFailure = response?.systemFailure === true;
          throw error;
        }

        if (!selectedConversation) await saveDailyReceiptForProvider(job, response.url);
        await mutate(jobs => {
          const stored = jobs.find(j => j.id === job.id);
          Object.assign(stored, {
            status: 'sent', manual: false, url: response.url,
            dataUrl: '', text: '', completed: Date.now()
          });
        });
        await deleteImage(job.id).catch(() => {});
        job.url = response.url;
        if (!selectedConversation) {
          await nameDailyForProvider(job);
          (job.provider === 'gemini' ? namedGeminiDays : namedDays).add(job.day);
        }
      } catch (rawError) {
        const error = normalizeQueueError(rawError, job.provider);
        await mutate(jobs => {
          const stored = jobs.find(j => j.id === job.id);
          const attempted = error.submissionAttempted === true ||
            (stored.status === 'sending' && error.submissionAttempted !== false);
          stored.status = attempted ? 'uncertain' : 'failed';
          stored.manual = true;
          stored.submissionAttempted = attempted;
          stored.pendingSince = 0;
          stored.error = error.message;
          if (tab) stored.url = job.targetUrl || providerHome(job.provider);
        });

        if (error.submissionAttempted !== false) {
          await markDailyUncertainForProvider({ ...job, day: job.day || job.captureDate }).catch(() => {});
        }

        if (error.systemFailure === true) {
          await setQueuePaused(error);
          paused = true;
          break;
        }
      }
    }
  } finally {
    working = false;
    if (workRequested && !paused) void processQueue();
  }
}

async function waitForTab(id) {
  return waitForProviderTab(id, 'chatgpt');
}

async function waitForProviderTab(id, provider) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    const tab = await chrome.tabs.get(id);
    if (tab.status === 'complete') {
      if (!isProviderOrigin(tab.url, provider)) {
        const error = Error('页面跳转到登录或验证页，请在新标签页手动完成登录。');
        error.systemFailure = true;
        throw error;
      }
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  const error = Error('页面加载超时，请检查网络及新标签页。');
  error.systemFailure = true;
  throw error;
}
