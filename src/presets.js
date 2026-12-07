/* ShotThink quick prompt presets.
 *
 * Keeps the user's existing `rules` setting as the default analysis rule while
 * providing reusable one-click prompt presets for both screenshots and selected
 * text. Users can edit, reorder, toggle, add, or remove presets in options.
 */

const SHOTTHINK_MAX_PRESETS = 20;
const SHOTTHINK_MAX_PRESET_NAME = 40;
const SHOTTHINK_MAX_PRESET_PROMPT = 3000;

globalThis.shotThinkBuiltinPresets = {
  zh: [
    {
      id: 'preset-explain',
      emoji: '💡',
      name: '解释重点',
      prompt: '请快速解释这段内容的核心含义，用 3 条以内要点概括，先给结论再补关键背景，避免冗长铺垫。',
      enabled: true,
      order: 0
    },
    {
      id: 'preset-data',
      emoji: '📊',
      name: '提炼数据与结论',
      prompt: '请提取图/文中的关键数字、指标变化与对比关系；核对逻辑是否自洽，并给出可执行的结论。',
      enabled: true,
      order: 1
    },
    {
      id: 'preset-translate',
      emoji: '🌐',
      name: '翻译并总结',
      prompt: '请将核心内容准确翻译成自然流畅的简体中文，并用一句话总结作者真正想表达的结论。',
      enabled: true,
      order: 2
    },
    {
      id: 'preset-critique',
      emoji: '🔍',
      name: '找问题与漏洞',
      prompt: '请批判性审视内容：指出其中的事实存疑点、逻辑漏洞、隐含前提或潜在风险，区分确定事实与待核实项。',
      enabled: true,
      order: 3
    }
  ],
  en: [
    {
      id: 'preset-explain',
      emoji: '💡',
      name: 'Explain key points',
      prompt: 'Explain the core meaning quickly in up to 3 concise bullets. Lead with the conclusion and skip filler.',
      enabled: true,
      order: 0
    },
    {
      id: 'preset-data',
      emoji: '📊',
      name: 'Extract data & takeaways',
      prompt: 'Extract the key figures, trends, and comparisons; check whether the numbers and logic hold up, then give a practical takeaway.',
      enabled: true,
      order: 1
    },
    {
      id: 'preset-translate',
      emoji: '🌐',
      name: 'Translate & summarize',
      prompt: 'Translate the key content into clear English and summarize the main point in one sentence.',
      enabled: true,
      order: 2
    },
    {
      id: 'preset-critique',
      emoji: '🔍',
      name: 'Spot issues & gaps',
      prompt: 'Critically review the content: flag questionable claims, logic gaps, hidden assumptions, or risks, separating facts from items to verify.',
      enabled: true,
      order: 3
    }
  ]
};

globalThis.shotThinkDefaultPresetsFor = lang =>
  (globalThis.shotThinkBuiltinPresets[lang === 'en' ? 'en' : 'zh'] || globalThis.shotThinkBuiltinPresets.zh)
    .map((item, index) => ({ ...item, order: index }));

globalThis.shotThinkNormalizePresets = (list, lang = 'zh') => {
  if (!Array.isArray(list)) return globalThis.shotThinkDefaultPresetsFor(lang);
  const seen = new Set();
  const normalized = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const name = String(raw.name || '').replace(/\s+/g, ' ').trim().slice(0, SHOTTHINK_MAX_PRESET_NAME);
    const prompt = String(raw.prompt || '').trim().slice(0, SHOTTHINK_MAX_PRESET_PROMPT);
    if (!name || !prompt) continue;
    let id = String(raw.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (!id || seen.has(id)) id = `preset-${normalized.length + 1}`;
    seen.add(id);
    const emoji = String(raw.emoji || '').trim().slice(0, 6);
    normalized.push({
      id,
      emoji,
      name,
      prompt,
      enabled: raw.enabled !== false,
      order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : normalized.length
    });
    if (normalized.length >= SHOTTHINK_MAX_PRESETS) break;
  }
  return normalized
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({ ...item, order: index }));
};

globalThis.shotThinkPresetLabel = preset => {
  if (!preset) return '';
  return preset.emoji ? `${preset.emoji} ${preset.name}` : preset.name;
};

globalThis.shotThinkComposeRules = ({ baseRules = '', preset = null, question = '', language = 'zh' } = {}) => {
  const core = String(preset?.prompt || baseRules || '').trim();
  const extra = String(question || '').trim();
  if (!extra) return core;
  const heading = language === 'zh'
    ? '本次截图的问题（请优先回答）：'
    : 'Question for this screenshot (answer this first):';
  return core ? `${core}\n\n${heading}\n${extra}` : `${heading}\n${extra}`;
};
