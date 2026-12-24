/* 우주챗 - regex-engine.js (지문 자동 *...* 포맷터 + 범용 display 정규식/위젯 iframe 엔진) */
/* 우주챗 v90 추가 패치 - 고정 색상 없이 따옴표 바깥 문장에 *...*만 씌워 원래 formatText 색상 설정 그대로 적용 */
(function () {
  const origFormatText = window.formatText;
  if (typeof origFormatText === "function" && !window.__ujooFormatWrappedV90) {
    window.__ujooFormatWrappedV90 = true;
    window.formatText = function (rawText) {
      let text = String(rawText ?? "");
      // 이미 *...*로 지문이 나뉘어 있거나 HTML 태그가 있으면 원래 방식 그대로 사용
      if (/\*[^*\n]+\*/.test(text) || /<[a-zA-Z]/.test(text)) {
        return origFormatText.apply(this, arguments);
      }
      // 각 줄에서 큰따옴표("...", “...”) 바깥의 지문 문장에만 *...*를 씌워서 원래 formatText로 넘김
      text = text.split("\n").map((line) => {
        if (!line.trim()) return line;
        return line.split(/("[^"]*"|“[^”]*”)/g).map((part, idx) => {
          // 홀수 인덱스는 따옴표 대사 -> 그대로 유지
          if (idx % 2 === 1) return part;
          const m = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
          if (!m || !m[2]) return part;
          return `${m[1]}*${m[2]}*${m[3]}`;
        }).join("");
      }).join("\n");
      return origFormatText.call(this, text);
    };
  }
})();

