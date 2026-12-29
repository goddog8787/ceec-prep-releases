// As on Android, the review stage is local. Rebuild from Firestore on a new device.
function reviewStage(row) {
  const n = row.reviewCount || 0;
  const stamp = (row.updatedAt || row.createdAt)?.seconds;
  const day = stamp
    ? Math.floor((stamp + 28800) / 86400)
    : Math.floor(Date.now() / 86400000 + 1 / 3);
  const stage = row.resolved ? 5 : Math.min(n, 4);
  try {
    const stored = JSON.parse(localStorage.getItem("review:" + row.ref.path));
    if (
      stored?.count === n &&
      stored.resolved === row.resolved &&
      Number.isInteger(stored.due) &&
      Number.isInteger(stored.stage)
    )
      return stored;
  } catch {}
  return { stage, due: day + [0, 1, 3, 7, 14, 30][stage] };
}
function dueIn(row) {
  return reviewStage(row).due - Math.floor(Date.parse(studyDay()) / 86400000);
}
function rememberStage(row, stage, count, resolved) {
  try {
    localStorage.setItem(
      "review:" + row.ref.path,
      JSON.stringify({
        count,
        resolved,
        stage,
        due:
          Math.floor(Date.parse(studyDay()) / 86400000) +
          [0, 1, 3, 7, 14, 30][stage],
      }),
    );
  } catch {}
}
async function advanceReview(s, row, remembered) {
  const stage = remembered ? Math.min(5, reviewStage(row).stage + 1) : 1;
  const count = Math.min(1000, row.reviewCount + 1);
  await s.f.runTransaction(s.db, async (tx) => {
    const snap = await tx.get(row.ref);
    if (
      !snap.exists() ||
      snap.get("reviewCount") !== row.reviewCount ||
      snap.get("resolved") !== row.resolved
    )
      throw Error("conflict");
    tx.update(row.ref, {
      resolved: stage === 5,
      reviewCount: count,
      updatedAt: s.f.serverTimestamp(),
    });
  });
  rememberStage(row, stage, count, stage === 5);
  if (shared === s) renderStudy(s, "mistakes");
}
function memoryButtons(r) {
  const d = dueIn(r);
  return (
    '<div class="memory"><small>' +
    esc(r.conceptTag || r.subject) +
    " · 複習 " +
    esc(r.reviewCount || 0) +
    " 次" +
    (r.resolved
      ? ""
      : d < 0
        ? " · 逾期 " + -d + " 天"
        : d
          ? " · " + d + " 天後"
          : " · 今日到期") +
    '</small><div class="pair">' +
    sharedButton("還模糊", "forgot", r.ref.path) +
    sharedButton("記住了", "remember", r.ref.path) +
    "</div></div>"
  );
}
function reviewSummary(s) {
  if (!s.mistakes) return "";
  const rows = s.mistakes.filter((r) => !r.resolved),
    due = rows.filter((r) => dueIn(r) <= 0);
  const available = due.filter(
    (r) => byId[r.examId + "-" + r.questionNumber],
  ).length;
  return (
    '<section class="card"><h2 class="accentTitle">記憶曲線排程</h2><p>今日到期 ' +
    due.length +
    " 題 · 3 天內 " +
    rows.filter((r) => dueIn(r) > 0 && dueIn(r) <= 3).length +
    " 題 · 已掌握 " +
    (s.mistakes.length - rows.length) +
    " 題</p><small>複習間隔 1、3、7、14、30 天。此裝置單獨排程，複習次數與掌握狀態同步。</small><div>" +
    (due.length > available
      ? `<p>有 ${due.length - available} 題不在網頁題庫，可展開解析自行複習。</p>`
      : "") +
    (available
      ? sharedButton(
          "重刷今日到期（" + Math.min(15, available) + " 題）",
          "drill",
        )
      : "") +
    (due.length
      ? sharedButton("只看今日到期", "dueOnly")
      : "<p>目前沒有到期題目。</p>") +
    "</div></section>"
  );
}
function studyMetrics(s) {
  const day = studyDay();
  const p = s.profile,
    rows = s.sessions || [],
    today = rows
      .filter((r) => r.dateKey === day)
      .reduce((n, r) => n + r.totalQuestions, 0),
    pct = Math.min(100, Math.round((100 * today) / p.dailyGoal));
  const recent = rows
    .filter((r) => r.totalQuestions > 0)
    .slice(0, 20)
    .reverse();
  const rates = recent.map((r) =>
    Math.round((100 * r.correctCount) / r.totalQuestions),
  );
  const labels = recent.map((r, i) =>
    esc(
      `${r.dateKey} · ${r.subject} · ${r.correctCount}/${r.totalQuestions} 題 · ${rates[i]}%`,
    ),
  );
  const trend = rates
    .map(
      (rate, i) => `<span style="height:${rate}%" title="${labels[i]}"></span>`,
    )
    .join("");
  return `<section class="card today"><div class="ring" style="--p:${pct}%"><b>${esc(today)}/${esc(p.dailyGoal)} 題</b><small>${pct}%</small></div><div><h2 class="accentTitle">今日進度</h2><p>平均正確率 ${p.totalSolved ? Math.round((100 * p.totalCorrect) / p.totalSolved) + "%" : "—"}</p><small>待複習 ${s.mistakes?.filter((r) => !r.resolved).length || 0} 題</small></div></section>
 ${studyHeatmap(rows)}
 ${rows.length ? "" : '<section class="card empty"><p>尚未收到 App 練習紀錄。登入後完成練習，就能查看趨勢。</p>' + btn("前往題庫", "go:0", "primary") + "</section>"}
 ${
   trend
     ? `<section class="card"><h2>近期測驗正確率</h2><p>最近 ${recent.length} 筆 · 由舊到新 · 最新 ${rates.at(-1)}%</p>
 <div class="trendScale"><small>100%</small><small>50%</small><small>0%</small><div class="studyTrend" role="img" aria-label="${labels.join("、")}">${trend}</div></div>
 <details><summary>查看各次成績</summary>${labels.map((label) => "<p>" + label + "</p>").join("")}</details></section>`
     : ""
 }
 <section class="card"><div class="line"><h2 class="accentTitle">各科級分預估與目標</h2>${ui("設定目標", "targets", "outline")}</div><small>依同步練習與 115 學測級距估算，僅供參考。</small>${grades(rows)}</section>`;
}
function groupTools(s, r, member) {
  const id = r.ref.id;
  if (communityTab)
    return (
      sharedButton("讚 " + r.likesCount, "upvote", id) +
      (r.authorId === s.uid
        ? sharedButton("編輯", "editPost", id) +
          sharedButton("刪除", "deletePost", id)
        : "")
    );
  return (
    (member && r.inviteCode ? "<p>邀請碼 " + esc(r.inviteCode) + "</p>" : "") +
    (r.creatorId === s.uid
      ? sharedButton("編輯群組", "editGroup", id) +
        sharedButton("公告", "announce", id) +
        sharedButton(r.isOpen ? "暫停加入" : "開放加入", "toggleOpen", id)
      : "")
  );
}
function messageTools(s, r) {
  const group =
      !communityTab && s.studyGroups?.find((x) => x.ref.id === s.thread),
    id = r.ref.id;
  return (
    (group
      ? sharedButton(
          (Object.hasOwn(r.likedBy || {}, s.uid) ? "收回讚" : "讚") +
            " " +
            Object.keys(r.likedBy || {}).length,
          "likeMessage",
          id,
        )
      : "") +
    (r.authorId === s.uid || group?.creatorId === s.uid
      ? sharedButton("刪除", "deleteMessage", id)
      : "")
  );
}
async function communityAction(s, action, entry, key) {
  const { f, db } = s,
    stamp = f.serverTimestamp;
  const update = (fields) =>
    f.updateDoc(entry.ref, { ...fields, updatedAt: stamp() });
  const msg = s.messages?.find((r) => r.ref.id === key);
  switch (action) {
    case "savePost": {
      const k = "saved:" + s.uid + ":" + entry.ref.path;
      if (starredPost(s, entry)) localStorage.removeItem(k);
      else localStorage.setItem(k, "1");
      return renderStudy(s);
    }
    case "groupQuiz": {
      const pool = all.filter(
        (q) =>
          q.auto &&
          (!names.includes(entry.subject) || q.paper.sub === entry.subject),
      );
      if (!pool.length) return;
      const q = pool[Math.floor(Math.random() * pool.length)];
      $("#studyReply").value = (
        "一起練習 · " +
        q.paper.name +
        " 第 " +
        q.n +
        " 題\n" +
        publicLink(q)
      ).slice(0, 1000);
      $("#studyReply").focus();
      break;
    }
    case "upvote":
      return update({ likesCount: f.increment(1) });
    case "editPost":
    case "editGroup": {
      const group = action === "editGroup",
        name = group ? "name" : "title",
        body = group ? "description" : "content";
      const title = prompt(group ? "群組名稱" : "標題", entry[name])?.trim();
      if (!title) return;
      const text = prompt(group ? "群組簡介" : "貼文內容", entry[body]);
      if (text !== null) return update({ [name]: title, [body]: text.trim() });
      break;
    }
    case "deletePost":
      if (confirm("確定刪除自己的貼文？")) return f.deleteDoc(entry.ref);
      break;
    case "announce": {
      const announcement = prompt(
        "群組公告（最多 200 字，清空即可移除）",
        entry.announcement || "",
      );
      if (announcement !== null)
        return update({
          announcement,
          announcementAuthorName: s.profile.displayName,
          announcementUpdatedAt: stamp(),
        });
      break;
    }
    case "toggleOpen":
      return update({ isOpen: !entry.isOpen });
    case "likeMessage":
      return f.updateDoc(
        msg.ref,
        new f.FieldPath("likedBy", s.uid),
        Object.hasOwn(msg.likedBy || {}, s.uid)
          ? f.deleteField()
          : s.profile.displayName,
      );
    case "deleteMessage":
      if (confirm("確定刪除此訊息？")) return f.deleteDoc(msg.ref);
      break;
  }
}
function studyHeatmap(rows) {
  const days = new Map(),
    today = Date.parse(studyDay());
  for (const r of rows) {
    const old = days.get(r.dateKey) || { questions: 0, seconds: 0 };
    old.questions += r.totalQuestions;
    old.seconds += r.durationSeconds || 0;
    days.set(r.dateKey, old);
  }
  let seconds = 0,
    questions = 0,
    active = 0;
  const tiles = Array.from({ length: 84 }, (_, i) => {
    const date = new Date(today - (83 - i) * 86400000)
        .toISOString()
        .slice(0, 10),
      d = days.get(date);
    const n = d?.questions || 0;
    if (i >= 77) {
      seconds += d?.seconds || 0;
      questions += n;
    }
    if (n) active++;
    const label = esc(date + " · " + n + " 題");
    return (
      '<span class="heat' +
      (n >= 20 ? 3 : n >= 5 ? 2 : n ? 1 : 0) +
      '" title="' +
      label +
      '" role="img" aria-label="' +
      label +
      '"></span>'
    );
  }).join("");
  return (
    '<section class="card"><h2 class="accentTitle">近 12 週學習熱圖</h2><p>練習 ' +
    active +
    " 天 · 最近 7 天 " +
    esc(questions) +
    ' 題</p><div class="heatmap">' +
    tiles +
    '</div><div class="heatLegend">' +
    ["0", "1–4", "5–19", "20+"]
      .map((n, i) => `<small><span class="heat${i}"></span>${n} 題</small>`)
      .join("") +
    "</div><small>每欄一週，最右下是今天。近 7 天已記錄練習時間 " +
    Math.floor(seconds / 60) +
    " 分鐘。</small></section>"
  );
}
function forumFilter(s, rows) {
  if (!rows) return rows;
  const group = !communityTab,
    filter = $("#forumFilter").value,
    subject = $("#forumSubject").value;
  return rows
    .filter((r) => {
      if (subject && subject !== r.subject) return false;
      if (filter === "own") return (group ? r.creatorId : r.authorId) === s.uid;
      if (filter === "open")
        return r.isOpen && Object.keys(r.members).length < r.maxMembers;
      if (filter === "joined") return Object.hasOwn(r.members, s.uid);
      if (filter === "saved") return starredPost(s, r);
      return true;
    })
    .sort((a, b) => Number(starredPost(s, b)) - Number(starredPost(s, a)));
}
function starredPost(s, r) {
  try {
    return localStorage.getItem("saved:" + s.uid + ":" + r.ref.path) === "1";
  } catch {
    return false;
  }
}
function forumOptions(group) {
  return (
    '<div class="pair"><select id="forumSubject" aria-label="篩選科目"><option value="">全部科目</option>' +
    [...names, "備考心法"].map((x) => "<option>" + x + "</option>").join("") +
    '</select><select id="forumFilter" aria-label="篩選社群"><option value="">全部</option><option value="own">我的</option><option value="saved">' +
    (group ? "已置頂" : "已收藏") +
    "</option>" +
    (group
      ? '<option value="joined">已加入</option><option value="open">開放加入</option>'
      : "") +
    "</select></div>"
  );
}
function reminderPreference() {
  try {
    return localStorage.getItem("daily-reminder");
  } catch {
    return null;
  }
}
async function notifyStudy() {
  const opts = { body: "今天也來練習幾題吧。", tag: "study-daily" };
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker?.active) await worker.showNotification("學測++ 每日提醒", opts);
  else new Notification("學測++ 每日提醒", opts);
}
let reminderClock;
function scheduleReminder() {
  clearTimeout(reminderClock);
  const value = reminderPreference();
  if (!value || window.Notification?.permission !== "granted") return;
  const [h, m] = value.split(":").map(Number),
    next = new Date();
  next.setHours(h, m, 0, 0);
  if (!Number.isFinite(next.getTime())) return;
  if (+next <= Date.now()) next.setDate(next.getDate() + 1);
  reminderClock = setTimeout(() => {
    if (reminderPreference() === value) notifyStudy().catch(() => {});
    scheduleReminder();
  }, next - Date.now());
}
async function webReminder(test) {
  if (!window.Notification) return alert("此瀏覽器不支援提醒，請使用行事曆。");
  try {
    if (!test && reminderPreference())
      localStorage.removeItem("daily-reminder");
    else {
      if ((await Notification.requestPermission()) !== "granted")
        return alert("通知未授權，可改用行事曆。");
      if (test) return await notifyStudy();
      localStorage.setItem(
        "daily-reminder",
        ["07:30", "19:30", "21:00", "22:30"][reminderIndex],
      );
    }
    scheduleReminder();
    settingsPage();
  } catch {
    alert("無法啟用通知，可使用行事曆提醒。");
  }
}
