/* Shared provider registry and routing helpers.
 *
 * Centralized adapter metadata keeps ChatGPT, Gemini, and any future web-AI
 * providers consistent across the queue, context menu, capture overlay, and
 * options page without duplicating URL or storage rules.
 */

const SHOTTHINK_PROVIDERS = Object.freeze({
  chatgpt: Object.freeze({
    id: 'chatgpt',
    label: 'GPT',
    displayName: 'ChatGPT',
    origin: 'https://chatgpt.com',
    home: 'https://chatgpt.com/',
    sender: 'src/sender.js',
    storageKey: 'days',
    accentColor: '#10A37F',
    uploadMethod: 'file_input',
    fastModeLabel: 'Instant / 即时',
    supportsDailyNaming: true,
    enabledByDefault: true
  }),
  gemini: Object.freeze({
    id: 'gemini',
    label: 'Gemini',
    displayName: 'Gemini',
    origin: 'https://gemini.google.com',
    home: 'https://gemini.google.com/app',
    sender: 'src/gemini-sender.js',
    storageKey: 'geminiDays',
    accentColor: '#4285F4',
    uploadMethod: 'paste_to_input',
    fastModeLabel: 'Fast / 快速',
    supportsDailyNaming: true,
    enabledByDefault: true
  })
});

const SHOTTHINK_PROVIDER_ORDER = Object.freeze(['chatgpt', 'gemini']);

function normalizeProvider(value) {
  return value === 'gemini' ? 'gemini' : 'chatgpt';
}

function providerInfo(value) {
  return SHOTTHINK_PROVIDERS[normalizeProvider(value)];
}

function providerLabel(value) {
  return providerInfo(value).label;
}

function providerDisplayName(value) {
  return providerInfo(value).displayName;
}

function providerSender(value) {
  return providerInfo(value).sender;
}

function providerHome(value) {
  return providerInfo(value).home;
}

function providerOrigin(value) {
  return providerInfo(value).origin;
}

function providerStorageKey(value) {
  return providerInfo(value).storageKey;
}

function providerAccentColor(value) {
  return providerInfo(value).accentColor;
}

function listSupportedProviders(defaultProvider = 'chatgpt') {
  const first = normalizeProvider(defaultProvider);
  const ordered = [first, ...SHOTTHINK_PROVIDER_ORDER.filter(id => id !== first)];
  return ordered.map(id => SHOTTHINK_PROVIDERS[id]);
}

function providerFromUrl(value) {
  try {
    const origin = new URL(String(value || '')).origin;
    if (origin === SHOTTHINK_PROVIDERS.gemini.origin) return 'gemini';
    if (origin === SHOTTHINK_PROVIDERS.chatgpt.origin) return 'chatgpt';
  } catch {}
  return '';
}

function isProviderOrigin(value, provider) {
  try { return new URL(String(value || '')).origin === providerOrigin(provider); }
  catch { return false; }
}

function isProviderConversationPath(pathname, provider) {
  if (provider === 'gemini') {
    // Gemini uses /app/<id>; some signed-in profiles include /u/0/.
    return /^\/(?:u\/\d+\/)?app\/[^/]+$/.test(pathname || '');
  }
  return /^\/c\/[^/]+$/.test(pathname || '');
}

function canonicalProviderTarget(value, provider) {
  provider = normalizeProvider(provider);
  try {
    const url = new URL(String(value || ''));
    if (url.origin !== providerOrigin(provider) || !isProviderConversationPath(url.pathname, provider)) return '';
    if (provider === 'chatgpt' && decodeURIComponent(url.href).includes('local-chatgpt:')) return '';
    return `${url.origin}${url.pathname}`;
  } catch {
    return '';
  }
}

function isProviderConversationUrl(value, provider) {
  return Boolean(canonicalProviderTarget(value, provider));
}

function isSupportedProviderOrigin(value) {
  const origin = typeof value === 'string' && value.startsWith('http')
    ? (() => { try { return new URL(value).origin; } catch { return ''; } })()
    : value;
  return Object.values(SHOTTHINK_PROVIDERS).some(item => item.origin === origin);
}

function stripProviderTitleSuffix(title = '') {
  return String(title || '')
    .replace(/^\[Cindy\]\s*/i, '')
    .replace(/\s*[|·—–-]\s*(?:Google Gemini|Gemini|ChatGPT)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}
