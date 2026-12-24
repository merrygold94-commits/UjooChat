/* 우주챗 - [feat:turn-capture] 지문 캡처 (HTML 위젯 포함 PNG/HTML 저장)
   독립 모듈: index.html에서 이 script 태그만 제거하면 완전 복원 */
(function () {
  if (window.__ujooTurnCaptureLoaded) return;
  window.__ujooTurnCaptureLoaded = true;

  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function injectStyle() {
    if (document.getElementById("ujoo-cap-style")) return;
    const style = document.createElement("style");
    style.id = "ujoo-cap-style";
    style.textContent = `
      #ujoo-cap-overlay {
        position: fixed; inset: 0; z-index: 2147483645;
        background: rgba(0,0,0,0.68); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 14px; box-sizing: border-box;
      }
      #ujoo-cap-overlay.open { display: flex; }
      #ujoo-cap-modal {
        width: 100%; max-width: 680px; max-height: 90vh;
        background: #17181d; border: 1px solid #2e313a; border-radius: 18px;
        box-shadow: 0 24px 60px rgba(0,0,0,0.72); color: #e8e9ed;
        display: flex; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      }
      .ujcap-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid #2a2d36; background: #1c1e24; }
      .ujcap-head h3 { margin: 0; font-size: 15px; font-weight: 700; }
      .ujcap-close { border: none; background: #2a2d36; color: #d6d8e0; border-radius: 9px; width: 30px; height: 30px; font-size: 15px; cursor: pointer; }
      .ujcap-opts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 10px 16px; border-bottom: 1px solid #252833; background: #191b22; font-size: 12px; color: #c7cde0; }
      .ujcap-opts label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
      .ujcap-opts select { background: #121318; border: 1px solid #353844; color: #fff; border-radius: 7px; padding: 4px 7px; font-size: 12px; }
      .ujcap-preview { flex: 1; overflow: auto; padding: 16px; background: #0f1014; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; min-height: 180px; }
      .ujcap-preview img { max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 10px 28px rgba(0,0,0,0.45); display: block; }
      .ujcap-status { font-size: 12px; color: #9ea5b8; margin-top: 8px; text-align: center; }
      .ujcap-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid #2a2d36; background: #1c1e24; }
      .ujcap-btn { border: 1px solid #353949; background: #242733; color: #eceef5; border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
      .ujcap-btn.primary { background: #7f62e8; border-color: #7f62e8; color: #fff; }
      .ujcap-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg) {
    if (typeof window.toast === "function") window.toast(msg);
  }

  function safeFilename(name, ext) {
    const clean = String(name || "ujoo-turn").replace(/[\\/:*?"<>|!@#$%^&+=`~,\s]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "ujoo-turn";
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
    return `${clean}_${stamp}.${ext}`;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { a.remove(); } catch {}
      try { URL.revokeObjectURL(url); } catch {}
    }, 10000);
  }

  async function toDataUrlIfSameOrigin(url) {
    if (!url || /^data:/i.test(url)) return url;
    try {
      const u = new URL(url, location.href);
      if (u.origin !== location.origin) return "";
      const res = await fetch(u.href);
      if (!res.ok) return "";
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ""));
        fr.onerror = () => resolve("");
        fr.readAsDataURL(blob);
      });
    } catch {
      return "";
    }
  }

  function scopeCssBlock(css, scopeCls) {
    let out = "";
    let i = 0;
    const len = css.length;
    while (i < len) {
      const open = css.indexOf("{", i);
      if (open === -1) { out += css.slice(i); break; }
      const rawSel = css.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < len && depth > 0) {
        if (css[j] === "{") depth++;
        else if (css[j] === "}") depth--;
        j++;
      }
      const body = css.slice(open + 1, j - 1);
      if (/^@(?:media|supports|container|layer)/i.test(rawSel)) {
        out += `${rawSel}{${scopeCssBlock(body, scopeCls)}}`;
      } else if (/^@/i.test(rawSel)) {
        out += `${rawSel}{${body}}`;
      } else {
        const scopedSel = rawSel
          .split(",")
          .map((part) => {
            const s = part.trim();
            if (!s) return "";
            if (/^(?:from|to|\d+%)$/i.test(s)) return s;
            if (/^(?::root|html|body)$/i.test(s)) return `.${scopeCls}`;
            if (/^(?:html|body)\s+/i.test(s)) return `.${scopeCls} ${s.replace(/^(?:html|body)\s+/i, "")}`;
            if (s === "*") return `.${scopeCls}, .${scopeCls} *`;
            return `.${scopeCls} ${s}`;
          })
          .filter(Boolean)
          .join(", ");
        out += `${scopedSel}{${body}}`;
      }
      i = j;
    }
    return out;
  }

  function scopeWidgetCss(cssText, scopeCls) {
    const stripped = String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
    return scopeCssBlock(stripped, scopeCls);
  }

  function applyScrollOffset(el, top, left, h) {
    if (!el || (!top && !left)) return;
    if (h > 0) {
      el.style.height = h + "px";
      el.style.maxHeight = h + "px";
    }
    el.style.overflow = "hidden";
    const innerShift = document.createElement("div");
    innerShift.style.cssText = `transform:translate(${-left}px, ${-top}px);will-change:transform;`;
    while (el.firstChild) innerShift.appendChild(el.firstChild);
    el.appendChild(innerShift);
  }

  function buildInlineWidgetNode(iframeEl, idx, preserveScroll) {
    const scopeCls = `ujcap-w-${idx}`;
    const wrap = document.createElement("div");
    wrap.className = `ujcap-widget ${scopeCls}`;
    wrap.style.cssText = "width:100%;margin:8px 0;background:transparent;color:#111;font-family:-apple-system,BlinkMacSystemFont,'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;overflow:hidden;";

    // 1. Prefer live contentDocument (for allow-same-origin regex STATUS_WIDGETs that render via JS / toggle <details>)
    let liveDoc = null;
    try {
      const d = iframeEl.contentDocument || iframeEl.contentWindow?.document;
      if (d && d.body && (d.body.innerHTML || "").trim()) liveDoc = d;
    } catch {
      liveDoc = null;
    }

    let sourceDoc = null;
    if (liveDoc) {
      sourceDoc = liveDoc;
    } else {
      const srcdoc = iframeEl.getAttribute("srcdoc") || "";
      if (!srcdoc.trim()) {
        wrap.textContent = "[빈 위젯]";
        return wrap;
      }
      sourceDoc = new DOMParser().parseFromString(srcdoc, "text/html");
    }

    // Inline styles from widget <style> tags, scoped safely
    sourceDoc.querySelectorAll("style").forEach((st) => {
      const scoped = document.createElement("style");
      scoped.textContent = scopeWidgetCss(st.textContent || "", scopeCls);
      wrap.appendChild(scoped);
    });

    // Collect scroll offsets BEFORE stripping scripts/styles
    const scrollRecords = [];
    if (preserveScroll) {
      if (liveDoc) {
        const allOrig = liveDoc.querySelectorAll("*");
        for (let i = 0; i < allOrig.length; i++) {
          const el = allOrig[i];
          if (el.scrollTop > 0 || el.scrollLeft > 0) {
            scrollRecords.push({ i, top: Math.round(el.scrollTop), left: Math.round(el.scrollLeft), h: Math.round(el.clientHeight) });
          }
        }
      } else if (window.__ujooWidgetScrollMap) {
        const saved = window.__ujooWidgetScrollMap.get(iframeEl);
        if (Array.isArray(saved)) saved.forEach((r) => scrollRecords.push(r));
      }
    }

    // Clone body nodes preserving live <details> open state and optional scroll offset
    const inner = document.createElement("div");
    const bodyStyle = sourceDoc.body?.getAttribute("style");
    if (bodyStyle) inner.setAttribute("style", bodyStyle);
    if (sourceDoc.body) {
      const cloneBody = document.importNode(sourceDoc.body, true);
      if (liveDoc) {
        const origDetails = liveDoc.body.querySelectorAll("details");
        const cloneDetails = cloneBody.querySelectorAll("details");
        origDetails.forEach((od, i) => {
          if (!cloneDetails[i]) return;
          if (od.open) cloneDetails[i].setAttribute("open", "");
          else cloneDetails[i].removeAttribute("open");
        });
      }
      // Map scroll records using original document element indices (before removing script/style)
      if (scrollRecords.length) {
        const origAllCount = sourceDoc.querySelectorAll("*").length;
        const bodyOffset = origAllCount - sourceDoc.body.querySelectorAll("*").length;
        const cloneBodyAll = cloneBody.querySelectorAll("*");
        // Apply deepest elements first so parent transforms don't shift child lookups
        scrollRecords
          .slice()
          .sort((a, b) => b.i - a.i)
          .forEach((rec) => {
            const targetIdx = rec.i - bodyOffset;
            if (targetIdx >= 0 && cloneBodyAll[targetIdx]) {
              applyScrollOffset(cloneBodyAll[targetIdx], rec.top, rec.left, rec.h);
            }
          });
      }
      cloneBody.querySelectorAll("script, iframe, object, embed, style").forEach((n) => n.remove());
      while (cloneBody.firstChild) inner.appendChild(cloneBody.firstChild);
    }
    wrap.appendChild(inner);
    return wrap;
  }

  function readAppColors() {
    const rootStyle = getComputedStyle(document.documentElement);
    const bubbleAi = document.querySelector(".bubble.ai");
    const bubbleUser = document.querySelector(".bubble.user");
    const _db = typeof db !== "undefined" ? db : window.db;
    const display = _db?.appSettings?.display || {};
    return {
      aiColor: display.aiColor || (bubbleAi ? getComputedStyle(bubbleAi).color : "#dedee6"),
      userColor: display.userColor || (bubbleUser ? getComputedStyle(bubbleUser).color : "#e6bd60"),
      fontSize: Number(display.font) || 16,
      lineHeight: Number(display.line) || 1.85,
      emColor: rootStyle.getPropertyValue("--narration-color").trim() || "#a9b0c2",
      quoteColor: rootStyle.getPropertyValue("--dialogue-color").trim() || "#f1f2f8"
    };
  }

  async function buildCaptureCard(turnEl, opts) {
    const width = Number(opts.width) || 560;
    const isUser = turnEl.classList.contains("user-turn");
    const colors = readAppColors();
    const bg = opts.bg === "transparent" ? "transparent" : (opts.bg === "light" ? "#f4f5f8" : "#14151c");
    const cardBorder = opts.bg === "transparent" ? "none" : (opts.bg === "light" ? "1px solid #d9dde6" : "1px solid #2b2e3b");
    const textColor = opts.bg === "light" ? "#1d2028" : (isUser ? colors.userColor : colors.aiColor);

    const card = document.createElement("div");
    card.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    card.style.cssText = `box-sizing:border-box;width:${width}px;padding:22px 24px;background:${bg};border:${cardBorder};border-radius:18px;color:${textColor};font-family:-apple-system,BlinkMacSystemFont,'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:${colors.fontSize}px;line-height:${colors.lineHeight};word-break:break-word;overflow:hidden;`;

    const baseStyle = document.createElement("style");
    baseStyle.textContent = `
      *,*::before,*::after{box-sizing:border-box}
      .ujcap-content em{color:${opts.bg === "light" ? "#4b5568" : colors.emColor};font-style:normal}
      .ujcap-content .quote{color:${opts.bg === "light" ? "#11131a" : colors.quoteColor}}
      .ujcap-content b,.ujcap-content strong{font-weight:700}
      .ujcap-content p{margin:0 0 0.7em}
      .ujcap-content img{max-width:100%;height:auto;border-radius:10px}
    `;
    card.appendChild(baseStyle);

    // Header (optional)
    const idEl = turnEl.querySelector(".turn-identity");
    const speakerName = idEl?.querySelector(":scope > span:not(.turn-avatar):not(.turn-meta)")?.textContent?.trim()
      || idEl?.querySelector(".turn-name, .speaker")?.textContent?.trim()
      || turnEl.querySelector(".turn-toolbar span")?.textContent?.trim()
      || (isUser ? "유저" : "캐릭터");
    const turnPill = idEl?.querySelector(".turn-turn-pill")?.textContent?.trim() || "";
    const dtText = idEl?.querySelector(".turn-datetime")?.textContent?.trim() || "";
    const timeText = [turnPill, dtText].filter(Boolean).join(" · ");
    const avatarImg = idEl?.querySelector("img");
    const avatarEmoji = idEl?.querySelector(".turn-avatar")?.textContent?.trim() || (isUser ? "♙" : "✦");

    if (opts.includeHeader) {
      const head = document.createElement("div");
      head.style.cssText = `display:flex;align-items:center;gap:12px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid ${opts.bg === "light" ? "#e2e6ef" : "#262936"};`;
      const av = document.createElement("div");
      av.style.cssText = `width:38px;height:38px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;background:${opts.bg === "light" ? "#e5e8f0" : "#252836"};color:${opts.bg === "light" ? "#222" : "#fff"};font-size:18px;flex-shrink:0;`;
      const dataAvatar = avatarImg ? await toDataUrlIfSameOrigin(avatarImg.getAttribute("src")) : "";
      if (dataAvatar) {
        const im = document.createElement("img");
        im.src = dataAvatar;
        im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
        av.appendChild(im);
      } else {
        av.textContent = avatarEmoji.slice(0, 2);
      }
      const meta = document.createElement("div");
      meta.style.cssText = "display:flex;flex-direction:column;gap:2px;min-width:0;";
      const nm = document.createElement("div");
      nm.textContent = speakerName;
      nm.style.cssText = `font-size:15px;font-weight:700;color:${opts.bg === "light" ? "#161922" : "#ffffff"};`;
      meta.appendChild(nm);
      if (timeText) {
        const tm = document.createElement("div");
        tm.textContent = timeText;
        tm.style.cssText = `font-size:11px;color:${opts.bg === "light" ? "#6c7385" : "#8f96aa"};`;
        meta.appendChild(tm);
      }
      head.appendChild(av);
      head.appendChild(meta);
      card.appendChild(head);
    }

    // Body content + embedded widgets
    const bubble = turnEl.querySelector(".bubble");
    const content = document.createElement("div");
    content.className = "ujcap-content";
    if (bubble) {
      const clone = bubble.cloneNode(true);
      clone.querySelectorAll(".speaker, .swipe-bar, .swipe-controls, .turn-actions, script").forEach((n) => n.remove());
      // Replace or strip widget iframes based on opts.includeWidgets
      const origIframes = [...bubble.querySelectorAll("iframe.ujoo-status-widget")];
      const cloneIframes = [...clone.querySelectorAll("iframe.ujoo-status-widget")];
      cloneIframes.forEach((cif, idx) => {
        if (opts.includeWidgets === false) {
          cif.remove();
          return;
        }
        const sourceIf = origIframes[idx] || cif;
        cif.replaceWith(buildInlineWidgetNode(sourceIf, idx, opts.preserveScroll !== false));
      });
      // Inline same-origin images & strip external images that would taint canvas
      const imgs = [...clone.querySelectorAll("img")];
      for (const im of imgs) {
        const durl = await toDataUrlIfSameOrigin(im.getAttribute("src") || "");
        if (durl) im.setAttribute("src", durl);
        else im.remove();
      }
      while (clone.firstChild) content.appendChild(clone.firstChild);
    }
    card.appendChild(content);

    return { card, speakerName, width };
  }

  function measureCardHeight(card, width) {
    const holder = document.createElement("div");
    holder.style.cssText = `position:fixed;left:-99999px;top:0;width:${width}px;visibility:hidden;pointer-events:none;z-index:-1;`;
    const copy = card.cloneNode(true);
    holder.appendChild(copy);
    document.body.appendChild(holder);
    const h = Math.max(40, Math.ceil(copy.getBoundingClientRect().height));
    holder.remove();
    return h;
  }

  function sanitizeForXhtml(str) {
    return String(str || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  }

  async function renderCardToPng(card, width, height) {
    const serializer = new XMLSerializer();
    let xhtml = sanitizeForXhtml(serializer.serializeToString(card));
    // Ensure root has XHTML namespace exactly once
    if (!/xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/.test(xhtml)) {
      xhtml = xhtml.replace(/^<div\b/, '<div xmlns="http://www.w3.org/1999/xhtml"');
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}">${xhtml}</foreignObject></svg>`;
    const parsedSvg = new DOMParser().parseFromString(svg, "image/svg+xml");
    const parseErr = parsedSvg.querySelector("parsererror");
    if (parseErr) {
      throw new Error("SVG XML 파싱 오류: " + (parseErr.textContent || "").trim().slice(0, 120));
    }
    const loadImg = (src) => new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("SVG 이미지 로드 실패"));
      el.src = src;
    });

    let img;
    let revokeUrl = "";
    try {
      const dataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      try {
        img = await loadImg(dataUrl);
      } catch {
        const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        revokeUrl = URL.createObjectURL(svgBlob);
        img = await loadImg(revokeUrl);
      }
      const scale = Math.min(2, window.devicePixelRatio || 2);
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      const ctx = canvas.getContext("2d");
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      const pngDataUrl = canvas.toDataURL("image/png");
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      return { dataUrl: pngDataUrl, blob };
    } finally {
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    }
  }

  function buildStandaloneHtml(card, title) {
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title><style>body{margin:0;padding:24px;background:#0d0e13;display:flex;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif}</style></head><body>${card.outerHTML}</body></html>`;
  }

  let currentState = null;

  function ensureModal() {
    injectStyle();
    let overlay = document.getElementById("ujoo-cap-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "ujoo-cap-overlay";
    overlay.innerHTML = `<div id="ujoo-cap-modal" role="dialog" aria-label="지문 캡처">
      <div class="ujcap-head"><h3>지문 캡처</h3><button type="button" class="ujcap-close" aria-label="닫기">✕</button></div>
      <div class="ujcap-opts">
        <label><input type="checkbox" id="ujcap-header" checked> 헤더 포함</label>
        <label><input type="checkbox" id="ujcap-widgets" checked> 위젯 포함</label>
        <label>너비 <select id="ujcap-width"><option value="480">480px (모바일)</option><option value="560" selected>560px (기본)</option><option value="760">760px (넓게)</option></select></label>
        <label>배경 <select id="ujcap-bg"><option value="dark" selected>다크</option><option value="light">라이트</option><option value="transparent">투명</option></select></label>
      </div>
      <div class="ujcap-preview" id="ujcap-preview"><div class="ujcap-status">이미지 생성 중…</div></div>
      <div class="ujcap-foot">
        <button type="button" class="ujcap-btn" id="ujcap-save-html">HTML 저장</button>
        <button type="button" class="ujcap-btn" id="ujcap-copy-png">이미지 복사</button>
        <button type="button" class="ujcap-btn primary" id="ujcap-save-png">PNG 저장</button>
      </div>
    </div>`;
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay || ev.target.closest(".ujcap-close")) overlay.classList.remove("open");
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && overlay.classList.contains("open")) overlay.classList.remove("open");
    });
    overlay.querySelectorAll("#ujcap-header,#ujcap-widgets,#ujcap-width,#ujcap-bg").forEach((el) => {
      el.addEventListener("change", () => { if (currentState?.turnEl) refreshPreview(currentState.turnEl); });
    });
    document.body.appendChild(overlay);
    overlay.querySelector("#ujcap-save-png")?.addEventListener("click", async () => {
      if (!currentState?.pngBlob && !currentState?.pngDataUrl) return;
      try {
        const blob = currentState.pngBlob || await (await fetch(currentState.pngDataUrl)).blob();
        triggerDownload(blob, safeFilename(currentState.speakerName, "png"));
        showToast("PNG 이미지를 저장했어요.");
      } catch {
        showToast("PNG 저장에 실패했어요.");
      }
    });
    overlay.querySelector("#ujcap-copy-png")?.addEventListener("click", async () => {
      if (!currentState?.pngBlob && !currentState?.pngDataUrl) return;
      try {
        const blob = currentState.pngBlob || await (await fetch(currentState.pngDataUrl)).blob();
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        showToast("이미지를 클립보드에 복사했어요.");
      } catch {
        showToast("이 브라우저에서는 이미지 복사가 제한됩니다. PNG 저장을 이용해 주세요.");
      }
    });
    overlay.querySelector("#ujcap-save-html")?.addEventListener("click", () => {
      if (!currentState?.standaloneHtml) return;
      const blob = new Blob([currentState.standaloneHtml], { type: "text/html;charset=utf-8" });
      triggerDownload(blob, safeFilename(currentState.speakerName, "html"));
      showToast("HTML 파일을 저장했어요.");
    });
    return overlay;
  }

  async function refreshPreview(turnEl) {
    const preview = document.getElementById("ujcap-preview");
    const pngBtn = document.getElementById("ujcap-save-png");
    const copyBtn = document.getElementById("ujcap-copy-png");
    const htmlBtn = document.getElementById("ujcap-save-html");
    if (!preview) return;
    preview.innerHTML = `<div class="ujcap-status">캡처 이미지 생성 중…</div>`;
    if (pngBtn) pngBtn.disabled = true;
    if (copyBtn) copyBtn.disabled = true;
    if (htmlBtn) htmlBtn.disabled = true;

    const opts = {
      includeHeader: document.getElementById("ujcap-header")?.checked !== false,
      includeWidgets: document.getElementById("ujcap-widgets")?.checked !== false,
      preserveScroll: true,
      width: Number(document.getElementById("ujcap-width")?.value) || 560,
      bg: document.getElementById("ujcap-bg")?.value || "dark"
    };
    const { card, speakerName, width } = await buildCaptureCard(turnEl, opts);
    const height = measureCardHeight(card, width);
    const standaloneHtml = buildStandaloneHtml(card, speakerName);
    currentState = { turnEl, speakerName, standaloneHtml, pngDataUrl: "", pngBlob: null };
    if (htmlBtn) htmlBtn.disabled = false;

    try {
      const rendered = await renderCardToPng(card, width, height);
      currentState.pngDataUrl = rendered.dataUrl;
      currentState.pngBlob = rendered.blob;
      preview.innerHTML = "";
      const im = document.createElement("img");
      im.src = rendered.dataUrl;
      im.alt = "캡처 미리보기";
      preview.appendChild(im);
      const info = document.createElement("div");
      info.className = "ujcap-status";
      info.textContent = `${width} × ${height}px (고해상도 PNG 준비 완료)`;
      preview.appendChild(info);
      if (pngBtn) pngBtn.disabled = false;
      if (copyBtn) copyBtn.disabled = false;
    } catch (err) {
      preview.innerHTML = "";
      preview.appendChild(card);
      const info = document.createElement("div");
      info.className = "ujcap-status";
      info.textContent = `PNG 변환이 제한되어 HTML 미리보기로 표시했습니다 (${err?.message || "unknown"}). HTML 저장을 이용해 주세요.`;
      preview.appendChild(info);
    }
  }

  function openCaptureForTurn(turnEl) {
    if (!turnEl) return;
    const overlay = ensureModal();
    overlay.classList.add("open");
    refreshPreview(turnEl);
  }

  function injectCaptureButtons() {
    document.querySelectorAll(".turn-block .turn-actions").forEach((bar) => {
      if (bar.querySelector(".ujoo-capture-btn")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ujoo-capture-btn";
      btn.title = "지문 캡처 (위젯 포함)";
      btn.setAttribute("aria-label", "지문 캡처");
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="14" r="3.5"/></svg>`;
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openCaptureForTurn(btn.closest(".turn-block"));
      });
      const delBtn = bar.querySelector("[data-delete-turn]");
      if (delBtn) bar.insertBefore(btn, delBtn);
      else bar.appendChild(btn);
    });
  }

  window.__ujooCaptureTurn = (turnIdx) => {
    const el = document.querySelector(`.turn-block[data-turn-index="${turnIdx}"]`);
    if (el) openCaptureForTurn(el);
  };

  const origRenderChat = window.renderChat;
  if (typeof origRenderChat === "function" && !window.__ujooCapWrapped) {
    window.__ujooCapWrapped = true;
    window.renderChat = function () {
      const res = origRenderChat.apply(this, arguments);
      setTimeout(injectCaptureButtons, 0);
      return res;
    };
  }
  const origSwitchSwipe = window.switchSwipe;
  if (typeof origSwitchSwipe === "function" && !window.__ujooCapSwipeWrapped) {
    window.__ujooCapSwipeWrapped = true;
    window.switchSwipe = function () {
      const res = origSwitchSwipe.apply(this, arguments);
      setTimeout(injectCaptureButtons, 0);
      return res;
    };
  }
  setTimeout(injectCaptureButtons, 150);
})();
