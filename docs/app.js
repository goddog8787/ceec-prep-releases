const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog");
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[n] || campusIcons[n]}</svg>`;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
// HTML discards one leading newline immediately after a textarea start tag.
const textareaText = (value) => "\n" + esc(value);
const names = ["國綜", "英文", "數學A", "數學B", "自然", "社會"],
  symbols = ["book-open", "languages", "radical", "sigma", "atom", "earth"],
  colors = ["#167c69", "#4071c2", "#845ac2", "#c97320", "#10869d", "#ca5963"];
const tile = (i, n = symbols[i]) =>
  `<span class="tile" style="background:${colors[i]}16;color:${colors[i]}">${icon(n)}</span>`;
const tabs = ["練習首頁", "試題庫", "錯題本", "我的收藏", "學習統計"],
  navicons = [
    "house",
    "library",
    "book-open-check",
    "bookmark",
    "chart-no-axes-column",
  ];
const btn = (label, action, cls = "") =>
  `<button class="${cls}" type="button" data-action="${esc(action)}">${label}</button>`;
const date = () => new Date().toLocaleDateString("sv-SE");
const all = papers.flatMap((p) =>
  p.qs.map((q) => {
    q.paper = p;
    q.id = p.id + "-" + q.n;
    q.auto = ["SINGLE", "MULTI"].includes(q.t) && q.a !== "無答案";
    return q;
  }),
);
const byId = Object.fromEntries(all.map((q) => [q.id, q]));
const { state, persist, exportProgress, importProgress } = loadProgress(byId);
let run = state.run,
  page = 0,
  interval,
  subject = "",
  year = "",
  search = "";
function save() {
  if (run?.exam)
    run.responses[run.pos] = { choice: run.choice, draft: run.draft };
  state.run = run;
  persist();
  syncChanged();
}
function toggle(arr, id) {
  const index = arr.indexOf(id);
  if (index === -1) arr.unshift(id);
  else arr.splice(index, 1);
  save();
}
const heading = (name, right = "") =>
  `<div class="title"><h1>${name}</h1>${right}</div>`;
const arrow = icon("chevron-right");
const select = (id, arr, value = "") =>
  `<select id="${id}">${arr.map((x) => `<option ${x === value ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
function popup(name, content) {
  const replacing = modal.open;
  modal.innerHTML = heading(name, btn(icon("x"), "close")) + content;
  modal.querySelector("h1").id = "dialog-title";
  modal.querySelector("button").setAttribute("aria-label", "關閉");
  const source = document.activeElement
    ?.closest("button")
    ?.getBoundingClientRect();
  modal.style.setProperty(
    "--origin",
    source
      ? `${(100 * (source.left + source.width / 2)) / innerWidth}% ${(100 * (source.top + source.height / 2)) / innerHeight}%`
      : "center",
  );
  if (!replacing) modal.showModal();
  modal.scrollTop = 0;
  if (replacing) modal.querySelector("button").focus({ preventScroll: true });
}
// Native fragment navigation would replace the shared question ID.
$(".skip").onclick = (event) => {
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start" });
};
$("#home").onclick = () => go(0);
const seen = new Set(state.log.map((l) => l.id));
const types = {
  SINGLE: "單選題",
  MULTI: "多選題",
  FILL: "選填題",
  MIXED: "混合題",
};
const catalog = createCatalog(papers, types);
let kind = "",
  source = "",
  filtered = [],
  shown = 0,
  reviewIds = [];
function appearance() {
  document.body.dataset.motion = state.motion;
  document.body.classList.toggle("compact", state.compact);
  if (state.followSystem)
    state.dark = matchMedia("(prefers-color-scheme:dark)").matches;
  document.body.classList.toggle("dark", !!state.dark);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => (m.content = state.dark ? "#141414" : "#faf9f5"));
  document.body.classList.toggle("large", !!state.large);
}
appearance();
$("#logo").innerHTML = icon("graduation-cap");
$("#config").innerHTML = icon("settings");
function offlineStatus() {
  if (location.protocol === "file:") return "目前使用本機檔案。";
  if (!navigator.serviceWorker?.controller)
    return "尚未啟用離線題庫，請保持連線。";
  return "離線題庫已啟用。附圖按需快取，未儲存的圖片仍需連線。";
}
// Read only the latest automatic snapshot. Restoring it still goes through
// the same validation, confirmation and conflict checks as any other import.
function offerBackup() {
  let key;
  try {
    key = Object.keys(localStorage)
      .filter((k) => /^xuece-v1-backup-\d{13}$/.test(k))
      .sort()
      .pop();
  } catch {
    return;
  }
  if (!key) return;
  const stamp = key.split("-").pop();
  const button = document.createElement("button");
  button.type = "button";
  button.className = "outline";
  button.textContent =
    "下載最近自動備份 · " + new Date(Number(stamp)).toLocaleString("zh-TW");
  button.onclick = () => {
    const status = $("#importStatus");
    try {
      const raw = localStorage.getItem(key);
      if (!raw) throw Error();
      const data = JSON.parse(raw);
      const { state: previous, backupNeeded } = normalizeProgress(data, byId);
      if (
        backupNeeded ||
        !Array.isArray(data.log) ||
        !Array.isArray(data.stars) ||
        !Array.isArray(data.wrong)
      )
        throw Error();
      window.recovery.download(
        JSON.stringify(portableProgress(previous)),
        "xuece-backup-" + stamp + ".json",
      );
      status.textContent = "如要復原，請在「匯入進度」選取剛下載的備份。";
    } catch {
      status.textContent = "無法讀取完整備份，原進度未變更。";
    }
  };
  modal.querySelector('[data-action="export"]').after(button);
}
$("#config").onclick = () => {
  popup(
    "學習設定",
    `<form id="preferences" data-preview="${state.motion}"><label>每日答題目標<input type="number" required id="goal" min="1" max="999" step="1" inputmode="numeric" enterkeyhint="go" autocomplete="off" value="${state.goal}"></label><label class="switch">深色模式<input type="checkbox" id="dark" ${state.dark ? "checked" : ""}></label><label class="switch">放大題目、選項與筆記<input type="checkbox" id="large" ${state.large ? "checked" : ""}></label><label class="switch">數字鍵選答案、←/→ 切題、B 收藏<input type="checkbox" id="shortcuts" ${state.shortcuts !== false ? "checked" : ""}></label>${motionPicker()}<p class="muted">清除網站資料會移除本機進度、筆記與收藏。登入後的 App 同步狀態請到設定確認。</p><br><button class="primary wide">儲存設定</button></form><hr><h2>進度備份</h2><small>JSON 包含作答、筆記與設定，請妥善保管。</small><div class="list">${btn("下載進度", "export", "outline")}<label>匯入進度（JSON）<input type="file" id="restore" accept=".json,application/json"></label><span role="status" id="importStatus"></span></div><p class="muted" id="offlineStatus" role="status">${offlineStatus()}</p>` +
      (window.webApp?.instructions() || ""),
  );
  offerBackup();
  window.webApp?.bind();
};
function focusContent(target = main.querySelector("h1")) {
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
function focusFeedback() {
  const feedback = $(".quiz .feedback");
  if (!feedback) return focusContent();
  focusContent(feedback);
  feedback.scrollIntoView({ block: "start" });
}
function stopTimer() {
  clearInterval(interval);
  interval = null;
}
function go(n, moveFocus = true) {
  if (n === 5 && !run) return;
  $("#worksheet")?.remove();
  if (n !== 7 && location.hash.startsWith("#q="))
    history.replaceState(null, "", location.pathname + location.search);
  stopTimer();
  const previousPage = page;
  page = n;
  publicFeed(shared);
  document.body.classList.toggle("practicing", n === 5);
  window.scrollTo(0, 0);
  if (n !== 11) clearPicture();
  renderChrome(n);
  main.dataset.direction = n < previousPage ? "back" : "forward";
  if (expireIfDue()) return;
  if (n === 6) return results();
  if (n === 7) {
    renderShared(sharedQuestion);
    if (moveFocus) focusContent();
    return;
  }
  if (state.showResult) {
    state.showResult = false;
    save();
  }
  if (n === 0) dashboard();
  if (n === 8 && !shared) community();
  if (n === 9) settingsPage();
  if (n === 10) formulaPage();
  if (n === 11) cameraPage();
  if (n === 12) practiceCenter();
  if (n === 13 && (!shared || shared.local)) showNotes();
  if (n === 1) library();
  if (!shared || shared.local) {
    if (n === 2 || n === 3) collection(n === 2 ? reviewPool() : state.stars);
    if (n === 4) progressPage();
  }
  if (n === 5) quiz();
  else if (run?.end) {
    interval = setInterval(tick, 500);
    tick();
  }
  studyPage();
  if (moveFocus) {
    if (n === 5) focusFeedback();
    else focusContent();
  }
}
// Static geometry is reused on every visit. Only the two depth layers move.
function landscape() {
  const contours = Array.from(
    { length: 26 },
    (_, n) =>
      `<path d="M-45 ${211 + 3 * n} C140 ${228 + n * 4} 194 ${164 + n * 5} 291 ${174 + n * 3} S433 ${48 + n * 4} 535 ${112 + n * 4} S628 ${142 + n * 2} 718 ${84 + n * 4}"/>`,
  ).join("");
  return `<svg class="landscape" viewBox="0 0 650 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="dawn" x2="0" y2="1"><stop stop-color="#fff5ca"/><stop offset="1" stop-color="#ffb567"/></linearGradient>
      <linearGradient id="slope" x2=".2" y2="1"><stop stop-color="#21af9b"/><stop offset="1" stop-color="#00403e"/></linearGradient>
      <linearGradient id="thread"><stop stop-color="#80fff0" stop-opacity="0"/><stop offset=".7" stop-color="#c8fff6"/><stop offset="1" stop-color="#60ddcf"/></linearGradient>
      <path id="crest" pathLength="1" d="M-45 211 C140 228 194 164 291 174 S433 48 535 112 S628 142 718 84"/>
      <path id="glint" d="M0 -7 Q0 0 6 0 Q0 0 0 7 Q0 0 -6 0 Q0 0 0 -7"/>
    </defs>
    <g class="sky">
      <g class="sun">
        <circle cx="492" cy="102" r="82" fill="none" stroke="currentColor" opacity=".26"/>
        <circle cx="492" cy="102" r="65" fill="none" stroke="currentColor" opacity=".36"/>
        <circle cx="492" cy="102" r="51" fill="url(#dawn)"/>
        <circle cx="558" cy="53" r="3" fill="currentColor"/>
      </g>
      <g fill="currentColor"><use href="#glint" x="381" y="64"/><use href="#glint" x="604" y="34"/><circle cx="354" cy="96" r="1.7"/><circle cx="410" cy="37" r="1.3"/></g>
      <path fill="#228f87" opacity=".35" d="M20 230 Q210 205 320 143T480 138C563 115 596 47 720 57V300H20Z"/>
      <path fill="#0d897e" opacity=".58" d="M150 213 Q300 172 365 141C475 89 486 187 588 124Q650 84 720 100V300H150Z"/>
    </g>
    <g class="terrain">
      <path fill="url(#slope)" d="M-45 211 C140 228 194 164 291 174 S433 48 535 112 S628 142 718 84 V315H-45Z"/>
      <g fill="none" stroke="url(#thread)" opacity=".38" stroke-width=".8">${contours}</g>
      <use href="#crest" stroke="url(#thread)" stroke-width="1.4" fill="none"/>
      <use href="#crest" class="trace" stroke="#fffce1" stroke-width="2.5" fill="none"/>
    </g>
  </svg>`;
}
function scoreDial(correct, graded) {
  const percent = graded ? Math.round((100 * correct) / graded) : null;
  return `<div class="score-dial" style="--p:${percent || 0}">
    <svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="50"/>
      <circle class="score-arc" cx="56" cy="56" r="50" pathLength="100" stroke-dasharray="${percent || 0} 100"/>
    </svg>
    <strong>${percent === null ? "—" : percent + "%"}</strong><small>正確率</small></div>`;
}

function practiceCenter() {
  const day = date();
  const today = state.log.filter((l) => l.day === day).length;
  const resume = run && run.pos < run.ids.length;
  main.innerHTML =
    heading(
      "練習首頁",
      `<span class="muted">${icon("calendar-days")}${new Date().toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "long" })}</span>`,
    ) +
    `
 <div class="grid"><section class="hero">${landscape()}<span class="tag">${resume ? icon("history") + " 上次進度" : icon("flame") + " 每日挑戰"}</span>
 <h2>${resume ? "繼續上次練習" : "今天，來練 10 題"}</h2>
 <p>${resume ? esc(run.name) + " ・ 第 " + (run.pos + 1) + " / " + run.ids.length + " 題" : "六科隨機選題，逐題核對答案。"}</p>
 ${resume && run.end ? '<p>暫離仍計時 · 剩餘 <b id="resumeTime" role="timer" aria-label="剩餘時間"></b></p>' : ""}
 ${btn((resume ? "繼續作答" : "開始挑戰") + icon("arrow-right"), resume ? "go:5" : "daily", "primary")}</section>
 <section class="card goal"><div class="line"><h2>今日目標</h2>${btn(icon("pencil") + " 調整", "config")}</div>
 <div class="ring" style="--p:${Math.min(100, (today / state.goal) * 100)}%"><div><b>${today}</b><small> / ${state.goal}</small></div><small>已答題數</small></div>
 <span class="muted">${today >= state.goal ? "今日目標已達成！" : "再答 " + (state.goal - today) + " 題就達成目標"}</span></section></div>
 ${state.lastResult && !run?.exam ? '<div class="line last-result"><span>最近一次 · ' + esc(state.lastResult.name) + "</span>" + btn("考後回顧", "lastResult", "link") + "</div>" : ""}
 <div class="grid"><section><div class="line section"><h2>分科練習</h2>${btn("全部試卷" + arrow, "browse", "link")}</div>
 <div class="subjects">${names.map((s, i) => btn(tile(i) + "<div><h3>" + s + "</h3><small>" + papers.filter((p) => p.sub === s).length + " 份試卷 · " + all.filter((q) => q.paper.sub === s).length + " 題</small></div>" + arrow, "subject:" + i, "subject")).join("")}</div></section>
 <section><h2 class="section">快速練習</h2><div class="card quick">${[
   ["自訂練習", "shuffle", "custom"],
   ["計時挑戰", "timer", "timed"],
   ["錯題重練", "book-open-check", "go:2"],
 ]
   .map(([t, i, a], j) => btn(tile([1, 3, 5][j], i) + t + arrow, a))
   .join("")}</div></section></div>
 <div class="line section"><h2>歷屆試題</h2><small>大考中心 · 正式試題</small></div><div class="list">${papers
   .filter((p) => p.session === "正式試題")
   .slice(0, 6)
   .map(paperButton)
   .join(
     "",
   )}</div><button type="button" class="link" id="installGuide" data-install hidden>將學測++ 加到主畫面</button>`;
  if (!window.webApp) return;
  $("#installGuide").onclick = () => {
    popup("加入主畫面", webApp.instructions());
    webApp.bind();
  };
  webApp.refresh();
}
function paperButton(p) {
  const count = p.qs.filter((q) => seen.has(q.id)).length;
  return btn(
    tile(names.indexOf(p.sub)) +
      "<span>" +
      esc(p.name) +
      "<small>" +
      esc(p.session) +
      " · " +
      p.qs.length +
      " 題" +
      (count ? " · 已練 " + count + " 題" : "") +
      "</small></span>" +
      arrow,
    "paper:" + papers.indexOf(p),
    "paper",
  );
}
function browse(s) {
  subject = s;
  year = search = kind = source = "";
  go(1);
}
function library() {
  main.innerHTML =
    heading("試題庫", '<small id="count" role="status"></small>') +
    `<div class="filters">${select("sub", ["全部科目", ...names], subject)}${select(
      "year",
      [
        "全部年度",
        ...new Set(
          papers
            .map((p) => p.year)
            .sort()
            .reverse(),
        ),
      ],
      year,
    )}${select("source", ["所有試卷", ...catalog.sources], source)}${select("kind", ["全部題型", ...Object.values(types)], kind)}<input type="search" id="search" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="搜尋題庫" placeholder="搜尋卷名、來源、題目或選項" value="${esc(search)}">${btn("清除篩選", "browse", "link")}</div><div class="list" id="results"></div>`;
  for (const [id, label] of Object.entries({
    sub: "科目",
    year: "年度",
    source: "試卷來源",
    kind: "題型",
  }))
    $("#" + id).setAttribute("aria-label", label);
  $(".filters").oninput = (event) => {
    if (!event.isComposing) filter();
  };
  $("#search").oncompositionend = filter;
  filter();
}
function filter() {
  subject = $("#sub").selectedIndex ? $("#sub").value : "";
  year = $("#year").selectedIndex ? $("#year").value : "";
  search = $("#search").value;
  kind = $("#kind").selectedIndex ? $("#kind").value : "";
  source = $("#source").selectedIndex ? $("#source").value : "";
  const { matches, questions, paperCount, missing } = catalog.find({
    subject,
    year,
    source,
    kind,
    search,
  });
  const showQuestions = !!(search.trim() || kind);
  filtered = questions;
  $("#count").textContent = paperCount + " 份試卷 · " + filtered.length + " 題";
  const practice =
    filtered.length && (showQuestions || subject || source || year);
  $("#results").innerHTML =
    (practice
      ? btn("練習篩選結果（隨機最多 10 題）", "practiceFiltered", "primary")
      : "") +
      matches.map(paperButton).join("") +
      (showQuestions && filtered.length
        ? '<div class="list" id="hits"></div>'
        : "") ||
    `<section class="card empty"><p>${missing ? "目前題庫未收錄「" + esc(missing) + "」試卷。" : "找不到符合的試題，請調整篩選或關鍵字。"}</p></section>`;
  shown = 0;
  if (showQuestions && filtered.length) moreResults();
}
function practiceFiltered() {
  start(uniqueRandom(filtered).slice(0, 10), "篩選練習");
}
function moreResults() {
  const previous = shown;
  $("#more")?.remove();
  $("#hits").insertAdjacentHTML(
    "beforeend",
    filtered
      .slice(shown, shown + 30)
      .map(questionButton)
      .join(""),
  );
  shown = Math.min(shown + 30, filtered.length);
  if (shown < filtered.length)
    $("#hits").insertAdjacentHTML(
      "beforeend",
      '<button id="more" class="outline" data-action="moreResults">顯示更多（剩 ' +
        (filtered.length - shown) +
        " 題）</button>",
    );
  if (previous) $("#hits").children[previous]?.focus();
}
function questionButton(q) {
  return btn(
    tile(names.indexOf(q.paper.sub)) +
      "<span>" +
      esc(q.paper.name) +
      " ・ 第 " +
      q.n +
      " 題<small>" +
      esc(q.s.slice(0, 68)) +
      "…</small></span>" +
      arrow,
    "single:" + all.indexOf(q),
    "paper",
  );
}
function single(i) {
  start([all[i]], "單題練習");
}
function collection(ids) {
  main.innerHTML =
    reviewHeader() +
    (ids.length
      ? `<div class="filters">${select("reviewSubject", ["全部科目", ...names.filter((s) => ids.some((id) => byId[id].paper.sub === s))])}<input aria-label="搜尋題目或筆記" id="reviewSearch" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" placeholder="搜尋題目或筆記"></div><div class="list" id="reviewList"></div>`
      : `<div class="card empty">${icon(navicons[page])}<p>${page === 2 ? "答錯的題目會自動加入，答對後依記憶曲線安排複習。" : "作答時點選書籤，就能把題目收藏在這裡。"}</p>${btn("前往試題庫", "go:1", "primary")}</div>`);
  if (!ids.length) {
    reviewIds = [];
    return;
  }
  $("#reviewSubject").setAttribute("aria-label", "複習科目");
  function update(limit = 20) {
    $("#worksheet")?.remove();
    const s = $("#reviewSubject"),
      term = $("#reviewSearch").value.trim().toLowerCase();
    reviewIds = ids.filter(
      (id) =>
        (!s.selectedIndex || byId[id].paper.sub === s.value) &&
        [byId[id].s, state.notes[id] || "", byId[id].paper.name].some((t) =>
          t.toLowerCase().includes(term),
        ),
    );
    if (page === 2) reviewIds = scheduled(reviewIds);
    $("#reviewList").innerHTML = reviewIds.length
      ? btn("開始重練 · " + reviewIds.length + " 題", "review", "primary") +
        (page === 2 ? outputControls("列印練習單") : "") +
        '<small id="reviewCount" role="status"></small>'
      : `<section class="card empty"><p role="status">沒有符合的題目</p>${btn("清除篩選", "clearReview", "outline")}</section>`;
    if (reviewIds.length) {
      const list = $("#reviewList");
      const records = new Map();
      for (const record of state.log) records.set(record.id, record);
      let shown = 0;
      function appendBatch(size = 20) {
        const batch = reviewIds.slice(shown, shown + size);
        const first = list.children.length;
        list.insertAdjacentHTML(
          "beforeend",
          batch.map((id) => reviewCard(id, records.get(id))).join(""),
        );
        if (shown) {
          const article = list.children[first];
          article.querySelector("button").focus();
        }
        shown += batch.length;
        $("#reviewCount").textContent =
          `已顯示 ${shown} / ${reviewIds.length} 題`;
        if (shown < reviewIds.length) {
          const more = document.createElement("button");
          more.className = "outline wide";
          more.textContent = "顯示更多題目";
          more.onclick = () => {
            more.remove();
            appendBatch();
          };
          list.append(more);
        }
      }
      appendBatch(limit);
    }
    const reset = $('[data-action="clearReview"]');
    if (reset)
      reset.onclick = () => {
        s.selectedIndex = 0;
        $("#reviewSearch").value = "";
        resetSearch();
        const allWhen = $('[data-review="when:all"]');
        if (allWhen) allWhen.click();
        else update();
        $("#reviewSearch").focus();
      };
  }
  $("#reviewSubject").onchange = () => update();
  const resetSearch = bindSearch($("#reviewSearch"), () => update());
  revealActiveChips();
  if (page === 3)
    $("#reviewList").addEventListener("click", (event) => {
      const star = event.target.closest('[data-ui^="star:"]');
      if (!star || expireIfDue()) return;
      event.stopPropagation();
      const buttons = [...main.querySelectorAll('[data-ui^="star:"]')];
      const position = buttons.indexOf(star);
      toggle(state.stars, all[Number(star.dataset.ui.split(":")[1])].id);
      if (!state.stars.length) return go(3);
      $('[data-ui="review:1"]').textContent = "收藏 " + state.stars.length;
      update(buttons.length);
      const remaining = main.querySelectorAll('[data-ui^="star:"]');
      (
        remaining[position] ||
        remaining[position - 1] ||
        $("#reviewSearch")
      ).focus();
    });
  document.querySelectorAll("[data-review]").forEach(
    (b) =>
      (b.onclick = () => {
        const [k, v] = b.dataset.review.split(":");
        reviewFilter[k] = v;
        b.parentElement
          .querySelectorAll("button")
          .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
        update();
      }),
  );
  update();
}
function review() {
  start(
    reviewIds.map((id) => byId[id]),
    tabs[page],
  );
}
function recentAnswers() {
  const log = state.log;
  return (
    '<h2 class="section">最近作答</h2><div class="list">' +
    (log
      .slice(-10)
      .reverse()
      .map(
        (l) =>
          "<small>" +
          l.day +
          " · " +
          (l.ok ? "答對" : "答錯") +
          (l.answer ? " · 作答：" + esc(l.answer.slice(0, 32)) : "") +
          "</small>" +
          questionButton(byId[l.id]),
      )
      .join("") || "尚無紀錄") +
    "</div>"
  );
}
function custom(timed) {
  popup(
    timed ? "計時挑戰" : "自訂練習",
    `<div class="practiceFields"><label>科目${select("pick", ["全部科目", ...names])}</label><label>選題方式${select("pool", ["隨機選題", "只練未答題", "只練錯題", "只練收藏"])}</label><label>題數${select("num", [5, 10, 20, 30], 10)}</label>${timed ? "<label>限時（分鐘）" + select("mins", [5, 10, 15, 30], 10) + "</label>" : ""}</div><p class="muted">隨機抽取可自動批改的選擇題。多選題須全部選對。${timed ? "時間到即結束，暫離仍會計時，未答題不計入紀錄。" : ""}</p><p id="poolInfo" role="status"></p>${btn("開始練習", "randomSet", "primary wide")}`,
  );
  function preview() {
    const available = new Set(customPool().map((q) => q.contentId)).size;
    $("#poolInfo").textContent = available
      ? `符合 ${available} 題 · 將抽 ${Math.min(available, +$("#num").value)} 題`
      : "沒有符合的題目，請調整科目或選題方式。";
    modal.querySelector('[data-action="randomSet"]').disabled = !available;
  }
  for (const field of modal.querySelectorAll("#pick,#pool,#num"))
    field.onchange = preview;
  preview();
}
function shuffle(ls) {
  for (let i = ls.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [ls[i], ls[j]] = [ls[j], ls[i]];
  }
  return ls;
}
function pickedSubject() {
  return $("#pick").selectedIndex ? $("#pick").value : "";
}
function customPool() {
  const s = pickedSubject();
  const mode = $("#pool").selectedIndex;
  const ids =
    mode === 2
      ? new Set(state.wrong)
      : mode === 3
        ? new Set(state.stars)
        : null;
  return all.filter(
    (q) =>
      q.auto &&
      (!s || q.paper.sub === s) &&
      (ids ? ids.has(q.id) : mode !== 1 || !seen.has(q.id)),
  );
}
function randomSet() {
  const s = pickedSubject();
  const qs = uniqueRandom(customPool());
  const count = +$("#num").value;
  if (!qs.length)
    return alert("目前沒有符合條件的選擇題，請調整科目或選題方式。");
  if (
    qs.length < count &&
    !confirm("符合條件的題目只有 " + qs.length + " 題，要全部練習嗎？")
  )
    return;
  start(qs.slice(0, count), s || "跨科練習", +$("#mins")?.value || 0);
}
function uniqueRandom(pool) {
  const used = new Set();
  return shuffle(pool.slice()).filter((q) => {
    if (used.has(q.contentId)) return false;
    used.add(q.contentId);
    return true;
  });
}
function daily() {
  const qs = names.map(
    (s) => shuffle(all.filter((q) => q.auto && q.paper.sub === s))[0],
  );
  start(
    shuffle(
      qs.concat(
        uniqueRandom(
          all.filter(
            (q) => q.auto && !qs.some((item) => item.contentId === q.contentId),
          ),
        ).slice(0, 4),
      ),
    ),
    "每日挑戰",
  );
}
function paper(i) {
  let p = papers[i];
  const pending = p.qs.filter((q) => !seen.has(q.id)).length;
  const remaining =
    pending && pending < p.qs.length
      ? btn("只練未答題（" + pending + " 題）", "pending:" + i, "outline")
      : "";
  popup(
    esc(p.name),
    `<p>${p.qs.length} 題 · ${esc(p.session)}</p><p class="muted">逐題練習，選擇題即時批改，非選題自行核對。</p><br><div class="list">${remaining}${btn("整份練習", "whole:" + i, "primary")}${btn("只練選擇題", "auto:" + i, "outline")}${btn("計時模擬考", "mock:" + i, "outline")}</div>`,
  );
}
function mock(i) {
  const p = papers[i];
  popup(
    "計時模擬考",
    `<p>${esc(p.name)} · ${p.qs.length} 題</p><label>限時（分鐘）${select("duration", [5, 15, 30, 60, 80, 90, 100, 110, 120], 90)}</label>
 <p class="muted">可跳題、修改答案。暫離仍會計時，時間到會交卷。選擇題交卷後批改，其他題自行核對。未答不列入練習統計。</p><br>${btn("開始考試", "beginMock:" + i, "primary wide")}`,
  );
}
function start(qs, name, mins = 0, exam = false) {
  if (expireIfDue()) return;
  if (!qs.length) return alert("沒有符合的題目");
  if (run && run.pos < run.ids.length) {
    const message = run.exam
      ? `${run.name} 已答 ${answeredCount()} / ${run.ids.length} 題。開始新練習會捨棄這份尚未交卷的作答，確定取代？`
      : "開始新練習會取代未完成的進度。已批改的紀錄會保留，確定開始？";
    const replace = confirm(message);
    if (expireIfDue() || !replace) return;
  }
  modal.close();
  run = {
    ...(exam
      ? { exam: true, responses: qs.map(() => ({ choice: [], draft: "" })) }
      : {}),
    ids: qs.map((q) => q.id),
    pos: 0,
    name,
    answers: [],
    end: mins ? Date.now() + mins * 60000 : 0,
    choice: [],
    draft: "",
  };
  save();
  syncWakeLock();
  go(5);
}
// 原卷截圖保留公式與排版。其他插圖仍緊接在題幹之後。
function questionContent(q, mode = "quiz") {
  const stem = '<div class="stem">' + esc(q.s) + "</div>";
  const figures = q.i
    .map((file, index) => {
      const label = "第 " + q.n + " 題附圖 " + (index + 1);
      if (mode === "print")
        return `<img loading="eager" fetchpriority="high" src="images/${esc(file)}" alt="${label}（無法載入，請連線後再印）">`;
      const size = typeof figureSizes !== "undefined" && figureSizes[file];
      // WebKit renders a failed image as a square even with an explicit ratio.
      const placeholder = size
        ? `<i aria-hidden="true" style="width:${size[0]}px;aspect-ratio:${size[0]}/${size[1]}"></i>`
        : "";
      return `<button type="button" class="figure pending" aria-busy="true" aria-label="${label}，載入中" data-action="figure">
      ${placeholder}<img decoding="async" ${mode === "review" ? 'loading="lazy" fetchpriority="low"' : 'fetchpriority="high"'} src="images/${esc(file)}" alt="${label}">
      <span aria-hidden="true">題圖載入中…</span>
    </button>`;
    })
    .join("");
  if (!q.i.some((file) => file.includes("_band."))) return stem + figures;
  // 原卷截圖已含完整題目；OCR 文字常有公式亂碼，複習時收合避免重複攤開。
  return mode === "review"
    ? figures +
        '<details class="stemText"><summary>文字版題目（公式可能不準）</summary>' +
        stem +
        "</details>"
    : figures + stem;
}
function figureState(img, state) {
  const button = img.closest("button");
  const pending = state === "pending";
  const failed = state === "failed";
  button.classList.toggle("pending", pending);
  button.classList.toggle("failed", failed);
  button.setAttribute("aria-busy", String(pending));
  const status = pending ? "題圖載入中…" : failed ? "載入失敗，點此重試" : "查看原圖";
  button.setAttribute("aria-label", img.alt + "，" + status);
  button.querySelector("span").textContent = status;
}
async function openFigure(button) {
  const img = button.querySelector("img");
  if (button.classList.contains("failed")) {
    figureState(img, "pending");
    img.src = img.src;
    return;
  }
  if (!img.complete) {
    try {
      await img.decode();
    } catch {
      return; // The image error handler offers a retry.
    }
    if (!button.isConnected || modal.open || document.activeElement !== button) return;
  }
  if (!img.naturalWidth) return;
  // Reuse the decoded resource at its intrinsic dimensions.
  const original = img.cloneNode();

  original.removeAttribute("loading");
  original.fetchPriority = "high";
  modal.classList.add("viewer");
  modal.addEventListener("close", () => modal.classList.remove("viewer"), {
    once: true,
  });
  popup(img.alt, '<div class="original" tabindex="0"></div>');
  modal.querySelector(".original").append(original);
  modal.querySelector("button").setAttribute("aria-label", "關閉原圖");
}
function revealAnswer() {
  run.reveal = true;
  save();
  quiz();
  focusFeedback();
}
const current = () => byId[run.ids[run.pos]];
let upcomingImages = [];
function warmNextQuestion() {
  const upcoming = byId[run.ids[run.pos + 1]];
  upcomingImages = [];
  if (!upcoming || navigator.connection?.saveData || !navigator.onLine) return;
  upcomingImages = upcoming.i.map((file) => {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = "images/" + file;
    image.decode?.().catch(() => {});
    return image;
  });
}
function explanation(q) {
  if (!q.e || referenceAnswer(q) === q.a) return "";
  return `<div class="explanation"><button type="button" class="outline wide" aria-expanded="${!q.auto}" data-action="explain">解析與評分說明</button><div ${q.auto ? "hidden" : ""}>${esc(q.e)}</div></div>`;
}
function answeredCount() {
  return run.responses.filter(responseText).length;
}
function updateExamProgress() {
  const status = $("#examProgress");
  if (!status) return;
  const count = answeredCount();
  status.textContent = `已答 ${count} / ${run.ids.length} 題`;
  $(".quiz .bar div").style.width = (100 * count) / run.ids.length + "%";
}
function quiz() {
  stopTimer();
  if (run.pos >= run.ids.length) return finish();
  if (expireIfDue()) return;
  const q = current(),
    done = run.answers[run.pos],
    star = shared ? !!studyMark(q) : state.stars.includes(q.id),
    manual = !q.auto;
  const previous = $(".quiz .bar div")?.style.width;
  const progress = (100 * (run.pos + 1)) / run.ids.length;
  const direction =
    Number($(".quiz")?.dataset.pos) > run.pos ? "back" : "forward";
  main.innerHTML = `<div class="quiz" data-pos="${run.pos}" data-direction="${direction}" data-step="${done || run.reveal ? "feedback" : "question"}"><div class="line">${btn(icon("arrow-left") + "暫離", "go:0")}${btn(icon("bookmark") + (star ? "已收藏" : "收藏"), "starred", star ? "on" : "")}</div>
 ${run.end || run.exam ? `<div class="examInfo">${run.exam ? '<span id="examProgress"></span>' : ""}${run.end ? "<span>暫離仍計時，到時自動交卷</span>" : ""}</div>` : ""}
 <div class="bar"><div style="--from:${previous || "0%"};width:${run.exam ? 0 : progress}%"></div></div>
 <h1 class="line question-title"><small>${esc(q.paper.name)} · 第 ${q.n} 題</small><small>${run.pos + 1} / ${run.ids.length}</small></h1>
 <section class="card"><h2 id="question-type">${{ MULTI: "多選題（須全對）", FILL: "選填題", MIXED: "混合題", SINGLE: "單選題" }[q.t]}</h2>
 ${questionContent(q)}
 <div class="list" role="group" aria-labelledby="question-type">${q.o.map((o, i) => btn(`<span>${esc(optionText(o))}</span><small></small>`, "choose:" + i, "outline option")).join("")}</div>
 ${manual ? '<textarea aria-label="作答內容或計算過程" rows="4" ' + (done || run.reveal ? "readonly" : "") + ' placeholder="輸入作答內容或計算過程" data-draft>' + textareaText(run.draft) + "</textarea>" : ""}
 ${done || run.reveal ? `<div class="feedback ${done ? (done.ok ? "good" : "bad") : "on"}">${done ? (done.ok ? '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M4 12L10 18L21 5"/></svg>答對了！' : "答錯了，已加入錯題本") + "\n" : ""}參考答案：${esc(q.a)}</div>${explanation(q)}<label>我的筆記<textarea rows="2" data-note="${all.indexOf(q)}">${textareaText(state.notes[q.id] || "")}</textarea></label>${shared ? sharedButton("同步至 App 收藏", "saveNote", all.indexOf(q)) : ""}${!run.exam ? (done && !done.ok ? advisorButton("AI 錯題分析", "graded", q.id) : tutorButton(all.indexOf(q))) : ""}` : ""}</section>
 ${run.exam ? examControls() : `<div class="line actions">${btn("結束練習", "stopQuiz")}${done ? btn((run.pos + 1 === run.ids.length ? "查看成果" : "下一題") + icon("arrow-right"), "next", "primary") : manual ? (run.reveal ? btn("需複習", "wrong", "outline") + btn("答對", "right", "primary") : btn("核對答案", "revealAnswer", "primary")) : btn("確認答案", "grade", "primary submit")}</div>`}</div>`;
  $(".quiz .line button:last-child").setAttribute("aria-pressed", String(star));
  if (q.auto)
    $(".quiz").insertAdjacentHTML(
      "beforeend",
      '<p class="muted shortcuts"></p>',
    );
  updateHint();
  mark();
  if (done || run.exam) warmNextQuestion();
  if (run.end) {
    interval = setInterval(tick, 500);
    tick();
  }
}
function updateHint() {
  const hint = $(".shortcuts");
  if (!hint) return;
  const enter = run.exam
    ? run.pos + 1 === run.ids.length
      ? "Enter 開啟答題卡"
      : "Enter 下一題"
    : "Enter 確認或下一題";
  hint.textContent =
    state.shortcuts === false
      ? enter
      : `數字鍵選答案 · ${enter} · ${run.exam ? "←/→ 切題 · " : ""}B 收藏`;
}
function optionText(o) {
  return o.trim().length === 3 ? o + "（見附圖）" : o;
}
function mark() {
  const q = current(),
    done = run.answers[run.pos];
  document.querySelectorAll(".option").forEach((el, i) => {
    const key = q.o[i][1],
      on = run.choice.includes(key);
    el.disabled = !!done || !!run.reveal;
    el.className =
      "outline option " +
      (done && q.auto && q.a.includes(key)
        ? "good"
        : on
          ? done && q.auto
            ? "bad"
            : "on"
          : "");
    el.setAttribute("aria-pressed", on);
    el.querySelector("small").textContent =
      done && q.auto
        ? q.a.includes(key)
          ? on
            ? "選對"
            : "漏選"
          : on
            ? "誤選"
            : ""
        : on
          ? "已選"
          : "";
  });
  if (run.exam) updateExamProgress();
  if ($(".submit")) $(".submit").disabled = !run.choice.length;
}
function expireIfDue() {
  if (!run?.end || Date.now() < run.end) return false;
  finish(true);
  return true;
}
// Keep the screen awake during a timed run; silently unsupported elsewhere.
let wakeSentinel = null;
let wakePending = false;
function syncWakeLock() {
  const want =
    run?.end > Date.now() && document.visibilityState === "visible";
  if (!want) {
    wakeSentinel?.release().catch(() => {});
    wakeSentinel = null;
    return;
  }
  if (wakeSentinel || wakePending || !navigator.wakeLock) return;
  wakePending = true;
  navigator.wakeLock
    .request("screen")
    .then((sentinel) => {
      wakeSentinel = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeSentinel === sentinel) wakeSentinel = null;
      });
      if (!(run?.end > Date.now())) syncWakeLock();
    })
    .catch(() => {})
    .finally(() => {
      wakePending = false;
    });
}
let warnedEnd = 0,
  warned10End = 0;
