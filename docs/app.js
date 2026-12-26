const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog");
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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
  `<button class="${cls}" onclick="${action}">${label}</button>`;
const date = () => new Date().toLocaleDateString("sv-SE");
const state = JSON.parse(localStorage.getItem("xuece-v1") || "null") || {
  goal: 20,
  wrong: [],
  stars: [],
  log: [],
  notes: {},
};
let run = state.run,
  page = 0,
  interval,
  subject = "",
  year = "",
  search = "";
const all = papers.flatMap((p) =>
  p.qs.map((q) => {
    q.paper = p;
    q.id = p.id + "-" + q.n;
    q.auto = ["SINGLE", "MULTI"].includes(q.t) && q.a !== "無答案";
    return q;
  }),
);
const byId = Object.fromEntries(all.map((q) => [q.id, q]));
function save() {
  state.run = run;
  localStorage.setItem("xuece-v1", JSON.stringify(state));
}
function toggle(arr, id, flag = !arr.includes(id)) {
  if (arr.includes(id)) arr.splice(arr.indexOf(id), 1);
  if (flag) arr.unshift(id);
  save();
}
const heading = (name, right = "") =>
  `<div class="title"><h1>${name}</h1>${right}</div>`;
const arrow = icon("chevron-right");
const select = (id, arr, value = "") =>
  `<select id="${id}">${arr.map((x) => `<option ${x === value ? "selected" : ""}>${x}</option>`).join("")}</select>`;
function popup(name, content) {
  modal.innerHTML = heading(name, btn(icon("x"), "modal.close()")) + content;
  modal.showModal();
}
$("#logo").innerHTML = icon("graduation-cap");
$("#config").innerHTML = icon("settings");
$("#config").onclick = () =>
  popup(
    "學習設定",
    `<form onsubmit="event.preventDefault();state.goal=+$('#goal').value;save();modal.close();if(page===0)go(0)"><label>每日答題目標<input type="number" required id="goal" min="1" max="999" value="${state.goal}"></label><p class="muted">進度、筆記與收藏只保存在目前瀏覽器。清除網站資料會移除紀錄。</p><br><button class="primary wide">儲存設定</button></form>`,
  );
