/* 우주챗 - public/js/chat-scroll.js (뷰포트 높이 동기화 + 상단바/스크롤 버튼/모달 X + 채팅방 스크롤 복원·위젯 높이 캐시·＊ 버튼) */

/* --- Visual Viewport Sync --- */
(function(){
  const root=document.documentElement;
  function syncVisualViewport(){
    const vv=window.visualViewport;
    if(!vv){root.style.setProperty('--keyboard-inset','0px');return;}
    const inset=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop));
    root.style.setProperty('--keyboard-inset',inset+'px');
    root.style.setProperty('--visual-viewport-height',Math.round(vv.height)+'px');
    if(document.activeElement?.id==='composer'){
      requestAnimationFrame(()=>{
        const dock=document.querySelector('.chatdock');
        if(dock){const r=dock.getBoundingClientRect();if(r.bottom>vv.offsetTop+vv.height-6)window.scrollBy(0,r.bottom-(vv.offsetTop+vv.height)+12);}
      });
    }
  }
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize',syncVisualViewport);
    window.visualViewport.addEventListener('scroll',syncVisualViewport);
  }
  window.addEventListener('resize',syncVisualViewport);
  document.addEventListener('focusin',e=>{if(e.target?.id==='composer'){syncVisualViewport();setTimeout(syncVisualViewport,80);setTimeout(syncVisualViewport,220);}});
  document.addEventListener('focusout',e=>{if(e.target?.id==='composer')setTimeout(syncVisualViewport,120);});
  syncVisualViewport();
})();