function announceTimer(text) {
  const live = $("#timerAlert");
  if (!live) return;
  live.textContent = "";
  requestAnimationFrame(() => {
    live.textContent = text;
  });
}
function tick() {
  if (!run?.end || expireIfDue()) return;
  const left = Math.max(0, Math.ceil((run.end - Date.now()) / 1000));
  if (left <= 60 && warnedEnd !== run.end) {
    warnedEnd = run.end;
    announceTimer("剩餘一分鐘，請儘快作答。");
  }
  if (left <= 10 && warned10End !== run.end) {
    warned10End = run.end;
    announceTimer("還剩十秒，即將交卷。");
  }
  const text = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  for (const timer of document.querySelectorAll(
    "#time, #sheetTime, #resumeTime",
  )) {
    if (timer.textContent !== text) timer.textContent = text;
    timer.classList.toggle("urgent", left <= 60);
  }
}
window.addEventListener("pageshow", tick);
document.addEventListener("visibilitychange", () => {
  syncWakeLock();
  if (!document.hidden) tick();
});
function examControls() {
  return `<div class="line actions">
 ${run.pos ? btn("上一題", "previous", "outline") : ""}
 ${btn("答題卡", "sheet", "outline")}
 ${run.pos + 1 < run.ids.length ? btn("下一題", "forward", "primary") : btn("交卷", "handIn", "primary")}
 </div>`;
}
function jump(pos) {
  if (expireIfDue() || !run?.exam || !run.responses[pos]) return;
  modal.close();
  run.pos = pos;
  run.choice = run.responses[pos].choice;
  run.draft = run.responses[pos].draft;
  save();
  go(5);
}
function responseText(response) {
  return [
    response.choice.slice().sort().join(""),
    response.draft.trim() ? response.draft : "",
  ]
    .filter(Boolean)
    .join("\n");
}
function firstBlank() {
  return run.responses.findIndex((r) => !responseText(r));
}
function clearResponse() {
  if (expireIfDue() || !run?.exam) return;
  const clear = confirm(`清除第 ${run.pos + 1} 題的作答並改為未答？`);
  if (expireIfDue() || !clear) return;
  run.responses[run.pos] = { choice: [], draft: "" };
  jump(run.pos);
}
function sheet() {
  if (expireIfDue() || !run?.exam) return;
  const count = answeredCount();
  popup(
    "答題卡",
    `${run.end ? '<p>剩餘 <span role="timer" id="sheetTime"></span></p>' : ""}<p>已答 ${count} 題 · 未答 ${run.ids.length - count} 題</p>
 <div class="sheetTools">
 ${count < run.ids.length ? btn("前往未答 · 第 " + (firstBlank() + 1) + " 題", "blank", "outline") : ""}
 ${responseText(run.responses[run.pos]) ? btn("清除此題作答", "clearResponse", "outline") : ""}
 </div>
 <div class="answer-grid">${run.responses.map((r, i) => `<button type="button" data-action="jump:${i}" class="outline ${responseText(r) ? "on" : ""}" ${i === run.pos ? 'aria-current="step"' : ""} aria-label="第 ${i + 1} 題，${responseText(r) ? "已答" : "未答"}">${i + 1}${responseText(r) ? "✓" : ""}</button>`).join("")}</div>
 ${btn("交卷", "handIn", "primary wide")}`,
  );
  tick();
}
function handIn() {
  if (expireIfDue() || !run?.exam) return;
  const count = answeredCount();
  const manual = run.responses.filter(
    (r, i) => responseText(r) && !byId[run.ids[i]].auto,
  ).length;
  const submit = confirm(
    `已答 ${count} 題，未答 ${run.ids.length - count} 題。${manual ? "其中 " + manual + " 題須於交卷後自行核對。" : ""}\n交卷後不能修改，確定交卷？`,
  );
  if (!expireIfDue() && submit) finish();
}
function starred() {
  if (shared)
    return changeStudyMark(current(), $(".quiz .line button:last-child"));
  toggle(state.stars, current().id);
  const star = state.stars.includes(current().id);
  const button = $(".quiz .line button:last-child");
  button.classList.toggle("on", star);
  button.setAttribute("aria-pressed", String(star));
  button.innerHTML = icon("bookmark") + (star ? "已收藏" : "收藏");
}
function choose(i) {
  if (expireIfDue() || !run || run.answers[run.pos] || run.reveal) return;
  let q = current(),
    key = q.o[i][1];
  if (q.t === "SINGLE" || (q.t === "MIXED" && /^[A-Z0-9]$/.test(q.a))) {
    run.choice = [key];
    save();
  } else toggle(run.choice, key);
  mark();
  const option = document.querySelectorAll(".option")[i];
  if (state.motion === "flow" && !reducedMotion.matches && option?.animate)
    option.animate(
      [
        { boxShadow: "inset 0 0 0 1px #39b6a4, 0 0 0 0 #39b6a44d" },
        { boxShadow: "inset 0 0 0 0 transparent, 0 0 0 6px transparent" },
      ],
      240,
    );
}
function isCorrect(q, choice) {
  return (
    choice.slice().sort().join("") ===
    q.a.replace(/[, ]/g, "").split("").sort().join("")
  );
}
function logGrade(record) {
  state.log.push(record);
  scheduleReview(record);
  seen.add(record.id);
  const index = state.wrong.indexOf(record.id);
  if (index !== -1) state.wrong.splice(index, 1);
  if (!record.ok) state.wrong.unshift(record.id);
}
function grade(ok) {
  if (!run || run.exam) return;
  if (run.answers[run.pos] || (current().auto && !run.choice.length)) return;
  if (expireIfDue()) return;
  const q = current();
  if (q.auto) ok = isCorrect(q, run.choice);
  const record = { day: date(), id: q.id, ok, answer: responseText(run) };
  run.answers.push(record);
  logGrade(record);
  shareGrades([record]);
  save();
  quiz();
  focusFeedback();
}
function next() {
  if (expireIfDue() || !run || run.exam || !run.answers[run.pos]) return;
  if (run.pos + 1 === run.ids.length) return finish();
  run.pos++;
  run.choice = [];
  run.draft = "";
  run.reveal = false;
  save();
  go(5);
}
function stopQuiz() {
  if (expireIfDue() || !run) return;
  const submit = confirm(
    `已批改 ${run.answers.length} / ${run.ids.length} 題。${!run.answers[run.pos] && responseText(run) ? (current().auto ? "本題會一併批改。" : "本題可在成果頁自行核對。") : ""}未答不列入統計。確定結束練習？`,
  );
  if (!expireIfDue() && submit) finish();
}
function finish(timeout = false) {
  if (!run) return;
  stopTimer();
  modal.close();
  const day = timeout ? new Date(run.end).toLocaleDateString("sv-SE") : date();
  const newGrades = [];
  const items = run.ids.map((id, i) => {
    if (run.answers[i]) return run.answers[i];
    const response = run.exam ? run.responses[i] : i === run.pos ? run : null;
    const answer = response ? responseText(response) : "";
    const record = { id, day, answer, ok: null };
    if (answer && byId[id].auto) {
      record.ok = isCorrect(byId[id], response.choice);
      newGrades.push(record);
    }
    return record;
  });
  // A failed calculation must leave the entire exam retryable.
  newGrades.forEach(logGrade);
  shareGrades(newGrades);
  state.lastResult = { name: run.name, timeout, items };
  state.showResult = true;
  run = null;
  syncWakeLock();
  save();
  results();
}
function results() {
  const result = state.lastResult;
  if (!result || run?.exam) return;
  if (!run && !state.showResult) {
    state.showResult = true;
    save();
  }
  $("#worksheet")?.remove();
  document.title = "學測++｜練習成果";
  const { name, timeout, items } = result;
  const correct = items.filter((l) => l.ok === true).length;
  const wrong = items.filter((l) => l.ok === false);
  const skipped = items.filter((l) => l.ok === null && !l.answer);
  const pending = items.length - correct - wrong.length - skipped.length;
  main.innerHTML = `<div class="card empty outcome">${scoreDial(correct, correct + wrong.length)}<h1>${timeout ? "時間到" : "練習成果"}</h1><p>${esc(name)} · 已答 ${items.length - skipped.length} / ${items.length} 題</p><b>答對 ${correct} 題</b><p>答錯 ${wrong.length} 題 · 未答 ${skipped.length} 題 · 待核對 ${pending} 題</p>
 <p>正確率依已批改的 ${correct + wrong.length} 題計算</p><div class="resultActions">${btn("回首頁", "go:0", "outline")} ${wrong.length ? btn("重練本次錯題", "retry", "primary") : btn("學習統計", "go:4", "primary")}
 ${skipped.length ? btn("練習未答題", "retrySkipped", "outline") : ""}</div></div>
 <h2 class="section">逐題回顧</h2>${outputControls("列印回顧")}<div class="reviewFilters" role="group" aria-label="篩選逐題回顧">${[
   "全部",
   "答錯",
   "待核對",
   "未答",
 ]
   .map((label, i) => {
     const count = [items.length, wrong.length, pending, skipped.length][i];
     return count
       ? `<button type="button" class="outline ${i ? "" : "on"}" aria-pressed="${!i}" data-action="filterResult:${i}">${label} ${count}</button>`
       : "";
   })
   .join(
     "",
   )}</div><div class="list resultList">${items.map(answerCard).join("")}</div>`;
  page = 6;
  clearPicture();
  renderChrome(6);
  $("nav .on")?.removeAttribute("aria-current");
  $("nav .on")?.classList.remove("on");
  document.body.classList.remove("practicing");
  window.scrollTo(0, 0);
  focusContent();
}
function filterResult(index, button) {
  for (const tab of main.querySelectorAll(".reviewFilters button")) {
    tab.classList.toggle("on", tab === button);
    tab.setAttribute("aria-pressed", tab === button);
  }
  for (const card of main.querySelectorAll(".resultList > details"))
    card.hidden = index !== 0 && Number(card.dataset.status) !== index;
}
function retryItems(skipped) {
  const items = state.lastResult.items.filter((l) =>
    skipped ? l.ok === null && !l.answer : l.ok === false,
  );
  start(
    items.map((l) => byId[l.id]),
    skipped ? "未答題練習" : "錯題重練",
  );
}
function assess(i, ok) {
  if (page !== 6 || run) return;
  const item = state.lastResult.items[i];
  if (!item || item.ok !== null || !item.answer || byId[item.id].auto) return;
  item.ok = ok;
  logGrade({ ...item });
  shareGrades([item]);
  save();
  results();
  const details = main.querySelectorAll(".resultList > details")[i];
  details.open = true;
  details.querySelector("summary").focus();
}
// Timed sessions resume against the original deadline. Untimed drills retain the home shortcut.
let sharedQuestion;
function openShared(moveFocus) {
  if (!location.hash.startsWith("#q=") || run?.end || modal.open) return false;
  const id = location.hash.slice(3);
  sharedQuestion = Object.hasOwn(byId, id) ? byId[id] : null;
  go(7, moveFocus);
  return true;
}
if (location.hash === "#home") {
  history.replaceState(null, "", location.pathname + location.search);
  go(0, false);
} else if (!openShared(false))
  go(
    run?.end ? 5 : !run && state.showResult && state.lastResult ? 6 : 0,
    false,
  );
