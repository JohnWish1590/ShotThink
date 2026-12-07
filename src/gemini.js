/* Gemini routing and daily-conversation persistence.
 *
 * GPT keeps its existing daily.js implementation. Gemini has a separate map
 * so the two providers can both have a conversation named for the same date
 * without overwriting each other.
 */

function normalizeGeminiTarget(value) {
  return canonicalProviderTarget(value, 'gemini');
}

function geminiConversationUrl(value) {
  return normalizeGeminiTarget(value);
}

async function waitForGeminiPage(tabId, targetUrl = '') {
  await waitForProviderTab(tabId, 'gemini');
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [targetUrl],
    func: async expected => {
      const visible = el => el && el.getClientRects().length > 0 &&
        el.getAttribute?.('aria-hidden') !== 'true' &&
        getComputedStyle(el).display !== 'none';
      const composer = () => [...document.querySelectorAll('textarea,[contenteditable="true"],[role="textbox"]')]
        .find(el => visible(el) && !/search|搜索/i.test(el.getAttribute('aria-label') || el.getAttribute('placeholder') || ''));
      const deadline = Date.now() + 30000;
      while (Date.now() < deadline) {
        if (expected && `${location.origin}${location.pathname}` !== expected) {
          await new Promise(resolve => setTimeout(resolve, 250));
          continue;
        }
        if (/accounts\.google\.com|sign in|登录/i.test(location.href) || document.body?.innerText?.match(/sign in to Gemini|登录 Gemini/i)) {
          return 'signin';
        }
        if (composer()) return 'ready';
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      return 'unknown';
    }
  });
  if (result === 'signin') throw Error('请先在 Gemini 标签页登录。');
  if (result !== 'ready') throw Error('无法确认 Gemini 页面已加载，未发送。');
}

async function listGeminiTargets() {
  const tabs = await chrome.tabs.query({});
  const candidates = tabs
    .filter(tab => isProviderOrigin(tab.url, 'gemini'))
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
          const canonical = value => {
            try {
              const url = new URL(value, location.href);
              if (url.origin !== 'https://gemini.google.com' || !/^\/(?:u\/\d+\/)?app\/[^/]+$/.test(url.pathname)) return null;
              return `${url.origin}${url.pathname}`;
            } catch { return null; }
          };
          const links = [...document.querySelectorAll('a[href]')]
            .filter(visible)
            .map(link => {
              const url = canonical(link.href);
              const title = clean(link.getAttribute('title') || link.textContent || link.getAttribute('aria-label'));
              return url && title ? { url, title } : null;
            })
            .filter(Boolean);
          const current = canonical(location.href)
            ? { url: canonical(location.href), title: clean(document.title.replace(/\s*[|·—-].*$/, '')) }
            : null;
          return current?.title ? [current, ...links] : links;
        }
      });
      for (const item of result) {
        const url = normalizeGeminiTarget(item?.url);
        const title = String(item?.title || '').replace(/\s+/g, ' ').trim();
        if (!url || !title || seen.has(url)) continue;
        seen.add(url);
        items.push({ provider: 'gemini', url, title });
        if (items.length >= 30) return items;
      }
    } catch {
      // A tab may navigate or be restricted between query and injection.
    }
  }
  return items;
}

