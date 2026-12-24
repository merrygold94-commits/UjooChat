/* 우주챗 - [feat:choice-mode] 추천 대화 (응답 재생성 옆 마법봉 아이콘)
   독립 모듈: index.html에서 이 script 태그만 제거하면 완전 복원 */
(function () {
  if (window.__ujooChoiceModeLoaded) return;
  window.__ujooChoiceModeLoaded = true;

  const KEY_CACHE = "ujoo_choice_mode_cache_v1";

  function getDb() { return typeof db !== "undefined" ? db : window.db; }
  function getCharChat() {
    const _db = getDb();
    const sc = typeof selectedChar !== "undefined" ? selectedChar : window.selectedChar;
    const ac = typeof activeChat !== "undefined" ? activeChat : window.activeChat;
    const chara = (_db?.characters || []).find((x) => x.id === sc);
    const chat = chara?.chats?.find((x) => x.id === ac);
    return { _db, chara, chat };
  }
  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function showToast(msg) { if (typeof window.toast === "function") window.toast(msg); }

  function loadCache() {
    try { return JSON.parse(sessionStorage.getItem(KEY_CACHE) || "{}") || {}; } catch { return {}; }
  }
  function saveCache(obj) {
    try {
      const keys = Object.keys(obj);
      if (keys.length > 40) keys.slice(0, keys.length - 40).forEach((k) => delete obj[k]);
      sessionStorage.setItem(KEY_CACHE, JSON.stringify(obj));
    } catch {}
  }

  function getCacheKey(chat) {
    const msgs = chat?.messages || [];
    const idx = msgs.length - 1;
    const last = msgs[idx];
    const sw = last?.swipeIndex ?? 0;
    const len = String(last?.text || "").length;
    return `${chat?.id || ""}:${idx}:${sw}:${len}`;
  }

  function getActiveConnection(chara, chat) {
    if (typeof window.__ujooActiveConnection === "function") {
      return window.__ujooActiveConnection(chara, chat);
    }
    const _db = getDb();
    const conns = Array.isArray(_db?.connections) ? _db.connections : [];
    return conns.find((x) => x.id === chara?.connectionId) || (conns.length === 1 ? conns[0] : null);
  }

  function injectStyle() {
    if (document.getElementById("ujoo-choice-style")) return;
    const st = document.createElement("style");
    st.id = "ujoo-choice-style";
    st.textContent = `
      .ujoo-reroll-left {
        display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto;
      }
      .ujoo-wand-btn {
        display: inline-flex; align-items: center; justify-content: center;
        gap: 6px; height: 32px; padding: 0 12px; white-space: nowrap; font-size: 12px; font-weight: 650;
        border: 1px solid #55466f; border-radius: 10px;
        background: #292333; color: #c6a8ff; cursor: pointer; flex: 0 0 auto;
        vertical-align: middle;
      }
      .ujoo-wand-btn:hover { border-color: #9b7bf7; background: #362c47; color: #e9ddff; }
      .ujoo-wand-btn:active { background: #403451; transform: scale(.97); }
      .ujoo-wand-btn.active { background: #403451; border-color: #9b7bf7; color: #f2ebff; }
      .ujoo-wand-btn svg {
        width: 14px; height: 14px; stroke: currentColor; fill: none;
        stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; display: block;
      }
      .ujoo-choice-bar {
        margin: 10px 0 6px; padding: 12px 14px;
        background: #171822; border: 1px solid #2e2c42; border-radius: 14px;
        color: #e8e9f2; font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      }
      .ujch-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
      .ujch-title { font-size: 12px; font-weight: 700; color: #c4b5fd; display: inline-flex; align-items: center; gap: 6px; }
      .ujch-actions { display: inline-flex; align-items: center; gap: 6px; }
      .ujch-mini-btn {
        border: 1px solid #38354d; background: #232234; color: #dce0f0;
        border-radius: 8px; padding: 5px 10px; font-size: 11px; font-weight: 600; cursor: pointer;
      }
      .ujch-mini-btn:hover { border-color: #9b7bf7; }
      .ujch-mini-btn.primary { background: #7f62e8; border-color: #7f62e8; color: #fff; }
      .ujch-mini-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .ujch-list { display: flex; flex-direction: column; gap: 7px; }
      .ujch-opt {
        text-align: left; width: 100%; border: 1px solid #323447; background: #1f212e;
        color: #eef0f8; border-radius: 11px; padding: 10px 13px; font-size: 13px;
        line-height: 1.48; cursor: pointer; transition: border-color 0.15s, background 0.15s;
      }
      .ujch-opt:hover { border-color: #9b7bf7; background: #27253d; }
      .ujch-opt-num { color: #a78bfa; font-weight: 800; margin-right: 7px; }
      .ujch-empty { font-size: 12px; color: #9097ad; padding: 2px 0; }
    `;
    document.head.appendChild(st);
  }

  function parseChoices(rawText) {
    const cleaned = String(rawText || "")
      .replace(/```(?:json)?\s*/gi, "")
      .replace(/```/g, "")
      .trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) {
          const items = arr
            .map((x) => (typeof x === "string" ? x : (x?.text || x?.choice || x?.option || "")))
            .map((s) => String(s).trim())
            .filter(Boolean)
            .slice(0, 3);
          if (items.length >= 2) return items;
        }
      } catch {}
    }
    return cleaned
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").replace(/^["']|["']$/g, "").trim())
      .filter((l) => l.length >= 2 && l.length <= 220)
      .slice(0, 3);
  }

  let panelOpen = false;
  let openForKey = "";
  let generating = false;

  async function generateChoices() {
    if (generating) return;
    const { chara, chat } = getCharChat();
    if (!chara || !chat) return;
    const conn = getActiveConnection(chara, chat);
    if (!conn || conn.provider !== "OpenRouter" || !conn.key) {
      showToast("추천 대화 생성에는 OpenRouter 모델 연결이 필요해요.");
      return;
    }
    const msgs = Array.isArray(chat.messages) ? chat.messages : [];
    const recent = msgs.slice(-6).filter((m) => m?.text && ["user", "ai", "assistant"].includes(m.role));
    if (!recent.length) {
      showToast("아직 대화 내용이 없어요.");
      return;
    }
    const persona = (() => { try { return window.__ujooActivePersonaV52?.(chara, chat); } catch { return null; } })();
    const userName = String(persona?.name || "유저").trim() || "유저";
    const userDesc = String(persona?.content || persona?.description || "").trim().slice(0, 300);
    const charName = String(chara.name || "캐릭터").trim() || "캐릭터";
    const transcript = recent.map((m) => {
      const isUserMsg = m.role === "user";
      const who = isUserMsg ? `유저(${userName})` : `상대 캐릭터(${charName})`;
      const txt = String(m.text || "").replace(/```(?:html|htm)?[ \t]*\r?\n[\s\S]*?```/gi, "[HTML 위젯]").slice(0, 800);
      return `[${who}]\n${txt}`;
    }).join("\n\n");

    const promptMsgs = [
      {
        role: "system",
        content: [
          `당신은 롤플레잉에서 **유저 페르소나 '${userName}'**의 다음 답장 후보(추천 대화)를 제안하는 도우미입니다.`,
          `- **반드시 '${userName}'(유저) 본인 입장**에서, 상대 캐릭터 '${charName}'의 직전 말과 행동에 **반응하여 보내는 답장** 정확히 3개를 작성하세요.`,
          `- **절대 금지**: '${charName}'의 시점·대사·행동으로 이어 쓰거나, '${charName}'가 '${userName}'에게 말을 거는 문장을 쓰지 마세요.`,
          `- 대사와 지문(*행동*)을 자연스럽게 섞어 결이 서로 다른 3가지(예: 다정·호응 / 능청·도발 / 단호·차분)로 작성하세요. 각 1~2문장 이내.`,
          `- **유저 시점 예시**: *시선을 피하지 않고* "${charName}, 방금 그 말 진심이에요?" / *헛웃음을 흘리며* "그렇게 나오시면 곤란한데요."`,
          `- 반드시 JSON 문자열 배열(["추천1","추천2","추천3"])만 출력하고, 설명·마크다운 코드블록을 붙이지 마세요.`
        ].join("\n")
      },
      {
        role: "user",
        content: [
          `나(작성 주체, 유저 페르소나): ${userName}${userDesc ? ` — ${userDesc}` : ""}`,
          `상대방(답장을 받을 캐릭터): ${charName}`,
          "",
          `최근 대화:`,
          transcript,
          "",
          `위 마지막 [상대 캐릭터(${charName})] 메시지에 대해 **유저(${userName})가 직접 보낼 추천 대화 3개**만 JSON 배열로 출력:`
        ].join("\n")
      }
    ];

    const key = getCacheKey(chat);
    openForKey = key;
    panelOpen = true;
    generating = true;
    renderChoiceBar();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: conn.id,
          messages: promptMsgs,
          parameters: { max_tokens: 1024, temperature: 0.85 }
        })
      });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try { const j = await res.json(); msg = j.error || msg; } catch {}
        throw new Error(msg);
      }
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let full = "";
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const json = JSON.parse(data);
              const delta = json.choices?.[0]?.delta?.content || json.choices?.[0]?.message?.content || "";
              if (delta) full += delta;
            } catch {}
          }
        }
      }
      const choices = parseChoices(full);
      if (!choices.length) throw new Error("추천 대화를 파싱하지 못했어요.");
      const cache = loadCache();
      cache[key] = choices;
      saveCache(cache);
    } catch (err) {
      showToast("추천 대화 생성 실패: " + (err?.message || err));
    } finally {
      generating = false;
      renderChoiceBar();
    }
  }

  function fillComposer(text) {
    const input = document.getElementById("composer");
    if (!input) return;
    input.value = String(text || "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    const end = input.value.length;
    try { input.setSelectionRange(end, end); } catch {}
    showToast("추천 대화를 입력창에 채웠어요.");
  }

  function findLastAiTurn() {
    const { chat } = getCharChat();
    if (!chat) return null;
    const msgs = chat.messages || [];
    const lastIdx = msgs.length - 1;
    const last = msgs[lastIdx];
    if (!last || last.streaming || !["ai", "assistant"].includes(last.role)) return null;
    const block = document.querySelector(`.turn-block[data-turn-index="${lastIdx}"]`);
    if (!block) return null;
    return { chat, lastIdx, block };
  }

  function injectWandButton() {
    injectStyle();
    document.querySelectorAll(".ujoo-wand-btn").forEach((b) => b.remove());
    const found = findLastAiTurn();
    if (!found) return;
    const { chat, block } = found;
    const bubble = block.querySelector(".bubble.ai");
    if (!bubble) return;

    let row = block.querySelector(".ujoo-reroll-row");
    if (!row) {
      row = document.createElement("div");
      row.className = "ujoo-reroll-row";
      bubble.insertAdjacentElement("afterend", row);
    }

    const key = getCacheKey(chat);
    const wand = document.createElement("button");
    wand.type = "button";
    wand.className = "ujoo-wand-btn" + (panelOpen && openForKey === key ? " active" : "");
    wand.title = "추천 대화";
    wand.setAttribute("aria-label", "추천 대화");
    wand.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10 5.2-.7 9.3-4.8 10-10Z" fill="currentColor" stroke="none"/></svg><span>추천 대화 생성</span>`;
    wand.addEventListener("click", () => {
      const curKey = getCacheKey(chat);
      if (panelOpen && openForKey === curKey) {
        panelOpen = false;
        renderChoiceBar();
        return;
      }
      const cached = loadCache()[curKey] || [];
      if (cached.length) {
        panelOpen = true;
        openForKey = curKey;
        renderChoiceBar();
        return;
      }
      if (generating) return;
      const run = () => {
        panelOpen = true;
        openForKey = curKey;
        renderChoiceBar();
        generateChoices();
      };
      if (typeof window.ujooConfirm === "function") {
        window.ujooConfirm("현재 장면을 바탕으로 추천 대화를 생성할까요?", run, { title: "추천 대화", yes: "생성", no: "취소" });
      } else if (window.confirm("추천 대화를 생성할까요?")) {
        run();
      }
    });

    const rerollBtn = row.querySelector(".ujoo-reroll-button");
    if (rerollBtn) {
      let leftGroup = row.querySelector(".ujoo-reroll-left");
      if (!leftGroup) {
        leftGroup = document.createElement("div");
        leftGroup.className = "ujoo-reroll-left";
        rerollBtn.parentNode.insertBefore(leftGroup, rerollBtn);
        leftGroup.appendChild(rerollBtn);
      }
      leftGroup.appendChild(wand);
    } else {
      row.prepend(wand);
    }
  }

  function renderChoiceBar() {
    injectStyle();
    document.querySelectorAll(".ujoo-choice-bar").forEach((el) => el.remove());
    const found = findLastAiTurn();
    if (!found) return;
    const { chat, block } = found;
    const key = getCacheKey(chat);

    // Keep wand active state in sync
    const wand = block.querySelector(".ujoo-wand-btn");
    if (wand) wand.classList.toggle("active", panelOpen && openForKey === key);

    if (!panelOpen || openForKey !== key) return;
    const cache = loadCache();
    const choices = cache[key] || [];
    const { chara } = getCharChat();
    const conn = getActiveConnection(chara, chat);

    const bar = document.createElement("div");
    bar.className = "ujoo-choice-bar";
    const listHtml = generating
      ? `<div class="ujch-empty">추천 대화를 생성하고 있어요…</div>`
      : choices.length
        ? `<div class="ujch-list">${choices.map((c, i) => `<button type="button" class="ujch-opt" data-choice-idx="${i}"><span class="ujch-opt-num">${i + 1}</span>${escHtml(c)}</button>`).join("")}</div>`
        : `<div class="ujch-empty">${conn ? `${escHtml(conn.name || conn.model)}로` : "연결된 모델로"} 유저 입장의 추천 대화 3개를 뽑아볼 수 있어요.</div>`;

    bar.innerHTML = `
      <div class="ujch-head">
        <span class="ujch-title">추천 대화</span>
        <span class="ujch-actions">
          <button type="button" class="ujch-mini-btn primary" id="ujch-gen-btn" ${generating ? "disabled" : ""}>${choices.length ? "다시 뽑기" : "생성"}</button>
          <button type="button" class="ujch-mini-btn" id="ujch-hide-btn">닫기</button>
        </span>
      </div>
      ${listHtml}
    `;

    const row = block.querySelector(".ujoo-reroll-row");
    if (row) row.insertAdjacentElement("afterend", bar);
    else block.appendChild(bar);

    bar.querySelectorAll("[data-choice-idx]").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-choice-idx"));
        if (choices[idx]) fillComposer(choices[idx]);
      });
    });
    bar.querySelector("#ujch-gen-btn")?.addEventListener("click", generateChoices);
    bar.querySelector("#ujch-hide-btn")?.addEventListener("click", () => {
      panelOpen = false;
      renderChoiceBar();
    });
  }

  window.__ujooChoiceMode = { generate: generateChoices, render: () => { injectWandButton(); renderChoiceBar(); } };

  const origRenderChat = window.renderChat;
  if (typeof origRenderChat === "function" && !window.__ujooChoiceWrapped) {
    window.__ujooChoiceWrapped = true;
    window.renderChat = function () {
      const res = origRenderChat.apply(this, arguments);
      setTimeout(() => { injectWandButton(); renderChoiceBar(); }, 0);
      return res;
    };
  }
  const origSwitchSwipe = window.switchSwipe;
  if (typeof origSwitchSwipe === "function" && !window.__ujooChoiceSwipeWrapped) {
    window.__ujooChoiceSwipeWrapped = true;
    window.switchSwipe = function () {
      const res = origSwitchSwipe.apply(this, arguments);
      setTimeout(() => { injectWandButton(); renderChoiceBar(); }, 0);
      return res;
    };
  }
  setTimeout(() => { injectWandButton(); renderChoiceBar(); }, 180);
})();