window.addEventListener("hashchange", () => {
  if (!openShared(true) && page === 7 && !location.hash) go(0);
});
function outputQuestions() {
  if (page === 2 && $("#reviewList")) return reviewIds.map((id) => byId[id]);
  if (page === 6) return state.lastResult.items.map((item) => byId[item.id]);
  if (page === 7 && sharedQuestion) return [sharedQuestion];
  return [];
}
function showNotes() {
  const ids = Object.keys(state.notes).filter(
    (id) => state.notes[id].trim() && byId[id],
  );
  main.innerHTML =
    reviewHeader() +
    '<div class="list">' +
    (ids
      .map(
        (id) =>
          `<div class="card">${questionButton(byId[id])}<div class="stem">${esc(state.notes[id])}</div>${btn("編輯筆記", "editNote:" + all.indexOf(byId[id]), "outline")}</div>`,
      )
      .join("") ||
      `<section class="card empty"><p>作答後，在參考答案下方寫下心得，就會收錄在這裡。</p>${btn("前往試題庫", "go:1", "primary")}</section>`) +
    "</div>";
  window.scrollTo(0, 0);
  document.title = "學測++｜我的筆記";
  focusContent();
}
function editNote(i) {
  const q = all[i];
  popup(
    "編輯筆記",
    `<textarea aria-label="筆記內容" id="note" rows="6">${textareaText(state.notes[q.id])}</textarea><small>清空內容並儲存即可刪除。</small><br>${btn("儲存", "saveNote:" + i, "primary wide")}`,
  );
}
function saveNote(i) {
  setNote(all[i].id, $("#note").value);
  modal.close();
  go(13);
}

