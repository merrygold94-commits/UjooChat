/* 우주챗 v78 - summary.js (대화방별 요약 분리/상속 + 수동 요약 갱신/이어붙이기 + 이전 버전 스와이프) */
(function () {
  const DEFAULT_SUMMARY_PROMPT =
    "[작성 규칙]\n1. 이어쓰기 원칙: 입력으로 주어진 【기존 요약】은 맥락과 형식을 참고하는 용도로만 읽고 절대 다시 출력하지 말 것. 새로 진행된 【요약 대상 대화】 로그만 동일한 형식으로 작성해 출력할 것(기존 본문 뒤에 자동으로 이어 붙음).\n2. 문체 및 압축 방식:\n• 어미(~했다, ~함), 조사(은/는/이/가/을/를), 부사·형용사 등 불필요한 수식어를 최대한 생략하고 명사·핵심 서술어 조합의 초압축 구문으로 작성할 것.\n• 같은 시간대 블록 내에서는 줄바꿈이나 마침표 없이 화살표(→)와 가운뎃점(·)만으로 사건을 촘촘하게 연결하고 띄어쓰기는 제외할 것(필요한 경우에만 쓸 것).\n3. 정보 밀도 및 보존 기준 (중요):\n• 단순 이동·표정·호흡 같은 자잘한 동작 묘사는 생략하고, 서사 진행, 사건의 인과관계, 관계 변화, 약속·조건, 주요 소품만 남길 것.\n• 일반적인 대화·카톡·농담·설명은 직접 인용하지 말고 핵심 의도나 행동으로 압축할 것(예: \"차 빼주세요, 불쾌합니다\"→차량 이동 요구 및 거절).\n• 캐릭터 관계·심리를 보여주는 결정적 대사·고백·복창 대사는 원문 그대로 인용할 것.\n4. 날짜 및 시간대 표기:\n• 날짜가 바뀔 때마다 맨 위에 M/D(요일) 형식으로 한 번만 표기할 것(날짜 정보가 없으면 기존 날짜 유지).\n• 시간대는 구체적 시각 대신 [새벽], [아침], [낮], [저녁], [밤]으로만 구분할 것.\n5. 기타: 장소·복장·자세·관계 정리·약속 목록·미해결 과제 등을 별도 항목이나 헤더로 분리해 출력하지 말고, 서사 흐름상 꼭 필요한 경우에만 타임라인 본문에 자연스럽게 녹여 쓸 것.\n6. 출력 형식: #타임라인 헤더나 기존 과거 내용, 인사말, 부연 설명, 메타 코멘트 없이 새로 추가될 타임라인 조각만 출력할 것.";

  const escS = (v) => (typeof esc === "function" ? esc(String(v ?? "")) : String(v ?? ""));
  const attrS = (v) => (typeof attr === "function" ? attr(String(v ?? "")) : escS(v));
  const getChar = (id) => (db.characters || []).find((c) => c.id === id);

  const style = document.createElement("style");
  style.textContent = `
  .v65-summary-actions button {
    transition: transform 0.08s ease, background 0.15s ease, opacity 0.15s ease !important;
  }
  .v65-summary-actions button:active:not(:disabled) {
    transform: scale(0.95) !important;
    background: #493568 !important;
    border-color: #8963c5 !important;
  }
  .v65-summary-actions button:disabled {
    opacity: 0.72 !important;
    cursor: wait !important;
  }
  .v65-summary-actions button:disabled::before {
    content: "";
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 6px;
    border: 2px solid rgba(255,255,255,0.35);
    border-top-color: #ffffff;
    border-radius: 50%;
    vertical-align: -2px;
    animation: ujooSumSpin 0.7s linear infinite;
  }
  @keyframes ujooSumSpin {
    to { transform: rotate(360deg); }
  }

    #modal.v68-summary-screen .v64-summary-modes {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 8px !important;
    }
    #modal.v68-summary-screen .v64-summary-modes button {
      background: #292833 !important;
      color: #dedce8 !important;
      border: 1px solid #383744 !important;
      border-radius: 12px !important;
      min-height: 42px !important;
      padding: 0 6px !important;
      font: inherit !important;
      font-size: 14px !important;
      font-weight: 500 !important;
    }
    #modal.v68-summary-screen .v64-summary-modes button.active {
      background: #493568 !important;
      border-color: #8963c5 !important;
      color: #eadfff !important;
    }
    .v77-sum-swipe {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 30px;
      padding: 0 4px;
      border-radius: 9px;
      background: #23202e;
      border: 1px solid #443b59;
      color: #dfd6f7;
      font-size: 12px;
      font-weight: 650;
    }
    .v77-sum-swipe button {
      width: 24px;
      height: 24px;
      padding: 0;
      border-radius: 6px;
      background: transparent;
      color: #c6a8ff;
      font-size: 15px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .v77-sum-swipe button:disabled {
      opacity: 0.3;
      cursor: default;
    }
    .v77-sum-swipe span {
      min-width: 72px;
      text-align: center;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);

  // 현재 스와이프 미리보기 상태 (0 = 이전 버전, 1 = 현재 버전)
  let viewIndex = 1;
  let draftCurrent = "";
  let draftPrev = "";
  let currentModalChatId = null;

  // 캐릭터별 직전 활성 대화방 ID 기억 (분기 생성 직후 상속 소스 식별용)
  const lastSourceChatByChar = Object.create(null);

  function getActiveChatForChar(c) {
    const chats = (c && c.chats) || [];
    return (
      chats.find((x) => x && x.id === activeChat) ||
      [...chats].sort((a, b) => (Number(b?.updated) || 0) - (Number(a?.updated) || 0))[0] ||
      null
    );
  }

  function getModalChat(c) {
    const chats = (c && c.chats) || [];
    if (currentModalChatId) {
      const matched = chats.find((x) => x && x.id === currentModalChatId);
      if (matched) return matched;
    }
    return getActiveChatForChar(c);
  }

  function normalizeSharedConfig(c) {
    c.summaryConfig = c.summaryConfig || {};
    const q = c.summaryConfig;
    q.mode = ["off", "auto", "manual"].includes(q.mode) ? q.mode : "off";
    q.interval = Math.max(1, Number(q.interval) || 10);
    q.context = Math.max(1, Number(q.context) || 10);
    q.prompt = String(q.prompt ?? q.system ?? DEFAULT_SUMMARY_PROMPT);
    const supported = (db.connections || []).filter((x) => x && x.provider === "OpenRouter" && x.key && x.model);
    if (q.model && !supported.some((x) => x.id === q.model)) q.model = "";
    return q;
  }

  function writeSharedConfig(c, patch) {
    const q = normalizeSharedConfig(c);
    if (Object.prototype.hasOwnProperty.call(patch, "mode")) {
      q.mode = ["off", "auto", "manual"].includes(patch.mode) ? patch.mode : "off";
    }
    if (Object.prototype.hasOwnProperty.call(patch, "interval")) {
      q.interval = Math.max(1, Number(patch.interval) || q.interval || 10);
    }
    if (Object.prototype.hasOwnProperty.call(patch, "context")) {
      q.context = Math.max(1, Number(patch.context) || q.context || 10);
    }
    if (Object.prototype.hasOwnProperty.call(patch, "model")) {
      q.model = String(patch.model ?? "");
    }
    if (Object.prototype.hasOwnProperty.call(patch, "prompt")) {
      q.prompt = String(patch.prompt ?? "");
    }
    return q;
  }

  function getLegacySummarySeed(c) {
    const q = c.summaryConfig || {};
    const prevBody =
      typeof q.prevBody === "string"
        ? q.prevBody
        : Array.isArray(q.history) && q.history.length
          ? String(q.history[q.history.length - 1].body || "")
          : "";
    return {
      body: String(q.body ?? c.summary ?? ""),
      prevBody,
      lastMessageCount: Math.max(0, Number(q.lastMessageCount) || 0),
      lastRunAt: Math.max(0, Number(q.lastRunAt) || 0)
    };
  }

  function findInheritedSummary(c, targetChat) {
    const map = c.summaryByChat || {};
    const chats = Array.isArray(c.chats) ? c.chats : [];
    const targetId = targetChat.id;

    // 1. 명시적인 부모/원본 대화방 ID가 있으면 최우선 사용
    const explicitIds = [targetChat.parentChatId, targetChat.sourceChatId].filter(
      (id) => id && id !== targetId && map[id] && typeof map[id] === "object"
    );
    if (explicitIds.length) {
      return map[explicitIds[0]];
    }

    // 2. 이미 summaryByChat에 저장된 다른 대화방 중 가장 적합한 원본 선택
    const others = chats.filter(
      (x) => x && x.id && x.id !== targetId && map[x.id] && typeof map[x.id] === "object"
    );
    if (others.length) {
      const lastId = lastSourceChatByChar[c.id];
      const targetTitle = String(targetChat.title || "");
      const parentTitle = targetTitle.replace(/\s*·\s*분기$/, "");
      if (parentTitle && parentTitle !== targetTitle) {
        const titleMatches = others
          .filter((x) => String(x.title || "") === parentTitle)
          .sort(
            (a, b) =>
              (Number(b.updated || 0) - Number(a.updated || 0)) ||
              (Number(map[b.id].lastRunAt || 0) - Number(map[a.id].lastRunAt || 0))
          );
        if (titleMatches.length) {
          const rememberedMatch = titleMatches.find((x) => x.id === lastId);
          return map[(rememberedMatch || titleMatches[0]).id];
        }
      }
      if (lastId && lastId !== targetId && map[lastId] && typeof map[lastId] === "object") {
        return map[lastId];
      }
      const sorted = [...others].sort((a, b) => {
        const aTime = Math.max(Number(a.updated || 0), Number(map[a.id].lastRunAt || 0));
        const bTime = Math.max(Number(b.updated || 0), Number(map[b.id].lastRunAt || 0));
        return bTime - aTime;
      });
      return map[sorted[0].id];
    }

    // 3. 어떤 대화방 요약도 없으면 기존 공통 요약에서 초기 복사
    return getLegacySummarySeed(c);
  }

  function ensureChatSummary(c, ch) {
    c.summaryByChat = c.summaryByChat || {};
    if (!c.summaryByChat[ch.id] || typeof c.summaryByChat[ch.id] !== "object") {
      const src = findInheritedSummary(c, ch);
      c.summaryByChat[ch.id] = {
        body: String(src.body ?? ""),
        prevBody: String(src.prevBody ?? ""),
        lastMessageCount: Math.max(0, Number(src.lastMessageCount) || 0),
        lastRunAt: Math.max(0, Number(src.lastRunAt) || 0)
      };
    } else {
      const cur = c.summaryByChat[ch.id];
      cur.body = String(cur.body ?? "");
      cur.prevBody = String(cur.prevBody ?? "");
      cur.lastMessageCount = Math.max(0, Number(cur.lastMessageCount) || 0);
      cur.lastRunAt = Math.max(0, Number(cur.lastRunAt) || 0);
    }
    lastSourceChatByChar[c.id] = ch.id;
    return c.summaryByChat[ch.id];
  }

  function writeChatSummary(c, ch, state) {
    if (ch && ch.id) {
      const entry = ensureChatSummary(c, ch);
      // 방별 저장/요약은 절대 공통 c.summary나 c.summaryConfig.body를 덮어쓰지 않음
      if (Object.prototype.hasOwnProperty.call(state, "prevBody")) {
        entry.prevBody = String(state.prevBody ?? "");
      }
      if (Object.prototype.hasOwnProperty.call(state, "body")) {
        entry.body = String(state.body ?? "");
      }
      if (Object.prototype.hasOwnProperty.call(state, "lastMessageCount")) {
        entry.lastMessageCount = Math.max(0, Number(state.lastMessageCount) || 0);
      }
      if (Object.prototype.hasOwnProperty.call(state, "lastRunAt")) {
        entry.lastRunAt = Math.max(0, Number(state.lastRunAt) || 0);
      }
      return entry;
    }
    const q = normalizeSharedConfig(c);
    if (Object.prototype.hasOwnProperty.call(state, "prevBody")) {
      q.prevBody = String(state.prevBody ?? "");
    }
    if (Object.prototype.hasOwnProperty.call(state, "body")) {
      q.body = String(state.body ?? "");
      c.summary = q.body;
    }
    if (Object.prototype.hasOwnProperty.call(state, "lastMessageCount")) {
      q.lastMessageCount = Math.max(0, Number(state.lastMessageCount) || 0);
    }
    if (Object.prototype.hasOwnProperty.call(state, "lastRunAt")) {
      q.lastRunAt = Math.max(0, Number(state.lastRunAt) || 0);
    }
    return q;
  }

  function getSummaryConfig(c, ch) {
    const q = normalizeSharedConfig(c);
    const _ch = ch || getActiveChatForChar(c);
    if (_ch && _ch.id) {
      const _cs = ensureChatSummary(c, _ch);
      return {
        mode: q.mode,
        interval: q.interval,
        context: q.context,
        model: q.model,
        prompt: q.prompt,
        body: String(_cs.body ?? ""),
        prevBody: String(_cs.prevBody ?? ""),
        lastMessageCount: Math.max(0, Number(_cs.lastMessageCount) || 0),
        lastRunAt: Math.max(0, Number(_cs.lastRunAt) || 0),
        _chatId: _ch.id
      };
    }
    const seed = getLegacySummarySeed(c);
    return {
      mode: q.mode,
      interval: q.interval,
      context: q.context,
      model: q.model,
      prompt: q.prompt,
      body: seed.body,
      prevBody: seed.prevBody,
      lastMessageCount: seed.lastMessageCount,
      lastRunAt: seed.lastRunAt,
      _chatId: null
    };
  }

  // 대화 분기 생성 직전에 원본 대화방 ID 기억 및 초기화
  const _origBranchChat = window.branchChat;
  if (typeof _origBranchChat === "function") {
    window.branchChat = function () {
      const c = getChar(typeof selectedChar !== "undefined" ? selectedChar : null);
      if (c && typeof activeChat !== "undefined" && activeChat) {
        const srcChat = (c.chats || []).find((x) => x && x.id === activeChat);
        if (srcChat) {
          ensureChatSummary(c, srcChat);
          lastSourceChatByChar[c.id] = srcChat.id;
        }
      }
      return _origBranchChat.apply(this, arguments);
    };
  }

  function readForm(c, ch) {
    const patch = {};
    const interval = document.getElementById("v65SumInterval");
    const context = document.getElementById("v65SumContext");
    const model = document.getElementById("v65SumModel");
    const prompt = document.getElementById("v65SumPrompt");
    if (interval) patch.interval = interval.value;
    if (context) patch.context = context.value;
    if (model) patch.model = model.value;
    if (prompt) patch.prompt = prompt.value;
    writeSharedConfig(c, patch);
    return getSummaryConfig(c, ch);
  }

  function renderSummaryFields(c) {
    const ch = getModalChat(c);
    const q = getSummaryConfig(c, ch);
    const hasPrev = Boolean(draftPrev && draftPrev !== draftCurrent);
    if (!hasPrev) viewIndex = 1;

    const shownText = viewIndex === 0 && hasPrev ? draftPrev : draftCurrent;
    const labelText = hasPrev ? (viewIndex === 0 ? "이전 버전" : "현재 버전") : "현재 버전";

    const modes = [
      ["off", "비활성화"],
      ["auto", "자동 모드"],
      ["manual", "수동 모드"]
    ];
    const modeBody =
      q.mode === "auto"
        ? `<div class="v65-summary-grid">
             <div class="field"><label>간격 (N개 메시지마다 요약)</label><input id="v65SumInterval" type="number" min="1" value="${q.interval}"></div>
             <div class="field"><label>컨텍스트 (포함할 메시지 수)</label><input id="v65SumContext" type="number" min="1" value="${q.context}"></div>
           </div>
           <p class="muted">사용자 메시지와 캐릭터 메시지를 각각 1개로 계산해요. 예: 간격 10이면 사용자 5개 + 캐릭터 5개가 쌓였을 때 실행돼요.</p>`
        : q.mode === "manual"
          ? `<div class="field"><label>포함할 메시지 수</label><input id="v65SumContext" type="number" min="1" value="${q.context}"></div>
             <p class="muted">최근 지정한 메시지 수를 대상으로 수동 요약해요.</p>
             <div class="v65-summary-actions"><button type="button" class="secondary" onclick="v72RunSummary('${c.id}', this)">수동 요약 실행</button></div>`
          : `<p class="muted">요약 기능이 비활성화되어 있어요. 저장된 요약 본문은 유지돼요.</p>`;

    const connections = (db.connections || []).filter((x) => x && x.provider === "OpenRouter" && x.key && x.model);
    const extraHidden = q.mode === "off" ? " hidden" : "";

    return `<div class="v65-summary-content">
      <div class="field"><label>요약 모드</label>
        <div class="v64-summary-modes">
          ${modes.map(([v, t]) => `<button type="button" class="${q.mode === v ? "active" : ""}" onclick="v72ChangeSummaryMode('${c.id}','${v}')">${t}</button>`).join("")}
        </div>
      </div>
      <div class="field">
        <div class="v69-summary-label-line">
          <label for="v65SumBody">요약 본문</label>
          ${
            hasPrev
              ? `<div class="v77-sum-swipe">
                   <button type="button" ${viewIndex === 0 ? "disabled" : ""} onclick="v77SwipeSummary('${c.id}', -1)" aria-label="이전 버전">‹</button>
                   <span>${labelText}</span>
                   <button type="button" ${viewIndex === 1 ? "disabled" : ""} onclick="v77SwipeSummary('${c.id}', 1)" aria-label="현재 버전">›</button>
                 </div>`
              : ""
          }
        </div>
        <textarea id="v65SumBody" class="v65-resizable" placeholder="생성된 요약이 여기에 저장됩니다.">${escS(shownText)}</textarea>
      </div>
      ${modeBody}
      <div class="field"${extraHidden}><label>요약 모델</label>
        <select id="v65SumModel"><option value="" ${!q.model ? "selected" : ""}>선택 안 함</option>${connections.map((m) => `<option value="${attrS(m.id)}" ${q.model === m.id ? "selected" : ""}>${escS(m.name || m.model)} · ${escS(m.model)}</option>`).join("") || '<option value="">사용 가능한 OpenRouter 연결이 없습니다.</option>'}</select>
        <p class="muted">현재 서버에서 지원하는 OpenRouter 연결만 표시해요.</p>
      </div>
      <div class="field"${extraHidden}><label>요약 전용 프롬프트</label>
        <textarea id="v65SumPrompt" class="v65-resizable" placeholder="요약을 어떤 기준과 형식으로 작성할지 지시하세요.">${escS(q.prompt)}</textarea>
        <p class="muted">일반 채팅에는 전달하지 않고 요약 요청에만 적용돼요.</p>
      </div>
    </div>`;
  }

  function redrawModal(c) {
    const modal = document.getElementById("modal");
    if (!modal) return;
    modal.innerHTML = `<h2>요약 설정</h2>${renderSummaryFields(c)}<div class="modalfoot"><button type="button" class="secondary" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="v72SaveSummary('${c.id}')">저장</button></div>`;
    // 모달 X 닫기 버튼 복원
    if (!modal.querySelector(".ujoo-modal-x")) {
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
  }

  window.summarySettings = function (id) {
    const c = getChar(id);
    if (!c) return;
    const ch = getActiveChatForChar(c);
    currentModalChatId = ch ? ch.id : null;
    const q = getSummaryConfig(c, ch);
    draftCurrent = String(q.body || "");
    draftPrev = String(q.prevBody || "");
    viewIndex = 1;
    openModal(`<h2>요약 설정</h2>${renderSummaryFields(c)}<div class="modalfoot"><button type="button" class="secondary" onclick="closeModal()">닫기</button><button type="button" class="primary" onclick="v72SaveSummary('${id}')">저장</button></div>`);
    const modal = document.getElementById("modal");
    const bg = document.getElementById("modalbg");
    if (modal) modal.classList.add("v67-summary-fullscreen", "v68-summary-screen");
    if (bg) bg.classList.add("v67-summary-overlay");
  };

  window.v77SwipeSummary = function (id, delta) {
    const c = getChar(id);
    if (!c) return;
    const ch = getModalChat(c);
    readForm(c, ch);
    const bodyEl = document.getElementById("v65SumBody");
    if (bodyEl) {
      if (viewIndex === 0) draftPrev = bodyEl.value;
      else draftCurrent = bodyEl.value;
    }
    const next = viewIndex + delta;
    if (next < 0 || next > 1) return;
    viewIndex = next;
    redrawModal(c);
  };

  window.v72ChangeSummaryMode = function (id, mode) {
    const c = getChar(id);
    if (!c) return;
    const ch = getModalChat(c);
    readForm(c, ch);
    const bodyEl = document.getElementById("v65SumBody");
    if (bodyEl) {
      if (viewIndex === 0) draftPrev = bodyEl.value;
      else draftCurrent = bodyEl.value;
    }
    writeSharedConfig(c, { mode });
    redrawModal(c);
  };

  window.v72SaveSummary = async function (id) {
    const c = getChar(id);
    if (!c) return;
    const ch = getModalChat(c);
    readForm(c, ch);
    const bodyEl = document.getElementById("v65SumBody");
    const selectedText = bodyEl ? bodyEl.value : viewIndex === 0 ? draftPrev : draftCurrent;
    const hasPrev = Boolean(draftPrev && draftPrev !== draftCurrent);

    const doSave = async () => {
      const fresh = getSummaryConfig(c, ch);
      const nextBody = String(selectedText ?? "");
      // 스와이프된 상태에서 저장하면 prevBody를 먼저 비운 뒤 summaryByChat[ch.id]에 반영
      draftPrev = "";
      if (ch && ch.id) {
        const entry = ensureChatSummary(c, ch);
        entry.prevBody = "";
        writeChatSummary(c, ch, {
          prevBody: "",
          body: nextBody,
          lastMessageCount: Number(fresh.lastMessageCount || 0),
          lastRunAt: Number(fresh.lastRunAt || 0)
        });
      } else {
        const shared = normalizeSharedConfig(c);
        shared.prevBody = "";
        shared.history = [];
        writeChatSummary(c, null, {
          prevBody: "",
          body: nextBody,
          lastMessageCount: Number(fresh.lastMessageCount || 0),
          lastRunAt: Number(fresh.lastRunAt || 0)
        });
      }
      draftCurrent = nextBody;
      viewIndex = 1;
      await Promise.resolve(save());
      redrawModal(c);
      toast("요약 설정을 저장했어요.");
    };

    if (hasPrev) {
      const msg = "현재 표시된 버전으로 저장하시겠습니까?\n저장하면 이전 버전은 삭제됩니다.";
      if (typeof window.ujooConfirm === "function") {
        window.ujooConfirm(msg, doSave, { title: "요약 저장", yes: "저장" });
      } else if (confirm(msg)) {
        await doSave();
      }
      return;
    }
    await doSave();
  };

  async function readSSE(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let out = "";
    const parse = (chunk) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        let obj;
        try {
          obj = JSON.parse(data);
        } catch (_) {
          continue;
        }
        if (obj.error) throw new Error(obj.error.message || "모델 스트리밍 오류");
        const delta = obj.choices?.[0]?.delta?.content;
        if (typeof delta === "string") out += delta;
      }
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split(/\r?\n\r?\n/);
      buffer = chunks.pop() || "";
      chunks.forEach(parse);
    }
    if (buffer.trim()) parse(buffer);
    return out;
  }

  window.__ujooRunSummary = async function (c, ch, manual) {
    const q = getSummaryConfig(c, ch);
    if (!manual && q.mode !== "auto") return q.body;

    const connection = (db.connections || []).find((x) => x.id === q.model);
    if (!connection) throw new Error("요약 모델을 선택해 주세요.");
    if (connection.provider !== "OpenRouter") throw new Error("현재 요약은 OpenRouter 연결만 지원합니다.");
    if (!connection.key) throw new Error("선택한 요약 모델에 API Key가 없습니다.");

    const messages = (ch.messages || []).filter((m) => m && m.text && ["user", "ai", "assistant"].includes(m.role));
    const count = Math.min(messages.length, Math.max(1, Number(q.context) || 10));
    if (!count) throw new Error("요약할 메시지가 없습니다.");

    const selected = messages.slice(-count);
    const conversation = selected.map((m) => `${m.role === "user" ? "사용자" : "캐릭터"}: ${m.text}`).join("\n\n");
    const summaryPrompt = q.prompt || "대화를 충실하게 요약하라.";
    const payload = [
      { role: "system", content: `【요약 전용 프롬프트】\n${summaryPrompt}` },
      {
        role: "user",
        content: `【요약 대상 대화 · 최근 ${count}개 메시지】\n${conversation}\n\n【기존 요약】\n${q.body || "(없음)"}\n\n위 내용을 반영해 갱신된 요약 본문만 출력하라.`
      }
    ];
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        connectionId: connection.id,
        messages: payload,
        parameters: {
          max_tokens: Math.min(4096, Math.max(512, Number((db.presets || []).find((p) => p.id === c.preset)?.max) || 2048)),
          temperature: 0.3
        }
      })
    });
    if (!response.ok) {
      let d = {};
      try {
        d = await response.json();
      } catch (_) {}
      throw new Error(d.error || `요약 요청 실패 (${response.status})`);
    }
    const result = (await readSSE(response)).trim();
    if (!result) throw new Error("요약 모델에서 빈 응답이 돌아왔어요.");

    // 저장소에서 해당 대화방의 최신 요약을 다시 읽어 이어 붙이고 prevBody 보존
    const latest = getSummaryConfig(c, ch);
    const prevText = String(latest.body ?? "");
    const _next = String(result || "").trim();
    const _merged = prevText.trim() ? prevText.trimEnd() + "\n" + _next : _next;
    const nextPrevBody = prevText && prevText !== _merged ? prevText : String(latest.prevBody ?? "");

    writeChatSummary(c, ch, {
      prevBody: nextPrevBody,
      body: _merged,
      lastMessageCount: messages.length,
      lastRunAt: Date.now()
    });
    await Promise.resolve(save());
    if (activeChat === ch.id) toast("대화 요약을 갱신했어요.");
    return _merged;
  };

  window.v72RunSummary = async function (id, btnEl) {
    const c = getChar(id);
    if (!c) return;
    const ch = getModalChat(c);
    if (!ch) {
      toast("요약할 대화가 없어요.");
      return;
    }
    const q = readForm(c, ch);
    const bodyEl = document.getElementById("v65SumBody");
    if (bodyEl && viewIndex === 1) {
      const edited = String(bodyEl.value ?? "");
      writeChatSummary(c, ch, {
        body: edited,
        prevBody: q.prevBody || "",
        lastMessageCount: Number(q.lastMessageCount || 0),
        lastRunAt: Number(q.lastRunAt || 0)
      });
      draftCurrent = edited;
    }
    await Promise.resolve(save());

    const _btn = btnEl || document.querySelector(".v65-summary-actions button");
    const _origText = _btn ? _btn.textContent : "수동 요약 실행";
    if (_btn) {
      _btn.disabled = true;
      _btn.textContent = "요약 중...";
    }
    if (typeof toast === "function") toast("수동 요약을 시작했어요...");
    try {
      const result = await window.__ujooRunSummary(c, ch, true);
      const updated = getSummaryConfig(c, ch);
      draftPrev = String(updated.prevBody || "");
      draftCurrent = String(updated.body ?? result ?? "");
      viewIndex = 1;
      redrawModal(c);
    } catch (e) {
      toast("요약 실패: " + (e?.message || "요약 모델을 확인해 주세요."));
    } finally {
      if (_btn) {
        _btn.disabled = false;
        _btn.textContent = _origText;
      }
    }
  };

  window.__ujooMaybeAutoSummary = async function (c, ch) {
    if (!c || !ch) return;
    const q = getSummaryConfig(c, ch);
    if (q.mode !== "auto") return;
    const count = (ch.messages || []).filter((m) => m && m.text && ["user", "ai", "assistant"].includes(m.role)).length;
    if (count - q.lastMessageCount < Math.max(1, Number(q.interval) || 10)) return;
    try {
      await window.__ujooRunSummary(c, ch, false);
    } catch (e) {
      toast("자동 요약 실패: " + (e?.message || "요약 모델을 확인해 주세요."));
    }
  };
})();
