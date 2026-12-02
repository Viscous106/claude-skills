// Overlay effects injected into every page of the recorded browser (record.mjs adds it with addInitScript).
// Everything draws on top of the app, so the app itself is never modified.
(() => {
  const ACCENT = (window.__fxAccent) || "#0d6efd";
  const Z = 2147483000;
  const style = document.createElement("style");
  style.textContent = `
    @keyframes fxIn { from { opacity:0; transform:translateY(10px);} to { opacity:1; transform:none;} }
    @keyframes fxRipple { from { transform:translate(-50%,-50%) scale(.3); opacity:.9;} to { transform:translate(-50%,-50%) scale(2.4); opacity:0;} }
    @keyframes fxPulse { 0%,100% { box-shadow:0 0 0 0 rgba(255,193,7,.7), 0 0 24px 4px rgba(255,193,7,.45);} 50% { box-shadow:0 0 0 12px rgba(255,193,7,0), 0 0 34px 10px rgba(255,193,7,.6);} }
    .fx-card h1 { font-size: 46px; margin: 0; letter-spacing: -.5px; }
    .fx-card h2 { font-size: 30px; margin: 0; font-weight: 600; }
    .fx-card p { font-size: 21px; margin: 4px 0; opacity: .9; }
    .fx-card .fx-box { border: 2px solid rgba(255,255,255,.35); border-radius: 12px; padding: 12px 18px; background: rgba(255,255,255,.06); font-size: 18px; }
    .fx-card pre { text-align:left; background:#0b1220; color:#d6e2ff; border:1px solid rgba(255,255,255,.2); border-radius:10px; padding:14px 18px; font:15px/1.45 'DejaVu Sans Mono',monospace; margin:0; white-space:pre-wrap; max-width:1100px }
    .fx-card .fx-dim { opacity:.6 }
  `;
  const ensureStyle = () => { if (!style.isConnected && document.documentElement) document.documentElement.appendChild(style); };
  ensureStyle();
  document.addEventListener("DOMContentLoaded", ensureStyle);

  const mk = (id, css, parent) => {
    ensureStyle();
    let el = document.getElementById(id);
    if (!el) { el = document.createElement("div"); el.id = id; (parent || document.documentElement).appendChild(el); }
    el.style.cssText = css;
    return el;
  };
  const FONT = "system-ui,'Noto Sans','DejaVu Sans',sans-serif";

  window.__fx = {
    /** Full-screen title / info card. html is any markup; use .fx-box, <pre>, h1, h2, p inside. */
    card(html, { bg = "linear-gradient(135deg,#0b1220,#16254a)", color = "#fff" } = {}) {
      const el = mk("__card", `position:fixed;inset:0;z-index:${Z + 5};background:${bg};color:${color};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;font-family:${FONT};padding:48px;transition:opacity .45s;opacity:1`);
      el.className = "fx-card";
      el.innerHTML = html;
    },
    cardOff() {
      const el = document.getElementById("__card");
      if (!el) return;
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 500);
    },
    /** Burned-in lower-third caption. Empty text removes it. */
    caption(text) {
      if (!text) return document.getElementById("__cap")?.remove();
      const el = mk("__cap", `position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:${Z + 3};max-width:82%;background:rgba(8,12,24,.86);color:#fff;font:600 21px/1.3 ${FONT};padding:10px 22px;border-radius:10px;border-left:5px solid ${ACCENT};pointer-events:none;animation:fxIn .35s ease both`);
      el.textContent = text;
    },
    /** Small "step" label, top-left (e.g. "Admin", "Student"). */
    role(text, color = ACCENT) {
      if (!text) return document.getElementById("__role")?.remove();
      const el = mk("__role", `position:fixed;left:14px;bottom:26px;z-index:${Z + 3};background:${color};color:#fff;font:700 14px ${FONT};letter-spacing:.12em;text-transform:uppercase;padding:6px 12px;border-radius:6px;pointer-events:none`);
      el.textContent = text;
    },
    spot(x, y, w, h, ms = 3500) {
      const el = mk("__spot", `position:fixed;left:${x - 6}px;top:${y - 5}px;width:${w + 12}px;height:${h + 10}px;z-index:${Z + 1};border:3px solid #ffc107;border-radius:10px;pointer-events:none;animation:fxPulse 1.1s ease-in-out infinite`);
      if (ms) setTimeout(() => el.remove(), ms);
    },
    spotOff() { document.getElementById("__spot")?.remove(); },
    cursor(x, y, ms = 650) {
      const el = mk("__cur", `position:fixed;left:0;top:0;width:26px;height:26px;margin:-3px 0 0 -3px;z-index:${Z + 4};pointer-events:none;transition:transform ${ms}ms cubic-bezier(.3,.7,.2,1);transform:translate(${x}px,${y}px)`);
      if (!el.innerHTML) el.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l17 8-7.5 2.2L9.5 20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      requestAnimationFrame(() => (el.style.transform = `translate(${x}px,${y}px)`));
    },
    ripple(x, y) {
      const r = document.createElement("div");
      r.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:44px;height:44px;border-radius:50%;border:3px solid ${ACCENT};z-index:${Z + 4};pointer-events:none;animation:fxRipple .65s ease-out forwards`;
      document.documentElement.appendChild(r);
      setTimeout(() => r.remove(), 750);
    },
    /** Show an HTML document (e.g. a printable scorecard) in a framed overlay inside the recording. */
    doc(html) {
      const wrap = mk("__doc", `position:fixed;inset:5% 12%;z-index:${Z + 2};background:#fff;border-radius:12px;box-shadow:0 20px 70px rgba(0,0,0,.55);overflow:hidden;animation:fxIn .3s ease both`);
      wrap.innerHTML = "";
      const f = document.createElement("iframe");
      f.style.cssText = "width:100%;height:100%;border:0;background:#fff";
      f.srcdoc = html;
      wrap.appendChild(f);
    },
    docOff() { document.getElementById("__doc")?.remove(); },
  };

  // Pages that call window.open(...).document.write(html) (printable documents) show it in the overlay instead,
  // because a second browser tab would not be part of the recording.
  window.open = () => ({ document: { open() {}, write(h) { window.__fx.doc(h); }, close() {} } });
  // The app's confirm() dialogs are accepted by the recorder; alert() is silenced the same way.
})();
