// Lucide icons, see lucide-license.txt.
const campusIcons = {
  "messages-square":
    '<path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />\n  <path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1" />',
  camera:
    '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" />\n  <circle cx="12" cy="13" r="3" />',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0" />\n  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />',
  "check-circle-2":
    '<circle cx="12" cy="12" r="10" />\n  <path d="m16 9-5.5 5.5L8 12" />',
  zap: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z" />',
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />',
  timer:
    '<line x1="10" x2="14" y1="2" y2="2" />\n  <line x1="12" x2="15" y1="14" y2="11" />\n  <circle cx="12" cy="14" r="8" />',
  "book-open-text":
    '<path d="M12 5v16" />\n  <path d="M16 13h2" />\n  <path d="M16 9h2" />\n  <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" />\n  <path d="M6 13h2" />\n  <path d="M6 9h2" />',
  image:
    '<rect width="18" height="18" x="3" y="3" rx="2" ry="2" />\n  <circle cx="9" cy="9" r="2" />\n  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9" />',
  "cloud-check":
    '<path d="m17 15-5.5 5.5L9 18" />\n  <path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327" />',
  "chevron-left": '<path d="m15 18-6-6 6-6" />',
  plus: '<path d="M5 12h14" />\n  <path d="M12 5v14" />',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />',
  bookmark:
    '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />',
  "trash-2":
    '<path d="M10 11v6" />\n  <path d="M14 11v6" />\n  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />\n  <path d="M3 6h18" />\n  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />',
  bolt: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16" />\n  <circle cx="12" cy="12" r="4" />',
  mic: '<path d="M12 19v3" />\n  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />\n  <rect x="9" y="2" width="6" height="13" rx="3" />',
  "audio-lines":
    '<path d="M2 10v3" />\n  <path d="M6 6v11" />\n  <path d="M10 3v18" />\n  <path d="M14 8v7" />\n  <path d="M18 5v13" />\n  <path d="M22 10v3" />',
  "alarm-clock":
    '<circle cx="12" cy="13" r="8" />\n  <path d="M12 9v4l2 2" />\n  <path d="M5 3 2 6" />\n  <path d="m22 6-3-3" />\n  <path d="M6.38 18.7 4 21" />\n  <path d="M17.64 18.67 20 21" />',
  trophy:
    '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2" />\n  <path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2" />\n  <path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3" />\n  <path d="M4 22h16" />\n  <path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" />\n  <path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" />',
  focus:
    '<circle cx="12" cy="12" r="3" />\n  <path d="M3 7V5a2 2 0 0 1 2-2h2" />\n  <path d="M17 3h2a2 2 0 0 1 2 2v2" />\n  <path d="M21 17v2a2 2 0 0 1-2 2h-2" />\n  <path d="M7 21H5a2 2 0 0 1-2-2v-2" />',
  "list-filter":
    '<path d="M2 5h20" />\n  <path d="M6 12h12" />\n  <path d="M9 19h6" />',
  sigma:
    '<path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2" />',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2" />\n  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
  "arrow-right": '<path d="M5 12h14" />\n  <path d="m12 5 7 7-7 7" />',
  "pen-line":
    '<path d="M13 21h8" />\n  <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />',
};
const sections = [
  "題庫",
  "試題篩選",
  "複習與筆記",
  "複習與筆記",
  "學習統計",
  "作答中",
  "練習成果",
  "分享試題",
  "討論區",
  "設定",
  "108 課綱公式速查庫",
  "拍照查題",
  "練習中心",
  "複習與筆記",
];
const campusTabs = [
  [0, "題庫", "book-open-text"],
  [2, "複習", "bookmark"],
  [4, "統計", "chart-no-axes-column"],
  [8, "討論", "messages-square"],
  [9, "設定", "settings"],
];
let returnPage = 0;
function renderChrome(n) {
  const previous = Number(document.body.dataset.screen);
  if ([10, 11].includes(n) && ![10, 11].includes(previous))
    returnPage = previous || 0;
  document.body.dataset.screen = n;
  const nav = $("nav");
  if (!nav.childElementCount)
    nav.innerHTML = campusTabs
      .map(([id, label, symbol]) => btn(icon(symbol) + label, "go:" + id))
      .join("");
  const active = [0, 0, 1, 1, 2, -1, -1, -1, 3, 4, -1, -1, 0, 1][n];
  Array.from(nav.children).forEach((b, i) => {
    b.classList.toggle("on", i === active);
    if (i === active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  if (active >= 0) nav.style.setProperty("--tab", active);
  document.title = "學測++｜" + sections[n];
  $("#pageName").textContent = sections[n];
  const back = [10, 11].includes(n);
  $("#home").onclick = () => go(back ? returnPage : 0);
  $("#home").setAttribute(
    "aria-label",
    "學測++ " + sections[n] + (back ? "，返回上一頁" : "，回到首頁"),
  );
  $("#tools").innerHTML =
    (n === 5 && run?.end
      ? '<b id="time" role="timer" aria-label="剩餘時間"></b>'
      : "") +
    ([0, 2, 3, 13].includes(n)
      ? btn(icon("camera") + "拍題", "go:11", "sand")
      : "") +
    ([0, 2, 3, 4, 13].includes(n)
      ? btn(icon("sigma") + "公式庫", "go:10", "mist")
      : "");
}
function ui(label, action, cls = "", pressed) {
  return `<button type="button" data-ui="${action}" class="${cls}" ${pressed === undefined ? "" : 'aria-pressed="' + pressed + '"'}>${label}</button>`;
}
function chips(group, labels, selected, cls = "chips") {
  return `<div class="${cls}">${labels.map((x, i) => ui(esc(x), group + ":" + i, "", i === selected)).join("")}</div>`;
}
function hiddenTitle() {
  return '<h1 class="srTitle">' + sections[page] + "</h1>";
}
const dayNumber = () => Math.floor(Date.parse(date()) / 86400000);
function summary() {
  const counts = new Map();
  for (const l of state.log) counts.set(l.day, (counts.get(l.day) || 0) + 1);
  const today = counts.get(date()) || 0;
  let day = dayNumber() - (today ? 0 : 1),
    streak = 0;
  while (counts.has(new Date(day-- * 86400000).toISOString().slice(0, 10)))
    streak++;
  return {
    today,
    streak,
    pct: Math.min(100, Math.round((today / state.goal) * 100)),
  };
}
const years = [];
const filters = { source: "", year: "", sub: "", status: 0, term: "" };
function revealActiveChips() {
  for (const active of main.querySelectorAll(
    '.chips [aria-pressed="true"]:not(:first-child)',
  )) {
    const row = active.parentElement;
    const box = active.getBoundingClientRect();
    const bounds = row.getBoundingClientRect();
    if (box.right > bounds.right)
      row.scrollLeft = box.left - bounds.left + (box.width - bounds.width) / 2;
  }
}
function bindSearch(input, update) {
  let previous = input.value;
  function commit(event) {
    if (event.isComposing || input.value === previous) return;
    previous = input.value;
    update(input.value);
  }
  input.addEventListener("input", commit);
  input.addEventListener("compositionend", commit);
  return () => {
    previous = input.value;
  };
}
function dashboard() {
  const { today, streak, pct } = summary();
  const remaining =
    Math.ceil(Date.parse(state.targetDate) / 86400000) - dayNumber();
  const yearLabel = Number(state.targetDate.slice(0, 4)) - 1911;
  const sources = [
    "全部",
    "學測歷屆",
    "試辦／參考卷",
    "全部模考",
    "原創模考",
    ...catalog.sources.slice(4),
  ];
  if (!years.length)
    years.push(...new Set(papers.map((p) => p.year).sort((a, b) => b - a)));
  main.innerHTML =
    hiddenTitle() +
    `<div class="desk"><div class="dash">
 <section class="card overview">
 <div class="metrics">${ui(`<small>${yearLabel}學測・${state.targetDate.slice(5).replace("-", "/")}${icon("pencil")}</small><span><b>${Math.abs(remaining)}</b> 天${remaining < 0 ? "前" : ""}</span>`, "date")}
 ${state.minimal ? "" : `<div><small>連續</small><span><b>${streak}</b> 天</span></div>`}
 <div><small>今日進度</small><span><b>${today}/${state.goal}</b> 題</span></div></div>
 <div class="bar"><div style="width:${pct}%"></div></div>
 <div class="pair">${ui(icon("timer") + '<span id="focusTime">' + focusText() + "</span>" + arrow, "focus", "outline")}${btn(icon("zap") + "弱項（" + state.wrong.length + "）", "go:2", "sand")}</div>
 </section>
 ${run?.end ? '<div class="resumeNotice">倒數持續中，到時自動交卷 <b role="timer" aria-label="剩餘時間" id="resumeTime"></b></div>' : ""}
 ${run ? btn("繼續作答 · " + esc(run.name) + " " + (run.pos + 1) + "/" + run.ids.length, "go:5", "primary wide") : ""}
 ${state.lastResult && !run?.exam ? btn("考後回顧 · " + esc(state.lastResult.name), "lastResult", "outline wide") : ""}
 <div class="catalog"><label class="lookup">${icon("search")}<input id="findPaper" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="搜尋試卷" aria-keyshortcuts="/ Control+K Meta+K" placeholder="搜尋試卷（北模、115）" value="${esc(filters.term)}"><button type="button" id="clearFind" aria-label="清除搜尋" ${filters.term ? "" : "hidden"}>${icon("x")}</button><kbd class="searchHint" aria-hidden="true">/</kbd></label>
 ${chips("source", sources, ["", "正式試題", "其他試卷", "全部模考", "原創模考", ...catalog.sources.slice(4)].indexOf(filters.source))}
 ${chips("year", ["全部年份", ...years.map((y) => y + "年")], years.indexOf(filters.year) + 1)}
 ${chips("subject", ["全部", ...names], names.indexOf(filters.sub) + 1)}</div>
 <section class="card challenge"><div class="line"><h2>挑戰模式</h2><small>跨科混合・自動交卷</small></div>
 <div class="challengeGrid">${[10, 20].map((i) => ui(icon("zap") + i + " 題・" + i + " 分", "speed:" + i, "primary")).join("")}${[10, 20].map((i) => ui(icon("play") + "混合 " + i + " 題", "mix:" + i, "sand")).join("")}</div></section>
 <div class="dashLinks">${btn("進階篩選", "go:1", "link")}${btn("自訂練習", "custom", "link")}${btn("練習中心", "go:12", "link")}</div>
 </div><div class="papers">
 <div class="line paperHead"><small id="paperCount" role="status"></small>${ui("清除篩選", "reset", "link resetFilters")}${chips("status", ["全部", "已做", "未做"], filters.status)}</div>
 <div id="papers" class="list"></div>
 <button id="installGuide" data-install hidden>將學測++ 加到主畫面</button>
 </div></div>`;
  const findInput = $("#findPaper"),
    clearFind = $("#clearFind"),
    syncClear = () => (clearFind.hidden = !findInput.value);
  bindSearch(findInput, (value) => {
    filters.term = value;
    syncClear();
    paperList();
  });
  clearFind.onclick = () => {
    findInput.value = "";
    filters.term = "";
    syncClear();
    paperList();
    findInput.focus();
  };
  findInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && findInput.value) clearFind.click();
  });
  revealActiveChips();
  $("#installGuide").onclick = () => {
    popup("加入主畫面", webApp.instructions());
    webApp.bind();
  };
  window.webApp?.refresh();
  paperList();
}
function paperList(limit = 10) {
  const { matches, questions, missing } = catalog.find({
    subject: filters.sub,
    year: filters.year,
    source: filters.source,
    kind: "",
    search: filters.term,
  });
  const found = filters.term.trim()
    ? new Set(questions.map((q) => q.paper))
    : null;
  const list = (
    !found || matches.length === found.size ? matches : [...found]
  ).filter(
    (p) =>
      !filters.status ||
      p.qs.some((q) => seen.has(q.id)) === (filters.status === 1),
  );
  const active = [
    filters.source === "正式試題"
      ? "學測歷屆"
      : filters.source === "其他試卷"
        ? "試辦／參考卷"
        : filters.source,
    filters.year && filters.year + "年",
    filters.sub,
    filters.status && ["", "已做", "未做"][filters.status],
    filters.term.trim() && "「" + filters.term.trim() + "」",
  ].filter(Boolean);
  $("#paperCount").textContent =
    "共 " + list.length + " 份試卷" + (active.length ? "・" + active.join("・") : "");
  const reset = $(".resetFilters");
  if (reset) reset.hidden = !active.length;
  $("#papers").innerHTML =
    list
      .slice(0, limit)
      .map((p) => {
        const i = papers.indexOf(p),
          done = p.qs.filter((q) => seen.has(q.id)).length;
        return `<article class="card sheetCard"><div class="row"><span class="pill mist">${esc(p.session === "正式試題" ? "學測歷屆" : p.session)}</span><span class="pill sand">${esc(p.year)}年・${esc(p.sub)}</span><small>${done ? "已答 " + done + "/" : ""}${p.qs.length} 題</small></div><h2>${esc(p.name)}</h2>${done ? `<div class="paperProgress" role="progressbar" aria-label="已答進度" aria-valuemin="0" aria-valuemax="${p.qs.length}" aria-valuenow="${done}"><i style="width:${Math.round((done / p.qs.length) * 100)}%"></i></div>` : ""}<div class="pair">${btn(icon("play") + "開始練習", "paper:" + i, "primary")}${btn(icon("timer") + "模擬考", "mock:" + i, "sand")}${advisorButton("AI 考點整理", "paper", i, "outline")}</div></article>`;
      })
      .join("") ||
    `<section class="card empty"><p>${missing ? "目前題庫未收錄「" + esc(missing) + "」試卷。" : "找不到符合的試卷。"}</p>${ui("清除篩選", "reset", "outline")}</section>`;
  if (limit < list.length)
    $("#papers").insertAdjacentHTML(
      "beforeend",
      ui(
        "更多試卷（剩餘 " + (list.length - limit) + " 份）",
        "more:" + limit,
        "outline wide",
      ),
    );
}
function focusText() {
  const left = Math.max(0, Math.ceil((state.focusEnd - Date.now()) / 1000));
  return left
    ? "專注 " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
    : "番茄鐘・今日 " + (state.focusLog[date()] || 0) + "分";
}
function updateFocus() {
  if (typeof state === "undefined") return;
  if (state.focusEnd && Date.now() >= state.focusEnd) {
    state.focusEnd = 0;
    state.focusLog[date()] = (state.focusLog[date()] || 0) + 25;
    save();
  }
  if ($("#focusTime")) $("#focusTime").textContent = focusText();
}
function changeDate() {
  popup(
    "考試倒數",
    `<label>考試日期<input type="date" id="examDate" autocomplete="off" min="2000-01-01" max="2100-12-31" value="${state.targetDate}"></label>${ui("儲存", "saveDate", "primary wide")}`,
  );
}
const reviewFilter = { when: "all", sort: "due" };
function scheduleReview({ id, ok }) {
  const prior = state.schedule[id];
  if (!ok) state.schedule[id] = { step: 0, due: dayNumber() };
  else if (prior || state.wrong.includes(id)) {
    const step = Math.min(4, (prior?.step || 0) + 1);
    state.schedule[id] = { step, due: dayNumber() + [0, 1, 3, 7, 14][step] };
  }
}
function due(id, today = dayNumber()) {
  return (state.schedule[id]?.due ?? today) - today;
}
function reviewPool() {
  return [...new Set([...state.wrong, ...Object.keys(state.schedule)])];
}
function scheduled(ids) {
  const today = dayNumber();
  const wrong = new Set(state.wrong);
  const errors = new Map(),
    last = new Map();
  if (reviewFilter.sort !== "due")
    state.log.forEach((l, i) => {
      last.set(l.id, i);
      if (!l.ok) errors.set(l.id, (errors.get(l.id) || 0) + 1);
    });
  return ids
    .filter(
      (id) =>
        reviewFilter.when === "all" ||
        (reviewFilter.when === "due"
          ? due(id, today) <= 0
          : reviewFilter.when === "wrong"
            ? wrong.has(id)
            : !wrong.has(id)),
    )
    .sort((a, b) =>
      reviewFilter.sort === "due"
        ? due(a, today) - due(b, today)
        : reviewFilter.sort === "errors"
          ? (errors.get(b) || 0) - (errors.get(a) || 0)
          : (last.get(b) || 0) - (last.get(a) || 0),
    );
}
function reviewTiming(days) {
  return days < 0 ? `逾期 ${-days} 天` : days ? `${days} 天後複習` : "今日到期";
}
function reviewHeader() {
  const ids = reviewPool();
  const today = dayNumber();
  const days = page === 2 ? ids.map((id) => due(id, today)) : [];
  const n = days.filter((d) => d <= 0).length;
  const overdue = days.filter((d) => d < 0).length;
  const nextDue = days.reduce((min, d) => Math.min(min, d), Infinity);
  const row = (k, options) =>
    '<div class="chips">' +
    Object.entries(options)
      .map(
        ([value, label]) =>
          `<button type="button" data-review="${k}:${value}" aria-pressed="${reviewFilter[k] === value}">${label}</button>`,
      )
      .join("") +
    "</div>";
  return (
    hiddenTitle() +
    chips(
      "review",
      [
        "錯題 " + ids.length,
        "收藏 " + state.stars.length,
        "筆記 " + Object.keys(state.notes).length,
      ],
      [2, 3, 13].indexOf(page),
      "segments",
    ) +
    (page !== 2 || !ids.length
      ? ""
      : `
 <section class="card schedule"><h2>${icon("clock-3")} 記憶曲線排程 <small>1 → 3 → 7 → 14 天</small></h2>
 <p class="scheduleNote">待複習 ${state.wrong.length} 題，答對後仍會定期複習。${overdue ? `今日到期含逾期 ${overdue} 題。` : ""}</p>
 <div class="counters"><span>今日到期 <b>${n}</b></span><span>3 天內 <b>${days.filter((d) => d > 0 && d <= 3).length}</b></span><span>已答對 <b>${ids.length - state.wrong.length}</b></span></div>
 ${n ? ui(icon("zap") + "重刷今日到期（" + Math.min(n, 15) + " 題）", "due", "primary wide") : `<small>今日已完成，下次複習在 ${nextDue} 天後。</small>`}</section>
 ${row("when", { all: "全部", due: "今日到期", wrong: "待複習", done: "已答對" }) + row("sort", { due: "記憶曲線", errors: "錯誤次數", latest: "最新" })}`)
  );
}
function reviewCard(id, record) {
  const q = byId[id];
  return `<article class="card recap" aria-label="${esc(q.paper.name)}第 ${q.n} 題"><div class="line"><span class="pill mist">${esc(q.paper.sub)}　第 ${q.n} 題</span>${page === 2 ? "<small>" + reviewTiming(due(id)) + "</small>" : ""}${ui(icon("bookmark"), "star:" + all.indexOf(q), "", state.stars.includes(id)).replace('type="button"', `type="button" aria-label="切換收藏，${esc(q.paper.sub)}第 ${q.n} 題"`)}</div>
 ${page === 2 ? `<p class="reviewStage">${state.wrong.includes(id) ? "待複習" : "已答對 · 定期複習"}</p>` : ""}
 <small>${esc(q.paper.name)}</small>${questionContent(q, "review")}
 <details><summary>核對答案</summary><p>作答　${esc(record?.answer || "未填寫")}</p><p>參考答案　${esc(referenceAnswer(q))}</p></details>
 ${page === 2 ? advisorButton("AI 錯題分析", "local", id) : ""}
 ${btn("練習這一題", "single:" + all.indexOf(q), "outline wide")}</article>`;
}
const scales = [
  [100, 5.106],
  [100, 6.09733],
  [100, 5.72333],
  [100, 6.214],
  [128, 7.90533],
  [144, 7.80133],
];
function grades(sessions = null) {
  const bands = [
    [13, 12, 10, 9, 7],
    [13, 11, 8, 5, 3],
    [12, 10, 8, 5, 4],
    [11, 9, 5, 3, 2],
    [13, 12, 9, 7, 5],
    [13, 12, 10, 8, 7],
  ];
  return names
    .map((name, i) => {
      const items = sessions
        ? sessions.filter(
            (r) => r.subject === name || (i === 0 && r.subject === "國文"),
          )
        : state.log.filter((l) => byId[l.id].paper.sub === name);
      const total = sessions
        ? items.reduce((n, r) => n + r.totalQuestions, 0)
        : items.length;
      const correct = sessions
        ? items.reduce((n, r) => n + r.correctCount, 0)
        : items.filter((l) => l.ok).length;
      const [max, unit] = scales[i],
        score = total ? Math.round((100 * max * correct) / total) / 100 : 0;
      let level = 0;
      while (level < 15 && score > Math.round(level * unit * 100) / 100)
        level++;
      const band =
        ["頂標", "前標", "均標", "後標", "底標"][
          bands[i].findIndex((n) => level >= n)
        ] || "底標以下";
      return `<div class="estimate"><div class="line"><strong>${name}</strong><small>目標 ${state.targets[i]} 級</small><b>${total ? "約 " + level + " 級分" : "尚未練習"}</b></div>
 <small>作答 ${esc(total)} 題・答對 ${esc(correct)} 題${total ? "・正確率 " + Math.round((correct * 100) / total) + "% · " + band + " · " + (level >= state.targets[i] ? "已達標" : "差 " + (state.targets[i] - level) + " 級") : ""}${total && total < 10 ? "・樣本少" : ""}</small>
 <div class="bar"><div style="width:${(100 * level) / 15}%"></div></div></div>`;
    })
    .join("");
}

