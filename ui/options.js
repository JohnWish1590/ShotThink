/* ShotThink 2.0 options page: sidebar navigation, quick prompt presets,
 * fast-mode controls, send history filters, and integrated diagnostics.
 */

const $ = id => document.getElementById(id);

const STATUS_LABELS = {
  queued: '排队中',
  preparing: '准备日期聊天',
  uploading: '上传截图',
  sending: '正在确认发送',
  sent: '已确认发送',
  failed: '已转人工处理',
  uncertain: '待人工核对，未自动重发'
};

const isManualJob = job => ['failed', 'uncertain'].includes(job.status);

let historyFilter = 'all';
let presetsState = [];
let editingPresetId = null;

/* ------------------------------------------------------------- navigation */

function switchTab(tabName) {
  const valid = ['general', 'presets', 'providers', 'activity'].includes(tabName) ? tabName : 'general';
  for (const btn of document.querySelectorAll('#sideNav [data-tab]')) {
    if (btn.dataset.tab === valid) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  for (const view of document.querySelectorAll('[data-view]')) {
    view.hidden = view.dataset.view !== valid;
  }
}

$('sideNav')?.addEventListener('click', event => {
  const btn = event.target.closest('[data-tab]');
  if (!btn) return;
  switchTab(btn.dataset.tab);
});

/* ------------------------------------------------------------- shortcuts */

async function loadShortcut() {
  try {
    const commands = await chrome.commands.getAll();
    const paintCmd = (name, elId) => {
      const el = $(elId);
      if (!el) return;
      const item = commands.find(command => command.name === name);
      const bound = item?.shortcut || '';
      el.textContent = bound || shotThinkText('未绑定');
      el.classList.toggle('err', !bound);
    };
    paintCmd('capture', 'shortcutValue');
    paintCmd('send_to_last_target', 'shortcutLastTarget');
    paintCmd('repeat_last_action', 'shortcutRepeat');
  } catch (error) {
    $('shortcutValue').textContent = `${shotThinkText('无法读取')}: ${error.message}`;
    $('shortcutValue').classList.add('err');
  }
}

$('openShortcuts').addEventListener('click', () => {
  void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

/* ---------------------------------------------------------- toolbar size */

function paintScale(scale) {
  for (const button of $('scaleSeg').querySelectorAll('[data-scale]')) {
    button.setAttribute('aria-pressed', String(button.dataset.scale === String(scale)));
  }
}

async function loadScale() {
  const { toolbarScale } = await chrome.storage.local.get('toolbarScale');
  paintScale(toolbarScale ?? 22);
}

$('scaleSeg').addEventListener('click', async event => {
  const button = event.target.closest('[data-scale]');
  if (!button) return;
  const scale = Number(button.dataset.scale);
  await chrome.storage.local.set({ toolbarScale: scale });
  paintScale(scale);
});

/* ----------------------------------------------------- switches & provider */

function paintProvider(provider) {
  const selected = provider === 'gemini' ? 'gemini' : 'chatgpt';
  for (const button of $('providerSeg').querySelectorAll('[data-provider]')) {
    button.setAttribute('aria-pressed', String(button.dataset.provider === selected));
  }
}

async function loadProviderAndModes() {
  const {
    defaultProvider = 'chatgpt',
    forceFastMode = true,
    autoNameDaily = true,
    rememberLastTarget = false
  } = await chrome.storage.local.get([
    'defaultProvider', 'forceFastMode', 'autoNameDaily', 'rememberLastTarget'
  ]);
  paintProvider(defaultProvider);
  if ($('forceFastMode')) $('forceFastMode').checked = forceFastMode !== false;
  if ($('autoNameDaily')) $('autoNameDaily').checked = autoNameDaily !== false;
  if ($('rememberLastTarget')) $('rememberLastTarget').checked = rememberLastTarget === true;
}

$('providerSeg').addEventListener('click', async event => {
  const button = event.target.closest('[data-provider]');
  if (!button) return;
  const provider = button.dataset.provider === 'gemini' ? 'gemini' : 'chatgpt';
  await chrome.storage.local.set({ defaultProvider: provider });
  paintProvider(provider);
});

$('forceFastMode')?.addEventListener('change', async event => {
  await chrome.storage.local.set({ forceFastMode: Boolean(event.target.checked) });
});

$('autoNameDaily')?.addEventListener('change', async event => {
  await chrome.storage.local.set({ autoNameDaily: Boolean(event.target.checked) });
});

$('rememberLastTarget')?.addEventListener('change', async event => {
  await chrome.storage.local.set({ rememberLastTarget: Boolean(event.target.checked) });
});

/* ---------------------------------------------------------- prompt presets */

function flashPresetStatus(msg) {
  const el = $('presetsStatus');
  if (!el) return;
  el.textContent = shotThinkText(msg);
  setTimeout(() => { if (el.textContent === shotThinkText(msg)) el.textContent = ''; }, 2000);
}

async function loadPresets() {
  const { promptPresets } = await chrome.storage.local.get('promptPresets');
  presetsState = shotThinkNormalizePresets(promptPresets, shotThinkLang);
  renderPresets();
}

async function persistPresets(notice = '') {
  presetsState = presetsState.map((item, index) => ({ ...item, order: index }));
  await chrome.storage.local.set({ promptPresets: presetsState });
  renderPresets();
  if (notice) flashPresetStatus(notice);
}

function openPresetEditor(preset = null) {
  editingPresetId = preset ? preset.id : '__new__';
  $('presetEmoji').value = preset?.emoji || '';
  $('presetName').value = preset?.name || '';
  $('presetPrompt').value = preset?.prompt || '';
  $('presetEditor').hidden = false;
  $('presetName').focus();
}

function closePresetEditor() {
  editingPresetId = null;
  $('presetEditor').hidden = true;
}

function renderPresets() {
  const list = $('presetList');
  if (!list) return;
  list.replaceChildren();
  $('emptyPresets').hidden = presetsState.length > 0;

  presetsState.forEach((preset, index) => {
    const card = document.createElement('div');
    card.className = 'preset-card' + (preset.enabled === false ? ' is-disabled' : '');

    const icon = document.createElement('div');
    icon.className = 'preset-emoji';
    icon.textContent = preset.emoji || '✦';
    card.append(icon);

    const body = document.createElement('div');
    body.className = 'preset-body';
    const name = document.createElement('div');
    name.className = 'preset-name';
    name.textContent = preset.name;
    const prompt = document.createElement('div');
    prompt.className = 'preset-prompt';
    prompt.textContent = preset.prompt;
    body.append(name, prompt);
    card.append(body);

    const ops = document.createElement('div');
    ops.className = 'preset-ops';

    const toggleLabel = document.createElement('label');
    toggleLabel.className = 'switch';
    toggleLabel.title = shotThinkText('启用');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = preset.enabled !== false;
    toggle.addEventListener('change', () => {
      preset.enabled = toggle.checked;
      void persistPresets('已保存预设。');
    });
    const track = document.createElement('span');
    track.className = 'switch-track';
    toggleLabel.append(toggle, track);
    ops.append(toggleLabel);

    const mkBtn = (label, cls, onClick, disabled = false) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sm ${cls}`;
      btn.textContent = shotThinkText(label);
      btn.disabled = disabled;
      btn.addEventListener('click', onClick);
      return btn;
    };

    ops.append(
      mkBtn('↑', 'quiet', () => {
        if (index <= 0) return;
        [presetsState[index - 1], presetsState[index]] = [presetsState[index], presetsState[index - 1]];
        void persistPresets();
      }, index === 0),
      mkBtn('↓', 'quiet', () => {
        if (index >= presetsState.length - 1) return;
        [presetsState[index + 1], presetsState[index]] = [presetsState[index], presetsState[index + 1]];
        void persistPresets();
      }, index === presetsState.length - 1),
      mkBtn('编辑', 'quiet', () => openPresetEditor(preset)),
      mkBtn('删除', 'danger', () => {
        presetsState = presetsState.filter(item => item.id !== preset.id);
        if (editingPresetId === preset.id) closePresetEditor();
        void persistPresets('已删除预设。');
      })
    );

    card.append(ops);
    list.append(card);
  });
}

$('addPreset')?.addEventListener('click', () => openPresetEditor(null));
$('cancelPresetBtn')?.addEventListener('click', () => closePresetEditor());

$('savePresetBtn')?.addEventListener('click', async () => {
  const emoji = $('presetEmoji').value.trim().slice(0, 6);
  const name = $('presetName').value.replace(/\s+/g, ' ').trim().slice(0, 40);
  const prompt = $('presetPrompt').value.trim().slice(0, 3000);
  if (!name || !prompt) {
    flashPresetStatus('请填写预设名称和提示词内容。');
    return;
  }
  if (editingPresetId && editingPresetId !== '__new__') {
    const existing = presetsState.find(item => item.id === editingPresetId);
    if (existing) Object.assign(existing, { emoji, name, prompt });
  } else {
    const id = `preset-${Date.now().toString(36)}`;
    presetsState.push({ id, emoji, name, prompt, enabled: true, order: presetsState.length });
  }
  closePresetEditor();
  await persistPresets('已保存预设。');
});

$('restorePresets')?.addEventListener('click', async () => {
  presetsState = shotThinkDefaultPresetsFor(shotThinkLang);
  closePresetEditor();
  await persistPresets('已恢复内置预设。');
});

/* ------------------------------------------------------------------ rules */

let rulesLanguage = 'zh';

function paintRulesLanguage(lang) {
  for (const button of $('rulesLangSeg').querySelectorAll('[data-rules-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.rulesLang === lang));
  }
}

async function loadRules() {
  const { rules = '', rulesLanguage: stored } = await chrome.storage.local.get(['rules', 'rulesLanguage']);
  rulesLanguage = stored === 'en' || stored === 'zh' ? stored : shotThinkLang;
  paintRulesLanguage(rulesLanguage);

  $('rules').value = rules.trim() ? rules : shotThinkDefaultRulesFor(rulesLanguage);
}

async function saveRules() {
  const rules = $('rules').value.trim() || shotThinkDefaultRulesFor(rulesLanguage);
  await chrome.storage.local.set({ rules, rulesLanguage });
  $('rulesStatus').textContent = shotThinkText('已保存。');
  setTimeout(() => { $('rulesStatus').textContent = ''; }, 1600);
}

$('save').addEventListener('click', () => void saveRules());

$('rulesLangSeg').addEventListener('click', async event => {
  const button = event.target.closest('[data-rules-lang]');
  if (!button) return;
  const next = button.dataset.rulesLang;
  if (next === rulesLanguage) return;

  const wasDefault = shotThinkIsDefaultRules($('rules').value);
  rulesLanguage = next;
  paintRulesLanguage(next);

  if (wasDefault) {
    $('rules').value = shotThinkDefaultRulesFor(next);
    await chrome.storage.local.set({ rules: $('rules').value, rulesLanguage: next });
    $('rulesStatus').textContent = shotThinkText('已保存。');
  } else {
    await chrome.storage.local.set({ rulesLanguage: next });
    $('rulesStatus').textContent = shotThinkText('规则语言已切换；已保留你修改过的规则。');
  }
  setTimeout(() => { $('rulesStatus').textContent = ''; }, 2400);
});

$('resetRules').addEventListener('click', async () => {
  $('rules').value = shotThinkDefaultRulesFor(rulesLanguage);
  await chrome.storage.local.set({ rules: $('rules').value, rulesLanguage });
  $('rulesStatus').textContent = shotThinkText('已恢复默认规则。');
  setTimeout(() => { $('rulesStatus').textContent = ''; }, 1600);
});

/* ----------------------------------------------------------------- history */

function jobRow(job) {
  const li = document.createElement('li');
  li.className = 'job';

  const badge = document.createElement('span');
  const isGemini = job.provider === 'gemini';
  badge.className = 'job-badge' + (isGemini ? ' gemini' : '');
  badge.textContent = isGemini ? 'Gemini' : 'GPT';
  li.append(badge);

  const name = document.createElement('span');
  name.className = 'job-name';
  const parts = [];
  if (job.day) parts.push(`${job.day} · #${job.ordinal}`);
  if (job.presetName) parts.push(job.presetName);
  parts.push(job.name || '');
  name.textContent = parts.filter(Boolean).join(' · ');
  li.append(name);

  const state = document.createElement('span');
  const status = job.status;
  state.className = 'job-state';
  if (status === 'sent') state.classList.add('ok');
  else if (status === 'failed') state.classList.add('err');
  else if (status === 'uncertain') state.classList.add('warn');
  state.textContent = shotThinkText(
    job.inputType === 'text' && status === 'uploading'
      ? '正在写入文字'
      : STATUS_LABELS[status] || status
  );
  li.append(state);

  if (job.url) {
    const link = document.createElement('a');
    link.className = 'job-link';
    link.textContent = shotThinkText('查看对话');
    link.href = job.url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    li.append(link);
  }

  if (isManualJob(job)) {
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'quiet sm';
    clear.textContent = shotThinkText(job.status === 'uncertain' ? '确认后清除' : '清除记录');
    clear.addEventListener('click', async () => {
      if (job.status === 'uncertain' && !confirm(shotThinkText('请先确认对应对话，清除后不会自动重发。'))) return;
      clear.disabled = true;
      const reply = await chrome.runtime.sendMessage({ type: 'clearJob', id: job.id, confirmed: true });
      if (!reply.ok) {
        $('notice').textContent = reply.error;
        clear.disabled = false;
      }
    });
    li.append(clear);
  }

  if (job.warning || job.error) {
    const note = document.createElement('span');
    note.className = 'job-note' + (job.error ? ' err' : '');
    note.textContent = job.warning || job.error;
    li.append(note);
  }

  return li;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function paintHistoryFilter() {
  for (const btn of $('historyFilterSeg')?.querySelectorAll('[data-filter]') || []) {
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === historyFilter));
  }
}

$('historyFilterSeg')?.addEventListener('click', event => {
  const btn = event.target.closest('[data-filter]');
  if (!btn) return;
  historyFilter = btn.dataset.filter;
  paintHistoryFilter();
  void render();
});

async function renderInlineDiagnostics() {
  const box = $('inlineDiag');
  if (!box) return;
  box.replaceChildren();
  const { lastCaptureError = null } = await chrome.storage.local.get('lastCaptureError');
  const addRow = (label, value, state = '') => {
    const div = document.createElement('div');
    div.className = 'row';
    const k = document.createElement('span');
    k.className = 'k';
    k.textContent = shotThinkText(label);
    const v = document.createElement('span');
    v.className = 'v' + (state ? ` ${state}` : '');
    v.textContent = value;
    div.append(k, v);
    box.append(div);
  };
  addRow('扩展版本', `v${chrome.runtime.getManifest().version}`, 'ok');
  addRow('扩展后台', shotThinkText('已运行'), 'ok');
  if (lastCaptureError) {
    addRow('最近一次失败', `${new Date(lastCaptureError.at).toLocaleString()} · ${lastCaptureError.message}`, 'err');
  } else {
    addRow('最近一次失败', shotThinkText('还没有失败的截图尝试'), 'ok');
  }
}

async function render() {
  const { jobs = [], queuePaused = false, namingLogs = [] } = await chrome.storage.local.get(['jobs', 'queuePaused', 'namingLogs']);
  const logList = $('namingLogs');
  logList.replaceChildren();
  for (const entry of [...namingLogs].reverse()) {
    const li = document.createElement('li');
    li.className = 'job';
    const details = [
      new Date(entry.time).toLocaleString(),
      entry.provider === 'gemini' ? 'Gemini' : 'GPT',
      entry.day,
      entry.ordinal ? `#${entry.ordinal}` : '',
      shotThinkText(entry.status),
      shotThinkText(entry.phase),
      entry.detail ? shotThinkText(entry.detail) : ''
    ];
    li.textContent = details.filter(Boolean).join(' · ');
    logList.append(li);
  }
  $('emptyNamingLogs').hidden = namingLogs.length > 0;

  const active = jobs.filter(job => !job.archived);
  const manual = active.filter(isManualJob);
  const visible = historyFilter === 'manual'
    ? manual
    : historyFilter === 'sent'
      ? active.filter(job => job.status === 'sent')
      : active;

  const badge = $('manualBadge');
  if (badge) {
    badge.hidden = manual.length === 0;
    badge.textContent = String(manual.length);
  }

  const list = $('jobs');
  list.replaceChildren();
  for (const job of [...visible].reverse()) list.append(jobRow(job));

  $('emptyHistory').hidden = visible.length > 0;

  const manualButton = $('manual');
  manualButton.hidden = !manual.length && historyFilter !== 'manual';
  manualButton.textContent = historyFilter === 'manual'
    ? shotThinkText('显示全部')
    : `${shotThinkText('人工处理')} (${manual.length})`;

  $('resume').hidden = !queuePaused;

  try {
    const usage = await chrome.runtime.sendMessage({ type: 'storageUsage' });
    if (usage?.ok) {
      $('usage').textContent = usage.count
        ? `${shotThinkText('本地图片')}: ${usage.count} · ${formatBytes(usage.bytes)}`
        : '';
    }
  } catch {}

  await renderInlineDiagnostics();
}

/* --------------------------------------------------------------- actions */

$('clearNamingLogs').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'clearNamingLogs' });
});