async function findReusableGeminiTab({ targetUrl = '', preferredTabId = null, sourceTabId = null } = {}) {
  const canonicalTarget = targetUrl ? normalizeGeminiTarget(targetUrl) : '';
  const matchesTarget = url => canonicalTarget && normalizeGeminiTarget(url) === canonicalTarget;
  const isBlankHome = url => {
    try {
      const parsed = new URL(String(url || ''));
      return parsed.origin === 'https://gemini.google.com' && /^\/(?:u\/\d+\/)?app\/?$/.test(parsed.pathname);
    } catch { return false; }
  };

  let preferredWindowId = null;
  if (sourceTabId && chrome.tabs?.get) {
    try { preferredWindowId = (await chrome.tabs.get(sourceTabId))?.windowId ?? null; } catch {}
  }

  // 1. Reuse the previously bound daily tab if still valid.
  if (preferredTabId && chrome.tabs?.get) {
    try {
      const existing = await chrome.tabs.get(preferredTabId);
      if (existing?.id) {
        if (canonicalTarget && matchesTarget(existing.url)) return existing;
        if (!canonicalTarget && isBlankHome(existing.url)) return existing;
      }
    } catch {}
  }

  let tabs = [];
  if (chrome.tabs?.query) {
    try { tabs = await chrome.tabs.query({}); } catch {}
  }
  const score = tab => (preferredWindowId !== null && tab.windowId === preferredWindowId ? 10 : 0) + (tab.active ? 2 : 0);
  const geminiTabs = tabs
    .filter(item => item?.id && isProviderOrigin(item.url, 'gemini'))
    .sort((a, b) => score(b) - score(a) || (b.lastAccessed || 0) - (a.lastAccessed || 0));

  // 2. Reuse any open tab already showing the target Gemini conversation.
  if (canonicalTarget) {
    const exact = geminiTabs.find(item => matchesTarget(item.url));
    if (exact) return exact;
    const blank = geminiTabs.find(item => isBlankHome(item.url));
    if (blank && chrome.tabs?.update) {
      await chrome.tabs.update(blank.id, { url: canonicalTarget });
      return blank;
    }
  } else {
    // 3. First daily send: reuse an existing blank Gemini home tab instead of opening a new one.
    const blank = geminiTabs.find(item => isBlankHome(item.url));
    if (blank) return blank;
  }

  // 4. Reuse preferredTabId in-place if it belongs to Gemini and we need to open targetUrl.
  if (canonicalTarget && preferredTabId && chrome.tabs?.get && chrome.tabs?.update) {
    try {
      const prev = await chrome.tabs.get(preferredTabId);
      if (prev?.id && isProviderOrigin(prev.url, 'gemini')) {
        await chrome.tabs.update(prev.id, { url: canonicalTarget });
        return prev;
      }
    } catch {}
  }

  // 5. Only create one tab in the current window if no reusable Gemini tab exists.
  const createOptions = { url: canonicalTarget || providerHome('gemini'), active: false };
  if (preferredWindowId !== null) createOptions.windowId = preferredWindowId;
  return chrome.tabs.create(createOptions);
}

async function prepareGeminiSelectedConversation(job) {
  const targetUrl = normalizeGeminiTarget(job.targetUrl);
  if (!targetUrl) throw Error('选中的 Gemini 对话地址无效，未发送。');
  const tab = await findReusableGeminiTab({ targetUrl, sourceTabId: job.sourceTabId });
  await waitForGeminiPage(tab.id, targetUrl);
  job.targetUrl = targetUrl;
  return tab;
}

async function prepareGeminiDaily(job) {
  const day = job.captureDate || localDate(job.created);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('截图日期无效，未发送。');
  const { geminiDays = {} } = await chrome.storage.local.get('geminiDays');
  const recoverHistory = !geminiDays[day];
  const entry = geminiDays[day] || { nextOrdinal: 1 };
  entry.url = normalizeGeminiTarget(entry.url);
  if (!entry.url && recoverHistory) {
    const { jobs = [] } = await chrome.storage.local.get('jobs');
    const previous = jobs.find(item => normalizeProvider(item.provider) === 'gemini' && item.day === day &&
      item.status === 'sent' && normalizeGeminiTarget(item.url));
    if (previous) entry.url = normalizeGeminiTarget(previous.url);
  }

  job.provider = 'gemini';
  job.day = day;
  job.captureTime = job.captureTime || new Date(job.created).toLocaleTimeString('en-GB', { hour12: false });
  job.ordinal = job.ordinal || entry.nextOrdinal++;
  geminiDays[day] = entry;
  await mutate(jobs => Object.assign(jobs.find(item => item.id === job.id), {
    provider: 'gemini', day: job.day, ordinal: job.ordinal, captureTime: job.captureTime
  }));
  await chrome.storage.local.set({ geminiDays });

  const tab = await findReusableGeminiTab({
    targetUrl: entry.url || '',
    preferredTabId: entry.tabId || null,
    sourceTabId: job.sourceTabId
  });

  if (!entry.url && recoverHistory) {
    await waitForProviderTab(tab.id, 'gemini');
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [day],
      func: async targetDay => {
        const visible = el => el.getClientRects().length > 0;
        const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
        const canonical = value => {
          try {
            const url = new URL(value, location.href);
            return url.origin === 'https://gemini.google.com' && /^\/(?:u\/\d+\/)?app\/[^/]+$/.test(url.pathname)
              ? `${url.origin}${url.pathname}` : '';
          } catch { return ''; }
        };
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline) {
          const match = [...document.querySelectorAll('a[href]')].find(link => visible(link) &&
            clean(link.textContent || link.getAttribute('title')) === targetDay);
          if (match) return { url: canonical(match.href) };
          await new Promise(resolve => setTimeout(resolve, 250));
        }
        return { url: '' };
      }
    });
    if (result?.url) {
      entry.url = result.url;
      entry.named = true;
      await chrome.tabs.update(tab.id, { url: entry.url });
    }
  }

  await waitForGeminiPage(tab.id, entry.url || '');
  job.targetUrl = entry.url || '';
  entry.tabId = tab.id;
  entry.senderVersion = 'gemini-1.0.0';
  await chrome.storage.local.set({ geminiDays });
  return tab;
}

