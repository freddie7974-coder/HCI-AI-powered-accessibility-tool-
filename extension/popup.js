// ── Mwangaza AI — Popup Script v3 ──────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {

  // ── State ────────────────────────────────────────────────────────────────
  let settings = {
    lang: "Swahili",
    readingLevel: 1,
    backendUrl: "http://127.0.0.1:5001",
    highContrast: false,
    largeFont: false,
    dyslexia: false,
    simplifyUI: false,
    onboardingDone: false,
  };

  let lastResult = null;

  // ── Load saved settings ───────────────────────────────────────────────────
  const stored = await chrome.storage.sync.get("mwangazaSettings");
  if (stored.mwangazaSettings) {
    settings = { ...settings, ...stored.mwangazaSettings };
  }

  // ── DOM refs ──────────────────────────────────────────────────────────────
  const screens = {
    "onboard-1": document.getElementById("screen-onboard-1"),
    "onboard-2": document.getElementById("screen-onboard-2"),
    "onboard-3": document.getElementById("screen-onboard-3"),
    main:        document.getElementById("screen-main"),
    loading:     document.getElementById("screen-loading"),
    result:      document.getElementById("screen-result"),
    settings:    document.getElementById("screen-settings"),
  };

  const toggleEls = {
    contrast: document.getElementById("toggle-contrast"),
    font:     document.getElementById("toggle-font"),
    dyslexia: document.getElementById("toggle-dyslexia"),
    ui:       document.getElementById("toggle-ui"),
  };

  // ── Screen management ─────────────────────────────────────────────────────
  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove("active"));
    screens[name]?.classList.add("active");
  }

  function setStatus(msg) {
    document.getElementById("status-text").textContent = msg;
  }

  function setLoadingMsg(msg) {
    document.getElementById("loading-msg").textContent = msg;
  }

  function saveSettings() {
    return chrome.storage.sync.set({ mwangazaSettings: settings });
  }

  async function getActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  }

  async function sendToContent(action, data = {}) {
    const tab = await getActiveTab();
    try {
      return await chrome.tabs.sendMessage(tab.id, { action, ...data });
    } catch {
      // Content script not yet injected — inject it manually
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
      return chrome.tabs.sendMessage(tab.id, { action, ...data });
    }
  }

  // ── Onboarding ────────────────────────────────────────────────────────────
  if (!settings.onboardingDone) {
    showScreen("onboard-1");
  } else {
    showScreen("main");
  }

  function finishOnboarding() {
    settings.onboardingDone = true;
    saveSettings();
    showScreen("main");
  }

  document.getElementById("ob1-next").addEventListener("click", () => showScreen("onboard-2"));
  document.getElementById("ob1-skip").addEventListener("click", finishOnboarding);
  document.getElementById("ob2-next").addEventListener("click", () => showScreen("onboard-3"));
  document.getElementById("ob2-skip").addEventListener("click", finishOnboarding);
  document.getElementById("ob3-done").addEventListener("click", finishOnboarding);

  // ── Sync toggles ──────────────────────────────────────────────────────────
  function syncToggles() {
    toggleEls.contrast.classList.toggle("on", settings.highContrast);
    toggleEls.font.classList.toggle("on", settings.largeFont);
    toggleEls.dyslexia.classList.toggle("on", settings.dyslexia);
    toggleEls.ui.classList.toggle("on", settings.simplifyUI);
  }
  syncToggles();

  // ── Toggle click handlers ─────────────────────────────────────────────────
  toggleEls.contrast.addEventListener("click", async () => {
    settings.highContrast = !settings.highContrast;
    syncToggles();
    await saveSettings();
    setStatus(settings.highContrast ? "High contrast on" : "High contrast off");
    sendToContent("applyVisual", { settings }).catch(() => {});
  });

  toggleEls.font.addEventListener("click", async () => {
    settings.largeFont = !settings.largeFont;
    syncToggles();
    await saveSettings();
    setStatus(settings.largeFont ? "Large font on" : "Large font off");
    sendToContent("applyVisual", { settings }).catch(() => {});
  });

  toggleEls.dyslexia.addEventListener("click", async () => {
    settings.dyslexia = !settings.dyslexia;
    syncToggles();
    await saveSettings();
    setStatus(settings.dyslexia ? "Dyslexia font on" : "Dyslexia font off");
    sendToContent("applyVisual", { settings }).catch(() => {});
  });

  toggleEls.ui.addEventListener("click", async () => {
    settings.simplifyUI = !settings.simplifyUI;
    syncToggles();
    await saveSettings();
    setStatus(settings.simplifyUI ? "UI simplified ✓" : "UI restored");
    sendToContent("simplifyUI", { enabled: settings.simplifyUI }).catch(() => {});
  });

  // ── Navigation ─────────────────────────────────────────────────────────────
  document.getElementById("btn-open-settings").addEventListener("click", () => {
    syncSettingsUI();
    showScreen("settings");
  });
  document.getElementById("btn-close-settings").addEventListener("click", () => showScreen("main"));
  document.getElementById("btn-back").addEventListener("click", () => showScreen("main"));

  // ── Inject result onto page ────────────────────────────────────────────────
  document.getElementById("btn-inject").addEventListener("click", async () => {
    if (!lastResult) return;
    try {
      await sendToContent("showResult", { type: lastResult.type, content: lastResult.content });
      setStatus("Result shown on page ✓");
      showScreen("main");
    } catch {
      setStatus("Cannot reach page — try refreshing.");
    }
  });

  // ── Core API call ──────────────────────────────────────────────────────────
  async function callBackend(endpoint, body) {
    const url = `${settings.backendUrl}${endpoint}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!resp.ok) throw new Error(`Server returned ${resp.status}`);
    return resp.json();
  }

  function showResult(type, data, labelText, tagText) {
    lastResult = { type, content: data.result };
    document.getElementById("result-label").textContent = labelText;
    document.getElementById("result-tag").textContent = tagText;
    document.getElementById("result-content").textContent = data.result;

    const kpEl = document.getElementById("result-keypoints");
    if (data.key_points && data.key_points.length) {
      kpEl.style.display = "block";
      kpEl.innerHTML = data.key_points.map(pt =>
        `<div class="kp-item"><span class="kp-bullet">•</span><span>${escapeHTML(pt)}</span></div>`
      ).join("");
    } else {
      kpEl.style.display = "none";
    }
    showScreen("result");
  }

  // ── Simplify ───────────────────────────────────────────────────────────────
  document.getElementById("btn-simplify").addEventListener("click", async () => {
    showScreen("loading");
    setLoadingMsg("Reading the page…");
    try {
      const pageData = await sendToContent("getPageText");
      setLoadingMsg("Simplifying content…");
      const data = await callBackend("/simplify", {
        text: pageData.text,
        reading_level: settings.readingLevel,
      });
      showResult("simplify", data, "Page simplified · Mwangaza AI", "✨ Simplified Version");
      setStatus("Page simplified ✓");
    } catch (err) {
      showScreen("main");
      setStatus("Error: " + (err.message || "Check Flask server"));
    }
  });

  // ── Translate ──────────────────────────────────────────────────────────────
  document.getElementById("btn-translate").addEventListener("click", async () => {
    showScreen("loading");
    setLoadingMsg("Reading the page…");
    try {
      const pageData = await sendToContent("getPageText");
      setLoadingMsg(`Translating to ${settings.lang}…`);
      const data = await callBackend("/translate", {
        text: pageData.text,
        language: settings.lang,
      });
      showResult("translate", data, `Translated to ${settings.lang} · Mwangaza AI`, `🌍 ${settings.lang} Translation`);
      setStatus(`Translated to ${settings.lang} ✓`);
    } catch (err) {
      showScreen("main");
      setStatus("Error: " + (err.message || "Check Flask server"));
    }
  });

  // ── Describe Images ────────────────────────────────────────────────────────
  document.getElementById("btn-describe").addEventListener("click", async () => {
    showScreen("loading");
    setLoadingMsg("Finding images on page…");
    try {
      const imgData = await sendToContent("getImages");
      const images = imgData.images || [];
      if (images.length === 0) {
        showScreen("main");
        setStatus("No images found on this page.");
        return;
      }
      setLoadingMsg(`Describing ${images.length} image(s)…`);
      const captions = [];
      for (const img of images.slice(0, 8)) {
        try {
          const data = await callBackend("/caption", { image_url: img.src });
          captions.push(`Image "${img.alt || "(no alt text)"}" — ${data.result}`);
        } catch {
          captions.push(`Image "${img.alt || "(no alt text)"}" — Could not describe.`);
        }
      }
      const content = captions.join("\n\n");
      showResult("caption", { result: content, key_points: [] },
        `${images.length} Image(s) Described · Mwangaza AI`, "🖼️ Image Descriptions");
      setStatus(`${images.length} image(s) described ✓`);
    } catch (err) {
      showScreen("main");
      setStatus("Error: " + (err.message || "Check Flask server"));
    }
  });

  // ── Summarise ──────────────────────────────────────────────────────────────
  document.getElementById("btn-summarise").addEventListener("click", async () => {
    showScreen("loading");
    setLoadingMsg("Reading the page…");
    try {
      const pageData = await sendToContent("getPageText");
      setLoadingMsg("Summarising content…");
      const data = await callBackend("/summarise", { text: pageData.text });
      showResult("summarise", { result: data.result, key_points: [] },
        "Page summarised · Mwangaza AI", "📋 Summary");
      setStatus("Page summarised ✓");
    } catch (err) {
      showScreen("main");
      setStatus("Error: " + (err.message || "Check Flask server"));
    }
  });

  // ── Settings UI ────────────────────────────────────────────────────────────
  function syncSettingsUI() {
    document.querySelectorAll(".lang-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.lang === settings.lang);
    });
    const slider = document.getElementById("slider-reading");
    slider.value = settings.readingLevel;
    updateReadingLabel(settings.readingLevel);
    document.getElementById("input-backend").value = settings.backendUrl;
  }

  const readingLabels = { 1: "Simple (Grade 3)", 2: "Standard (Grade 6)", 3: "Detailed (Full)" };
  function updateReadingLabel(v) {
    document.getElementById("reading-level-label").textContent = readingLabels[v] || "Simple";
  }

  document.querySelectorAll(".lang-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".lang-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      settings.lang = btn.dataset.lang;
      document.getElementById("btn-translate").textContent = `🌍 Translate to ${settings.lang}`;
    });
  });

  document.getElementById("slider-reading").addEventListener("input", (e) => {
    settings.readingLevel = parseInt(e.target.value);
    updateReadingLabel(settings.readingLevel);
  });

  document.getElementById("btn-save-settings").addEventListener("click", async () => {
    settings.backendUrl = document.getElementById("input-backend").value.trim().replace(/\/$/, "");
    await saveSettings();
    showScreen("main");
    setStatus("Settings saved ✓");
    document.getElementById("btn-translate").textContent = `🌍 Translate to ${settings.lang}`;
  });

  // ── Init ───────────────────────────────────────────────────────────────────
  document.getElementById("btn-translate").textContent = `🌍 Translate to ${settings.lang}`;

  function escapeHTML(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

});