let statTab = 0;
function progressPage() {
  const { today, streak, pct } = summary();
  const n = state.log.length,
    rate = n
      ? Math.round((100 * state.log.filter((l) => l.ok).length) / n) + "%"
      : "—";
  const head =
    hiddenTitle() +
    chips("stats", ["學習統計", "進度徽章", "個人排行"], statTab, "segments");
  if (statTab === 1) {
    main.innerHTML =
      head +
      '<div class="list">' +
      [
        ["初試身手", n, 1],
        ["百題達人", n, 100],
        ["持續學習", streak, 7],
        ["今日達標", today, state.goal],
      ]
        .map(
          ([title, count, goal]) =>
            `<article class="card line"><h2>${icon("trophy")} ${title}</h2><span class="pill ${count >= goal ? "sand" : "mist"}">${count >= goal ? "已達成" : count + " / " + goal}</span></article>`,
        )
        .join("") +
      "</div>";
    return;
  }
  if (statTab === 2) {
    const days = new Map();
    state.log.forEach((l) => days.set(l.day, (days.get(l.day) || 0) + 1));
    main.innerHTML =
      head +
      '<section class="card"><h2>單日刷題紀錄</h2>' +
      ([...days]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([day, count], i) => `<p>${i + 1}　${day}　${count} 題</p>`)
        .join("") || "尚無紀錄") +
      "</section>";
    return;
  }
  const metrics = `<div class="stats">${[
    ["總刷題數", n + " 題"],
    ["平均正確率", rate],
    ["連續天數", streak + " 天"],
    ["待複習錯題", state.wrong.length + " 題"],
  ]
    .map(
      ([t, v]) =>
        '<div class="card"><small>' + t + "</small><b>" + v + "</b></div>",
    )
    .join("")}</div>`;
  main.innerHTML =
    head +
    `<section class="card today"><div class="ring" style="--p:${pct}%"><b>${today}/${state.goal} 題</b><small>${pct}%</small></div><div><h2 class="accentTitle">今日進度</h2><p>今日已答 ${today} 題，目標 ${state.goal} 題</p><small>${today >= state.goal ? "今天的目標已達成" : "再答 " + (state.goal - today) + " 題即可達標"}</small></div></section>` +
    metrics +
    (n
      ? weekly(streak)
      : `<section class="card empty"><h2>還沒有作答紀錄</h2><p>完成第一題後，就能查看近七天的練習量和各科表現。</p>${btn("前往題庫", "go:0", "primary")}</section>`) +
    `<section class="card"><div class="line"><h2 class="accentTitle">各科級分預估與目標</h2>${ui("設定目標", "targets", "outline")}</div><p class="muted">以作答正確率及 115 學測級距估算，僅供練習參考。</p>${grades()}</section>` +
    (n ? recentAnswers() : "");
}
function settingsPage() {
  const mode = state.followSystem ? 0 : state.dark ? 2 : 1;
  main.innerHTML =
    hiddenTitle() +
    `<div class="settingsList">
 <section class="card" id="account"></section>
 <section class="card"><h2>${icon("moon")} 介面主題</h2>${chips("theme", ["跟隨系統", "淺色護眼", "深色專注"], mode, "segments")}
 <hr><h2>${icon("book-open") || ""} 閱讀字體大小（題目與選項）</h2>${chips("font", ["緊湊", "標準", "放大"], state.large ? 2 : state.compact ? 0 : 1, "segments")}</section>
 <section class="card"><h2>${icon("bell")} 每日目標與提醒</h2><label>本機刷題目標：<output id="goalNum">${state.goal}</output> 題<input type="range" id="goalRange" min="1" max="${Math.max(100, state.goal)}" value="${state.goal}"></label>
 <hr><div class="line"><div>各科目標級分（115 學測級距）<br><small class="targetSummary">${state.targets.map((t, i) => ["國", "英", "數A", "數B", "自", "社"][i] + t).join("・")}</small></div>${ui("設定", "targets", "outline")}</div><hr>
 <div class="line"><div>考試倒數<br><small>${state.targetDate}</small></div>${ui("修改日期", "date", "outline")}</div><hr>
 <p>每日學習提醒</p>${chips("reminder", ["07:30", "19:30", "21:00", "22:30"], reminderIndex)}<div class="pair">${ui(reminderPreference() ? "關閉 " + esc(reminderPreference()) + " 提醒" : "開啟網頁提醒", "webReminder", "outline")}${ui("測試通知", "testReminder", "outline")}</div><small>網頁開啟時才可提醒，背景分頁可能延遲。關閉後請使用行事曆。</small>${ui("加入行事曆（每天）", "calendar", "sand wide")}</section>
 <section class="card"><h2>${icon("shield")} 隱私與系統權限</h2>
 <label class="line">專注極簡模式<input id="minimal" type="checkbox" role="switch" ${state.minimal ? "checked" : ""}></label><small>隱藏首頁連續天數。練習資料保存在這個瀏覽器。</small>
 <hr>${btn("進度備份、安裝與動態效果", "config", "outline wide")}</section></div>`;
  accountPanel();
  $("#goalRange").oninput = (e) => ($("#goalNum").textContent = e.target.value);
  $("#goalRange").onchange = (e) => {
    state.goal = +e.target.value;
    save();
  };
  $("#minimal").onchange = (e) => {
    state.minimal = e.target.checked;
    save();
  };
}
let formulaSub = 0,
  formulaTerm = "",
  reminderIndex = Math.max(
    0,
    ["07:30", "19:30", "21:00", "22:30"].indexOf(reminderPreference()),
  ),
  communityTab = 0;
