(function () {
  document.getElementById("ujoo-search-style")?.remove();

  const style = document.createElement("style");
  style.id = "ujoo-search-style";
  style.textContent = `
    #ujoo-search-overlay {
      position: fixed;
      inset: 0;
      z-index: 2147483645;
      background: rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(4px);
      display: none;
      align-items: flex-start;
      justify-content: center;
      padding: 64px 12px 12px;
      box-sizing: border-box;
    }
    #ujoo-search-modal {
      width: 100%;
      max-width: 440px;
      max-height: 76vh;
      background: #17181d;
      border: 1px solid #2e313a;
      border-radius: 18px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.68);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      color: #e8e9ed;
    }
    .ujs-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 14px;
      border-bottom: 1px solid #2a2d36;
      background: #1c1e24;
    }
    #ujs-input {
      flex: 1;
      min-width: 0;
      background: #121318;
      border: 1px solid #353844;
      border-radius: 10px;
      color: #fff;
      font-size: 14px;
      padding: 9px 12px;
      outline: none;
    }
    #ujs-input:focus {
      border-color: #9b7bf7;
    }
    .ujs-close {
      border: none;
      background: #2a2d36;
      color: #d6d8e0;
      border-radius: 9px;
      width: 34px;
      height: 34px;
      font-size: 16px;
      cursor: pointer;
      flex-shrink: 0;
    }
    .ujs-meta {
      padding: 8px 14px;
      font-size: 12px;
      color: #9aa0ae;
      background: #181a20;
      border-bottom: 1px solid #252830;
    }
    #ujs-results {
      flex: 1;
      overflow-y: auto;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .ujs-empty {
      text-align: center;
      color: #7f8594;
      font-size: 13px;
      padding: 28px 12px;
    }
    .ujs-item {
      background: #20232b;
      border: 1px solid #2e323d;
      border-radius: 12px;
      padding: 10px 12px;
      cursor: pointer;
      text-align: left;
      width: 100%;
      color: #e6e8ee;
      font-size: 13px;
      line-height: 1.48;
      word-break: break-word;
    }
    .ujs-item:active {
      transform: scale(0.99);
      border-color: #9b7bf7;
    }
    .ujs-role {
      font-size: 11px;
      font-weight: 700;
      color: #a98df9;
      margin-bottom: 4px;
    }
    .ujs-role.is-user {
      color: #6bc5f8;
    }
    .ujs-mark {
      color: #ffffff;
      font-weight: 800;
    }
    .ujs-jump-hit {
      background: transparent !important;
      color: inherit !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      font-weight: 800 !important;
      animation: ujsBlink 0.55s ease-in-out 5 !important;
    }
    @keyframes ujsBlink {
      0%, 100% {
        opacity: 1;
      }
      50% {
        opacity: 0.12;
      }
    }
  `;
  document.head.appendChild(style);

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlight(text, q) {
    const safe = escapeHtml(text);
    const re = new RegExp(escapeRegExp(q), "gi");
    return safe.replace(re, (m) => `<span class="ujs-mark">${m}</span>`);
  }

  function getSnippet(text, q) {
    const lower = text.toLowerCase();
    const idx = lower.indexOf(q.toLowerCase());
    if (idx === -1) return text.slice(0, 90);
    const start = Math.max(0, idx - 32);
    const end = Math.min(text.length, idx + q.length + 58);
    return (start > 0 ? "..." : "") + text.slice(start, end) + (end < text.length ? "..." : "");
  }

  function clearTempHighlights() {
    document.querySelectorAll("mark.ujs-jump-hit").forEach((m) => {
      const parent = m.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(m.textContent || ""), m);
      parent.normalize();
    });
  }

  function highlightAndScrollToKeyword(bubbleEl, q) {
    clearTempHighlights();
    const qLower = q.toLowerCase();
    const walker = document.createTreeWalker(bubbleEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.parentElement) return NodeFilter.FILTER_REJECT;
        const tag = node.parentElement.tagName;
        if (tag === "SCRIPT" || tag === "STYLE") return NodeFilter.FILTER_REJECT;
        if (node.nodeValue.toLowerCase().includes(qLower)) return NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_SKIP;
      }
    });

    const targetNode = walker.nextNode();
    if (!targetNode) {
      bubbleEl.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const txt = targetNode.nodeValue;
    const matchIdx = txt.toLowerCase().indexOf(qLower);
    const before = txt.slice(0, matchIdx);
    const matched = txt.slice(matchIdx, matchIdx + q.length);
    const after = txt.slice(matchIdx + q.length);

    const mark = document.createElement("mark");
    mark.className = "ujs-jump-hit";
    mark.textContent = matched;

    const frag = document.createDocumentFragment();
    if (before) frag.appendChild(document.createTextNode(before));
    frag.appendChild(mark);
    if (after) frag.appendChild(document.createTextNode(after));

    targetNode.parentNode.replaceChild(frag, targetNode);

    requestAnimationFrame(() => {
      mark.scrollIntoView({ behavior: "smooth", block: "start" });
      const offset = 90;
      const box = document.getElementById("messages");
      if (box && box.scrollHeight > box.clientHeight + 20) {
        setTimeout(() => {
          const mr = mark.getBoundingClientRect();
          const br = box.getBoundingClientRect();
          box.scrollTop += (mr.top - br.top) - offset;
        }, 120);
      } else {
        setTimeout(() => {
          const y = mark.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
        }, 120);
      }
    });

    setTimeout(clearTempHighlights, 3000);
  }

  function ensureModal() {
    if (document.getElementById("ujoo-search-overlay")) return;
    const overlay = document.createElement("div");
    overlay.id = "ujoo-search-overlay";
    overlay.innerHTML = `
      <div id="ujoo-search-modal">
        <div class="ujs-head">
          <input type="search" id="ujs-input" placeholder="현재 대화에서 검색..." autocomplete="off" />
          <button type="button" class="ujs-close" id="ujs-close-btn" title="닫기">✕</button>
        </div>
        <div class="ujs-meta" id="ujs-meta">검색어를 입력하세요</div>
        <div id="ujs-results"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeSearch();
    });
    overlay.querySelector("#ujs-close-btn").addEventListener("click", closeSearch);
    overlay.querySelector("#ujs-input").addEventListener("input", runSearch);
  }

  function openSearch() {
    ensureModal();
    const overlay = document.getElementById("ujoo-search-overlay");
    const input = document.getElementById("ujs-input");
    overlay.style.display = "flex";
    setTimeout(() => input.focus(), 30);
    runSearch();
  }

  function closeSearch() {
    const overlay = document.getElementById("ujoo-search-overlay");
    if (overlay) overlay.style.display = "none";
  }

  function runSearch() {
    const q = (document.getElementById("ujs-input")?.value || "").trim();
    const meta = document.getElementById("ujs-meta");
    const list = document.getElementById("ujs-results");
    if (!meta || !list) return;

    list.innerHTML = "";
    if (!q) {
      meta.textContent = "검색어를 입력하세요";
      list.innerHTML = '<div class="ujs-empty">찾고 싶은 단어나 문장을 입력해 보세요</div>';
      return;
    }

    const bubbles = Array.from(document.querySelectorAll("#messages .bubble"));
    const hits = [];
    for (const el of bubbles) {
      const txt = (el.textContent || "").trim();
      if (!txt) continue;
      if (txt.toLowerCase().includes(q.toLowerCase())) {
        hits.push({ el, txt, isUser: el.classList.contains("user") });
      }
    }

    meta.textContent = hits.length ? `검색 결과 ${hits.length}건 (누르면 해당 단어로 이동)` : "검색 결과 없음";
    if (!hits.length) {
      list.innerHTML = `<div class="ujs-empty">"${escapeHtml(q)}" 포함 메시지가 없습니다</div>`;
      return;
    }

    for (const hit of hits) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ujs-item";
      const snippet = getSnippet(hit.txt, q);
      btn.innerHTML = `
        <div class="ujs-role ${hit.isUser ? "is-user" : ""}">${hit.isUser ? "나" : "상대방"}</div>
        <div>${highlight(snippet, q)}</div>
      `;
      btn.addEventListener("click", () => {
        closeSearch();
        highlightAndScrollToKeyword(hit.el, q);
      });
      list.appendChild(btn);
    }
  }

  function injectButton() {
    if (!document.body.classList.contains("chat-mode")) return;
    if (!document.getElementById("composer")) return;
    if (document.getElementById("ujoo-search-btn")) return;

    const tools = document.querySelector(".chatdock .tools");
    if (!tools) return;

    const gearBtn = Array.from(tools.querySelectorAll("button.tool")).find((b) => {
      const oc = b.getAttribute("onclick") || "";
      return oc.includes("characterSettings") || oc.includes("openAppSettings") || (b.textContent || "").includes("⚙");
    });

    const btn = document.createElement("button");
    btn.id = "ujoo-search-btn";
    btn.type = "button";
    btn.className = "tool";
    btn.title = "메시지 검색";
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openSearch();
    });

    if (gearBtn && gearBtn.parentElement) {
      gearBtn.parentElement.insertBefore(btn, gearBtn);
    } else {
      tools.appendChild(btn);
    }
  }

  let injectRaf = 0;
  function scheduleInject() {
    if (!document.body.classList.contains("chat-mode") || document.getElementById("ujoo-search-btn")) return;
    if (injectRaf) return;
    injectRaf = requestAnimationFrame(() => {
      injectRaf = 0;
      injectButton();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const overlay = document.getElementById("ujoo-search-overlay");
      if (overlay && overlay.style.display === "flex") closeSearch();
    }
  });

  const mainEl = document.getElementById("main");
  const mo = new MutationObserver(scheduleInject);
  mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  if (mainEl) mo.observe(mainEl, { childList: true });
  injectButton();
})();
