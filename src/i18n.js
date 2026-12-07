/* ShotThink UI language.
 *
 * Extension pages and the capture overlay use a stored preference, with the
 * browser language as the fallback. The browser locale is the same source for
 * the context-menu labels and the capture UI; the web page's own language is
 * not inspected.
 */

globalThis.shotThinkEnglish = {
  // Navigation & 2.0 layout
  '常规与快捷键': 'General & Shortcuts',
  '快捷提示词预设': 'Prompt Presets',
  'AI 平台与模式': 'AI & Fast Mode',
  '记录与诊断': 'Activity & Diagnostics',
  '外观与截图浮层': 'Appearance & Capture Overlay',
  '记住上次发送目标': 'Remember last destination',
  '开启后，下次截图默认选中上次使用过的对话；关闭时始终默认使用「当日对话」。':
    "When enabled, the next capture defaults to your last conversation; when off, it always defaults to Today's chat.",
  '快捷键': 'Shortcuts',
  '发送到最近活跃 AI': 'Send to active AI tab',
  '重复上次操作': 'Repeat last action',
  '支持网页右键截图、选中文字右键发送，或按快捷键快速启动。':
    'Right-click a webpage to capture, right-click selected text to send, or use keyboard shortcuts.',
  '默认分析规则': 'Default analysis instructions',
  '未选择快捷预设时，使用这里的默认规则。': 'Used whenever no quick prompt preset is selected.',
  '使用设置页中保存的默认规则': 'Use the default instructions saved in settings',
  '预设管理': 'Quick prompt presets',
  '新建预设': 'New preset',
  '恢复内置预设': 'Restore built-in presets',
  '已恢复内置预设。': 'Built-in presets restored.',
  '已保存预设。': 'Preset saved.',
  '已删除预设。': 'Preset deleted.',
  '请填写预设名称和提示词内容。': 'Enter both a preset name and prompt text.',
  '预设图标（可选）': 'Icon / Emoji (optional)',
  '预设名称': 'Preset name',
  '提示词内容': 'Prompt instructions',
  '例如：解释重点': 'e.g. Explain key points',
  '例如：请用 3 条要点快速解释核心内容…': 'e.g. Explain the key points in 3 concise bullets…',
  '编辑': 'Edit',
  '删除': 'Delete',
  '上移': 'Move up',
  '下移': 'Move down',
  '启用': 'Enabled',
  '还没有快捷预设。点击“新建预设”添加。': 'No prompt presets yet. Click "New preset" to add one.',
  '快捷预设会出现在截图工具栏和网页选中文字的右键菜单中，一键套用不同提问模板。':
    'Quick presets appear in the capture toolbar and the selected-text context menu for one-click templates.',
  '快捷回答模式': 'Fast response mode',
  '自动切回快速 / 即时模式': 'Auto-switch to Fast / Instant mode',
  '发送前自动将 ChatGPT 切回 Chat + Instant（避开 Work 和高思考），将 Gemini 切回 Fast / 快速模式，确保截图快捷提问响应迅速。':
    'Automatically switches ChatGPT to Chat + Instant (avoiding Work and heavy reasoning) and Gemini to Fast mode before sending.',
  '每日对话自动按日期命名': 'Auto-name daily chats by date',
  '首次向「当日对话」发送后，自动把对话标题重命名为当天日期（YYYY-MM-DD），方便按天归档查阅。':
    "Automatically renames today's chat to YYYY-MM-DD after the first send for easy daily archive.",
  '已接入平台': 'Supported AI web apps',
  '直接驱动你已登录的网页版账号，无需 API Key，不消耗额外接口额度。':
    'Drives your signed-in web sessions directly — no API key or per-token billing.',
  '文件上传 · Chat + Instant 保障 · 日期自动命名': 'File upload · Chat + Instant guard · Daily auto-naming',
  '剪贴板粘贴 · Fast 快速模式保障 · 日期自动命名': 'Direct paste · Fast mode guard · Daily auto-naming',
  '设置': 'Settings',
  '默认规则': 'Default rule',
  '提示词预设': 'Prompt preset',
  '选择提示词预设': 'Choose prompt preset',
  '切换目标对话': 'Switch destination',
  '正在读取历史对话…': 'Loading conversation history…',
  '没有其他可用对话': 'No other conversations found',
  '补一句问题（可选），例如：解释红框里的内容': 'Add a question (optional), e.g. Explain the red box',
  '最近活跃': 'Active tab',
  '重复上次': 'Repeat last',
  '请先在网页中选中要发送的文字。': 'Select some text on the webpage first.',
  '全部': 'All',
  '已发送': 'Sent',
  '展开重命名诊断日志（最近 200 条）': 'Show rename diagnostic logs (latest 200)',
  '打开独立诊断页': 'Open standalone diagnostics',

  // Rename diagnostics
  '重命名诊断记录': 'Rename diagnostics',
  '仅保存在本机，最多保留最近 200 条；不记录截图、选中文字或对话内容。':
    'Stored locally, with the latest 200 entries retained. Screenshots, selected text and conversation content are not recorded.',
  '还没有重命名诊断记录。': 'No rename diagnostics yet.',
  '清理诊断记录': 'Clear diagnostics',
  '准备页面': 'Preparing page',
  '核对已有标题': 'Checking existing title',
  '网页重命名': 'Renaming on page',
  '标题已是日期': 'Title already matches the date',
  '复核确认标题已是日期': 'Recheck confirmed the date title',

  // Product & settings
  'ShotThink：截图问 ChatGPT': 'ShotThink: Screenshot to ChatGPT',
  'ShotThink：网页截图问 AI': 'ShotThink: Screenshot to AI',
  'ShotThink 截图分析': 'ShotThink Screenshot Analysis',
  '每天一个聊天': 'One chat per day',
  '界面': 'Interface',
  '界面语言': 'Interface language',
  '主题': 'Theme',
  '浅色': 'Light',
  '深色': 'Dark',
  '跟随系统': 'Follow system',
  '工具栏大小': 'Toolbar size',
  '紧凑': 'Compact',
  '标准': 'Standard',
  '宽松': 'Roomy',
  '截图时工具栏上每个按钮的边长，对应 22 / 26 / 31 像素。默认 22，接近网页正文的行高。':
    'Edge length of each toolbar button during capture: 22, 26 or 31 pixels. The default is 22, close to body-text height.',
  '规则会随每张截图一起写入 ChatGPT 或 Gemini 对话，作为该条消息的分析要求。规则语言可以独立于界面语言；手动修改过规则后，切换界面语言不会覆盖你的内容。':
    'These instructions travel with every screenshot into the ChatGPT or Gemini conversation. Their language is independent of the interface language, and once you edit them a language switch will not overwrite your text.',
  '默认 AI': 'Default AI',
  '优先使用的 AI 平台': 'Preferred AI platform',
  '决定默认「当日对话」以及右键菜单和目标列表的优先排序；截图工具栏和右键菜单随时可切换另一个平台。':
    "Sets the default Today's chat and top order in menus; you can still switch platforms anytime.",
  '单个任务异常会转入人工处理，不会阻止后续截图。结果不确定时先查看对应对话，避免重复发送。后台聊天标签页请保持打开。':
    'A single failed task moves to manual review and does not block later captures. If delivery is uncertain, check the conversation before retrying. Keep the background chat tab open.',
  '检查不会重新发送，只确认消息是否已经出现在对话里。':
    'Checking never resends; it only confirms whether the message already appears in the conversation.',

  // Capture
  '框选要发送的区域': 'Select the area to send',
  '准备截图…': 'Preparing screenshot…',
  '截图失败，请刷新页面后重试。': 'Capture failed. Reload the page and try again.',
  '此页面无法截图。': 'This page cannot be captured.',
  '扩展自身的页面无法截图。请切换到普通网页后再试。':
    'Extension pages cannot be captured. Switch to a normal web page and try again.',
  '还没有权限访问这个标签页。请刷新页面，或先点一下页面再按快捷键。':
    'No access to this tab yet. Reload the page, or click on it before pressing the shortcut.',
  '页面正在滚动，请稍候。': 'The page is still scrolling. Please wait.',

  // Annotation
  '矩形': 'Rectangle',
  '椭圆': 'Ellipse',
  '箭头': 'Arrow',
  '画笔': 'Pen',
  '文字': 'Text',
  '马赛克': 'Mosaic',
  '撤销': 'Undo',
  '长截图': 'Long capture',
  '保存并复制': 'Save and copy',
  '发送给 AI': 'Send to AI',
  '发送给AI': 'Send to AI',
  '发送': 'Send',
  '当日对话': "Today's chat",
  '已打开的对话': 'Open conversations',
  '历史对话': 'Conversation history',
  '补一句问题（可选）': 'Add a question (optional)',
  '例如：解释红框里的内容': 'For example: Explain the highlighted content',
  '正在读取对话': 'Loading conversations',
  '没有可用的对话': 'No available conversations',
  '选择截图区域': 'Select an area to capture',
  '取消': 'Cancel',

  // Send history
  '发送记录': 'Send history',
  '还没有发送记录。截一张图开始。': 'No captures yet. Take one to get started.',
  '排队中': 'Queued',
  '准备日期聊天': 'Preparing daily chat',
  '上传截图': 'Uploading screenshot',
  '正在写入文字': 'Writing selected text',
  '正在确认发送': 'Confirming delivery',
  '已确认发送': 'Sent',
  '已转人工处理': 'Moved to manual review',
  '待人工核对，未自动重发': 'Manual check required; not resent',
  '人工处理': 'Manual review',
  '显示全部': 'Show all',
  '清除记录': 'Clear record',
  '确认后清除': 'Confirm and clear',
  '清理已发送记录': 'Clear sent records',
  '查看对话': 'Open chat',
  '发送失败，请到设置页查看记录。': 'Sending failed. Check the history in settings.',

  // Selected text
  '截图给 AI': 'Screenshot to AI',
  '浏览器选中文字': 'Selected browser text',
  '选中文字过长，请分段发送。': 'The selected text is too long. Send it in smaller sections.',

  // Guard rails
  '准备日期聊天超时，未上传截图，请重试。': 'Preparing the daily chat timed out; nothing was uploaded. Try again.',
  '发现已有草稿，已停止，避免覆盖。': 'Existing draft found. Sending stopped to preserve it.',
  '上一条回答尚未结束，任务已暂停，不会插入或打断回答。': 'Previous response has not finished. Task paused.',
  '找不到聊天输入框，请检查是否登录，或页面结构是否变化。': 'Could not find the chat composer. Check sign-in or page layout.',
  '没有确认到截图附件，已停止，防止只发送文字。': 'Image attachment not confirmed. Sending stopped.',
  '提交前无法确认 Chat 模式，已停止，未发送；请检查页面草稿。': 'Chat mode could not be confirmed before submission. Nothing was sent; check the draft.',
  '已尝试发送，但无法确认截图和规则入库。请查看标签页，不要重复发送。': 'Submission attempted but delivery could not be confirmed. Check the chat tab before retrying.',
  '发送结果未知。': 'Delivery is uncertain.',
  '发送进程中断，请查看对应标签页；不会自动重发。': 'Sending interrupted. Check the chat tab; nothing will be resent automatically.',
  '请先确认对应对话，清除后不会自动重发。': 'Check the conversation first. Clearing will not resend the screenshot.',
  '发送队列已满，请先清理完成记录。': 'Queue is full. Clear finished records first.',
  '页面跳转到登录或验证页，请在新标签页手动完成登录。': 'Complete sign-in or verification in the chat tab.',
  '页面加载超时，请检查网络及新标签页。': 'Page load timed out. Check your connection and the chat tab.',
  '需要在 ChatGPT 官方页面登录。': 'Sign in on the official ChatGPT page.',
  '需要在 Gemini 官方页面登录。': 'Sign in on the official Gemini page.',
  '请先在 Gemini 标签页登录。': 'Sign in to Gemini in its tab first.',
  'Gemini 页面提示：': 'Gemini page says: ',
  '选中的 Gemini 对话地址无效，未发送。': 'The selected Gemini conversation is invalid; nothing was sent.',
  '无法确认 Gemini 页面已加载，未发送。': 'Could not confirm that Gemini finished loading; nothing was sent.',
  '当前页面不是保存的 Gemini 对话，已停止。': 'The current page is not the saved Gemini conversation; sending stopped.',
  '当前不是空白 Gemini 对话，已停止，避免发错对话。': 'The current Gemini page is not blank; sending stopped to avoid the wrong conversation.',
  '找不到 Gemini 输入框，请检查是否登录或页面是否加载完成。': 'Could not find the Gemini composer. Check sign-in and page loading.',
  'Gemini 编辑器没有确认规则文字。': 'Gemini did not confirm the analysis rules in the editor.',
  '无法确认规则已写入 Gemini，已停止。': 'Could not confirm that the rules were written to Gemini; sending stopped.',
  'Gemini 图片上传未完成或发送按钮不可用，已停止。': 'Gemini image upload did not finish or its send button is unavailable; sending stopped.',
  'Gemini 发送内容未就绪，未发送。': 'The Gemini message was not ready; nothing was sent.',
  'Gemini 旧失败草稿未清空，已停止。': 'The old failed Gemini draft was not cleared; sending stopped.',
  'Gemini 网页未清空旧失败草稿，已停止。': 'Gemini did not clear the old failed draft; sending stopped.',
  '已尝试发送，但无法确认 Gemini 截图和规则已入库。请查看标签页，不要重复发送。': 'Submission was attempted, but Gemini did not confirm the screenshot and rules. Check the tab before retrying.',
  'Gemini 编辑器没有确认文字内容。': 'Gemini did not confirm the text in the editor.',
  '无法确认文字已写入 Gemini，已停止。': 'Could not confirm that the text was written to Gemini; sending stopped.',
  'Gemini 文字输入未完成或发送按钮不可用，已停止。': 'Gemini text entry did not finish or its send button is unavailable; sending stopped.',
  '已尝试发送，但无法确认 Gemini 文字和规则已入库。请查看标签页，不要重复发送。': 'Submission was attempted, but Gemini did not confirm the text and rules. Check the tab before retrying.',
  '日期标题或目标 Gemini 对话不匹配，未改名。': 'The date title or Gemini conversation does not match; it was not renamed.',
  '无法确认 Gemini 日期对话地址；请核对，不要重复发送。': 'Could not confirm the Gemini daily conversation; check it before retrying.',
  'Gemini 日期对话地址发生变化，请核对；未自动重发。': 'The Gemini daily conversation changed; check it before retrying. Nothing was resent.',
  'Gemini 标签页已关闭': 'The Gemini tab was closed',
  'Gemini 网页未确认标题。': 'Gemini did not confirm the title.',
  '选中的对话地址无效，未发送。': 'The selected conversation is invalid; nothing was sent.',
  '截图数据无效，未发送。': 'Invalid screenshot data; not sent.',
  '截图超过 50 MB，未发送。': 'Screenshot exceeds 50 MB; not sent.',
  '图片存储空间不足，请清理旧记录。': 'Image storage is full. Clear old records first.',
  '本地图片': 'Local images',

  // Options & Diagnostics
  '分析规则': 'Analysis instructions',
  '截图快捷键': 'Capture shortcut',
  '当前快捷键': 'Current shortcut',
  '修改': 'Change',
  '打开 Chrome 快捷键设置': 'Open Chrome shortcut settings',
  '快捷键由 Chrome 统一管理，扩展无法自己修改，所以这里会打开 Chrome 的设置页面。默认是 Alt+Shift+S；Ctrl+Shift+S 被 Chrome 的「网页另存为」占用，无法使用。':
    "Chrome manages shortcuts centrally and an extension cannot change its own, so this opens Chrome's settings page. The default is Alt+Shift+S; Ctrl+Shift+S is reserved by Chrome for \"Save page as\" and cannot be used.",
  '读取中…': 'Reading…',
  '恢复默认规则': 'Reset to default',
  '已恢复默认规则。': 'Default rules restored.',
  '规则已随界面语言更新。': 'Rules updated to match the interface language.',
  '规则语言已切换；已保留你修改过的规则。': 'Rule language switched; your edited rules were kept.',
  '保存': 'Save',
  '已保存。': 'Saved.',
  '已发送记录已清理。': 'Sent records cleared.',
  '检查不会重新发送。': 'Checking does not resend images.',
  '检查待核对消息': 'Check uncertain messages',
  '截图无法启动？': 'Capture will not start?',
  '恢复发送': 'Resume sending',
  '发送遇到问题': 'Troubleshooting',
  '不支持的请求。': 'Unsupported request.',
  'ShotThink 诊断': 'ShotThink Diagnostics',
  '截图无法启动时，先在这里看原因。这个页面只读取本扩展自己的状态，不读取网页内容。':
    "When a capture will not start, look here first. This page reads only the extension's own state, never page content.",
  '先试“刷新当前标签页”。如果这个标签页是在安装扩展之前打开的，扩展拿不到访问权限，刷新一次就好。':
    'Try "Reload this tab" first. If the tab was opened before the extension was installed, the extension has no access to it and a reload fixes that.',
  '确认当前标签页是普通网页（http:// 或 https://）。':
    'Make sure the current tab is an ordinary web page (http:// or https://).',
  'chrome://、扩展商店、PDF 查看器、about:、以及扩展自己的设置页都无法截图，这是浏览器限制。':
    "chrome://, the Web Store, the PDF viewer, about:, and the extension's own pages cannot be captured. That is a browser restriction.",
  '按 Alt+Shift+S 前先点一下页面，确保焦点在网页上而不是地址栏。':
    'Before pressing Alt+Shift+S, click on the page so focus is not in the address bar.',
  '如果仍然没有反应，打开 chrome://extensions/ 看 ShotThink 是否报错。':
    'If nothing happens, open chrome://extensions/ to see whether ShotThink reports an error.',
  '扩展状态': 'Extension status',
  '最近一次失败': 'Last failure',
  '扩展版本': 'Version',
  '扩展后台': 'Background worker',
  '已运行': 'Running',
  '当前标签页': 'Current tab',
  '可截图': 'Capturable',
  '否 — 浏览器禁止在此类页面注入脚本': 'No — the browser blocks scripts on this kind of page',
  '还没有失败的截图尝试': 'No failed capture yet',
  'activeTab 说明': 'About activeTab',
  '点图标或按快捷键时临时授权当前标签页，不会长期访问所有网站':
    'Grants the current tab when you click the icon or press the shortcut. No standing access to every site.',
  'Ctrl+Shift+S 被 Chrome 的“另存为”占用，可能不生效':
    'Ctrl+Shift+S is reserved by Chrome for "Save page as" and may not fire',
  '正在检查…': 'Checking…',
  '没有发现阻止截图的问题。如果点击仍然无反应，刷新标签页后再试。':
    'Nothing is blocking capture. If clicking still does nothing, reload the tab and try again.',
  '当前标签页无法截图。请切换到普通网页（http/https）后再试。':
    'This tab cannot be captured. Switch to a normal web page (http/https) and try again.',
  '已刷新。等页面加载完成后，点扩展图标或按 Alt+Shift+S 再试一次。':
    'Reloaded. Once the page finishes loading, click the icon or press Alt+Shift+S.',
  '截图快捷键没有绑定。点上面的链接设置一个（例如 Alt+Shift+S），或者直接点工具栏图标。':
    'The capture shortcut is not bound. Use the link above to set one (Alt+Shift+S, for example), or just click the toolbar icon.',
  '上次失败是因为扩展还没拿到这个标签页的访问权限。先点“刷新当前标签页”，加载完再点图标或按 Alt+Shift+S。':
    'The last attempt failed because the extension had no access to this tab yet. Click "Reload this tab", then use the icon or Alt+Shift+S once it has loaded.',
  '刷新当前标签页': 'Reload this tab',
  '无法读取': 'Could not read'
};