async function saveGeminiDailyReceipt(job, url) {
  const canonical = normalizeGeminiTarget(url);
  if (!canonical) throw Error('无法确认 Gemini 日期对话地址；请核对，不要重复发送。');
  const { geminiDays = {} } = await chrome.storage.local.get('geminiDays');
  const entry = geminiDays[job.day] || { nextOrdinal: job.ordinal + 1 };
  if (entry.url && entry.url !== canonical) throw Error('Gemini 日期对话地址发生变化，请核对；未自动重发。');
  Object.assign(entry, { url: canonical, tabId: job.tabId, blocked: false });
  geminiDays[job.day] = entry;
  await chrome.storage.local.set({ geminiDays });
}

async function markGeminiDailyUncertain(job) {
  const day = job.day || job.captureDate;
  if (!day) return;
  const { geminiDays = {} } = await chrome.storage.local.get('geminiDays');
  geminiDays[day] = { ...(geminiDays[day] || {}), lastUncertainJob: job.id };
  await chrome.storage.local.set({ geminiDays });
}

const geminiNaming = new Map();
const geminiTitleRechecks = new Map();

function scheduleGeminiTitleRecheck(job, delayMs = 10000) {
  if (!job?.day || !job?.tabId || !job?.url || job._isRecheck) return;
  if (typeof chrome?.tabs?.get !== 'function') return;
  if (geminiTitleRechecks.has(job.day)) {
    clearTimeout(geminiTitleRechecks.get(job.day));
  }
  const timer = setTimeout(async () => {
    geminiTitleRechecks.delete(job.day);
    try {
      const tab = await chrome.tabs.get(job.tabId);
      const canonical = normalizeGeminiTarget(job.url);
      if (!tab?.id || !canonical || normalizeGeminiTarget(tab.url) !== canonical) return;
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['src/gemini-sender.js'] });
      const check = await chrome.tabs.sendMessage(tab.id, { type: 'verifyTitle', title: job.day, url: canonical });
      if (check?.ok) return;
      await nameGeminiDaily({ ...job, url: canonical, tabId: tab.id, _isRecheck: true });
    } catch {
      // Tab closed or navigated away; next daily send will verify and repair if needed.
    }
  }, delayMs);
  timer?.unref?.();
  geminiTitleRechecks.set(job.day, timer);
}

function nameGeminiDaily(job) {
  if (geminiNaming.has(job.day)) return geminiNaming.get(job.day);
  const pending = performGeminiDailyNaming(job).finally(() => geminiNaming.delete(job.day));
  geminiNaming.set(job.day, pending);
  return pending;
}