const subjectsRef = ["全部", "數學", "物理", "化學", "地科", "生物", "已收藏"];
function notation(value) {
  let s = esc(value).replace(/\\(left|right)/g, "");
  const parts = [];
  const savePart = (html) => {
    parts.push(html);
    return "§" + (parts.length - 1) + "§";
  };
  for (let i = 0; i < 8; i++) {
    const next = s
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a, b) =>
        savePart(
          '<span class="frac"><span>' +
            a +
            "</span><span>" +
            b +
            "</span></span>",
        ),
      )
      .replace(/\\(vec|sqrt)\{([^{}]*)\}/g, (_, op, v) =>
        savePart(
          op === "vec"
            ? '<span class="vec">' + v + "</span>"
            : '√<span class="rad">' + v + "</span>",
        ),
      )
      .replace(
        /([_^])(?:\{([^{}]+)\}|\(([^()]+)\)|([a-zA-Z0-9]))/g,
        (_, op, a, b, c) => {
          const tag = op === "^" ? "sup" : "sub";
          return savePart("<" + tag + ">" + (a || b || c) + "</" + tag + ">");
        },
      );
    if (next === s) break;
    s = next;
  }
  for (let i = parts.length - 1; i >= 0; i--)
    s = s.replaceAll("§" + i + "§", () => parts[i]);
  return s;
}
function formulaPage() {
  main.innerHTML =
    hiddenTitle() +
    chips("formula", subjectsRef, formulaSub) +
    '<label class="lookup">' +
    icon("search") +
    '<input type="search" id="formulaFind" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="搜尋公式" placeholder="跨科搜尋公式（例：貝氏、pH、星等）" value="' +
    esc(formulaTerm) +
    '"></label><p id="sum" role="status"></p><div class="list" id="formulaList"></div>';
  revealActiveChips();
  bindSearch($("#formulaFind"), (value) => {
    formulaTerm = value;
    listFormulas();
  });
  listFormulas();
}
// Keep the original indices for favorites while matching printed and typed notation.
function formulaText(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[−–]/g, "-")
    .replace(/[\^_{}\s]/g, "");
}
let formulaIndex,
  loadingFormulas = false;
