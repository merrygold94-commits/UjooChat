/* 우주챗 - [feat:quick-commands] 명령어 퀵 버튼 (독립 모듈: index.html에서 이 script 태그만 제거하면 완전 복원) */
(function () {
  if (window.__ujooQuickCommandsLoaded) return;
  window.__ujooQuickCommandsLoaded = true;

  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function collectLoreCommands() {
    const _db = typeof db !== "undefined" ? db : window.db;
    const _selectedChar = typeof selectedChar !== "undefined" ? selectedChar : window.selectedChar;
    const chara = (_db?.characters || []).find((x) => x.id === _selectedChar);
    const linked = new Set((chara?.lorebookIds || []).map(String));
    const books = Array.isArray(_db?.lorebooks) ? _db.lorebooks : [];
    const seen = new Set();
    const out = [];
    const splitKeys = (v) => {
      if (Array.isArray(v)) return v.flatMap(splitKeys);
      if (v == null) return [];
      return String(v).split(/[,，;；\n\r]+/).map((s) => s.trim()).filter(Boolean);
    };
    for (const b of books) {
      const isGlobal = b?.global === true || String(b?.scope || "").trim().toLowerCase() === "global" || b?.scope === "전역";
      if (!isGlobal && !linked.has(String(b.id))) continue;
      const entries = Array.isArray(b.entries) && b.entries.length ? b.entries : [b];
      for (const e of entries) {
        if (e?.enabled === false) continue;
        const keys = splitKeys([e?.keys, e?.keywords, e?.key, e?.keyword, b?.keywords, b?.keys]);
        for (const k of keys) {
          if (!/^[!/]/.test(k)) continue;
          const norm = k.toLocaleLowerCase();
          if (seen.has(norm)) continue;
          seen.add(norm);
          out.push({ text: k, bookName: b.name || "", isGlobal });
        }
      }
    }
    return out;
  }

  function injectStyle() {
    if (document.getElementById("ujoo-qc-style")) return;
    const style = document.createElement("style");
    style.id = "ujoo-qc-style";
    style.textContent = `
      .ujoo-qc-btn { font-weight: 800; font-size: 14px; letter-spacing: -0.02em; }
      #ujoo-qc-overlay {
        position: fixed; inset: 0; z-index: 2147483644;
        background: rgba(0,0,0,0.58); backdrop-filter: blur(4px);
        display: none; align-items: center; justify-content: center; padding: 14px; box-sizing: border-box;
      }
      #ujoo-qc-overlay.open { display: flex; }
      #ujoo-qc-modal {
        width: 100%; max-width: 420px; max-height: 78vh;
        background: #17181d; border: 1px solid #2e313a; border-radius: 18px;
        box-shadow: 0 20px 50px rgba(0,0,0,0.68); color: #e8e9ed;
        display: flex; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      }
      .ujqc-head { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; border-bottom: 1px solid #2a2d36; background: #1c1e24; }
      .ujqc-head h3 { margin: 0; font-size: 15px; font-weight: 700; }
      .ujqc-close { border: none; background: #2a2d36; color: #d6d8e0; border-radius: 9px; width: 30px; height: 30px; font-size: 15px; cursor: pointer; }
      .ujqc-body { padding: 14px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
      .ujqc-sec-title { font-size: 12px; font-weight: 700; color: #a9b0c2; margin-bottom: 8px; }
      .ujqc-chips { display: flex; flex-wrap: wrap; gap: 7px; }
      .ujqc-chip {
        display: inline-flex; align-items: center; gap: 6px;
        background: #232632; border: 1px solid #353949; color: #eceef5;
        border-radius: 999px; padding: 7px 12px; font-size: 13px; cursor: pointer; max-width: 100%;
      }
      .ujqc-chip:hover { border-color: #9b7bf7; background: #2a2d3d; }
      .ujqc-chip-sub { font-size: 11px; color: #8f96aa; }
      .ujqc-chip-del { border: none; background: transparent; color: #8f96aa; font-size: 14px; cursor: pointer; padding: 0 2px; line-height: 1; }
      .ujqc-chip-del:hover { color: #ff8e8e; }
      .ujqc-add-row { display: flex; flex-direction: column; gap: 7px; padding-top: 8px; border-top: 1px solid #262934; }
      .ujqc-add-inputs { display: flex; gap: 6px; }
      .ujqc-add-inputs input {
        flex: 1; min-width: 0; background: #121318; border: 1px solid #353844;
        border-radius: 10px; color: #fff; font-size: 13px; padding: 8px 10px; outline: none;
      }
      .ujqc-add-inputs input:focus { border-color: #9b7bf7; }
      .ujqc-add-btn { border: none; background: #7f62e8; color: #fff; border-radius: 10px; padding: 8px 13px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
      .ujqc-empty { font-size: 12px; color: #7e8596; }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    injectStyle();
    let overlay = document.getElementById("ujoo-qc-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "ujoo-qc-overlay";
    overlay.innerHTML = `<div id="ujoo-qc-modal" role="dialog" aria-label="명령어 퀵 버튼">
      <div class="ujqc-head"><h3>명령어 퀵 버튼</h3><button type="button" class="ujqc-close" aria-label="닫기">✕</button></div>
      <div class="ujqc-body" id="ujqc-body"></div>
    </div>`;
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay || ev.target.closest(".ujqc-close")) closeModal();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && overlay.classList.contains("open")) closeModal();
    });
    document.body.appendChild(overlay);
    return overlay;
  }

  function insertCommand(rawText) {
    const input = document.getElementById("composer");
    if (!input) return;
    const text = String(rawText || "");
    const addSpace = /^[!/]/.test(text) && !/\s$/.test(text);
    const piece = text + (addSpace ? " " : "");
    const cur = input.value || "";
    const prefix = cur && !/[\s\n]$/.test(cur) ? "\n" : "";
    input.value = cur + prefix + piece;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    const end = input.value.length;
    try { input.setSelectionRange(end, end); } catch {}
    closeModal();
  }

  function renderBody() {
    const body = document.getElementById("ujqc-body");
    if (!body) return;
    const loreCmds = collectLoreCommands();

    const loreHtml = loreCmds.length
      ? loreCmds.map((c) => `<button type="button" class="ujqc-chip" data-qc-insert="${escHtml(c.text)}"><span>${escHtml(c.text)}</span><span class="ujqc-chip-sub">${escHtml(c.bookName)}${c.isGlobal ? " · 전역" : ""}</span></button>`).join("")
      : `<div class="ujqc-empty">현재 캐릭터에 활성화된 ! / 명령어 로어북이 없습니다.</div>`;

    body.innerHTML = `
      <div>
        <div class="ujqc-sec-title">로어북 명령어 (자동 감지)</div>
        <div class="ujqc-chips">${loreHtml}</div>
      </div>
    `;

    body.querySelectorAll("[data-qc-insert]").forEach((el) => {
      el.addEventListener("click", () => insertCommand(el.getAttribute("data-qc-insert")));
    });
  }

  function openModal() {
    const overlay = ensureModal();
    renderBody();
    overlay.classList.add("open");
  }
  function closeModal() {
    document.getElementById("ujoo-qc-overlay")?.classList.remove("open");
  }

  function injectButton() {
    injectStyle();
    const tools = document.querySelector(".chatdock .chat-tools-left");
    if (!tools || tools.querySelector(".ujoo-qc-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tool ujoo-qc-btn";
    btn.setAttribute("aria-label", "명령어 퀵 버튼");
    btn.title = "명령어 퀵 버튼";
    btn.textContent = "!";
    btn.addEventListener("click", openModal);
    const oocBtn = tools.querySelector(".ooc-tool");
    if (oocBtn) tools.insertBefore(btn, oocBtn);
    else tools.appendChild(btn);
  }

  window.__ujooOpenQuickCommands = openModal;

  const origRenderChat = window.renderChat;
  if (typeof origRenderChat === "function" && !window.__ujooQcWrapped) {
    window.__ujooQcWrapped = true;
    window.renderChat = function () {
      const res = origRenderChat.apply(this, arguments);
      setTimeout(injectButton, 0);
      return res;
    };
  }
  setTimeout(injectButton, 100);
})();