function weekly(streak) {
  const counts = new Map(),
    correct = new Map();
  for (const l of state.log) {
    counts.set(l.day, 1 + (counts.get(l.day) || 0));
    if (l.ok) correct.set(l.day, 1 + (correct.get(l.day) || 0));
  }
  const dayAt = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toLocaleDateString("sv-SE");
  };
  const days = Array.from({ length: 7 }, (_, i) => dayAt(i - 6));
  const values = days.map((d) => counts.get(d) || 0);
  const max = Math.max(1, ...values);
  const sum = values.reduce((a, b) => a + b, 0);
  const details = days
    .map((day, i) => {
      const n = values[i],
        ok = correct.get(day) || 0;
      return `<tr><th scope="row">${day.slice(5).replace("-", "/")}</th><td>${n}</td><td>${ok}</td><td>${n ? Math.round((ok * 100) / n) + "%" : "—"}</td></tr>`;
    })
    .join("");
  return `<section class="card week"><div class="line"><h2>近七天練習</h2><small>連續 ${streak} 天 · 共 ${sum} 題</small></div>
  ${
    sum
      ? `<div class="columns" role="img" aria-label="${days.map((d, i) => d + " 作答 " + values[i] + " 題").join("、")}">${days.map((d, i) => `<div><small>${values[i]}</small><div class="column" style="height:${values[i] ? Math.max(3, (values[i] / max) * 85) : 0}px"></div><small>${i === 6 ? "今天" : d.slice(5).split("-").map(Number).join("/")}</small></div>`).join("")}</div>
  <details><summary>查看每日答題與正確率</summary><table aria-label="近七天答題明細"><thead><tr><th>日期</th><th>作答</th><th>答對</th><th>正確率</th></tr></thead><tbody>${details}</tbody></table></details>`
      : '<p class="muted">近七天沒有作答，累計統計仍包含先前的紀錄。</p>'
  }</section>`;
}
function answerCard(l, i) {
  const q = byId[l.id];
  return `<details class="card" data-status="${l.ok === null ? (l.answer ? 2 : 3) : l.ok ? 0 : 1}"><summary><span class="${l.ok === null ? "on" : l.ok ? "good" : "bad"}">${l.ok === null ? (l.answer ? "待核對" : "未答") : l.ok ? "答對" : "答錯"}</span> ${esc(q.paper.sub)} · 第 ${q.n} 題　${esc(q.s.slice(0, 32))}${q.s.length > 32 ? "…" : ""}</summary>
 ${questionContent(q, "review")}
 ${optionParagraphs(q)}
 <div class="feedback on">我的答案：${esc(l.answer || "未填寫")}\n參考答案：${esc(q.a)}</div>${explanation(q)}
 ${l.ok === false ? advisorButton("AI 錯題分析", "result", i) : ""}
 ${l.ok === null && l.answer && !run ? btn("需複習", "assessWrong:" + i, "outline") + btn("答對", "assessRight:" + i, "primary") : ""}
 <label>我的筆記<textarea rows="2" data-note="${all.indexOf(q)}">${textareaText(state.notes[q.id] || "")}</textarea></label>${shared ? sharedButton("同步至 App 收藏", "saveNote", all.indexOf(q)) : ""}
 </details>`;
}
document.addEventListener("keydown", (e) => {
  if (
    page !== 5 ||
    $("#recoveryRetry") ||
    modal.open ||
    e.defaultPrevented ||
    e.isComposing ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.isContentEditable ||
    e.target.closest("input,textarea,select")
  )
    return;
  if (e.repeat) {
    if (e.key === "Enter") e.preventDefault();
    return;
  }
  const q = current();
  if (expireIfDue()) return;
  if (state.shortcuts !== false && e.key.toLowerCase() === "b") {
    e.preventDefault();
    starred();
    return;
  }
  if (
    state.shortcuts !== false &&
    run.exam &&
    (e.key === "ArrowLeft" || e.key === "ArrowRight")
  ) {
    e.preventDefault();
    if (e.key === "ArrowLeft" && run.pos > 0) jump(run.pos - 1);
    else if (e.key === "ArrowRight" && run.pos + 1 < run.ids.length)
      jump(run.pos + 1);
    return;
  }
  if (!q.auto) return;
  if (
    e.key === "Enter" &&
    (!e.target.closest("button,a") ||
      e.target.closest('.option[aria-pressed="true"]'))
  ) {
    e.preventDefault();
    if (run.exam) {
      if (run.pos + 1 < run.ids.length) jump(run.pos + 1);
      else sheet();
      return;
    }
    if (run.answers[run.pos]) next();
    else if (run.choice.length) grade();
  } else if (
    state.shortcuts !== false &&
    /^[0-9]$/.test(e.key) &&
    !run.answers[run.pos]
  ) {
    const index = e.key === "0" ? 9 : Number(e.key) - 1;
    if (q.o[index]) {
      e.preventDefault();
      choose(index);
      const option = document.querySelectorAll(".option")[index];
      if (!option) return;
      // Enter on a deselected button would toggle it back on.
      if (option.getAttribute("aria-pressed") === "true") option.focus();
      else {
        const selected = $('.option[aria-pressed="true"]');
        if (selected) selected.focus();
        else focusContent(option.parentElement);
      }
    }
  }
});
function recordNote(i, value) {
  setNote(all[i].id, value);
}
function setNote(id, value) {
  if (value.trim()) state.notes[id] = value;
  else delete state.notes[id];
  save();
}

