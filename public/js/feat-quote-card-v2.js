/* 우주챗 - [feat:quote-card-v2] 새 발췌(인용 카드) 제작기
   기존 public/quote-card.js는 보존됨. index.html의 script 태그만 바꾸면 즉시 원복 가능. */
(function () {
  if (window.__ujooQuoteCardV2Loaded) return;
  window.__ujooQuoteCardV2Loaded = true;

  const SETTINGS_KEY = "ujoo_quote_v2_settings";
  const FONTS = [
    { id: "gowun_batang", label: "고운바탕", css: '"Gowun Batang", Georgia, serif', scale: 1 },
    { id: "noto_serif", label: "본명조", css: '"Noto Serif KR", Georgia, serif', scale: 0.96 },
    { id: "gowun_dodum", label: "고운돋움", css: '"Gowun Dodum", sans-serif', scale: 0.98 },
    { id: "noto_sans", label: "본고딕", css: '"Noto Sans KR", -apple-system, sans-serif', scale: 0.95 },
    { id: "nanum_pen", label: "나눔펜", css: '"Nanum Pen Script", cursive', scale: 1.28 },
    { id: "gamja_flower", label: "감자꽃", css: '"Gamja Flower", cursive', scale: 1.2 }
  ];

  const PRESETS = [
    { id: "dawn_sky", name: "새벽 하늘", isDark: false, preview: "linear-gradient(160deg,#c8d7f5 0%,#f0d9e8 52%,#fce6d4 100%)", defDlg: "#2d2938", defNar: "#5f5870" },
    { id: "clear_sky", name: "맑은 하늘", isDark: false, preview: "linear-gradient(170deg,#7eb6e6 0%,#b8d8f5 58%,#eaf3fc 100%)", defDlg: "#18283b", defNar: "#46607d" },
    { id: "sunset_sea", name: "노을 바다", isDark: true, preview: "linear-gradient(180deg,#3d2b57 0%,#9e4f6e 42%,#eb9467 74%,#342c54 100%)", defDlg: "#fff8f2", defNar: "#f2d8cb" },
    { id: "night_sky", name: "밤하늘", isDark: true, preview: "linear-gradient(180deg,#0c1328 0%,#1a2952 55%,#2e3f6e 100%)", defDlg: "#f6f7ff", defNar: "#bec8e8" },
    { id: "aurora", name: "오로라", isDark: true, preview: "linear-gradient(160deg,#0a1728 0%,#17464f 45%,#3c2d6e 100%)", defDlg: "#f4fffe", defNar: "#badbd8" },
    { id: "deep_ocean", name: "푸른 바다", isDark: true, preview: "linear-gradient(180deg,#0e3a59 0%,#19647e 50%,#0b2540 100%)", defDlg: "#f2fbff", defNar: "#b8dce8" },
    { id: "summer_glitter", name: "여름 윤슬", isDark: false, preview: "linear-gradient(165deg,#8ad8e3 0%,#c7eff2 52%,#eefafa 100%)", defDlg: "#123442", defNar: "#3d6875" },
    { id: "cherry_blossom", name: "벚꽃 햇살", isDark: false, preview: "linear-gradient(160deg,#f9dce4 0%,#fcebef 55%,#fff6f1 100%)", defDlg: "#422733", defNar: "#7a5866" },
    { id: "mist_forest", name: "안개 숲", isDark: true, preview: "linear-gradient(170deg,#1a332e 0%,#35594c 52%,#6a8775 100%)", defDlg: "#f4faf6", defNar: "#c9dfd1" },
    { id: "lavender_dusk", name: "보랏빛 황혼", isDark: true, preview: "linear-gradient(160deg,#2c2342 0%,#5c497a 52%,#a88eb8 100%)", defDlg: "#faf6ff", defNar: "#dfd2eb" },
    { id: "warm_paper", name: "따뜻한 종이", isDark: false, preview: "linear-gradient(160deg,#f7f2e8 0%,#ece3d2 100%)", defDlg: "#2b2520", defNar: "#6a6056" },
    { id: "deep_velvet", name: "딥 벨벳", isDark: true, preview: "linear-gradient(155deg,#14131c 0%,#242133 58%,#191822 100%)", defDlg: "#f2f0fa", defNar: "#aaa4bd" }
  ];

  const SWATCHES_LIGHT = ["#FFFFFF", "#F8FAFC", "#FEF3C7", "#FFE4E6", "#E9D5FF", "#BAE6FD"];
  const SWATCHES_DARK = ["#111118", "#2B2520", "#1E293B", "#3B2740", "#4A3A33", "#64748B"];

  const DEFAULT_SETTINGS = {
    bgType: "preset", // preset | solid | image
    bgPreset: "night_sky",
    bgSolid: "#202336",
    fontId: "gowun_batang",
    fontSize: 38,
    align: "left",
    layoutVer: 2,
    dialogueColor: "#f6f7ff",
    narrationColor: "#bec8e8",
    sourceLabel: "우주챗"
  };

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") || {};
      const merged = { ...DEFAULT_SETTINGS, ...saved };
      if (saved.layoutVer !== 2) { merged.align = "left"; merged.layoutVer = 2; }
      return merged;
    } catch { return { ...DEFAULT_SETTINGS }; }
  }
  function saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch {}
  }

  function ensureWebfonts() {
    if (document.getElementById("spindle-kr-webfonts")) return;
    const link = document.createElement("link");
    link.id = "spindle-kr-webfonts";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Gamja+Flower&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Nanum+Pen+Script&family=Noto+Sans+KR:wght@400;500;700&family=Noto+Serif+KR:wght@400;600;700&display=swap";
    document.head.appendChild(link);
  }
  ensureWebfonts();

  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function showToast(msg) { if (typeof window.toast === "function") window.toast(msg); }

  function isDarkHex(hex) {
    const h = String(hex || "").replace("#", "");
    if (h.length !== 6) return true;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) < 150;
  }

  function seededRandom(seed) {
    let x = seed % 2147483647;
    if (x <= 0) x += 2147483646;
    return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; };
  }

  function drawSoftCloud(ctx, cx, cy, rx, ry, color) {
    ctx.save();
    ctx.fillStyle = color;
    const puffs = [[-0.6, 0.15, 0.62, 0.65], [0, -0.1, 0.78, 0.85], [0.58, 0.12, 0.6, 0.62], [-0.28, 0.22, 0.7, 0.55], [0.3, 0.25, 0.65, 0.52]];
    for (const [dx, dy, sx, sy] of puffs) {
      ctx.beginPath();
      ctx.ellipse(cx + rx * dx, cy + ry * dy, rx * sx, ry * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPresetBackground(ctx, presetId, w, h) {
    const rand = seededRandom(presetId.split("").reduce((a, c) => a + c.charCodeAt(0) * 31, 17));
    const grad = ctx.createLinearGradient(0, 0, w * 0.25, h);

    if (presetId === "dawn_sky") {
      grad.addColorStop(0, "#b9ccef");
      grad.addColorStop(0.5, "#efd4e7");
      grad.addColorStop(1, "#fde5d2");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w * 0.72, h * 0.86, 20, w * 0.72, h * 0.86, w * 0.65);
      glow.addColorStop(0, "rgba(255,244,218,0.65)");
      glow.addColorStop(1, "rgba(255,244,218,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      drawSoftCloud(ctx, w * 0.18, h * 0.22, 170, 56, "rgba(255,255,255,0.42)");
      drawSoftCloud(ctx, w * 0.82, h * 0.78, 210, 62, "rgba(255,250,245,0.45)");
      return;
    }
    if (presetId === "clear_sky") {
      grad.addColorStop(0, "#6eaae3");
      grad.addColorStop(0.55, "#b4d6f4");
      grad.addColorStop(1, "#ebf4fc");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      drawSoftCloud(ctx, w * 0.2, h * 0.18, 190, 60, "rgba(255,255,255,0.52)");
      drawSoftCloud(ctx, w * 0.86, h * 0.34, 150, 48, "rgba(255,255,255,0.4)");
      drawSoftCloud(ctx, w * 0.38, h * 0.88, 240, 68, "rgba(255,255,255,0.58)");
      return;
    }
    if (presetId === "sunset_sea") {
      const hy = h * 0.68;
      const sg = ctx.createLinearGradient(0, 0, 0, hy);
      sg.addColorStop(0, "#2f234c");
      sg.addColorStop(0.45, "#8f446b");
      sg.addColorStop(0.82, "#e38462");
      sg.addColorStop(1, "#f7c48b");
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, hy + 2);
      const sun = ctx.createRadialGradient(w * 0.5, hy - 18, 10, w * 0.5, hy - 18, 210);
      sun.addColorStop(0, "rgba(255,245,214,0.88)");
      sun.addColorStop(0.3, "rgba(255,198,132,0.45)");
      sun.addColorStop(1, "rgba(255,150,110,0)");
      ctx.fillStyle = sun; ctx.fillRect(0, 0, w, hy + 40);
      const wg = ctx.createLinearGradient(0, hy, 0, h);
      wg.addColorStop(0, "#754361");
      wg.addColorStop(0.4, "#3b2c52");
      wg.addColorStop(1, "#1e1a36");
      ctx.fillStyle = wg; ctx.fillRect(0, hy, w, h - hy);
      for (let i = 0; i < 42; i++) {
        const t = i / 42;
        const y = hy + 6 + t * (h - hy - 12);
        const rw = 28 + rand() * (140 + t * 180);
        ctx.fillStyle = `rgba(255,220,175,${0.08 + (1 - t) * 0.22})`;
        ctx.fillRect(w * 0.5 - rw * 0.5 + (rand() - 0.5) * 90, y, rw, 2 + rand() * 3);
      }
      return;
    }
    if (presetId === "night_sky") {
      grad.addColorStop(0, "#0a1126");
      grad.addColorStop(0.55, "#19284f");
      grad.addColorStop(1, "#2f4170");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const moon = ctx.createRadialGradient(w * 0.82, h * 0.16, 12, w * 0.82, h * 0.16, 180);
      moon.addColorStop(0, "rgba(240,244,255,0.45)");
      moon.addColorStop(1, "rgba(240,244,255,0)");
      ctx.fillStyle = moon; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.fillStyle = "rgba(252,248,227,0.92)";
      ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#111c3a";
      ctx.beginPath(); ctx.arc(w * 0.82 + 15, h * 0.16 - 9, 32, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      for (let i = 0; i < 95; i++) {
        const sx = rand() * w, sy = rand() * h * 0.92, sr = rand() * 2.1 + 0.5;
        ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.7})`;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (presetId === "aurora") {
      grad.addColorStop(0, "#081224");
      grad.addColorStop(0.5, "#10283d");
      grad.addColorStop(1, "#221b42");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const a1 = ctx.createRadialGradient(w * 0.28, h * 0.3, 10, w * 0.28, h * 0.3, w * 0.65);
      a1.addColorStop(0, "rgba(74,230,196,0.34)");
      a1.addColorStop(0.5, "rgba(92,188,214,0.12)");
      a1.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = a1; ctx.fillRect(0, 0, w, h);
      const a2 = ctx.createRadialGradient(w * 0.76, h * 0.55, 10, w * 0.76, h * 0.55, w * 0.62);
      a2.addColorStop(0, "rgba(154,104,242,0.32)");
      a2.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = a2; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = `rgba(240,252,255,${0.2 + rand() * 0.65})`;
        ctx.beginPath(); ctx.arc(rand() * w, rand() * h, rand() * 1.9 + 0.4, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (presetId === "deep_ocean") {
      grad.addColorStop(0, "#0f3f63");
      grad.addColorStop(0.45, "#17657d");
      grad.addColorStop(1, "#09213a");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.strokeStyle = `rgba(195,240,255,${0.06 + (i % 3) * 0.03})`;
        ctx.lineWidth = 2 + (i % 2) * 2;
        ctx.beginPath();
        const y0 = (h / 11) * i;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= w; x += 60) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.008 + i * 1.1) * 18);
        }
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if (presetId === "summer_glitter") {
      grad.addColorStop(0, "#7dd4e0");
      grad.addColorStop(0.55, "#c5eef2");
      grad.addColorStop(1, "#eefbfa");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 55; i++) {
        const sx = rand() * w, sy = rand() * h, sr = rand() * 24 + 6;
        const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
        g.addColorStop(0, `rgba(255,255,255,${0.32 + rand() * 0.35})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (presetId === "cherry_blossom") {
      grad.addColorStop(0, "#f7d4de");
      grad.addColorStop(0.55, "#fcebef");
      grad.addColorStop(1, "#fff6f0");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        ctx.save();
        ctx.translate(rand() * w, rand() * h);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = `rgba(235,148,176,${0.18 + rand() * 0.25})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 14 + rand() * 14, 7 + rand() * 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      return;
    }
    if (presetId === "mist_forest") {
      grad.addColorStop(0, "#172e29");
      grad.addColorStop(0.55, "#2f5246");
      grad.addColorStop(1, "#5c7a69");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const x = w * (0.12 + i * 0.24);
        const ray = ctx.createLinearGradient(x, 0, x + 220, h);
        ray.addColorStop(0, "rgba(230,248,236,0.12)");
        ray.addColorStop(1, "rgba(230,248,236,0)");
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 95, 0);
        ctx.lineTo(x + 320, h); ctx.lineTo(x + 170, h);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (presetId === "lavender_dusk") {
      grad.addColorStop(0, "#29203d");
      grad.addColorStop(0.55, "#594677");
      grad.addColorStop(1, "#9c82ad");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const ox = rand() * w, oy = rand() * h, or = 40 + rand() * 95;
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, or);
        g.addColorStop(0, `rgba(255,232,250,${0.09 + rand() * 0.1})`);
        g.addColorStop(1, "rgba(255,232,250,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(ox, oy, or, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (presetId === "warm_paper") {
      grad.addColorStop(0, "#f8f3e9");
      grad.addColorStop(1, "#eae0ce");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = `rgba(120,100,78,${0.02 + rand() * 0.03})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 1.5);
      }
      return;
    }
    // deep_velvet
    grad.addColorStop(0, "#12111a");
    grad.addColorStop(0.55, "#232033");
    grad.addColorStop(1, "#171622");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    const rg = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.25, w * 0.7);
    rg.addColorStop(0, "rgba(150,126,230,0.16)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }

  function tokenizeParagraph(para) {
    // Splits paragraph into segments marked as dialogue ("..." / “...”) or narration
    const re = /("[^"]*"|“[^”]*”)/g;
    const parts = String(para || "").split(re);
    const tokens = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p) continue;
      const isDlg = i % 2 === 1;
      // Strip single * wrappers around narration if present
      const clean = isDlg ? p : p.replace(/\*([^*\n]+)\*/g, "$1");
      tokens.push({ text: clean, isDlg });
    }
    return tokens;
  }

  function wrapStyledLines(ctx, rawText, maxWidth) {
    const paragraphs = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
    const lines = [];
    for (const para of paragraphs) {
      if (!para.trim()) { lines.push([]); continue; }
      const segs = tokenizeParagraph(para);
      let line = [];
      let lineW = 0;
      for (const seg of segs) {
        const chars = Array.from(seg.text);
        let chunk = "";
        for (const ch of chars) {
          const testW = ctx.measureText(chunk + ch).width;
          if (lineW + testW > maxWidth && (chunk.length > 0 || line.length > 0)) {
            if (chunk) line.push({ text: chunk, isDlg: seg.isDlg, width: ctx.measureText(chunk).width });
            lines.push(line);
            line = [];
            lineW = 0;
            chunk = ch === " " ? "" : ch;
          } else {
            chunk += ch;
          }
        }
        if (chunk) {
          const cw = ctx.measureText(chunk).width;
          line.push({ text: chunk, isDlg: seg.isDlg, width: cw });
          lineW += cw;
        }
      }
      if (line.length) lines.push(line);
    }
    return lines;
  }

  function drawCoverImage(ctx, img, w, h) {
    const ir = img.width / img.height;
    const cr = w / h;
    let sw = img.width, sh = img.height, sx = 0, sy = 0;
    if (ir > cr) { sw = img.height * cr; sx = (img.width - sw) / 2; }
    else { sh = img.width / cr; sy = (img.height - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }

  function getFontSpec(fontId) {
    return FONTS.find((f) => f.id === fontId) || FONTS[0];
  }

  let state = {
    settings: loadSettings(),
    text: "",
    charName: "",
    uploadedImg: null,
    activeTab: "bg"
  };

  function renderCardToCanvas(canvas) {
    const s = state.settings;
    const font = getFontSpec(s.fontId);
    const W = 1080;
    const padX = 116;
    const maxW = W - padX * 2;
    const bodySize = Math.round((Number(s.fontSize) || 38) * font.scale);
    const lineH = Math.round(bodySize * 1.72);
    const emptyLineH = Math.round(bodySize * 0.9);
    const quoteSize = Math.round(bodySize * 2.15);
    const topPad = Math.max(206, 114 + Math.round(bodySize * 1.75));
    const bottomPad = 136;
    const metaSize = Math.round(30 * Math.min(1.18, Math.max(0.95, font.scale)));
    const sourceSize = Math.round(25 * Math.min(1.15, Math.max(0.95, font.scale)));

    const measureCtx = canvas.getContext("2d");
    measureCtx.font = `500 ${bodySize}px ${font.css}`;
    const lines = wrapStyledLines(measureCtx, state.text, maxW);
    const contentH = lines.reduce((sum, l) => sum + (l.length ? lineH : emptyLineH), 0);
    const H = Math.max(760, Math.round(topPad + contentH + 92 + bottomPad));

    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // 1. Background (no dim / no blur)
    if (s.bgType === "image" && state.uploadedImg) {
      drawCoverImage(ctx, state.uploadedImg, W, H);
    } else if (s.bgType === "solid") {
      ctx.fillStyle = s.bgSolid || "#202336";
      ctx.fillRect(0, 0, W, H);
    } else {
      drawPresetBackground(ctx, s.bgPreset, W, H);
    }

    // 2. Top-left source label ("우주챗") + curly opening double quote ("“) between label and body
    const isLightText = !isDarkHex(s.dialogueColor);
    const accentAlpha = isLightText ? "rgba(255,255,255,0.28)" : "rgba(20,20,30,0.2)";
    const metaColor = isLightText ? "rgba(255,255,255,0.86)" : "rgba(25,25,35,0.82)";
    const sourceColor = isLightText ? "rgba(255,255,255,0.68)" : "rgba(25,25,35,0.58)";

    if (s.sourceLabel.trim()) {
      ctx.save();
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = sourceColor;
      ctx.font = `600 ${sourceSize}px ${font.css}`;
      ctx.fillText(s.sourceLabel.trim(), padX, 74);
      ctx.restore();
    }

    ctx.save();
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = accentAlpha;
    ctx.font = `700 ${quoteSize}px ${font.css}`;
    ctx.fillText("“", padX - 8, 118);
    ctx.restore();

    // 3. Body lines (left-aligned default, no text backdrop blur!)
    ctx.save();
    ctx.font = `500 ${bodySize}px ${font.css}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    let y = topPad;
    for (const line of lines) {
      if (!line.length) { y += emptyLineH; continue; }
      const totalW = line.reduce((sum, seg) => sum + seg.width, 0);
      let x = s.align === "center" ? (W - totalW) / 2 : padX;
      for (const seg of line) {
        ctx.fillStyle = seg.isDlg ? s.dialogueColor : s.narrationColor;
        ctx.fillText(seg.text, x, y);
        x += seg.width;
      }
      y += lineH;
    }
    ctx.restore();

    // 4. Footer: hairline + bottom-right Character name using the exact selected font!
    const footY = y + 48;
    ctx.save();
    ctx.strokeStyle = accentAlpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(W - padX, footY);
    ctx.stroke();

    if (state.charName.trim()) {
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = metaColor;
      ctx.font = `600 ${metaSize}px ${font.css}`;
      ctx.fillText(state.charName.trim(), W - padX, footY + 26);
    }
    ctx.restore();
  }

  function injectStyle() {
    if (document.getElementById("ujoo-qcv2-style")) return;
    const st = document.createElement("style");
    st.id = "ujoo-qcv2-style";
    st.textContent = `
      #ujoo-qcv2-overlay {
        position: fixed; inset: 0; z-index: 2147483646;
        background: rgba(8, 8, 14, 0.8); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box;
      }
      #ujoo-qcv2-overlay.open { display: flex; }
      #ujoo-qcv2-modal {
        width: 100%; max-width: 480px; max-height: 92vh;
        background: #15151e; border: 1px solid #2e2c3d; border-radius: 22px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.75); color: #eceaf5;
        display: flex; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Pretendard", "Apple SD Gothic Neo", sans-serif;
      }
      .qcv2-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; background: #1a1924; border-bottom: 1px solid #2a2838; }
      .qcv2-head h3 { margin: 0; font-size: 15px; font-weight: 700; }
      .qcv2-close { border: none; background: #292738; color: #ddd9ee; width: 30px; height: 30px; border-radius: 9px; font-size: 15px; cursor: pointer; }
      .qcv2-preview-wrap {
        padding: 14px 16px; background: #0d0d13; display: flex; justify-content: center; align-items: center;
        max-height: 44vh; overflow: auto; flex: 0 0 auto; border-bottom: 1px solid #252333;
      }
      #qcv2-canvas { width: 100%; max-width: 310px; height: auto; border-radius: 14px; box-shadow: 0 12px 32px rgba(0,0,0,0.55); display: block; }
      .qcv2-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 10px 14px 6px; background: #171620; flex: 0 0 auto; }
      .qcv2-tabs button {
        border: 1px solid #2e2c3d; background: #201f2d; color: #b7b1ca;
        border-radius: 10px; padding: 8px 6px; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .qcv2-tabs button.active { background: #3b2f60; border-color: #8f72eb; color: #f2ecff; }
      .qcv2-controls { padding: 10px 14px 14px; overflow-y: auto; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
      .qcv2-label { font-size: 11px; font-weight: 700; color: #a8a2be; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between; }
      .qcv2-presets { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
      .qcv2-preset {
        border: 2px solid transparent; border-radius: 12px; overflow: hidden; padding: 0; background: #1f1d2a; cursor: pointer;
        display: flex; flex-direction: column;
      }
      .qcv2-preset.active { border-color: #a78bfa; box-shadow: 0 0 0 1px rgba(167,139,250,0.4); }
      .qcv2-preset-sw { width: 100%; height: 42px; display: block; }
      .qcv2-preset-nm { font-size: 10px; color: #dcd7ec; padding: 4px 2px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .qcv2-bg-tools { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      .qcv2-pill {
        border: 1px solid #353247; background: #222030; color: #e4e0f2;
        border-radius: 10px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
        display: inline-flex; align-items: center; gap: 6px;
      }
      .qcv2-fonts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .qcv2-font-btn {
        border: 1px solid #312e42; background: #1e1c2b; color: #dcd6ec;
        border-radius: 10px; padding: 9px 6px; font-size: 13px; cursor: pointer;
      }
      .qcv2-font-btn.active { background: #3b2f60; border-color: #8f72eb; color: #fff; }
      .qcv2-color-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .qcv2-swatch { width: 24px; height: 24px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.2); cursor: pointer; padding: 0; }
      .qcv2-swatch.active { border-color: #a78bfa; transform: scale(1.1); }
      .qcv2-color-input { width: 32px; height: 28px; border: none; background: transparent; padding: 0; cursor: pointer; }
      .qcv2-hex { font-size: 11px; color: #b9b3cc; font-family: monospace; margin-left: auto; }
      .qcv2-field { width: 100%; background: #0f0e16; border: 1px solid #322f44; border-radius: 10px; color: #fff; padding: 9px 11px; font-size: 13px; box-sizing: border-box; font-family: inherit; }
      .qcv2-foot { display: flex; gap: 8px; padding: 12px 14px; background: #1a1924; border-top: 1px solid #2a2838; }
      .qcv2-foot button { flex: 1; border: 1px solid #37344a; background: #242233; color: #eceaf5; border-radius: 12px; padding: 11px; font-size: 13px; font-weight: 700; cursor: pointer; }
      .qcv2-foot button.primary { background: linear-gradient(135deg,#b49aff,#8664df); border-color: transparent; color: #17121f; }
    `;
    document.head.appendChild(st);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); } catch {} try { URL.revokeObjectURL(url); } catch {} }, 10000);
  }

  function renderControls(overlay) {
    const box = overlay.querySelector("#qcv2-controls");
    if (!box) return;
    const s = state.settings;
    const tab = state.activeTab;

    if (tab === "bg") {
      box.innerHTML = `
        <div>
          <div class="qcv2-label">감성 배경</div>
          <div class="qcv2-presets">
            ${PRESETS.map((p) => `<button type="button" class="qcv2-preset${s.bgType === "preset" && s.bgPreset === p.id ? " active" : ""}" data-preset="${p.id}">
              <span class="qcv2-preset-sw" style="background:${p.preview}"></span>
              <span class="qcv2-preset-nm">${escHtml(p.name)}</span>
            </button>`).join("")}
          </div>
        </div>
        <div class="qcv2-bg-tools">
          <label class="qcv2-pill">단색 <input type="color" id="qcv2-solid-pick" value="${escHtml(s.bgSolid)}" style="width:22px;height:20px;border:0;background:none;padding:0;cursor:pointer"></label>
          <label class="qcv2-pill">내 이미지 업로드 <input type="file" id="qcv2-img-file" accept="image/*" style="display:none"></label>
          ${s.bgType === "image" ? `<button type="button" class="qcv2-pill" id="qcv2-img-clear">이미지 해제</button>` : ""}
        </div>
      `;
      box.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-preset");
          const p = PRESETS.find((x) => x.id === pid);
          s.bgType = "preset";
          s.bgPreset = pid;
          if (p) {
            s.dialogueColor = p.defDlg;
            s.narrationColor = p.defNar;
          }
          saveSettings(s);
          redraw();
          renderControls(overlay);
        });
      });
      box.querySelector("#qcv2-solid-pick")?.addEventListener("input", (ev) => {
        s.bgType = "solid";
        s.bgSolid = ev.target.value;
        saveSettings(s);
        redraw();
      });
      box.querySelector("#qcv2-img-file")?.addEventListener("change", (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const fr = new FileReader();
        fr.onload = () => {
          const img = new Image();
          img.onload = () => {
            state.uploadedImg = img;
            s.bgType = "image";
            saveSettings(s);
            redraw();
            renderControls(overlay);
          };
          img.src = String(fr.result || "");
        };
        fr.readAsDataURL(file);
      });
      box.querySelector("#qcv2-img-clear")?.addEventListener("click", () => {
        state.uploadedImg = null;
        s.bgType = "preset";
        saveSettings(s);
        redraw();
        renderControls(overlay);
      });
      return;
    }

    if (tab === "font") {
      const allSwatches = [...SWATCHES_LIGHT, ...SWATCHES_DARK];
      box.innerHTML = `
        <div>
          <div class="qcv2-label">폰트 (본문 · 캐릭터명 · 우주챗 공통 적용)</div>
          <div class="qcv2-fonts">
            ${FONTS.map((f) => `<button type="button" class="qcv2-font-btn${s.fontId === f.id ? " active" : ""}" data-font="${f.id}" style="font-family:${escHtml(f.css)}">${escHtml(f.label)}</button>`).join("")}
          </div>
        </div>
        <div>
          <div class="qcv2-label"><span>글자 크기</span><span>${s.fontSize}px</span></div>
          <input type="range" id="qcv2-size" min="26" max="54" step="2" value="${s.fontSize}" style="width:100%;accent-color:#9b7bf7">
        </div>
        <div>
          <div class="qcv2-label">정렬</div>
          <div style="display:flex;gap:6px">
            <button type="button" class="qcv2-pill" id="qcv2-align-center" style="${s.align === "center" ? "border-color:#9b7bf7;background:#3b2f60" : ""}">가운데</button>
            <button type="button" class="qcv2-pill" id="qcv2-align-left" style="${s.align === "left" ? "border-color:#9b7bf7;background:#3b2f60" : ""}">왼쪽</button>
          </div>
        </div>
        <div>
          <div class="qcv2-label"><span>대사 색상</span><span class="qcv2-hex" id="qcv2-dlg-hex">${escHtml(s.dialogueColor)}</span></div>
          <div class="qcv2-color-row">
            ${allSwatches.map((hex) => `<button type="button" class="qcv2-swatch${s.dialogueColor.toLowerCase() === hex.toLowerCase() ? " active" : ""}" data-dlg="${hex}" style="background:${hex}" title="${hex}"></button>`).join("")}
            <input type="color" class="qcv2-color-input" id="qcv2-dlg-pick" value="${escHtml(s.dialogueColor)}">
          </div>
        </div>
        <div>
          <div class="qcv2-label"><span>지문 색상</span><span class="qcv2-hex" id="qcv2-nar-hex">${escHtml(s.narrationColor)}</span></div>
          <div class="qcv2-color-row">
            ${allSwatches.map((hex) => `<button type="button" class="qcv2-swatch${s.narrationColor.toLowerCase() === hex.toLowerCase() ? " active" : ""}" data-nar="${hex}" style="background:${hex}" title="${hex}"></button>`).join("")}
            <input type="color" class="qcv2-color-input" id="qcv2-nar-pick" value="${escHtml(s.narrationColor)}">
          </div>
        </div>
      `;
      box.querySelectorAll("[data-font]").forEach((b) => {
        b.addEventListener("click", () => {
          s.fontId = b.getAttribute("data-font");
          saveSettings(s);
          renderControls(overlay);
          redraw();
          if (document.fonts?.ready) document.fonts.ready.then(redraw);
        });
      });
      box.querySelector("#qcv2-size")?.addEventListener("input", (ev) => {
        s.fontSize = Number(ev.target.value) || 38;
        const lbl = ev.target.previousElementSibling?.lastElementChild;
        if (lbl) lbl.textContent = s.fontSize + "px";
        saveSettings(s);
        redraw();
      });
      box.querySelector("#qcv2-align-center")?.addEventListener("click", () => { s.align = "center"; saveSettings(s); renderControls(overlay); redraw(); });
      box.querySelector("#qcv2-align-left")?.addEventListener("click", () => { s.align = "left"; saveSettings(s); renderControls(overlay); redraw(); });
      box.querySelectorAll("[data-dlg]").forEach((sw) => {
        sw.addEventListener("click", () => {
          s.dialogueColor = sw.getAttribute("data-dlg");
          saveSettings(s);
          renderControls(overlay);
          redraw();
        });
      });
      box.querySelector("#qcv2-dlg-pick")?.addEventListener("input", (ev) => {
        s.dialogueColor = ev.target.value;
        const hx = box.querySelector("#qcv2-dlg-hex");
        if (hx) hx.textContent = s.dialogueColor;
        saveSettings(s);
        redraw();
      });
      box.querySelectorAll("[data-nar]").forEach((sw) => {
        sw.addEventListener("click", () => {
          s.narrationColor = sw.getAttribute("data-nar");
          saveSettings(s);
          renderControls(overlay);
          redraw();
        });
      });
      box.querySelector("#qcv2-nar-pick")?.addEventListener("input", (ev) => {
        s.narrationColor = ev.target.value;
        const hx = box.querySelector("#qcv2-nar-hex");
        if (hx) hx.textContent = s.narrationColor;
        saveSettings(s);
        redraw();
      });
      return;
    }

    // tab === "text"
    box.innerHTML = `
      <div>
        <div class="qcv2-label">문구 편집</div>
        <textarea class="qcv2-field" id="qcv2-text-in" rows="4">${escHtml(state.text)}</textarea>
      </div>
      <div>
        <div class="qcv2-label">캐릭터 이름</div>
        <input class="qcv2-field" id="qcv2-char-in" value="${escHtml(state.charName)}" placeholder="예: 권재혁">
      </div>
      <div>
        <div class="qcv2-label">출처 표기</div>
        <input class="qcv2-field" id="qcv2-src-in" value="${escHtml(s.sourceLabel)}" placeholder="우주챗">
      </div>
    `;
    box.querySelector("#qcv2-text-in")?.addEventListener("input", (ev) => { state.text = ev.target.value; redraw(); });
    box.querySelector("#qcv2-char-in")?.addEventListener("input", (ev) => { state.charName = ev.target.value; redraw(); });
    box.querySelector("#qcv2-src-in")?.addEventListener("input", (ev) => { s.sourceLabel = ev.target.value; saveSettings(s); redraw(); });
  }

  function redraw() {
    const cv = document.getElementById("qcv2-canvas");
    if (cv) renderCardToCanvas(cv);
  }

  function ensureModal() {
    injectStyle();
    let overlay = document.getElementById("ujoo-qcv2-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "ujoo-qcv2-overlay";
    overlay.innerHTML = `<div id="ujoo-qcv2-modal" role="dialog" aria-label="발췌 카드 만들기">
      <div class="qcv2-head"><h3>발췌 카드 만들기</h3><button type="button" class="qcv2-close" aria-label="닫기">✕</button></div>
      <div class="qcv2-preview-wrap"><canvas id="qcv2-canvas"></canvas></div>
      <div class="qcv2-tabs">
        <button type="button" data-tab="bg" class="active">배경</button>
        <button type="button" data-tab="font">글자</button>
        <button type="button" data-tab="text">문구</button>
      </div>
      <div class="qcv2-controls" id="qcv2-controls"></div>
      <div class="qcv2-foot">
        <button type="button" id="qcv2-copy">이미지 복사</button>
        <button type="button" class="primary" id="qcv2-save">PNG 저장</button>
      </div>
    </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay || ev.target.closest(".qcv2-close")) overlay.classList.remove("open");
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && overlay.classList.contains("open")) overlay.classList.remove("open");
    });
    overlay.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.getAttribute("data-tab");
        overlay.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderControls(overlay);
      });
    });
    overlay.querySelector("#qcv2-save")?.addEventListener("click", () => {
      const cv = document.getElementById("qcv2-canvas");
      if (!cv) return;
      cv.toBlob((blob) => {
        if (!blob) { showToast("이미지 저장에 실패했어요."); return; }
        const clean = String(state.charName || "quote").replace(/[\\/:*?"<>|!@#$%^&+=`~,\s]+/g, "_").slice(0, 30) || "quote";
        const d = new Date();
        const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
        triggerDownload(blob, `ujoo_${clean}_${stamp}.png`);
        showToast("발췌 카드를 저장했어요.");
      }, "image/png");
    });
    overlay.querySelector("#qcv2-copy")?.addEventListener("click", () => {
      const cv = document.getElementById("qcv2-canvas");
      if (!cv) return;
      cv.toBlob(async (blob) => {
        if (!blob) { showToast("이미지 복사에 실패했어요."); return; }
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          showToast("발췌 카드를 클립보드에 복사했어요.");
        } catch {
          showToast("이 브라우저에서는 복사가 제한됩니다. PNG 저장을 이용해 주세요.");
        }
      }, "image/png");
    });
    return overlay;
  }

  function openQuoteCard(text, charName) {
    state.text = String(text || "").trim();
    state.charName = String(charName || "").trim();
    state.activeTab = "bg";
    const overlay = ensureModal();
    overlay.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === "bg"));
    renderControls(overlay);
    overlay.classList.add("open");
    redraw();
    if (document.fonts?.ready) document.fonts.ready.then(redraw);
  }

  // Floating trigger button on text selection inside .turn-block .bubble
  let lastText = "";
  let lastChar = "";
  let selTimer = null;

  function hideFloatBtn() {
    const row = document.getElementById("ujoo-card-float-row");
    if (row) row.style.display = "none";
  }

  function showFloatBtn(text, charName) {
    lastText = text;
    lastChar = charName;
    const dock = document.querySelector(".chatdock");
    const dockInner = dock?.querySelector(".dockinner");
    if (!dock || !dockInner) return;
    let row = document.getElementById("ujoo-card-float-row");
    if (!row) {
      row = document.createElement("div");
      row.id = "ujoo-card-float-row";
      row.style.cssText = "display:flex;justify-content:center;width:100%;margin:0 0 8px;pointer-events:none;";
      const btn = document.createElement("button");
      btn.id = "ujoo-card-create-btn";
      btn.type = "button";
      btn.textContent = "카드 만들기";
      btn.style.cssText = "min-width:146px;padding:9px 22px;border:1px solid rgba(190,166,255,.45);border-radius:999px;background:linear-gradient(135deg,#a98af5,#805fda);color:#17121f;font-size:13px;font-weight:800;box-shadow:0 5px 16px rgba(0,0,0,.28);cursor:pointer;pointer-events:auto;";
      btn.addEventListener("click", (e) => {
        e.preventDefault(); e.stopPropagation();
        const t = lastText, c = lastChar;
        hideFloatBtn();
        try { window.getSelection()?.removeAllRanges(); } catch {}
        if (t) openQuoteCard(t, c);
      });
      row.appendChild(btn);
    }
    if (row.parentElement !== dock) dock.insertBefore(row, dockInner);
    row.style.display = "flex";
  }

  function handleSelection() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (document.getElementById("ujoo-qcv2-overlay")?.classList.contains("open")) { hideFloatBtn(); return; }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) { hideFloatBtn(); return; }
      const text = sel.toString().trim();
      if (!text || text.length < 2) { hideFloatBtn(); return; }
      const node = sel.getRangeAt(0).commonAncestorContainer;
      const el = node.nodeType === 1 ? node : node.parentElement;
      if (!el?.closest(".turn-block .bubble")) { hideFloatBtn(); return; }
      let charName = "";
      try {
        const _db = typeof db !== "undefined" ? db : window.db;
        const sc = typeof selectedChar !== "undefined" ? selectedChar : window.selectedChar;
        const ch = (_db?.characters || []).find((x) => x.id === sc);
        if (ch?.name) charName = ch.name;
      } catch {}
      showFloatBtn(text, charName);
    }, 200);
  }

  document.addEventListener("selectionchange", handleSelection);
  document.addEventListener("touchend", handleSelection, { passive: true });
  document.addEventListener("mouseup", handleSelection, { passive: true });

  window.__ujooOpenQuoteCard = openQuoteCard;
})();