$('manual').addEventListener('click', () => {
  historyFilter = historyFilter === 'manual' ? 'all' : 'manual';
  paintHistoryFilter();
  void render();
});

$('clear').addEventListener('click', async () => {
  const reply = await chrome.runtime.sendMessage({ type: 'clear' });
  $('notice').textContent = reply.ok ? shotThinkText('已发送记录已清理。') : reply.error;
  void render();
});

$('verify').addEventListener('click', async () => {
  const reply = await chrome.runtime.sendMessage({ type: 'verify' });
  $('notice').textContent = reply.ok
    ? shotThinkText('检查不会重新发送。')
    : reply.error;
  void render();
});

$('resume').addEventListener('click', async () => {
  const reply = await chrome.runtime.sendMessage({ type: 'resume' });
  if (!reply.ok) $('notice').textContent = reply.error;
  void render();
});

$('diagnose').addEventListener('click', () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL('ui/diagnose.html') });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.jobs || changes.queuePaused || changes.namingLogs || changes.lastCaptureError)) {
    void render();
  }
  if (area === 'local' && changes.promptPresets) {
    void loadPresets();
  }
});

document.addEventListener('shotthink:language', async event => {
  void render();
  void loadShortcut();
  void loadPresets();
  if (!shotThinkIsDefaultRules($('rules').value)) return;
  const lang = event.detail;
  rulesLanguage = lang;
  paintRulesLanguage(lang);
  $('rules').value = shotThinkDefaultRulesFor(lang);
  await chrome.storage.local.set({ rules: $('rules').value, rulesLanguage: lang });
  $('rulesStatus').textContent = shotThinkText('规则已随界面语言更新。');
  setTimeout(() => { $('rulesStatus').textContent = ''; }, 2000);
});

/* ------------------------------------------------------------------- boot */

(async () => {
  $('version').textContent = `v${chrome.runtime.getManifest().version}`;
  await shotThinkLoadPrefs();
  await loadScale();
  await loadProviderAndModes();
  await loadShortcut();
  await loadRules();
  await loadPresets();
  await render();
})();
