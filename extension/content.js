// ── Mwangaza AI — Content Script v3 ────────────────────────────────────────
// Runs on every page at document_idle.

const MWANGAZA_UI_ID    = "mwangaza-ui-simplify";
const MWANGAZA_VISUAL_ID = "mwangaza-visual";
const MWANGAZA_BANNER_ID = "mwangaza-banner";
const SETTINGS_KEY       = "mwangazaSettings";

// ── Auto-apply saved settings on every page load ──────────────────────────
chrome.storage.sync.get(SETTINGS_KEY, (result) => {
  const s = result[SETTINGS_KEY];
  if (!s) return;

  // Always apply UI simplification by default if enabled
  if (s.simplifyUI) applyUISimplification(true);

  // Restore visual toggles
  if (s.highContrast || s.largeFont || s.dyslexia) {
    applyVisualSettings(s);
  }
});

// ── Message listener ───────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {

  // 1. Extract page text
  if (msg.action === "getPageText") {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll("script, style, noscript, svg, iframe").forEach(el => el.remove());
    const text = (clone.innerText || clone.textContent || "")
      .replace(/\s{3,}/g, "\n\n")
      .trim()
      .slice(0, 8000);
    sendResponse({ text, url: location.href, title: document.title });
  }

  // 2. Extract images
  if (msg.action === "getImages") {
    const imgs = Array.from(document.images)
      .filter(img => img.src && img.naturalWidth > 50 && !img.src.startsWith("data:"))
      .slice(0, 8)
      .map(img => ({
        src: img.src,
        alt: img.alt || "",
        width: img.naturalWidth,
        height: img.naturalHeight
      }));
    sendResponse({ images: imgs });
  }

  // 3. Show result banner on page
  if (msg.action === "showResult") {
    injectResultBanner(msg.type, msg.content);
    sendResponse({ ok: true });
  }

  // 4. Toggle UI simplification
  if (msg.action === "simplifyUI") {
    applyUISimplification(msg.enabled);
    sendResponse({ ok: true });
  }

  // 5. Apply visual settings
  if (msg.action === "applyVisual") {
    applyVisualSettings(msg.settings);
    sendResponse({ ok: true });
  }

  return true;
});