/* 우주챗 v98 추가 패치 - 순수 범용 display 정규식 엔진 (특정 위젯 강제 스타일/zoom 없음) */
(function () {
  function getRegexRules(role) {
    const all = Array.isArray(db?.regex) ? db.regex : [];
    const chara = (db?.characters || []).find((x) => x.id === selectedChar);
    const linked = new Set((chara?.regexIds || []).map(String));
    const targetKey = role === "user" ? "user" : "ai";

    return all.filter((r) => {
      if (!r || r.enabled === false) return false;
      if (r.pipeline && r.pipeline !== "display") return false;
      if (!r.pattern) return false;
      const rawScope = String(r.scope || "global").trim().toLowerCase();
      const scope = rawScope === "캐릭터" ? "character" : rawScope === "전역" ? "global" : rawScope === "채팅" ? "chat" : rawScope;
      if (scope === "character" && !linked.has(String(r.id))) return false;
      const targets = Array.isArray(r.targets) ? r.targets.map((t) => String(t).trim().toLowerCase()) : ["ai"];
      if (targets.length > 0 && !targets.includes(targetKey) && !targets.includes("display")) return false;
      return true;
    });
  }

  function stripCodeFence(str) {
    return String(str || "").trim().replace(/^```(?:html)?\s*/i, "").replace(/\s*```$/, "");
  }

  function escapeAttr(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function injectResizeObserver(html) {
    const script = `<script>(function(){
      var root = document.body;
      function send(byClick){
        var h = Math.ceil(root.getBoundingClientRect().height);
        window.parent.postMessage({ type: 'ujoo-widget-height', h: h, byClick: !!byClick }, '*');
      }
      var scrollTimer = 0;
      function sendScroll(){
        var all = document.querySelectorAll('*');
        var list = [];
        for (var i = 0; i < all.length; i++) {
          var el = all[i];
          if (el.scrollTop > 0 || el.scrollLeft > 0) {
            list.push({ i: i, top: Math.round(el.scrollTop), left: Math.round(el.scrollLeft), h: Math.round(el.clientHeight), w: Math.round(el.clientWidth) });
          }
        }
        window.parent.postMessage({ type: 'ujoo-widget-scroll', scrolls: list }, '*');
      }
      document.addEventListener('scroll', function(){
        if (scrollTimer) return;
        scrollTimer = setTimeout(function(){ scrollTimer = 0; sendScroll(); }, 60);
      }, true);
      window.addEventListener('load', function(){ send(false); sendScroll(); setTimeout(function(){ send(false); }, 50); });
      document.addEventListener('toggle', function(){ send(true); setTimeout(function(){ send(true); }, 0); }, true);
      if (window.ResizeObserver) new ResizeObserver(function(){ send(false); }).observe(root);
    })();<\/script>`;
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, script + "</body>") : html + script;
  }

  function wrapHtmlFragment(htmlContent) {
    const trimmed = String(htmlContent || "").trim();
    if (/<!DOCTYPE\s+html|<html[\s>]/i.test(trimmed)) return trimmed;
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif;overflow-x:hidden}</style></head><body>${trimmed}</body></html>`;
  }

  function makeWidgetIframe(htmlContent, wid, strictSandbox = false) {
    const safeSrcdoc = injectResizeObserver(wrapHtmlFragment(htmlContent))
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;");
    const sandboxAttr = strictSandbox ? "allow-scripts" : "allow-scripts allow-same-origin";
    return `<iframe class="ujoo-status-widget" data-wid="${wid}" sandbox="${sandboxAttr}" style="width:100%;height:0;border:none;background:transparent;display:block;overflow:hidden;" srcdoc="${safeSrcdoc}"></iframe>`;
  }

  if (!window.__ujooWidgetResizeBoundV98) {
    window.__ujooWidgetResizeBoundV98 = true;
    window.__ujooWidgetScrollMap = window.__ujooWidgetScrollMap || new WeakMap();
    window.addEventListener("message", (e) => {
      if (e.data && e.data.type === "ujoo-widget-scroll" && Array.isArray(e.data.scrolls)) {
        const frames = document.querySelectorAll("iframe.ujoo-status-widget");
        for (const f of frames) {
          if (f.contentWindow !== e.source) continue;
          window.__ujooWidgetScrollMap.set(f, e.data.scrolls);
          break;
        }
        return;
      }
      if (!e.data || e.data.type !== "ujoo-widget-height") return;
      const frames = document.querySelectorAll("iframe.ujoo-status-widget");
      for (const f of frames) {
        if (f.contentWindow !== e.source) continue;
        const prevH = parseFloat(f.style.height) || 0;
        const nextH = Math.max(1, Math.ceil(Number(e.data.h) || 0));
        const msgBox = document.getElementById("messages");
        const isAboveViewport = !!(
          msgBox &&
          msgBox.contains(f) &&
          !window.__ujooEnterScrollActive &&
          f.getBoundingClientRect().bottom <= msgBox.getBoundingClientRect().top + 2
        );
        const block = f.closest(".turn-block[data-turn-index]");
        const turnIdx = block ? block.getAttribute("data-turn-index") : "";
        const wid = f.getAttribute("data-wid") || "0";
        if (activeChat && turnIdx !== "" && window.__ujooWidgetHeights) {
          window.__ujooWidgetHeights.set(`${activeChat}:${turnIdx}:${wid}`, nextH);
        }
        if (nextH !== prevH) {
          f.style.height = nextH + "px";
          if (isAboveViewport) {
            msgBox.scrollTop = Math.max(0, msgBox.scrollTop + (nextH - prevH));
          }
        }
        if (e.data.byClick) {
          setTimeout(() => { const rect = f.getBoundingClientRect();
            const dock = document.querySelector(".chatdock");
            const dockTop = dock ? dock.getBoundingClientRect().top : window.innerHeight;
            const overflow = rect.bottom - (dockTop - 20);
            if (overflow > 0) {
              if (msgBox && msgBox.scrollHeight > msgBox.clientHeight + 4) msgBox.scrollTop += overflow; else window.scrollBy({ top: overflow, behavior: "auto" });
            }
          }, 0);
        }
        break;
      }
    });
  }

  function extractInlineHtmlCodeBlocks(text, widgets, role) {
    if (role === "user") return text;
    const fenceRe = /```(html|htm)?[ \t]*\r?\n([\s\S]*?)```/gi;
    return String(text ?? "").replace(fenceRe, (full, lang, body) => {
      const code = String(body || "").trim();
      if (!code) return full;
      const isHtmlLang = Boolean(lang);
      const looksLikeHtml =
        /<!DOCTYPE\s+html|<html[\s>]/i.test(code) ||
        (/<(?:div|section|article|main|header|table|style|svg)\b[^>]*>/i.test(code) && /<\/(?:div|section|article|main|header|table|style|svg)>/i.test(code));
      if (!isHtmlLang && !looksLikeHtml) return full;
      const wid = widgets.length;
      const token = `__UJOO_WIDGET_${wid}__`;
      // Strict sandbox (no allow-same-origin) for AI-generated fenced HTML blocks
      widgets.push(makeWidgetIframe(code, wid, true));
      return `\n${token}\n`;
    });
  }

  function applyDisplayRegex(text, role) {
    const rules = getRegexRules(role);
    let out = String(text ?? "");
    const widgets = [];

    for (const r of rules) {
      let flags = r.flags || "g";
      if (!flags.includes("g")) flags += "g";
      let re;
      try { re = new RegExp(r.pattern, flags); } catch { continue; }

      const rawRepl = stripCodeFence(r.replacement || "");
      const isFullHtml = /<!DOCTYPE\s+html|<html[\s>]|<script[\s>]/i.test(rawRepl);

      out = out.replace(re, (...args) => {
        const groups = args.slice(1, -2);
        const replaced = rawRepl.replace(/\$(\d+)/g, (_, n) => {
          const val = groups[Number(n) - 1] ?? "";
          return isFullHtml ? escapeAttr(val) : val;
        });
        if (isFullHtml) {
          const wid = widgets.length;
          const token = `__UJOO_WIDGET_${wid}__`;
          widgets.push(makeWidgetIframe(replaced, wid, false));
          return `\n${token}\n`;
        }
        return replaced;
      });
    }

    // Also render fenced ```html ... ``` (or HTML fragments in ``` ... ```) from AI directly
    out = extractInlineHtmlCodeBlocks(out, widgets, role);
    return { text: out, widgets };
  }

  const prevFormatText = window.formatText;
  if (typeof prevFormatText === "function" && !window.__ujooRegexEngineV98) {
    window.__ujooRegexEngineV98 = true;
    window.formatText = function (rawText, roleArg) {
      const role = (roleArg === "user" || roleArg === "ai") ? roleArg : (this?.role || "ai");
      const { text, widgets } = applyDisplayRegex(rawText, role);
      let html = prevFormatText.call(this, text);
      if (widgets.length) {
        widgets.forEach((iframeHtml, i) => {
          html = html.replace(
            new RegExp(`(?:<em>\\s*)?\\*?__UJOO_WIDGET_${i}__\\*?(?:\\s*<\\/em>)?`, "g"),
            iframeHtml
          );
        });
      }
      return html;
    };
  }
})();
