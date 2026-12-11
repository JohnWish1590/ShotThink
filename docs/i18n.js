/* ShotThink landing page i18n and interactive workbench controls.
 *
 * Language resolution order: stored choice, ?lang= query, browser language, then English.
 */
(() => {
  const I18N = {
    en: {
      'meta.title': 'ShotThink: Capture any page, ask your AI in fast mode',
      'meta.desc': 'Free Chrome extension for region capture, annotation, prompt presets, and one-click delivery to your signed-in ChatGPT or Gemini fast-mode chat. Zero API keys.',
      'nav.workflow': 'Workflow',
      'nav.presets': 'Presets',
      'nav.capabilities': 'Capabilities',
      'nav.safety': 'Safety',
      'nav.install': 'Install',
      'nav.installCta': 'Add to Chrome',
      'nav.lang': '中文',
      'nav.langAria': '切换到中文',

      'hero.h1': 'Capture any page, ask your AI in fast mode.',
      'hero.lead': 'Annotate a browser region or right-click selected text, apply a quick prompt preset, and send straight to your signed-in ChatGPT or Gemini chat with zero API keys.',
      'hero.cta': 'Add to Chrome',
      'hero.note': 'Free and MIT licensed for Chrome, Edge, and Brave. Version 2.0.6.',
      'hero.alt': 'ShotThink workflow animation showing region capture, annotation, prompt preset selection, and direct fast-mode delivery to ChatGPT and Gemini',

      'stage.caption': 'ShotThink 2.0 workflow: capture, annotate, route in fast mode',
      'stage.tabGif': 'Animated workflow',
      'stage.tabSim': 'Interactive preview',

      'sim.chartTitle': 'Q4 Revenue & Margin Summary ($4.8B, +38%)',
      'sim.providerLabel': 'Target AI conversation',
      'sim.presetLabel': 'Quick prompt preset',

      'preset.explain.short': 'Explain',
      'preset.explain.name': 'Explain key points',
      'preset.explain.body': 'Summarize the core claim in plain language first, separate verified facts from assumptions, and highlight the practical takeaway.',
      'preset.explain.note': 'Available in both the floating capture toolbar and the live-synced browser right-click menu.',

      'preset.data.short': 'Key data',
      'preset.data.name': 'Extract data',
      'preset.data.body': 'Extract key numbers, YoY changes, and primary conclusions in a concise breakdown, flagging any missing baseline or calculation error.',
      'preset.data.note': 'Ideal for earnings charts, financial tables, metrics dashboards, and research screenshots.',

      'preset.translate.short': 'Translate',
      'preset.translate.name': 'Translate & summarize',
      'preset.translate.body': 'Translate into clear, natural prose first, then add three concise bullet points capturing the core thesis and action items.',
      'preset.translate.note': 'Works equally well on annotated page regions and right-clicked text selections.',

      'preset.gaps.short': 'Find gaps',
      'preset.gaps.name': 'Find gaps',
      'preset.gaps.body': 'Audit the argument for hidden assumptions, logical leaps, missing counterfactuals, and claims that need primary-source verification.',
      'preset.gaps.note': 'You can edit, reorder, enable, or create custom prompt presets in Settings.',

      'workflow.h2': 'Zero API keys, straight into your signed-in tabs',
      'workflow.p1': 'ShotThink never proxies your screenshots through an external server and never asks for an API key. It drives the official ChatGPT or Gemini web tab you are already signed in to.',
      'workflow.p2': 'Every send uses <strong>whatever your existing account already includes</strong>, switches out of slow deep-thinking or work modes automatically, and reuses the open tab in your current window instead of spawning tab clutter.',
      'workflow.gptMode': 'Chat + Instant enforced',
      'workflow.gptDesc': 'Switches back to Chat and Instant mode (including the 6.2 effort slider) before sending, attaches screenshots or selected text with your preset, and automatically names each day\'s chat YYYY-MM-DD.',
      'workflow.gemMode': 'Auto mode enforced',
      'workflow.gemDesc': 'Clears active Canvas or Deep Research tools, switches back to Auto (or legacy Fast) mode, waits for the first answer to settle, and keeps a separate daily dated conversation alongside ChatGPT.',
      'workflow.reuseName': 'Same-window tab reuse',
      'workflow.reuseMode': 'Deduplicated daily targets',
      'workflow.reuseDesc': 'Reuses your existing daily conversation or blank home tab in the same window, and deduplicates today\'s open daily tabs so menus stay clean.',

      'presets.h2': 'Prompt presets and instant keyboard flow',
      'presets.intro': 'Stop retyping the same instructions on every chart or paragraph. Pick a preset in the capture toolbar or right-click menu, or customize your own templates in Settings.',

      'keys.captureTitle': 'Capture visible region',
      'keys.captureNote': 'Opens the Shadow DOM overlay and annotation bar',
      'keys.activeTitle': 'Send selection to latest AI tab',
      'keys.activeNote': 'Routes selected text to your most recently used AI chat',
      'keys.repeatTitle': 'Repeat last target and preset',
      'keys.repeatNote': 'Replays your last AI destination and prompt template',

      'cap.h2': 'Built for precision capture and everyday speed',
      'cap.intro': 'Every capture control stays out of the page\'s CSS, respects high-DPI scaling, and keeps your conversation history organized by date.',
      'cap.f1h': 'Shadow DOM isolated capture',
      'cap.f1p': 'Animated marching-ants selection rendered inside a Shadow DOM host so aggressive site stylesheets never warp the toolbar or handles, accurate at 125% and 150% scaling.',
      'cap.f2h': 'Six annotation tools with live-wrap text',
      'cap.f2p': 'Rectangle, ellipse, arrow, pen, mosaic, and WYSIWYG text that opens at your cursor, wraps cleanly at the crop edge, and remembers your color and size.',
      'cap.f3h': 'Sticky-header-free long capture',
      'cap.f3p': 'Scrolls and stitches full pages by exact scroll position while temporarily hiding sticky headers, preserving accurate annotation coordinates even on scaled previews.',
      'cap.f4h': 'Split-button target switcher',
      'cap.f4p': 'Click the amber primary button to send immediately to your default destination, or open its dropdown to pick any open ChatGPT or Gemini conversation.',
      'cap.f5h': 'One dated conversation per day',
      'cap.f5p': 'Groups the day\'s captures and text snippets into a numbered YYYY-MM-DD thread per provider, automatically verifying the title after the first AI reply completes.',
      'cap.f6h': 'Four-section settings and diagnostics',
      'cap.f6p': 'Manage shortcuts, prompt presets, AI fast-mode preferences, IndexedDB image storage, and 200-entry naming logs from one clean sidebar settings hub.',

      'safety.h2': 'Delivery guards that never guess',
      'safety.intro': 'Automating live web apps requires strict safety rules. ShotThink treats uncertain outcomes conservatively so your chats stay clean.',
      'safety.g1h': 'Uncertain sends never auto-retry',
      'safety.g1p': 'If a page changes mid-send and receipt cannot be confirmed, the job is marked for your review rather than posting duplicate screenshots into your chat.',
      'safety.g2h': 'Existing drafts stay untouched',
      'safety.g2p': 'Before writing a prompt or pasting an image, ShotThink checks the composer. If you already typed a draft, it pauses cleanly and tells you.',
      'safety.g3h': 'Active AI replies are never interrupted',
      'safety.g3p': 'When ChatGPT or Gemini is still streaming a response, the local queue waits until generation completes before submitting the next item or renaming.',
      'safety.g4h': 'Clear feedback on restricted pages',
      'safety.g4p': 'Chrome internal pages, Web Store listings, and extension tabs are detected before injection so errors surface clearly on the toolbar badge instead of failing silently.',

      'perm.h2': 'Minimal, transparent permissions',
      'perm.intro': 'No broad all-sites permission, no debugger attachment, no cookie reads, and no remote backend.',
      'perm.th1': 'Permission',
      'perm.th2': 'Exact purpose',
      'perm.r1': 'Access only the tab you explicitly capture via click, context menu, or shortcut. Never standing access across browsing.',
      'perm.r2': 'Inject the capture overlay on the active tab and insert your prompt or image inside ChatGPT or Gemini.',
      'perm.r3': 'Store your prompt presets, daily conversation map, settings, and queue state locally; screenshots live in local IndexedDB.',
      'perm.r4': 'Provide live-synced right-click menus for page capture and sending selected text with presets.',
      'perm.r5': 'Reconcile interrupted queue jobs cleanly without duplicate delivery.',
      'perm.r6': 'Reuse your signed-in ChatGPT or Gemini tab, enforce fast mode, submit your content, and apply daily date titles.',
      'perm.privacy': 'All processing happens inside your browser. Screenshots go directly from your tab to your signed-in ChatGPT or Gemini page and nowhere else.',

      'install.h2': 'Install in under a minute',
      'install.intro': 'Install directly from the Chrome Web Store, or load the unpacked extension folder from GitHub if you prefer testing the latest commit locally.',
      'install.cta': 'Install from Chrome Web Store',
      'install.source': 'Browse source code and unpacked guide on GitHub',
      'install.s1h': 'Add ShotThink to Chrome, Edge, or Brave',
      'install.s1p': 'Install from the Chrome Web Store, or enable Developer mode at chrome://extensions and load the chrome-extension folder.',
      'install.s2h': 'Sign in to ChatGPT or Gemini',
      'install.s2p': 'Keep your normal web login in the same browser profile. ShotThink never reads or stores your credentials.',
      'install.s3h': 'Press Alt+Shift+S or right-click selected text',
      'install.s3p': 'Crop, mark up, pick a prompt preset, and send straight into today\'s fast-mode conversation.',

      'faq.h2': 'Frequently asked questions',
      'faq.q1h': 'Does ShotThink work with free ChatGPT and Gemini accounts?',
      'faq.q1p': 'Yes. It operates inside whatever web account you are already signed in to. If the official ChatGPT or Gemini web page works in your browser, ShotThink works with it.',
      'faq.q2h': 'Are my screenshots or selected text sent to a third-party server?',
      'faq.q2p': 'No. There is no developer server or analytics relay. Data moves directly inside your browser from the page you captured to your own ChatGPT or Gemini tab.',
      'faq.q3h': 'Why does it switch ChatGPT and Gemini back to fast mode?',
      'faq.q3p': 'Quick screenshot questions work best with immediate replies rather than multi-minute reasoning or Work/Deep Research modes. You can toggle this preference anytime in Settings.',
      'faq.q4h': 'Need to capture desktop apps outside the browser?',
      'faq.q4p': 'Browser extensions only see web tabs. For whole-desktop capture, floating desktop pins, and system-wide translation on Windows, check out Mouse4 by the same author.',
      'faq.q5h': 'What if ChatGPT or Gemini changes its page layout?',
      'faq.q5p': 'ShotThink pauses cleanly and shows the exact reason in its diagnostics panel instead of blindly retrying or losing your capture, allowing quick selector updates.',

      'footer.tag': 'ShotThink · Capture, annotate, ask in fast mode.',
      'footer.store': 'Chrome Web Store',
      'footer.privacy': 'Privacy Policy',
      'footer.changelog': 'Changelog',
      'footer.license': 'MIT License'
    },
    zh: {
      'meta.title': 'ShotThink：网页框选即问 AI，直连你的快速对话',
      'meta.desc': '免费开源的 Chrome 插件：框选网页标注或右键选中文字，一键套用快捷提示词，直发你已登录的 ChatGPT 或 Gemini 快速模式对话，无需 API Key。',
      'nav.workflow': '工作原理',
      'nav.presets': '快捷预设',
      'nav.capabilities': '核心能力',
      'nav.safety': '安全护栏',
      'nav.install': '安装',
      'nav.installCta': '安装扩展',
      'nav.lang': 'EN',
      'nav.langAria': 'Switch to English',

      'hero.h1': '框选网页即问 AI，快速模式直达。',
      'hero.lead': '在任意网页框选标注或右键选中文字，一键套用快捷提示词，直接发往你已登录的 ChatGPT 或 Gemini 快速模式对话，无需 API Key。',
      'hero.cta': '前往 Chrome 商店安装',
      'hero.note': '免费开源（MIT 协议），支持 Chrome、Edge 与 Brave。当前版本 v2.0.6。',
      'hero.alt': 'ShotThink 工作流演示动图：框选网页图表、标注重点、套用快捷提示词并直发至已登录的 ChatGPT 或 Gemini 当日对话',

      'stage.caption': 'ShotThink 2.0 完整流程：框选标注、套用预设、快速模式直达',
      'stage.tabGif': '宣传动图',
      'stage.tabSim': '交互预览',

      'sim.chartTitle': '2026 Q4 云服务营收与毛利摘要 ($4.8B, +38%)',
      'sim.providerLabel': '目标 AI 对话',
      'sim.presetLabel': '快捷提示词预设',

      'preset.explain.short': '解释重点',
      'preset.explain.name': '解释重点',
      'preset.explain.body': '先用大白话概括核心观点，区分已确认的事实与推测，并给出对工作或阅读最有用的结论。',
      'preset.explain.note': '截图悬浮工具栏与浏览器右键菜单均可一键套用，无需反复打字。',

      'preset.data.short': '提炼数据',
      'preset.data.name': '提炼数据与结论',
      'preset.data.body': '提取核心数据、同比变化与关键结论并结构化列出，重点检查数字口径与缺失基数，不编造信息。',
      'preset.data.note': '适合财报图表、数据看板、研报截图与多维度指标对比。',

      'preset.translate.short': '翻译总结',
      'preset.translate.name': '翻译并总结',
      'preset.translate.body': '先准确翻译成自然流畅的中文，再用 3 条精炼要点提炼核心论点与后续行动建议。',
      'preset.translate.note': '同时支持网页截图区域与右键选中段落，一步到位。',

      'preset.gaps.short': '找漏洞',
      'preset.gaps.name': '找问题与漏洞',
      'preset.gaps.body': '从逻辑严密性出发，指出隐含前提、论证跳跃、数据盲区以及需要交叉核实的原始出处。',
      'preset.gaps.note': '你可以在设置中心自由编辑、排序、开关或新增专属提示词模板。',

      'workflow.h2': '零 API Key，直接驱动你已登录的网页会话',
      'workflow.p1': 'ShotThink 不经过任何第三方中转服务器，也不用申请 API Key。它直接操作你在浏览器里已经登录好的官方 ChatGPT 或 Gemini 页面。',
      'workflow.p2': '你原有账号里<strong>包含什么额度，它就用什么额度</strong>；发送前自动切回快速模式，避开耗时的深度思考与工作模式，并复用当前窗口已有标签页，不乱开新标签。',
      'workflow.gptMode': '自动切回 Chat + Instant',
      'workflow.gptDesc': '发送前自动切回 Chat 对话与 Instant 即时模式（适配 6.2 思考强度滑块），带上截图或选中文字及预设规则，每天自动归档并命名为 YYYY-MM-DD。',
      'workflow.gemMode': '自动切回 Auto 自动模式',
      'workflow.gemDesc': '自动关闭残留的 Canvas 或深度研究工具，切回 Auto（自动）模式（兼容旧版快速模式），等首轮回答落稳后再按日期命名，与 ChatGPT 各自独立归档。',
      'workflow.reuseName': '同窗口标签页复用',
      'workflow.reuseMode': '当日对话智能去重',
      'workflow.reuseDesc': '优先复用同一窗口内已打开的当日对话或空白首页，并自动把当日对话从右键和下拉重复列表中去重，菜单始终清爽。',

      'presets.h2': '快捷提示词预设与三组高频快捷键',
      'presets.intro': '高频提问不必次次重打。截图悬浮栏和右键菜单都内置快捷提示词，也能在设置中心按你的工作流自定义模板。',

      'keys.captureTitle': '框选网页截图并标注',
      'keys.captureNote': '呼出 Shadow DOM 隔离取景框与悬浮工具栏',
      'keys.activeTitle': '选中文字发往最近活跃 AI',
      'keys.activeNote': '一键把选中的段落发到最近用过的 AI 对话',
      'keys.repeatTitle': '重复上次目标与预设',
      'keys.repeatNote': '沿用上一次的 AI 平台、目标对话与提示词模板',

      'cap.h2': '为精准截图与高频追问打磨的细节',
      'cap.intro': '所有取景与标注控件都与网页样式彻底隔离，适配 Windows 高分屏缩放，并把每天的提问按日期沉淀下来。',
      'cap.f1h': 'Shadow DOM 隔离取景框',
      'cap.f1p': '黑白动态蚂蚁线与悬浮工具栏运行在独立 Shadow DOM 中，不会被复杂网页的 CSS 破坏布局，在 125% / 150% 缩放下依然像素对齐。',
      'cap.f2h': '6 种标注工具与所见即所得文字',
      'cap.f2p': '矩形、椭圆、箭头、画笔、马赛克与文字标注均支持撤销；文字框在鼠标处弹出、到选区边缘自动折行，自动记住上次颜色与字号。',
      'cap.f3h': '自动去粘性页头的长截图',
      'cap.f3p': '按精确滚动位置拼接整页长图，拼接期间临时隐藏粘性导航栏避免重复遮挡，缩放预览后标注坐标依然精准。',
      'cap.f4h': '琥珀金 Split Button 目标切换',
      'cap.f4p': '点主按钮立刻直发当前默认目标；点右侧下拉箭头即可切换 ChatGPT / Gemini 当日对话或任意已打开历史对话。',
      'cap.f5h': '一天一个日期对话，自动校验标题',
      'cap.f5p': '当天的截图与选中文字按序号汇入对应平台的 YYYY-MM-DD 对话，并在首轮回答完成后自动确认日期命名不被覆盖。',
      'cap.f6h': '四板块侧栏设置与诊断中心',
      'cap.f6p': '集中管理快捷键、快捷提示词预设、AI 快速模式策略、本地 IndexedDB 图片占用以及 200 条重命名诊断日志。',

      'safety.h2': '宁可停下来告诉你，也绝不替你乱发',
      'safety.intro': '操作真实网页离不开严格的防呆护栏。ShotThink 在关键节点都采取保守确认策略，保证你的对话干净可控。',
      'safety.g1h': '结果不明确绝不盲目重发',
      'safety.g1p': '若发送途中页面异常导致无法确认入库，任务会标记为待核对，避免在你的对话里刷出重复截图。',
      'safety.g2h': '已有草稿绝不覆盖',
      'safety.g2p': '写入提示词或粘贴图片前先检查输入框；若发现你自己写了未发草稿，会立即暂停并提醒，绝不清空你的内容。',
      'safety.g3h': '正在生成的回答绝不打断',
      'safety.g3p': '当 ChatGPT 或 Gemini 仍在流式输出时，本地队列会自动等待当前回答彻底完成后，再发下一条或执行日期重命名。',
      'safety.g4h': '受限页面提前识别并可见提示',
      'safety.g4p': '遇到 chrome://、应用商店或扩展自身页面会在注入前拦截，并在扩展图标徽章与通知中给出明确说明，不静默失败。',

      'perm.h2': '最小化且完全透明的权限清单',
      'perm.intro': '不申请全站通配权限，不挂载 debugger，不读取 Cookie，也没有任何开发者后端服务器。',
      'perm.th1': '权限项',
      'perm.th2': '唯一用途说明',
      'perm.r1': '仅在你主动点击扩展、右键或按快捷键截图时访问当前标签页，不具备常驻全网读取权限。',
      'perm.r2': '在当前网页注入截图与标注浮层，并在 ChatGPT / Gemini 页面协助写入提示词与图片。',
      'perm.r3': '在本地保存提示词预设、当日对话映射、设置与队列状态；待发截图本体存于本地 IndexedDB。',
      'perm.r4': '提供实时同步的右键菜单，用于网页截图与带快捷预设发送选中文字。',
      'perm.r5': '在发送中断后检查并恢复队列状态，避免任务卡死或重复发送。',
      'perm.r6': '复用已登录的 ChatGPT 或 Gemini 标签页，切回快速模式、发送内容并按日期重命名。',
      'perm.privacy': '所有处理全部在你的浏览器本地完成。截图与选中文字只从当前网页发往你自己登录的 ChatGPT 或 Gemini，绝不经过第三方。',

      'install.h2': '一分钟装好就能用',
      'install.intro': '推荐直接从 Chrome 应用商店一键安装；如果想体验最新提交，也可以从 GitHub 下载后加载 chrome-extension 本地目录。',
      'install.cta': '前往 Chrome 应用商店安装',
      'install.source': '前往 GitHub 查看源码与本地加载指南',
      'install.s1h': '安装到 Chrome、Edge 或 Brave',
      'install.s1p': '在 Chrome 应用商店直接添加，或在 chrome://extensions 开启「开发者模式」后加载 chrome-extension 目录。',
      'install.s2h': '登录 ChatGPT 或 Gemini',
      'install.s2p': '在同一个浏览器配置文件里保持网页版登录即可，ShotThink 不会读取或保存你的账号密码。',
      'install.s3h': '按 Alt+Shift+S 截图或右键选中文字',
      'install.s3p': '框选重点、画上标注、选好快捷提示词，一键送进今天的快速模式对话。',

      'faq.h2': '常见问题',
      'faq.q1h': '免费版 ChatGPT 或 Gemini 账号能用吗？',
      'faq.q1p': '可以。ShotThink 直接使用你在浏览器里登录的网页会话，只要官网页面能正常对话，插件就能正常工作。',
      'faq.q2h': '截图和选中文字会上传到作者的服务器吗？',
      'faq.q2p': '不会。这个插件没有后端服务器，也没有统计埋点，数据只从你的网页流向你自己的 ChatGPT 或 Gemini 标签页。',
      'faq.q3h': '为什么要自动把 ChatGPT 和 Gemini 切回快速模式？',
      'faq.q3p': '看图和段落速问最看重即时反馈，避免误停留在耗时的深度思考、Work 或 Deep Research 模式。如果你偏好保持原模式，随时可以在设置里关闭。',
      'faq.q4h': '如果要截取微信、Excel 等浏览器之外的桌面窗口怎么办？',
      'faq.q4p': '浏览器插件受权限限制只能捕获网页标签。需要全桌面截图、桌面置顶贴图与系统级划词翻译，可以使用同一作者做的 Windows 工具 Mouse4。',
      'faq.q5h': '如果 ChatGPT 或 Gemini 官网改版导致发送失败怎么办？',
      'faq.q5p': 'ShotThink 会安全暂停并在设置中心的诊断日志里展示具体原因，不会盲目重发或丢图，便于快速适配更新。',

      'footer.tag': 'ShotThink · 框选标注，一键直连快速模式 AI。',
      'footer.store': 'Chrome 应用商店',
      'footer.privacy': '隐私政策',
      'footer.changelog': '更新日志',
      'footer.license': 'MIT 开源协议'
    }
  };

  const SIM_ROUTES = {
    en: {
      chatgpt: {
        cta: 'ChatGPT · Daily ▾',
        meta: 'Auto-switches to Chat + Instant, reuses same-window tab, archives under 2026-12-07.'
      },
      gemini: {
        cta: 'Gemini · Daily ▾',
        meta: 'Clears special tools, switches to Auto mode, waits for reply settle, names chat 2026-12-11.'
      }
    },
    zh: {
      chatgpt: {
        cta: 'ChatGPT · 当日对话 ▾',
        meta: '自动切回 Chat + Instant 快速模式，复用同窗口标签页，归档至 2026-12-07。'
      },
      gemini: {
        cta: 'Gemini · 当日对话 ▾',
        meta: '清除深度研究/画布状态，自动切回 Auto 模式，首轮回答完成后稳妥命名为 2026-12-11。'
      }
    }
  };

  const state = {
    lang: 'en',
    simProvider: 'chatgpt',
    simPreset: 'data',
    workbenchPreset: 'explain'
  };

  function resolveInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('lang');
      if (q === 'zh' || q === 'en') return q;
      const saved = localStorage.getItem('shotthink-site-lang');
      if (saved === 'zh' || saved === 'en') return saved;
    } catch {}
    const browserLang = (navigator.language || '').toLowerCase();
    return browserLang.startsWith('zh') ? 'zh' : 'en';
  }

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || '';
  }

  function renderWorkbench() {
    const k = state.workbenchPreset;
    const titleEl = document.getElementById('preset-panel-title');
    const bodyEl = document.getElementById('preset-panel-body');
    const noteEl = document.getElementById('preset-panel-note');
    if (titleEl) titleEl.textContent = t(`preset.${k}.name`);
    if (bodyEl) bodyEl.textContent = t(`preset.${k}.body`);
    if (noteEl) noteEl.textContent = t(`preset.${k}.note`);
    document.querySelectorAll('[data-preset-tab]').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.presetTab === k));
    });
  }

  function renderSimulator() {
    const route = SIM_ROUTES[state.lang][state.simProvider];
    const presetPrefix = state.lang === 'zh' ? '预设：' : 'Preset: ';
    const toolbarPreset = document.getElementById('sim-toolbar-preset');
    const toolbarTarget = document.getElementById('sim-toolbar-target');
    const routeMeta = document.getElementById('sim-route-meta');
    const routePrompt = document.getElementById('sim-route-prompt');
    if (toolbarPreset) toolbarPreset.textContent = presetPrefix + t(`preset.${state.simPreset}.name`);
    if (toolbarTarget) toolbarTarget.textContent = route.cta;
    if (routeMeta) routeMeta.textContent = route.meta;
    if (routePrompt) routePrompt.textContent = t(`preset.${state.simPreset}.body`);

    document.querySelectorAll('[data-sim-provider]').forEach(btn => {
      const active = btn.dataset.simProvider === state.simProvider;
      btn.setAttribute('aria-checked', String(active));
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('[data-sim-preset]').forEach(btn => {
      const active = btn.dataset.simPreset === state.simPreset;
      btn.setAttribute('aria-checked', String(active));
      btn.setAttribute('aria-selected', String(active));
    });
  }

  function applyLanguage(lang) {
    state.lang = lang === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('meta.title');
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', t('meta.desc'));

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const value = t(key);
      if (!value) return;
      if (value.includes('<strong>')) {
        el.innerHTML = value;
      } else {
        el.textContent = value;
      }
    });

    const toggle = document.getElementById('lang-toggle');
    if (toggle) {
      toggle.textContent = t('nav.lang');
      toggle.setAttribute('aria-label', t('nav.langAria'));
    }

    const demoGif = document.getElementById('demo-gif');
    if (demoGif) {
      demoGif.src = state.lang === 'zh' ? 'demo.gif' : 'demo-en.gif';
      demoGif.alt = t('hero.alt');
    }

    renderWorkbench();
    renderSimulator();
  }

  // Header scroll elevation
  const header = document.getElementById('site-header');
  function syncHeaderScroll() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 16);
  }
  window.addEventListener('scroll', syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  // Language toggle
  const langToggle = document.getElementById('lang-toggle');
  if (langToggle) {
    langToggle.addEventListener('click', () => {
      const next = state.lang === 'zh' ? 'en' : 'zh';
      try { localStorage.setItem('shotthink-site-lang', next); } catch {}
      applyLanguage(next);
    });
  }

  // Stage mode toggle (GIF vs Interactive Preview)
  const tabGif = document.getElementById('tab-gif');
  const tabSim = document.getElementById('tab-sim');
  const panelGif = document.getElementById('panel-gif');
  const panelSim = document.getElementById('panel-sim');

  function setStageMode(mode) {
    const isGif = mode === 'gif';
    if (tabGif) tabGif.setAttribute('aria-selected', String(isGif));
    if (tabSim) tabSim.setAttribute('aria-selected', String(!isGif));
    if (panelGif) panelGif.hidden = !isGif;
    if (panelSim) panelSim.hidden = isGif;
  }
  if (tabGif) tabGif.addEventListener('click', () => setStageMode('gif'));
  if (tabSim) tabSim.addEventListener('click', () => setStageMode('sim'));

  // Interactive simulator controls
  document.querySelectorAll('[data-sim-provider]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.simProvider = btn.dataset.simProvider;
      renderSimulator();
    });
  });
  document.querySelectorAll('[data-sim-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.simPreset = btn.dataset.simPreset;
      renderSimulator();
    });
  });

  // Preset workbench tabs
  document.querySelectorAll('[data-preset-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.workbenchPreset = btn.dataset.presetTab;
      renderWorkbench();
    });
  });

  applyLanguage(resolveInitialLang());
})();