// Dynamic views use a fixed list of actions. No HTML event handlers or code evaluation.
const actions = {
  close: () => modal.close(),
  config: () => $("#config").click(),
  go: (i) => go(i),
  browse: () => browse(""),
  subject: (i) => browse(names[i]),
  custom: () => custom(false),
  timed: () => custom(true),
  daily,
  practiceFiltered,
  moreResults,
  randomSet,
  showNotes: () => go(13),
  review,
  starred,
  stopQuiz,
  next,
  revealAnswer,
  grade: () => grade(),
  right: () => grade(true),
  wrong: () => grade(false),
  explain: (_, button) => {
    const content = button.nextElementSibling;
    content.hidden = !content.hidden;
    button.setAttribute("aria-expanded", !content.hidden);
    if (!content.hidden) {
      const nav = $("nav").getBoundingClientRect();
      const bottom = nav.bottom >= innerHeight ? nav.top : innerHeight;
      const rect = content.getBoundingClientRect();
      if (rect.top + Math.min(120, rect.height) > bottom)
        button.scrollIntoView({ block: "start" });
    }
  },
  filterResult,
  retry: () => retryItems(false),
  retrySkipped: () => retryItems(true),
  mock,
  beginMock: (i) =>
    start(papers[i].qs, papers[i].name, +$("#duration").value, true),
  previous: () => jump(run.pos - 1),
  forward: () => jump(run.pos + 1),
  jump,
  blank: () => {
    if (run?.exam) jump(firstBlank());
  },
  clearResponse,
  sheet,
  handIn,
  lastResult: results,
  printSheet,
  shareQuestion: () => showShare(outputQuestions()),
  assessWrong: (i) => assess(i, false),
  assessRight: (i) => assess(i, true),
  paper,
  single,
  choose,
  editNote,
  saveNote,
  figure: (_, button) => openFigure(button),
  whole: (i) => start(papers[i].qs, papers[i].name),
  auto: (i) =>
    start(
      papers[i].qs.filter((q) => q.auto),
      papers[i].name,
    ),
  pending: (i) =>
    start(
      papers[i].qs.filter((q) => !seen.has(q.id)),
      papers[i].name,
    ),
  export: exportProgress,
};
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || button.disabled || expireIfDue()) return;
  const [name, index] = button.dataset.action.split(":");
  if (Object.hasOwn(actions, name)) actions[name](Number(index), button);
});
for (const type of ["load", "error"]) {
  document.addEventListener(
    type,
    ({ target }) => {
      if (target.matches?.(".figure img"))
        figureState(target, type === "load" ? "ready" : "failed");
    },
    true,
  );
}
document.addEventListener("input", ({ target }) => {
  if (target.matches("textarea[data-draft]")) {
    if (expireIfDue()) return;
    run.draft = target.value;
    save();
    if (run.exam) updateExamProgress();
  }
  if (target.matches("textarea[data-note]"))
    recordNote(Number(target.dataset.note), target.value);
});
// Backdrop click closes read-only popups; editable ones keep Esc/button only.
let backdropDown = false;
const outsideModal = (event) => {
  const rect = modal.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
};
modal.addEventListener("pointerdown", (event) => {
  backdropDown = outsideModal(event);
});
modal.addEventListener("click", (event) => {
  const close =
    backdropDown &&
    outsideModal(event) &&
    !modal.querySelector("input,select,textarea");
  backdropDown = false;
  if (close) modal.close();
});
modal.addEventListener("submit", (event) => {
  event.preventDefault();
  state.motion = $("#preferences").elements.motion.value;
  state.goal = Number($("#goal").value);
  state.large = $("#large").checked;
  state.shortcuts = $("#shortcuts").checked;
  if (state.dark !== $("#dark").checked) state.followSystem = false;
  state.dark = $("#dark").checked;
  if (state.large) state.compact = false;
  appearance();
  save();
  modal.close();
  if (page === 0 || page === 12 || page === 9) {
    const restoreFocus = document.activeElement.matches(
      '[data-action="config"]',
    );
    go(page, false);
    if (restoreFocus) main.querySelector('[data-action="config"]')?.focus();
  }
  if (page === 5) updateHint();
});
modal.addEventListener("change", async ({ target }) => {
  if (target.id !== "restore" || !target.files.length) return;
  const status = $("#importStatus");
  const hadFocus = document.activeElement === target;
  status.textContent = "正在檢查進度檔…";
  target.disabled = true;
  try {
    const file = target.files[0];
    if (file.size > 10 * 1024 * 1024) throw Error("檔案超過 10 MB。");
    const data = await file.text();
    if (!modal.open || !target.isConnected) return;
    if (importProgress(data)) location.reload();
    else status.textContent = "未匯入，原進度未變更。";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    target.value = "";
    target.disabled = false;
    if (
      hadFocus &&
      modal.open &&
      target.isConnected &&
      document.activeElement === document.body
    )
      target.focus();
  }
});