function go(n) {
  clearInterval(interval);
  page = n;
  window.scrollTo(0, 0);
  $("nav").innerHTML = tabs
    .map((t, i) =>
      btn(icon(navicons[i]) + t, "go(" + i + ")", i === n ? "on" : ""),
    )
    .join("");
  if (n === 0) home();
  if (n === 1) library();
  if (n === 2 || n === 3) collection(n === 2 ? state.wrong : state.stars);
  if (n === 4) stats();
  if (n === 5) quiz();
}
function home() {
  const today = state.log.filter((l) => l.day === date()).length;
  const resume = run && run.pos < run.ids.length;
  main.innerHTML =
    heading(
      "練習首頁",
      `<span class="muted">${icon("calendar-days")}${new Date().toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "long" })}</span>`,
    ) +
    `
 <div class="grid"><section class="hero"><span class="tag">${icon("flame")} 每日挑戰</span>
 <h2>${resume ? (run.end && run.end <= Date.now() ? "計時已結束" : "繼續上次練習") : "今天，來練 10 題"}</h2>
 <p>${resume ? esc(run.name) + " ・ 第 " + (run.pos + 1) + " / " + run.ids.length + " 題" : "六科隨機選題，逐題核對答案。"}</p>
 ${btn((resume ? (run.end && run.end <= Date.now() ? "查看成果" : "繼續作答") : "開始挑戰") + icon("arrow-right"), resume ? "go(5)" : "daily()", "primary")}</section>
 <section class="card goal"><div class="line"><h2>今日目標</h2>${btn(icon("pencil") + " 調整", "$('#config').click()")}</div>
 <div class="ring" style="--p:${Math.min(100, (today / state.goal) * 100)}%"><div><b>${today}</b><small> / ${state.goal}</small></div><small>已答題數</small></div>
 <span class="muted">${today >= state.goal ? "今日目標已達成！" : "再答 " + (state.goal - today) + " 題就達成目標"}</span></section></div>
 <div class="grid"><section><div class="line section"><h2>分科練習</h2>${btn("全部試卷" + arrow, "browse('')", "link")}</div>
 <div class="subjects">${names.map((s, i) => btn(tile(i) + "<div><h3>" + s + "</h3><small>" + papers.filter((p) => p.sub === s).length + " 份試卷 · " + all.filter((q) => q.paper.sub === s).length + " 題</small></div>" + arrow, "browse(names[" + i + "])", "subject")).join("")}</div></section>
 <section><h2 class="section">快速練習</h2><div class="card quick">${[
   ["自訂練習", "shuffle", "custom(false)"],
   ["計時挑戰", "timer", "custom(true)"],
   ["錯題重練", "book-open-check", "go(2)"],
 ]
   .map(([t, i, a], j) => btn(tile([1, 3, 5][j], i) + t + arrow, a))
   .join("")}</div></section></div>
 <div class="line section"><h2>歷屆試題</h2><small>大考中心 · 正式試題</small></div><div class="list">${papers.slice(0, 6).map(paperButton).join("")}</div>`;
}
function paperButton(p) {
  return btn(
    tile(names.indexOf(p.sub)) +
      "<span>" +
      esc(p.name) +
      "<small>" +
      p.session +
      " · " +
      p.qs.length +
      " 題</small></span>" +
      arrow,
    "paper(" + papers.indexOf(p) + ")",
    "paper",
  );
}
function browse(s) {
  subject = s;
  year = search = "";
  go(1);
}
function library() {
  main.innerHTML =
    heading("試題庫", '<small id="count"></small>') +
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
    )}<input type="search" id="search" placeholder="搜尋試卷名稱或題目關鍵字" value="${esc(search)}"></div><div class="list" id="results"></div>`;
  $(".filters").oninput = filter;
  filter();
}
function filter() {
  subject = $("#sub").selectedIndex ? $("#sub").value : "";
  year = $("#year").selectedIndex ? $("#year").value : "";
  search = $("#search").value;
  const keyword = search.trim().toLowerCase();
  const ps = papers.filter(
    (p) => (!subject || subject === p.sub) && (!year || year === p.year),
  );
  const matches = ps.filter((p) => p.name.toLowerCase().includes(keyword));
  const qs = keyword
    ? ps.flatMap((p) => p.qs.filter((q) => q.s.toLowerCase().includes(keyword)))
    : [];
  $("#count").textContent =
    matches.length +
    " 份試卷" +
    (keyword ? " · " + qs.length + " 道相關試題" : "");
  $("#results").innerHTML =
    matches.map(paperButton).join("") + qs.map(questionButton).join("") ||
    "找不到符合的試題，試試其他關鍵字。";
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
    "single(" + all.indexOf(q) + ")",
    "paper",
  );
}
function single(i) {
  start([all[i]], "單題練習");
}
function collection(ids) {
  main.innerHTML =
    heading(
      tabs[page],
      page === 3
        ? btn(icon("notebook-pen") + "我的筆記", "showNotes()", "link")
        : "<small>" + ids.length + " 題</small>",
    ) +
    (ids.length
      ? `<div class="list">${btn("開始重練", "review()", "primary")}${ids.map((id) => questionButton(byId[id])).join("")}</div>`
      : `<div class="card empty">${icon(navicons[page])}<p>${page === 2 ? "答錯的題目會自動加入，答對後就會移出。" : "作答時點選書籤，就能把題目收藏在這裡。"}</p>${btn("前往試題庫", "go(1)", "primary")}</div>`);
}
function review() {
  start(
    (page === 2 ? state.wrong : state.stars).map((id) => byId[id]),
    tabs[page],
  );
}
function stats() {
  const log = state.log,
    rate = (ls) =>
      ls.length
        ? Math.round((100 * ls.filter((l) => l.ok).length) / ls.length)
        : 0;
  main.innerHTML =
    heading("學習統計") +
    '<div class="stats">' +
    [
      ["累計答題", log.length],
      ["正確率", log.length ? rate(log) + "%" : "—"],
      ["練習天數", new Set(log.map((l) => l.day)).size],
    ]
      .map(
        ([t, n]) =>
          '<div class="card"><small>' + t + "</small><b>" + n + "</b></div>",
      )
      .join("") +
    '</div><section class="card"><h2>各科正確率</h2>' +
    names
      .map((s) => {
        const ls = log.filter((l) => byId[l.id].paper.sub === s);
        return `<div class="line section">${s}<small>${ls.length} 題 · ${ls.length ? rate(ls) + "%" : "尚未練習"}</small></div><div class="bar"><div style="width:${rate(ls)}%"></div></div>`;
      })
      .join("") +
    '</section><h2 class="section">最近作答</h2><div class="list">' +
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
    "</div>";
}
function custom(timed) {
  popup(
    timed ? "計時挑戰" : "自訂練習",
    `<label>科目${select("pick", ["全部科目", ...names])}</label><label>題數${select("num", [5, 10, 20, 30], 10)}</label>${timed ? "<label>限時（分鐘）" + select("mins", [5, 10, 15, 30], 10) + "</label>" : ""}<p class="muted">隨機抽取可自動批改的選擇題。多選題須全部選對。${timed ? "時間到即結束，暫離仍會計時，未答題不計入紀錄。" : ""}</p><br>${btn("開始練習", "randomSet()", "primary wide")}`,
  );
}
function shuffle(ls) {
  for (let i = ls.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [ls[i], ls[j]] = [ls[j], ls[i]];
  }
  return ls;
}
function randomSet() {
  const s = $("#pick").selectedIndex ? $("#pick").value : "";
  start(
    shuffle(all.filter((q) => q.auto && (!s || q.paper.sub === s))).slice(
      0,
      +$("#num").value,
    ),
    s || "跨科練習",
    +$("#mins")?.value || 0,
  );
}
function daily() {
  const qs = names.map(
    (s) => shuffle(all.filter((q) => q.auto && q.paper.sub === s))[0],
  );
  start(
    shuffle(
      qs.concat(
        shuffle(all.filter((q) => q.auto && !qs.includes(q))).slice(0, 4),
      ),
    ),
    "每日挑戰",
  );
}
function paper(i) {
  let p = papers[i];
  popup(
    esc(p.name),
    `<p>${p.qs.length} 題 · ${p.session}</p><p class="muted">逐題練習，選擇題即時批改，非選題自行核對。</p><br><div class="list">${btn("整份練習", "start(papers[" + i + "].qs,papers[" + i + "].name)", "primary")}${btn("只練選擇題", "start(papers[" + i + "].qs.filter(q=>q.auto),papers[" + i + "].name)", "outline")}</div>`,
  );
}
function start(qs, name, mins = 0) {
  if (!qs.length) return alert("沒有符合的題目");
  if (
    run &&
    run.pos < run.ids.length &&
    !confirm("開始新練習會取代未完成的進度。已批改的紀錄會保留，確定開始？")
  )
    return;
  modal.close();
  run = {
    ids: qs.map((q) => q.id),
    pos: 0,
    name,
    answers: [],
    end: mins ? Date.now() + mins * 60000 : 0,
    choice: [],
    draft: "",
  };
  save();
  go(5);
}
const current = () => byId[run.ids[run.pos]];
function quiz() {
  clearInterval(interval);
  if (run.pos >= run.ids.length) return finish();
  const q = current(),
    done = run.answers[run.pos],
    star = state.stars.includes(q.id),
    manual = !q.auto;
  main.innerHTML = `<div class="quiz"><div class="line">${btn(icon("arrow-left") + "暫離", "go(0)")}<b id="time"></b>${btn(icon("bookmark") + (star ? "已收藏" : "收藏"), "starred()", star ? "on" : "")}</div>
 <div class="bar"><div style="width:${(100 * (run.pos + 1)) / run.ids.length}%"></div></div>
 <div class="line"><small>${esc(q.paper.name)} · 第 ${q.n} 題</small><small>${run.pos + 1} / ${run.ids.length}</small></div>
 <section class="card"><h3>${{ MULTI: "多選題（須全對）", FILL: "選填題", MIXED: "混合題", SINGLE: "單選題" }[q.t]}</h3>
 <div class="stem">${esc(q.s)}</div>${q.i.map((i) => '<a target="_blank" rel="noopener" href="images/' + i + '"><img alt="試題附圖，點擊放大" src="images/' + i + '"></a>').join("")}
 <div class="list">${q.o.map((o, i) => btn(esc(o), "choose(" + i + ")", "outline option")).join("")}</div>
 ${manual ? '<textarea rows="4" placeholder="輸入作答內容或計算過程" oninput="run.draft=this.value;save()">' + esc(run.draft) + "</textarea>" : ""}
 ${done || run.reveal ? `<div class="feedback ${done ? (done.ok ? "good" : "bad") : "on"}">${done ? (done.ok ? "答對了！" : "已加入錯題本") + "\n" : ""}參考答案：${esc(q.a)}\n${esc(q.e)}</div><label>我的筆記<textarea rows="2" oninput="state.notes[current().id]=this.value;save()">${esc(state.notes[q.id] || "")}</textarea></label>` : ""}</section>
 <div class="line">${btn("結束練習", "stopQuiz()")}${done ? btn((run.pos + 1 === run.ids.length ? "查看成果" : "下一題") + icon("arrow-right"), "next()", "primary") : manual ? (run.reveal ? btn("需複習", "grade(false)", "outline") + btn("答對", "grade(true)", "primary") : btn("核對答案", "run.reveal=true;save();quiz()", "primary")) : btn("確認答案", "grade()", "primary submit")}</div></div>`;
  mark();
  if (run.end) {
    interval = setInterval(tick, 500);
    tick();
  }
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
  });
  if ($(".submit")) $(".submit").disabled = !run.choice.length;
}
function tick() {
  const left = Math.ceil((run.end - Date.now()) / 1000);
  if (left <= 0) {
    modal.close();
    finish(true);
    return;
  }
  $("#time").textContent =
    Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
}
function starred() {
  toggle(state.stars, current().id);
  quiz();
}
function choose(i) {
  let q = current(),
    key = q.o[i][1];
  if (q.t === "SINGLE") run.choice = [key];
  else toggle(run.choice, key);
  save();
  mark();
}
function grade(ok) {
  if (run.end && Date.now() >= run.end) return finish(true);
  const q = current();
  if (q.auto)
    ok =
      run.choice.sort().join("") ===
      q.a.replace(/[, ]/g, "").split("").sort().join("");
  const record = {
    day: date(),
    id: q.id,
    ok,
    answer: q.auto ? run.choice.join("") : run.draft,
  };
  run.answers.push(record);
  state.log.push(record);
  toggle(state.wrong, q.id, !ok);
  quiz();
  $(".feedback")?.scrollIntoView({ block: "center" });
}
function next() {
  run.pos++;
  run.choice = [];
  run.draft = "";
  run.reveal = false;
  save();
  go(5);
}
function stopQuiz() {
  if (confirm("確定結束本次練習？未作答的題目不列入統計。")) finish();
}
function finish(timeout = false) {
  clearInterval(interval);
  const ls = run.answers,
    bad = ls.filter((l) => !l.ok).map((l) => byId[l.id]);
  main.innerHTML = `<div class="card empty"><h1>${timeout ? "時間到" : "練習成果"}</h1><p>${esc(run.name)} · 已答 ${ls.length} / ${run.ids.length} 題</p><b>答對 ${ls.length - bad.length} 題</b><p>需要複習 ${bad.length} 題</p>${btn("回首頁", "go(0)", "outline")} ${bad.length ? btn("重練本次錯題", "retry()", "primary") : btn("學習統計", "go(4)", "primary")}</div>`;
  window.retry = () => start(bad, "錯題重練");
  run = null;
  save();
  page = 6;
  window.scrollTo(0, 0);
}
go(0);
function showNotes() {
  const ids = Object.keys(state.notes).filter(
    (id) => state.notes[id].trim() && byId[id],
  );
  main.innerHTML =
    heading("我的筆記", btn("回收藏", "go(3)", "link")) +
    '<div class="list">' +
    (ids
      .map(
        (id) =>
          `<div class="card">${questionButton(byId[id])}<div class="stem">${esc(state.notes[id])}</div>${btn("編輯筆記", "editNote(" + all.indexOf(byId[id]) + ")", "outline")}</div>`,
      )
      .join("") ||
      '<div class="card empty">作答後，在參考答案下方寫下心得，就會收錄在這裡。</div>') +
    "</div>";
  window.scrollTo(0, 0);
}
function editNote(i) {
  const q = all[i];
  popup(
    "編輯筆記",
    `<textarea id="note" rows="6">${esc(state.notes[q.id])}</textarea><small>清空內容並儲存即可刪除。</small><br>${btn("儲存", "saveNote(" + i + ")", "primary wide")}`,
  );
}
function saveNote(i) {
  state.notes[all[i].id] = $("#note").value;
  save();
  modal.close();
  showNotes();
}
