/* 우주챗 - public/js/collections.js (프리셋·연결·로어북·페르소나·정규식·확장 통합 관리 모듈) */
(function () {
  const e = (v) => (typeof esc === "function" ? esc(String(v ?? "")) : String(v ?? ""));
  const a = (v) => (typeof attr === "function" ? attr(String(v ?? "")) : e(v));
  const ghApi = "https://api.github.com";

  const ICON_LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.71-1.71"/></svg>';
  const ICON_BOOK = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:20px;height:20px;display:block;stroke:#fff;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8 7h8M8 10h7"/></svg>';

  /* --- Shared Collection List & Kebab Menu --- */
  window.toggleItemMenu = function (btn) {
    const menu = btn.parentElement.querySelector(".item-menu");
    const was = menu.classList.contains("open");
    window.closeItemMenus();
    if (!was) menu.classList.add("open");
  };
  window.closeItemMenus = function () {
    document.querySelectorAll(".item-menu.open").forEach((x) => x.classList.remove("open"));
  };
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest(".item-menu-wrap")) window.closeItemMenus();
  });

  window.deleteCollectionItem = function (key, id) {
    const item = (db[key] || []).find((x) => x.id === id);
    if (!item) return;
    window.ujooConfirm(`'${item.name || "이 항목"}'을(를) 삭제할까요?`, () => {
      db[key] = (db[key] || []).filter((x) => x.id !== id);
      save(); render(); toast("삭제했어요.");
    }, { title: "항목 삭제", yes: "삭제" });
  };

  window.renderCollection = function (key, title, desc) {
    if (key === "extensions") { window.renderExtensions(); return; }
    const main = document.getElementById("main");
    if (!main) return;
    const items = Array.isArray(db[key]) ? db[key] : [];
    const defaultGlyph = { presets: "✧", connections: ICON_LINK, lorebooks: ICON_BOOK, personas: "♙", regex: ".*" }[key] || "＋";

    const listHtml = items.length
      ? items.map((it) => {
          const isPersona = key === "personas";
          const isConn = key === "connections";
          const avatarHtml = isPersona && it.image ? `<img src="${a(it.image)}" alt="">` : defaultGlyph;
          const avatarCls = isPersona ? "avatar round-avatar" : isConn ? "avatar connection-link-icon" : "avatar";
          const subtitle = isPersona
            ? String(it.description || it.intro || "").trim()
            : itemDesc(key, it);
          const dragHandle = isConn
            ? `<span class="conn-drag-handle" draggable="true" title="드래그해서 순서 이동" aria-label="순서 이동">⠿</span>`
            : "";
          return `<div class="listitem compact-item${isConn ? " conn-draggable-item" : ""}"${isConn ? ` data-conn-id="${a(it.id)}"` : ""}>
            ${dragHandle}
            <div class="${avatarCls}">${avatarHtml}</div>
            <div class="compact-item-info">
              <div class="itemtitle">${e(it.name || it.title || "이름 없음")}</div>
              <div class="muted" ${isPersona && !subtitle ? 'style="display:none"' : ""}>${e(subtitle)}</div>
            </div>
            <div class="item-menu-wrap">
              <button class="item-kebab" aria-label="항목 메뉴" onclick="toggleItemMenu(this)">⋮</button>
              <div class="item-menu">
                <button onclick="editItem('${key}','${it.id}');closeItemMenus()">편집</button>
                <button class="menu-delete" onclick="deleteCollectionItem('${key}','${it.id}')">삭제</button>
              </div>
            </div>
          </div>`;
        }).join("")
      : '<div class="empty">등록된 항목이 없습니다.</div>';

    main.innerHTML = `<div class="heading"><div><div class="eyebrow">WORKSPACE SETTINGS</div><h1>${title}</h1><div class="sub">${desc}</div></div><button class="primary" onclick="editItem('${key}')">＋ 추가</button></div><div class="panel${key === "connections" ? " conn-drag-list" : ""}">${listHtml}</div>`;

    if (key === "connections" && items.length > 1) {
      setupConnectionDrag(main.querySelector(".conn-drag-list"));
    }

    if (key === "presets" || key === "personas") {
      window.ensureAppSettings?.();
      const selected = key === "presets"
        ? (db.appSettings.defaultPresetId || items[0]?.id || "")
        : (db.appSettings.defaultPersonaId || items[0]?.id || "");
      const label = key === "presets" ? "기본 프리셋" : "기본 페르소나";
      const box = document.createElement("div");
      box.className = "panel v57-default-setting";
      box.innerHTML = `<div class="field"><label>${label}</label><select id="v57DefaultChoice">${items.map((it) => `<option value="${a(it.id)}" ${it.id === selected ? "selected" : ""}>${e(it.name || "이름 없음")}</option>`).join("") || '<option value="">등록된 항목이 없습니다.</option>'}</select></div><button class="secondary" type="button" onclick="v57SaveDefault('${key}')">기본값 저장</button>`;
      const firstPanel = main.querySelector(".panel");
      if (firstPanel) main.insertBefore(box, firstPanel);
      else main.appendChild(box);
    }
  };

  function setupConnectionDrag(container) {
    if (!container || container.dataset.connDragReady === "1") return;
    container.dataset.connDragReady = "1";
    let dragged = null;
    let initialOrder = "";

    const getOrder = () => [...container.querySelectorAll(".conn-draggable-item")].map((el) => el.dataset.connId).filter(Boolean);
    const moveRowAtY = (clientY) => {
      if (!dragged) return;
      const siblings = [...container.querySelectorAll(".conn-draggable-item")].filter((el) => el !== dragged);
      let beforeEl = null;
      for (const el of siblings) {
        const r = el.getBoundingClientRect();
        if (clientY < r.top + r.height / 2) { beforeEl = el; break; }
      }
      if (beforeEl) container.insertBefore(dragged, beforeEl);
      else container.appendChild(dragged);
    };
    const commitOrder = () => {
      if (!dragged) return;
      dragged.classList.remove("conn-dragging");
      const nextIds = getOrder();
      dragged = null;
      if (nextIds.join(",") === initialOrder) return;
      const byId = new Map((db.connections || []).map((x) => [String(x.id), x]));
      const reordered = nextIds.map((id) => byId.get(id)).filter(Boolean);
      const remaining = (db.connections || []).filter((x) => !nextIds.includes(String(x.id)));
      db.connections = [...reordered, ...remaining];
      save();
      toast("모델 순서를 저장했어요.");
    };

    // Desktop HTML5 drag & drop
    container.addEventListener("dragstart", (ev) => {
      const handle = ev.target.closest(".conn-drag-handle");
      if (!handle) { ev.preventDefault(); return; }
      dragged = handle.closest(".conn-draggable-item");
      if (!dragged) { ev.preventDefault(); return; }
      initialOrder = getOrder().join(",");
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", dragged.dataset.connId || "");
      dragged.classList.add("conn-dragging");
    });
    container.addEventListener("dragover", (ev) => {
      if (!dragged) return;
      ev.preventDefault();
      moveRowAtY(ev.clientY);
    });
    container.addEventListener("drop", (ev) => {
      if (!dragged) return;
      ev.preventDefault();
      commitOrder();
    });
    container.addEventListener("dragend", () => commitOrder());

    // Mobile touch drag & drop
    container.addEventListener("touchstart", (ev) => {
      const handle = ev.target.closest(".conn-drag-handle");
      if (!handle) return;
      dragged = handle.closest(".conn-draggable-item");
      if (!dragged) return;
      initialOrder = getOrder().join(",");
      dragged.classList.add("conn-dragging");
    }, { passive: true });
    container.addEventListener("touchmove", (ev) => {
      if (!dragged || !ev.touches?.[0]) return;
      ev.preventDefault();
      moveRowAtY(ev.touches[0].clientY);
    }, { passive: false });
    container.addEventListener("touchend", () => commitOrder());
    container.addEventListener("touchcancel", () => commitOrder());
  }

  window.v57SaveDefault = function (key) {
    const id = document.getElementById("v57DefaultChoice")?.value || "";
    window.ensureAppSettings?.();
    if (key === "presets") db.appSettings.defaultPresetId = id;
    else db.appSettings.defaultPersonaId = id;
    save();
    toast(key === "presets" ? "기본 프리셋을 저장했어요." : "기본 페르소나를 저장했어요.");
  };

  /* --- Presets (multi-prompt folder drag & drop editor) --- */
  function normalizeFolders(preset) {
    const arr = Array.isArray(preset?.prompts) ? preset.prompts : [];
    return arr.map((folder, fi) => {
      const folderName = folder.folder || folder.name || `프롬프트 폴더 ${fi + 1}`;
      const items = Array.isArray(folder.items)
        ? folder.items
        : [{ name: folder.promptName || "프롬프트 1", content: folder.content || "" }];
      return {
        folder: folderName,
        items: items.map((item, ii) => ({ name: item.name || `프롬프트 ${ii + 1}`, content: item.content || "" }))
      };
    });
  }
  function promptMarkup(item) {
    return `<div class="v57-prompt-entry">
      <div class="v57-prompt-entry-head"><span class="v58-drag-handle" draggable="true" data-drag-kind="prompt" title="프롬프트 순서 이동">⠿</span><input class="promptname" value="${a(item.name)}" placeholder="프롬프트 이름"><button type="button" class="v57-remove-prompt" onclick="this.closest('.v57-prompt-entry').remove()">삭제</button></div>
      <textarea class="foldercontent" placeholder="프롬프트 내용">${e(item.content)}</textarea>
    </div>`;
  }
  function folderMarkup(folder) {
    return `<details class="prompt-folder v57-folder" open>
      <summary><span class="v58-drag-handle" draggable="true" data-drag-kind="folder" title="폴더 순서 이동" onclick="event.preventDefault();event.stopPropagation()">⠿</span><span class="v57-folder-title">${e(folder.folder)}</span><span class="v57-remove-folder" onclick="event.preventDefault();event.stopPropagation();this.closest('details').remove()">✕</span></summary>
      <input class="foldername" value="${a(folder.folder)}" placeholder="폴더 이름">
      <div class="v57-prompt-items">${folder.items.map(promptMarkup).join("")}</div>
      <button type="button" class="secondary" onclick="v57AddPrompt(this)">＋ 이 폴더에 프롬프트 추가</button>
    </details>`;
  }

  window.v57AddPrompt = function (button) {
    const box = button.closest(".prompt-folder")?.querySelector(".v57-prompt-items");
    if (!box) return;
    const d = document.createElement("div");
    d.className = "v57-prompt-entry";
    d.innerHTML = `<div class="v57-prompt-entry-head"><span class="v58-drag-handle" draggable="true" data-drag-kind="prompt" title="프롬프트 순서 이동">⠿</span><input class="promptname" value="새 프롬프트" placeholder="프롬프트 이름"><button type="button" class="v57-remove-prompt" onclick="this.closest('.v57-prompt-entry').remove()">삭제</button></div><textarea class="foldercontent" placeholder="프롬프트 내용"></textarea>`;
    box.appendChild(d);
  };
  window.addPromptFolder = function () {
    const d = document.createElement("details");
    d.className = "prompt-folder v57-folder";
    d.open = true;
    d.innerHTML = `<summary><span class="v58-drag-handle" draggable="true" data-drag-kind="folder" title="폴더 순서 이동" onclick="event.preventDefault();event.stopPropagation()">⠿</span><span class="v57-folder-title">새 프롬프트 폴더</span><span class="v57-remove-folder" onclick="event.preventDefault();event.stopPropagation();this.closest('details').remove()">✕</span></summary><input class="foldername" value="새 프롬프트 폴더" placeholder="폴더 이름"><div class="v57-prompt-items"><div class="v57-prompt-entry"><div class="v57-prompt-entry-head"><span class="v58-drag-handle" draggable="true" data-drag-kind="prompt" title="프롬프트 순서 이동">⠿</span><input class="promptname" value="프롬프트 1" placeholder="프롬프트 이름"><button type="button" class="v57-remove-prompt" onclick="this.closest('.v57-prompt-entry').remove()">삭제</button></div><textarea class="foldercontent" placeholder="프롬프트 내용"></textarea></div></div><button type="button" class="secondary" onclick="v57AddPrompt(this)">＋ 이 폴더에 프롬프트 추가</button>`;
    document.getElementById("promptfolders")?.appendChild(d);
  };

  function setupPromptDrag() {
    const root = document.getElementById("promptfolders");
    if (!root || root.dataset.v58DragReady === "1") return;
    root.dataset.v58DragReady = "1";
    let dragged = null;
    let kind = "";
    const insertByY = (container, target, node, ev) => {
      if (!container || !target || !node || target === node) return;
      const r = target.getBoundingClientRect();
      container.insertBefore(node, ev.clientY > r.top + r.height / 2 ? target.nextSibling : target);
    };
    root.addEventListener("dragstart", (ev) => {
      const handle = ev.target.closest(".v58-drag-handle");
      if (!handle) return;
      kind = handle.dataset.dragKind || "";
      dragged = kind === "folder" ? handle.closest(".v57-folder") : handle.closest(".v57-prompt-entry");
      if (!dragged) { ev.preventDefault(); return; }
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", kind);
      dragged.classList.add("v58-dragging");
    });
    root.addEventListener("dragend", () => {
      root.querySelectorAll(".v58-dragging,.v58-drag-over").forEach((el) => el.classList.remove("v58-dragging", "v58-drag-over"));
      dragged = null; kind = "";
    });
    root.addEventListener("dragover", (ev) => {
      if (!dragged) return;
      const folderTarget = ev.target.closest(".v57-folder");
      const promptTarget = ev.target.closest(".v57-prompt-entry");
      if (kind === "folder") {
        ev.preventDefault();
        if (folderTarget && folderTarget.parentElement === root && folderTarget !== dragged) {
          insertByY(root, folderTarget, dragged, ev);
        }
      } else if (promptTarget && promptTarget !== dragged && promptTarget.parentElement === dragged.parentElement) {
        ev.preventDefault();
        insertByY(dragged.parentElement, promptTarget, dragged, ev);
      }
    });
    root.addEventListener("drop", (ev) => { if (dragged) ev.preventDefault(); });
  }

  window.editPreset = function (id) {
    const x = (db.presets || []).find((v) => v.id === id) || { name: "", context: 128000, max: 4096, temperature: 0.8, top_p: 0.95, top_k: 40, frequency: 0, presence: 0, prompts: [] };
    const folders = normalizeFolders(x);
    openModal(`<h2>${id ? "프리셋 편집" : "새 프리셋"}</h2>
      <div class="field"><label>프리셋 이름</label><input id="pname" value="${a(x.name)}"></div>
      <div class="two">
        <div class="field"><label>Context Size</label><input id="pcontext" type="number" value="${Number(x.context) || 128000}"></div>
        <div class="field"><label>Max Response</label><input id="pmax" type="number" value="${Number(x.max) || 4096}"></div>
        <div class="field"><label>Temperature</label><input id="ptemp" type="number" step=".05" value="${x.temperature ?? 0.8}"></div>
        <div class="field"><label>Top P</label><input id="ptopp" type="number" step=".01" value="${x.top_p ?? 0.95}"></div>
        <div class="field"><label>Top K</label><input id="ptopk" type="number" value="${x.top_k ?? 40}"></div>
        <div class="field"><label>Frequency penalty</label><input id="pfreq" type="number" step=".1" value="${x.frequency ?? 0}"></div>
        <div class="field"><label>Presence penalty</label><input id="ppres" type="number" step=".1" value="${x.presence ?? 0}"></div>
      </div>
      <div class="sectiontitle">프롬프트 폴더</div>
      <p class="muted">폴더 안에 프롬프트를 여러 개 추가할 수 있어요. 저장된 모든 프롬프트가 폴더 순서대로 AI에게 전송됩니다.</p>
      <div id="promptfolders">${folders.map(folderMarkup).join("")}</div>
      <button type="button" class="secondary" onclick="addPromptFolder()">＋ 프롬프트 폴더 추가</button>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="savePreset('${id || ""}')">저장</button></div>`);
    setupPromptDrag();
  };

  window.savePreset = function (id) {
    const x = (db.presets || []).find((v) => v.id === id) || { id: uid() };
    x.name = document.getElementById("pname")?.value || "이름 없음";
    delete x.model;
    x.context = Number(document.getElementById("pcontext")?.value) || 128000;
    x.max = Number(document.getElementById("pmax")?.value) || 4096;
    const readNum = (elId, fallback) => {
      const raw = document.getElementById(elId)?.value;
      const n = Number(raw);
      return raw !== "" && raw !== undefined && Number.isFinite(n) ? n : fallback;
    };
    x.temperature = readNum("ptemp", 0.8);
    x.top_p = readNum("ptopp", 0.95);
    x.top_k = readNum("ptopk", 40);
    x.frequency = readNum("pfreq", 0);
    x.presence = readNum("ppres", 0);
    delete x.reasoningEffort;
    x.prompts = [...document.querySelectorAll("#promptfolders .prompt-folder")].map((d) => ({
      folder: d.querySelector(".foldername")?.value || "이름 없는 폴더",
      items: [...d.querySelectorAll(".v57-prompt-entry")].map((el, i) => ({
        name: el.querySelector(".promptname")?.value || `프롬프트 ${i + 1}`,
        content: el.querySelector(".foldercontent")?.value || ""
      }))
    }));
    if (!id) db.presets.push(x);
    save(); closeModal(); render(); toast("프리셋 저장 완료");
  };

  /* --- Model Connections (OpenRouter / NanoGPT + optional Flex endpoint) --- */
  window.providerChanged = function () {
    window._modelCatalog = [];
    if ($("#mmodel")) $("#mmodel").innerHTML = '<option value="">모델 목록을 검색하세요</option>';
    if ($("#mflex")) { $("#mflex").innerHTML = '<option value="">엔드포인트 선택</option>'; $("#mflex").disabled = true; }
    if ($("#mflexBadge")) { $("#mflexBadge").className = "flex-badge pending"; $("#mflexBadge").textContent = "Flex 확인 전"; }
  };

  window.filterModelOptions = function () {
    const q = ($("#mmodelsearch")?.value || "").trim().toLocaleLowerCase();
    const sel = $("#mmodel");
    const all = window._modelCatalog || [];
    if (!sel) return;
    const matches = q ? all.filter((m) => (String(m.id || "") + " " + String(m.name || "")).toLocaleLowerCase().includes(q)) : all;
    const current = sel.value;
    sel.innerHTML = '<option value="">' + (q ? "검색 결과에서 선택" : "모델 선택") + "</option>" +
      matches.map((m) => `<option value="${a(m.id)}">${e(m.name)} · ${e(m.id)}</option>`).join("");
    if (current && matches.some((m) => m.id === current)) sel.value = current;
    if (q && !matches.length) sel.innerHTML = `<option value="">“${e(q)}” 검색 결과가 없습니다</option>`;
    const status = $("#modelSearchStatus");
    if (status) status.textContent = q ? `${matches.length}개 모델 검색됨` : `전체 ${all.length}개 모델`;
  };

  window.loadProviderModels = async function () {
    if (Array.isArray(window._modelCatalog) && window._modelCatalog.length > 0) {
      window.filterModelOptions();
      return;
    }
    const provider = $("#mprovider")?.value;
    const key = $("#mkey")?.value.trim();
    const btn = document.querySelector('#modal button[onclick="loadProviderModels()"]');
    if (!key) { toast("API Key를 먼저 입력해 주세요."); return; }
    const url = provider === "NanoGPT" ? "https://api.nano-gpt.com/api/v1/models" : "https://openrouter.ai/api/v1/models";
    try {
      if (btn) btn.textContent = "불러오는 중…";
      const res = await fetch(url, { headers: { Authorization: "Bearer " + key } });
      if (!res.ok) throw new Error("모델 목록 조회 실패 (" + res.status + ")");
      const data = await res.json();
      const arr = Array.isArray(data.data) ? data.data : (Array.isArray(data.models) ? data.models : []);
      window._modelCatalog = arr.map((m) => ({ id: m.id || m.model, name: m.name || m.id || m.model })).filter((m) => m.id);
      const q = ($("#mmodelsearch")?.value || "").trim().toLocaleLowerCase();
      window.filterModelOptions();
      const matches = q ? window._modelCatalog.filter((m) => (String(m.id) + " " + String(m.name)).toLocaleLowerCase().includes(q)) : window._modelCatalog;
      toast(q ? `${matches.length}개 모델을 찾았어요.` : `${window._modelCatalog.length}개 모델을 불러왔어요.`);
    } catch (err) {
      toast(err.message || "모델 목록을 불러오지 못했어요.");
    } finally {
      if (btn) btn.textContent = "검색";
    }
  };

  window.loadFlexOptions = async function (preselect = "") {
    const model = $("#mmodel")?.value;
    const provider = $("#mprovider")?.value;
    const key = $("#mkey")?.value.trim();
    const sel = $("#mflex");
    const badge = $("#mflexBadge");
    if (!model || !key || !sel) return;
    sel.disabled = true;
    sel.innerHTML = '<option value="">엔드포인트 선택</option>';
    if (badge) { badge.className = "flex-badge pending"; badge.textContent = "Flex 확인 중"; }
    try {
      let url;
      if (provider === "NanoGPT") {
        url = "https://api.nano-gpt.com/api/models/" + encodeURIComponent(model) + "/providers";
      } else {
        const parts = model.split("/");
        if (parts.length < 2) throw new Error("모델 ID 형식을 확인해 주세요.");
        url = "https://openrouter.ai/api/v1/models/" + parts.map(encodeURIComponent).join("/") + "/endpoints";
      }
      const res = await fetch(url, { headers: { Authorization: "Bearer " + key } });
      if (!res.ok) throw new Error("Flex 엔드포인트 조회 실패 (" + res.status + ")");
      const data = await res.json();
      const rows = Array.isArray(data.data?.endpoints) ? data.data.endpoints
        : Array.isArray(data.providers) ? data.providers
        : Array.isArray(data.endpoints) ? data.endpoints : [];
      const flex = rows.filter((v) => {
        const tier = String(v.service_tier || "").toLowerCase();
        const tag = String(v.tag || "").toLowerCase();
        return tier === "flex" || /(^|\/)flex$/.test(tag);
      });
      const unique = [...new Map(flex.map((v) => {
        const id = String(v.tag || v.endpoint_slug || v.slug || "").trim();
        return [id, { id, label: v.name || v.provider_name || id }];
      }).filter(([id]) => id)).values()];
      sel.innerHTML = '<option value="">엔드포인트 선택</option>' +
        unique.map((v) => `<option value="${a(v.id)}">${e(v.label)} · ${e(v.id)}</option>`).join("");
      if (unique.length) {
        sel.disabled = false;
        if (badge) { badge.className = "flex-badge available"; badge.textContent = "Flex 모델 사용 가능"; }
        if (preselect && unique.some((v) => v.id === preselect)) sel.value = preselect;
      } else {
        sel.disabled = true;
        sel.innerHTML = '<option value="">사용 가능한 Flex 엔드포인트 없음</option>';
        if (badge) { badge.className = "flex-badge unavailable"; badge.textContent = "Flex 모델 사용 불가"; }
      }
    } catch (err) {
      sel.disabled = true;
      sel.innerHTML = '<option value="">엔드포인트 확인 불가</option>';
      if (badge) { badge.className = "flex-badge pending"; badge.textContent = "Flex 확인 실패"; }
      toast(err.message || "Flex 엔드포인트를 확인하지 못했어요.");
    }
  };

  window.editConnection = function (id) {
    const x = (db.connections || []).find((v) => v.id === id) || { name: "", provider: "OpenRouter", model: "", key: "", flexProvider: "", base: "" };
    openModal(`<h2>${id ? "모델 연결 편집" : "새 모델 연결"}</h2>
      <div class="field"><label>연결 이름</label><input id="mname" value="${a(x.name)}" placeholder="예: Gemini"></div>
      <div class="field"><label>프로바이더</label><select id="mprovider" onchange="providerChanged()"><option value="OpenRouter" ${x.provider === "OpenRouter" ? "selected" : ""}>OpenRouter</option><option value="NanoGPT" ${x.provider === "NanoGPT" ? "selected" : ""}>NanoGPT</option></select></div>
      <div class="field"><label>API Key</label><input id="mkey" type="password" value="${a(x.key)}" placeholder="API Key 입력"></div>
      <div class="field"><label>모델 검색</label><div style="display:flex;gap:7px"><input id="mmodelsearch" placeholder="모델명 또는 모델 ID 검색" oninput="filterModelOptions()" style="flex:1"><button class="secondary" onclick="loadProviderModels()">검색</button></div><div id="modelSearchStatus" class="muted"></div></div>
      <div class="field"><label class="model-label-row">모델 <span id="mflexBadge" class="flex-badge pending">Flex 확인 전</span></label><select id="mmodel" onchange="loadFlexOptions()"><option value="${a(x.model)}">${x.model ? e(x.model) : "먼저 모델 목록을 불러오세요"}</option></select></div>
      <div class="field"><label>Flex 엔드포인트 (선택)</label><select id="mflex" disabled><option value="">엔드포인트 선택</option></select><div class="muted">Flex 엔드포인트가 있으면 선택하세요. 선택하지 않으면 일반 모델 엔드포인트로 연결합니다.</div></div>
      <div class="field"><label>추론 강도 (Reasoning)</label><select id="mreasoning">
        <option value="default" ${!x.reasoningEffort || x.reasoningEffort === "default" ? "selected" : ""}>기본값 (자동)</option>
        <option value="none" ${x.reasoningEffort === "none" ? "selected" : ""}>없음 (None)</option>
        <option value="minimal" ${x.reasoningEffort === "minimal" ? "selected" : ""}>Minimal</option>
        <option value="low" ${x.reasoningEffort === "low" ? "selected" : ""}>Low</option>
        <option value="medium" ${x.reasoningEffort === "medium" ? "selected" : ""}>Medium</option>
        <option value="high" ${x.reasoningEffort === "high" ? "selected" : ""}>High</option>
        <option value="xhigh" ${x.reasoningEffort === "xhigh" ? "selected" : ""}>XHigh</option>
      </select><div class="muted">기본값으로 두면 추론 강도를 전송하지 않고 모델 기본 동작을 따릅니다.</div></div>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveConnection('${id || ""}')">저장</button></div>`);
    if (x.model) {
      setTimeout(() => {
        const sel = $("#mmodel");
        if (sel) {
          if (![...sel.options].some((v) => v.value === x.model)) sel.add(new Option(x.model, x.model));
          sel.value = x.model;
          window.loadFlexOptions(x.flexProvider);
        }
      }, 0);
    }
  };

  window.saveConnection = function (id) {
    const existing = (db.connections || []).find((v) => v.id === id);
    const x = existing || { id: uid() };
    const model = document.getElementById("mmodel")?.value || "";
    const flex = document.getElementById("mflex")?.value || "";
    const provider = document.getElementById("mprovider")?.value || "OpenRouter";
    const key = document.getElementById("mkey")?.value.trim() || "";
    if (!model) { toast("모델을 선택해 주세요."); return; }
    if (!key) { toast("API Key를 입력해 주세요."); return; }
    x.name = document.getElementById("mname")?.value.trim() || model;
    x.provider = provider;
    x.key = key;
    x.model = model;
    x.base = provider === "NanoGPT" ? "https://api.nano-gpt.com/api/v1" : "https://openrouter.ai/api/v1";
    x.flexProvider = flex;
    x.flexOnly = !!flex;
    x.providerRouting = flex ? { only: [flex], allow_fallbacks: false } : null;
    x.reasoningEffort = document.getElementById("mreasoning")?.value || "default";
    if (!existing) db.connections.push(x);
    const c = (db.characters || []).find((v) => v.id === selectedChar);
    if (c && (!c.connectionId || c.connectionId === id)) c.connectionId = x.id;
    save(); closeModal(); render();
    toast(flex ? "Flex 전용 모델 연결 저장 완료" : "일반 모델 연결 저장 완료");
  };

  /* --- Personas, Lorebooks, Regex & Generic Dispatch --- */
  window.v65LoadPersonaImage = function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("이미지 파일을 선택해 주세요."); input.value = ""; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const hidden = document.getElementById("ipersonaImage");
      const preview = document.getElementById("personaImagePreview");
      if (hidden) hidden.value = value;
      if (preview) preview.innerHTML = `<img src="${value}" alt="대표 이미지">`;
    };
    reader.onerror = () => toast("이미지를 읽지 못했어요.");
    reader.readAsDataURL(file);
  };

  window.v65SavePersona = function (id) {
    const x = (db.personas || []).find((v) => v.id === id) || { id: uid(), image: "" };
    x.name = document.getElementById("iname")?.value.trim() || "이름 없음";
    const imgEl = document.getElementById("ipersonaImage");
    x.image = imgEl ? imgEl.value : (x.image ?? "");
    if (!x.image) { delete x.avatar; delete x.icon; delete x.photo; delete x.img; }
    x.description = document.getElementById("idescription")?.value.trim() || "";
    x.intro = x.description;
    x.content = document.getElementById("icontent")?.value || "";
    if (!id) db.personas.push(x);
    save(); closeModal(); render(); toast("페르소나 저장 완료");
  };

  window.editItemOther = function (key, id) {
    if (key === "personas") {
      const x = (db.personas || []).find((v) => v.id === id) || { name: "", description: "", content: "", image: "" };
      openModal(`<h2>${id ? "페르소나 편집" : "새 페르소나"}</h2>
        <div class="field"><label>페르소나 이름</label><input id="iname" value="${a(x.name || "")}"></div>
        <div class="field"><label>대표 이미지</label>
          <div id="personaImagePreview" class="v65-persona-preview">${x.image ? `<img src="${a(x.image)}" alt="대표 이미지">` : ""}</div>
          <input id="personaImageFile" type="file" accept="image/*" onchange="v65LoadPersonaImage(this)">
          <input id="ipersonaImage" type="hidden" value="${a(x.image || "")}">
        </div>
        <div class="field"><label>한 줄 소개</label><input id="idescription" maxlength="120" value="${a(x.description || x.intro || "")}" placeholder="목록에서 이름 아래에 표시되는 소개"></div>
        <div class="field"><label>페르소나 본문</label><textarea id="icontent" class="v65-resizable" placeholder="AI에게 전달할 페르소나 본문">${e(x.content || "")}</textarea></div>
        <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="v65SavePersona('${id || ""}')">저장</button></div>
        ${id ? `<button class="secondary" style="width:100%;margin-top:10px;color:#ff9b9b" onclick="removeItem('personas','${id}')">삭제</button>` : ""}`);
      document.getElementById("modal")?.classList.remove("v65-four-settings");
      return;
    }
    if (key === "lorebooks") {
      const x = (db.lorebooks || []).find((v) => v.id === id) || { name: "", keywords: "", content: "", referenceMode: "current", referenceTurns: 3, scope: "character", global: false };
      const mode = x.referenceMode || "current";
      const isGlobal = x.global === true || x.scope === "global" || x.scope === "전역";
      openModal(`<h2>${id ? "로어북 편집" : "새 로어북"}</h2>
        <div class="field"><label>로어북 이름</label><input id="iname" value="${a(x.name)}"></div>
        <!-- [feat:global-lorebook] -->
        <label class="checkrow" style="margin-bottom:10px"><input type="checkbox" id="iloreGlobal" ${isGlobal ? "checked" : ""}> 전역 로어북 (모든 캐릭터에 자동 적용)</label>
        <div class="field"><label>활성 키워드 (쉼표로 구분)</label><input id="ikeywords" value="${a(x.keywords || "")}"></div>
        <div class="field"><label>내용</label><textarea id="icontent">${e(x.content || "")}</textarea></div>
        <div class="field"><label>키워드 참고 범위</label><select id="iloreMode" onchange="document.getElementById('iloreTurnsWrap').style.display=this.value==='recent'?'':'none'">
          <option value="current" ${mode === "current" ? "selected" : ""}>이번 턴만</option>
          <option value="recent" ${mode === "recent" ? "selected" : ""}>최근 N턴</option>
        </select></div>
        <div class="field" id="iloreTurnsWrap" style="${mode === "recent" ? "" : "display:none"}"><label>참고할 턴 수 (현재 턴 포함)</label><input id="iloreTurns" type="number" min="1" max="100" value="${Math.max(1, Number(x.referenceTurns) || 3)}"></div>
        <p class="muted">이번 턴만은 지금 입력하는 메시지에서 키워드를 찾습니다. 최근 N턴은 현재 입력을 포함해 지정한 사용자 턴 수만큼 확인합니다.</p>
        <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveItemOther('lorebooks','${id || ""}')">저장</button></div>`);
      return;
    }
    const x = (db[key] || []).find((v) => v.id === id) || { name: "", description: "" };
    openModal(`<h2>${id ? "편집" : "새 항목"}</h2>
      <div class="field"><label>이름</label><input id="iname" value="${a(x.name || "")}"></div>
      <div class="field"><label>설명</label><textarea id="idescription">${e(x.description || "")}</textarea></div>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveItemOther('${key}','${id || ""}')">저장</button></div>`);
  };

  window.saveItemOther = function (key, id) {
    if (key === "personas") { window.v65SavePersona(id); return; }
    if (key === "lorebooks") {
      const x = (db.lorebooks || []).find((v) => v.id === id) || { id: uid() };
      x.name = document.getElementById("iname")?.value || "이름 없음";
      x.keywords = document.getElementById("ikeywords")?.value || "";
      x.content = document.getElementById("icontent")?.value || "";
      x.referenceMode = document.getElementById("iloreMode")?.value || "current";
      x.referenceTurns = Math.max(1, Math.min(100, Number(document.getElementById("iloreTurns")?.value) || 3));
      /* [feat:global-lorebook] */
      const isGlobal = !!document.getElementById("iloreGlobal")?.checked;
      x.global = isGlobal;
      x.scope = isGlobal ? "global" : "character";
      if (!id) db.lorebooks.push(x);
      save(); closeModal(); render(); toast("로어북 저장 완료");
      return;
    }
    const x = (db[key] || []).find((v) => v.id === id) || { id: uid() };
    x.name = document.getElementById("iname")?.value || "이름 없음";
    x.description = document.getElementById("idescription")?.value || "";
    if (!id) db[key].push(x);
    save(); closeModal(); render(); toast("저장 완료");
  };

  window.editItem = function (key, id) {
    ensureCollectionArrays();
    if (!Array.isArray(db[key])) db[key] = [];
    if (key === "presets") { window.editPreset(id); return; }
    if (key === "connections") { window.editConnection(id); return; }
    if (key === "regex") {
      const x = db.regex.find((v) => v.id === id) || { id: "", name: "", pattern: "", replacement: "", description: "", pipeline: "display", scope: "global", flags: "gi", targets: ["user", "ai", "wi", "cot", "memory"], enabled: true };
      const flags = ["g", "i", "m", "s", "u", "y"];
      const targetLabels = { user: "사용자", ai: "AI", wi: "WI", cot: "CoT", memory: "기억" };
      const pipeline = x.pipeline || "display";
      const scope = x.scope || "global";
      const selectedTargets = x.targets || ["user", "ai", "wi", "cot", "memory"];
      openModal(`<h2>${id ? "정규식 편집" : "새 정규식 규칙"}</h2>
        <div class="field"><label>규칙 이름</label><input id="iname" value="${a(x.name)}"></div>
        <div class="field"><label>파이프라인</label><div class="regex-choice-row">${[["prompt", "프롬프트"], ["response", "응답"], ["display", "화면 표시"]].map(([v, t]) => `<button type="button" class="${pipeline === v ? "active" : ""}" onclick="setRegexChoice('pipeline','${v}',this)">${t}</button>`).join("")}</div><input type="hidden" id="ipipeline" value="${pipeline}"></div>
        <div class="field"><label>범위</label><div class="regex-choice-row">${[["global", "전역"], ["character", "캐릭터"], ["chat", "채팅"]].map(([v, t]) => `<button type="button" class="${scope === v ? "active" : ""}" onclick="setRegexChoice('scope','${v}',this)">${t}</button>`).join("")}</div><input type="hidden" id="iscope" value="${scope}"></div>
        <div class="field"><label>적용 대상</label><div class="regex-targets">${Object.entries(targetLabels).map(([v, t]) => `<label class="checkrow"><input type="checkbox" class="iregex-target" value="${v}" ${selectedTargets.includes(v) ? "checked" : ""}>${t}</label>`).join("")}</div></div>
        <div class="field"><label>패턴</label><textarea id="ipattern" rows="4">${e(x.pattern || "")}</textarea><div class="regex-flags">${flags.map((f) => `<label><input type="checkbox" class="iregex-flag" value="${f}" ${(x.flags || "gi").includes(f) ? "checked" : ""}> ${f}</label>`).join("")}</div></div>
        <div class="field"><label>교체할 내용</label><textarea id="ireplacement" rows="5">${e(x.replacement || "")}</textarea></div>
        <div class="field"><label>설명</label><textarea id="idescription" rows="3">${e(x.description || "")}</textarea></div>
        <label class="checkrow"><input type="checkbox" id="ienabled" ${x.enabled !== false ? "checked" : ""}> 규칙 활성화</label>
        <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveItem('regex','${id || ""}')">저장</button></div>
        ${id ? `<button class="secondary" style="width:100%;margin-top:10px;color:#ff9b9b" onclick="removeItem('regex','${id}')">삭제</button>` : ""}`);
      return;
    }
    if (["lorebooks", "personas", "extensions"].includes(key)) {
      window.editItemOther(key, id);
      return;
    }
    toast("이 항목의 편집 기능을 찾을 수 없습니다.");
  };

  window.saveItem = function (key, id) {
    ensureCollectionArrays();
    if (!Array.isArray(db[key])) db[key] = [];
    if (key === "regex") {
      const x = id ? db.regex.find((v) => v.id === id) : { id: uid() };
      if (!x) return;
      x.name = $("#iname")?.value.trim() || "이름 없음";
      x.pipeline = $("#ipipeline")?.value || "display";
      x.scope = $("#iscope")?.value || "global";
      x.targets = [...document.querySelectorAll(".iregex-target:checked")].map((el) => el.value);
      x.pattern = $("#ipattern")?.value || "";
      x.replacement = $("#ireplacement")?.value || "";
      x.description = $("#idescription")?.value || "";
      x.flags = [...document.querySelectorAll(".iregex-flag:checked")].map((el) => el.value).join("");
      x.enabled = $("#ienabled")?.checked !== false;
      if (!id) db.regex.push(x);
      save(); closeModal(); render(); toast("정규식 규칙 저장 완료");
      return;
    }
    if (["lorebooks", "personas", "extensions"].includes(key)) {
      window.saveItemOther(key, id);
      return;
    }
    toast("이 항목의 저장 기능을 찾을 수 없습니다.");
  };

  /* --- GitHub Extensions Manager --- */
  function repoFromUrl(raw) {
    let u;
    try { u = new URL(raw.trim()); } catch { throw new Error("올바른 GitHub 저장소 주소를 입력해 주세요."); }
    if (u.hostname !== "github.com") throw new Error("github.com 저장소 주소만 지원해요.");
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) throw new Error("저장소 주소가 올바르지 않아요.");
    return { owner: parts[0], repo: parts[1].replace(/\.git$/, "") };
  }
  async function githubJson(url) {
    const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(r.status === 404 ? "GitHub 저장소를 찾을 수 없어요." : `GitHub 요청 실패 (${r.status})`);
    return r.json();
  }
  window.openAddExtension = function () {
    openModal(`<h2>GitHub 확장 추가</h2>
      <div class="field"><label>GitHub 저장소 주소</label><input id="extensionRepoUrl" type="url" placeholder="https://github.com/owner/repository"></div>
      <p class="muted">공개 저장소 주소를 입력하면 저장소 이름과 설명을 불러와 확장 목록에 등록합니다.</p>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" id="installExtensionBtn" onclick="installGithubExtension()">설치</button></div>`);
  };
  window.installGithubExtension = async function () {
    const raw = document.getElementById("extensionRepoUrl")?.value.trim();
    if (!raw) { alert("GitHub 주소를 입력해 주세요."); return; }
    const btn = document.getElementById("installExtensionBtn");
    if (btn) { btn.disabled = true; btn.textContent = "확인 중…"; }
    try {
      const { owner, repo } = repoFromUrl(raw);
      const info = await githubJson(`${ghApi}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
      if ((db.extensions || []).some((x) => x.repoFullName?.toLowerCase() === info.full_name.toLowerCase())) {
        throw new Error("이미 등록된 확장이에요.");
      }
      const commits = await githubJson(`${ghApi}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=1`);
      db.extensions.push({
        id: uid(), name: info.name || repo, description: info.description || "설명이 없는 확장",
        repoUrl: info.html_url, repoFullName: info.full_name, branch: info.default_branch || "main",
        enabled: false, installedAt: Date.now(),
        updatedAt: commits[0]?.commit?.committer?.date || info.updated_at,
        latestSha: commits[0]?.sha || "", installedSha: commits[0]?.sha || "",
        version: commits[0]?.sha?.slice(0, 7) || "latest"
      });
      save(); closeModal(); render(); toast("확장을 목록에 추가했어요.");
    } catch (err) {
      alert("확장 설치 실패: " + err.message);
      if (btn) { btn.disabled = false; btn.textContent = "설치"; }
    }
  };
  window.toggleExtension = function (id, on) {
    const x = (db.extensions || []).find((v) => v.id === id);
    if (!x) return;
    x.enabled = !!on;
    save(); window.renderExtensions();
    if (x.enabled && window.__ujooLoadExt) window.__ujooLoadExt(x);
    if (!x.enabled && window.__ujooUnloadExt) window.__ujooUnloadExt(x);
    toast(x.enabled ? "확장을 켰어요." : "확장을 껐어요.");
  };
  window.updateGithubExtension = async function (id) {
    const x = (db.extensions || []).find((v) => v.id === id);
    if (!x) return;
    try {
      const { owner, repo } = repoFromUrl(x.repoUrl);
      const commits = await githubJson(`${ghApi}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=1`);
      const latest = commits[0];
      if (!latest) throw new Error("최신 커밋 정보를 찾을 수 없어요.");
      x.latestSha = latest.sha;
      x.updatedAt = latest.commit?.committer?.date || x.updatedAt;
      x.version = latest.sha.slice(0, 7);
      x.updateAvailable = x.installedSha !== latest.sha;
      save(); window.renderExtensions();
      toast(x.updateAvailable ? "업데이트가 있어요." : "최신 버전이에요.");
    } catch (err) { alert("업데이트 확인 실패: " + err.message); }
  };
  window.applyGithubExtensionUpdate = async function (id) {
    const x = (db.extensions || []).find((v) => v.id === id);
    if (!x) return;
    await window.updateGithubExtension(id);
    if (x.latestSha) {
      x.installedSha = x.latestSha;
      x.updateAvailable = false;
      save(); window.renderExtensions();
      toast("저장소 버전 정보를 갱신했어요.");
    }
  };
  window.restartExtension = function (id) {
    const x = (db.extensions || []).find((v) => v.id === id);
    if (!x) return;
    x.enabled = false; save();
    setTimeout(() => { x.enabled = true; save(); window.renderExtensions(); toast("확장 상태를 다시 시작했어요."); }, 120);
  };
  window.removeGithubExtension = function (id) {
    const x = (db.extensions || []).find((v) => v.id === id);
    if (!x) return;
    window.ujooConfirm(`'${x.name}' 확장을 삭제할까요?`, () => {
      db.extensions = (db.extensions || []).filter((v) => v.id !== id);
      save(); window.renderExtensions(); toast("확장을 삭제했어요.");
    }, { title: "확장 삭제", yes: "삭제" });
  };
  window.renderExtensions = function () {
    const m = document.getElementById("main");
    const items = db.extensions || [];
    m.innerHTML = `<div class="heading"><div><div class="eyebrow">WORKSPACE SETTINGS</div><h1>확장</h1><div class="sub">GitHub 저장소를 등록해 확장 목록을 관리합니다.</div></div><button class="primary" onclick="openAddExtension()">＋ 추가</button></div>
      <div class="extension-list">${items.length ? items.map((x) => `<div class="panel extension-card"><div class="extension-top"><div class="extension-info"><div class="itemtitle">${e(x.name || "이름 없음")}</div><div class="muted">${e(x.description || "설명이 없는 확장")}</div><a class="extension-repo" href="${a(x.repoUrl || "#")}" target="_blank" rel="noopener">${e(x.repoFullName || x.repoUrl || "GitHub")}</a></div><label class="switch"><input type="checkbox" ${x.enabled ? "checked" : ""} onchange="toggleExtension('${x.id}',this.checked)"><span></span></label></div><div class="extension-meta"><span>버전 ${e(x.version || "미확인")}</span>${x.updateAvailable ? '<span class="update-available">업데이트 있음</span>' : ""}</div><div class="extension-actions"><button class="secondary" onclick="updateGithubExtension('${x.id}')">업데이트 확인</button><button class="secondary" onclick="applyGithubExtensionUpdate('${x.id}')">업데이트</button><button class="secondary" onclick="restartExtension('${x.id}')">다시 시작</button><button class="secondary menu-delete" onclick="removeGithubExtension('${x.id}')">삭제</button></div></div>`).join("") : '<div class="empty">등록된 확장이 없습니다.<br>GitHub 저장소를 추가해 보세요.</div>'}</div><p class="muted extension-note">현재 버전은 공개 GitHub 저장소의 정보와 업데이트 버전을 관리합니다. 외부 코드 실행은 보안 및 확장 API 규격이 준비된 뒤 연결해야 합니다.</p>`;
  };
})();