// Update checks must never write progress or overwrite another tab's snapshot.
function updateBlocker() {
  if (page !== 0 || modal.open || $("#recoveryRetry"))
    return "請先返回首頁再更新。";
  if (run?.end) return "計時仍在進行，請交卷後再更新。";
  if (!$("#storage").hidden) return "儲存異常，請先備份並確認進度。";
  if (run) {
    try {
      const stored = JSON.parse(localStorage.getItem("xuece-v1"));
      if (
        !stored?.run ||
        JSON.stringify({ reveal: false, ...stored.run }) !==
          JSON.stringify({ reveal: false, ...run })
      )
        return "作答尚未安全儲存，請先完成練習或備份。";
    } catch {
      return "無法確認作答進度，請先備份。";
    }
  }
  if (
    shared?.queue.length ||
    shared?.publishing ||
    shared?.replying ||
    (syncSession && (syncSession.busy || learningData() !== syncSession.saved))
  )
    return "資料尚未同步完成，請稍後再試。";
  if (
    [...guestDrafts, ...(shared?.drafts || [])].some(
      (fields) => fields && (fields[0] || fields[2]),
    )
  )
    return "社群仍有草稿，請先複製並清空，或完成發文後再更新。";
  return "";
}
// Offline support is optional. Local files and restricted browsers still work.
if (location.protocol !== "file:" && "serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const status = $("#offlineStatus");
    if (status) status.textContent = offlineStatus();
    // The first quiz can open while the worker is still installing.
    for (const img of document.querySelectorAll(".quiz .figure img")) {
      if (!img.closest(".failed")) fetch(img.src).catch(() => {});
    }
  });
  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then(window.webApp?.watch)
        .catch(() => console.warn("離線快取未啟用，請連線後重新載入。"));
    },
    { once: true },
  );
}

