// Metadata only: words in a question or an option never establish its provider.
function createCatalog(papers, types) {
  const normalize = (value) =>
    String(value ?? "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const providers = new Map([
    [
      "北模",
      ["北模", "北區模考", "北區模擬考", "臺北市模擬考", "台北市模擬考"],
    ],
    [
      "中模",
      ["中模", "中區模考", "中區模擬考", "臺中市模擬考", "台中市模擬考"],
    ],
    ["文昌", ["文昌", "文昌全模"]],
    ["翰林", ["翰林", "翰林全模"]],
    ["南一全模", ["南一全模", "南一"]],
  ]);
  const subjects = { 數學A: "數A", 數學B: "數B", 國綜: "國文 國語文" };
  const mock = (source) => source === "原創模考" || providers.has(source);
  const rows = papers.map((p) => {
    const metadata = [p.provider, p.source, p.session, p.name].map(normalize);
    // 全模 is also a suffix of 文昌全模 and 翰林全模. Prefer a named provider.
    const provider =
      metadata
        .map(
          (field) =>
            [...providers].find(([, aliases]) =>
              aliases.some((a) => field.includes(a)),
            )?.[0],
        )
        .find(Boolean) ||
      (metadata[0] === "全模" || metadata[1] === "全模" ? "南一全模" : "");
    const source =
      provider ||
      (p.session.includes("原創")
        ? "原創模考"
        : p.session === "正式試題"
          ? "正式試題"
          : "其他試卷");
    const extra =
      source === "其他試卷"
        ? p.session.includes("參考")
          ? "參考試卷"
          : p.session.includes("試辦")
            ? "試辦考試"
            : ""
        : "";
    const header = normalize(
      [
        ...metadata,
        p.year,
        p.sub,
        subjects[p.sub],
        source === "原創模考" ? p.year + "原創" : "",
        source,
        mock(source) ? "全部模考" : "",
        extra,
        ...(providers.get(provider) || []),
      ].join(" "),
    );
    return { p, source, extra, header };
  });
  const sources = [
    "正式試題",
    "全部模考",
    "原創模考",
    "其他試卷",
    "參考試卷",
    "試辦考試",
    ...providers.keys(),
  ];
  const available = new Set(rows.flatMap((row) => [row.source, row.extra]));
  if (rows.some((row) => mock(row.source))) available.add("全部模考");
  const text = new WeakMap();
  function questionText(q) {
    if (!text.has(q)) text.set(q, normalize([q.s, ...q.o].join("\n")));
    return text.get(q);
  }
  const recent = new Map();
  function find({ subject, year, source, kind, search }) {
    const query = normalize(search);
    const key = JSON.stringify([subject, year, source, kind, query]);
    if (recent.has(key)) return recent.get(key);
    const terms = query ? query.split(" ") : [];
    const matches = [],
      questions = [];
    let paperCount = 0;
    for (const row of rows) {
      const { p, header } = row;
      if (
        (subject && subject !== p.sub) ||
        (year && year !== String(p.year)) ||
        (source &&
          source !== row.source &&
          source !== row.extra &&
          !(source === "全部模考" && mock(row.source)))
      )
        continue;
      const remaining = terms.filter((t) => !header.includes(t));
      if (!kind && !remaining.length) matches.push(p);
      const before = questions.length;
      for (const q of p.qs) {
        if (kind && types[q.t] !== kind) continue;
        if (remaining.length) {
          const body = questionText(q);
          if (!remaining.every((t) => body.includes(t))) continue;
        }
        questions.push(q);
      }
      if (questions.length > before) paperCount++;
    }
    const missing = [...providers].find(
      ([name, aliases]) =>
        !available.has(name) && terms.some((t) => aliases.includes(t)),
    );
    const result = {
      matches,
      questions,
      paperCount,
      missing: source && !available.has(source) ? source : missing?.[0],
    };
    // Cache only immutable catalog results, never progress or rendered HTML.
    if (key.length < 512) {
      if (recent.size >= 16) recent.delete(recent.keys().next().value);
      recent.set(key, result);
    }
    return result;
  }
  return { sources, find };
}