/* --- Top Bar, Scroll Nav, Modal X, Empty Icon Cleanup --- */
/* === ui-patch.js 통합됨 === */
/* 우주챗 v82 - ui-patch.js (OOC 닫기 버튼 중복 제거, 설정 탭 1줄 강제 고정) */
(function () {


  function replaceReturnArrow() {
    const arrow = document.getElementById("chatReturnArrow");
    if (!arrow) return;
    if (!arrow.querySelector("svg")) {
      arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
    }
  }
  replaceReturnArrow();

  function syncTopBarOffset() {
    const fold = document.querySelector("body.chat-mode .chat-fold");
    const trigger = document.querySelector("body.chat-mode .chat-menu-trigger");
    if (!fold || !trigger) return;
    const inner = fold.querySelector(".chat-fold-inner");
    const h = inner ? Math.ceil(inner.scrollHeight || inner.getBoundingClientRect().height || 110) : 110;
    if (fold.classList.contains("open")) {
      fold.style.maxHeight = h + "px";
      trigger.style.top = h + "px";
    } else {
      fold.style.maxHeight = "0px";
      trigger.style.top = "0px";
    }
  }
  const origToggleChatHeader = window.toggleChatHeader;
  if (typeof origToggleChatHeader === "function") {
    window.toggleChatHeader = function () {
      const res = origToggleChatHeader.apply(this, arguments);
      syncTopBarOffset();
      requestAnimationFrame(syncTopBarOffset);
      return res;
    };
  }
  window.addEventListener("resize", syncTopBarOffset, { passive: true });

  function getScrollMetrics() {
    const msgBox = document.getElementById("messages");
    if (msgBox && msgBox.scrollHeight > msgBox.clientHeight + 4) {
      return {
        el: msgBox,
        top: msgBox.scrollTop,
        max: Math.max(0, msgBox.scrollHeight - msgBox.clientHeight)
      };
    }
    return {
      el: document.documentElement,
      top: Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0),
      max: Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    };
  }

  function isAtScrollEdge() {
    const { top, max } = getScrollMetrics();
    if (max <= 12) return true;
    return top <= 16 || max - top <= 24;
  }

  let lastScrollY = 0;
  function handleChatScroll() {
    const nav = document.getElementById("ujooScrollNav");
    if (!nav || !document.body.classList.contains("chat-mode")) return;
    const { top } = getScrollMetrics();
    const moved = Math.abs(top - lastScrollY) > 1;
    lastScrollY = top;
    if (isAtScrollEdge()) {
      nav.classList.remove("visible");
      return;
    }
    if (moved) nav.classList.add("visible");
  }

  function toggleScrollNav() {
    const nav = document.getElementById("ujooScrollNav");
    if (!nav || !document.body.classList.contains("chat-mode")) return;
    nav.classList.toggle("visible");
  }

  function ensureScrollNav() {
    if (document.getElementById("ujooScrollNav")) return;
    const wrap = document.createElement("div");
    wrap.id = "ujooScrollNav";
    wrap.innerHTML = `
      <button type="button" id="ujooScrollUpBtn" aria-label="맨 위로 가기" title="맨 위로">
        <svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>
      </button>
      <button type="button" id="ujooScrollDownBtn" aria-label="맨 아래로 가기" title="맨 아래로">
        <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
      </button>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector("#ujooScrollUpBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      window.scrollTo({ top: 0, behavior: "auto" });
      const msgBox = document.getElementById("messages");
      if (msgBox) msgBox.scrollTo({ top: 0, behavior: "auto" });
      wrap.classList.remove("visible");
    });
    wrap.querySelector("#ujooScrollDownBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!window.__ujooGenerationController) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "auto" });
      const msgBox = document.getElementById("messages");
      if (msgBox) msgBox.scrollTo({ top: msgBox.scrollHeight, behavior: "auto" });
      wrap.classList.remove("visible");
    });
  }
  ensureScrollNav();

  window.addEventListener("scroll", handleChatScroll, { passive: true });
  document.addEventListener("scroll", (e) => {
    if (e.target === document || e.target === document.documentElement || e.target?.id === "messages") handleChatScroll();
  }, true);

  document.addEventListener("click", (e) => {
    if (!document.body.classList.contains("chat-mode")) return;
    if (e.target.closest("#modalbg.show, .chatdock, #ujooScrollNav, .chat-fold, .chat-menu-trigger, button, a, input, textarea, select")) return;
    if (e.target.closest("#messages, .chat-screen")) toggleScrollNav();
  });

  function decorateChatTopBar() {
    const trigger = document.querySelector(".chat-menu-trigger");
    if (!trigger) return;
    if (trigger.querySelector(".ujoo-chat-bar-left")) {
      const c = (db.characters || []).find((x) => x.id === selectedChar);
      const nameEl = trigger.querySelector(".ujoo-chat-bar-name");
      if (nameEl && c) nameEl.textContent = c.name || "";
      syncTopBarOffset();
      return;
    }
    const c = (db.characters || []).find((x) => x.id === selectedChar);
    const left = document.createElement("div");
    left.className = "ujoo-chat-bar-left";
    left.innerHTML = `
      <button type="button" class="ujoo-chat-back-btn" aria-label="대화 목록으로">
        <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <span class="ujoo-chat-bar-name">${typeof esc === "function" ? esc(c?.name || "") : (c?.name || "")}</span>
    `;
    left.querySelector(".ujoo-chat-back-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      activeChat = null;
      if (typeof window.chatHeaderExpanded !== "undefined") window.chatHeaderExpanded = false;
      render();
    });
    trigger.insertBefore(left, trigger.firstChild);
    syncTopBarOffset();
  }

  function injectModalX() {
    const modal = document.getElementById("modal");
    if (!modal) return;
    // OOC 프리셋 등 상단에 중복된 '닫기' 버튼이 있으면 숨김
    const titleText = modal.querySelector("h2")?.textContent || "";
    if (titleText.includes("OOC")) {
      modal.querySelectorAll(".row > button.secondary").forEach((b) => {
        if (b.textContent.trim() === "닫기") b.remove();
      });
    }
    if (modal.querySelector(".ujoo-modal-x")) return;
    const xBtn = document.createElement("button");
    xBtn.type = "button";
    xBtn.className = "ujoo-modal-x";
    xBtn.setAttribute("aria-label", "닫기");
    xBtn.textContent = "✕";
    xBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof window.closeModal === "function") window.closeModal();
    });
    modal.appendChild(xBtn);
  }
  const origOpenModal = window.openModal;
  if (typeof origOpenModal === "function") {
    window.openModal = function () {
      const res = origOpenModal.apply(this, arguments);
      injectModalX();
      return res;
    };
  }

  function stripEmptyIcons() {
    document.querySelectorAll(".turn-avatar").forEach((el) => { if (!el.querySelector("img")) el.textContent = ""; });
    document.querySelectorAll(".char-art").forEach((el) => { if (!el.querySelector("img")) el.textContent = ""; });
    document.querySelectorAll(".listitem .avatar.round-avatar").forEach((el) => { if (!el.querySelector("img")) el.textContent = ""; });
    const pPrev = document.getElementById("personaImagePreview");
    if (pPrev && !pPrev.querySelector("img")) pPrev.textContent = "";
  }

  const origRender = window.render;
  if (typeof origRender === "function") {
    window.render = function () {
      const res = origRender.apply(this, arguments);
      stripEmptyIcons();
      ensureScrollNav();
      replaceReturnArrow();
      if (activeChat) decorateChatTopBar();
      return res;
    };
  }
  const origRenderChat = window.renderChat;
  if (typeof origRenderChat === "function") {
    window.renderChat = function () {
      const res = origRenderChat.apply(this, arguments);
      stripEmptyIcons();
      ensureScrollNav();
      replaceReturnArrow();
      decorateChatTopBar();
      return res;
    };
  }
  stripEmptyIcons();
  if (activeChat) decorateChatTopBar();
})();

/* --- Enter Scroll-to-Bottom, Anchor Scroll Restore, Widget Heights, * Button --- */
/* 우주챗 v86 추가 패치 - 채팅방 진입 시 맨 아래로 이동 + 재렌더 시 보던 위치 정확히 유지 + * 버튼 별 2개(**) 수정 */
(function () {
  window.__ujooWidgetHeights = window.__ujooWidgetHeights || new Map();
  let lastOpenedChatId = null;
  let enterTimers = [];
  let enterRafId = 0;
  let enterCleanup = null;
  let restoreRafId = 0;
  let restoreTimer = 0;
  let restoreObserver = null;
  let restoreCleanup = null;

  function cancelEnterScroll() {
    window.__ujooEnterScrollActive = false;
    if (enterRafId) { cancelAnimationFrame(enterRafId); enterRafId = 0; }
    for (const id of enterTimers) clearTimeout(id);
    enterTimers = [];
    if (enterCleanup) { enterCleanup(); enterCleanup = null; }
  }
  window.__ujooCancelEnterScroll = cancelEnterScroll;

  function cancelRestoreScroll() {
    if (restoreRafId) { cancelAnimationFrame(restoreRafId); restoreRafId = 0; }
    if (restoreTimer) { clearTimeout(restoreTimer); restoreTimer = 0; }
    if (restoreObserver) { restoreObserver.disconnect(); restoreObserver = null; }
    if (restoreCleanup) { restoreCleanup(); restoreCleanup = null; }
  }
  function cacheWidgetHeights(msgBox, chatId) {
    if (!msgBox || !chatId) return;
    const frames = msgBox.querySelectorAll("iframe.ujoo-status-widget");
    for (const f of frames) {
      const h = parseFloat(f.style.height) || Math.ceil(f.getBoundingClientRect().height) || 0;
      if (h <= 1) continue;
      const block = f.closest(".turn-block[data-turn-index]");
      const turnIdx = block ? block.getAttribute("data-turn-index") : "";
      const wid = f.getAttribute("data-wid") || "0";
      if (turnIdx !== "") {
        window.__ujooWidgetHeights.set(`${chatId}:${turnIdx}:${wid}`, Math.ceil(h));
      }
    }
  }

  function applyCachedWidgetHeights(msgBox, chatId) {
    if (!msgBox || !chatId || !window.__ujooWidgetHeights.size) return;
    const frames = msgBox.querySelectorAll("iframe.ujoo-status-widget");
    for (const f of frames) {
      const block = f.closest(".turn-block[data-turn-index]");
      const turnIdx = block ? block.getAttribute("data-turn-index") : "";
      const wid = f.getAttribute("data-wid") || "0";
      if (turnIdx === "") continue;
      const cached = window.__ujooWidgetHeights.get(`${chatId}:${turnIdx}:${wid}`);
      if (cached && cached > 0) {
        f.style.height = cached + "px";
      }
    }
  }

  function captureAnchor(msgBox) {
    if (!msgBox) return null;
    const boxRect = msgBox.getBoundingClientRect();
    const fallbackTop = msgBox.scrollTop;
    const blocks = msgBox.querySelectorAll(".turn-block[data-turn-index]");
    for (const el of blocks) {
      const r = el.getBoundingClientRect();
      if (r.bottom > boxRect.top + 1) {
        return {
          index: el.getAttribute("data-turn-index"),
          offset: r.top - boxRect.top,
          fallbackTop
        };
      }
    }
    return { index: null, offset: 0, fallbackTop };
  }

  function applyAnchor(msgBox, anchor) {
    if (!msgBox || !anchor) return;
    if (anchor.index !== null) {
      const el = msgBox.querySelector(`.turn-block[data-turn-index="${anchor.index}"]`);
      if (el) {
        const boxRect = msgBox.getBoundingClientRect();
        const curRelTop = el.getBoundingClientRect().top - boxRect.top;
        const target = msgBox.scrollTop + (curRelTop - anchor.offset);
        msgBox.scrollTop = Math.max(0, Math.round(target));
        return;
      }
    }
    msgBox.scrollTop = Math.max(0, Math.round(anchor.fallbackTop || 0));
  }

  function startEnterScrollToBottom(chatId) {
    cancelEnterScroll();
    cancelRestoreScroll();
    window.__ujooEnterScrollActive = true;

    const onUserInteract = (e) => {
      if (e.type === "keydown") {
        if (!["ArrowUp", "PageUp", "Home", " "].includes(e.key)) return;
      } else if (e.type === "touchstart" || e.type === "pointerdown") {
        if (!e.target || !e.target.closest("#messages")) return;
      }
      cancelEnterScroll();
    };
    window.addEventListener("touchstart", onUserInteract, { passive: true, capture: true });
    window.addEventListener("pointerdown", onUserInteract, { passive: true, capture: true });
    window.addEventListener("wheel", onUserInteract, { passive: true, capture: true });
    window.addEventListener("keydown", onUserInteract, { passive: true, capture: true });
    enterCleanup = () => {
      window.removeEventListener("touchstart", onUserInteract, true);
      window.removeEventListener("pointerdown", onUserInteract, true);
      window.removeEventListener("wheel", onUserInteract, true);
      window.removeEventListener("keydown", onUserInteract, true);
    };

    const tick = () => {
      if (!window.__ujooEnterScrollActive || activeChat !== chatId) {
        cancelEnterScroll();
        return;
      }
      const msgBox = document.getElementById("messages");
      if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;
    };

    enterRafId = requestAnimationFrame(() => {
      enterRafId = 0;
      tick();
    });
    const delays = [60, 180, 400, 700, 1000, 1400];
    delays.forEach((ms, i) => {
      const id = setTimeout(() => {
        tick();
        if (i === delays.length - 1) cancelEnterScroll();
      }, ms);
      enterTimers.push(id);
    });
  }

  const origRenderV86 = window.render;
  if (typeof origRenderV86 === "function") {
    window.render = function () {
      const curChatId = (typeof activeChat !== "undefined" && activeChat) ? activeChat : null;

      // 채팅방 밖으로 나간 경우 상태 초기화
      if (!curChatId) {
        cancelEnterScroll();
        cancelRestoreScroll();
        lastOpenedChatId = null;
        window.__ujooWidgetHeights.clear();
        return origRenderV86.apply(this, arguments);
      }

      const isNewChatEntry = lastOpenedChatId !== curChatId;

      if (isNewChatEntry) {
        cancelEnterScroll();
        cancelRestoreScroll();
        window.__ujooWidgetHeights.clear();
        lastOpenedChatId = curChatId;
        const res = origRenderV86.apply(this, arguments);
        startEnterScrollToBottom(curChatId);
        return res;
      }

      // 같은 채팅방 재렌더: 보던 위치와 위젯 높이 보존
      const isCurChatGenerating = window.__ujooGenState?.active
        ? window.__ujooGenState.chatId === curChatId
        : Boolean(window.__ujooGenerating);
      if (isCurChatGenerating) cancelEnterScroll();
      cancelRestoreScroll();

      const prevMsg = document.getElementById("messages");
      cacheWidgetHeights(prevMsg, curChatId);
      const anchor = captureAnchor(prevMsg);

      const res = origRenderV86.apply(this, arguments);

      const nextMsg = document.getElementById("messages");
      if (nextMsg && anchor && !window.__ujooEnterScrollActive) {
        applyCachedWidgetHeights(nextMsg, curChatId);
        applyAnchor(nextMsg, anchor);

        let userInteracted = false;
        let lastKnownSH = nextMsg.scrollHeight;

        const isActive = () =>
          activeChat === curChatId &&
          !window.__ujooEnterScrollActive &&
          document.getElementById("messages") === nextMsg;

        const onUserInteract = (e) => {
          if (e.type === "keydown") {
            if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) return;
          } else if (e.type === "touchstart" || e.type === "pointerdown") {
            if (!e.target || !e.target.closest("#messages")) return;
          }
          userInteracted = true;
        };

        const compensateHeightChange = (mutations) => {
          if (!isActive()) { cancelRestoreScroll(); return; }
          const curSH = nextMsg.scrollHeight;
          const deltaSH = curSH - lastKnownSH;
          if (!userInteracted) {
            if (deltaSH !== 0 || (mutations && mutations.length)) {
              applyAnchor(nextMsg, anchor);
            }
          } else if (deltaSH !== 0 && mutations && mutations.length) {
            const boxTop = nextMsg.getBoundingClientRect().top;
            let hasAbove = false;
            const seen = new Set();
            for (const m of mutations) {
              const targetEl = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
              const block = targetEl?.closest?.(".turn-block[data-turn-index]");
              if (!block || seen.has(block)) continue;
              seen.add(block);
              if (block.getBoundingClientRect().bottom <= boxTop + 2) {
                hasAbove = true;
                break;
              }
            }
            if (hasAbove) {
              nextMsg.scrollTop = Math.max(0, nextMsg.scrollTop + deltaSH);
            }
          }
          lastKnownSH = nextMsg.scrollHeight;
        };

        const onImgLoad = (e) => {
          if (!e.target || e.target.tagName !== "IMG") return;
          compensateHeightChange([{ target: e.target }]);
        };

        window.addEventListener("touchstart", onUserInteract, { passive: true, capture: true });
        window.addEventListener("pointerdown", onUserInteract, { passive: true, capture: true });
        window.addEventListener("wheel", onUserInteract, { passive: true, capture: true });
        window.addEventListener("keydown", onUserInteract, { passive: true, capture: true });
        nextMsg.addEventListener("load", onImgLoad, true);

        restoreCleanup = () => {
          window.removeEventListener("touchstart", onUserInteract, true);
          window.removeEventListener("pointerdown", onUserInteract, true);
          window.removeEventListener("wheel", onUserInteract, true);
          window.removeEventListener("keydown", onUserInteract, true);
          nextMsg.removeEventListener("load", onImgLoad, true);
        };

        if (typeof MutationObserver !== "undefined") {
          restoreObserver = new MutationObserver((mutations) => {
            compensateHeightChange(mutations);
          });
          restoreObserver.observe(nextMsg, { childList: true, subtree: true });
        }

        restoreRafId = requestAnimationFrame(() => {
          restoreRafId = 0;
          if (!isActive()) { cancelRestoreScroll(); return; }
          if (!userInteracted) {
            applyCachedWidgetHeights(nextMsg, curChatId);
            applyAnchor(nextMsg, anchor);
          }
          lastKnownSH = nextMsg.scrollHeight;
        });

        restoreTimer = setTimeout(() => {
          restoreTimer = 0;
          cancelRestoreScroll();
        }, 3500);
      }
      return res;
    };
  }
  // 2. 입력창 * 버튼이 ****(4개) 대신 **(2개)만 넣고 가운데 커서 이동하도록 가로채기
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".chatdock button");
    if (!btn) return;
    const btnLabel = btn.textContent.trim();
    if (btnLabel !== "*" && btnLabel !== "＊") return;
    const ta = document.getElementById("composer");
    if (!ta) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const selected = ta.value.slice(start, end);
    const inserted = `*${selected}*`;
    ta.value = ta.value.slice(0, start) + inserted + ta.value.slice(end);
    ta.focus();
    const cursorPos = selected ? start + inserted.length : start + 1;
    ta.setSelectionRange(cursorPos, cursorPos);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
})();