function retryFormulas() {
  if (loadingFormulas || formulaIndex) return;
  const script = document.createElement("script");
  script.src = document.querySelector('script[src^="formulas.js"]').src;
  loadingFormulas = true;
  listFormulas();
  script.onload = script.onerror = () => {
    script.remove();
    loadingFormulas = false;
    if (!$("#formulaList")) return;
    listFormulas();
    if (!modal.open && document.activeElement === document.body)
      $("#formulaFind").focus();
  };
  document.head.append(script);
}
function listFormulas() {
  const cards = [];
  const terms = formulaTerm.trim().split(/\s+/).map(formulaText);
  if (typeof formulas === "undefined") {
    $("#sum").textContent = loadingFormulas
      ? "正在載入公式…"
      : navigator.onLine
        ? "公式資料未載入。"
        : "目前離線，請連線後重試。";
    $("#formulaList").innerHTML = loadingFormulas
      ? ""
      : ui("重新載入公式", "retryFormulas", "outline");
    return;
  }
  formulaIndex ??= formulas.map((row) => formulaText(row.flat(2).join(" ")));
  formulas.forEach(([subject, topic, title, freq, lines, note], i) => {
    const liked = state.favorites.includes(i);
    if (
      formulaSub === 6
        ? !liked
        : formulaSub && subjectsRef[formulaSub] !== subject
    )
      return;
    if (!terms.every((term) => formulaIndex[i].includes(term))) return;
    cards.push(
      '<article class="card"><div class="line"><span class="pill mist">' +
        esc(subject + "・" + topic) +
        '</span><span class="pill sand">' +
        esc(freq) +
        "</span>" +
        ui(icon("star"), "fav:" + i, "fav", liked).replace(
          'type="button"',
          'type="button" aria-label="收藏公式・' + esc(title) + '"',
        ) +
        "</div><h2>" +
        esc(title) +
        '</h2><div class="equations" tabindex="0">' +
        lines
          .map(
            ([name, expr, condition]) =>
              "<div><small>" +
              esc(name) +
              "</small><div>" +
              notation(expr) +
              "</div>" +
              (condition ? "<small>" + notation(condition) + "</small>" : "") +
              "</div>",
          )
          .join("") +
        '</div><p class="muted">' +
        notation(note) +
        "</p></article>",
    );
  });
  $("#sum").textContent =
    subjectsRef[formulaSub] +
    " · " +
    cards.length +
    " 條公式" +
    (cards.length ? " · 寬公式可左右滑動" : "");
  const empty =
    formulaSub === 6 && !state.favorites.length
      ? "尚未收藏公式，點選公式卡的星號即可收藏。"
      : "沒有符合的公式，試試其他關鍵字或科目。";
  $("#formulaList").innerHTML =
    cards.join("") ||
    `<section class="card empty"><p>${empty}</p>${ui("查看全部公式", "resetFormula", "outline")}</section>`;
}
let picture, selectedPhoto;
function clearPicture() {
  if (picture) URL.revokeObjectURL(picture);
  picture = null;
  selectedPhoto = null;
}
function cameraPage() {
  main.innerHTML =
    hiddenTitle() +
    '<div class="settingsList"><section class="card"><h2 class="accentTitle">拍下紙本考卷題目</h2><p class="muted">可輸入關鍵字比對本機題庫，或選擇將照片與題目送交 AI。</p><div id="photo">' +
    icon("camera") +
    '尚未選取考卷照片</div><div class="pair">' +
    ui(icon("camera") + "拍照", "camera", "sand") +
    ui(icon("image") + "相簿選取", "album", "outline") +
    '</div><input hidden type="file" id="camera" accept="image/*" capture="environment"><input hidden type="file" id="album" accept="image/*"><button type="button" hidden class="outline wide" id="cropPhoto">框選題目與增強清晰度</button></section><section class="card"><h2>考科提示</h2>' +
    select("photoSub", ["全部科目", ...names]) +
    '<label>題目關鍵字<input type="search" id="photoTerm" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="輸入題幹或選項"></label>' +
    ui("比對題庫", "compare", "primary wide") +
    '<label>解題模式<select id="photoLevel"><option>精準解題</option><option>深度驗算（難題）</option></select></label>' +
    tutorButton() +
    '<div id="photoSave"></div>' +
    '<div id="photoHits"></div></section></div>';
  $("#photoSub").setAttribute("aria-label", "考科提示");
  for (const id of ["camera", "album"])
    $("#" + id).onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      clearPicture();
      selectedPhoto = file;
      $("#photoSave").replaceChildren();
      const status = $(".tutor [role=status]");
      if (status) status.textContent = "";
      const img = new Image();
      img.alt = "考卷照片";
      $("#cropPhoto").hidden = false;
      $("#cropPhoto").onclick = editPicture;
      e.target.value = "";
      img.onerror = () => {
        if (img.isConnected)
          $("#photo").textContent = "無法讀取照片，請重新選取。";
      };
      picture = URL.createObjectURL(file);
      img.src = picture;
      $("#photo").replaceChildren(img);
    };
}
// Drafts live only in this document. Guest and signed-in forms never share text.
const guestDrafts = [];
function bindDraft(drafts, ids) {
  const tab = communityTab;
  const fields = ids.map((id) => $("#" + id));
  fields.forEach((field, i) => {
    if (drafts[tab]) field.value = drafts[tab][i];
    field.addEventListener("input", () => {
      drafts[tab] = fields.map((el) => el.value);
    });
  });
}
function community() {
  main.innerHTML =
    hiddenTitle() +
    chips("community", ["讀書群", "討論區"], communityTab, "segments") +
    '<div class="settingsList"><section class="card"><h2>' +
    icon("messages-square") +
    (communityTab ? "討論草稿" : "讀書群邀請") +
    '</h2><p class="muted">登入後可查看 App 讀書群與討論區。草稿只在本頁暫存，重新整理後會清除。</p>' +
    '<div id="guestAccess"></div>' +
    "<label>" +
    (communityTab ? "討論主題" : "群組名稱") +
    '<input id="topic" maxlength="80" autocomplete="off" aria-describedby="draftError" placeholder="' +
    (communityTab ? "例如：自然科時間分配怎麼抓？" : "例如：學測衝刺小組") +
    '"></label><p id="draftError" role="alert"></p><label>考科' +
    select("discussionSub", ["跨科", ...names]) +
    "</label><label>" +
    (communityTab ? "討論內容" : "讀書計畫") +
    '<textarea id="post" rows="5" placeholder="' +
    (communityTab
      ? "寫下你的問題或心得…"
      : "例如：每週一起刷一份模考，互相訂正錯題") +
    '"></textarea></label>' +
    ui(icon("copy") + "複製文字", "copy", "primary wide") +
    '<p role="status" id="copyInfo"></p></section></div>';
  bindDraft(guestDrafts, ["topic", "discussionSub", "post"]);
  $("#topic")
    .closest("section")
    .addEventListener("input", () => {
      $("#draftError").textContent = "";
      $("#copyInfo").textContent = "";
    });
  guestAccess();
}
function guestAccess() {
  const box = $("#guestAccess");
  if (!box) return;
  box.innerHTML = navigator.onLine
    ? btn("前往設定登入 Google", "go:9", "sand wide")
    : '<p role="status">目前離線，仍可編輯與複製草稿。連線後即可登入。</p>';
}
for (const event of ["offline", "online"])
  window.addEventListener(event, () => {
    guestAccess();
    if ($("#formulaList") && typeof formulas === "undefined") listFormulas();
  });
