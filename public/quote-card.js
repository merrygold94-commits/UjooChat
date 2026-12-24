/* 우주챗 - quote-card.js (대사 인용 카드 제작기 + HSV 컬러 피커 + 플로팅 버튼) */
(function(){
  const SETTINGS_KEY = "spindle_custom_quote_settings_v3";
  const CUSTOM_SWATCH_KEY = "spindle_custom_quote_swatches_v1";

  const DEFAULT_SETTINGS = {
    ratio: "1:1",
    bgType: "preset",
    bgPreset: "sky_mist",
    bgColor: "#8FA8C8",
    bgDim: true,
    textBlur: false,
    fontFamily: "gowun_batang",
    fontSizeStep: 2,
    dialogueColor: "#111111",
    narrationColor: "#4B4742",
    sourceLabel: "우주챗"
  };

  const PRESETS = [
    { id: "sky_mist", name: "안개 블루", colors: ["#93B1D6", "#B8CCE4"] },
    { id: "sunset_amber", name: "노을 호박", colors: ["#FF9A2E", "#D9480F"] },
    { id: "midnight_violet", name: "밤의 보라", colors: ["#2B2144", "#5B468A"] },
    { id: "paper_cream", name: "미색 종이", colors: ["#F4EFE6", "#E6DEC8"] },
    { id: "blush_petal", name: "연분홍 결", colors: ["#F7E1E3", "#E8C5C9"] },
    { id: "charcoal_noir", name: "딥 차콜", colors: ["#1C1B22", "#2D2A38"] },
    { id: "aurora_glow", name: "오로라", colors: ["#101D3B", "#7652A8"] },
    { id: "ocean_glass", name: "바다 유리", colors: ["#BCEBF0", "#6FAFC4"] },
    { id: "rose_dream", name: "로즈 드림", colors: ["#F8D8DF", "#D99AB7"] },
    { id: "forest_moon", name: "달빛 숲", colors: ["#102D2A", "#638C78"] },
    { id: "stardust", name: "별가루", colors: ["#22233F", "#916A9B"] }
  ];

  const FONT_OPTIONS = [
    { id: "gowun_batang", label: "고운바탕 (단아한 소설 명조)", css: '"Gowun Batang", Georgia, serif' },
    { id: "noto_serif", label: "정통 명조 (묵직한 세리프)", css: '"Noto Serif KR", Georgia, serif' },
    { id: "gowun_dodum", label: "고운돋움 (따뜻한 감성 고딕)", css: '"Gowun Dodum", sans-serif' },
    { id: "noto_sans", label: "본고딕 (깔끔한 기본)", css: '"Noto Sans KR", -apple-system, sans-serif' },
    { id: "nanum_pen", label: "나눔펜스크립트 (자연스러운 손글씨)", css: '"Nanum Pen Script", cursive' },
    { id: "gamja_flower", label: "감자꽃 (귀여운 손글씨)", css: '"Gamja Flower", cursive' }
  ];

  const DEFAULT_SWATCHES = [
    "#FFFFFF", "#F3F4F6", "#FDE68A", "#FECDD3", "#DDD6FE", "#BAE6FD",
    "#111111", "#374151", "#504B44", "#7F1D1D", "#1E3A8A", "#4C1D95"
  ];

  function loadCustomSwatches() {
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_SWATCH_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomSwatches(list) {
    try {
      localStorage.setItem(CUSTOM_SWATCH_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function ensureKoreanFontsLoaded() {
    if (document.getElementById("spindle-kr-webfonts")) return;
    const link = document.createElement("link");
    link.id = "spindle-kr-webfonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Gamja+Flower&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Nanum+Pen+Script&family=Noto+Sans+KR:wght@400;500;700&family=Noto+Serif+KR:wght@400;600;700&display=swap";
    document.head.appendChild(link);
  }

  ensureKoreanFontsLoaded();

  let uploadedBgImage = null;
  const CUSTOM_BG_KEY = "ujoochat_card_backgrounds_v1";
  function loadCustomBackgrounds(){
    try{const v=JSON.parse(localStorage.getItem(CUSTOM_BG_KEY)||"[]");return Array.isArray(v)?v:[];}catch(_){return [];}
  }
  let customBackgrounds=loadCustomBackgrounds();
  function saveCustomBackgrounds(){
    try{localStorage.setItem(CUSTOM_BG_KEY,JSON.stringify(customBackgrounds));}
    catch(_){alert("저장 공간이 부족해요. 이미지 크기를 줄여 다시 추가해 주세요.");}
  }
  function imageFromDataUrl(data){
    return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=data;});
  }
  function compressBackgroundImage(img){
    const max=1200,ratio=Math.min(1,max/Math.max(img.width,img.height));
    const cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(img.width*ratio));cv.height=Math.max(1,Math.round(img.height*ratio));
    cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
    return cv.toDataURL("image/jpeg",0.82);
  }

  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      return { ...DEFAULT_SETTINGS, ...(raw || {}) };
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch (_) {}
  }

  function getFontCss(fontId, sizePx) {
    const found = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
    const adjustedSize = fontId === "nanum_pen" || fontId === "gamja_flower" ? Math.round(sizePx * 1.24) : sizePx;
    return `500 ${adjustedSize}px ${found.css}`;
  }

  function parseStyledLines(ctx, text, maxWidth) {
    const paragraphs = (text || "").split("\n");
    const resultLines = [];

    for (const para of paragraphs) {
      if (para.trim() === "") {
        resultLines.push([]);
        continue;
      }

      const chars = [];
      let inDialogue = false;
      for (let i = 0; i < para.length; i++) {
        const ch = para[i];
        if (ch === '"' || ch === "“") {
          inDialogue = true;
          chars.push({ ch, isDialogue: true });
        } else if (ch === '"' || ch === "”") {
          chars.push({ ch, isDialogue: true });
          inDialogue = false;
        } else {
          chars.push({ ch, isDialogue: inDialogue });
        }
      }

      let currentLine = [];
      let currentStr = "";

      for (const item of chars) {
        const testStr = currentStr + item.ch;
        if (ctx.measureText(testStr).width > maxWidth && currentLine.length > 0) {
          resultLines.push(currentLine);
          currentLine = item.ch === " " ? [] : [item];
          currentStr = item.ch === " " ? "" : item.ch;
        } else {
          currentLine.push(item);
          currentStr = testStr;
        }
      }
      if (currentLine.length > 0) resultLines.push(currentLine);
    }

    return resultLines;
  }

  function renderCustomCard({ text, charName, settings }) {
    const scale = 2;
    const width = 900;
    const sizeMap = { 1: 24, 2: 28, 3: 33, 4: 38 };
    const fontSize = sizeMap[settings.fontSizeStep] || 28;
    let height = 900;
    if (settings.ratio === "2:3") height = 1350;
    else if (settings.ratio === "3:4") height = 1200;
    else if (settings.ratio === "자동") {
      const measureCanvas = document.createElement("canvas");
      const measureCtx = measureCanvas.getContext("2d");
      measureCtx.font = getFontCss(settings.fontFamily, fontSize);
      const measuredLines = parseStyledLines(measureCtx, (text || "").trim(), width - 152);
      const lineHeightForMeasure = Math.round(fontSize * 1.72);
      const contentHeight = measuredLines.reduce(
        (sum, line) => sum + (line.length === 0 ? lineHeightForMeasure * 0.55 : lineHeightForMeasure),
        0
      );
      // Keep a comfortable top/bottom margin while letting long selections grow vertically.
      height = Math.max(520, Math.ceil(contentHeight + 300));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const c = canvas.getContext("2d");
    c.scale(scale, scale);

    // 1. 배경 렌더링
    if (settings.bgType === "image" && uploadedBgImage) {
      const imgRatio = uploadedBgImage.width / uploadedBgImage.height;
      const boxRatio = width / height;
      let drawW = width;
      let drawH = height;
      let offsetX = 0;
      let offsetY = 0;

      if (imgRatio > boxRatio) {
        drawW = height * imgRatio;
        offsetX = (width - drawW) / 2;
      } else {
        drawH = width / imgRatio;
        offsetY = (height - drawH) / 2;
      }
      c.drawImage(uploadedBgImage, offsetX, offsetY, drawW, drawH);
    } else if (settings.bgType === "color") {
      c.fillStyle = settings.bgColor || "#8FA8C8";
      c.fillRect(0, 0, width, height);
    } else {
      const preset = PRESETS.find((p) => p.id === settings.bgPreset) || PRESETS[0];
      const grad = c.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, preset.colors[0]);
      grad.addColorStop(1, preset.colors[1]);
      c.fillStyle = grad;
      c.fillRect(0, 0, width, height);
      if (["aurora_glow","ocean_glass","rose_dream","forest_moon","stardust"].includes(preset.id)) {
        const glow=c.createRadialGradient(width*.72,height*.24,8,width*.72,height*.24,width*.78);
        const glowColor=preset.id==="ocean_glass"?"rgba(255,255,255,.58)":preset.id==="rose_dream"?"rgba(255,245,250,.48)":"rgba(185,174,255,.28)";
        glow.addColorStop(0,glowColor);glow.addColorStop(1,"rgba(255,255,255,0)");c.fillStyle=glow;c.fillRect(0,0,width,height);
        if(preset.id==="stardust"||preset.id==="aurora_glow"||preset.id==="forest_moon"){
          let seed=37;for(let i=0;i<105;i++){seed=(seed*9301+49297)%233280;const x=(seed/233280)*width;seed=(seed*9301+49297)%233280;const y=(seed/233280)*height;const r=.5+(i%3)*.45;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=`rgba(255,255,255,${.12+(i%5)*.07})`;c.fill();}
        }
        if(preset.id==="ocean_glass"){
          for(let i=0;i<10;i++){const y=height*(.16+i*.085);c.beginPath();c.moveTo(0,y);c.bezierCurveTo(width*.28,y-18,width*.62,y+18,width,y-6);c.strokeStyle=`rgba(255,255,255,${.08+i*.008})`;c.lineWidth=3;c.stroke();}
        }
      }
    }

    // 2. 배경 보정
    if (settings.bgDim) {
      const isLightText = !isColorDark(settings.dialogueColor) && !isColorDark(settings.narrationColor);
      c.fillStyle = isLightText ? "rgba(12, 12, 18, 0.38)" : "rgba(255, 255, 255, 0.28)";
      c.fillRect(0, 0, width, height);
    }

    const padX = 76;
    const topY = 74;
    const bottomY = height - 66;
    const maxTextWidth = width - padX * 2;

    // 3. 상단 출처
    c.fillStyle = settings.narrationColor;
    c.globalAlpha = 0.72;
    c.font = `600 20px -apple-system, BlinkMacSystemFont, sans-serif`;
    c.textBaseline = "top";
    c.fillText((settings.sourceLabel || "LUMIVERSE").toUpperCase(), padX, topY);
    c.globalAlpha = 1.0;

    // 4. 본문 폰트 설정
    const lineHeight = Math.round(fontSize * 1.72);

    c.font = getFontCss(settings.fontFamily, fontSize);
    const lines = parseStyledLines(c, text.trim(), maxTextWidth);

    const contentTopMin = topY + 56;
    const contentBottomMax = bottomY - 56;
    const availableH = contentBottomMax - contentTopMin;
    const totalTextH = lines.reduce((acc, l) => acc + (l.length === 0 ? lineHeight * 0.55 : lineHeight), 0);

    let startY = contentTopMin;
    if (totalTextH < availableH) {
      startY = contentTopMin + (availableH - totalTextH) * 0.35;
    }

    // 5. 글자 주변 블러
    if (settings.textBlur && lines.length > 0) {
      const boxPadX = 28;
      const boxPadY = 24;
      const boxX = padX - boxPadX;
      const boxY = Math.max(contentTopMin - 12, startY - boxPadY);
      const boxW = maxTextWidth + boxPadX * 2;
      const boxH = Math.min(availableH + 16, totalTextH + boxPadY * 2);

      const isLightText = !isColorDark(settings.dialogueColor);
      c.save();
      c.fillStyle = isLightText ? "rgba(18, 18, 26, 0.46)" : "rgba(255, 255, 255, 0.54)";
      roundRectPath(c, boxX, boxY, boxW, boxH, 22);
      c.fill();
      c.restore();
    }

    // 6. 대사 / 지문 색상 렌더링
    let y = startY;
    for (const line of lines) {
      if (y + lineHeight > contentBottomMax + 10) break;
      if (line.length === 0) {
        y += lineHeight * 0.55;
        continue;
      }
      let x = padX;
      for (const token of line) {
        c.fillStyle = token.isDialogue ? settings.dialogueColor : settings.narrationColor;
        c.fillText(token.ch, x, y);
        x += c.measureText(token.ch).width;
      }
      y += lineHeight;
    }

    // 7. 우측 하단 캐릭터 이름
    if (charName) {
      c.textAlign = "right";
      c.fillStyle = settings.narrationColor;
      c.globalAlpha = 0.85;
      c.font = `600 22px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif`;
      c.fillText(charName, width - padX, bottomY);
      c.globalAlpha = 1.0;
      c.textAlign = "left";
    }

    return canvas;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function isColorDark(hex) {
    const clean = (hex || "#000000").replace("#", "");
    if (clean.length < 6) return true;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  }

  function hexToHsv(hex) {
    const clean = (hex || "#FFFFFF").replace("#", "");
    const r = (parseInt(clean.slice(0, 2), 16) || 0) / 255;
    const g = (parseInt(clean.slice(2, 4), 16) || 0) / 255;
    const b = (parseInt(clean.slice(4, 6), 16) || 0) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;

    if (d !== 0) {
      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      v: Math.round(v * 100)
    };
  }

  function hsvToHex(h, s, v) {
    const H = ((h % 360) + 360) % 360;
    const S = Math.max(0, Math.min(100, s)) / 100;
    const V = Math.max(0, Math.min(100, v)) / 100;

    const c = V * S;
    const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
    const m = V - c;

    let r1 = 0, g1 = 0, b1 = 0;
    if (H < 60) { r1 = c; g1 = x; b1 = 0; }
    else if (H < 120) { r1 = x; g1 = c; b1 = 0; }
    else if (H < 180) { r1 = 0; g1 = c; b1 = x; }
    else if (H < 240) { r1 = 0; g1 = x; b1 = c; }
    else if (H < 300) { r1 = x; g1 = 0; b1 = c; }
    else { r1 = c; g1 = 0; b1 = x; }

    const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, "0").toUpperCase();
    return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
  }

  function openHsvColorPicker({ title, initialColor, onSelect }) {
    const existing = document.getElementById("scq-color-popup");
    if (existing) existing.remove();

    let currentHex = (initialColor || "#FFFFFF").toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(currentHex)) currentHex = "#FFFFFF";
    let hsv = hexToHsv(currentHex);
    let customSwatches = loadCustomSwatches();

    const overlay = document.createElement("div");
    overlay.id = "scq-color-popup";
    overlay.setAttribute(
      "style",
      [
        "position: fixed !important",
        "inset: 0 !important",
        "background: rgba(0, 0, 0, 0.74) !important",
        "z-index: 2147483647 !important",
        "display: flex !important",
        "align-items: center !important",
        "justify-content: center !important",
        "padding: 18px !important",
        "box-sizing: border-box !important"
      ].join(";")
    );

    overlay.innerHTML = `
      <div style="
        width:100%; max-width:340px; max-height:90vh; overflow-y:auto;
        background:#ffffff; border-radius:20px; padding:20px 18px; color:#111827;
        font-family:-apple-system, BlinkMacSystemFont, sans-serif;
        display:flex; flex-direction:column; gap:14px;
        box-shadow:0 24px 50px rgba(0,0,0,0.65);
      ">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:18px; font-weight:700; color:#111827;">${title}</span>
          <button id="scq-cp-add-swatch" type="button" style="
            background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px;
            color:#2563eb; font-size:12px; font-weight:700; padding:5px 10px; cursor:pointer;
          ">+ 나만의 색 추가</button>
        </div>

        <!-- 색조 (Hue) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>색조</span>
            <span id="scq-hsv-h-val">${hsv.h}°</span>
          </div>
          <input id="scq-hsv-h" type="range" min="0" max="360" value="${hsv.h}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            background: linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%);
            outline:none; cursor:pointer;
          " />
        </div>

        <!-- 채도 (Saturation) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>채도</span>
            <span id="scq-hsv-s-val">${hsv.s}%</span>
          </div>
          <input id="scq-hsv-s" type="range" min="0" max="100" value="${hsv.s}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            outline:none; cursor:pointer; border:1px solid #e5e7eb;
          " />
        </div>

        <!-- 값 / 밝기 (Value / Brightness) -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; color:#374151;">
            <span>값 (밝기)</span>
            <span id="scq-hsv-v-val">${hsv.v}%</span>
          </div>
          <input id="scq-hsv-v" type="range" min="0" max="100" value="${hsv.v}" style="
            width:100%; height:18px; border-radius:9px; appearance:none; -webkit-appearance:none;
            outline:none; cursor:pointer; border:1px solid #e5e7eb;
          " />
        </div>

        <!-- 선택한 색상 미리보기 + HEX 코드 입력 -->
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:2px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px; font-weight:600; color:#374151;">선택한 색상</span>
            <div id="scq-cp-preview" style="
              width:34px; height:34px; border-radius:8px; border:1px solid #d1d5db;
              background:${currentHex};
            "></div>
          </div>
          <input id="scq-cp-hex" type="text" maxlength="7" value="${currentHex}" style="
            width:94px; background:#f3f4f6; border:1px solid #d1d5db; border-radius:8px;
            padding:7px 9px; color:#111827; font-family:monospace; font-size:13px; font-weight:600; text-align:center;
          " />
        </div>

        <!-- 저장된 나만의 색상 + 기본 추천 팔레트 -->
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:12px; font-weight:700; color:#4b5563;">팔레트 (추가한 색은 × 또는 길게 눌러 삭제)</span>
          </div>
          <div id="scq-swatch-grid" style="display:grid; grid-template-columns:repeat(6, 1fr); gap:8px;"></div>
        </div>

        <!-- 하단 취소 / 설정 -->
        <div style="display:flex; justify-content:flex-end; gap:16px; padding-top:4px;">
          <button id="scq-cp-cancel" type="button" style="
            background:transparent; border:none; color:#4b5563; font-size:15px; font-weight:700; cursor:pointer; padding:6px 10px;
          ">취소</button>
          <button id="scq-cp-ok" type="button" style="
            background:transparent; border:none; color:#2563eb; font-size:15px; font-weight:700; cursor:pointer; padding:6px 10px;
          ">설정</button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(overlay);

    const hInput = overlay.querySelector("#scq-hsv-h");
    const sInput = overlay.querySelector("#scq-hsv-s");
    const vInput = overlay.querySelector("#scq-hsv-v");
    const hVal = overlay.querySelector("#scq-hsv-h-val");
    const sVal = overlay.querySelector("#scq-hsv-s-val");
    const vVal = overlay.querySelector("#scq-hsv-v-val");
    const preview = overlay.querySelector("#scq-cp-preview");
    const hexInput = overlay.querySelector("#scq-cp-hex");
    const swatchGrid = overlay.querySelector("#scq-swatch-grid");
    const addSwatchBtn = overlay.querySelector("#scq-cp-add-swatch");

    function renderSwatches() {
      swatchGrid.innerHTML = "";
      customSwatches.forEach((hex, idx) => {
        const wrap = document.createElement("div");
        wrap.style.cssText = "position:relative; width:100%; aspect-ratio:1/1;";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = `${hex} (길게 눌러 삭제)`;
        btn.style.cssText = `
          width:100%; height:100%; border-radius:8px;
          background:${hex}; border:2px solid #3b82f6; cursor:pointer;
          user-select:none; -webkit-user-select:none; -webkit-touch-callout:none;
        `;

        const delBadge = document.createElement("button");
        delBadge.type = "button";
        delBadge.textContent = "×";
        delBadge.title = "색상 삭제";
        delBadge.style.cssText = `
          position:absolute; top:-5px; right:-5px; width:17px; height:17px;
          border-radius:50%; border:1px solid #fff; background:#111827; color:#fff;
          font-size:11px; font-weight:700; line-height:14px; text-align:center;
          padding:0; cursor:pointer; z-index:2; box-shadow:0 1px 3px rgba(0,0,0,0.4);
        `;

        const removeThisSwatch = () => {
          customSwatches.splice(idx, 1);
          saveCustomSwatches(customSwatches);
          renderSwatches();
        };

        delBadge.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          removeThisSwatch();
        });

        let pressTimer = null;
        let longPressed = false;

        const startPress = () => {
          longPressed = false;
          clearTimeout(pressTimer);
          pressTimer = setTimeout(() => {
            longPressed = true;
            removeThisSwatch();
          }, 500);
        };

        const cancelPress = () => {
          clearTimeout(pressTimer);
        };

        btn.addEventListener("touchstart", startPress, { passive: true });
        btn.addEventListener("touchend", cancelPress);
        btn.addEventListener("touchcancel", cancelPress);
        btn.addEventListener("mousedown", startPress);
        btn.addEventListener("mouseup", cancelPress);
        btn.addEventListener("mouseleave", cancelPress);
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
        });

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (longPressed) return;
          hsv = hexToHsv(hex);
          syncUI();
        });

        wrap.appendChild(btn);
        wrap.appendChild(delBadge);
        swatchGrid.appendChild(wrap);
      });

      DEFAULT_SWATCHES.forEach((hex) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = hex;
        btn.style.cssText = `
          width:100%; aspect-ratio:1/1; border-radius:8px;
          background:${hex}; border:1px solid #d1d5db; cursor:pointer;
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          hsv = hexToHsv(hex);
          syncUI();
        });
        swatchGrid.appendChild(btn);
      });
    }

    function syncUI() {
      currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
      const pureHueColor = hsvToHex(hsv.h, 100, 100);
      const satEndColor = hsvToHex(hsv.h, 100, hsv.v);
      const satStartColor = hsvToHex(hsv.h, 0, hsv.v);

      sInput.style.background = `linear-gradient(to right, ${satStartColor} 0%, ${satEndColor} 100%)`;
      vInput.style.background = `linear-gradient(to right, #000000 0%, ${pureHueColor} 100%)`;

      hInput.value = hsv.h;
      sInput.value = hsv.s;
      vInput.value = hsv.v;
      hVal.textContent = `${hsv.h}°`;
      sVal.textContent = `${hsv.s}%`;
      vVal.textContent = `${hsv.v}%`;

      preview.style.background = currentHex;
      hexInput.value = currentHex;
    }

    renderSwatches();
    syncUI();

    hInput.addEventListener("input", () => {
      hsv.h = parseInt(hInput.value, 10);
      if (hsv.v === 0) hsv.v = 85;
      if (hsv.s === 0) hsv.s = 80;
      syncUI();
    });

    sInput.addEventListener("input", () => {
      hsv.s = parseInt(sInput.value, 10);
      if (hsv.v === 0) hsv.v = 85;
      syncUI();
    });

    vInput.addEventListener("input", () => {
      hsv.v = parseInt(vInput.value, 10);
      syncUI();
    });

    hexInput.addEventListener("input", () => {
      let val = hexInput.value.trim();
      if (!val.startsWith("#")) val = "#" + val;
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
        hsv = hexToHsv(val);
        currentHex = val.toUpperCase();
        preview.style.background = currentHex;
        hInput.value = hsv.h;
        sInput.value = hsv.s;
        vInput.value = hsv.v;
        hVal.textContent = `${hsv.h}°`;
        sVal.textContent = `${hsv.s}%`;
        vVal.textContent = `${hsv.v}%`;
      }
    });

    addSwatchBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!customSwatches.includes(currentHex)) {
        customSwatches.unshift(currentHex);
        if (customSwatches.length > 18) customSwatches.pop();
        saveCustomSwatches(customSwatches);
        renderSwatches();
      }
      addSwatchBtn.textContent = "추가됨!";
      setTimeout(() => {
        addSwatchBtn.textContent = "+ 나만의 색 추가";
      }, 1000);
    });

    overlay.querySelector("#scq-cp-cancel").addEventListener("click", (e) => {
      e.stopPropagation();
      overlay.remove();
    });

    overlay.querySelector("#scq-cp-ok").addEventListener("click", (e) => {
      e.stopPropagation();
      onSelect(currentHex);
      overlay.remove();
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

  function safeCloseModal(modal) {
    if (!modal || modal.dataset.closing === "1") return;
    modal.dataset.closing = "1";
    modal.style.opacity = "0";
    setTimeout(() => modal.remove(), 150);
  }

  async function openCustomQuoteModal(selectedText, detectedCharName) {
    const existing = document.getElementById("spindle-custom-quote-modal");
    if (existing) existing.remove();

    ensureKoreanFontsLoaded();

    let settings = loadSettings();
    if(settings.bgType==="image" && settings.customBgId){
      const savedBg=customBackgrounds.find(x=>x.id===settings.customBgId);
      if(savedBg){try{uploadedBgImage=await imageFromDataUrl(savedBg.data);}catch(_){uploadedBgImage=null;}}
    }
    let currentText = selectedText;
    let currentChar = detectedCharName;
    const openedAt = Date.now();

    const modal = document.createElement("div");
    modal.id = "spindle-custom-quote-modal";
    modal.setAttribute(
      "style",
      [
        "position: fixed !important",
        "inset: 0 !important",
        "width: 100vw !important",
        "height: 100vh !important",
        "background: rgba(8, 8, 12, 0.88) !important",
        "backdrop-filter: blur(8px) !important",
        "z-index: 2147483647 !important",
        "display: flex !important",
        "align-items: center !important",
        "justify-content: center !important",
        "padding: 12px !important",
        "box-sizing: border-box !important",
        "pointer-events: auto !important",
        "transition: opacity 0.12s ease !important"
      ].join(";")
    );

    const fontSizeLabels = { 1: "작게", 2: "보통", 3: "크게", 4: "아주 크게" };

    modal.innerHTML = `
      <div style="
        width: 100%; max-width: 420px; max-height: 92vh; overflow-y: auto;
        background: #1d1c22; border: 1px solid rgba(255,255,255,0.12);
        border-radius: 22px; padding: 20px 18px; color: #f3f4f6;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 24px 54px rgba(0, 0, 0, 0.8);
        display: flex; flex-direction: column; gap: 16px;
      ">
        <!-- 헤더 -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <div style="font-size:19px; font-weight:700; color:#ffffff;">카드 만들기</div>
            <div style="font-size:12px; color:#9ca3af; margin-top:4px; line-height:1.4;">
              선택한 대화를 배경·폰트·색상으로 꾸며 이미지 카드로 저장해요.
            </div>
          </div>
          <button id="scq-close" type="button" style="
            background:transparent; border:none; color:#d1d5db; font-size:22px; cursor:pointer; padding:2px 6px;
          ">✕</button>
        </div>

        <!-- 설정 초기화 -->
        <div style="display:flex; justify-content:flex-end; margin-top:-6px;">
          <button id="scq-reset" type="button" style="
            background:transparent; border:none; color:#d1d5db; font-size:12px; font-weight:600; cursor:pointer; padding:2px 4px;
          ">설정 초기화</button>
        </div>

        <!-- 미리보기 캔버스 이미지 -->
        <div style="
          width:100%; background:#131217; border-radius:14px; padding:12px; box-sizing:border-box;
          display:flex; justify-content:center; align-items:center;
        ">
          <img id="scq-preview-img" style="max-width:100%; max-height:380px; width:auto; height:auto; border-radius:6px; display:block;" />
        </div>

        <!-- 이미지 비율 -->
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:14px; font-weight:700; color:#fff;">이미지 비율</span>
          <div style="display:flex; gap:8px;">
            ${["1:1", "2:3", "3:4", "자동"]
              .map(
                (r) => `
              <button class="scq-ratio-btn" data-ratio="${r}" type="button" style="
                padding:7px 12px; border-radius:999px; font-size:13px; font-weight:700; cursor:pointer;
                border:1px solid #3f3f46; background:transparent; color:#d4d4d8;
              ">${r}</button>
            `
              )
              .join("")}
          </div>
        </div>

        <!-- 배경 -->
        <div style="display:flex; flex-direction:column; gap:10px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">배경</span>
          <div style="display:flex; gap:8px; align-items:center; overflow-x:auto; padding-bottom:2px;">
            <label style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px; background:#27272a;
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#e4e4e7; font-size:18px;
            " title="갤러리에서 이미지 선택">
              🖼️+
              <input id="scq-bg-file" type="file" accept="image/*" style="display:none;" />
            </label>

            <button id="scq-bg-color-btn" type="button" style="
              width:48px; height:48px; flex-shrink:0; border-radius:10px;
              background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
              border:1px solid #3f3f46; display:flex; align-items:center; justify-content:center;
              cursor:pointer; color:#fff; font-weight:700; font-size:18px; text-shadow:0 1px 3px #000;
            " title="배경 단색 선택">+</button>

            ${PRESETS.map(
              (p) => `
              <button class="scq-preset-btn" data-preset="${p.id}" type="button" title="${p.name}" style="
                width:48px; height:48px; flex-shrink:0; border-radius:10px; border:2px solid transparent;
                background: linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]}); cursor:pointer;
              "></button>
            `
            ).join("")}
          </div>
          <div id="scq-custom-bg-list" style="display:flex;gap:8px;align-items:center;overflow-x:auto;padding:2px 0 4px;"></div>
        </div>

        <!-- 배경 보정 & 글자 주변 블러 토글 -->
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:600; color:#f3f4f6;">배경 보정</span>
            <input id="scq-dim-toggle" type="checkbox" ${settings.bgDim ? "checked" : ""} style="width:20px; height:20px; accent-color:#ec4899; cursor:pointer;" />
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:600; color:#f3f4f6;">글자 주변 블러</span>
            <input id="scq-blur-toggle" type="checkbox" ${settings.textBlur ? "checked" : ""} style="width:20px; height:20px; accent-color:#ec4899; cursor:pointer;" />
          </div>
        </div>

        <!-- 폰트 -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">폰트</span>
          <select id="scq-font-select" style="
            width:100%; background:#27272a; border:1px solid #3f3f46; border-radius:10px;
            padding:11px 12px; color:#f4f4f5; font-size:14px; outline:none;
          ">
            ${FONT_OPTIONS.map(
              (f) => `<option value="${f.id}" ${settings.fontFamily === f.id ? "selected" : ""}>${f.label}</option>`
            ).join("")}
          </select>
        </div>

        <!-- 글자 크기 슬라이더 -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:700; color:#fff;">글자 크기</span>
            <span id="scq-size-badge" style="
              background:#27272a; border-radius:8px; padding:4px 10px; font-size:12px; color:#e4e4e7;
            ">${fontSizeLabels[settings.fontSizeStep] || "보통"}</span>
          </div>
          <input id="scq-size-range" type="range" min="1" max="4" step="1" value="${settings.fontSizeStep}" style="
            width:100%; accent-color:#f43f5e; cursor:pointer;
          " />
        </div>

        <!-- 색상 (대사 / 지문 분리) -->
        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:14px; font-weight:700; color:#fff;">색상</span>
          <div style="display:flex; gap:12px; align-items:center;">
            <button id="scq-dialogue-btn" type="button" style="
              flex:1; display:flex; align-items:center; gap:8px; background:#27272a; border:1px solid #3f3f46;
              padding:9px 10px; border-radius:10px; cursor:pointer; color:#f4f4f5;
            ">
              <span style="font-size:12px; color:#a1a1aa;">대사</span>
              <span id="scq-dialogue-dot" style="
                width:22px; height:22px; border-radius:50%; background:${settings.dialogueColor};
                border:1px solid rgba(255,255,255,0.3); display:inline-block;
              "></span>
              <span id="scq-dialogue-hex" style="font-size:12px; color:#e4e4e7; font-family:monospace;">${settings.dialogueColor.toUpperCase()}</span>
            </button>

            <button id="scq-narration-btn" type="button" style="
              flex:1; display:flex; align-items:center; gap:8px; background:#27272a; border:1px solid #3f3f46;
              padding:9px 10px; border-radius:10px; cursor:pointer; color:#f4f4f5;
            ">
              <span style="font-size:12px; color:#a1a1aa;">지문</span>
              <span id="scq-narration-dot" style="
                width:22px; height:22px; border-radius:50%; background:${settings.narrationColor};
                border:1px solid rgba(255,255,255,0.3); display:inline-block;
              "></span>
              <span id="scq-narration-hex" style="font-size:12px; color:#e4e4e7; font-family:monospace;">${settings.narrationColor.toUpperCase()}</span>
            </button>
          </div>
        </div>

        <!-- 추가 옵션 -->
        <details style="background:#27272a; border-radius:12px; padding:10px 12px;">
          <summary style="font-size:13px; font-weight:600; color:#e4e4e7; cursor:pointer; text-align:center;">
            추가 옵션 (문구·캐릭터명·출처 수정)
          </summary>
          <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px;">
            <textarea id="scq-text-edit" rows="3" style="
              width:100%; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
              border-radius:8px; padding:8px; color:#f4f4f5; font-size:12px; line-height:1.5; font-family:inherit;
            "></textarea>
            <div style="display:flex; gap:8px;">
              <input id="scq-source-edit" type="text" placeholder="상단 출처" value="${settings.sourceLabel}" style="
                flex:1; min-width:0; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
                border-radius:8px; padding:7px 9px; color:#e4e4e7; font-size:12px;
              " />
              <input id="scq-char-edit" type="text" placeholder="캐릭터 이름" value="${currentChar}" style="
                flex:1; min-width:0; box-sizing:border-box; background:#18181b; border:1px solid #3f3f46;
                border-radius:8px; padding:7px 9px; color:#e4e4e7; font-size:12px;
              " />
            </div>
          </div>
        </details>

        <!-- 하단 취소 / 저장 -->
        <div style="display:flex; gap:10px; margin-top:2px;">
          <button id="scq-cancel" type="button" style="
            flex:1; padding:13px 0; border-radius:12px; border:none;
            background:#3f3f46; color:#ffffff; font-size:14px; font-weight:700; cursor:pointer;
          ">취소</button>
          <button id="scq-save" type="button" style="
            flex:1; padding:13px 0; border-radius:12px; border:none;
            background:#e11d48; color:#ffffff; font-size:14px; font-weight:700; cursor:pointer;
          ">저장</button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(modal);

    const previewImg = modal.querySelector("#scq-preview-img");
    const textEdit = modal.querySelector("#scq-text-edit");
    const sourceEdit = modal.querySelector("#scq-source-edit");
    const charEdit = modal.querySelector("#scq-char-edit");
    const sizeBadge = modal.querySelector("#scq-size-badge");
    const dDot = modal.querySelector("#scq-dialogue-dot");
    const dHex = modal.querySelector("#scq-dialogue-hex");
    const nDot = modal.querySelector("#scq-narration-dot");
    const nHex = modal.querySelector("#scq-narration-hex");
    const saveBtn = modal.querySelector("#scq-save");

    textEdit.value = selectedText;
    let latestCanvas = null;

    function renderCustomBackgrounds(){
      const list=modal.querySelector("#scq-custom-bg-list");if(!list)return;
      list.innerHTML=customBackgrounds.map(item=>`<div style="position:relative;flex:0 0 48px;width:48px;height:48px">
        <button type="button" class="scq-custom-bg-btn" data-custom-bg="${item.id}" title="${String(item.name||'내 이미지').replace(/"/g,'&quot;')}" style="width:48px;height:48px;border-radius:10px;border:2px solid ${settings.customBgId===item.id?'#ec4899':'#3f3f46'};background-image:url('${item.data}');background-size:cover;background-position:center"></button>
        <button type="button" data-delete-bg="${item.id}" aria-label="배경 삭제" style="position:absolute;right:-5px;top:-6px;width:19px;height:19px;border-radius:50%;background:#29252f;color:#fff;border:1px solid #777;font-size:13px;line-height:17px;padding:0">×</button>
      </div>`).join("");
      list.querySelectorAll("[data-custom-bg]").forEach(btn=>btn.addEventListener("click",async()=>{
        const item=customBackgrounds.find(x=>x.id===btn.dataset.customBg);if(!item)return;
        try{uploadedBgImage=await imageFromDataUrl(item.data);settings.bgType="image";settings.customBgId=item.id;refreshUI();}catch(_){alert("이미지를 불러오지 못했어요.");}
      }));
      list.querySelectorAll("[data-delete-bg]").forEach(btn=>btn.addEventListener("click",e=>{
        e.stopPropagation();const id=btn.dataset.deleteBg;customBackgrounds=customBackgrounds.filter(x=>x.id!==id);saveCustomBackgrounds();
        if(settings.customBgId===id){settings.bgType="preset";settings.bgPreset="sky_mist";settings.customBgId="";uploadedBgImage=null;}
        renderCustomBackgrounds();refreshUI();
      }));
    }

    async function refreshUI() {
      saveSettings(settings);
      renderCustomBackgrounds();

      modal.querySelectorAll(".scq-ratio-btn").forEach((btn) => {
        const active = btn.dataset.ratio === settings.ratio;
        btn.style.background = active ? "#ffffff" : "transparent";
        btn.style.color = active ? "#111827" : "#d4d4d8";
        btn.style.borderColor = active ? "#ffffff" : "#3f3f46";
      });

      modal.querySelectorAll(".scq-preset-btn").forEach((btn) => {
        const active = settings.bgType === "preset" && btn.dataset.preset === settings.bgPreset;
        btn.style.borderColor = active ? "#ffffff" : "transparent";
      });

      sizeBadge.textContent = fontSizeLabels[settings.fontSizeStep] || "보통";
      dDot.style.background = settings.dialogueColor;
      dHex.textContent = settings.dialogueColor.toUpperCase();
      nDot.style.background = settings.narrationColor;
      nHex.textContent = settings.narrationColor.toUpperCase();

      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      } catch (_) {}

      latestCanvas = renderCustomCard({
        text: currentText || "발췌할 문구를 입력해 주세요.",
        charName: currentChar,
        settings
      });
      previewImg.src = latestCanvas.toDataURL("image/png");
    }

    refreshUI();

    modal.querySelectorAll(".scq-ratio-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        settings.ratio = btn.dataset.ratio;
        refreshUI();
      });
    });

    modal.querySelectorAll(".scq-preset-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        settings.bgType = "preset";
        settings.bgPreset = btn.dataset.preset;
        settings.customBgId = "";
        uploadedBgImage = null;
        refreshUI();
      });
    });

    modal.querySelector("#scq-bg-color-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openHsvColorPicker({
        title: "배경 단색 선택",
        initialColor: settings.bgColor,
        onSelect: (hex) => {
          settings.bgType = "color";
          settings.customBgId = "";
          uploadedBgImage = null;
          settings.bgColor = hex;
          refreshUI();
        }
      });
    });

    modal.querySelector("#scq-bg-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          uploadedBgImage = img;
          const data=compressBackgroundImage(img);
          const id="bg_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
          customBackgrounds.unshift({id,name:(file.name||"내 배경 이미지").replace(/\.[^.]+$/,""),data});
          if(customBackgrounds.length>18)customBackgrounds=customBackgrounds.slice(0,18);
          saveCustomBackgrounds();
          settings.bgType = "image";
          settings.customBgId = id;
          refreshUI();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    modal.querySelector("#scq-dim-toggle").addEventListener("change", (e) => {
      settings.bgDim = e.target.checked;
      refreshUI();
    });
    modal.querySelector("#scq-blur-toggle").addEventListener("change", (e) => {
      settings.textBlur = e.target.checked;
      refreshUI();
    });

    modal.querySelector("#scq-font-select").addEventListener("change", (e) => {
      settings.fontFamily = e.target.value;
      const found = FONT_OPTIONS.find((f) => f.id === settings.fontFamily);
      if (found && document.fonts) {
        document.fonts.load(`500 28px ${found.css}`).finally(() => refreshUI());
      } else {
        refreshUI();
      }
    });

    modal.querySelector("#scq-size-range").addEventListener("input", (e) => {
      settings.fontSizeStep = parseInt(e.target.value, 10) || 2;
      refreshUI();
    });

    modal.querySelector("#scq-dialogue-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openHsvColorPicker({
        title: "대사 색상 선택",
        initialColor: settings.dialogueColor,
        onSelect: (hex) => {
          settings.dialogueColor = hex;
          refreshUI();
        }
      });
    });

    modal.querySelector("#scq-narration-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openHsvColorPicker({
        title: "지문 색상 선택",
        initialColor: settings.narrationColor,
        onSelect: (hex) => {
          settings.narrationColor = hex;
          refreshUI();
        }
      });
    });

    textEdit.addEventListener("input", (e) => {
      currentText = e.target.value;
      refreshUI();
    });
    sourceEdit.addEventListener("input", (e) => {
      settings.sourceLabel = e.target.value;
      refreshUI();
    });
    charEdit.addEventListener("input", (e) => {
      currentChar = e.target.value;
      refreshUI();
    });

    modal.querySelector("#scq-reset").addEventListener("click", (e) => {
      e.stopPropagation();
      uploadedBgImage = null;
      settings = { ...DEFAULT_SETTINGS, customBgId: "" };
      modal.querySelector("#scq-dim-toggle").checked = settings.bgDim;
      modal.querySelector("#scq-blur-toggle").checked = settings.textBlur;
      modal.querySelector("#scq-font-select").value = settings.fontFamily;
      modal.querySelector("#scq-size-range").value = settings.fontSizeStep;
      sourceEdit.value = settings.sourceLabel;
      refreshUI();
    });

    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!latestCanvas) return;
      const link = document.createElement("a");
      link.download = `custom_quote_${currentChar || "card"}_${Date.now()}.png`;
      link.href = latestCanvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      link.remove();

      saveBtn.textContent = "저장 완료!";
      setTimeout(() => {
        saveBtn.textContent = "저장";
      }, 1400);
    });

    const blockEvent = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };

    ["scq-close", "scq-cancel"].forEach((id) => {
      const btn = modal.querySelector(`#${id}`);
      ["pointerdown", "touchstart", "touchend", "click"].forEach((evtName) => {
        btn.addEventListener(evtName, (e) => {
          blockEvent(e);
          if (Date.now() - openedAt < 350) return;
          if (evtName === "click" || evtName === "touchend") {
            safeCloseModal(modal);
          }
        });
      });
    });

    modal.addEventListener("click", (e) => {
      if (Date.now() - openedAt < 350) {
        blockEvent(e);
        return;
      }
      if (e.target === modal) {
        blockEvent(e);
        safeCloseModal(modal);
      }
    });
  }

  function detectCharacterNameFromRoom() {
    try {
      const visibleTexts = Array.from(document.querySelectorAll("header *, nav *, div, span, h1, h2, h3, p")).filter((el) => {
        if (el.children.length > 0) return false;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
          return false;
        }
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.top >= 4 &&
          rect.top <= 68 &&
          rect.left >= 40 &&
          rect.left <= window.innerWidth * 0.68
        );
      });

      const blacklisted = /^(자료|메뉴|설정|채팅|목록|검색|프로필|추론|프리셋|연결|탐색기|weaver|loom|lumiverse|openrouter|gemini|claude|gpt)$/i;

      for (const el of visibleTexts) {
        const txt = (el.textContent || "").trim();
        if (!txt || txt.length > 20 || blacklisted.test(txt)) continue;
        const parentText = (el.parentElement?.parentElement?.innerText || "").trim();
        if (parentText.includes("·") || /gemini|claude|gpt|argon|flash|carbon/i.test(parentText)) {
          return txt;
        }
      }

      if (document.title) {
        const titlePart = document.title.split(/[-|·]/)[0].trim();
        if (titlePart && titlePart.length <= 20 && !blacklisted.test(titlePart)) {
          return titlePart;
        }
      }
    } catch (_) {}
    return "";
  }

  let customFloatBtn = null;
  let copyFloatBtn = null;
  let lastSelectedText = "";
  let lastCharName = "";

  function hideCustomFloatingButton() {
    const row = document.getElementById("ujoo-card-create-row");
    if (row) row.remove();
    document.getElementById("spindle-custom-drag-quote-btn")?.remove();
    document.getElementById("spindle-drag-copy-btn")?.remove();
    if (customFloatBtn) customFloatBtn = null;
    if (copyFloatBtn) copyFloatBtn = null;
  }

  function showCustomFloatingButton(rect, selectedText, charName) {
    lastSelectedText = selectedText;
    lastCharName = charName;

    // Do not compete with Android's native selection toolbar. Keep one action
    // in the app's own composer area, centered immediately above the input.
    const dock = document.querySelector(".chatdock");
    const dockInner = dock?.querySelector(".dockinner");
    if (!dock || !dockInner) return;

    let row = document.getElementById("ujoo-card-create-row");
    if (!row) {
      row = document.createElement("div");
      row.id = "ujoo-card-create-row";
      row.style.cssText = [
        "display:flex",
        "justify-content:center",
        "align-items:center",
        "width:100%",
        "position:absolute",
        "left:0",
        "right:0",
        "bottom:100%",
        "margin:0 0 7px",
        "padding:0",
        "pointer-events:none"
      ].join(";");
      const button = document.createElement("button");
      button.id = "ujoo-card-create-btn";
      button.type = "button";
      button.textContent = "카드 만들기";
      button.style.cssText = [
        "min-width:150px",
        "padding:9px 22px",
        "border:1px solid rgba(190,166,255,.45)",
        "border-radius:999px",
        "background:linear-gradient(135deg,#a98af5,#805fda)",
        "color:#17121f",
        "font-size:13px",
        "font-weight:800",
        "box-shadow:0 5px 16px rgba(0,0,0,.28)",
        "cursor:pointer",
        "touch-action:manipulation",
        "pointer-events:auto"
      ].join(";");
      button.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const textToUse = lastSelectedText;
        const charToUse = lastCharName;
        hideCustomFloatingButton();
        try { window.getSelection()?.removeAllRanges(); } catch (_) {}
        if (textToUse) openCustomQuoteModal(textToUse, charToUse);
      });
      row.appendChild(button);
    }

    // Remove any older extension-style floating controls if they exist.
    document.getElementById("spindle-drag-quote-btn")?.remove();
    document.getElementById("spindle-custom-drag-quote-btn")?.remove();
    document.getElementById("spindle-drag-copy-btn")?.remove();

    if (row.parentElement !== dock) dock.insertBefore(row, dockInner);
    row.style.display = "flex";
    customFloatBtn = row;
  }

  let selTimer = null;
  function handleSelectionChange() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (
        document.getElementById("spindle-custom-quote-modal") ||
        document.getElementById("spindle-quote-modal")
      ) {
        hideCustomFloatingButton();
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        hideCustomFloatingButton();
        return;
      }

      const text = sel.toString().trim();
      if (!text || text.length < 2) {
        hideCustomFloatingButton();
        return;
      }

      const range = sel.getRangeAt(0);
      const selectedNode = range.commonAncestorContainer;
      const selectedElement = selectedNode.nodeType === 1 ? selectedNode : selectedNode.parentElement;
      if (!selectedElement?.closest(".turn-block .bubble")) {
        hideCustomFloatingButton();
        return;
      }
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        hideCustomFloatingButton();
        return;
      }

      let charName = detectCharacterNameFromRoom();
      try {
        const activeCharacter = (db.characters || []).find((item) => item.id === selectedChar);
        if (activeCharacter?.name) charName = activeCharacter.name;
      } catch (_) {}
      showCustomFloatingButton(rect, text, charName);
    }, 210);
  }

  document.addEventListener("selectionchange", handleSelectionChange);
  document.addEventListener("touchend", handleSelectionChange, { passive: true });
  document.addEventListener("mouseup", handleSelectionChange, { passive: true });
})();