// Redraw from current state, never replay a failed grading or submission event.
window.recovery.ready({
  exportProgress,
  render(home) {
    if (home) return go(0);
    if (!run && state.showResult && state.lastResult) return go(6);
    go(page === 5 && !run ? 0 : page);
  },
});

// Some keyboards resize the layout, others cover it and shrink only the visual viewport.
(() => {
  const root = document.documentElement;
  const viewport = window.visualViewport;
  let width = innerWidth,
    fullHeight = innerHeight,
    frame;
  function update() {
    const field = document.activeElement;
    const editing = field?.matches(
      "textarea:not([readonly]), input:is([type=search],[type=text],[type=number])",
    );
    if (width !== innerWidth || !editing) {
      width = innerWidth;
      fullHeight = innerHeight;
    }
    const height = viewport?.height ?? innerHeight;
    const open =
      editing &&
      (!viewport || viewport.scale === 1) &&
      (innerHeight - height > 90 ||
        ((navigator.maxTouchPoints ||
          matchMedia("(pointer: coarse)").matches ||
          "ontouchstart" in window) &&
          fullHeight - innerHeight > 90));
    root.classList.toggle("keyboard-open", !!open);
    if (!open) {
      for (const name of ["--view-top", "--view-height", "--view-bottom"])
        root.style.removeProperty(name);
      return;
    }
    const top = viewport?.offsetTop ?? 0;
    const bottom = Math.max(0, innerHeight - height - top);
    root.style.setProperty("--view-height", height + "px");
    root.style.setProperty("--view-top", top + "px");
    root.style.setProperty("--view-bottom", bottom + "px");
    const rect = field.getBoundingClientRect();
    const dialog = field.closest("dialog");
    if (dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom)
        dialog.scrollTop +=
          rect.top + rect.height / 2 - bounds.top - bounds.height / 2;
    } else if (rect.top < top + 8 || rect.bottom > top + height - 8) {
      window.scrollBy(0, rect.top + rect.height / 2 - top - height / 2);
    }
  }
  function schedule() {
    // Keep the first scheduled frame during a burst of keyboard resize events.
    if (frame != null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      update();
    });
  }
  document.addEventListener("focusin", schedule);
  document.addEventListener("focusout", schedule);
  window.addEventListener("resize", schedule);
  viewport?.addEventListener("resize", schedule);
  // Late-loading figures above a draft can move it below the visible keyboard area.
  main.addEventListener(
    "load",
    (event) => {
      if (
        event.target.matches(".quiz .figure img") &&
        root.classList.contains("keyboard-open")
      )
        schedule();
    },
    true,
  );
})();