let focusTimer;
function focusClock() {
  clearTimeout(focusTimer);
  updateFocus();
  if (state.focusEnd) focusTimer = setTimeout(focusClock, 1000);
}
function calendar() {
  const time = ["0730", "1930", "2100", "2230"][reminderIndex];
  const data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Xuece//Study//ZH",
    "BEGIN:VEVENT",
    "UID:study-" + time + "@goddog8787.github.io",
    "DTSTAMP:" +
      new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
      "Z",
    "DTSTART:" + date().replaceAll("-", "") + "T" + time + "00",
    "DURATION:PT25M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:學測++ 每日學習",
    "BEGIN:VALARM",
    "TRIGGER:PT0S",
    "ACTION:DISPLAY",
    "DESCRIPTION:學測++ 每日練習",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type: "text/calendar" }));
  link.download = "study.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
document.addEventListener("click", async (event) => {
  const b = event.target.closest("[data-ui]");
  if (!b || expireIfDue()) return;
  const [action, value] = b.dataset.ui.split(":");
  const i = Number(value);
  switch (action) {
    case "source":
      filters.source = [
        "",
        "正式試題",
        "其他試卷",
        "全部模考",
        "原創模考",
        ...catalog.sources.slice(4),
      ][i];
      break;
    case "year":
      filters.year = years[i - 1] || "";
      break;
    case "subject":
      filters.sub = names[i - 1] || "";
      break;
    case "status":
      filters.status = i;
      break;
    case "more":
      paperList(i + 10);
      $("#papers").children[i]?.querySelector("button")?.focus();
      return;
    case "reset":
      Object.assign(filters, {
        source: "",
        sub: "",
        year: "",
        status: 0,
        term: "",
      });
      go(0, false);
      return $("#findPaper").focus();
    case "speed":
    case "mix":
      return start(
        uniqueRandom(all.filter((q) => q.auto)).slice(0, i),
        "跨科混合",
        action === "speed" ? i : 0,
        action === "speed",
      );
    case "focus":
      if (
        !confirm(
          state.focusEnd
            ? "結束這次專注？未滿 25 分鐘不計入。"
            : "開始 25 分鐘專注？完成後自動記錄。",
        )
      )
        return;
      state.focusEnd = state.focusEnd ? 0 : Date.now() + 1500000;
      focusClock();
      return save();
    case "date":
      return changeDate();
    case "saveDate":
      if (!$("#examDate").value || !$("#examDate").reportValidity()) return;
      state.targetDate = $("#examDate").value;
      save();
      modal.close();
      return go(page);
    case "theme":
      state.followSystem = i === 0;
      state.dark = i === 2;
      appearance();
      save();
      break;
    case "font":
      state.large = i === 2;
      state.compact = i === 0;
      appearance();
      save();
      break;
    case "reminder":
      reminderIndex = i;
      if (reminderPreference()) {
        try {
          localStorage.setItem(
            "daily-reminder",
            ["07:30", "19:30", "21:00", "22:30"][i],
          );
          scheduleReminder();
          return settingsPage();
        } catch {}
      }
      break;
    case "testReminder":
    case "webReminder":
      return webReminder(action === "testReminder");
    case "calendar":
      return calendar();
    case "targets":
      return popup(
        "各科目標級分",
        names
          .map(
            (n, j) =>
              "<label>" +
              n +
              select(
                "target" + j,
                Array.from({ length: 15 }, (_, k) => k + 1),
                state.targets[j],
              ) +
              "</label>",
          )
          .join("") + ui("儲存目標", "saveTargets", "primary wide"),
      );
    case "saveTargets":
      state.targets = names.map((_, j) => +$("#target" + j).value);
      save();
      modal.close();
      return go(page);
    case "review":
      return go([2, 3, 13][i]);
    case "due":
      const today = dayNumber();
      return start(
        reviewPool()
          .filter((id) => due(id, today) <= 0)
          .sort((a, b) => due(a, today) - due(b, today))
          .slice(0, 15)
          .map((id) => byId[id]),
        "到期複習",
      );
    case "star": {
      toggle(state.stars, all[i].id);
      b.setAttribute("aria-pressed", String(state.stars.includes(all[i].id)));
      const tab = $('[data-ui="review:1"]');
      if (tab) tab.textContent = "收藏 " + state.stars.length;
      return;
    }
    case "stats":
      statTab = i;
      return go(4);
    case "retryFormulas":
      return retryFormulas();
    case "resetFormula":
      formulaSub = 0;
      formulaTerm = "";
      formulaPage();
      $("#formulaFind").focus();
      return;
    case "formula":
      formulaSub = i;
      listFormulas();
      break;
    case "fav":
      toggle(state.favorites, i);
      if (formulaSub === 6) {
        const index = Array.from(main.querySelectorAll(".fav")).indexOf(b);
        listFormulas();
        const stars = main.querySelectorAll(".fav");
        (stars[index] || stars[index - 1] || $("#formulaFind")).focus();
        return;
      }
      b.setAttribute("aria-pressed", String(state.favorites.includes(i)));
      return;
    case "community":
      communityTab = i;
      return go(8);
    case "copy": {
      if (!$("#topic").value.trim() && !$("#post").value.trim()) {
        $("#draftError").textContent = "請先輸入標題或內容。";
        $("#topic").focus();
        return;
      }
      const draftText = () =>
        [
          "【" + $("#discussionSub").value + "】" + $("#topic").value,
          $("#post").value,
        ].join("\n");
      const msg = draftText();
      const status = $("#copyInfo");
      try {
        await navigator.clipboard.writeText(msg);
        if (status.isConnected && msg === draftText())
          status.textContent = "已複製";
      } catch {
        if (status.isConnected && msg === draftText())
          status.textContent = "請手動複製：" + msg;
      }
      return;
    }
    case "camera":
    case "album":
      return $("#" + action).click();
    case "compare": {
      const q = $("#photoTerm").value.trim(),
        s = $("#photoSub");
      $("#photoHits").innerHTML = q
        ? catalog
            .find({
              subject: s.selectedIndex ? s.value : "",
              year: "",
              source: "",
              kind: "",
              search: q,
            })
            .questions.slice(0, 15)
            .map(questionButton)
            .join("") || "沒有符合的題目"
        : "請先輸入關鍵字";
      return;
    }
    default:
      return;
  }
  for (const el of b.parentElement.children)
    el.setAttribute("aria-pressed", String(el === b));
  if (page === 0) paperList();
});
document.addEventListener("keydown", (event) => {
  const typing = event.target.closest?.(
    "input, textarea, select, [contenteditable]",
  );
  if (
    page === 0 &&
    !typing &&
    !event.altKey &&
    ((event.key === "/" && !event.ctrlKey && !event.metaKey) ||
      (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)))
  ) {
    event.preventDefault();
    $("#findPaper")?.focus();
  }
});
matchMedia("(prefers-color-scheme:dark)").addEventListener?.("change", () => {
  if (typeof appearance === "function") appearance();
});
(() => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "backTop";
  btn.setAttribute("aria-label", "回到頁面頂端");
  btn.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
  btn.hidden = true;
  document.body.append(btn);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let ticking = false;
  addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        btn.hidden = scrollY < 600;
        ticking = false;
      });
    },
    { passive: true },
  );
  btn.addEventListener("click", () =>
    scrollTo({ top: 0, behavior: reduced.matches ? "auto" : "smooth" }),
  );
})();
