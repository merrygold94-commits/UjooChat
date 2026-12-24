/* 우주챗 - public/js/settings.js (앱 설정·프롬프트 순서·색상 팔레트·캐릭터 설정 통합 모듈) */
(function () {
  const DEFAULT_PROMPT_ORDER = [
    "system", "character", "scenario", "persona", "usernote",
    "summary", "lorebook", "examples", "preset", "history"
  ];
  const SETTING_LABELS = {
    system: "시스템 프롬프트",
    character: "캐릭터 프롬프트",
    scenario: "도입부 / 시나리오",
    persona: "페르소나",
    usernote: "유저노트",
    summary: "대화 요약",
    summaryPrompt: "요약 전용 프롬프트",
    lorebook: "로어북",
    examples: "예시 대화",
    preset: "프리셋 프롬프트",
    history: "채팅 기록"
  };

  /* --- Color Palette Helpers --- */
  function paletteColors() {
    const hues = [0, 30, 60, 120, 165, 185, 210, 260, 300, 330];
    const out = ["#ffffff", "#e5e5e5", "#cccccc", "#a6a6ad", "#777780", "#50505a", "#38383f", "#19191c", "#000000", "#000000"];
    const rows = [88, 72, 58, 48, 38, 28, 18];
    hues.forEach((h) => rows.forEach((l) => out.push(`hsl(${h} 88% ${l}%)`)));
    return out;
  }
  window.__ujooPaletteColors = paletteColors;

  window.__colorField = function (id, label, value) {
    const hex = /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#dedee6";
    const colors = paletteColors();
    return `<details class="color-setting color-collapsible">
      <summary><span>${label}</span><span class="color-summary-value"><i style="background:${hex}" id="${id}SummarySwatch"></i><code id="${id}SummaryHex">${hex}</code><b>⌄</b></span></summary>
      <input type="hidden" id="${id}" value="${hex}">
      <div class="palette-grid">${colors.map((c) => `<button type="button" class="palette-swatch" style="--swatch:${c}" title="${c}" aria-label="${c}" onclick="setPaletteColor('${id}','${c}',this)"></button>`).join("")}</div>
      <div class="palette-current"><span class="palette-preview" id="${id}Preview" style="background:${hex}"></span><code id="${id}Hex">${hex}</code><button type="button" class="secondary" onclick="toggleCustomColor('${id}')">직접 입력</button></div>
      <div class="palette-custom" id="${id}Custom" hidden><input type="color" value="${hex}" oninput="setPaletteColor('${id}',this.value)"><input class="hex-input" value="${hex}" maxlength="7" oninput="setPaletteHex('${id}',this.value)"></div>
    </details>`;
  };

  window.setPaletteColor = function (id, color, button) {
    const el = document.getElementById(id);
    if (!el) return;
    let hex = color;
    if (String(color).startsWith("hsl")) {
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.fillStyle = color;
      hex = ctx.fillStyle;
    }
    el.value = hex;
    const prev = document.getElementById(id + "Preview");
    const label = document.getElementById(id + "Hex");
    if (prev) prev.style.background = hex;
    if (label) label.textContent = hex;
    const sw = document.getElementById(id + "SummarySwatch");
    const hx = document.getElementById(id + "SummaryHex");
    if (sw) sw.style.background = hex;
    if (hx) hx.textContent = hex;
    const custom = document.getElementById(id + "Custom");
    if (custom) {
      const inputs = custom.querySelectorAll("input");
      if (inputs[0]) inputs[0].value = hex;
      if (inputs[1]) inputs[1].value = hex;
    }
    el.parentElement?.querySelectorAll(".palette-swatch").forEach((x) => x.classList.remove("selected"));
    if (button?.classList?.contains("palette-swatch")) button.classList.add("selected");
  };

  window.setPaletteHex = function (id, value) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) return;
    window.setPaletteColor(id, value);
  };

  window.toggleCustomColor = function (id) {
    const el = document.getElementById(id + "Custom");
    if (el) el.hidden = !el.hidden;
  };

  window.syncColorFields = function (id) {
    const hex = $("#" + id).value;
    $("#" + id + "Hex").value = hex;
    const n = parseInt(hex.slice(1), 16);
    $("#" + id + "R").value = (n >> 16) & 255;
    $("#" + id + "G").value = (n >> 8) & 255;
    $("#" + id + "B").value = n & 255;
  };
  window.syncColorFromHex = function (id) {
    const v = $("#" + id + "Hex").value;
    if (!/^#[0-9a-f]{6}$/i.test(v)) return;
    $("#" + id).value = v;
    window.syncColorFields(id);
  };
  window.syncColorFromRgb = function (id) {
    const clamp = (x) => Math.max(0, Math.min(255, Number(x) || 0));
    const hex = "#" + ["R", "G", "B"].map((c) => clamp($("#" + id + c).value).toString(16).padStart(2, "0")).join("");
    $("#" + id).value = hex;
    $("#" + id + "Hex").value = hex;
  };

  /* --- App Settings & Display --- */
  window.ensureAppSettings = function () {
    db.appSettings = db.appSettings || {};
    db.appSettings.promptOrder = Array.isArray(db.appSettings.promptOrder) && db.appSettings.promptOrder.length
      ? db.appSettings.promptOrder
      : [...DEFAULT_PROMPT_ORDER];
    db.appSettings.display = Object.assign(
      { line: 1.9, margin: 16, font: 16, aiColor: "#dedee6", userColor: "#e6bd60" },
      db.appSettings.display || {}
    );
  };

  window.openGlobal = function (k) {
    if (k === "settings") {
      window.openAppSettings();
      return;
    }
    nav(k === "connections" ? "connections" : "characters");
  };

  window.applyDisplaySettings = function () {
    const d = db.appSettings?.display || {};
    const s = document.documentElement.style;
    s.setProperty("--chat-line", d.line || 1.9);
    s.setProperty("--chat-paragraph-gap", (d.paragraphGap ?? 12) + "px");
    s.setProperty("--chat-margin", (d.margin ?? 16) + "px");
    s.setProperty("--chat-font", (d.font || 16) + "px");
    s.setProperty("--speaker-display", d.showName === false ? "none" : "inline");
    s.setProperty("--chat-stage-color", d.stageColor || "#a9a9b5");
    s.setProperty("--chat-ai-color", d.aiColor || "#dedee6");
    s.setProperty("--chat-user-color", d.userDialogueColor || d.userColor || "#dedee6");
    s.setProperty("--chat-name-color", "#ffffff");
  };

  window.openAppSettings = function () {
    window.ensureAppSettings();
    window._appSettingLabels = { ...SETTING_LABELS };
    window._appSettingTab = "cache";
    openModal(`<h2>우주챗 설정</h2>
      <div class="settingtabs" id="appSettingsTabs">
        <button type="button" data-setting-tab="cache" class="active" onclick="showAppSettingTab('cache')">캐싱 관리</button>
        <button type="button" data-setting-tab="display" onclick="showAppSettingTab('display')">화면</button>
        <button type="button" data-setting-tab="transfer" onclick="showAppSettingTab('transfer')">가져오기</button>
      </div>
      <div id="appSettingFields"></div>
      <div class="modalfoot">
        <button class="secondary" type="button" onclick="closeModal()">닫기</button>
        <button class="primary" type="button" id="saveAppSettingsBtn" onclick="saveAppSettings()">저장</button>
      </div>`);
    window.renderAppSettingFields();
    const modal = document.getElementById("modal");
    if (modal) {
      modal.classList.add("ujoo-app-settings-modal");
      modal.scrollTop = 0;
    }
    const fields = document.getElementById("appSettingFields");
    if (fields) fields.scrollTop = 0;
  };

  window.showAppSettingTab = function (tab) {
    window._appSettingTab = tab;
    document.querySelectorAll("#appSettingsTabs [data-setting-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.settingTab === tab);
    });
    const saveBtn = $("#saveAppSettingsBtn");
    if (saveBtn) saveBtn.style.display = tab === "transfer" ? "none" : "";
    window.renderAppSettingFields();
    const modal = document.getElementById("modal");
    const fields = document.getElementById("appSettingFields");
    if (modal) modal.scrollTop = 0;
    if (fields) fields.scrollTop = 0;
    requestAnimationFrame(() => {
      if (modal) modal.scrollTop = 0;
      if (fields) fields.scrollTop = 0;
    });
  };

  window.renderAppSettingFields = function () {
    window.ensureAppSettings();
    const box = $("#appSettingFields");
    if (!box) return;
    const a = db.appSettings;
    const d = a.display || {};
    const labels = window._appSettingLabels || SETTING_LABELS;

    if (window._appSettingTab === "cache") {
      box.innerHTML = `<div class="settings-section">
        <h3>프롬프트 삽입 순서</h3>
        <p class="prompt-order-note">위에서 아래 순서로 프롬프트를 구성합니다. ▲ ▼ 버튼으로 순서를 바꿀 수 있습니다.</p>
        <div id="globalPromptOrder" class="prompt-order">${a.promptOrder.map((k) =>
          `<div class="prompt-order-item" draggable="true" data-key="${k}" ondragstart="globalDragStart(event)" ondragover="globalDragOver(event)" ondrop="globalDrop(event)" ondragend="globalDragEnd(event)"><span class="handle">⠿</span><span>${labels[k] || k}</span><small><button type="button" onclick="moveGlobalPrompt('${k}',-1)">▲</button><button type="button" onclick="moveGlobalPrompt('${k}',1)">▼</button></small></div>`
        ).join("")}</div>
      </div>`;
    } else if (window._appSettingTab === "display") {
      box.innerHTML = `<div class="settings-section"><h3>대화 화면</h3>
        <div class="field"><label>줄 간격 · <span id="lineVal">${d.line}</span></label><input id="uiLine" type="range" min="1.2" max="2.6" step=".1" value="${d.line}" oninput="$('#lineVal').textContent=this.value"></div>
        <div class="field"><label>문단 간격 · <span id="paragraphVal">${d.paragraphGap ?? 12}px</span></label><input id="uiParagraphGap" type="range" min="0" max="40" step="2" value="${d.paragraphGap ?? 12}" oninput="$('#paragraphVal').textContent=this.value+'px'"></div>
        <div class="field"><label>좌우 여백 · <span id="marginVal">${d.margin}px</span></label><input id="uiMargin" type="range" min="0" max="40" step="2" value="${d.margin}" oninput="$('#marginVal').textContent=this.value+'px'"></div>
        <div class="field"><label>대화 글씨 크기 · <span id="fontVal">${d.font}px</span></label><input id="uiFont" type="range" min="13" max="22" step="1" value="${d.font}" oninput="$('#fontVal').textContent=this.value+'px'"></div>
        <h3 style="margin-top:20px">대화 색상</h3>
        ${window.__colorField("uiStageColor", "지문", d.stageColor || "#a9a9b5")}
        ${window.__colorField("uiDialogueColor", "캐릭터 대사", d.aiColor || "#dedee6")}
        ${window.__colorField("uiUserDialogueColor", "유저 대사", d.userDialogueColor || d.userColor || "#dedee6")}
      </div>`;
    } else {
      box.innerHTML = `<div class="settings-section"><h3>백업 가져오기</h3><p class="prompt-order-note">루미버스 백업(.lvbak.zip), ZIP 또는 JSON 파일을 선택할 수 있어요.</p><div class="field"><label>백업 파일 선택</label><input id="backupFile" type="file" accept=".zip,.lvbak,.json,application/json,application/zip"></div><label class="checkrow"><input type="checkbox" id="mergeImport" checked> 기존 데이터와 합치기 (ID가 겹치면 새 ID 부여)</label><button class="primary" style="width:100%;margin-top:12px" onclick="importBackup()">파일 가져오기</button></div><div class="settings-section"><h3>백업 내보내기</h3><p class="prompt-order-note">현재 우주챗 데이터를 ZIP 백업으로 저장합니다.</p><button class="secondary" style="width:100%" onclick="exportBackup()">전체 백업 다운로드</button></div><div class="settings-section"><h3>서버 저장 상태</h3><p class="muted" id="serverStatus">서버 연결 상태 확인 중…</p></div>`;
      fetch("/api/health")
        .then((r) => r.json())
        .then((x) => { const e = $("#serverStatus"); if (e) e.textContent = `서버 저장소 연결됨 · ${x.storage}`; })
        .catch(() => { const e = $("#serverStatus"); if (e) e.textContent = "서버 저장소에 연결되지 않았습니다."; });
    }
  };

  window.globalDragStart = function (e) { e.currentTarget.classList.add("dragging"); e.dataTransfer.setData("text/plain", e.currentTarget.dataset.key); };
  window.globalDragOver = function (e) { e.preventDefault(); };
  window.globalDrop = function (e) {
    e.preventDefault();
    const target = e.target.closest(".prompt-order-item");
    const src = document.querySelector("#globalPromptOrder .dragging");
    if (!target || !src || target === src) return;
    const box = $("#globalPromptOrder");
    const r = target.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) box.insertBefore(src, target);
    else box.insertBefore(src, target.nextSibling);
  };
  window.globalDragEnd = function (e) { e.currentTarget.classList.remove("dragging"); };
  window.moveGlobalPrompt = function (key, dir) {
    const box = $("#globalPromptOrder");
    if (!box) return;
    const items = [...box.children];
    const i = items.findIndex((x) => x.dataset.key === key);
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    if (dir < 0) box.insertBefore(items[i], items[j]);
    else box.insertBefore(items[j], items[i]);
  };

  window.saveAppSettings = function () {
    window.ensureAppSettings();
    const a = db.appSettings;
    if ($("#globalPromptOrder")) {
      a.promptOrder = [...document.querySelectorAll("#globalPromptOrder .prompt-order-item")].map((x) => x.dataset.key);
    }
    if ($("#uiLine")) {
      const old = a.display || {};
      a.display = {
        ...old,
        line: Number($("#uiLine").value),
        paragraphGap: Number($("#uiParagraphGap")?.value ?? old.paragraphGap ?? 12),
        margin: Number($("#uiMargin").value),
        font: Number($("#uiFont").value),
        stageColor: $("#uiStageColor")?.value ?? old.stageColor ?? "#a9a9b5",
        aiColor: $("#uiDialogueColor")?.value ?? old.aiColor ?? "#dedee6",
        userDialogueColor: $("#uiUserDialogueColor")?.value ?? old.userDialogueColor ?? "#dedee6"
      };
      delete a.display.showName;
      delete a.display.nameColor;
    }
    save();
    window.applyDisplaySettings();
    closeModal();
    toast("우주챗 설정 저장 완료");
  };

  /* --- Character Settings Modal (3 tabs: 페르소나 / 유저노트 / 프리셋) --- */
  window.__ujooActivePreset = function () {
    const c = (db.characters || []).find((x) => x.id === selectedChar);
    const ch = c?.chats?.find((x) => x.id === activeChat);
    const id = ch?.presetLocked ? ch.presetId : c?.preset;
    return (db.presets || []).find((p) => p.id === id) || (db.presets || [])[0] || null;
  };

  let noteObserver = null;
  function attachNoteResize() {
    const modal = document.getElementById("modal");
    const note = document.getElementById("csnote");
    if (!modal || !note) return;
    if (noteObserver) { try { noteObserver.disconnect(); } catch (_) {} }
    const initial = note.getBoundingClientRect().height;
    const update = () => {
      const extra = Math.max(0, note.getBoundingClientRect().height - initial);
      modal.style.setProperty("--v67-note-extra", extra + "px");
      modal.classList.toggle("v67-note-expanded", extra > 2);
    };
    if (typeof ResizeObserver !== "undefined") {
      noteObserver = new ResizeObserver(update);
      noteObserver.observe(note);
    }
    note.addEventListener("pointerup", () => requestAnimationFrame(update));
    note.addEventListener("touchend", () => requestAnimationFrame(update), { passive: true });
    note.addEventListener("mouseup", () => requestAnimationFrame(update));
    update();
  }

  window.characterSettingFields = function (c) {
    if (settingTab === "페르소나") {
      const ch = c?.chats?.find((x) => x.id === activeChat);
      const locked = !!ch?.personaLocked;
      const current = locked ? (ch?.personaId || db.appSettings?.activePersonaId) : (db.appSettings?.activePersonaId || ch?.personaId || "");
      const opts = (db.personas || []).map((p) => `<option value="${attr(p.id)}" ${p.id === current ? "selected" : ""}>${esc(p.name || "이름 없음")}</option>`).join("");
      return `<div class="field"><label>이 대화방에서 사용할 페르소나</label><select id="spersona">${opts || '<option value="">등록된 페르소나가 없습니다.</option>'}</select></div>
        <label class="checkrow"><input id="sPersonaLock" type="checkbox" ${locked ? "checked" : ""}> 이 대화방에 페르소나 고정</label>
        <p class="muted" style="line-height:1.6">체크하면 선택한 페르소나가 이 대화방에만 고정돼요. 해제하면 전체에서 선택한 페르소나를 따라가요.</p>`;
    }
    if (settingTab === "유저노트") {
      return `<div class="field"><label>캐릭터 전용 유저노트</label><textarea id="csnote" style="min-height:180px">${esc(c?.note || "")}</textarea></div>`;
    }
    if (settingTab === "프리셋") {
      const ch = activeChat ? c?.chats?.find((x) => x.id === activeChat) : null;
      if (ch) {
        const locked = !!ch.presetLocked;
        const current = locked ? (ch.presetId || c.preset) : (c.preset || db.presets?.[0]?.id || "");
        const options = (db.presets || []).map((p) => `<option value="${attr(p.id)}" ${p.id === current ? "selected" : ""}>${esc(p.name || "이름 없음")}</option>`).join("");
        return `<div class="field"><label>이 대화방에서 사용할 프리셋</label>
          <select id="sRoomPreset">${options || '<option value="">등록된 프리셋이 없습니다.</option>'}</select></div>
          <label class="checkrow"><input id="sPresetLock" type="checkbox" ${locked ? "checked" : ""}> 이 대화방에 프리셋 고정</label>
          <p class="muted" style="line-height:1.6">고정하면 다른 대화방을 다녀와도 이 대화방에서는 선택한 프리셋을 계속 사용해요. 고정을 해제하면 캐릭터의 기본 프리셋을 따라가요.</p>`;
      }
      return `<div class="field"><label>캐릭터 전용 프리셋</label><select id="spreset">${(db.presets || []).map((p) => `<option value="${p.id}" ${c?.preset === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>`;
    }
    return "";
  };

  window.saveCharacterSettings = function (id) {
    const c = (db.characters || []).find((x) => x.id === id);
    if (!c) return;
    if (settingTab === "페르소나") {
      const ch = c.chats?.find((x) => x.id === activeChat);
      if (!ch) { toast("대화방을 찾을 수 없어요."); return; }
      const personaId = document.getElementById("spersona")?.value || "";
      const locked = !!document.getElementById("sPersonaLock")?.checked;
      ch.personaLocked = locked;
      if (locked) ch.personaId = personaId;
      else {
        ch.personaId = "";
        if (personaId) { window.ensureAppSettings(); db.appSettings.activePersonaId = personaId; }
      }
      ch.updated = Date.now();
      save(); closeModal(); render();
      toast(locked ? "이 대화방에 페르소나를 고정했어요." : "전체 페르소나 설정을 적용했어요.");
      return;
    }
    if (settingTab === "프리셋" && activeChat) {
      const ch = c.chats?.find((x) => x.id === activeChat);
      if (!ch) { toast("대화방을 찾을 수 없어요."); return; }
      const presetId = document.getElementById("sRoomPreset")?.value || "";
      const locked = !!document.getElementById("sPresetLock")?.checked;
      ch.presetLocked = locked;
      if (locked) ch.presetId = presetId;
      else delete ch.presetId;
      ch.updated = Date.now();
      save(); closeModal(); render();
      toast(locked ? "이 대화방에 프리셋을 고정했어요." : "캐릭터 기본 프리셋을 사용해요.");
      return;
    }
    if (settingTab === "유저노트") c.note = ($("#csnote") || $("#snote"))?.value ?? c.note;
    else if (settingTab === "프리셋") c.preset = $("#spreset")?.value ?? c.preset;
    save(); closeModal(); render();
    toast("캐릭터 설정 저장 완료");
  };

  window.characterSettings = function (id) {
    const c = (db.characters || []).find((x) => x.id === id);
    if (!c) return;
    settingTab = "페르소나";
    const tabs = ["페르소나", "유저노트", "프리셋"];
    openModal(`<h2>${esc(c.name)} · 캐릭터 설정</h2>
      <div class="settingtabs ujoo-two-row-tabs" id="characterSettingTabs" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tabs.map((x) => `<button type="button" class="${x === settingTab ? "active" : ""}" data-char-tab="${x}" onclick="switchCharacterSettingTab('${id}','${x}')">${x}</button>`).join("")}</div>
      <div id="setfields">${window.characterSettingFields(c)}</div>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">닫기</button><button class="primary" onclick="saveCharacterSettings('${id}')">저장</button></div>`);
    const modal = document.getElementById("modal");
    if (modal) {
      modal.classList.add("v64-unified-settings", "v65-four-settings", "v67-character-settings");
      modal.classList.remove("v67-note-expanded");
      modal.style.removeProperty("--v67-note-extra");
    }
  };

  window.switchCharacterSettingTab = function (id, tab) {
    const c = (db.characters || []).find((x) => x.id === id);
    if (!c) return;
    settingTab = tab;
    const modal = document.getElementById("modal");
    if (modal) {
      modal.classList.remove("v67-note-expanded");
      modal.style.removeProperty("--v67-note-extra");
    }
    document.querySelectorAll("#characterSettingTabs [data-char-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.charTab === tab);
    });
    const fields = document.getElementById("setfields");
    if (fields) fields.innerHTML = window.characterSettingFields(c);
    if (tab === "유저노트") attachNoteResize();
  };

  window.openChatSummarySettings = function () {
    if (selectedChar) window.summarySettings?.(selectedChar);
  };

  // Inject summary button (▤) beside the model-link button in chat composer toolbar
  const prevRenderChat = window.renderChat;
  if (typeof prevRenderChat === "function") {
    window.renderChat = function (m) {
      const result = prevRenderChat.apply(this, arguments);
      const tools = m?.querySelector(".chatdock .chat-tools-left");
      if (tools && !tools.querySelector(".v67-summary-tool")) {
        const link = tools.querySelector(".model-link");
        const gear = [...tools.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "캐릭터 설정");
        if (link && gear) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "tool v67-summary-tool";
          button.setAttribute("aria-label", "요약 설정");
          button.title = "요약 설정";
          button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4.3 8.3A2.83 2.83 0 0 1 8.3 4.3L9.5 5.5 5.5 9.5Z"/><path fill="currentColor" stroke="none" d="M6.7 10.7 10.7 6.7 17.5 13.5 13.5 17.5Z"/><path fill="currentColor" stroke="none" d="M14.4 18.4 18.4 14.4 20.2 20.2Z"/></svg>`;
          button.addEventListener("click", window.openChatSummarySettings);
          link.insertAdjacentElement("afterend", button);
        }
      }
      return result;
    };
  }

  window.applyDisplaySettings();
})();
