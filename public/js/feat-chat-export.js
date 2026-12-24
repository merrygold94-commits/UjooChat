/* 우주챗 - [feat:chat-export] 대화 내보내기 (TXT / Markdown / HTML 위젯 포함)
   독립 모듈: index.html에서 이 script 태그만 제거하면 완전 복원 */
(function () {
  if (window.__ujooChatExportLoaded) return;
  window.__ujooChatExportLoaded = true;

  function getDb() { return typeof db !== "undefined" ? db : window.db; }
  function getChar(charId) {
    const _db = getDb();
    const cid = charId || (typeof selectedChar !== "undefined" ? selectedChar : window.selectedChar);
    return (_db?.characters || []).find((x) => x.id === cid) || null;
  }
  function getChat(chara, chatId) {
    const id = chatId || (typeof activeChat !== "undefined" ? activeChat : window.activeChat);
    return chara?.chats?.find((x) => x.id === id) || null;
  }
  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function showToast(msg) { if (typeof window.toast === "function") window.toast(msg); }

  function formatTime(ts) {
    if (!ts) return "";
    const d = new Date(Number(ts) || ts);
    if (Number.isNaN(d.getTime())) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function safeFilename(name, ext) {
    const clean = String(name || "ujoo-chat").replace(/[\\/:*?"<>|!@#$%^&+=`~,\s]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 50) || "ujoo-chat";
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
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

  function stripCodeBlocks(text) {
    return String(text || "").replace(/```(?:html|htm)?[ \t]*\r?\n[\s\S]*?```/gi, "[HTML 위젯 생략]").trim();
  }

  function getActivePersonaName(chara, ch) {
    try {
      const p = window.__ujooActivePersonaV52?.(chara, ch);
      if (p?.name) return p.name;
    } catch {}
    return "나";
  }

  function renderHtmlMessage(rawText, includeWidgets) {
    const text = String(rawText || "");
    const fenceRe = /```(html|htm)?[ \t]*\r?\n([\s\S]*?)```/gi;
    const widgets = [];
    const replaced = text.replace(fenceRe, (full, lang, body) => {
      const code = String(body || "").trim();
      const looksHtml = Boolean(lang) || /<!DOCTYPE\s+html|<html[\s>]|<(?:div|section|article|table|svg)\b[^>]*>/i.test(code);
      if (!looksHtml) return full;
      if (!includeWidgets) return "[HTML 위젯 생략]";
      const idx = widgets.length;
      const doc = new DOMParser().parseFromString(code, "text/html");
      doc.querySelectorAll("script, iframe, object, embed").forEach((n) => n.remove());
      const styles = [...doc.querySelectorAll("style")].map((s) => s.outerHTML).join("\n");
      const inner = doc.body ? doc.body.innerHTML : code;
      widgets.push(`<div class="ex-widget">${styles}${inner}</div>`);
      return `__UJOO_EX_WIDGET_${idx}__`;
    });
    let html = escHtml(replaced)
      .replace(/\*\*(.*?)\*\*/gs, "<b>$1</b>")
      .replace(/\*(.*?)\*/gs, "<em>$1</em>")
      .replace(/("[^"]*"|“[^”]*”)/g, '<span class="q">$1</span>')
      .replace(/\n/g, "<br>");
    widgets.forEach((w, i) => {
      html = html.replace(`__UJOO_EX_WIDGET_${i}__`, w);
    });
    return html;
  }

  function buildExportContent(chara, ch, opts) {
    const userName = getActivePersonaName(chara, ch);
    const charName = chara?.name || "캐릭터";
    const title = ch?.title || "대화";
    const msgs = Array.isArray(ch?.messages) ? ch.messages : [];
    const includeMeta = opts.includeMeta !== false;
    const includeWidgets = opts.includeWidgets !== false;

    if (opts.format === "txt") {
      const lines = [];
      lines.push(`[${charName}] ${title}`);
      if (includeMeta) lines.push(`내보낸 날짜: ${formatTime(Date.now())} · 총 ${msgs.length}턴`);
      lines.push("=".repeat(32), "");
      msgs.forEach((m, i) => {
        const who = m.role === "user" ? userName : charName;
        const ts = includeMeta ? [(`T${i + 1}`), formatTime(m.timestamp || m.ts)].filter(Boolean).join(" · ") : "";
        lines.push(ts ? `■ ${who} (${ts})` : `■ ${who}`);
        const body = includeWidgets ? String(m.text || "") : stripCodeBlocks(m.text || "");
        lines.push(body.trim(), "");
      });
      return { content: lines.join("\n"), ext: "txt", mime: "text/plain;charset=utf-8" };
    }

    if (opts.format === "md") {
      const lines = [];
      lines.push(`# ${title}`);
      lines.push(`> 캐릭터: **${charName}** · 페르소나: **${userName}** · 총 ${msgs.length}턴`);
      if (includeMeta) lines.push(`> 내보낸 날짜: ${formatTime(Date.now())}`);
      lines.push("", "---", "");
      msgs.forEach((m, i) => {
        const who = m.role === "user" ? userName : charName;
        const ts = includeMeta ? ` \`T${i + 1}${formatTime(m.timestamp || m.ts) ? " · " + formatTime(m.timestamp || m.ts) : ""}\`` : "";
        lines.push(`### ${who}${ts}`, "");
        const body = includeWidgets ? String(m.text || "") : stripCodeBlocks(m.text || "");
        lines.push(body.trim(), "", "---", "");
      });
      return { content: lines.join("\n"), ext: "md", mime: "text/markdown;charset=utf-8" };
    }

    // Standalone HTML export (dark/light selectable)
    const isLight = opts.theme === "light";
    const cards = msgs.map((m, i) => {
      const isUser = m.role === "user";
      const who = isUser ? userName : charName;
      const ts = includeMeta ? [(`T${i + 1}`), formatTime(m.timestamp || m.ts)].filter(Boolean).join(" · ") : "";
      const bodyHtml = renderHtmlMessage(m.text || "", includeWidgets);
      return `<article class="msg ${isUser ? "user" : "ai"}">
        <header><strong>${escHtml(who)}</strong>${ts ? `<time>${escHtml(ts)}</time>` : ""}</header>
        <div class="body">${bodyHtml}</div>
      </article>`;
    }).join("\n");

    const htmlDoc = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(charName)} - ${escHtml(title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:28px 16px 60px;background:${isLight ? "#f4f5f8" : "#111218"};color:${isLight ? "#1d2028" : "#e6e7ef"};font-family:-apple-system,BlinkMacSystemFont,'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;line-height:1.85}
  .wrap{max-width:760px;margin:0 auto}
  .top{padding-bottom:18px;margin-bottom:24px;border-bottom:1px solid ${isLight ? "#d8dde8" : "#2b2e3b"}}
  .top h1{margin:0 0 6px;font-size:22px}
  .top p{margin:0;font-size:13px;color:${isLight ? "#5e6578" : "#9aa0b4"}}
  .msg{margin-bottom:20px;padding:18px 20px;border-radius:16px;background:${isLight ? "#ffffff" : "#181a22"};border:1px solid ${isLight ? "#e1e5ee" : "#292c39"}}
  .msg.user{background:${isLight ? "#eef1ff" : "#1d1b2b"};border-color:${isLight ? "#cfd6f4" : "#3a3358"}}
  .msg header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;font-size:14px}
  .msg header time{font-size:11px;color:${isLight ? "#6e7688" : "#8d94a8"}}
  .body{font-size:15px;word-break:break-word}
  .body em{color:${isLight ? "#4a5468" : "#a8aec0"};font-style:normal}
  .body .q{color:${isLight ? "#11131a" : "#ffffff"}}
  .ex-widget{margin:12px 0;color:#111}
</style></head><body><div class="wrap">
  <div class="top"><h1>${escHtml(title)}</h1><p>${escHtml(charName)} · ${escHtml(userName)} · 총 ${msgs.length}턴${includeMeta ? ` · ${escHtml(formatTime(Date.now()))}` : ""}</p></div>
  ${cards}
</div></body></html>`;
    return { content: htmlDoc, ext: "html", mime: "text/html;charset=utf-8" };
  }

  function injectStyle() {
    if (document.getElementById("ujoo-exp-style")) return;
    const st = document.createElement("style");
    st.id = "ujoo-exp-style";
    st.textContent = `
      .ujoo-exp-fold-btn {
        border: 1px solid #3c3752; background: #252236; color: #e9e4f8;
        border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600;
        cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 5px;
      }
      .ujoo-exp-fold-btn:hover { border-color: #9b7bf7; background: #2d2944; }
      #ujoo-exp-overlay {
        position: fixed; inset: 0; z-index: 2147483645;
        background: rgba(0,0,0,0.62); backdrop-filter: blur(4px);
        display: none; align-items: center; justify-content: center; padding: 14px; box-sizing: border-box;
      }
      #ujoo-exp-overlay.open { display: flex; }
      #ujoo-exp-modal {
        width: 100%; max-width: 440px; background: #17181d; border: 1px solid #2e313a;
        border-radius: 18px; box-shadow: 0 22px 54px rgba(0,0,0,0.7); color: #e8e9ed;
        overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      }
      .ujexp-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; border-bottom: 1px solid #2a2d36; background: #1c1e24; }
      .ujexp-head h3 { margin: 0; font-size: 15px; font-weight: 700; }
      .ujexp-close { border: none; background: #2a2d36; color: #d6d8e0; border-radius: 9px; width: 30px; height: 30px; font-size: 15px; cursor: pointer; }
      .ujexp-body { padding: 16px; display: flex; flex-direction: column; gap: 13px; font-size: 13px; }
      .ujexp-fmt { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
      .ujexp-fmt button {
        border: 1px solid #353949; background: #222532; color: #cfd5e6;
        border-radius: 10px; padding: 9px 6px; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .ujexp-fmt button.active { background: #7f62e8; border-color: #7f62e8; color: #fff; }
      .ujexp-opt { display: flex; align-items: center; gap: 8px; cursor: pointer; color: #d7dceb; }
      .ujexp-opt input { accent-color: #9b7bf7; width: 15px; height: 15px; }
      .ujexp-summary { padding: 10px 12px; background: #121318; border: 1px solid #282b37; border-radius: 10px; color: #a9b1c6; font-size: 12px; line-height: 1.5; }
      .ujexp-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid #2a2d36; background: #1c1e24; }
      .ujexp-btn { border: 1px solid #353949; background: #242733; color: #eceef5; border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
      .ujexp-btn.primary { background: #7f62e8; border-color: #7f62e8; color: #fff; }
    `;
    document.head.appendChild(st);
  }

  let expCtx = null;

  function ensureModal() {
    injectStyle();
    let overlay = document.getElementById("ujoo-exp-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "ujoo-exp-overlay";
    overlay.innerHTML = `<div id="ujoo-exp-modal" role="dialog" aria-label="대화 내보내기">
      <div class="ujexp-head"><h3>대화 내보내기</h3><button type="button" class="ujexp-close" aria-label="닫기">✕</button></div>
      <div class="ujexp-body">
        <div class="ujexp-fmt" id="ujexp-fmt">
          <button type="button" data-fmt="txt" class="active">TXT (.txt)</button>
          <button type="button" data-fmt="md">Markdown (.md)</button>
          <button type="button" data-fmt="html">HTML (.html)</button>
        </div>
        <label class="ujexp-opt"><input type="checkbox" id="ujexp-meta" checked> 턴 번호 · 시간 정보 포함</label>
        <label class="ujexp-opt"><input type="checkbox" id="ujexp-widgets" checked> HTML 위젯 / 코드블록 포함</label>
        <label class="ujexp-opt" id="ujexp-theme-row" style="display:none">HTML 배경:
          <select id="ujexp-theme" style="background:#121318;border:1px solid #353844;color:#fff;border-radius:7px;padding:4px 8px;font-size:12px;">
            <option value="dark" selected>다크 모드</option>
            <option value="light">라이트 모드</option>
          </select>
        </label>
        <div class="ujexp-summary" id="ujexp-summary"></div>
      </div>
      <div class="ujexp-foot">
        <button type="button" class="ujexp-btn" id="ujexp-copy">전체 복사</button>
        <button type="button" class="ujexp-btn primary" id="ujexp-download">파일 저장</button>
      </div>
    </div>`;
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay || ev.target.closest(".ujexp-close")) overlay.classList.remove("open");
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && overlay.classList.contains("open")) overlay.classList.remove("open");
    });
    overlay.querySelectorAll("#ujexp-fmt button").forEach((b) => {
      b.addEventListener("click", () => {
        overlay.querySelectorAll("#ujexp-fmt button").forEach((x) => x.classList.toggle("active", x === b));
        const fmt = b.getAttribute("data-fmt");
        const themeRow = document.getElementById("ujexp-theme-row");
        if (themeRow) themeRow.style.display = fmt === "html" ? "flex" : "none";
        refreshSummary();
      });
    });
    overlay.querySelectorAll("#ujexp-meta,#ujexp-widgets,#ujexp-theme").forEach((el) => {
      el.addEventListener("change", refreshSummary);
    });
    document.body.appendChild(overlay);
    overlay.querySelector("#ujexp-copy")?.addEventListener("click", async () => {
      if (!expCtx) return;
      const out = buildExportContent(expCtx.chara, expCtx.ch, getOpts());
      try {
        await navigator.clipboard.writeText(out.content);
        showToast("대화 내용을 클립보드에 복사했어요.");
      } catch {
        showToast("복사에 실패했어요. 파일 저장을 이용해 주세요.");
      }
    });
    overlay.querySelector("#ujexp-download")?.addEventListener("click", () => {
      if (!expCtx) return;
      const out = buildExportContent(expCtx.chara, expCtx.ch, getOpts());
      const blob = new Blob([out.content], { type: out.mime });
      triggerDownload(blob, safeFilename(`${expCtx.chara?.name || "chat"}_${expCtx.ch?.title || "log"}`, out.ext));
      showToast(`${out.ext.toUpperCase()} 파일로 내보냈어요.`);
      overlay.classList.remove("open");
    });
    return overlay;
  }

  function getOpts() {
    const activeBtn = document.querySelector("#ujexp-fmt button.active");
    return {
      format: activeBtn?.getAttribute("data-fmt") || "txt",
      includeMeta: document.getElementById("ujexp-meta")?.checked !== false,
      includeWidgets: document.getElementById("ujexp-widgets")?.checked !== false,
      theme: document.getElementById("ujexp-theme")?.value || "dark"
    };
  }

  function refreshSummary() {
    const el = document.getElementById("ujexp-summary");
    if (!el || !expCtx) return;
    const opts = getOpts();
    const out = buildExportContent(expCtx.chara, expCtx.ch, opts);
    const msgs = expCtx.ch?.messages || [];
    const fname = safeFilename(`${expCtx.chara?.name || "chat"}_${expCtx.ch?.title || "log"}`, out.ext);
    el.innerHTML = `<strong>${escHtml(expCtx.ch?.title || "대화")}</strong> · ${msgs.length}턴 · 약 ${out.content.length.toLocaleString("ko-KR")}자<br>파일명: ${escHtml(fname)}`;
  }

  function openExport(chatId) {
    const chara = getChar();
    const ch = getChat(chara, chatId);
    if (!chara || !ch) { showToast("내보낼 대화방을 찾지 못했어요."); return; }
    expCtx = { chara, ch };
    const overlay = ensureModal();
    refreshSummary();
    overlay.classList.add("open");
  }

  window.__ujooOpenChatExport = openExport;

  const origChatOptions = window.chatOptions;
  if (typeof origChatOptions === "function" && !window.__ujooExpOptWrapped) {
    window.__ujooExpOptWrapped = true;
    window.chatOptions = function (id) {
      const res = origChatOptions.apply(this, arguments);
      setTimeout(() => {
        const foot = document.querySelector("#modal .chat-options .modalfoot");
        if (!foot || foot.parentElement.querySelector(".ujoo-exp-opt-btn")) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "secondary ujoo-exp-opt-btn";
        btn.style.cssText = "width:100%;margin-top:8px;";
        btn.textContent = "대화 내보내기 (TXT / MD / HTML)";
        btn.addEventListener("click", () => {
          if (typeof window.closeModal === "function") window.closeModal();
          openExport(id);
        });
        foot.parentNode.insertBefore(btn, foot.nextSibling);
      }, 0);
      return res;
    };
  }

  /* Fold-menu export button removed: accessible via chat list ··· menu */
})();