// Feedback is decorative. Never defer navigation, selection or grading.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function motionPicker() {
  const labels = ["流光", "輕柔", "關閉"];
  return `<fieldset class="motion-picker"><legend>動態效果</legend><div>${motionModes
    .map(
      (mode, i) =>
        `<label><input type="radio" name="motion" value="${mode}" ${mode === state.motion ? "checked" : ""}><span>${labels[i]}</span></label>`,
    )
    .join(
      "",
    )}</div><small class="preview-tip">流光搭配景深與光影，輕柔只保留淡入。</small><small class="reduce-tip">系統已開啟減少動態效果，動畫暫停。</small></fieldset>`;
}

// A local highlight follows the input origin. No floating elements or timers.
function illuminate(target, event) {
  const box = target.getBoundingClientRect();
  const x = event ? event.clientX - box.left : box.width / 2;
  const y = event ? event.clientY - box.top : box.height / 2;
  target.style.setProperty("--light-x", x + "px");
  target.style.setProperty("--light-y", y + "px");
  return [x / box.width - 0.5, y / box.height - 0.5];
}
function trackDepth(event) {
  if (state.motion !== "flow" || reducedMotion.matches) return;
  const card = event.target.closest(
    ".hero, .subject, .paper, .quick button, .primary",
  );
  if (!card) return;
  const [x, y] = illuminate(card, event);
  const hero = card.closest(".hero");
  if (!hero) return;
  const [dx, dy] = hero === card ? [x, y] : illuminate(hero, event);
  hero.style.setProperty("--dx", dx * 20 + "px");
  hero.style.setProperty("--dy", dy * 12 + "px");
}
document.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") trackDepth(e);
});
document.addEventListener("pointerdown", (e) => {
  trackDepth(e);
  if (state.motion !== "flow" || reducedMotion.matches) return;
  const button = e.target.closest("button:not(:disabled):not(.figure)");
  if (button && !button.closest(".viewer")) illuminate(button, e);
});
document.addEventListener("pointerout", (e) => {
  const hero = e.target.closest(".hero");
  if (
    hero &&
    (!(e.relatedTarget instanceof Node) || !hero.contains(e.relatedTarget))
  ) {
    hero.style.removeProperty("--dx");
    hero.style.removeProperty("--dy");
  }
});
modal.addEventListener("change", (e) => {
  if (e.target.name === "motion")
    $("#preferences").dataset.preview = e.target.value;
});
focusClock();
restoreStudy();
scheduleReminder();