async function performGeminiDailyNaming(job) {
  const { autoNameDaily = true } = await chrome.storage.local.get('autoNameDaily');
  if (autoNameDaily === false) return;
  const { geminiDays = {} } = await chrome.storage.local.get('geminiDays');
  const entry = geminiDays[job.day] || (geminiDays[job.day] = {});
  let result;
  let failure = '';
  let firstFailure = '';
  let phase = '准备页面';
  const log = event => typeof recordNamingEvent === 'function'
    ? recordNamingEvent({ provider: 'gemini', day: job.day, ordinal: job.ordinal, ...event }).catch(() => {})
    : Promise.resolve();
  await log({ status: '开始', phase });
  try {
    if (!job.tabId) throw Error('Gemini 标签页已关闭');
    await waitForGeminiPage(job.tabId, job.url);
    await chrome.scripting.executeScript({ target: { tabId: job.tabId }, files: ['src/gemini-sender.js'] });
    if (entry.named) {
      phase = '核对已有标题';
      const check = await chrome.tabs.sendMessage(job.tabId, { type: 'verifyTitle', title: job.day, url: job.url });
      if (check?.ok) { await log({ status: '成功', phase, detail: '标题已是日期' }); return; }
    }
    phase = '网页重命名';
    result = await chrome.tabs.sendMessage(job.tabId, { type: 'renameDaily', title: job.day, url: job.url });
    if (!result?.ok) throw Error(result?.error || 'Gemini 网页未确认标题。');
  } catch (error) {
    failure = error.message;
    firstFailure = failure;
    await log({ status: '失败', phase, detail: failure });
  }

  if (failure && job.tabId) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: job.tabId }, files: ['src/gemini-sender.js'] });
      const check = await chrome.tabs.sendMessage(job.tabId, { type: 'verifyTitle', title: job.day, url: job.url });
      if (check?.ok) { failure = ''; result = { ok: true, alreadyNamed: true }; }
    } catch {}
  }
  if (!failure || result?.alreadyNamed) {
    entry.named = true;
    entry.warning = '';
  } else {
    entry.named = false;
    entry.warning = `截图已发送；Gemini 日期命名未完成：${failure}`;
  }
  if (!failure) await log({ status: '成功', phase, detail: firstFailure ? '复核确认标题已是日期' : (result?.alreadyNamed ? '标题已是日期' : '') });
  await chrome.storage.local.set({ geminiDays });
  await mutate(jobs => {
    for (const stored of jobs) {
      if (normalizeProvider(stored.provider) === 'gemini' && stored.day === job.day && stored.status === 'sent') {
        stored.warning = entry.warning || '';
      }
    }
  });
  if (!failure && !result?.alreadyNamed) {
    scheduleGeminiTitleRecheck(job);
  }
}

async function repairGeminiDailyTitles(skipDays = new Set()) {
  const { geminiDays = {}, jobs = [] } = await chrome.storage.local.get(['geminiDays', 'jobs']);
  let openTabs = [];
  try { openTabs = await chrome.tabs.query({}); } catch {}
  for (const [day, entry] of Object.entries(geminiDays)) {
    if (entry.named || !entry.url || skipDays.has(day)) continue;
    const canonical = normalizeGeminiTarget(entry.url);
    const completed = jobs.find(item => normalizeProvider(item.provider) === 'gemini' && item.day === day &&
      item.status === 'sent' && normalizeGeminiTarget(item.url) === canonical);
    if (!completed) continue;
    let tab = null;
    if (entry.tabId) {
      try {
        const existing = await chrome.tabs.get(entry.tabId);
        if (normalizeGeminiTarget(existing.url) === canonical) tab = existing;
      } catch {}
    }
    if (!tab) {
      tab = openTabs.find(item => item?.id && normalizeGeminiTarget(item.url) === canonical) || null;
    }
    // Never spawn new background tabs just to repair old historical days.
    if (!tab) continue;
    entry.tabId = tab.id;
    await chrome.storage.local.set({ geminiDays });
    await nameGeminiDaily({ ...completed, url: canonical, tabId: tab.id });
  }
}

async function prepareSelectedConversationForProvider(job) {
  return normalizeProvider(job.provider) === 'gemini'
    ? prepareGeminiSelectedConversation(job)
    : prepareSelectedConversation(job);
}

async function prepareDailyForProvider(job) {
  return normalizeProvider(job.provider) === 'gemini'
    ? prepareGeminiDaily(job)
    : prepareDaily(job);
}

async function saveDailyReceiptForProvider(job, url) {
  return normalizeProvider(job.provider) === 'gemini'
    ? saveGeminiDailyReceipt(job, url)
    : saveDailyReceipt(job, url);
}

async function markDailyUncertainForProvider(job) {
  return normalizeProvider(job.provider) === 'gemini'
    ? markGeminiDailyUncertain(job)
    : markDailyUncertain(job);
}

async function nameDailyForProvider(job) {
  return normalizeProvider(job.provider) === 'gemini'
    ? nameGeminiDaily(job)
    : nameDaily(job);
}

async function repairDailyTitlesForProvider(skipChatgptDays = new Set(), skipGeminiDays = new Set()) {
  await repairDailyTitles(skipChatgptDays);
  await repairGeminiDailyTitles(skipGeminiDays);
}
