import { serve } from "bun";
import { mkdir, readFile, writeFile, stat, rm, copyFile, rename, readdir } from "node:fs/promises";
import { join, extname, basename, resolve, sep } from "node:path";

const ROOT = import.meta.dir;
const DATA = join(ROOT, "data");
const IMAGES = join(DATA, "images");
const DB_FILE = join(DATA, "ujoochat-db.json");
const PUBLIC = resolve(ROOT, "public");
const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};
const getMimeType = (filePath: string) => MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream";
await mkdir(DATA, { recursive: true });
await mkdir(IMAGES, { recursive: true });

const emptyDB = {
  characters: [], presets: [], connections: [], lorebooks: [], personas: [],
  regex: [], extensions: [], oocPresets: [],
  appSettings: {
    promptOrder: ["system","character","scenario","persona","usernote","summary","lorebook","examples","preset","history"],
    display: { line: 1.9, margin: 16, font: 16, showName: true, aiColor: "#dedee6", userColor: "#e6bd60" }
  }
};
const DB_ARRAY_KEYS = ["characters", "presets", "connections", "lorebooks", "personas", "regex", "extensions", "oocPresets"];
let dbWriteQueue = Promise.resolve();
function validateDBShape(value, label = "DB") {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} 형식이 올바르지 않습니다.`);
  for (const key of DB_ARRAY_KEYS) {
    if (value[key] !== undefined && !Array.isArray(value[key])) throw new Error(`${label}의 ${key} 항목이 배열이 아닙니다.`);
  }
  return { ...emptyDB, ...value };
}
async function readDB() {
  let raw;
  try { raw = await readFile(DB_FILE, "utf8"); }
  catch (error) {
    if (error?.code === "ENOENT") return structuredClone(emptyDB);
    throw new Error(`DB 파일을 읽지 못했습니다. 원본을 보존했습니다: ${error.message}`);
  }
  try { return validateDBShape(JSON.parse(raw), "저장된 DB"); }
  catch (error) { throw new Error(`DB 파일이 손상되었거나 형식이 올바르지 않습니다. 빈 DB로 초기화하지 않았습니다: ${error.message}`); }
}
async function writeDBUnsafe(input) {
  const next = validateDBShape(input, "저장 요청");
  let currentRaw = null;
  try { currentRaw = await readFile(DB_FILE, "utf8"); }
  catch (error) { if (error?.code !== "ENOENT") throw new Error(`기존 DB 확인 실패. 저장을 중단했습니다: ${error.message}`); }
  if (currentRaw !== null) {
    let current;
    try { current = validateDBShape(JSON.parse(currentRaw), "기존 DB"); }
    catch (error) { throw new Error(`기존 DB가 손상되어 덮어쓰기를 차단했습니다: ${error.message}`); }
    const oldCount = DB_ARRAY_KEYS.reduce((n, key) => n + (current[key]?.length || 0), 0);
    const newCount = DB_ARRAY_KEYS.reduce((n, key) => n + (next[key]?.length || 0), 0);
    if (oldCount > 0 && newCount === 0) throw new Error("기존 데이터가 있는 DB를 빈 데이터로 덮어쓰려는 요청을 차단했습니다.");
    if (currentRaw !== JSON.stringify(next, null, 2)) {
      const backupDir = join(DATA, "db-backups");
      await mkdir(backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      await copyFile(DB_FILE, join(backupDir, `ujoochat-db-${stamp}.json`));
      const backups = (await readdir(backupDir)).filter(name => /^ujoochat-db-.*\.json$/.test(name)).sort();
      for (const old of backups.slice(0, Math.max(0, backups.length - 20))) await rm(join(backupDir, old), { force: true });
    }
  }
  const tmp = DB_FILE + `.tmp-${crypto.randomUUID()}`;
  try {
    await writeFile(tmp, JSON.stringify(next, null, 2), { encoding: "utf8", flag: "wx" });
    await rename(tmp, DB_FILE);
  } finally { await rm(tmp, { force: true }); }
}
function writeDB(db) {
  const task = dbWriteQueue.then(() => writeDBUnsafe(db));
  dbWriteQueue = task.catch(() => {});
  return task;
}
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
async function run(cmd, args, cwd) {
  const p = Bun.spawn([cmd, ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code !== 0) throw new Error(err || `${cmd} failed`);
  return out;
}
function rows(text) { return text.split(/\r?\n/).filter(Boolean).map(x => JSON.parse(x)); }
const id = () => crypto.randomUUID();
function mergeArray(target, incoming, mapper = x => x) {
  const seen = new Set(target.map(x => x.id));
  return incoming.map(raw => { const x = mapper(raw); if (!x.id || seen.has(x.id)) x.id = id(); seen.add(x.id); return x; });
}
async function importLvbak(filePath, merge) {
  const tmp = join(DATA, `import-${id()}`);
  await mkdir(tmp, { recursive: true });
  try {
    await run("unzip", ["-q", filePath, "-d", tmp], ROOT);
    const dbdir = join(tmp, "database");
    const load = async name => { try { return rows(await readFile(join(dbdir, name + ".ndjson"), "utf8")); } catch { return []; } };
    const [chars, chats, messages, presets, personas, books, entries, regexes, settings] = await Promise.all([
      load("characters"), load("chats"), load("messages"), load("presets"), load("personas"),
      load("world_books"), load("world_book_entries"), load("regex_scripts"), load("settings")
    ]);
    let db = merge ? await readDB() : { ...emptyDB };
    const charMap = new Map(), chatMap = new Map(), bookMap = new Map();
    const newChars = mergeArray(merge ? db.characters : [], chars, c => ({
      id: c.id, name: c.name, desc: c.description || "", persona: c.personality || "",
      systemPrompt: c.system_prompt || "", greeting: c.first_mes || "",
      scenario: c.scenario || "", examples: c.mes_example || "", image: "",
      chats: [], lorebookIds: [], regexIds: [], preset: db.presets[0]?.id || ""
    }));
    chars.forEach((c, i) => charMap.set(c.id, newChars[i].id));
    const newBooks = mergeArray(merge ? db.lorebooks : [], books, b => ({ id: b.id, name: b.name, description: b.description || "", content: "", entries: [] }));
    books.forEach((b, i) => bookMap.set(b.id, newBooks[i].id));
    for (const e of entries) {
      const b = newBooks.find(x => x.id === bookMap.get(e.world_book_id));
      if (b) b.entries.push({ keys: e.keys || e.key || "", content: e.content || e.text || "" });
    }
    const newPresets = mergeArray(merge ? db.presets : [], presets, p => {
      let prompts = []; try { prompts = JSON.parse(p.prompt_order || "[]"); } catch {}
      let params = {}; try { params = JSON.parse(p.parameters || "{}"); } catch {}
      return { id: p.id, name: p.name, model: "", system: prompts.filter(x => x.enabled !== false).map(x => x.content || "").join("\n\n"), promptFolders: prompts, parameters: params, provider: p.provider };
    });
    const newPersonas = mergeArray(merge ? db.personas : [], personas, p => ({ id: p.id, name: p.name, description: p.description || "", content: p.description || "" }));
    const newRegex = mergeArray(merge ? db.regex : [], regexes, x => ({
      id: x.id, name: x.name, pattern: x.find_regex || "", replacement: x.replace_string || "",
      flags: x.flags || "g", pipeline: (x.placement || "").includes("prompt") ? "prompt" : "display",
      scope: x.scope || "global", targets: (() => { try { return JSON.parse(x.target || '["display"]'); } catch { return ["display"]; } })(),
      description: x.description || "", enabled: !x.disabled
    }));
    const messageGroups = new Map();
    for (const m of messages.sort((a,b) => (a.index_in_chat||0)-(b.index_in_chat||0))) {
      if (!messageGroups.has(m.chat_id)) messageGroups.set(m.chat_id, []);
      messageGroups.get(m.chat_id).push({ role: m.is_user ? "user" : "ai", text: m.content || "", name: m.name || "", timestamp: m.send_date || 0 });
    }
    const newChats = mergeArray([], chats, ch => ({
      id: ch.id, title: ch.name || "가져온 대화", preview: "", updated: ch.updated_at || Date.now(),
      messages: messageGroups.get(ch.id) || [], metadata: (() => { try { return JSON.parse(ch.metadata || "{}"); } catch { return {}; } })()
    }));
    chats.forEach((ch,i) => chatMap.set(ch.id,newChats[i].id));
    for (const ch of chats) {
      const target = newChars.find(c => c.id === charMap.get(ch.character_id));
      const importedChat = newChats.find(x => x.id === chatMap.get(ch.id));
      if (target && importedChat) target.chats.push(importedChat);
    }
    // Copy image assets into server storage and link character/persona avatars where possible.
    const imageDir = join(tmp, "files", "images");
    try {
      for (const c of chars) {
        const target = newChars.find(x => x.id === charMap.get(c.id));
        if (!target || !c.avatar_path) continue;
        const src = join(imageDir, basename(c.avatar_path));
        try {
          const dest = `${id()}${extname(src) || ".png"}`;
          await copyFile(src, join(IMAGES, dest));
          target.image = `/images/${dest}`;
        } catch {}
      }
    } catch {}
    db.characters.push(...newChars);
    db.presets.push(...newPresets);
    db.personas.push(...newPersonas);
    db.lorebooks.push(...newBooks);
    db.regex.push(...newRegex);
    await writeDB(db);
    return { db, counts: { characters: newChars.length, chats: newChats.length, messages: messages.length, presets: newPresets.length, personas: newPersonas.length, lorebooks: newBooks.length, regex: newRegex.length } };
  } finally { await rm(tmp, { recursive: true, force: true }); }
}
const server = serve({
  port: Number(Bun.env.PORT || 7864),
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/api/health") return json({ ok: true, storage: DATA, port: server.port });
    if (url.pathname === "/api/db" && req.method === "GET") return json(await readDB());
    if (url.pathname === "/api/db" && req.method === "POST") {
      try { const db = await req.json(); await writeDB(db); return json({ ok: true }); }
      catch (e) { return json({ error: e.message }, 400); }
    }

    if (url.pathname === "/api/chat" && req.method === "POST") {
      try {
        const body = await req.json();
        const db = await readDB();
        const connection = (db.connections || []).find(x => x.id === body.connectionId);
        if (!connection) return json({ error: "채팅에 사용할 모델 연결을 찾을 수 없습니다." }, 400);
        if (connection.provider !== "OpenRouter") return json({ error: "현재 실제 채팅 연결은 OpenRouter만 지원합니다." }, 400);
        if (!connection.key) return json({ error: "모델 연결에 OpenRouter API Key를 입력해 주세요." }, 400);
        if (!connection.model) return json({ error: "연결에 모델이 선택되어 있지 않습니다." }, 400);
        if (!Array.isArray(body.messages) || !body.messages.length) return json({ error: "전송할 프롬프트가 없습니다." }, 400);

        const params = body.parameters || {};
        const payload: Record<string, unknown> = {
          model: connection.model,
          messages: body.messages,
          stream: true,
          stream_options: { include_usage: true },
                    usage: { include: true },
          max_tokens: Math.max(1, Math.min(131072, Number(params.max_tokens || 4096))),
        };
        for (const [source, target] of [
          ["temperature", "temperature"], ["top_p", "top_p"],
          ["top_k", "top_k"], ["frequency_penalty", "frequency_penalty"],
          ["presence_penalty", "presence_penalty"]
        ]) {
          const value = params[source];
          if (value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value))) {
            payload[target] = Number(value);
          }
        }
        const VALID_REASONING_EFFORTS = new Set(["none", "minimal", "low", "medium", "high", "xhigh"]);
        if (params.reasoning && typeof params.reasoning === "object" && !Array.isArray(params.reasoning)) {
          const r = params.reasoning as Record<string, unknown>;
          const effort = typeof r.effort === "string" ? r.effort.trim().toLowerCase() : "";
          const reasoningObj: Record<string, unknown> = {};
          if (effort && effort !== "default" && VALID_REASONING_EFFORTS.has(effort)) {
            reasoningObj.effort = effort;
          }
          if (typeof r.enabled === "boolean") {
            reasoningObj.enabled = r.enabled;
          }
          if (r.max_tokens !== undefined && r.max_tokens !== null && r.max_tokens !== "" && Number.isFinite(Number(r.max_tokens)) && Number(r.max_tokens) >= 0) {
            reasoningObj.max_tokens = Math.floor(Number(r.max_tokens));
          }
          if (typeof r.exclude === "boolean") {
            reasoningObj.exclude = r.exclude;
          }
          if (Object.keys(reasoningObj).length > 0) {
            payload.reasoning = reasoningObj;
          }
        }
        if (connection.flexOnly && connection.flexProvider) {
          payload.provider = { only: [connection.flexProvider], allow_fallbacks: false };
        }

        const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${connection.key}`,
            "Content-Type": "application/json",
            "HTTP-Referer": `http://127.0.0.1:${server.port}`,
            "X-Title": "UjooChat"
          },
          body: JSON.stringify(payload),
          signal: req.signal
        });
        if (!upstream.ok) {
          const detail = await upstream.text();
          let message = detail;
          try {
            const parsed = JSON.parse(detail);
            const rawMsg = parsed?.error?.message ?? parsed?.message ?? detail;
            message = typeof rawMsg === "string" ? rawMsg : JSON.stringify(rawMsg);
          } catch {}
          return json({ error: `OpenRouter 요청 실패 (${upstream.status}): ${String(message).slice(0, 1200)}` }, upstream.status);
        }
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
          }
        });
      } catch (e) {
        return json({ error: e?.message || "AI 요청 처리 중 오류가 발생했습니다." }, 500);
      }
    }
    if (url.pathname === "/api/import" && req.method === "POST") {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return json({ error: "백업 파일을 선택하세요." }, 400);
      const tmpFile = join(DATA, `upload-${id()}${extname(file.name) || ".zip"}`);
      await writeFile(tmpFile, new Uint8Array(await file.arrayBuffer()));
      try {
        if (file.name.toLowerCase().endsWith(".json")) {
          const incoming = JSON.parse(await readFile(tmpFile, "utf8"));
          const current = form.get("merge") === "1" ? await readDB() : { ...emptyDB };
          for (const k of Object.keys(emptyDB)) if (Array.isArray(incoming[k])) current[k] = mergeArray(current[k] || [], incoming[k]);
          await writeDB(current);
          return json({ db: current, counts: Object.fromEntries(Object.keys(emptyDB).map(k => [k, incoming[k]?.length || 0])) });
        }
        const result = await importLvbak(tmpFile, form.get("merge") === "1");
        return json(result);
      } catch (e) { return json({ error: `백업 분석 실패: ${e.message}` }, 400); }
      finally { await rm(tmpFile, { force: true }); }
    }
    if (url.pathname === "/api/export" && req.method === "GET") {
      const db = await readDB();
      const out = join(DATA, `ujoochat-backup-${Date.now()}.zip`);
      const stage = join(DATA, `export-${id()}`);
      await mkdir(stage, { recursive: true });
      try {
        await writeFile(join(stage, "ujoochat-db.json"), JSON.stringify(db, null, 2));
        await run("cp", ["-r", IMAGES, join(stage, "images")]);
            await run("zip", ["-qr", out, "ujoochat-db.json", "images"], stage);
        return new Response(await readFile(out), { headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="ujoochat-backup.zip"`
        }});
      } finally { await rm(stage, { recursive: true, force: true }); await rm(out, { force: true }); }
    }
    if (url.pathname.startsWith("/images/")) {
      const name = basename(url.pathname);
      if (!name || name === "." || name === "..") return new Response("Not found", { status: 404 });
      const imgPath = join(IMAGES, name);
      try { return new Response(await readFile(imgPath), { headers: { "Content-Type": getMimeType(imgPath) } }); }
      catch { return new Response("Not found", { status: 404 }); }
    }
    const relPath = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    const path = resolve(PUBLIC, relPath);
    if (path !== PUBLIC && !path.startsWith(PUBLIC + sep)) {
      return new Response("Forbidden", { status: 403 });
    }
    try { return new Response(await readFile(path), { headers: { "Content-Type": getMimeType(path) } }); }
    catch { return new Response("Not found", { status: 404 }); }
  }
});
console.log(`UjooChat running: http://127.0.0.1:${server.port}`);
