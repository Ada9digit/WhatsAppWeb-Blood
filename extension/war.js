// WhatsAppWeb-Blood: privacy blur + camera background blur for WhatsApp Web.
// Loaded as a content script (world MAIN) into the WhatsAppWeb-Blood window only. ASCII only.
(() => {
  "use strict";
  if (window.top !== window) return; // the native host injects into every frame
  const KEY = "war-settings";
  // WhatsApp removes window.localStorage later; keep our own reference from before its scripts run.
  let LS = null;
  try { LS = window.localStorage; } catch (_) {}
  const CLS = {
    contactNames: "war-hide-contact-names",
    contactPhotos: "war-hide-contact-photos",
    media: "war-hide-media",
    messagePreview: "war-hide-message-preview",
    inChatMessages: "war-hide-inchat-messages"
  };
  const LABEL = {
    contactNames: "Blur contact names",
    contactPhotos: "Blur contact photos",
    media: "Blur images and videos",
    messagePreview: "Blur message previews",
    inChatMessages: "Blur messages in the open chat",
    blurBg: "Blur camera background (when a call starts)"
  };
  let cur = {};
  try { cur = JSON.parse(LS.getItem(KEY) || "{}") || {}; } catch (_) { cur = {}; }
  window.__war_cfg = cur;
  const save = () => { try { LS.setItem(KEY, JSON.stringify(cur)); } catch (_) {} };

  const css = `
    html.war-hide-contact-names #pane-side [data-testid="cell-frame-title"],
    html.war-hide-contact-names header [data-testid="conversation-info-header"] span[dir="auto"][title] { filter: blur(7px) !important; }
    html.war-hide-contact-photos #pane-side [data-testid="cell-frame-avatar"],
    html.war-hide-contact-photos #pane-side [data-testid="avatar"],
    html.war-hide-contact-photos #pane-side img:not([class*="emoji"]),
    html.war-hide-contact-photos #pane-side [data-icon^="default-"],
    html.war-hide-contact-photos #main header img:not([class*="emoji"]),
    html.war-hide-contact-photos #main header [data-icon^="default-"] { filter: blur(9px) !important; }
    html.war-hide-media [data-testid="msg-container"] img,
    html.war-hide-media [data-testid="msg-container"] video,
    html.war-hide-media [data-testid="media-viewer"],
    html.war-hide-media [data-testid="document-thumb"] { filter: blur(12px) !important; }
    html.war-hide-message-preview #pane-side [data-testid="cell-frame-secondary"] [dir="auto"],
    html.war-hide-message-preview #pane-side [data-testid="last-msg-status"] { filter: blur(7px) !important; }
    html.war-hide-inchat-messages [data-testid="msg-container"] .selectable-text { filter: blur(7px) !important; }
    html.war-hide-contact-names #pane-side [data-testid="cell-frame-title"]:hover,
    html.war-hide-contact-names header [data-testid="conversation-info-header"] span[dir="auto"][title]:hover,
    html.war-hide-contact-photos #pane-side [data-testid="cell-frame-avatar"]:hover,
    html.war-hide-contact-photos #pane-side [data-testid="avatar"]:hover,
    html.war-hide-contact-photos #pane-side img:not([class*="emoji"]):hover,
    html.war-hide-contact-photos #pane-side [data-icon^="default-"]:hover,
    html.war-hide-contact-photos #main header img:not([class*="emoji"]):hover,
    html.war-hide-contact-photos #main header [data-icon^="default-"]:hover,
    html.war-hide-media [data-testid="msg-container"] img:hover,
    html.war-hide-media [data-testid="msg-container"] video:hover,
    html.war-hide-media [data-testid="media-viewer"]:hover,
    html.war-hide-media [data-testid="document-thumb"]:hover,
    html.war-hide-message-preview #pane-side [data-testid="cell-frame-secondary"] [dir="auto"]:hover,
    html.war-hide-message-preview #pane-side [data-testid="last-msg-status"]:hover,
    html.war-hide-inchat-messages [data-testid="msg-container"] .selectable-text:hover { filter: none !important; }
  `;

  function installCss() {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css + PANEL_CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch (_) {
      const style = document.createElement("style");
      style.textContent = css + PANEL_CSS;
      (document.head || document.documentElement).append(style);
    }
  }
  function apply() {
    const root = document.documentElement;
    if (!root) return;
    for (const [key, cls] of Object.entries(CLS)) root.classList.toggle(cls, !!cur[key]);
  }

  // Own camera: blurred through a canvas only when the setting is on as the camera starts (a plain camera costs nothing).
  const blurOn = () => !!cur.blurBg;
  try {
    const md = navigator.mediaDevices;
    const gum = md && md.getUserMedia && md.getUserMedia.bind(md);
    if (gum) {
      md.getUserMedia = async (...a) => {
        let st = await gum(...a);
        try { if (st.getVideoTracks().length && blurOn()) st = blurStream(st); } catch (_) {}
        return st;
      };
    }
  } catch (_) {}

  // Background blur: not person segmentation. The picture is blurred except a soft oval in the middle,
  // which is where a face usually is. Wraps the camera at getUserMedia time; the flag is read per frame.
  function blurStream(src) {
    const vt = src.getVideoTracks()[0];
    const set = vt.getSettings();
    const w = set.width || 640, h = set.height || 480;
    const vid = document.createElement("video");
    vid.muted = true; vid.playsInline = true;
    vid.srcObject = new MediaStream([vt]);
    vid.play().catch(() => {});
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    const mask = document.createElement("canvas"); mask.width = w; mask.height = h;
    const mx = mask.getContext("2d");
    let running = true;
    const draw = () => {
      if (!running) return;
      if (vid.readyState >= 2) {
        if (blurOn()) {
          ctx.filter = "blur(10px)";
          ctx.drawImage(vid, 0, 0, w, h);
          ctx.filter = "none";
          mx.globalCompositeOperation = "source-over";
          mx.clearRect(0, 0, w, h);
          mx.drawImage(vid, 0, 0, w, h);
          mx.globalCompositeOperation = "destination-in";
          mx.save();
          mx.translate(w / 2, h * 0.5);
          mx.scale(w * 0.34, h * 0.52);
          const g = mx.createRadialGradient(0, 0, 0.6, 0, 0, 1);
          g.addColorStop(0, "rgba(0,0,0,1)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          mx.fillStyle = g;
          mx.fillRect(-1, -1, 2, 2);
          mx.restore();
          ctx.drawImage(mask, 0, 0);
        } else {
          ctx.drawImage(vid, 0, 0, w, h);
        }
      }
      if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(draw); else setTimeout(draw, 33);
    };
    draw();
    const out = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...src.getAudioTracks()]);
    const ot = out.getVideoTracks()[0];
    const stop = ot.stop.bind(ot);
    ot.stop = () => { running = false; vt.stop(); stop(); };
    vt.addEventListener("ended", () => { running = false; });
    return out;
  }

  // Settings panel: opened by our logo. Material 3 Expressive look; colours come from the logo (green + amber).
  // No innerHTML: WhatsApp Web enforces Trusted Types.
  const PANEL_CSS = `
    #war-acc{position:fixed;left:13px;bottom:104px;width:38px;height:38px;z-index:2147483647;border:2px solid #f5a623;padding:0;margin:0;border-radius:50%;background:#006c47;color:#fff;font:700 15px "Segoe UI",system-ui,sans-serif;text-transform:uppercase;cursor:pointer;transition:transform .35s cubic-bezier(.34,1.8,.5,1)}
    #war-acc:hover{transform:scale(1.1)}
    #war-gear{position:fixed;left:13px;bottom:150px;width:38px;height:38px;z-index:2147483647;border:0;padding:0;margin:0;border-radius:13px;background:transparent;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35);transition:transform .35s cubic-bezier(.34,1.8,.5,1),border-radius .25s}
    #war-gear img{display:block;width:100%;height:100%;border-radius:inherit}
    #war-gear:hover{transform:scale(1.12)}
    #war-gear[aria-expanded="true"]{border-radius:50%}
    #war-pick{--card:#ffffff;--on:#161d19;--track:#dbe5dd;position:fixed;left:60px;bottom:96px;min-width:220px;max-width:300px;max-height:60vh;overflow:auto;z-index:2147483647;padding:6px;border-radius:22px;background:var(--card);color:var(--on);font:600 14px "Segoe UI",system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.38)}
    #war-pick.war-dark{--card:#1c2620;--on:#e0ebe3;--track:#2e3a33}
    #war-pick button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:7px 10px 7px 7px;border-radius:16px;cursor:pointer}
    #war-pick button:hover,#war-pick button:focus-visible{background:var(--track)}
    #war-pick .war-av{width:34px;height:34px;border-radius:17px;display:grid;place-items:center;background:var(--track);text-transform:uppercase;flex:none}
    #war-dl{position:fixed;left:13px;bottom:196px;width:38px;height:38px;z-index:2147483647;display:grid;place-items:center;border:0;padding:0;margin:0;border-radius:19px;background:#006c47;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35);transition:transform .35s cubic-bezier(.34,1.8,.5,1),border-radius .25s}
    #war-dl:hover{transform:scale(1.1);border-radius:13px}
    #war-dl:focus-visible{outline:2px solid #f5a623;outline-offset:2px}
    #war-dl svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    #war-panel{--bg:#eef5ef;--card:#ffffff;--on:#161d19;--mut:#526057;--pri:#006c47;--onpri:#ffffff;--tone:#cdebd9;--ontone:#00391f;--out:#718078;--track:#dbe5dd;--acc:#ffddb0;--onacc:#4a2c00;
      position:fixed;left:70px;bottom:8px;width:344px;max-width:calc(100vw - 80px);max-height:calc(100vh - 16px);box-sizing:border-box;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;z-index:2147483647;padding:12px;border-radius:32px;background:var(--bg);color:var(--on);font:400 13px/1.35 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;text-align:left;box-shadow:0 18px 50px rgba(0,0,0,.38),0 2px 8px rgba(0,0,0,.2);transform-origin:bottom left;animation:war-in .42s cubic-bezier(.34,1.45,.5,1)}
    #war-panel.war-dark{--bg:#101713;--card:#1c2620;--on:#e0ebe3;--mut:#9fb0a5;--pri:#4fe09a;--onpri:#003821;--tone:#0f5134;--ontone:#b8f5d2;--out:#83938a;--track:#2e3a33;--acc:#5c3d00;--onacc:#ffddb0}
    #war-panel[hidden]{display:none}
    :where(#war-panel) *{box-sizing:border-box;margin:0}
    #war-panel svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
    #war-panel button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;text-align:left}
    #war-panel a{text-decoration:none;color:inherit;cursor:pointer}
    #war-panel :focus-visible,#war-gear:focus-visible,#war-acc:focus-visible{outline:2px solid #f5a623;outline-offset:2px}
    .war-head{display:flex;align-items:center;gap:12px;padding:4px 4px 12px}
    .war-head img{width:52px;height:52px;border-radius:16px;flex:none}
    .war-name{font:700 17px/1.2 "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif;letter-spacing:-.01em}
    .war-sub{color:var(--mut);font-size:12px}
    #war-panel .war-x{margin-left:auto;width:36px;height:36px;border-radius:18px;display:grid;place-items:center;background:var(--card);flex:none;transition:border-radius .2s}
    #war-panel .war-x:hover{border-radius:12px}
    .war-hero{background:linear-gradient(135deg,#006b45,#1fb863);color:#fff;border-radius:28px;padding:16px}
    .war-hero-t{font:700 22px/1.15 "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif}
    .war-hero-s{opacity:.9;font-size:12px;margin-top:2px}
    .war-meter{display:flex;gap:4px;margin:12px 0}
    .war-meter i{height:8px;flex:1;border-radius:4px;background:rgba(255,255,255,.3);transition:background .25s,flex-grow .4s cubic-bezier(.34,1.6,.5,1)}
    .war-meter i.on{background:#ffc25c;flex-grow:1.7}
    #war-panel .war-all{display:block;width:100%;height:44px;border-radius:22px;background:#fff;color:#00472d;font-weight:700;text-align:center;transition:border-radius .25s,transform .25s cubic-bezier(.34,1.8,.5,1)}
    #war-panel .war-all:hover{border-radius:14px}
    #war-panel .war-all:active{transform:scale(.96)}
    .war-label{margin:16px 12px 6px!important;color:var(--pri);font-weight:700;font-size:12px}
    .war-group{display:flex;flex-direction:column;gap:3px;border-radius:24px;overflow:hidden}
    #war-panel .war-row{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 12px;background:var(--card);border-radius:6px}
    #war-panel .war-row:hover{background:color-mix(in srgb,var(--card),var(--pri) 9%)}
    #war-panel .war-group .war-row:focus-visible{outline-offset:-3px}
    .war-ic{width:38px;height:38px;border-radius:13px;display:grid;place-items:center;background:var(--track);color:var(--mut);flex:none;transition:border-radius .35s cubic-bezier(.34,1.8,.5,1),background .2s}
    [aria-checked="true"] .war-ic{border-radius:19px;background:var(--tone);color:var(--ontone)}
    .war-txt{flex:1;min-width:0}
    .war-t{display:block;font-weight:600}
    .war-d{display:block;color:var(--mut);font-size:11.5px}
    .war-sw{position:relative;width:48px;height:28px;border-radius:14px;border:2px solid var(--out);background:var(--track);flex:none;transition:background .2s,border-color .2s}
    .war-sw b{position:absolute;top:5px;left:5px;width:14px;height:14px;border-radius:7px;background:var(--out);display:grid;place-items:center;transition:all .35s cubic-bezier(.34,1.7,.5,1)}
    .war-sw b svg{width:14px!important;height:14px!important;stroke-width:3!important;opacity:0}
    [aria-checked="true"] .war-sw{background:var(--pri);border-color:var(--pri)}
    [aria-checked="true"] .war-sw b{top:2px;left:22px;width:20px;height:20px;border-radius:10px;background:var(--onpri);color:var(--pri)}
    [aria-checked="true"] .war-sw b svg{opacity:1}
    .war-av{width:38px;height:38px;border-radius:19px;display:grid;place-items:center;background:var(--track);font-weight:700;flex:none;text-transform:uppercase}
    .war-me .war-av{border-radius:13px;background:var(--acc);color:var(--onacc)}
    .war-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px!important}
    #war-panel .war-btn{display:flex;align-items:center;justify-content:center;gap:8px;flex:1 1 40%;height:44px;border-radius:22px;background:var(--tone);color:var(--ontone);font-weight:600;transition:border-radius .25s}
    #war-panel .war-btn:hover{border-radius:14px}
    #war-panel .war-btn.war-fill{background:var(--pri);color:var(--onpri);flex-basis:100%}
    @keyframes war-in{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:reduce){#war-panel,#war-panel *,#war-gear,#war-acc,#war-dl{animation:none!important;transition:none!important}}
  `;
  const ICONS = {
    contactNames: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 20c1-4 4-6 8-6s7 2 8 6",
    contactPhotos: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6.5 18c1.5-2 3.3-3 5.5-3s4 1 5.5 3",
    media: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M4 17l5-5 4 4 3-3 4 4 M15 9h.01",
    messagePreview: "M4 6h16 M4 12h11 M4 18h14",
    inChatMessages: "M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z M8 10h8 M8 13h5",
    blurBg: "M4 7h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z M15 11l6-3v8l-6-3",
    top: "M12 20V8 M6 13l6-6 6 6 M5 4h14",
    frame: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M4 9h16",
    add: "M12 5v14 M5 12h14",
    folder: "M4 6h5l2 2h9v11H4z",
    reload: "M20 12a8 8 0 1 1-2.5-5.8 M20 4v5h-5",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01",
    update: "M12 4v11 M7 11l5 5 5-5 M5 20h14",
    close: "M6 6l12 12 M18 6L6 18",
    check: "M5 12l5 5 9-10"
  };
  const DESC = {
    contactNames: "Chat list and chat header",
    contactPhotos: "Avatars, hover to peek",
    media: "Photos, videos, documents",
    messagePreview: "Last message in the list",
    inChatMessages: "Text bubbles, hover to read"
  };
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const icon = name => {
    const NS = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", ICONS[name]);
    s.append(p);
    return s;
  };
  const logoImg = () => { const i = el("img"); i.src = ICON; i.alt = ""; return i; };
  const lead = (name) => { const b = el("span", "war-ic"); b.append(icon(name)); return b; };
  const texts = (title, desc) => {
    const t = el("span", "war-txt");
    t.append(el("span", "war-t", title));
    if (desc) t.append(el("span", "war-d", desc));
    return t;
  };
  const toggle = (name, title, desc, on, change) => {
    const row = el("button", "war-row");
    row.type = "button"; row.dataset.key = name;
    row.setAttribute("role", "switch"); row.setAttribute("aria-checked", String(!!on));
    const sw = el("span", "war-sw"); const thumb = el("b"); thumb.append(icon("check")); sw.append(thumb);
    row.append(lead(name), texts(title, desc), sw);
    row.onclick = () => {
      const v = row.getAttribute("aria-checked") !== "true";
      row.setAttribute("aria-checked", String(v));
      change(v);
    };
    return row;
  };
  const action = (name, text, href, cls) => {
    const a = el("a", "war-btn" + (cls ? " " + cls : ""));
    a.href = href;
    a.append(icon(name), document.createTextNode(text));
    return a;
  };
  const section = (box, title) => {
    box.append(el("div", "war-label", title));
    const g = el("div", "war-group");
    box.append(g);
    return g;
  };

  // The name people see on WhatsApp for the signed-in account; its number while the name is not loaded.
  const myName = () => {
    try {
      const n = window.require("WAWebConnModel").Conn.pushname;
      if (n) return String(n).trim();
    } catch (_) {}
    try {
      const n = String(LS.getItem("me-display-name") || "").replace(/^"|"$/g, "").trim();
      if (n) return n;
    } catch (_) {}
    return "";
  };
  const myNumber = () => {
    try {
      const w = String(LS.getItem("last-wid-md") || LS.getItem("last-wid") || "").replace(/^"/, "");
      const m = /^(\d{6,})/.exec(w);
      return m ? "+" + m[1] : "";
    } catch (_) { return ""; }
  };
  const fallbackName = id => id === "default" ? "Account 1" : id;
  const nameOf = id => {
    const W = window.__WAR || {};
    return (W.names && W.names[id]) || fallbackName(id);
  };
  const switchTo = id => { location.href = "whatsappweb-blood:account/" + encodeURIComponent(id); };

  // Keep the button and lists showing the real account name, and tell the program once so other accounts can show it.
  let reported = false;
  function syncName() {
    const W = window.__WAR || {};
    if (window.opener || !W.profile) return;
    const n = myName() || myNumber();
    if (!n) return;
    const changed = !W.names || W.names[W.profile] !== n;
    W.names = W.names || {};
    W.names[W.profile] = n;
    const b = document.getElementById("war-acc");
    if (b) {
      const letter = Array.from(n.replace(/^\+/, ""))[0] || "?";
      if (b.textContent !== letter) b.textContent = letter;
      b.title = n;
      b.setAttribute("aria-label", "Switch account, now " + n);
    }
    document.querySelectorAll("[data-war-name]").forEach(e => {
      if (e.dataset.warName === W.profile && e.textContent !== n) e.textContent = n;
    });
    // Only a real name is stored; the number is just a stand-in until it loads.
    if (changed && W.protocol && !reported && myName()) {
      reported = true;
      location.href = "whatsappweb-blood:name/" + encodeURIComponent(W.profile) + "/" + encodeURIComponent(n);
    }
  }

  // The small "which account" list: only when there is more than one other account (or none yet).
  function chooser() {
    let m = document.getElementById("war-pick");
    if (m) { m.remove(); return; }
    const W = window.__WAR || {};
    m = el("div"); m.id = "war-pick";
    m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Switch account");
    const c = document.body.classList;
    if (c.contains("dark") || (!c.contains("light") && matchMedia("(prefers-color-scheme: dark)").matches)) m.className = "war-dark";
    const item = (mark, label, run) => {
      const b = el("button"); b.type = "button"; b.setAttribute("role", "menuitem");
      b.append(el("span", "war-av", mark), el("span", "war-t", label));
      b.onclick = run;
      m.append(b);
    };
    for (const id of (W.accounts || [])) {
      if (id !== W.profile) item(Array.from(nameOf(id).replace(/^\+/, ""))[0] || "?", nameOf(id), () => switchTo(id));
    }
    if ((W.accounts || []).length < 2) item("+", "Add account", () => { location.href = "whatsappweb-blood:add"; });
    document.body.append(m);
  }

  let closeWired = false;
  function panel() {
    if (document.getElementById("war-gear") || !document.body) return;
    const W = window.__WAR || {};
    const gear = el("button");
    gear.id = "war-gear"; gear.type = "button";
    gear.title = "WhatsAppWeb-Blood settings";
    gear.setAttribute("aria-label", gear.title); gear.setAttribute("aria-expanded", "false");
    gear.append(logoImg());
    const box = el("div");
    box.id = "war-panel"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", gear.title);

    let accLabel = null;
    const head = el("div", "war-head");
    const who = el("div");
    who.append(el("div", "war-name", "WhatsAppWeb-Blood"),
      el("div", "war-sub", [W.profile ? nameOf(W.profile) : "", W.version ? "build " + W.version : ""].filter(Boolean).join(" \u00b7 ") || "Settings"));
    const x = el("button", "war-x"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.append(icon("close"));
    head.append(logoImg(), who, x);

    // Summary card: how many of the five chat blurs are on, and one button for all of them.
    const keys = Object.keys(CLS);
    const hero = el("div", "war-hero");
    const ht = el("div", "war-hero-t"), hs = el("div", "war-hero-s"), meter = el("div", "war-meter");
    const all = el("button", "war-all"); all.type = "button";
    for (let i = 0; i < keys.length; i++) meter.append(el("i"));
    hero.append(ht, hs, meter, all);
    const refresh = () => {
      const n = keys.filter(k => cur[k]).length;
      ht.textContent = n === 0 ? "Privacy off" : n === keys.length ? "Fully private" : "Partly private";
      hs.textContent = n + " of " + keys.length + " blurred";
      all.textContent = n === keys.length ? "Show everything" : "Blur everything";
      [...meter.children].forEach((m, i) => m.classList.toggle("on", i < n));
    };
    box.append(head, hero);

    const priv = section(box, "Blur");
    for (const k of keys) priv.append(toggle(k, LABEL[k], DESC[k], cur[k], v => { cur[k] = v; save(); apply(); refresh(); }));
    all.onclick = () => {
      const v = !keys.every(k => cur[k]);
      for (const k of keys) cur[k] = v;
      priv.querySelectorAll("[role='switch']").forEach(r => r.setAttribute("aria-checked", String(v)));
      save(); apply(); refresh();
    };

    const calls = section(box, "Calls");
    calls.append(toggle("blurBg", "Blur camera background", "Applies when a call starts", cur.blurBg, v => { cur.blurBg = v; save(); }));
    if (W.protocol) {
      calls.append(toggle("top", "Keep call window on top", "", W.calltop, v => { location.href = "whatsappweb-blood:top/" + (v ? "on" : "off"); }));
      calls.append(toggle("frame", "Frameless call window", "Drag it by the top strip", W.callframe, v => { location.href = "whatsappweb-blood:frame/" + (v ? "on" : "off"); }));

      const acc = section(box, "Accounts");
      accLabel = acc.previousSibling;
      for (const n of (W.accounts || [])) {
        const me = n === W.profile;
        const row = el(me ? "div" : "a", "war-row" + (me ? " war-me" : ""));
        if (!me) row.href = "whatsappweb-blood:account/" + encodeURIComponent(n);
        const t = texts(nameOf(n), me ? "Active now" : "Switch to this account");
        t.firstChild.dataset.warName = n;
        row.append(el("span", "war-av", nameOf(n).slice(0, 1)), t);
        acc.append(row);
      }
      const ab = el("div", "war-btns");
      ab.append(action("add", "Add account", "whatsappweb-blood:add"), action("folder", "Folder", "whatsappweb-blood:folder"));
      box.append(ab);
    }

    box.append(el("div", "war-label", "App"));
    const app = el("div", "war-btns");
    const rl = action("reload", "Reload", "#");
    rl.onclick = e => { e.preventDefault(); location.reload(); };
    app.append(rl);
    if (W.protocol) app.append(action("info", "About", "whatsappweb-blood:about"), action("update", "Check for update", "whatsappweb-blood:update", "war-fill"));
    if (W.movable) app.append(action("folder", "Move to Program Files", "whatsappweb-blood:migrate", "war-fill"));
    box.append(app);
    refresh();

    if (window.opener && W.native && !document.getElementById("war-drag")) {
      const d = document.createElement("div");
      d.id = "war-drag";
      d.style.cssText = "position:fixed;top:0;left:0;right:0;height:28px;z-index:2147483646;-webkit-app-region:drag;app-region:drag;";
      document.body.append(d);
      gear.style.cssText += "-webkit-app-region:no-drag;app-region:no-drag;";
      box.style.cssText += "-webkit-app-region:no-drag;app-region:no-drag;";
    }
    if (window.opener) {
      // Call window: same corner, clear of the call controls at the bottom.
      gear.style.cssText += "left:6px;top:4px;bottom:auto;width:28px;height:28px;";
      box.style.cssText += "left:6px;top:36px;bottom:auto;max-height:calc(100vh - 44px);";
    }
    const show = open => {
      if (open) {
        // Follow WhatsApp's own theme, then the system's.
        const c = document.body.classList;
        box.classList.toggle("war-dark", c.contains("dark") || (!c.contains("light") && matchMedia("(prefers-color-scheme: dark)").matches));
      }
      box.hidden = !open;
      gear.setAttribute("aria-expanded", String(open));
    };
    gear.onclick = () => { show(box.hidden); box.scrollTop = 0; };
    // Account button: two accounts switch at once; more than that asks which one. It never opens the settings.
    if (accLabel && !window.opener) {
      const ab = el("button", "", nameOf(W.profile).slice(0, 1));
      ab.id = "war-acc"; ab.type = "button";
      ab.title = nameOf(W.profile);
      ab.setAttribute("aria-label", "Switch account, now " + ab.title);
      ab.onclick = () => {
        show(false);
        const others = (W.accounts || []).filter(n => n !== W.profile);
        if (others.length === 1) switchTo(others[0]); else chooser();
      };
      document.body.append(ab);
    }
    // Downloads button: the list of downloaded files.
    if (W.protocol && !window.opener) {
      const dl = el("button");
      dl.id = "war-dl"; dl.type = "button"; dl.title = "Downloads";
      dl.setAttribute("aria-label", dl.title);
      dl.append(icon("update"));
      dl.onclick = () => { location.href = "whatsappweb-blood:downloads"; };
      document.body.append(dl);
    }
    x.onclick = () => show(false);
    document.body.append(box, gear);
    if (!closeWired) {
      closeWired = true;
      // Click outside or Escape closes the panel.
      const shut = () => {
        const b = document.getElementById("war-panel"), g = document.getElementById("war-gear");
        if (b) b.hidden = true;
        if (g) g.setAttribute("aria-expanded", "false");
        const m = document.getElementById("war-pick");
        if (m) m.remove();
      };
      document.addEventListener("pointerdown", e => {
        if (!e.target.closest || !e.target.closest("#war-panel, #war-gear, #war-acc, #war-pick")) shut();
      }, true);
      document.addEventListener("keydown", e => {
        const b = document.getElementById("war-panel");
        if (e.key === "Escape" && ((b && !b.hidden) || document.getElementById("war-pick"))) { e.stopPropagation(); shut(); }
      }, true);
    }
  }

  // The app window takes its taskbar and title-bar icon from the page icon: use our logo.
  const ICON = "data:image/png;base64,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";
  function logo() {
    const head = document.head || document.documentElement;
    // WhatsApp swaps its own icon in (unread badge etc.): drop every icon that is not ours and keep ours last.
    document.querySelectorAll("link[rel~='icon']:not([data-war]), link[rel='shortcut icon']:not([data-war])").forEach(e => e.remove());
    let l = document.querySelector("link[data-war]");
    if (!l) {
      l = document.createElement("link");
      l.rel = "icon"; l.type = "image/png"; l.href = ICON; l.setAttribute("data-war", "1");
      head.append(l);
    }
  }

  installCss();
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }, { once: true });
  setInterval(() => { panel(); syncName(); if (!(window.__WAR && window.__WAR.native)) logo(); }, 800);
})();
