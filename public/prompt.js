/* 우주챗 v72 - prompt.js (프롬프트 조립 및 컨텍스트 초과 처리) */
(function () {
  window.__ujooNormalizeFolders = function (preset) {
    const arr = Array.isArray(preset?.prompts) ? preset.prompts : [];
    return arr.map((folder, fi) => {
      const folderName = folder.folder || folder.name || `프롬프트 폴더 ${fi + 1}`;
      const items = Array.isArray(folder.items)
        ? folder.items
        : [{ name: folder.promptName || "프롬프트 1", content: folder.content || "" }];
      return {
        folder: folderName,
        items: items.map((item, ii) => ({
          name: item.name || `프롬프트 ${ii + 1}`,
          content: item.content || ""
        }))
      };
    });
  };

  window.__ujooCollectLorebook = function (chara, ch, currentText) {
    const allowed = new Set((Array.isArray(chara?.lorebookIds) ? chara.lorebookIds : []).map(String));
    const found = [];
    const splitKeys = (value) => {
      if (Array.isArray(value)) return value.flatMap(splitKeys);
      if (value == null) return [];
      return String(value).split(/[,，;；\n\r]+/).map((s) => s.trim()).filter(Boolean);
    };

    for (const book of db.lorebooks || []) {
      /* [feat:global-lorebook] allow global lorebooks without per-character linking */
      const isGlobal = book?.global === true || String(book?.scope || "").trim().toLowerCase() === "global" || book?.scope === "전역";
      if (!isGlobal && !allowed.has(String(book.id))) continue;
      const turns = Math.max(1, Number(book.referenceTurns) || 3);
      const mode = book.referenceMode || "current";
      const history = ch?.messages || [];
      let relevant = [];
      if (mode === "recent") {
        const userIndexes = [];
        history.forEach((m, i) => { if (m?.role === "user") userIndexes.push(i); });
        const previousCount = Math.max(0, turns - 1);
        const start = previousCount === 0
          ? history.length
          : userIndexes.length
            ? userIndexes[Math.max(0, userIndexes.length - previousCount)]
            : history.length;
        relevant = history.slice(start);
      }
      const corpus = [...relevant.map((m) => m?.text || m?.content || ""), currentText || ""].join("\n").toLocaleLowerCase();
      const entries = Array.isArray(book.entries) && book.entries.length ? book.entries : [book];
      for (const entry of entries) {
        if (entry?.enabled === false) continue;
        const raw = [entry?.keys, entry?.keywords, entry?.key, entry?.keyword, entry?.trigger, entry?.triggers, book?.keywords, book?.keys, book?.key];
        const keys = [...new Set(raw.flatMap(splitKeys).map((k) => String(k).toLocaleLowerCase()))];
        const matched = keys.find((k) => k && corpus.includes(k));
        if (!matched) continue;
        const content = entry?.content ?? entry?.text ?? entry?.body ?? entry?.prompt ?? book?.content ?? book?.text ?? "";
        if (String(content).trim()) {
          found.push({ bookName: book.name || "이름 없는 로어북", key: matched, content: String(content).trim(), bookId: book.id, referenceMode: mode, referenceTurns: turns });
        }
      }
    }
    const seen = new Set();
    return found.filter((x) => {
      const k = `${x.bookId}\u0000${x.content}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  window.__ujooBuildPrompt = function (chara, ch, currentText) {
    const presetId = ch?.presetLocked ? ch.presetId : (db.appSettings?.defaultPresetId || chara?.preset);
    const preset = (db.presets || []).find((p) => p.id === presetId) || null;
    const persona = window.__ujooActivePersonaV52?.(chara, ch) || null;
    const baseOrder = ["system", "character", "persona", "usernote", "summary", "lorebook", "preset", "history"];
    const allowedOrder = [...baseOrder, "scenario", "examples"];
    const configured = Array.isArray(db.appSettings?.promptOrder) ? db.appSettings.promptOrder : [];
    const order = [...configured.filter((k) => allowedOrder.includes(k)), ...baseOrder.filter((k) => !configured.includes(k))];
    // scenario/examples: 저장된 순서에 있으면 그 위치를 쓰고, 없으면(시작 마이그레이션이 지움) 기본 위치에 끼워 넣음
    // 기본 순서: system, character, scenario, persona, usernote, summary, lorebook, examples, preset, history
    const insertDefault = (key, afterKey, beforeKey) => {
      if (order.includes(key)) return;
      const at = afterKey && order.includes(afterKey) ? order.indexOf(afterKey) + 1
        : (beforeKey && order.includes(beforeKey) ? order.indexOf(beforeKey) : order.length);
      order.splice(at, 0, key);
    };
    insertDefault("scenario", "character", "persona");
    insertDefault("examples", null, "preset");

    const loreEntries = window.__ujooCollectLorebook(chara, ch, currentText);
    const presetItems = window.__ujooNormalizeFolders(preset || {}).flatMap((folder) =>
      folder.items.map((item) => ({ label: `프리셋 · ${folder.folder} · ${item.name}`, content: item.content, source: "preset" }))
    );

    const systemText = chara?.systemPrompt || db.appSettings?.systemPrompt || "";
    const characterText = chara?.persona || chara?.characterPrompt || "";
    // 중복 주입 방지: 설명/시나리오/예시 대화 내용이 프리셋·시스템·캐릭터 프롬프트에 이미 들어 있으면 다시 넣지 않음
    const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
    const existingNorms = [...presetItems.map((i) => i.content), systemText, characterText].map(norm).filter(Boolean);
    const seenExtra = new Set();
    const dedupe = (text) => {
      const n = norm(text);
      if (!n) return "";
      if (seenExtra.has(n)) return "";
      if (existingNorms.some((e) => e === n || (n.length >= 12 && e.includes(n)))) return "";
      seenExtra.add(n);
      return String(text);
    };

    const _sumChatId = ch?.id || (typeof activeChat !== "undefined" ? activeChat : null);
    const _sumEntry = _sumChatId && chara?.summaryByChat && typeof chara.summaryByChat === "object"
      ? chara.summaryByChat[_sumChatId]
      : null;
    const _summaryText = _sumEntry && typeof _sumEntry === "object" && Object.prototype.hasOwnProperty.call(_sumEntry, "body")
      ? String(_sumEntry.body ?? "")
      : String(chara?.summary ?? chara?.summaryConfig?.body ?? "");

    const parts = {
      system: [{ label: "시스템 프롬프트", content: systemText, source: "system" }],
      character: [
        { label: "캐릭터 설명", content: dedupe(chara?.desc), source: "character" },
        { label: "캐릭터 프롬프트", content: characterText, source: "character" }
      ],
      scenario: [{ label: "시나리오", content: dedupe(chara?.scenario), source: "scenario" }],
      examples: [{ label: "예시 대화", content: dedupe(chara?.examples), source: "examples" }],
      persona: [{ label: "페르소나" + (persona?.name ? ` · ${persona.name}` : ""), content: persona ? `이름: ${String(persona.name || "")}${persona.content ? `\n${persona.content}` : ""}` : "", source: "persona" }],
      usernote: [{ label: "유저노트", content: chara?.note || "", source: "usernote" }],
      summary: [{ label: "대화 요약", content: _summaryText, source: "summary" }],
      lorebook: loreEntries.map((x) => ({ label: `로어북 · ${x.bookName} (키워드: ${x.key} · ${x.referenceMode === "current" ? "이번 턴" : `최근 ${x.referenceTurns}턴`})`, content: x.content, source: "lorebook" })),
      preset: presetItems,
      history: []
    };

    const messages = [];
    const sections = [];
    const add = (role, content, label, source, heading = true) => {
      if (!String(content ?? "").trim()) return;
      const raw = String(content)
        .replace(/\{\{\s*char\s*\}\}/gi, chara?.name || "캐릭터")
        .replace(/\{\{\s*user\s*\}\}/gi, persona?.name || "사용자");
      const finalContent = heading && role === "system" ? `【${label}】\n${raw}` : raw;
      messages.push({ role, content: finalContent });
      sections.push({ role, label, content: finalContent, source: source || "" });
    };

    const rawMsgs = Array.isArray(ch?.messages) ? ch.messages : [];
    let endIdx = rawMsgs.length;
    // 1. 맨 마지막이 생성 대상(streaming 또는 빈 AI 말풍선)이면 제외
    if (
      endIdx > 0 &&
      ["ai", "assistant"].includes(rawMsgs[endIdx - 1]?.role) &&
      (rawMsgs[endIdx - 1]?.streaming || !String(rawMsgs[endIdx - 1]?.text || "").trim())
    ) {
      endIdx--;
    }
    // 2. 그 바로 앞이 이번 턴 user 메시지(currentText와 동일)일 때만 중복 방지를 위해 제외
    if (
      endIdx > 0 &&
      rawMsgs[endIdx - 1]?.role === "user" &&
      String(rawMsgs[endIdx - 1]?.text || "").trim() === String(currentText || "").trim()
    ) {
      endIdx--;
    }
    const prior = rawMsgs.slice(0, endIdx).filter((m) => m?.text && ["user", "ai", "assistant"].includes(m.role));
    for (const key of order) {
      if (key === "history") {
        for (const item of prior) {
          const role = item.role === "user" ? "user" : "assistant";
          add(role, item.committedText ?? item.text, role === "user" ? "대화 기록 · 사용자" : "대화 기록 · AI", "history", false);
        }
      } else {
        for (const item of parts[key] || []) add("system", item.content, item.label, item.source || key, true);
      }
    }
    if (!order.includes("history")) {
      for (const item of prior) {
        const role = item.role === "user" ? "user" : "assistant";
        add(role, item.committedText ?? item.text, role === "user" ? "대화 기록 · 사용자" : "대화 기록 · AI", "history", false);
      }
    }
    // 이번 턴 사용자 메시지는 무조건 마지막에 보존
    add("user", currentText, "현재 사용자 메시지", "current", false);

    const context = Math.max(1024, Number(preset?.context || 128000));
    const maxTokens = Math.max(1, Math.min(context, Number(preset?.max || 4096)));
    const budget = Math.max(256, context - maxTokens);
    const estimate = (arr) => Math.ceil(arr.reduce((n, m) => {
      const txt = String(m.content || "");
      const wide = (txt.match(/[가-힣ㄱ-ㅎㅏ-ㅣ\u3000-\u9fff]/g) || []).length;
      const ascii = txt.length - wide;
      return n + wide * 1.1 + ascii / 4;
    }, 0));

    // 1단계: 오래된 대화 기록부터 제거
    while (estimate(messages) > budget) {
      const idx = sections.findIndex((x) => x.source === "history");
      if (idx < 0) break;
      messages.splice(idx, 1);
      sections.splice(idx, 1);
    }

    // 2단계: 대화 기록을 다 지워도 초과하면 프롬프트 삽입 순서의 역순으로 제거 (현재 턴 메시지는 절대 건드리지 않음)
    for (let oi = order.length - 1; estimate(messages) > budget && oi >= 0; oi--) {
      const key = order[oi];
      if (key === "history") continue;
      for (let i = messages.length - 1; i >= 0 && estimate(messages) > budget; i--) {
        if (sections[i]?.source === key) {
          messages.splice(i, 1);
          sections.splice(i, 1);
        }
      }
    }

    /* [feat:chat-model-lock] use per-chat locked connection if enabled */
    const connection = typeof window.__ujooActiveConnection === "function"
      ? window.__ujooActiveConnection(chara, ch)
      : ((db.connections || []).find((c) => c.id === chara?.connectionId)
        || ((db.connections || []).length === 1 ? db.connections[0] : null));
    const reasoningEffort = String(connection?.reasoningEffort || "default").trim().toLowerCase();
    return {
      messages,
      sections,
      parameters: {
        max_tokens: maxTokens,
        temperature: preset?.temperature,
        top_p: preset?.top_p,
        top_k: preset?.top_k,
        frequency_penalty: preset?.frequency,
        ...(reasoningEffort && reasoningEffort !== "default" ? { reasoning: { effort: reasoningEffort } } : {}),
        presence_penalty: preset?.presence
      },
      contextEstimate: estimate(messages),
      contextLimit: context
    };
  };
})();
