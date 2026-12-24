(function () {
  const loaded = new Map();

  function getRawUrl(ext) {
    if (!ext || !ext.repoFullName) return "";
    const branch = ext.branch || "main";
    return `https://raw.githubusercontent.com/${ext.repoFullName}/${branch}/index.js?v=${Date.now()}`;
  }

  window.__ujooLoadExt = async function (ext) {
    if (!ext || !ext.id || loaded.has(ext.id)) return;
    const url = getRawUrl(ext);
    if (!url) return;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const code = await res.text();
      const s = document.createElement("script");
      s.dataset.ujooExtId = ext.id;
      s.textContent = code;
      document.body.appendChild(s);
      loaded.set(ext.id, s);
      console.log("[UjooExt] 실행 성공:", ext.name || ext.repoFullName);
    } catch (e) {
      console.warn("[UjooExt] 실행 실패:", url, e);
    }
  };

  window.__ujooUnloadExt = function (ext) {
    if (!ext || !ext.id) return;
    const s = loaded.get(ext.id);
    if (s) { s.remove(); loaded.delete(ext.id); }
    if (typeof window.__ujooTalkCleanup === "function") {
      try { window.__ujooTalkCleanup(); } catch (_) {}
    }
    const cleanup = window[`__ujooExtCleanup_${ext.id}`];
    if (typeof cleanup === "function") { try { cleanup(); } catch (_) {} }
  };

  window.__ujooSyncAllExts = function () {
    const list = (typeof db !== "undefined" && Array.isArray(db.extensions)) ? db.extensions : [];
    for (const ext of list) {
      if (ext.enabled) window.__ujooLoadExt(ext);
      else window.__ujooUnloadExt(ext);
    }
  };

  setTimeout(window.__ujooSyncAllExts, 800);
})();