/* Resolved language for this context. */
globalThis.shotThinkLang = /^zh(?:[-_]|$)/i.test(
  (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage?.()) || 'en'
) ? 'zh' : 'en';

Object.defineProperty(globalThis, 'shotThinkChinese', {
  get: () => globalThis.shotThinkLang === 'zh',
  configurable: true
});

globalThis.shotThinkSetLanguage = lang => {
  globalThis.shotThinkLang = lang === 'en' ? 'en' : 'zh';
};

/* Short labels that must only ever match the whole string. */
const shotThinkExactOnly = {
  '开始': 'Started',
  '成功': 'Succeeded',
  '失败': 'Failed',
  '标签页': 'Tab',
  '是': 'Yes',
  '否': 'No',
  '权限': 'Permissions',
  '时间': 'Time',
  '原因': 'Reason',
  '提示': 'Note',
  '未绑定': 'Not bound',
  '去设置': 'Set it up',
  '无记录': 'No record'
};

function shotThinkTranslate(text, lang) {
  if (lang === 'zh' || typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (Object.hasOwn(shotThinkEnglish, trimmed)) return shotThinkEnglish[trimmed];
  if (Object.hasOwn(shotThinkExactOnly, trimmed)) return shotThinkExactOnly[trimmed];
  for (const [zh, en] of Object.entries(shotThinkEnglish).sort((a, b) => b[0].length - a[0].length)) {
    text = text.split(zh).join(en);
  }
  return text;
}

globalThis.shotThinkText = text => shotThinkTranslate(text, globalThis.shotThinkLang);
globalThis.shotThinkTextFor = (text, lang) => shotThinkTranslate(text, lang === 'zh' ? 'zh' : 'en');

const shotThinkSourceText = new WeakMap();
const shotThinkSourceAttr = new WeakMap();

globalThis.shotThinkLocalizePage = () => {
  document.documentElement.lang = globalThis.shotThinkLang === 'zh' ? 'zh-CN' : 'en';

  for (const element of document.querySelectorAll('[data-i18n]')) {
    if (element.closest('[data-no-i18n]')) continue;
    element.textContent = shotThinkText(element.getAttribute('data-i18n'));
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script,textarea,[data-no-i18n]')) continue;
    if (!shotThinkSourceText.has(node)) shotThinkSourceText.set(node, node.textContent);
    node.textContent = shotThinkText(shotThinkSourceText.get(node));
  }

  for (const element of document.querySelectorAll('[aria-label],[title],[placeholder]')) {
    if (element.closest('[data-no-i18n]')) continue;
    let saved = shotThinkSourceAttr.get(element);
    if (!saved) {
      saved = {};
      for (const attribute of ['aria-label', 'title', 'placeholder']) {
        const value = element.getAttribute(attribute);
        if (value) saved[attribute] = value;
      }
      shotThinkSourceAttr.set(element, saved);
    }
    for (const [attribute, source] of Object.entries(saved)) {
      element.setAttribute(attribute, shotThinkText(source));
    }
  }
};
