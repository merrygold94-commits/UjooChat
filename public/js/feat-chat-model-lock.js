/* 우주챗 - [feat:chat-model-lock] 대화방별 모델 고정
   독립 모듈: index.html에서 이 script 태그만 제거하면 캐릭터 단위 모델 선택으로 즉시 복원 */
(function () {
  if (window.__ujooChatModelLockLoaded) return;
  window.__ujooChatModelLockLoaded = true;

  function getDb() { return typeof db !== "undefined" ? db : window.db; }
  function getCharChat() {
    const _db = getDb();
    const sc = typeof selectedChar !== "undefined" ? selectedChar : window.selectedChar;
    const ac = typeof activeChat !== "undefined" ? activeChat : window.activeChat;
    const chara = (_db?.characters || []).find((x) => x.id === sc);
    const chat = chara?.chats?.find((x) => x.id === ac);
    return { _db, chara, chat };
  }
  function showToast(msg) { if (typeof window.toast === "function") window.toast(msg); }

  window.__ujooActiveConnection = function (chara, ch) {
    const _db = getDb();
    const conns = Array.isArray(_db?.connections) ? _db.connections : [];
    if (ch?.connectionLocked && ch?.connectionId) {
      const locked = conns.find((x) => x.id === ch.connectionId);
      if (locked) return locked;
    }
    const byChar = conns.find((x) => x.id === chara?.connectionId);
    if (byChar) return byChar;
    return conns.length === 1 ? conns[0] : null;
  };

  function injectStyle() {
    if (document.getElementById("ujoo-mlock-style")) return;
    const st = document.createElement("style");
    st.id = "ujoo-mlock-style";
    st.textContent = `
      .ujoo-mlock-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 10px; margin: 0 0 6px; border-bottom: 1px solid rgba(255,255,255,0.1);
        font-size: 12px; color: #d8dceb;
      }
      .ujoo-mlock-bar label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-weight: 600; }
      .ujoo-mlock-bar input { accent-color: #9b7bf7; width: 15px; height: 15px; cursor: pointer; }
      .ujoo-mlock-hint { font-size: 11px; color: #9ea5b8; }
      .tool.model-link.is-room-locked { color: #b79eff !important; position: relative; }
      .tool.model-link.is-room-locked::after {
        content: ""; position: absolute; right: 4px; top: 4px; width: 6px; height: 6px;
        border-radius: 50%; background: #9b7bf7; box-shadow: 0 0 6px rgba(155,123,247,0.8);
      }
    `;
    document.head.appendChild(st);
  }

  function decorateModelPop() {
    injectStyle();
    const { chara, chat } = getCharChat();
    if (!chara || !chat) return;
    const linkBtn = document.querySelector(".chatdock .tool.model-link");
    const activeConn = window.__ujooActiveConnection(chara, chat);
    if (linkBtn) {
      linkBtn.classList.toggle("is-room-locked", !!chat.connectionLocked);
      const lockSuffix = chat.connectionLocked ? " (이 방 고정)" : "";
      linkBtn.title = (activeConn?.name || "모델 연결") + lockSuffix;
    }
    const pop = document.getElementById("modelpop");
    if (!pop) return;
    if (pop.querySelector(".ujoo-mlock-bar")) return;
    const bar = document.createElement("div");
    bar.className = "ujoo-mlock-bar";
    // Default checked: picking a model in a chat room applies to THAT room only!
    const roomOnlyDefault = chat.connectionLocked !== false;
    bar.innerHTML = `
      <label><input type="checkbox" id="ujooModelLockToggle" ${roomOnlyDefault ? "checked" : ""}> 이 방만 적용 (방별 고정)</label>
      <span class="ujoo-mlock-hint">${chat.connectionLocked ? "이 방 고정됨" : (roomOnlyDefault ? "선택 시 고정" : "캐릭터 공통")}</span>
    `;
    bar.addEventListener("click", (ev) => ev.stopPropagation());
    bar.querySelector("#ujooModelLockToggle")?.addEventListener("change", (ev) => {
      const checked = !!ev.target.checked;
      const hint = bar.querySelector(".ujoo-mlock-hint");
      if (checked) {
        chat.connectionLocked = true;
        chat.connectionId = activeConn?.id || chara.connectionId || "";
        if (hint) hint.textContent = "이 방 고정됨";
        showToast("이제 이 대화방의 모델만 따로 저장됩니다.");
      } else {
        chat.connectionLocked = false;
        delete chat.connectionId;
        if (hint) hint.textContent = "캐릭터 공통";
        showToast("캐릭터 공통 모델을 따릅니다.");
      }
      if (typeof window.save === "function") window.save();
      if (typeof window.render === "function") window.render();
    });
    pop.insertBefore(bar, pop.firstChild);
  }

  const origChoose = window.chooseChatModel;
  window.chooseChatModel = function (id) {
    const { _db, chara, chat } = getCharChat();
    const conn = (_db?.connections || []).find((x) => x.id === id);
    const toggleEl = document.getElementById("ujooModelLockToggle");
    const applyRoomOnly = toggleEl ? !!toggleEl.checked : (chat ? chat.connectionLocked !== false : false);
    if (chat && chara && conn && applyRoomOnly) {
      chat.connectionLocked = true;
      chat.connectionId = id;
      if (typeof window.save === "function") window.save();
      if (typeof window.render === "function") window.render();
      showToast("이 방 모델 고정: " + (conn.name || conn.model || "연결"));
      return;
    }
    if (chat) {
      chat.connectionLocked = false;
      delete chat.connectionId;
    }
    if (typeof origChoose === "function") return origChoose.apply(this, arguments);
  };

  const origRenderChat = window.renderChat;
  if (typeof origRenderChat === "function" && !window.__ujooMlockWrapped) {
    window.__ujooMlockWrapped = true;
    window.renderChat = function () {
      const res = origRenderChat.apply(this, arguments);
      setTimeout(decorateModelPop, 0);
      return res;
    };
  }
  const origTogglePop = window.toggleModelPop;
  if (typeof origTogglePop === "function" && !window.__ujooMlockPopWrapped) {
    window.__ujooMlockPopWrapped = true;
    window.toggleModelPop = function () {
      const res = origTogglePop.apply(this, arguments);
      setTimeout(decorateModelPop, 0);
      return res;
    };
  }
  setTimeout(decorateModelPop, 120);
})();