// ── Result Banner ──────────────────────────────────────────────────────────
function injectResultBanner(type, content) {
  document.getElementById(MWANGAZA_BANNER_ID)?.remove();

  const typeLabels = {
    simplify:  "✨ Simplified by Mwangaza AI",
    translate: "🌍 Translated by Mwangaza AI",
    caption:   "🖼️ Image Descriptions — Mwangaza AI",
    summarise: "📋 Summary — Mwangaza AI"
  };

  const banner = document.createElement("div");
  banner.id = MWANGAZA_BANNER_ID;
  banner.style.cssText = `
    all: initial;
    position: fixed; top: 0; left: 0; right: 0; z-index: 2147483647;
    font-family: 'Inter', system-ui, sans-serif;
    box-shadow: 0 4px 24px rgba(10,61,74,0.22);
  `;

  banner.innerHTML = `
    <div style="background:#0D6E7E;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:26px;height:26px;background:#2ECC71;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:14px;">✓</div>
        <span style="color:white;font-size:14px;font-weight:600;">${typeLabels[type] || "Mwangaza AI"}</span>
      </div>
      <button id="mwangaza-close" style="padding:7px 16px;border:2px solid rgba(255,255,255,0.6);background:transparent;color:white;border-radius:7px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;">Close ✕</button>
    </div>
    <div style="background:white;padding:20px 24px;max-height:260px;overflow-y:auto;border-bottom:3px solid #E8F6F8;">
      <div style="display:inline-block;background:#E8F6F8;color:#0D6E7E;font-size:11px;font-weight:600;padding:3px 10px;border-radius:20px;margin-bottom:12px;text-transform:uppercase;letter-spacing:.5px;">
        ${typeLabels[type] || "Result"}
      </div>
      <div style="font-size:15px;color:#1A2E35;line-height:1.75;white-space:pre-wrap;">${escapeHTML(content)}</div>
    </div>
  `;

  document.body.prepend(banner);
  document.getElementById("mwangaza-close").addEventListener("click", () => banner.remove());

  // Auto-dismiss after 12 seconds
  setTimeout(() => { banner?.remove(); }, 12000);
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ── UI Simplification (default-on via settings) ────────────────────────────
function applyUISimplification(enabled) {
  document.getElementById(MWANGAZA_UI_ID)?.remove();
  if (!enabled) return;

  const style = document.createElement("style");
  style.id = MWANGAZA_UI_ID;
  style.textContent = `
    /* ── Mwangaza AI: UI Simplification ── */

    /* Hide ads and clutter */
    aside, [class*="sidebar"], [id*="sidebar"],
    [class*="ad-"], [class*="-ad"], [class*="advertisement"],
    [class*="popup"], [class*="modal"]:not(#mwangaza-banner),
    [class*="cookie"], [class*="newsletter"], [class*="subscribe"],
    [class*="social-share"], [class*="share-bar"],
    [class*="related-articles"], [class*="recommended"],
    [class*="sticky-"], [class*="floating-"],
    footer, nav { display: none !important; }

    /* Clean layout */
    body {
      max-width: 780px !important;
      margin: 0 auto !important;
      padding: 24px 20px !important;
      background: #F8FAFB !important;
      font-family: 'Inter', system-ui, sans-serif !important;
    }

    /* Readable text */
    p, li, td, th, dd, figcaption {
      font-size: 17px !important;
      line-height: 1.8 !important;
      color: #1A2E35 !important;
      margin-bottom: 12px !important;
    }

    h1 { font-size: 28px !important; color: #0A3D4A !important; font-weight: 700 !important; }
    h2 { font-size: 23px !important; color: #0A3D4A !important; font-weight: 700 !important; }
    h3 { font-size: 19px !important; color: #0D6E7E !important; font-weight: 600 !important; }
    h4, h5, h6 { font-size: 16px !important; color: #0D6E7E !important; }

    /* Images */
    img { border-radius: 8px !important; max-width: 100% !important; height: auto !important; }

    /* Links */
    a { color: #0D6E7E !important; text-decoration: underline !important; text-underline-offset: 3px !important; }

    /* Buttons */
    button, [role="button"] { min-height: 44px !important; font-size: 15px !important; border-radius: 8px !important; cursor: pointer !important; }

    /* Mwangaza captions */
    .mwangaza-caption {
      font-size: 13px !important;
      color: #0D6E7E !important;
      font-style: italic !important;
      padding: 8px 12px !important;
      background: #E8F6F8 !important;
      border-left: 3px solid #0D6E7E !important;
      border-radius: 0 8px 8px 0 !important;
      margin: 6px 0 12px !important;
      display: block !important;
    }
  `;
  document.head.appendChild(style);
}

// ── Visual Settings ────────────────────────────────────────────────────────
function applyVisualSettings(settings) {
  document.getElementById(MWANGAZA_VISUAL_ID)?.remove();

  const rules = [];

  if (settings.highContrast) {
    rules.push(`
      body { background: #000 !important; color: #FFD700 !important; }
      p, li, span, div, td, h1, h2, h3, h4, h5, h6 { color: #FFD700 !important; }
      a { color: #FFD700 !important; text-decoration: underline !important; }
    `);
  }

  if (settings.largeFont) {
    rules.push(`
      body, p, li, span, div, td { font-size: 20px !important; line-height: 1.9 !important; }
      h1 { font-size: 32px !important; }
      h2 { font-size: 26px !important; }
      h3 { font-size: 21px !important; }
    `);
  }

  if (settings.dyslexia) {
    const link = document.getElementById("mwangaza-lexend");
    if (!link) {
      const fontLink = document.createElement("link");
      fontLink.id = "mwangaza-lexend";
      fontLink.rel = "stylesheet";
      fontLink.href = "https://fonts.googleapis.com/css2?family=Lexend:wght@400;600&display=swap";
      document.head.appendChild(fontLink);
    }
    rules.push(`
      body, p, li, span, div, td, h1, h2, h3 {
        font-family: 'Lexend', sans-serif !important;
        letter-spacing: 0.05em !important;
        word-spacing: 0.1em !important;
      }
    `);
  }

  if (rules.length === 0) return;

  const style = document.createElement("style");
  style.id = MWANGAZA_VISUAL_ID;
  style.textContent = rules.join("\n");
  document.head.appendChild(style);
}
