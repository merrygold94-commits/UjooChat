/* 우주챗 v75 - chat-extra.js (방법 A: 과거 턴 리롤 기록 보존 + 확정본 고정) */
(function () {
  const style = document.createElement("style");
  style.textContent = `
    .ujoo-reroll-row {
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 8px !important;
      width: 100% !important;
      margin: 12px 0 2px !important;
      padding: 0 !important;
    }
    .ujoo-reroll-button,
    .ujoo-swipe-nav {
      box-sizing: border-box !important;
      height: 32px !important;
      min-height: 32px !important;
      border-radius: 10px !important;
      border: 1px solid #55466f !important;
      background: #292333 !important;
      font-size: 12px !important;
      font-weight: 650 !important;
      line-height: 1 !important;
    }
    .ujoo-reroll-button {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 6px !important;
      padding: 0 12px !important;
      color: #c6a8ff !important;
      margin: 0 !important;
    }
    .ujoo-swipe-nav {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 2px !important;
      padding: 0 4px !important;
      color: #dfd6f7 !important;
      font-variant-numeric: tabular-nums !important;
      margin-left: auto !important;
    }
    .ujoo-swipe-nav button {
      width: 24px !important;
      height: 24px !important;
      padding: 0 !important;
      border-radius: 7px !important;
      background: transparent !important;
      color: #c6a8ff !important;
      font-size: 15px !important;
      line-height: 1 !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .ujoo-swipe-nav button:disabled {
      opacity: 0.3 !important;
      cursor: default !important;
    }
    .ujoo-swipe-nav span {
      min-width: 30px !important;
      text-align: center !important;
      font-size: 12px !important;
      font-weight: 700 !important;
    }
  `;
  document.head.appendChild(style);

  function ensureSwipes(msg) {
    if (!msg) return;
    if (!Array.isArray(msg.swipes) || !msg.swipes.length) {
      msg.swipes = [String(msg.text || "")];
      msg.swipeIndex = 0;
    }
    if (typeof msg.swipeIndex !== "number" || msg.swipeIndex < 0 || msg.swipeIndex >= msg.swipes.length) {
      msg.swipeIndex = msg.swipes.length - 1;
    }
  }

  // 다음 메시지를 보내기 직전, 기존 AI 응답들의 현재 선택된 버전을 '확정본'으로 고정
  function commitPriorMessages(chat) {
    if (!chat?.messages) return;
    for (const m of chat.messages) {
      if (m && ["ai", "assistant"].includes(m.role) && m.committedText === undefined) {
        ensureSwipes(m);
        m.committedText = String(m.swipes[m.swipeIndex] ?? m.text ?? "");
      }
    }
  }

  function getActive() {
    const chara = (db.characters || []).find((x) => x.id === selectedChar);
    const chat = chara?.chats?.find((x) => x.id === activeChat);
    return { chara, chat };
  }

  window.switchSwipe = function (msgIndex, delta) {
    const { chat } = getActive();
    const msg = chat?.messages?.[msgIndex];
    if (!msg) return;
    ensureSwipes(msg);
    const next = msg.swipeIndex + delta;
    if (next < 0 || next >= msg.swipes.length) return;
    msg.swipeIndex = next;
    msg.text = msg.swipes[next];
    // 아직 확정되지 않은 마지막 턴이면 preview도 같이 갱신
    if (msgIndex === chat.messages.length - 1) {
      chat.preview = msg.text.slice(0, 65);
    }
    chat.updated = Date.now();
    save();
    render();
  };

  async function runAssistantStream({ chara, chat, targetMsg, promptUserText }) {
    /* [feat:chat-model-lock] use per-chat locked connection if enabled */
    let connection = typeof window.__ujooActiveConnection === "function"
      ? window.__ujooActiveConnection(chara, chat)
      : (db.connections || []).find((x) => x.id === chara.connectionId);
    if (!connection && (db.connections || []).length === 1) {
      connection = db.connections[0];
      if (chat?.connectionLocked) chat.connectionId = connection.id;
      else chara.connectionId = connection.id;
      save();
    }
    if (!connection) { toast("먼저 채팅창의 모델 연결 버튼에서 모델을 선택해 주세요."); return; }
    if (connection.provider !== "OpenRouter") { toast("현재 실제 채팅은 OpenRouter 연결만 지원해요."); return; }
    if (!connection.key) { toast("모델 연결에 API Key를 입력해 주세요."); return; }

    const controller = new AbortController();
    if (window.__ujooGenUI) {
      window.__ujooGenUI.begin({ chara, chat, msg: targetMsg, controller, phase: "sending" });
    } else {
      window.__ujooGenerating = true;
      window.__ujooGenerationController = controller;
    }
    const updateBtn = () => {
      if (window.__ujooGenUI) { window.__ujooGenUI.sync(); return; }
      const btn = document.querySelector(".chatdock .send");
      if (btn) {
        btn.textContent = window.__ujooGenerating ? "■" : "➤";
        btn.title = window.__ujooGenerating ? "생성 중단" : "전송";
        btn.classList.toggle("is-generating", !!window.__ujooGenerating);
      }
    };
    if (typeof window.__ujooCancelEnterScroll === "function") window.__ujooCancelEnterScroll();
    render();
    updateBtn();

    try {
      const prompt = window.__ujooBuildPrompt(chara, chat, promptUserText);
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: connection.id, messages: prompt.messages, parameters: prompt.parameters }),
        signal: controller.signal
      });
      if (!response.ok) {
        let err = {};
        try { err = await response.json(); } catch (_) {}
        throw new Error(err.error || `서버 요청 실패 (${response.status})`);
      }
      if (!response.body) throw new Error("스트리밍 응답을 받을 수 없어요.");
      window.__ujooGenUI?.setPhase("waiting", chat.id);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let usage = null;
      let lastSave = Date.now();
      let sawToken = false;

      let bubbleTimer = 0;
      const paintBubble = () => {
        bubbleTimer = 0;
        if (activeChat !== chat.id) return;
        const box = document.getElementById("messages");
        if (!box) return;
        const msgIdx = chat.messages.indexOf(targetMsg);
        if (msgIdx < 0) return;
        const block = box.querySelector(`.turn-block[data-turn-index="${msgIdx}"]`);
        const bubble = block?.querySelector(".bubble.ai");
        if (bubble) bubble.innerHTML = formatText(targetMsg.text || "", "ai");
        /* auto-scroll off */
      };
      const updateBubble = () => {
        if (activeChat !== chat.id || bubbleTimer) return;
        bubbleTimer = setTimeout(paintBubble, 120);
      };

      const process = (chunk) => {
        const lines = chunk.split(/\r?\n/).filter((x) => x.startsWith("data:"));
        for (const line of lines) {
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          let packet;
          try { packet = JSON.parse(data); } catch (_) { continue; }
          if (packet.error) throw new Error(packet.error.message || "OpenRouter 스트리밍 오류");
          const delta = packet.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta) {
            if (!sawToken) {
              sawToken = true;
              window.__ujooGenUI?.setPhase("streaming", chat.id);
            }
            targetMsg.text += delta;
            if (Array.isArray(targetMsg.swipes)) targetMsg.swipes[targetMsg.swipeIndex] = targetMsg.text;
            updateBubble();
          }
          if (packet.id) window.__lastGenId = packet.id;
              if (packet.usage) usage = packet.usage;
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split(/\r?\n\r?\n/);
        buffer = chunks.pop() || "";
        for (const chunk of chunks) process(chunk);
        if (Date.now() - lastSave > 15000) {
          chat.updated = Date.now();
          save();
          lastSave = Date.now();
        }
      }
      if (buffer.trim()) process(buffer);
      if (bubbleTimer) { clearTimeout(bubbleTimer); bubbleTimer = 0; }
      if (!targetMsg.text.trim()) throw new Error("모델에서 빈 답변이 돌아왔어요.");
      window.__ujooGenUI?.setPhase("saving", chat.id);
      targetMsg.streaming = false;
      if (usage) {
        if (window.__lastGenId && !targetMsg.generation_id) targetMsg.generation_id = window.__lastGenId;
        if (usage.cost != null && Number.isFinite(Number(usage.cost))) targetMsg.receiptUSD = Number(usage.cost);
        targetMsg.usage = {
          prompt_tokens: Number(usage.prompt_tokens || 0),
          completion_tokens: Number(usage.completion_tokens || 0),
          total_tokens: Number(usage.total_tokens || 0),
          cost: usage.cost != null ? Number(usage.cost) : undefined,
          cached_tokens: usage.prompt_tokens_details?.cached_tokens != null ? Number(usage.prompt_tokens_details.cached_tokens) : (usage.cached_tokens != null ? Number(usage.cached_tokens) : undefined)
        };
      }
      const finishedAt = Date.now();
      targetMsg.timestamp = finishedAt;
      chat.lastOutputAt = finishedAt;
      chat.updated = finishedAt;
      chat.preview = targetMsg.text.slice(0, 65);
      await save();
      if (typeof window.__ujooMaybeAutoSummary === "function") await window.__ujooMaybeAutoSummary(chara, chat);
    } catch (error) {
      targetMsg.streaming = false;
      if (error?.name === "AbortError") {
        if (!targetMsg.text.trim()) {
          if (Array.isArray(targetMsg.swipes) && targetMsg.swipes.length > 1) {
            targetMsg.swipes.splice(targetMsg.swipeIndex, 1);
            targetMsg.swipeIndex = Math.max(0, targetMsg.swipes.length - 1);
            targetMsg.text = targetMsg.swipes[targetMsg.swipeIndex];
          } else {
            chat.messages = chat.messages.filter((x) => x !== targetMsg);
          }
        } else {
          targetMsg.stopped = true;
        }
        chat.updated = Date.now();
        await save();
        toast("답변 생성을 중단했어요.");
      } else {
        targetMsg.error = true;
        targetMsg.text = targetMsg.text
          ? targetMsg.text + `\n\n[응답 오류: ${error?.message || "알 수 없는 오류"}]`
          : `응답 오류: ${error?.message || "알 수 없는 오류"}`;
        if (Array.isArray(targetMsg.swipes)) targetMsg.swipes[targetMsg.swipeIndex] = targetMsg.text;
        chat.updated = Date.now();
        await save();
        toast(error?.message || "AI 요청에 실패했어요.");
      }
    } finally {
      if (window.__ujooGenUI) {
        window.__ujooGenUI.end();
      } else {
        window.__ujooGenerationController = null;
        window.__ujooGenerating = false;
        updateBtn();
      }
      if (activeChat === chat.id) render();
    }
  }

  window.regenerateResponse = async function () {
    if (window.__ujooGenerating) return;
    const { chara, chat } = getActive();
    if (!chara || !chat) { toast("대화방을 찾을 수 없어요."); return; }

    const lastIdx = chat.messages.length - 1;
    const lastMsg = chat.messages[lastIdx];
    if (!lastMsg || !["ai", "assistant"].includes(lastMsg.role)) {
      toast("재생성할 AI 응답이 없습니다.");
      return;
    }
    if (lastIdx === 0) {
      toast("첫 도입부 지문은 재생성할 수 없어요.");
      return;
    }

    const prevMsg = lastIdx > 0 ? chat.messages[lastIdx - 1] : null;
    const isAfterUser = prevMsg?.role === "user";
    const promptUserText = isAfterUser
      ? String(prevMsg.text || "").trim()
      : `(이전 장면에 이어서 ${chara.name || "캐릭터"}의 다음 반응과 대사만 자연스럽게 이어서 서술해 주세요.)`;

    ensureSwipes(lastMsg);
    lastMsg.swipes.push("");
    lastMsg.swipeIndex = lastMsg.swipes.length - 1;
    lastMsg.text = "";
    lastMsg.error = false;
    lastMsg.streaming = true;
    await save();

    await runAssistantStream({ chara, chat, targetMsg: lastMsg, promptUserText });
  };

  window.continueGeneration = async function () {
    if (window.__ujooGenerating) return;
    const { chara, chat } = getActive();
    if (!chara || !chat) { toast("대화방을 찾을 수 없어요."); return; }

    // 이어서 진행하기 전에 기존 답변들을 확정본으로 고정
    commitPriorMessages(chat);

    const assistant = {
      role: "ai",
      text: "",
      swipes: [""],
      swipeIndex: 0,
      timestamp: Date.now(),
      streaming: true
    };
    chat.messages.push(assistant);
    await save();

    await runAssistantStream({
      chara,
      chat,
      targetMsg: assistant,
      promptUserText: `(이전 장면에 이어서 ${chara.name || "캐릭터"}의 다음 반응과 대사만 자연스럽게 이어서 서술해 주세요.)`
    });
  };

  const origSendMessage = window.sendMessage;
  window.sendMessage = async function () {
    if (window.__ujooGenerating) {
      const st = window.__ujooGenState;
      toast(st && st.chatId !== activeChat ? "다른 대화방에서 응답을 생성 중이에요." : "이미 응답을 생성 중이에요.");
      return;
    }
    const { chat } = getActive();
    const input = document.getElementById("composer");
    const textValue = input?.value?.trim() || "";
    if (!textValue) {
      const ask = () => window.continueGeneration();
      if (typeof window.ujooConfirm === "function") {
        window.ujooConfirm("이어서 진행하시겠습니까?", ask, { title: "이어서 진행", yes: "진행" });
      } else if (confirm("이어서 진행하시겠습니까?")) {
        ask();
      }
      return;
    }
    // 새 유저 메시지를 보내기 전에 기존 답변들을 확정본으로 고정
    if (chat) {
      commitPriorMessages(chat);
      chat.lastOutputAt = Date.now();
    }
    return origSendMessage.apply(this, arguments);
  };

  const origRenderChat = window.renderChat;
  window.renderChat = function (m) {
    const res = origRenderChat.apply(this, arguments);
    const { chat } = getActive();
    if (!m || !chat?.messages?.length) return res;

    const lastIndex = chat.messages.length - 1;

    // 모든 AI 메시지에 리롤 기록이 2개 이상이면 < 1/N > 유지 (과거 턴 구경용)
    chat.messages.forEach((msg, idx) => {
      if (!msg || !["ai", "assistant"].includes(msg.role) || (msg.streaming && window.__ujooGenerating)) return;
      if (idx === 0) {
        const b0 = m.querySelector(`.turn-block[data-turn-index="0"]`);
        b0?.querySelector(".ujoo-reroll-row")?.remove();
        return;
      }
      ensureSwipes(msg);
      const block = m.querySelector(`.turn-block[data-turn-index="${idx}"]`);
      const bubble = block?.querySelector(".bubble.ai");
      if (!block || !bubble) return;

      let row = block.querySelector(".ujoo-reroll-row");
      if (!row && msg.swipes.length > 1) {
        row = document.createElement("div");
        row.className = "ujoo-reroll-row";
        bubble.insertAdjacentElement("afterend", row);
      }
      if (row && idx === lastIndex && !row.querySelector(".ujoo-reroll-button")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ujoo-reroll-button";
      btn.setAttribute("onclick", "regenerateResponse()");
      btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></svg>응답 재생성';
      row.prepend(btn);
    }
    if (row && !row.querySelector(".ujoo-swipe-nav") && msg.swipes.length > 1) {
        const nav = document.createElement("div");
        nav.className = "ujoo-swipe-nav";
        nav.innerHTML = `
          <button type="button" ${msg.swipeIndex <= 0 ? "disabled" : ""} onclick="switchSwipe(${idx}, -1)" aria-label="이전 응답">‹</button>
          <span>${msg.swipeIndex + 1}/${msg.swipes.length}</span>
          <button type="button" ${msg.swipeIndex >= msg.swipes.length - 1 ? "disabled" : ""} onclick="switchSwipe(${idx}, 1)" aria-label="다음 응답">›</button>
        `;
        row.appendChild(nav);
      }
    });

    return res;
  };
  const prevRenderSync = window.renderChat;
  window.renderChat = function (m) {
    const res = prevRenderSync.apply(this, arguments);
    if (window.__ujooGenUI) window.__ujooGenUI.sync(m);
    return res;
  };
})();



