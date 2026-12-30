// Reject malformed data before the app reconciles existing progress by question ID.
function validateBank(bank) {
  const fail = (msg) => {
    throw new Error(msg);
  };
  const text = (s) => typeof s === "string" && !!s.trim();
  const paperIds = new Set(),
    ids = new Set(),
    content = new Map();
  if (!Array.isArray(bank) || !bank.length) fail("題庫為空");
  for (const p of bank) {
    if (
      !p ||
      !text(p.id) ||
      !/^[a-zA-Z0-9_-]+$/.test(p.id) ||
      paperIds.has(p.id) ||
      ![p.name, p.session].every(text) ||
      typeof p.year !== "string" ||
      !/^\d{2,3}$/.test(p.year) ||
      !["國綜", "英文", "數學A", "數學B", "自然", "社會"].includes(p.sub) ||
      !Array.isArray(p.qs) ||
      !p.qs.length
    )
      fail("試卷資料或識別碼異常");
    paperIds.add(p.id);
    for (const q of p.qs) {
      if (!q || !Number.isSafeInteger(q.n) || q.n < 1) fail("題號格式異常");
      const id = p.id + "-" + q.n;
      if (ids.has(id)) fail("重複題號 " + id);
      ids.add(id);
      if (
        ![q.s, q.a, q.e].every(text) ||
        !["SINGLE", "MULTI", "MIXED", "FILL"].includes(q.t) ||
        !Array.isArray(q.i) ||
        !q.i.every(
          (i) => text(i) && /^[A-Za-z0-9_-]+\.(?:jpg|jpeg|webp|png)$/.test(i),
        ) ||
        !Array.isArray(q.o) ||
        !q.o.every((o) => text(o) && /^\([A-J1-9]\)/.test(o))
      )
        fail("題目資料格式異常 " + id);
      const keys = new Set(q.o.map((o) => o[1]));
      const choice = q.t === "SINGLE" || q.t === "MULTI";
      if (
        keys.size !== q.o.length ||
        (choice && keys.size < 2) ||
        (!q.i.length && q.o.some((o) => o.trim().length === 3))
      )
        fail("選項格式異常 " + id);
      if (choice && q.a !== "無答案") {
        const answer = q.a.replace(/[, ]/g, "");
        if (
          !/^[A-J1-9](?:,? *[A-J1-9])*$/.test(q.a) ||
          (q.t === "SINGLE" && answer.length !== 1) ||
          new Set(answer).size !== answer.length ||
          ![...answer].every((k) => keys.has(k))
        )
          fail("答案格式異常 " + id);
      }
      // Most stems are unique. Compare options and figures only on collisions.
      const variants = content.get(q.s);
      const previous = variants?.find(
        ({ item }) =>
          item.o.length === q.o.length &&
          item.i.length === q.i.length &&
          item.o.every((o, i) => o === q.o[i]) &&
          item.i.every((file, i) => file === q.i[i]),
      );
      if (previous && (previous.item.t !== q.t || previous.item.a !== q.a))
        fail("相同題目有不同題型或答案 " + id);
      if (!previous) {
        const entry = { id, item: q };
        if (variants) variants.push(entry);
        else content.set(q.s, [entry]);
      }
      q.contentId = previous?.id ?? id;
    }
  }
}

function boot() {
  const done = () =>
    document.getElementById("content")?.removeAttribute("aria-busy");
  const failed = () => {
    done();
    if (window.recovery) return window.recovery.show();
    document.getElementById("loading").firstChild.textContent =
      "程式載入失敗。";
  };
  if (!window.recovery) return failed();
  try {
    validateBank(papers);
    if (
      papers.length !== 70 ||
      papers.reduce((n, p) => n + p.qs.length, 0) !== 3031
    )
      return failed();
    if (
      typeof icons === "undefined" ||
      typeof createCatalog !== "function" ||
      typeof printSheet !== "function" ||
      typeof loadProgress !== "function"
    )
      return failed();
  } catch (error) {
    console.error(error.message);
    return failed();
  }
  const app = document.createElement("script");
  app.src = document.getElementById("boot").dataset.appSrc;
  app.onload = done;
  app.onerror = failed;
  document.head.append(app);
}
// Local files can have an opaque origin that does not support subresource integrity.
if (location.protocol === "file:" && typeof papers === "undefined") {
  const local = document.createElement("script");
  local.src = document.querySelector('script[src^="bank.js"]').src;
  local.onload = boot;
  local.onerror = () => window.recovery?.show();
  document.head.append(local);
} else boot();
