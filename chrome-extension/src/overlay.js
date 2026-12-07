/* ShotThink 2.0 capture overlay: Shadow DOM isolated, Split-Button toolbar,
 * quick prompt presets, marching-ants selection, annotation & long capture.
 */
(() => {
  if (globalThis.shotThinkOverlay) {
    globalThis.shotThinkOverlay.open();
    return;
  }

  /* --------------------------------------------------------- design tokens */

  const ACCENT = '#2997FF';
  const BRAND = '#FFBB09';
  const BRAND_HOVER = '#FFCB3D';
  const PALETTE = ['#FF3B30', '#FFCC00', '#34C759', '#2997FF', '#00FFFF', '#FF2D95', '#FFFFFF', '#000000'];
  const FONT_SIZES = [12, 16, 20, 24, 32, 40, 48];
  const DEFAULT_FONT_SIZE = 16;
  const MASK_IDLE = 'rgba(0,0,0,0.26)';
  const MASK_ACTIVE = 'rgba(0,0,0,0.52)';
  const MIN_SELECTION = 10;
  const DOUBLE_CLICK_MS = 320;
  const BASE_BUTTON_PX = 22;
  const DEFAULT_BUTTON_PX = 22;

  const t = text =>
    typeof globalThis.shotThinkText === 'function' ? globalThis.shotThinkText(text) : text;

  const SVG = {
    rect: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    ellipse: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M6 18 L18 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M10 6 H18 V14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 15 C7 7, 9.5 19, 12.5 11.5 S17.5 6, 20 13.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    text: '<svg viewBox="0 0 24 24"><path d="M5 6 H19 M12 6 V19 M9 19 H15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mosaic: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M10 4v16M15 4v16M4 15h16" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M8 7 H15 A5 5 0 0 1 15 17 H9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11 4 L7.5 7 L11 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    long: '<svg viewBox="0 0 24 24"><path d="M12 4 V20 M8 8 L12 4 L16 8 M8 16 L12 20 L16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M5 13 L10 18 L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M3.5 5 L20.5 12 L3.5 19 L6.8 12 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6.8 12 H20.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3 L14.2 9.2 L20.5 11.5 L14.2 13.8 L12 20 L9.8 13.8 L3.5 11.5 L9.8 9.2 Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    question: '<svg viewBox="0 0 24 24"><path d="M4 6 A3 3 0 0 1 7 3 H17 A3 3 0 0 1 20 6 V14 A3 3 0 0 1 17 17 H10 L5 21 V17 A3 3 0 0 1 4 14 Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M8.5 8.5 H15.5 M8.5 12 H13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="M6.5 9.5 L12 15 L17.5 9.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    capture: '<svg viewBox="0 0 24 24"><path d="M8 3 H3 V8 M16 3 H21 V8 M3 16 V21 H8 M21 16 V21 H16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cancel: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

  /* ------------------------------------------------------------------ state */

  const state = {
    frame: null,
    annotations: [],
    drafting: null,
    mode: null,
    color: PALETTE[PALETTE.length - 1], // black first run, then remembered
    fontSize: DEFAULT_FONT_SIZE,
    selection: null,
    selecting: false,
    anchor: null,
    lastClickAt: 0,
    lastClickPos: null,
    open: false,
    longCapture: false,
    busy: false,
    windowId: null,
    toolbarScale: DEFAULT_BUTTON_PX,
    lastPointer: null,
    presets: [],
    selectedPreset: null
  };

  let host = null;
  let shadow = null;
  let root = null;
  let canvas = null;
  let ctx = null;
  let selectionBox = null;
  let toolbar = null;
  let colorsPanel = null;
  let textInput = null;
  let toast = null;
  let captureHint = null;
  let sendMainButton = null;
  let sendProviderDot = null;
  let targetLabel = null;
  let targetButton = null;
  let targetMenu = null;
  let targetChoice = null;
  let presetButton = null;
  let presetLabel = null;
  let presetMenu = null;
  let questionToggle = null;
  let questionBox = null;
  let questionInput = null;
  let undoButton = null;
  let defaultProvider = 'chatgpt';
  let targetRequest = 0;

  /* --------------------------------------------------------- global listeners */

  function onWindowResize() {
    resizeCanvas();
  }

  function onWindowKeyDown(event) {
    if (!state.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (textInput) { cancelTextInput(); return; }
      if (targetMenu && !targetMenu.hidden) { hideTargetMenu(); return; }
      if (presetMenu && !presetMenu.hidden) { hidePresetMenu(); return; }
      if (questionBox && !questionBox.hidden) { toggleQuestionBox(false); return; }
      teardown();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !textInput && document.activeElement !== questionInput) {
      if (state.annotations.length) {
        event.preventDefault();
        undo();
      }
    }
  }

  /* --------------------------------------------------------------- DOM setup */

  function buildDom() {
    document.querySelectorAll('shotthink-overlay-host').forEach(node => node.remove());
    host = document.createElement('shotthink-overlay-host');
    host.setAttribute('data-shotthink', '1');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;pointer-events:auto;';
    shadow = host.attachShadow({ mode: 'open' });

    root = document.createElement('div');
    root.id = 'shotthink-root';
    root.setAttribute('data-shotthink', '1');

    const buttonPx = state.toolbarScale || DEFAULT_BUTTON_PX;
    root.style.setProperty('--st-scale', String(buttonPx));

    canvas = document.createElement('canvas');
    canvas.id = 'shotthink-canvas';
    root.append(canvas);

    // SVG marching-ants selection frame (inspired by Allow Copy+).
    selectionBox = document.createElement('div');
    selectionBox.className = 'st-selection-frame';
    selectionBox.hidden = true;
    selectionBox.innerHTML =
      '<svg class="st-ants-svg"><rect class="st-ants-bg" x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" fill="none"/>' +
      '<rect class="st-ants-fg" x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" fill="none"/></svg>';
    root.append(selectionBox);

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        inset: 0;
        z-index: 2147483647;
      }
      *, *::before, *::after { box-sizing: border-box; }
      #shotthink-root {
        position: fixed; inset: 0; z-index: 2147483647;
        margin: 0; padding: 0; cursor: crosshair;
        font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
        color: #E5E5EA;
        -webkit-user-select: none; user-select: none;
      }
      #shotthink-canvas { position: absolute; inset: 0; display: block; }

      .st-selection-frame {
        position: fixed;
        pointer-events: none;
        z-index: 2;
        overflow: visible;
      }
      .st-selection-frame[hidden] { display: none !important; }
      .st-ants-svg {
        position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible;
      }
      .st-ants-bg { stroke: rgba(255,255,255,0.92); stroke-width: 1.75; }
      .st-ants-fg {
        stroke: #111114; stroke-width: 1.75; stroke-dasharray: 6 6;
        animation: st-marching-ants 0.55s linear infinite;
      }
      @keyframes st-marching-ants {
        0% { stroke-dashoffset: 0; }
        100% { stroke-dashoffset: -12; }
      }

      /* Floating toolbar: calm dark frosted capsule with ONE clear primary CTA */
      .st-toolbar {
        position: fixed; z-index: 10;
        display: flex; align-items: center; flex-wrap: nowrap;
        max-width: calc(100vw - 16px);
        gap: calc(var(--st-scale) * 0.12px);
        padding: calc(var(--st-scale) * 0.22px) calc(var(--st-scale) * 0.28px);
        background: rgba(20, 20, 24, 0.94);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: calc(var(--st-scale) * 0.48px);
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(0, 0, 0, 0.55);
        pointer-events: auto;
      }
      .st-toolbar[hidden], .st-colors[hidden], .st-question-pop[hidden], .st-menu[hidden] {
        display: none !important;
      }
      .st-toolbar button {
        all: unset;
        box-sizing: border-box;
        display: inline-flex; align-items: center; justify-content: center;
        width: calc(var(--st-scale) * 1px);
        height: calc(var(--st-scale) * 1px);
        border-radius: calc(var(--st-scale) * 0.30px);
        color: #D4D4D8; cursor: pointer;
        transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease;
        flex: 0 0 auto;
      }
      .st-toolbar button:hover { background: rgba(255, 255, 255, 0.12); color: #FFFFFF; }
      .st-toolbar button[data-active="1"] {
        background: rgba(41, 151, 255, 0.24);
        color: #60B0FF;
      }
      .st-toolbar button:disabled { opacity: 0.32; cursor: default; pointer-events: none; }
      .st-toolbar button:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
      .st-toolbar svg {
        width: calc(var(--st-scale) * 0.522px);
        height: calc(var(--st-scale) * 0.522px);
        display: block;
      }
      .st-toolbar button[data-kind="ok"]:hover { background: rgba(104, 220, 140, 0.18); color: #7EE8A1; }
      .st-toolbar button[data-kind="cancel"]:hover { background: rgba(239, 68, 68, 0.20); color: #FCA5A5; }
      .st-toolbar button[data-has-value="1"] { color: ${BRAND}; background: rgba(255, 187, 9, 0.14); }

      .st-sep {
        width: 1px;
        height: calc(var(--st-scale) * 0.72px);
        background: rgba(255, 255, 255, 0.14);
        margin: 0 calc(var(--st-scale) * 0.08px);
        flex: 0 0 auto;
      }

      /* Preset trigger pill */
      .st-preset-wrap { position: relative; display: flex; align-items: center; }
      .st-toolbar .st-preset-btn {
        width: auto;
        min-height: calc(var(--st-scale) * 1px);
        padding: 0 8px;
        gap: 4px;
        font-size: 12px;
        font-weight: 500;
        color: #E4E4E7;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.10);
        max-width: 128px;
      }
      .st-toolbar .st-preset-btn:hover { background: rgba(255, 255, 255, 0.13); color: #FFFFFF; }
      .st-toolbar .st-preset-btn[data-has-value="1"] {
        border-color: rgba(255, 187, 9, 0.42);
        background: rgba(255, 187, 9, 0.14);
        color: #FFE082;
      }
      .st-preset-label {
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 96px;
      }
      .st-toolbar .st-preset-btn svg { width: 13px; height: 13px; flex: 0 0 auto; }

      /* Split Send CTA (inspired by Allow Copy+'s smart-btn-group) */
      .st-target-wrap {
        position: relative;
        display: inline-flex;
        align-items: stretch;
        border-radius: calc(var(--st-scale) * 0.32px);
        box-shadow: 0 2px 12px rgba(255, 187, 9, 0.28);
        flex: 0 1 auto;
        min-width: 0;
      }
      .st-toolbar .st-send-main {
        width: auto;
        min-height: calc(var(--st-scale) * 1px);
        padding: 0 10px;
        gap: 6px;
        background: ${BRAND};
        color: #141416;
        font-size: 12px;
        font-weight: 700;
        border-radius: calc(var(--st-scale) * 0.32px) 0 0 calc(var(--st-scale) * 0.32px);
        max-width: 210px;
        white-space: nowrap;
      }
      .st-toolbar .st-send-main:hover { background: ${BRAND_HOVER}; color: #111113; }
      .st-provider-dot {
        width: 7px; height: 7px; border-radius: 50%; flex: 0 0 auto;
        background: #10A37F; box-shadow: 0 0 0 1.5px rgba(20, 20, 22, 0.28);
      }
      .st-provider-dot[data-provider="gemini"] { background: #2563EB; }
      .st-target-label {
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 165px;
      }
      .st-toolbar .st-target {
        width: auto;
        min-width: calc(var(--st-scale) * 0.92px);
        min-height: calc(var(--st-scale) * 1px);
        padding: 0 6px;
        background: ${BRAND};
        color: #141416;
        border-left: 1px solid rgba(20, 20, 22, 0.18);
        border-radius: 0 calc(var(--st-scale) * 0.32px) calc(var(--st-scale) * 0.32px) 0;
        white-space: nowrap;
      }
      .st-toolbar .st-target:hover { background: ${BRAND_HOVER}; color: #111113; }
      .st-toolbar .st-target svg { width: 14px; height: 14px; }

      /* Popover menus (Target menu & Preset menu) */
      .st-menu {
        position: absolute; z-index: 20;
        top: calc(100% + 8px); right: 0;
        display: flex; flex-direction: column; gap: 2px;
        width: min(310px, calc(100vw - 16px));
        padding: 6px;
        background: rgba(24, 24, 28, 0.98);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 10px;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.56), 0 0 0 1px rgba(255, 255, 255, 0.04);
        overflow-y: auto; overflow-x: hidden;
      }
      .st-menu::-webkit-scrollbar { width: 6px; }
      .st-menu::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 99px; }
      .st-menu-heading {
        padding: 6px 9px 3px;
        color: #8E8E98;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.03em;
      }
      .st-menu-divider { height: 1px; background: rgba(255,255,255,0.10); margin: 4px 6px; }
      .st-toolbar .st-menu-item {
        display: flex; align-items: flex-start; gap: 8px;
        width: 100%; min-height: 34px; height: auto;
        padding: 7px 9px;
        border-radius: 7px;
        background: transparent; color: #E4E4E7;
        font-size: 12.5px; line-height: 1.35; text-align: left;
        white-space: normal; overflow-wrap: anywhere;
        justify-content: flex-start;
      }
      .st-toolbar .st-menu-item:hover { background: rgba(255, 187, 9, 0.16); color: #FFFFFF; }
      .st-toolbar .st-menu-item[data-selected="1"] {
        background: rgba(255, 187, 9, 0.24);
        color: #FFE49E;
        font-weight: 600;
      }
      .st-menu-badge {
        flex: 0 0 auto;
        margin-top: 2px;
        font-size: 10px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 99px;
        background: rgba(16, 163, 127, 0.20);
        color: #6EE7B7;
      }
      .st-menu-badge[data-provider="gemini"] {
        background: rgba(66, 133, 244, 0.22);
        color: #93C5FD;
      }
      .st-menu-empty { padding: 7px 9px; color: #9A9AA4; font-size: 12px; }
      .st-menu-sub { display: block; color: #9A9AA4; font-size: 11px; margin-top: 2px; font-weight: 400; }

      /* Colour & font size panel */
      .st-colors {
        position: fixed; z-index: 9;
        display: flex; align-items: center;
        gap: calc(var(--st-scale) * 0.30px);
        padding: calc(var(--st-scale) * 0.20px) calc(var(--st-scale) * 0.32px);
        background: rgba(20, 20, 24, 0.94);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: calc(var(--st-scale) * 0.42px);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        pointer-events: auto;
      }
      .st-colors select {
        width: calc(var(--st-scale) * 2.25px);
        padding: calc(var(--st-scale) * 0.08px) calc(var(--st-scale) * 0.20px);
        background: rgba(255, 255, 255, 0.10); color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.18);
        border-radius: calc(var(--st-scale) * 0.24px);
        font: inherit; font-size: 12px;
      }
      .st-colors select option { background: #222226; color: #fff; }
      .st-swatch {
        width: calc(var(--st-scale) * 0.76px);
        height: calc(var(--st-scale) * 0.76px);
        padding: 0;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.35);
        cursor: pointer;
      }
      .st-swatch[data-active="1"] { outline: 2px solid #fff; outline-offset: 1px; }

      /* Floating optional question bar */
      .st-question-pop {
        position: fixed; z-index: 9;
        display: flex; align-items: center; gap: 8px;
        width: min(440px, calc(100vw - 16px));
        padding: 8px 10px;
        background: rgba(20, 20, 24, 0.96);
        backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 10px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.48);
        pointer-events: auto;
      }
      .st-question-pop input {
        flex: 1 1 auto; min-width: 0;
        padding: 6px 10px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        border-radius: 7px;
        background: rgba(255, 255, 255, 0.07);
        color: #FFFFFF;
        font: inherit; font-size: 12.5px;
        outline: none;
        user-select: text;
      }
      .st-question-pop input:focus { border-color: ${BRAND}; }
      .st-question-pop input::placeholder { color: #8E8E98; }
      .st-question-send {
        all: unset; box-sizing: border-box;
        padding: 6px 12px; border-radius: 7px;
        background: ${BRAND}; color: #141416;
        font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap;
      }
      .st-question-send:hover { background: ${BRAND_HOVER}; }

      /* Inline text annotation editor */
      .st-input {
        position: fixed; z-index: 12; min-width: 24px;
        box-sizing: content-box;
        background: rgba(0, 0, 0, 0.06);
        border: 1px solid currentColor;
        border-radius: 2px;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35);
        outline: none;
        padding: 1px 3px; margin: 0;
        resize: none;
        font-weight: bold; font-family: "Microsoft YaHei", -apple-system, sans-serif;
        line-height: 1;
        text-align: center;
        overflow: hidden;
        white-space: pre-wrap;
        word-break: break-word;
        pointer-events: auto;
        caret-color: currentColor;
      }
      .st-input::selection { background: rgba(41,151,255,0.45); }

      /* HUD capture hint & toast */
      .st-toast {
        position: fixed; z-index: 15; left: 50%; bottom: 32px; transform: translateX(-50%);
        padding: 9px 18px; border-radius: 10px;
        background: rgba(20, 20, 24, 0.96); color: #E5E5EA;
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
        font-size: 13px; font-weight: 600; white-space: nowrap;
        pointer-events: none;
      }
      .st-capture-hint {
        position: fixed; z-index: 14; left: 50%; top: 24px; transform: translateX(-50%);
        display: flex; align-items: center; gap: 10px; max-width: calc(100vw - 32px);
        padding: 9px 16px; border-radius: 999px;
        background: rgba(20, 20, 24, 0.94); color: #FFFFFF;
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.46), 0 0 0 1px rgba(0, 0, 0, 0.5);
        font-size: 13.5px; font-weight: 600; white-space: nowrap;
        pointer-events: none; user-select: none;
        transition: opacity 220ms ease, transform 220ms ease;
      }
      .st-capture-hint svg { width: 18px; height: 18px; color: ${BRAND}; flex: 0 0 auto; }
      .st-capture-hint .st-hint-sub { color: #A1A1AA; font-size: 12px; font-weight: 500; }
      .st-capture-hint.is-leaving { opacity: 0; transform: translate(-50%, -10px); }
      .st-capture-hint[hidden] { display: none !important; }
    `;

    shadow.append(style, root);
    document.documentElement.append(host);
  }

  function teardown() {
    cancelTextInput();
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('keydown', onWindowKeyDown, { capture: true });
    host?.remove();
    host = shadow = root = canvas = ctx = selectionBox = toolbar = colorsPanel = textInput = toast = captureHint = null;
    sendMainButton = sendProviderDot = targetButton = targetLabel = targetMenu = targetChoice = null;
    presetButton = presetLabel = presetMenu = questionToggle = questionBox = questionInput = undoButton = null;
    targetRequest += 1;
    Object.assign(state, {
      annotations: [], drafting: null, mode: null, selection: null,
      selecting: false, anchor: null, frame: null, open: false,
      longCapture: false, busy: false, lastClickAt: 0, lastClickPos: null,
      selectedPreset: null
    });
  }

  /* ---------------------------------------------------------------- toolbar */

  function iconButton(svg, title, { kind, onClick, id, className } = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = t(title);
    button.setAttribute('aria-label', t(title));
    if (kind) button.dataset.kind = kind;
    if (id) button.dataset.id = id;
    if (className) button.className = className;
    button.innerHTML = svg;
    button.addEventListener('click', event => {
      event.stopPropagation();
      onClick?.(button);
    });
    return button;
  }

  function buildToolbar() {
    toolbar = document.createElement('div');
    toolbar.className = 'st-toolbar';
    toolbar.hidden = true;

    const toolDefs = [
      ['rect', SVG.rect, '矩形'],
      ['ellipse', SVG.ellipse, '椭圆'],
      ['arrow', SVG.arrow, '箭头'],
      ['pen', SVG.pen, '画笔'],
      ['text', SVG.text, '文字'],
      ['mosaic', SVG.mosaic, '马赛克']
    ];
    for (const [mode, svg, title] of toolDefs) {
      toolbar.append(iconButton(svg, title, { id: `tool-${mode}`, onClick: () => setMode(mode) }));
    }

    undoButton = iconButton(SVG.undo, '撤销', { kind: 'undo', onClick: () => undo() });
    toolbar.append(undoButton);
    toolbar.append(separator());

    toolbar.append(iconButton(SVG.long, '长截图', { kind: 'long', onClick: () => void runLongCapture() }));
    toolbar.append(iconButton(SVG.ok, '保存并复制', { kind: 'ok', onClick: () => void saveAndCopy() }));

    questionToggle = iconButton(SVG.question, '补一句问题（可选）', {
      id: 'question-toggle',
      onClick: () => toggleQuestionBox()
    });
    questionToggle.setAttribute('aria-expanded', 'false');
    toolbar.append(questionToggle);

    // Quick prompt preset picker
    const presetWrap = document.createElement('div');
    presetWrap.className = 'st-preset-wrap';
    presetButton = document.createElement('button');
    presetButton.type = 'button';
    presetButton.className = 'st-preset-btn';
    presetButton.setAttribute('aria-haspopup', 'listbox');
    presetButton.setAttribute('aria-expanded', 'false');
    const sparkIcon = document.createElement('span');
    sparkIcon.innerHTML = SVG.spark;
    sparkIcon.setAttribute('aria-hidden', 'true');
    presetLabel = document.createElement('span');
    presetLabel.className = 'st-preset-label';
    presetButton.append(sparkIcon, presetLabel);
    presetButton.addEventListener('click', event => {
      event.stopPropagation();
      togglePresetMenu();
    });
    presetMenu = document.createElement('div');
    presetMenu.className = 'st-menu st-preset-menu';
    presetMenu.setAttribute('role', 'listbox');
    presetMenu.hidden = true;
    presetWrap.append(presetButton, presetMenu);
    toolbar.append(presetWrap);
    updatePresetButton();

    toolbar.append(iconButton(SVG.settings, '设置', {
      id: 'open-settings',
      onClick: () => {
        void chrome.runtime.sendMessage({ type: 'openOptionsPage' }).catch(() => {});
        teardown();
      }
    }));

    toolbar.append(separator());

    // Split Send Button: left main CTA sends directly to active destination,
    // right chevron opens destination dropdown.
    if (!targetChoice) {
      targetChoice = { provider: defaultProvider, kind: 'daily', url: '', title: '' };
    }
    const targetWrap = document.createElement('div');
    targetWrap.className = 'st-target-wrap';

    sendMainButton = document.createElement('button');
    sendMainButton.type = 'button';
    sendMainButton.className = 'st-send-main';
    sendMainButton.dataset.kind = 'ai';
    sendProviderDot = document.createElement('span');
    sendProviderDot.className = 'st-provider-dot';
    targetLabel = document.createElement('span');
    targetLabel.className = 'st-target-label';
    sendMainButton.append(sendProviderDot, targetLabel);
    sendMainButton.addEventListener('click', event => {
      event.stopPropagation();
      void sendToAi();
    });

    targetButton = document.createElement('button');
    targetButton.type = 'button';
    targetButton.className = 'st-target';
    targetButton.title = t('切换目标对话');
    targetButton.setAttribute('aria-label', t('切换目标对话'));
    targetButton.setAttribute('aria-haspopup', 'listbox');
    targetButton.setAttribute('aria-expanded', 'false');
    targetButton.innerHTML = SVG.chevron;
    targetButton.addEventListener('click', event => {
      event.stopPropagation();
      void toggleTargetMenu();
    });

    targetMenu = document.createElement('div');
    targetMenu.className = 'st-menu st-target-menu';
    targetMenu.setAttribute('role', 'listbox');
    targetMenu.hidden = true;

    targetWrap.append(sendMainButton, targetButton, targetMenu);
    toolbar.append(targetWrap);
    updateTargetButton();

    toolbar.append(iconButton(SVG.cancel, '取消', { kind: 'cancel', onClick: () => teardown() }));
    root.append(toolbar);

    // Optional question floating popover
    questionBox = document.createElement('div');
    questionBox.className = 'st-question-pop';
    questionBox.hidden = true;
    questionInput = document.createElement('input');
    questionInput.type = 'text';
    questionInput.maxLength = 2000;
    questionInput.placeholder = t('补一句问题（可选），例如：解释红框里的内容');
    questionInput.addEventListener('pointerdown', event => event.stopPropagation());
    questionInput.addEventListener('input', () => {
      if (questionToggle) questionToggle.dataset.hasValue = questionInput.value.trim() ? '1' : '0';
    });
    questionInput.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { toggleQuestionBox(false); return; }
      if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); void sendToAi(); }
    });
    const qSend = document.createElement('button');
    qSend.type = 'button';
    qSend.className = 'st-question-send';
    qSend.textContent = t('发送');
    qSend.addEventListener('click', event => {
      event.stopPropagation();
      void sendToAi();
    });
    questionBox.append(questionInput, qSend);
    root.append(questionBox);

    // Colour & font-size drilldown panel
    colorsPanel = document.createElement('div');
    colorsPanel.className = 'st-colors';
    colorsPanel.hidden = true;

    const select = document.createElement('select');
    select.setAttribute('aria-label', t('文字'));
    for (const size of FONT_SIZES) {
      const option = document.createElement('option');
      option.value = String(size);
      option.textContent = String(size);
      select.append(option);
    }
    select.value = String(state.fontSize);
    select.addEventListener('change', () => {
      state.fontSize = Number(select.value);
      if (textInput) {
        textInput.style.fontSize = `${state.fontSize}px`;
        textInput.dispatchEvent(new Event('input'));
      }
      void chrome.runtime
        .sendMessage({ type: 'saveAnnotatePrefs', fontSize: state.fontSize })
        .catch(() => {});
    });
    colorsPanel.append(select);

    for (const color of PALETTE) {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'st-swatch';
      swatch.style.background = color;
      swatch.dataset.color = color;
      swatch.setAttribute('aria-label', color);
      swatch.addEventListener('click', event => {
        event.stopPropagation();
        state.color = color;
        for (const other of colorsPanel.querySelectorAll('.st-swatch')) {
          other.dataset.active = other.dataset.color === color ? '1' : '0';
        }
        if (textInput) applyInputColor(textInput, color);
        void chrome.runtime
          .sendMessage({ type: 'saveAnnotatePrefs', color })
          .catch(() => {});
      });
      colorsPanel.append(swatch);
    }
    const initial = colorsPanel.querySelector(`.st-swatch[data-color="${state.color}"]`)
      || colorsPanel.querySelector('.st-swatch');
    initial.dataset.active = '1';
    if (initial.dataset.color) state.color = initial.dataset.color;

    root.append(colorsPanel);
  }

  function separator() {
    const line = document.createElement('div');
    line.className = 'st-sep';
    return line;
  }

  function toggleQuestionBox(force) {
    if (!questionBox || !questionToggle) return;
    const willShow = typeof force === 'boolean' ? force : questionBox.hidden;
    if (willShow) {
      hideTargetMenu();
      hidePresetMenu();
    }
    questionBox.hidden = !willShow;
    questionToggle.setAttribute('aria-expanded', String(willShow));
    positionToolbar();
    if (willShow) questionInput?.focus();
  }

  function updatePresetButton() {
    if (!presetButton || !presetLabel) return;
    const active = state.selectedPreset;
    const text = active
      ? (active.emoji ? `${active.emoji} ${active.name}` : active.name)
      : t('默认规则');
    presetLabel.textContent = text;
    presetButton.title = `${t('提示词预设')}: ${text}`;
    presetButton.dataset.hasValue = active ? '1' : '0';
  }

  function hidePresetMenu() {
    if (!presetMenu) return;
    presetMenu.hidden = true;
    presetButton?.setAttribute('aria-expanded', 'false');
  }

  function togglePresetMenu() {
    if (!presetMenu || !presetButton) return;
    if (!presetMenu.hidden) { hidePresetMenu(); return; }
    hideTargetMenu();
    presetMenu.hidden = false;
    presetButton.setAttribute('aria-expanded', 'true');
    presetMenu.replaceChildren();

    const heading = document.createElement('div');
    heading.className = 'st-menu-heading';
    heading.textContent = t('选择提示词预设');
    presetMenu.append(heading);

    const addOption = (preset, titleText, descText) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st-menu-item';
      btn.setAttribute('role', 'option');
      const selected = (!preset && !state.selectedPreset) || (preset && state.selectedPreset?.id === preset.id);
      btn.dataset.selected = selected ? '1' : '0';
      const body = document.createElement('span');
      body.textContent = titleText;
      if (descText) {
        const sub = document.createElement('span');
        sub.className = 'st-menu-sub';
        sub.textContent = descText.slice(0, 68) + (descText.length > 68 ? '…' : '');
        body.append(sub);
      }
      btn.append(body);
      btn.addEventListener('click', event => {
        event.stopPropagation();
        state.selectedPreset = preset;
        updatePresetButton();
        hidePresetMenu();
      });
      presetMenu.append(btn);
    };

    addOption(null, `✦ ${t('默认分析规则')}`, t('使用设置页中保存的默认规则'));
    if (state.presets.length) {
      const divider = document.createElement('div');
      divider.className = 'st-menu-divider';
      presetMenu.append(divider);
      for (const preset of state.presets) {
        const label = preset.emoji ? `${preset.emoji} ${preset.name}` : preset.name;
        addOption(preset, label, preset.prompt);
      }
    }

    positionToolbar();
  }

  function getDisplayRect(sel) {
    if (!sel || !canvas || !state.frame) return sel;
    const box = canvas.getBoundingClientRect();
    const { viewport } = state.frame;
    if (!viewport.width || !viewport.height || !box.width || !box.height) return sel;
    const sx = box.width / viewport.width;
    const sy = box.height / viewport.height;
    return {
      x: box.left + sel.x * sx,
      y: box.top + sel.y * sy,
      w: sel.w * sx,
      h: sel.h * sy
    };
  }

  function syncSelectionFrame() {
    if (!selectionBox) return;
    const sel = state.selection;
    if (!sel || sel.w < 2 || sel.h < 2) {
      selectionBox.hidden = true;
      return;
    }
    const disp = getDisplayRect(sel);
    selectionBox.hidden = false;
    selectionBox.style.left = `${disp.x}px`;
    selectionBox.style.top = `${disp.y}px`;
    selectionBox.style.width = `${disp.w}px`;
    selectionBox.style.height = `${disp.h}px`;
  }

  function positionPopover(menuEl, anchorEl, toolbarY, toolbarHeight, vw, vh, gap) {
    if (!menuEl || menuEl.hidden || !anchorEl) return;
    const menuWidth = Math.min(310, Math.max(0, vw - 16));
    menuEl.style.width = `${menuWidth}px`;
    menuEl.style.maxHeight = 'none';
    const naturalHeight = menuEl.scrollHeight;
    const below = Math.max(0, vh - (toolbarY + toolbarHeight) - gap - 8);
    const above = Math.max(0, toolbarY - gap - 8);
    const openAbove = below < naturalHeight && above > below;
    const available = openAbove ? above : below;
    menuEl.style.maxHeight = `${Math.max(80, Math.floor(available))}px`;

    const wrapBox = anchorEl.getBoundingClientRect();
    const desiredLeft = Math.max(8, Math.min(wrapBox.right - menuWidth, vw - menuWidth - 8));
    menuEl.style.left = `${desiredLeft - wrapBox.left}px`;
    menuEl.style.right = 'auto';
    if (openAbove) {
      menuEl.style.top = 'auto';
      menuEl.style.bottom = `calc(100% + ${gap}px)`;
    } else {
      menuEl.style.bottom = 'auto';
      menuEl.style.top = `calc(100% + ${gap}px)`;
    }
  }

  function positionToolbar() {
    if (!toolbar || !state.selection) return;
    const sel = getDisplayRect(state.selection);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 10;

    const box = toolbar.getBoundingClientRect();
    const w = box.width || 420;
    const h = box.height || 36;

    const clampX = (x, width) => Math.max(8, Math.min(x, vw - width - 8));
    const fits = (x, y) => y >= 8 && y + h <= vh - 8 && x >= 8 && x + w <= vw - 8;

    const alignLeft = sel.w < w;
    let x = clampX(alignLeft ? sel.x : sel.x + sel.w - w, w);
    let y = sel.y + sel.h + gap;
    if (!fits(x, y)) {
      y = sel.y - h - gap;
      if (!fits(x, y)) y = Math.max(8, Math.min(sel.y + gap, vh - h - 8));
    }
    toolbar.style.left = `${x}px`;
    toolbar.style.top = `${Math.max(8, y)}px`;

    positionPopover(targetMenu, targetButton?.parentElement, y, h, vw, vh, 8);
    positionPopover(presetMenu, presetButton?.parentElement, y, h, vw, vh, 8);

    let secondaryBottom = y + h;
    if (colorsPanel && !colorsPanel.hidden) {
      const panelBox = colorsPanel.getBoundingClientRect();
      const pw = panelBox.width || 300;
      const ph = panelBox.height || 34;
      const px = clampX(x, pw);
      let py = y + h + 6;
      if (py + ph > vh - 8) {
        py = y - ph - 6;
        if (py < 8) py = Math.max(8, vh - ph - 8);
      }
      colorsPanel.style.left = `${px}px`;
      colorsPanel.style.top = `${py}px`;
      if (py >= y + h) secondaryBottom = py + ph;
    }

    if (questionBox && !questionBox.hidden) {
      const qBox = questionBox.getBoundingClientRect();
      const qw = qBox.width || 400;
      const qh = qBox.height || 48;
      const qx = clampX(x, qw);
      let qy = secondaryBottom + 6;
      if (qy + qh > vh - 8) {
        qy = y - qh - 6;
        if (qy < 8) qy = Math.max(8, vh - qh - 8);
      }
      questionBox.style.left = `${qx}px`;
      questionBox.style.top = `${qy}px`;
    }
  }

  function refreshToolbar() {
    if (!toolbar) return;
    for (const [mode, id] of [['rect', 'tool-rect'], ['ellipse', 'tool-ellipse'], ['arrow', 'tool-arrow'],
                              ['pen', 'tool-pen'], ['text', 'tool-text'], ['mosaic', 'tool-mosaic']]) {
      const button = toolbar.querySelector(`[data-id="${id}"]`);
      if (button) button.dataset.active = state.mode === mode ? '1' : '0';
    }

    const toolActive = Boolean(state.mode) && !state.longCapture;
    colorsPanel.hidden = !toolActive;
    const sizeSelect = colorsPanel.querySelector('select');
    if (sizeSelect) sizeSelect.style.display = state.mode === 'text' ? '' : 'none';

    for (const button of toolbar.querySelectorAll('button')) {
      if (!state.longCapture) { button.disabled = false; continue; }
      const kind = button.dataset.kind;
      button.disabled = !(kind === 'ok' || kind === 'cancel');
    }
    if (undoButton && !state.longCapture) {
      undoButton.disabled = state.annotations.length === 0;
    }
    positionToolbar();
  }

  /* ----------------------------------------------------------------- render */

  function resizeCanvas() {
    if (!canvas || !state.frame) return;
    const { viewport } = state.frame;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(viewport.width * dpr);
    canvas.height = Math.round(viewport.height * dpr);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    canvas.style.left = '0px';
    canvas.style.top = '0px';
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state.frame.isTall) fitTallCanvas();
    draw();
  }

  function draw() {
    if (!ctx || !state.frame) return;
    const { viewport, bitmap } = state.frame;

    ctx.clearRect(0, 0, viewport.width, viewport.height);

    if (!state.longCapture) {
      ctx.drawImage(bitmap, 0, 0, viewport.width, viewport.height);
    }

    const sel = state.selection;
    if (!sel) {
      if (!state.longCapture) {
        ctx.fillStyle = MASK_IDLE;
        ctx.fillRect(0, 0, viewport.width, viewport.height);
      }
      syncSelectionFrame();
      return;
    }

    if (state.longCapture) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, viewport.width, viewport.height);
      ctx.rect(sel.x, sel.y, sel.w, sel.h);
      ctx.fillStyle = MASK_ACTIVE;
      ctx.fill('evenodd');
      ctx.restore();
      syncSelectionFrame();
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, viewport.width, viewport.height);
    ctx.rect(sel.x, sel.y, sel.w, sel.h);
    ctx.fillStyle = MASK_ACTIVE;
    ctx.fill('evenodd');
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(sel.x, sel.y, sel.w, sel.h);
    ctx.clip();
    ctx.drawImage(bitmap, 0, 0, viewport.width, viewport.height);
    for (const item of state.annotations) drawItem(item);
    if (state.drafting) drawItem(state.drafting);
    ctx.restore();

    syncSelectionFrame();
    drawSizeLabel(sel);
  }

  function drawItem(item) {
    ctx.save();
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (item.type) {
      case 'rect':
        ctx.strokeRect(item.rect.x, item.rect.y, item.rect.w, item.rect.h);
        break;
      case 'ellipse': {
        const { x, y, w, h } = item.rect;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'arrow':
        drawArrow(item.start, item.end);
        break;
      case 'pen':
        if (item.path?.length > 1) {
          ctx.beginPath();
          ctx.moveTo(item.path[0].x, item.path[0].y);
          for (const point of item.path.slice(1)) ctx.lineTo(point.x, point.y);
          ctx.stroke();
        }
        break;
      case 'mosaic':
        if (item.pattern) {
          ctx.drawImage(item.pattern, item.rect.x, item.rect.y, item.rect.w, item.rect.h);
        } else {
          ctx.fillStyle = 'rgba(20,20,20,0.86)';
          ctx.fillRect(item.rect.x, item.rect.y, item.rect.w, item.rect.h);
        }
        break;
      case 'text': {
        const fontSize = item.size || DEFAULT_FONT_SIZE;
        ctx.font = `bold ${fontSize}px "Microsoft YaHei", sans-serif`;
        ctx.textBaseline = 'middle';
        drawWrappedText(ctx, item.text, item.start.x, item.start.y,
                        item.maxWidth, fontSize * 1.3, fontSize);
        break;
      }
    }
    ctx.restore();
  }

  function drawArrow(start, end) {
    const head = Math.max(10, Math.min(18, Math.hypot(end.x - start.x, end.y - start.y) * 0.28));
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 7), end.y - head * Math.sin(angle - Math.PI / 7));
    ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 7), end.y - head * Math.sin(angle + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
  }

  function drawSizeLabel(sel) {
    const text = `${Math.round(sel.w)} × ${Math.round(sel.h)}`;
    ctx.save();
    ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
    const pad = 8;
    const width = ctx.measureText(text).width + pad * 2;
    const height = 20;
    const left = Math.max(4, Math.min(sel.x, state.frame.viewport.width - width - 4));
    const top = sel.y >= height + 8 ? sel.y - height - 6 : sel.y + 8;
    ctx.fillStyle = 'rgba(20, 20, 24, 0.84)';
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, 6);
    ctx.fill();
    ctx.fillStyle = '#F4F4F5';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + pad, top + height / 2 + 0.5);
    ctx.restore();
  }

  /* ----------------------------------------------------------------- mosaic */

  function buildMosaicPattern(rect, block = 12) {
    const { bitmap } = state.frame;
    const scaleX = bitmap.width / state.frame.viewport.width;
    const scaleY = bitmap.height / state.frame.viewport.height;
    const sourceW = Math.max(1, Math.round(rect.w * scaleX));
    const sourceH = Math.max(1, Math.round(rect.h * scaleY));
    if (sourceW < 2 || sourceH < 2) return null;

    const smallW = Math.max(1, Math.floor(sourceW / block));
    const smallH = Math.max(1, Math.floor(sourceH / block));

    const small = document.createElement('canvas');
    small.width = smallW;
    small.height = smallH;
    small.getContext('2d').drawImage(
      bitmap,
      Math.round(rect.x * scaleX), Math.round(rect.y * scaleY), sourceW, sourceH,
      0, 0, smallW, smallH
    );

    const tile = document.createElement('canvas');
    tile.width = Math.max(1, Math.round(rect.w));
    tile.height = Math.max(1, Math.round(rect.h));
    const tileCtx = tile.getContext('2d');
    tileCtx.imageSmoothingEnabled = false;
    tileCtx.drawImage(small, 0, 0, smallW, smallH, 0, 0, tile.width, tile.height);
    return tile;
  }

  /* ------------------------------------------------------------- text entry */

  function logicalToClient(point) {
    if (!canvas || !state.frame) return point;
    const box = canvas.getBoundingClientRect();
    const { viewport } = state.frame;
    const sx = viewport.width ? box.width / viewport.width : 1;
    const sy = viewport.height ? box.height / viewport.height : 1;
    return { x: box.left + point.x * sx, y: box.top + point.y * sy };
  }

  function startTextInput(point) {
    cancelTextInput();
    const input = document.createElement('textarea');
    input.className = 'st-input';
    input.rows = 1;
    input.spellcheck = false;
    input.style.fontSize = `${state.fontSize}px`;
    applyInputColor(input, state.color);

    const screenPt = logicalToClient(point);
    const positionInput = element => {
      const width = element.offsetWidth || 24;
      const height = element.offsetHeight || state.fontSize * 1.3;
      element.style.left = `${screenPt.x - width / 2}px`;
      element.style.top = `${screenPt.y - height / 2}px`;
    };

    const wrapWidth = () => {
      const sel = state.selection;
      const viewport = state.frame?.viewport || { width: window.innerWidth };
      const MIN_WRAP = 120;
      if (sel && sel.w > 0) {
        const fromAnchor = sel.x + sel.w - point.x;
        return Math.max(MIN_WRAP, fromAnchor);
      }
      return Math.max(MIN_WRAP, viewport.width - point.x - 8);
    };

    const grow = () => {
      const maxWidth = wrapWidth();
      input.style.width = '0px';
      const measured = measureTextWidth(input.value || ' ', state.fontSize) + 6;
      const inner = Math.max(24, maxWidth - 8);
      input.style.width = `${Math.max(24, Math.min(inner, measured))}px`;
      input.style.height = 'auto';
      input.style.height = `${input.scrollHeight}px`;
      positionInput(input);
      input.dataset.maxWidth = String(maxWidth);
    };

    input.addEventListener('input', grow);
    input.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { cancelTextInput(); return; }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        commitTextInput();
      }
    });
    input.addEventListener('pointerdown', event => event.stopPropagation());

    root.append(input);
    textInput = input;
    input.dataset.originX = String(point.x);
    input.dataset.originY = String(point.y);
    grow();
    input.focus();
  }

  function applyInputColor(input, color) {
    input.style.color = color;
    input.dataset.color = color;
  }

  function measureTextWidth(text, size) {
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `bold ${size}px "Microsoft YaHei", sans-serif`;
    return probe.measureText(text || '').width;
  }

  function wrapTextLines(text, maxWidth, size) {
    if (!maxWidth || maxWidth <= 0) return String(text).split('\n');
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `bold ${size}px "Microsoft YaHei", sans-serif`;

    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      if (!paragraph) { lines.push(''); continue; }
      let current = '';
      for (const char of paragraph) {
        const candidate = current + char;
        if (current && probe.measureText(candidate).width > maxWidth) {
          const breakAt = current.lastIndexOf(' ');
          if (breakAt > 0 && /[A-Za-z0-9]/.test(char)) {
            lines.push(current.slice(0, breakAt));
            current = current.slice(breakAt + 1) + char;
          } else {
            lines.push(current);
            current = char;
          }
        } else {
          current = candidate;
        }
      }
      lines.push(current);
    }
    return lines;
  }

  /** Draw text using the annotation's own font size so later size changes never reflow old items. */
  function drawWrappedText(context, text, x, y, maxWidth, lineHeight, fontSize = state.fontSize) {
    const lines = wrapTextLines(text, maxWidth, fontSize);
    if (lines.length <= 1) {
      context.fillText(text, x, y);
      return;
    }
    const top = y - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
      context.fillText(line, x, top + index * lineHeight);
    });
  }

  function commitTextInput() {
    if (!textInput) return;
    const value = textInput.value.trim();
    const left = Number(textInput.dataset.originX) || 0;
    const top = Number(textInput.dataset.originY) || 0;
    const color = textInput.dataset.color || state.color;
    const size = parseInt(textInput.style.fontSize, 10) || state.fontSize;
    const maxWidth = Number(textInput.dataset.maxWidth) || 0;
    cancelTextInput();
    if (!value) return;
    state.annotations.push({
      type: 'text',
      text: value,
      start: { x: left, y: top },
      color,
      size,
      maxWidth
    });
    refreshToolbar();
    draw();
  }

  function cancelTextInput() {
    textInput?.remove();
    textInput = null;
  }

  /* ---------------------------------------------------------------- events */

  /** Map pointer coordinates back to image logical space (handles scaled tall long-captures). */
  function pointFrom(event) {
    const box = canvas.getBoundingClientRect();
    const viewport = state.frame?.viewport;
    const scaleX = viewport?.width && box.width ? viewport.width / box.width : 1;
    const scaleY = viewport?.height && box.height ? viewport.height / box.height : 1;
    return {
      x: (event.clientX - box.left) * scaleX,
      y: (event.clientY - box.top) * scaleY
    };
  }

  function normalizeRect(start, end) {
    return {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      w: Math.abs(end.x - start.x),
      h: Math.abs(end.y - start.y)
    };
  }

  function onPointerDown(event) {
    if (state.busy) return;
    hideTargetMenu();
    hidePresetMenu();

    if (event.button === 2) {
      if (textInput) { cancelTextInput(); return; }
      if (state.mode) { setMode(null); return; }
      teardown();
      return;
    }
    if (event.button !== 0) return;
    const point = pointFrom(event);

    if (state.longCapture) return;

    if (state.selection && state.mode) {
      if (state.mode === 'text') {
        if (textInput) commitTextInput();
        startTextInput(point);
        return;
      }
      state.drafting = {
        type: state.mode,
        color: state.color,
        start: point,
        end: point,
        rect: { x: point.x, y: point.y, w: 0, h: 0 },
        path: state.mode === 'pen' ? [point] : undefined
      };
      draw();
      return;
    }

    if (state.mode === 'text' && !state.selection) {
      if (textInput) commitTextInput();
      startTextInput(point);
      return;
    }

    if (state.selection && !state.mode) {
      const sel = state.selection;
      const inside = point.x >= sel.x && point.x <= sel.x + sel.w &&
                     point.y >= sel.y && point.y <= sel.y + sel.h;
      if (inside) {
        const now = Date.now();
        const near = state.lastClickPos &&
          Math.abs(point.x - state.lastClickPos.x) + Math.abs(point.y - state.lastClickPos.y) <= 6;
        if (now - state.lastClickAt < DOUBLE_CLICK_MS && near) {
          void sendToAi();
          return;
        }
        state.lastClickAt = now;
        state.lastClickPos = point;
        return;
      }
      state.annotations = [];
    }

    cancelTextInput();
    toggleQuestionBox(false);
    hideCaptureHint();
    state.selecting = true;
    state.anchor = point;
    state.selection = { x: point.x, y: point.y, w: 0, h: 0 };
    toolbar.hidden = true;
    colorsPanel.hidden = true;
    draw();
  }

  function onPointerMove(event) {
    if (!canvas || state.busy) return;
    const point = pointFrom(event);
    state.lastPointer = point;

    if (state.drafting) {
      state.drafting.end = point;
      state.drafting.rect = normalizeRect(state.drafting.start, point);
      if (state.drafting.type === 'pen') state.drafting.path.push(point);
      draw();
      return;
    }

    if (state.selecting) {
      state.selection = normalizeRect(state.anchor, point);
      draw();
    }
  }

  function onPointerUp() {
    if (state.drafting) {
      const item = state.drafting;
      state.drafting = null;
      if (item.type === 'mosaic') item.pattern = buildMosaicPattern(item.rect);
      if (item.rect.w > 1 || item.rect.h > 1) state.annotations.push(item);
      refreshToolbar();
      draw();
      return;
    }

    if (state.selecting) {
      state.selecting = false;
      const sel = state.selection;
      if (!sel || sel.w < MIN_SELECTION || sel.h < MIN_SELECTION) {
        state.selection = null;
        draw();
        showCaptureHint();
        return;
      }
      draw();
      toolbar.hidden = false;
      refreshToolbar();
    }
  }

  /* ---------------------------------------------------------- target menu */

  function targetLabelText(choice) {
    const provider = choice?.provider === 'gemini' ? 'Gemini' : 'GPT';
    if (choice?.kind === 'conversation' && choice.title) {
      return `${provider} · ${choice.title}`;
    }
    return `${provider} · ${t('当日对话')}`;
  }

  function updateTargetButton() {
    if (!sendMainButton || !targetLabel) return;
    const label = targetLabelText(targetChoice);
    targetLabel.textContent = label;
    if (sendProviderDot) {
      sendProviderDot.dataset.provider = targetChoice?.provider === 'gemini' ? 'gemini' : 'chatgpt';
    }
    const fullTip = `${t('发送给 AI')} → ${label}`;
    sendMainButton.setAttribute('aria-label', fullTip);
    sendMainButton.title = fullTip;
  }

  function hideTargetMenu() {
    if (!targetMenu) return;
    targetMenu.hidden = true;
    targetButton?.setAttribute('aria-expanded', 'false');
  }

  function selectTarget(choice) {
    targetChoice = { ...choice };
    updateTargetButton();
    hideTargetMenu();
  }

  function renderTargetMenu(options, notice = '') {
    if (!targetMenu) return;
    targetMenu.replaceChildren();
    let group = '';
    for (const option of options) {
      const nextGroup = option.kind === 'daily'
        ? '当日对话'
        : (option.isOpen ? '已打开的对话' : '历史对话');
      if (nextGroup !== group) {
        if (group) {
          const divider = document.createElement('div');
          divider.className = 'st-menu-divider';
          targetMenu.append(divider);
        }
        const heading = document.createElement('div');
        heading.className = 'st-menu-heading';
        heading.textContent = t(nextGroup);
        targetMenu.append(heading);
      }
      group = nextGroup;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'st-menu-item st-target-option';
      button.setAttribute('role', 'option');
      button.dataset.selected = targetChoice?.provider === option.provider && targetChoice?.kind === option.kind &&
        (option.kind === 'daily' || option.url === targetChoice.url) ? '1' : '0';

      const badge = document.createElement('span');
      badge.className = 'st-menu-badge';
      badge.dataset.provider = option.provider === 'gemini' ? 'gemini' : 'chatgpt';
      badge.textContent = option.provider === 'gemini' ? 'Gemini' : 'GPT';

      const labelSpan = document.createElement('span');
      labelSpan.textContent = option.kind === 'daily' ? t('当日对话') : option.title;

      button.append(badge, labelSpan);
      button.title = `${badge.textContent} · ${labelSpan.textContent}`;
      button.addEventListener('click', event => {
        event.stopPropagation();
        selectTarget(option);
      });
      targetMenu.append(button);
    }
    if (notice) {
      const empty = document.createElement('div');
      empty.className = 'st-menu-empty';
      empty.textContent = notice;
      targetMenu.append(empty);
    }
    positionToolbar();
  }

  async function toggleTargetMenu() {
    if (!targetMenu || !targetButton) return;
    if (!targetMenu.hidden) {
      hideTargetMenu();
      return;
    }
    hidePresetMenu();
    targetMenu.hidden = false;
    targetButton.setAttribute('aria-expanded', 'true');
    const request = ++targetRequest;
    const daily = defaultProvider === 'gemini'
      ? [
          { provider: 'gemini', kind: 'daily', url: '', title: '' },
          { provider: 'chatgpt', kind: 'daily', url: '', title: '' }
        ]
      : [
          { provider: 'chatgpt', kind: 'daily', url: '', title: '' },
          { provider: 'gemini', kind: 'daily', url: '', title: '' }
        ];

    // Phase 1: Instant zero-injection fetch of open AI tabs so the menu feels snappy.
    let quickOpen = [];
    try {
      const quick = await chrome.runtime.sendMessage({ type: 'listQuickTargets' });
      if (quick?.ok && Array.isArray(quick.openTargets)) {
        quickOpen = quick.openTargets.map(item => ({
          provider: item.provider === 'gemini' ? 'gemini' : 'chatgpt',
          kind: 'conversation',
          url: String(item.url || ''),
          title: String(item.title || '').replace(/\s+/g, ' ').trim(),
          isOpen: true
        })).filter(item => item.url && item.title);
      }
    } catch {}
    if (request !== targetRequest || !targetMenu) return;
    renderTargetMenu([...daily, ...quickOpen], t('正在读取历史对话…'));

    // Phase 2: Async hydration of sidebar history without blocking menu open.
    let reply;
    try {
      reply = await chrome.runtime.sendMessage({ type: 'listChatTargets' });
    } catch {
      reply = { ok: false };
    }
    if (request !== targetRequest || !targetMenu) return;

    const options = [...daily];
    const seen = new Set();
    for (const item of [...quickOpen, ...(reply?.items || [])]) {
      const url = String(item.url || '');
      const title = String(item.title || '').replace(/\s+/g, ' ').trim();
      if (!url || !title || seen.has(url)) continue;
      seen.add(url);
      const provider = item.provider === 'gemini' ? 'gemini' : 'chatgpt';
      options.push({ provider, kind: 'conversation', url, title, isOpen: item.isOpen === true });
    }
    renderTargetMenu(options, options.length === daily.length ? t('没有其他可用对话') : '');
  }

  /* ------------------------------------------------------------------ tools */

  function setMode(mode) {
    if (state.longCapture) return;
    state.mode = state.mode === mode ? null : mode;
    if (state.mode !== 'text') cancelTextInput();
    canvas.style.cursor = state.mode ? 'crosshair' : 'default';
    for (const swatch of colorsPanel.querySelectorAll('.st-swatch')) {
      swatch.dataset.active = swatch.dataset.color === state.color ? '1' : '0';
    }
    refreshToolbar();
    draw();

    if (state.mode === 'text') openTextEditorAtDefaultPoint();
  }

  function openTextEditorAtDefaultPoint() {
    const sel = state.selection;
    const viewport = state.frame?.viewport || { width: window.innerWidth, height: window.innerHeight };

    let point = state.lastPointer
      ? { ...state.lastPointer }
      : sel
        ? { x: sel.x + sel.w / 2, y: sel.y + sel.h / 2 }
        : { x: viewport.width / 2, y: viewport.height / 2 };

    if (sel && !pointInRect(point, sel)) {
      point = { x: sel.x + sel.w / 2, y: sel.y + sel.h / 2 };
    }
    if (overlapsPanel(logicalToClient(point))) {
      point = sel
        ? { x: sel.x + sel.w / 2, y: sel.y + sel.h / 2 }
        : { x: viewport.width / 2, y: viewport.height / 2 };
    }
    point.x = Math.max(8, Math.min(point.x, viewport.width - 8));
    point.y = Math.max(8, Math.min(point.y, viewport.height - 8));

    startTextInput(point);
  }

  function pointInRect(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w &&
           point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function overlapsPanel(point) {
    for (const panel of [toolbar, colorsPanel, questionBox]) {
      if (!panel || panel.hidden) continue;
      const box = panel.getBoundingClientRect();
      if (point.x >= box.left && point.x <= box.right &&
          point.y >= box.top && point.y <= box.bottom) return true;
    }
    return false;
  }

  function undo() {
    state.annotations.pop();
    refreshToolbar();
    draw();
  }

  /* ---------------------------------------------------------------- export */

  function renderResult() {
    const sel = state.selection;
    if (!sel) return null;
    if (textInput) commitTextInput();
    const { bitmap } = state.frame;
    const scaleX = bitmap.width / state.frame.viewport.width;
    const scaleY = bitmap.height / state.frame.viewport.height;

    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(sel.w * scaleX));
    out.height = Math.max(1, Math.round(sel.h * scaleY));
    const outCtx = out.getContext('2d');

    outCtx.drawImage(
      bitmap,
      Math.round(sel.x * scaleX), Math.round(sel.y * scaleY),
      Math.round(sel.w * scaleX), Math.round(sel.h * scaleY),
      0, 0, out.width, out.height
    );

    const previous = ctx;
    ctx = outCtx;
    outCtx.save();
    outCtx.setTransform(scaleX, 0, 0, scaleY, -sel.x * scaleX, -sel.y * scaleY);
    for (const item of state.annotations) drawItem(item);
    outCtx.restore();
    ctx = previous;

    return out;
  }

  async function decodeDataUrl(dataUrl) {
    const comma = dataUrl.indexOf(',');
    if (comma < 0) throw Error('截图数据格式无效。');
    const meta = dataUrl.slice(0, comma);
    const payload = dataUrl.slice(comma + 1);
    if (!/;base64$/i.test(meta)) throw Error('截图数据不是 base64。');

    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const type = meta.slice(5).replace(/;base64$/i, '') || 'image/png';
    return createImageBitmap(new Blob([bytes], { type }));
  }

  function stamp() {
    const now = new Date();
    const pad = value => String(value).padStart(2, '0');
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_` +
           `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  }

  async function saveAndCopy() {
    if (state.busy) return;
    const result = renderResult();
    if (!result) return;
    state.busy = true;
    try {
      const blob = await new Promise(resolve => result.toBlob(resolve, 'image/png'));
      if (!blob) throw Error('导出图片失败。');

      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      } catch (error) {
        console.warn('ShotThink could not copy to clipboard', error);
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `shotthink-${stamp()}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      teardown();
    } catch (error) {
      console.error('ShotThink save failed', error);
      state.busy = false;
    }
  }

  async function sendToAi() {
    if (state.busy) return;
    const result = renderResult();
    if (!result) return;
    state.busy = true;
    try {
      const dataUrl = result.toDataURL('image/png');
      const question = questionInput?.value.trim() || '';
      const reply = await chrome.runtime.sendMessage({
        type: 'enqueueCapture',
        dataUrl,
        question,
        presetId: state.selectedPreset?.id || '',
        provider: targetChoice?.provider || defaultProvider,
        targetKind: targetChoice?.kind || 'daily',
        targetUrl: targetChoice?.kind === 'conversation' ? targetChoice.url : '',
        targetTitle: targetChoice?.kind === 'conversation' ? targetChoice.title : '',
        name: `shotthink-${stamp()}.png`
      });
      if (!reply?.ok) throw Error(reply?.error || t('发送失败，请到设置页查看记录。'));
      teardown();
    } catch (error) {
      console.error('ShotThink send failed', error);
      state.busy = false;
      if (root) showToast(error.message);
    }
  }

  /* ------------------------------------------------------------ long capture */

  function showToast(text) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'st-toast';
      root.append(toast);
    }
    toast.textContent = text;
    toast.hidden = false;
  }

  function showCaptureHint() {
    if (!captureHint) return;
    captureHint.hidden = false;
    captureHint.classList.remove('is-leaving');
  }

  function hideCaptureHint() {
    if (!captureHint || captureHint.hidden) return;
    const current = captureHint;
    current.classList.add('is-leaving');
    setTimeout(() => {
      if (captureHint !== current) return;
      current.hidden = true;
      current.classList.remove('is-leaving');
    }, 240);
  }

  function hideToast() {
    if (toast) toast.hidden = true;
  }

  async function runLongCapture() {
    if (state.busy || state.longCapture) return;
    const sel = state.selection;
    if (!sel) return;

    state.busy = true;
    state.longCapture = true;
    cancelTextInput();
    hideTargetMenu();
    hidePresetMenu();
    toggleQuestionBox(false);
    refreshToolbar();
    draw();
    showToast(t('页面正在滚动，请稍候。'));

    try {
      const reply = await chrome.runtime.sendMessage({
        type: 'captureLongPage',
        windowId: state.windowId,
        selection: { x: sel.x, y: sel.y, w: sel.w, h: sel.h }
      });
      if (!reply?.ok) throw Error(reply?.error || '长截图失败。');

      const { slices, viewport } = reply;
      if (!slices?.length) throw Error('没有采集到任何内容。');

      const bitmaps = [];
      for (const slice of slices) {
        bitmaps.push(await decodeDataUrl(slice.dataUrl));
      }

      const dpr = window.devicePixelRatio || 1;
      const bitmapScale = bitmaps[0].width / viewport.width;
      const documentHeight = viewport.scrollHeight;

      const stitched = document.createElement('canvas');
      stitched.width = Math.round(sel.w * bitmapScale);
      const lastBottom = slices.at(-1).scrollY + viewport.height;
      stitched.height = Math.round(Math.min(documentHeight, lastBottom) * bitmapScale) -
                        Math.round(slices[0].scrollY * bitmapScale);
      const stitchCtx = stitched.getContext('2d');

      slices.forEach((slice, index) => {
        const bitmap = bitmaps[index];
        const sourceX = Math.round(sel.x * bitmapScale);
        const sourceW = Math.round(sel.w * bitmapScale);
        const y = Math.round((slice.scrollY - slices[0].scrollY) * bitmapScale);
        const available = stitched.height - y;
        if (available <= 0) return;
        const sourceH = Math.min(bitmap.height, available);
        stitchCtx.drawImage(bitmap, sourceX, 0, sourceW, sourceH, 0, y, sourceW, sourceH);
      });

      hideToast();

      const stitchedBitmap = await createImageBitmap(stitched);
      state.frame = {
        bitmap: stitchedBitmap,
        viewport: { width: stitched.width / dpr, height: stitched.height / dpr, scrollHeight: stitched.height },
        scale: dpr,
        isTall: true
      };
      state.longCapture = false;
      state.busy = false;
      state.annotations = [];
      state.selection = { x: 0, y: 0, w: stitched.width / dpr, h: stitched.height / dpr };
      state.mode = null;

      resizeCanvas();
      refreshToolbar();
      draw();
    } catch (error) {
      console.error('ShotThink long capture failed', error);
      hideToast();
      state.longCapture = false;
      state.busy = false;
      refreshToolbar();
      draw();
    }
  }

  function fitTallCanvas() {
    if (!canvas || !state.frame) return;
    const { viewport } = state.frame;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const fit = Math.min(1, vw / viewport.width, vh / viewport.height);
    canvas.style.width = `${viewport.width * fit}px`;
    canvas.style.height = `${viewport.height * fit}px`;
    canvas.style.left = `${(vw - viewport.width * fit) / 2}px`;
    canvas.style.top = `${(vh - viewport.height * fit) / 2}px`;
  }

  /* ------------------------------------------------------------------ open */

  async function open(windowId) {
    if (state.open) return;
    state.open = true;
    state.windowId = windowId;

    let reply;
    try {
      reply = await chrome.runtime.sendMessage({ type: 'captureFrame', windowId });
    } catch (error) {
      console.error('ShotThink could not capture the frame', error);
      state.open = false;
      return;
    }
    if (!reply?.ok) {
      console.error('ShotThink capture refused:', reply?.error);
      state.open = false;
      return;
    }

    if (reply.prefs?.language && typeof globalThis.shotThinkSetLanguage === 'function') {
      globalThis.shotThinkSetLanguage(reply.prefs.language);
    }
    const requested = Number(reply.prefs?.toolbarScale);
    state.toolbarScale = Number.isFinite(requested) && requested >= 16 && requested <= 44
      ? requested
      : DEFAULT_BUTTON_PX;

    if (reply.prefs?.annotateColor) state.color = reply.prefs.annotateColor;
    const savedSize = Number(reply.prefs?.annotateFontSize);
    if (FONT_SIZES.includes(savedSize)) state.fontSize = savedSize;
    defaultProvider = reply.prefs?.defaultProvider === 'gemini' ? 'gemini' : 'chatgpt';
    state.presets = Array.isArray(reply.prefs?.presets) ? reply.prefs.presets : [];
    state.selectedPreset = null;

    if (reply.prefs?.lastTarget && reply.prefs.lastTarget.provider) {
      targetChoice = {
        provider: reply.prefs.lastTarget.provider === 'gemini' ? 'gemini' : 'chatgpt',
        kind: reply.prefs.lastTarget.kind === 'conversation' && reply.prefs.lastTarget.url ? 'conversation' : 'daily',
        url: reply.prefs.lastTarget.url || '',
        title: reply.prefs.lastTarget.title || ''
      };
    } else {
      targetChoice = { provider: defaultProvider, kind: 'daily', url: '', title: '' };
    }

    const bitmap = await decodeDataUrl(reply.dataUrl);
    const scale = reply.viewport.width ? bitmap.width / reply.viewport.width : 1;

    state.frame = { bitmap, dataUrl: reply.dataUrl, viewport: reply.viewport, scale, isTall: false };

    buildDom();
    buildToolbar();
    resizeCanvas();

    captureHint = document.createElement('div');
    captureHint.className = 'st-capture-hint';
    captureHint.setAttribute('role', 'status');
    const hintIcon = document.createElement('span');
    hintIcon.innerHTML = SVG.capture;
    hintIcon.setAttribute('aria-hidden', 'true');
    const hintLabel = document.createElement('span');
    hintLabel.textContent = t('选择截图区域');
    const hintSub = document.createElement('span');
    hintSub.className = 'st-hint-sub';
    hintSub.textContent = 'ESC';
    captureHint.append(hintIcon, hintLabel, hintSub);
    root.append(captureHint);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('resize', onWindowResize, { passive: true });
    window.addEventListener('keydown', onWindowKeyDown, { capture: true });
    showCaptureHint();
  }

  globalThis.shotThinkOverlay = { open, teardown };

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'shotthink:longProgress') {
      if (toast && state.longCapture) {
        toast.textContent = `${t('准备截图…')} ${message.index + 1}/${message.total}`;
      }
      return;
    }
    if (message.type !== 'shotthink:capture') return;
    open(message.windowId).then(
      () => reply({ ok: true }),
      error => reply({ ok: false, error: error.message })
    );
    return true;
  });
})();