/* 우주챗 v93 추가 패치 - 리롤 지문 선택 삭제 + 커스텀 UI 2차 확인 모달 (브라우저 confirm 제거) */
(function () {
  function getActiveChat() {
    const chara = (db.characters || []).find((x) => x.id === selectedChar);
    const chat = chara?.chats?.find((x) => x.id === activeChat);
    return { chara, chat };
  }

  function deleteAllInTurn(msgIndex) {
    const { chat } = getActiveChat();
    if (!chat?.messages || !chat.messages[msgIndex]) return;
    chat.messages.splice(msgIndex, 1);
    const last = chat.messages[chat.messages.length - 1];
    chat.preview = last ? String(last.text || "").slice(0, 65) : "";
    chat.updated = Date.now();
    if (typeof closeModal === "function") closeModal();
    if (typeof save === "function") save();
    if (typeof render === "function") render();
    if (typeof toast === "function") toast("현재 턴의 메시지를 모두 삭제했어요.");
  }

  function deleteCurrentSwipeOnly(msgIndex) {
    const { chat } = getActiveChat();
    const msg = chat?.messages?.[msgIndex];
    if (!msg) return;
    if (!Array.isArray(msg.swipes) || msg.swipes.length <= 1) {
      deleteAllInTurn(msgIndex);
      return;
    }
    const delIdx = typeof msg.swipeIndex === "number" ? msg.swipeIndex : msg.swipes.length - 1;
    const deletedText = msg.swipes[delIdx];
    msg.swipes.splice(delIdx, 1);
    msg.swipeIndex = Math.min(delIdx, msg.swipes.length - 1);
    msg.text = msg.swipes[msg.swipeIndex];
    if (msg.committedText === deletedText) {
      msg.committedText = msg.text;
    }
    if (msgIndex === chat.messages.length - 1) {
      chat.preview = String(msg.text || "").slice(0, 65);
    }
    chat.updated = Date.now();
    if (typeof closeModal === "function") closeModal();
    if (typeof save === "function") save();
    if (typeof render === "function") render();
    if (typeof toast === "function") toast(`선택한 지문만 삭제했어요. (${msg.swipeIndex + 1}/${msg.swipes.length})`);
  }

  function openConfirmAllDeleteModal(msgIndex) {
    const { chat } = getActiveChat();
    const msg = chat?.messages?.[msgIndex];
    const total = Array.isArray(msg?.swipes) ? msg.swipes.length : 1;
    if (typeof openModal === "function") {
      openModal(`
        <h2>전체 삭제 확인</h2>
        <p class="muted" style="margin: 8px 0 18px; line-height: 1.55;">
          정말로 현재 턴의 모든 메시지(<b>${total}개</b>)를 삭제할까요?<br>
          삭제한 기록은 되돌릴 수 없어요.
        </p>
        <div style="display:flex;gap:8px;">
          <button type="button" class="secondary" style="flex:1;min-height:42px;" onclick="window.__ujooOpenDelChoice(${msgIndex})">취소</button>
          <button type="button" class="primary" style="flex:1;min-height:42px;background:#7a2e42;border-color:#9e3d56;color:#ffffff;" onclick="window.__ujooDelTurnAll(${msgIndex})">모두 삭제</button>
        </div>
      `);
    }
  }

  function openDeleteChoiceModal(msgIndex) {
    const { chat } = getActiveChat();
    const msg = chat?.messages?.[msgIndex];
    if (!msg) return;
    const cur = (typeof msg.swipeIndex === "number" ? msg.swipeIndex : 0) + 1;
    const total = msg.swipes.length;
    if (typeof openModal === "function") {
      openModal(`
        <h2>메시지 삭제</h2>
        <p class="muted" style="margin: 6px 0 16px;">이 턴에 리롤 지문이 <b>${total}개</b> 있어요. 현재 보고 있는 지문은 <b>${cur}/${total}</b>입니다.</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="secondary" style="width:100%;min-height:42px;" onclick="window.__ujooDelSwipeOnly(${msgIndex})">이 메시지 삭제 (${cur}/${total}만 삭제)</button>
          <button type="button" class="primary" style="width:100%;min-height:42px;background:#7a2e42;border-color:#9e3d56;color:#ffffff;" onclick="window.__ujooConfirmDelAll(${msgIndex})">현재 턴의 메시지 모두 삭제</button>
          <button type="button" class="secondary" style="width:100%;min-height:40px;" onclick="closeModal()">취소</button>
        </div>
      `);
    }
  }

  window.__ujooDelSwipeOnly = deleteCurrentSwipeOnly;
  window.__ujooDelTurnAll = deleteAllInTurn;
  window.__ujooConfirmDelAll = openConfirmAllDeleteModal;
  window.__ujooOpenDelChoice = openDeleteChoiceModal;

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || !document.body.classList.contains("chat-mode")) return;
    if (btn.closest("#modalbg.show")) return;

    const onclickAttr = btn.getAttribute("onclick") || "";
    const aria = (btn.getAttribute("aria-label") || btn.getAttribute("title") || "").trim();
    const isDeleteBtn =
      /deleteMessage|removeMessage|deleteTurn/i.test(onclickAttr) ||
      aria === "삭제" ||
      aria.includes("삭제");
    if (!isDeleteBtn) return;

    const block = btn.closest(".turn-block[data-turn-index]");
    if (!block) return;
    const msgIndex = Number(block.getAttribute("data-turn-index"));
    const { chat } = getActiveChat();
    const msg = chat?.messages?.[msgIndex];
    if (!msg || !Array.isArray(msg.swipes) || msg.swipes.length <= 1) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    openDeleteChoiceModal(msgIndex);
  }, true);
})();

/* 우주챗 v94 추가 패치 - 마지막 턴이 된 메시지의 committedText 확정 잠금 자동 해제 */
(function () {
  function unlockLastTurnCommitted() {
    try {
      if (!document.body.classList.contains("chat-mode") || !activeChat) return;
      const chara = (db.characters || []).find((x) => x.id === selectedChar);
      const chat = chara?.chats?.find((x) => x.id === activeChat);
      if (!chat?.messages?.length) return;
      const last = chat.messages[chat.messages.length - 1];
      if (last && ["ai", "assistant"].includes(last.role) && "committedText" in last) {
        delete last.committedText;
      }
    } catch {}
  }

  const origSaveV94 = window.save;
  if (typeof origSaveV94 === "function" && !window.__ujooSaveUnlockWrapped) {
    window.__ujooSaveUnlockWrapped = true;
    window.save = function () {
      unlockLastTurnCommitted();
      return origSaveV94.apply(this, arguments);
    };
  }
})();
