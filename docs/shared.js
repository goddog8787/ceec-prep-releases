// FirestoreRepository.kt uses these IDs on Android. Keep local-only history separate.
function studyStore(f, db, uid) {
  const user = f.doc(db, "users", uid),
    child = (name, id) => f.doc(user, name, id),
    stamp = f.serverTimestamp,
    key = (q, bookmark = false) =>
      (q.paper.id + (bookmark ? "_bm_" : "_q") + q.n)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 100);
  const base = {
    userId: uid,
    displayName: "學測考生",
    dailyGoal: 5,
    reminderEnabled: false,
    reminderHour: 20,
    reminderMinute: 30,
    themeMode: "SYSTEM",
    totalSolved: 0,
    totalCorrect: 0,
    streakDays: 0,
    xpPoints: 0,
    lastPracticeDate: "",
    unlockedBadges: [],
    publicLeaderboard: false,
  };
  const fresh = () => ({ ...base, createdAt: stamp() });
  function profile(tx, p) {
    p.updatedAt = stamp();
    tx.set(user, p, { merge: true });
    const {
      userId,
      displayName,
      xpPoints,
      totalSolved,
      streakDays,
      publicLeaderboard: publicVisible,
      updatedAt,
    } = p;
    tx.set(f.doc(db, "leaderboard", uid), {
      userId,
      displayName,
      xpPoints,
      totalSolved,
      streakDays,
      publicVisible,
      updatedAt,
      badgeCount: p.unlockedBadges.length,
      accuracyPercent: totalSolved
        ? Math.floor((100 * p.totalCorrect) / totalSolved)
        : 0,
    });
  }
  function question(q) {
    return {
      examId: q.paper.id,
      examTitle: q.paper.name.slice(0, 120),
      subject: q.paper.sub,
      questionNumber: q.n,
      questionText: (q.s || "附圖題").slice(0, 4000),
      correctAnswer: (q.a || "請參閱解析").slice(0, 100),
      officialExplanation: (q.e || "").slice(0, 4000),
      createdAt: stamp(),
      updatedAt: stamp(),
    };
  }
  function preferences(fields, badge) {
    return f.runTransaction(db, async (tx) => {
      const p = (await tx.get(user)).data() || fresh();
      if (badge)
        p.unlockedBadges = [...new Set([...p.unlockedBadges, badge])].slice(
          0,
          20,
        );
      profile(tx, { ...p, ...fields });
    });
  }
  function grades(id, rows, dateKey, resolvedCount = 0) {
    const session = child("sessions", id),
      paper = rows[0].q.paper;
    return f.runTransaction(db, async (tx) => {
      if ((await tx.get(session)).exists()) return;
      const p = (await tx.get(user)).data() || fresh();
      const errors = await Promise.all(
        rows.map(({ q }) => tx.get(child("mistakes", key(q)))),
      );
      const examCategory = paper.id.startsWith("ceec_") ? "CEEC" : "MOCK";
      const totalQuestions = rows.length,
        correctCount = rows.filter((r) => r.ok).length;
      tx.set(session, {
        examId: paper.id,
        examTitle: paper.name.slice(0, 120),
        examCategory,
        subject: paper.sub,
        totalQuestions,
        correctCount,
        durationSeconds: 0,
        dateKey,
        createdAt: stamp(),
      });
      rows.forEach(({ q, answer, ok }, i) => {
        const doc = errors[i],
          old = doc.data(),
          userAnswer = (answer || "自行核對").slice(0, 100);
        if (old)
          tx.update(doc.ref, {
            resolved: ok,
            reviewCount: Math.min(1000, old.reviewCount + 1),
            updatedAt: stamp(),
            ...(ok ? {} : { userAnswer }),
          });
        else if (!ok)
          tx.set(doc.ref, {
            ...question(q),
            examYear: Number(paper.year),
            examCategory,
            userAnswer,
            conceptTag: "",
            resolved: false,
            reviewCount: 0,
          });
      });
      p.totalSolved += totalQuestions;
      p.totalCorrect += correctCount;
      p.xpPoints += totalQuestions * 5 + correctCount * 10;
      if (dateKey > p.lastPracticeDate) {
        // Match Android's day counter. Replayed older grades never move the date back.
        p.streakDays = Math.min(3650, p.streakDays + 1);
        p.lastPracticeDate = dateKey;
      }
      const badges = new Set(p.unlockedBadges);
      badges.add("first_drill");
      if (resolvedCount >= 3) badges.add("mistake_crusher");
      for (const n of [3, 7]) if (p.streakDays >= n) badges.add("streak_" + n);
      for (const n of [50, 100])
        if (p.totalSolved >= n) badges.add("solved_" + n);
      if (p.totalSolved >= 10 && p.totalCorrect / p.totalSolved >= 0.85)
        badges.add("accuracy_85");
      p.unlockedBadges = [...badges].slice(0, 20);
      profile(tx, p);
    });
  }
  function bookmark(q, add, note, previous) {
    const ref = child("bookmarks", key(q, true));
    return f.runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data();
      if (old && (old.note || "") !== (previous || "")) throw Error("conflict");
      if (!add) {
        if (old) tx.delete(ref);
      } else if (!old)
        tx.set(ref, {
          ...question(q),
          folderTag: "考前必看",
          note: note || "",
        });
      else if (note !== undefined) tx.update(ref, { note, updatedAt: stamp() });
    });
  }
  function edit(row, field, value) {
    return f.runTransaction(db, async (tx) => {
      const doc = await tx.get(row.ref);
      if (!doc.exists() || doc.get(field) !== row[field])
        throw Error("conflict");
      tx.update(row.ref, { [field]: value, updatedAt: stamp() });
    });
  }
  function analysis(row, { aiAnalysis, conceptTag }) {
    return f.runTransaction(db, async (tx) => {
      const current = (await tx.get(row.ref)).data();
      if (
        !current ||
        [
          "userAnswer",
          "correctAnswer",
          "questionText",
          "aiAnalysis",
          "conceptTag",
          "examId",
          "questionNumber",
        ].some((k) => current[k] !== row[k]) ||
        (current.createdAt?.isEqual &&
          !current.createdAt.isEqual(row.createdAt))
      )
        throw Error("conflict");
      tx.update(row.ref, { aiAnalysis, conceptTag, updatedAt: stamp() });
    });
  }
  function savePhoto(solution, note, examId) {
    const ref = child("mistakes", examId + "_q1");
    return f.runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).exists()) return;
      tx.set(ref, {
        examId,
        examTitle: "拍照收錄・考卷題目",
        examYear: 116,
        examCategory: "MOCK",
        subject: solution.detectedSubject.slice(0, 30),
        questionNumber: 1,
        questionText: solution.recognizedQuestion.slice(0, 4000),
        userAnswer: "拍照發問",
        correctAnswer: solution.suggestedAnswer.slice(0, 100),
        officialExplanation: "",
        conceptTag: solution.conceptTag,
        resolved: false,
        reviewCount: 0,
        aiAnalysis: solution.aiAnalysis,
        personalNote: note.slice(0, 2000),
        createdAt: stamp(),
        updatedAt: stamp(),
      });
    });
  }
  function publish(group, authorName, subject, title, content) {
    const data = {
      subject,
      examTag: "",
      published: true,
      createdAt: stamp(),
      updatedAt: stamp(),
    };
    if (group) {
      const inviteCode = Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
      ).join("");
      return f.addDoc(f.collection(db, "studyGroups"), {
        ...data,
        creatorId: uid,
        creatorName: authorName,
        name: title,
        description: content,
        maxMembers: 20,
        members: { [uid]: authorName },
        isOpen: true,
        announcement: "",
        announcementAuthorName: "",
        announcementUpdatedAt: null,
        inviteCode,
      });
    }
    return f.addDoc(f.collection(db, "communityPosts"), {
      ...data,
      authorId: uid,
      authorName,
      title,
      content,
      likesCount: 0,
      repliesCount: 0,
    });
  }
  function membership(ref, name, join) {
    return f.runTransaction(db, async (tx) => {
      const g = (await tx.get(ref)).data();
      if (
        !g?.published ||
        (join &&
          (!g.isOpen || Object.keys(g.members).length >= g.maxMembers)) ||
        Object.hasOwn(g.members, uid) === join
      )
        throw Error();
      tx.update(
        ref,
        new f.FieldPath("members", uid),
        join ? name : f.deleteField(),
        "updatedAt",
        stamp(),
      );
    });
  }
  function reply(ref, group, authorName, content) {
    const b = f.writeBatch(db);
    b.set(f.doc(f.collection(ref, group ? "messages" : "replies")), {
      [group ? "groupId" : "postId"]: ref.id,
      authorId: uid,
      authorName,
      content,
      published: true,
      createdAt: stamp(),
    });
    if (!group)
      b.update(ref, { repliesCount: f.increment(1), updatedAt: stamp() });
    return b.commit();
  }
  return {
    user,
    uid,
    base,
    key,
    grades,
    preferences,
    analysis,
    savePhoto,
    bookmark,
    edit,
    publish,
    membership,
    reply,
  };
}
if (typeof module !== "undefined") module.exports = studyStore;

// Snapshots stay in memory. Only pending web grades survive a reload of this tab.
let shared;
const studyDay = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
function sharedButton(label, action, id = "") {
  return (
    '<button type="button" class="outline" data-study="' +
    action +
    '" data-key="' +
    esc(id) +
    '">' +
    esc(label) +
    "</button>"
  );
}
function studyStatus(s) {
  if (shared !== s) return;
  let box = $("#studyStatus");
  const retry = s.error || s.failed;
  const queued = s.queue.length
    ? ` · ${s.queue.reduce((sum, item) => sum + (item?.rows?.length || 0), 0)} 題待同步`
    : "";
  const offline = !navigator.onLine;
  const publish = $('[data-study="publish"]');
  if (publish) publish.disabled = offline || !s.profile || !!s.publishing;
  if (!box && retry) {
    main.insertAdjacentHTML(
      "afterbegin",
      '<div id="studyStatus" role="status"></div>',
    );
    box = $("#studyStatus");
  }
  if (box) box.classList.toggle("syncWarning", offline || !!retry);
  if (box)
    box.innerHTML = offline
      ? "目前離線，資料可能不是最新版本" + queued
      : retry
        ? "同步中斷" +
          queued +
          "。請確認連線與帳號權限。" +
          sharedButton("重試", "retry")
        : s.busy
          ? "正在同步作答…" + queued
          : s.profile
            ? "已連接 App 帳號"
            : "連線中…";
}
function pending(s) {
  try {
    sessionStorage.setItem(s.queueKey, JSON.stringify(s.queue));
  } catch {
    if (s.queue.length) s.failed = true;
  }
}
async function flushGrades(s) {
  if (s.busy || shared !== s) return;
  if (!s.store || !navigator.onLine) return studyStatus(s);
  s.busy = true;
  studyStatus(s);
  try {
    while (shared === s && s.queue.length) {
      const { id, rows, day } = s.queue[0];
      await s.store.grades(
        id,
        rows.map((r) => ({ ...r, q: byId[r.id] })),
        day,
        s.mistakes?.filter((r) => r.resolved).length,
      );
      // A reconnected session owns its own copy of the queue.
      if (shared !== s) return;
      s.queue.shift();
      pending(s);
    }
    s.failed = false;
  } catch {
    s.failed = true;
  } finally {
    s.busy = false;
    studyStatus(s);
  }
}
function shareGrades(records) {
  const s = shared;
  if (!s || !records.length || s.auth.currentUser?.uid !== s.uid) return;
  const groups = new Map();
  for (const r of records) {
    const paper = byId[r.id].paper.id;
    if (!groups.has(paper)) groups.set(paper, []);
    groups.get(paper).push(r);
  }
  for (const rows of groups.values()) {
    s.queue.push({
      id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join(""),
      day: studyDay(),
      rows,
    });
  }
  pending(s);
  flushGrades(s);
}
function live(s, key, ref, single = false) {
  return s.f.onSnapshot(
    ref,
    (snap) => {
      if (shared !== s || s.auth.currentUser?.uid !== s.uid) return;
      s[key] = single
        ? snap.data() || s.store.base
        : snap.docs
            .map((d) => ({ ...d.data(), ref: d.ref }))
            .sort(
              (a, b) =>
                (b.updatedAt || b.createdAt)?.seconds -
                (a.updatedAt || a.createdAt)?.seconds,
            );
      renderStudy(s, key);
    },
    () => {
      if (shared === s) {
        s.error = true;
        renderStudy(s, key === "messages" ? key : undefined);
      }
    },
  );
}
function publicFeed(s) {
  if (!s?.store) return;
  const key =
    page === 8
      ? communityTab
        ? "communityPosts"
        : "studyGroups"
      : page === 4 && statTab === 2 && !s.local
        ? "leaderboard"
        : "";
  if (s.feed === key) return;
  s.stopFeed?.();
  s.stopThread?.();
  s.thread = null;
  s.feed = key;
  if (!key) return;
  const { f, db } = s;
  s[key] = null;
  s.stopFeed = live(
    s,
    key,
    f.query(
      f.collection(db, key),
      f.where(
        key === "leaderboard" ? "publicVisible" : "published",
        "==",
        true,
      ),
    ),
  );
}
async function connectShared(auth, instance, force = false) {
  const uid = auth.currentUser?.uid;
  if (!force && uid && shared?.uid === uid) return;
  const old = shared;
  old?.stops.forEach((stop) => stop());
  old?.stopFeed?.();
  old?.stopThread?.();
  shared = null;
  try {
    if (uid) sessionStorage.setItem("study-active", "1");
    else sessionStorage.removeItem("study-active");
  } catch {}
  if (old) {
    $("#studySettings")?.replaceChildren();
    $("#studyStatus")?.replaceChildren();
  }
  if (old && old.uid !== uid) {
    stopSync();
    modal.close();
    if (page !== 9) go(0);
  }
  if (!uid) {
    $("#studySettings")?.replaceChildren();
    $("#studyStatus")?.replaceChildren();
    return;
  }
  const s = (shared = {
    uid,
    auth,
    instance,
    drafts: old?.uid === uid ? old.drafts : [],
    local: old?.uid === uid && old.local,
    stops: [],
    queue: [],
    queueKey: "study-pending-" + uid,
  });
  try {
    s.queue = JSON.parse(sessionStorage.getItem(s.queueKey) || "[]");
    if (!Array.isArray(s.queue)) s.queue = [];
  } catch {}
  if (old?.uid === uid) s.queue = old.queue.slice();
  if ([2, 3, 4, 8, 13].includes(page)) go(page);
  renderStudy(s);
  try {
    const f =
      await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");
    if (shared !== s || auth.currentUser?.uid !== uid) return;
    s.f = f;
    s.db = f.getFirestore(instance, webDatabase);
    s.store = studyStore(f, s.db, uid);
    const user = s.store.user;
    s.stops.push(live(s, "profile", user, true));
    for (const key of ["mistakes", "bookmarks", "voiceNotes", "sessions"])
      s.stops.push(live(s, key, f.collection(user, key)));
    publicFeed(s);
    flushGrades(s);
  } catch {
    s.error = true;
    renderStudy(s);
  }
}
function restoreStudy() {
  function resume() {
    try {
      if (navigator.onLine && sessionStorage.getItem("study-active"))
        (accountClient ??= openAccount()).catch(() => {
          accountClient = null;
        });
    } catch {}
  }
  resume();
  function networkChanged() {
    const s = shared;
    if (!s) {
      if (page === 9) accountPanel();
      else resume();
      return;
    }
    if (navigator.onLine) flushGrades(s);
    if (page === 8 && s.thread) renderStudy(s, "messages");
    else renderStudy(s);
  }
  window.addEventListener("offline", networkChanged);
  window.addEventListener("online", networkChanged);
}
function studySwitcher() {
  return (
    '<div class="pair studySwitch">' +
    sharedButton(
      shared.local ? "查看 App 同步紀錄" : "查看本機紀錄",
      "switch",
    ) +
    '<small id="studyStatus" role="status"></small></div>'
  );
}
function studyPage() {
  const s = shared;
  if (!s) return;
  publicFeed(s);
  if ([2, 3, 4, 13].includes(page)) {
    if (!s.local) {
      main.innerHTML =
        hiddenTitle() +
        (page === 4
          ? chips(
              "stats",
              ["學習統計", "進度徽章", "排行榜"],
              statTab,
              "segments",
            )
          : chips(
              "review",
              ["錯題", "收藏", "筆記"],
              [2, 3, 13].indexOf(page),
              "segments",
            )) +
        studySwitcher() +
        (page === 2 || page === 3
          ? '<input type="search" id="studyFilter" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="搜尋同步紀錄" placeholder="搜尋科目、考卷、題目或筆記">' +
            (page === 2
              ? '<select id="studyResolved" aria-label="複習狀態"><option>全部錯題</option><option>待複習</option><option>已掌握</option><option>今日到期</option></select><select aria-label="排序" id="studyOrder"><option>記憶曲線</option><option>複習次數</option><option>最新</option></select>'
              : "")
          : "") +
        '<div id="studyList"></div>';
      if ($("#studyFilter"))
        bindSearch($("#studyFilter"), () => renderStudy(s));
      if ($("#studyOrder")) $("#studyOrder").onchange = () => renderStudy(s);
      if ($("#studyResolved"))
        $("#studyResolved").onchange = () => renderStudy(s);
    } else main.insertAdjacentHTML("afterbegin", studySwitcher());
  }
  if (page === 8) {
    const group = !communityTab;
    main.innerHTML =
      hiddenTitle() +
      chips("community", ["讀書群", "討論區"], communityTab, "segments") +
      `<div class="studyLayout"><section class="card"><h2>${group ? "建立公開讀書群" : "發起討論"}</h2><p id="byline"></p>
 <select id="studySubject" aria-label="科目">${[...names, "備考心法"].map((x) => "<option>" + x + "</option>").join("")}</select>
 <input id="studyTitle" aria-label="標題" autocomplete="off" enterkeyhint="done" placeholder="${group ? "群組名稱" : "討論標題"}" maxlength="${group ? 30 : 120}">
 <textarea id="studyContent" aria-label="內容" placeholder="${group ? "讀書計畫" : "分享問題或心得"}" maxlength="${group ? 300 : 3000}"></textarea>
 ${sharedButton(group ? "建立群組" : "公開發文", "publish")}<div id="studyStatus" role="status"></div></section>
 <div><input type="search" id="studySearch" enterkeyhint="search" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="搜尋" placeholder="搜尋科目、內容或邀請碼">${forumOptions(group)}<div id="studyList"></div></div></div>`;
    bindDraft(s.drafts, ["studyTitle", "studySubject", "studyContent"]);
    $("#forumSubject").onchange = $("#forumFilter").onchange = () =>
      renderStudy(s);
    bindSearch($("#studySearch"), () => renderStudy(s));
  }
  renderStudy(s);
}
function studyStats(s) {
  const p = s.profile;
  if (statTab === 2)
    return studyCards(
      s.leaderboard?.slice().sort((a, b) => b.xpPoints - a.xpPoints),
      (r, i) =>
        `<div class="line"><b>${i + 1}　${esc(r.displayName)}</b><span>${esc(r.xpPoints)} XP</span></div><small>${esc(r.totalSolved)} 題 · 正確率 ${esc(r.accuracyPercent)}% · 連續 ${esc(r.streakDays)} 天</small>`,
    );
  if (!p) return studyLoading();
  if (statTab === 1) {
    const labels = {
      first_drill: "首次練習",
      streak_3: "連續 3 天",
      streak_7: "連續 7 天",
      solved_50: "累計 50 題",
      solved_100: "累計 100 題",
      accuracy_85: "正確率 85%",
      mistake_crusher: "錯題剋星",
      community_helper: "社群助手",
    };
    return studyCards(
      p.unlockedBadges,
      (k) =>
        icon("trophy") + " " + esc(Object.hasOwn(labels, k) ? labels[k] : k),
    );
  }
  if (!s.sessions || !s.mistakes) return studyLoading();
  return (
    studyMetrics(s) +
    `<section class="card"><h2>${esc(p.displayName)} · ${esc(p.xpPoints)} XP</h2><p>累計 ${esc(p.totalSolved)} 題 · 答對 ${esc(p.totalCorrect)} 題 · 連續 ${esc(p.streakDays)} 天</p>每日目標 ${esc(p.dailyGoal)} 題</section><h2>練習紀錄</h2>` +
    studyCards(
      s.sessions,
      (r) =>
        `<small>${esc(r.dateKey)} · ${esc(r.subject)}</small><h3>${esc(r.examTitle)}</h3>答對 ${esc(r.correctCount)} / ${esc(r.totalQuestions)} 題${r.durationSeconds ? " · " + esc(r.durationSeconds) + " 秒" : ""}`,
    )
  );
}
function studyLoading() {
  const text = !navigator.onLine
    ? "目前離線，連線後才能取得同步資料。"
    : shared?.error
      ? "未能載入資料，請重試同步。"
      : "正在載入同步資料…";
  return `<p class="card" role="status">${text}</p>`;
}
function studyCards(rows, draw, empty = "目前沒有紀錄") {
  if (!rows) return studyLoading();
  if (!rows.length) return `<p class="card" role="status">${esc(empty)}</p>`;
  return rows
    .map((r, i) => '<article class="card">' + draw(r, i) + "</article>")
    .join("");
}
function studyReview(s) {
  if (page === 13) {
    if (!s.mistakes || !s.bookmarks) return studyLoading();
    const notes = [...s.mistakes, ...s.bookmarks].filter(
      (r) => r.note || r.personalNote,
    );
    return (
      "<h2>文字筆記</h2>" +
      studyCards(
        notes,
        (r) =>
          `<b>${esc(r.examTitle)} · 第 ${esc(r.questionNumber)} 題</b><p>${esc(r.note || r.personalNote)}</p>${sharedButton("編輯", "note", r.ref.path)}`,
      ) +
      "<h2>語音筆記</h2><small>音檔只保留在原錄製裝置</small>" +
      sharedButton("新增語音筆記", "voice") +
      studyCards(
        s.voiceNotes,
        (r) =>
          `<h3>${esc(r.title)}</h3>${esc(r.examTitle)} · ${esc(r.questionLabel)} · ${esc(r.durationSeconds)} 秒<p>${esc(r.memoText)}</p>${r.localFileName === "web_" + r.ref.id ? sharedButton("播放", "playVoice", r.ref.id) + sharedButton("刪除", "deleteVoice", r.ref.id) : ""}${sharedButton("編輯文字", "memo", r.ref.id)}`,
      )
    );
  }
  const wrong = page === 2;
  const term = $("#studyFilter").value.trim().toLowerCase(),
    status = $("#studyResolved")?.selectedIndex;
  const rows = (wrong ? s.mistakes : s.bookmarks)?.filter(
    (r) =>
      (!status ||
        (status === 3
          ? !r.resolved && dueIn(r) <= 0
          : r.resolved === (status === 2))) &&
      [
        r.examTitle,
        r.questionText,
        r.subject,
        r.conceptTag,
        r.personalNote,
        r.note,
        r.folderTag,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  if (wrong && rows) {
    const order = $("#studyOrder").selectedIndex;
    if (order === 0)
      rows.sort(
        (a, b) =>
          Number(a.resolved) - Number(b.resolved) || dueIn(a) - dueIn(b),
      );
    if (order === 1) rows.sort((a, b) => b.reviewCount - a.reviewCount);
  }
  return (
    (wrong ? reviewSummary(s) : "") +
    studyCards(
      rows,
      (r) => {
        const q = byId[r.examId + "-" + r.questionNumber],
          id = r.ref.path;
        return `<small>${esc(r.examTitle)} · 第 ${esc(r.questionNumber)} 題</small><h3>${esc(wrong ? (r.resolved ? "已掌握" : "待複習") : r.folderTag)}</h3>
 ${q ? questionContent(q, "review") : "<p>" + esc(r.questionText) + "</p>"}
 <details><summary>查看答案與解析</summary>${wrong ? "作答 " + esc(r.userAnswer) + " · " : ""}參考答案 ${esc(r.correctAnswer)}<p>${esc(r.officialExplanation)}</p>${q ? optionParagraphs(q) : ""}</details>
 ${wrong ? analysisPanel(r) + memoryButtons(r) : ""}
 <p>${esc(r.personalNote || r.note || "")}</p><div class="studyActions">${q ? sharedButton("重練", "practice", id) + sharedButton("錄音", "voice", id) : ""}${sharedButton("編輯筆記", "note", id)}${wrong ? sharedButton(r.resolved ? "重新複習" : "已掌握", "resolve", id) : sharedButton("取消收藏", "remove", id)}${wrong ? (q ? sharedButton(studyMark(q) ? "已收藏" : "加入收藏", "reviewMark", id) : "") + sharedButton("刪除錯題", "removeWrong", id) : sharedButton("分類", "folder", id)}</div>`;
      },
      term || status
        ? "沒有符合條件的紀錄，請調整搜尋或複習狀態。"
        : wrong
          ? "還沒有同步錯題。答錯後會自動加入。"
          : "尚未收藏題目。作答時點選書籤即可收藏。",
    )
  );
}
function studyCommunity(s) {
  const group = !communityTab,
    term = $("#studySearch").value.trim().toLowerCase();
  return studyCards(
    forumFilter(s, s[s.feed])?.filter((r) =>
      [
        r.name,
        r.subject,
        r.title,
        r.content,
        r.description,
        r.inviteCode,
        r.examTag,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    ),
    (r) => {
      const id = r.ref.id,
        member = group && Object.hasOwn(r.members, s.uid);
      let actions = sharedButton(group ? "群組訊息" : "查看回覆", "thread", id);
      if (group && !member)
        actions =
          r.isOpen && Object.keys(r.members).length < r.maxMembers
            ? sharedButton("加入群組", "join", id)
            : "暫停加入";
      if (member && r.creatorId !== s.uid)
        actions += sharedButton("退出群組", "leave", id);
      return `<small>${esc(r.subject)} · ${esc(group ? r.creatorName : r.authorName)} · ${group ? Object.keys(r.members).length + " / " + esc(r.maxMembers) + " 人" : esc(r.repliesCount) + " 則回覆"}</small><h2>${esc(group ? r.name : r.title)}</h2><p>${esc(group ? r.description : r.content)}</p><p>${esc(r.announcement || "")}</p><div class="studyActions">${actions}${sharedButton(starredPost(s, r) ? (group ? "取消置頂" : "取消收藏") : group ? "置頂" : "收藏", "savePost", id)}${groupTools(s, r, member)}${group ? "" : advisorButton("AI 討論解析", "post", id)}</div>`;
    },
    term || $("#forumSubject").value || $("#forumFilter").value
      ? "找不到符合條件的內容，請調整搜尋或篩選。"
      : group
        ? "目前沒有公開讀書群。"
        : "目前沒有公開討論。",
  );
}
function replyStatus(s) {
  if (shared !== s) return;
  const reply = $('dialog [data-study="reply"]');
  if (reply) {
    reply.disabled = !navigator.onLine || !!s.replying;
    $("#replyStatus").textContent = !navigator.onLine
      ? "目前離線，請連線後再送出回覆。"
      : s.replying
        ? "回覆送出中…"
        : "";
  }
}
function renderStudy(s, key) {
  if (shared !== s) return;
  studyStatus(s);
  if (key === "messages") {
    const target = $("#studyMessages");
    replyStatus(s);
    if (target)
      target.innerHTML = studyCards(
        s.messages,
        (r) =>
          "<b>" +
          esc(r.authorName) +
          "</b><p>" +
          esc(r.content) +
          "</p>" +
          messageTools(s, r) +
          (!communityTab
            ? advisorButton("AI 訊息解析", "message", r.ref.id)
            : ""),
      );
    return;
  }
  const p = s.profile;
  if (page === 9 && $("#studySettings") && p) {
    $("#studySettings").innerHTML =
      `<hr><h3>App 同步 · ${esc(p.displayName)}</h3><p>登入後自動同步新作答與收藏。本機舊紀錄與網頁備份分開保留。</p>${sharedButton("修改暱稱", "nickname")}${sharedButton("每日目標 " + p.dailyGoal + " 題", "goal")}${sharedButton(p.publicLeaderboard ? "退出排行榜" : "公開暱稱與排行", "rank")}`;
  }
  if (page === 0 && p && s.sessions && s.mistakes && $(".overview")) {
    const day = studyDay();
    const today = s.sessions.reduce(
      (n, r) => n + (r.dateKey === day ? r.totalQuestions : 0),
      0,
    );
    const nums = document.querySelectorAll(".overview .metrics b");
    if (nums.length === 3) nums[1].textContent = p.streakDays;
    nums[nums.length - 1].textContent = today + "/" + p.dailyGoal;
    $(".overview .bar div").style.width =
      Math.min(100, (today * 100) / p.dailyGoal) + "%";
    $(".overview .pair button:last-child").innerHTML =
      icon("zap") +
      "弱項（" +
      s.mistakes.filter((r) => !r.resolved).length +
      "）";
  }
  if (page === 5 && key === "bookmarks") updateStudyStar();
  if (!$("#studyList")) return;
  if (key && page === 8 && key !== s.feed && key !== "profile") return;
  if (key && page === 2 && key !== "mistakes" && key !== "bookmarks") return;
  if (key && page === 3 && key !== "bookmarks") return;
  if (page === 8) {
    $("#byline").textContent = p
      ? "以「" + p.displayName + "」公開發布"
      : s.error || !navigator.onLine
        ? "帳號尚未就緒，暫時無法發布。"
        : "正在讀取暱稱…";
    if (
      s.thread &&
      s[s.feed] &&
      !s[s.feed].some(
        (r) =>
          r.ref.id === s.thread &&
          (communityTab || Object.hasOwn(r.members, s.uid)),
      )
    )
      modal.close();
  }
  const list = $("#studyList");
  list.innerHTML =
    page === 8
      ? studyCommunity(s)
      : page === 4
        ? studyStats(s)
        : studyReview(s);
  const input = $("#studyFilter") || $("#studySearch");
  const filters = Array.from(
    main.querySelectorAll("#studyResolved,#forumSubject,#forumFilter"),
  );
  const empty = list.querySelector(":scope > p[role=status]");
  const loaded = page === 8 ? s[s.feed] : page === 2 ? s.mistakes : s.bookmarks;
  if (
    empty &&
    input &&
    loaded &&
    (input.value.trim() || filters.some((el) => el.selectedIndex))
  ) {
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "outline wide";
    reset.textContent = "清除篩選";
    reset.onclick = () => {
      for (const select of filters) select.selectedIndex = 0;
      if (input.value) {
        input.value = "";
        input.dispatchEvent(new Event("input"));
      } else renderStudy(s);
      input.focus();
    };
    empty.append(reset);
  }
}
function studyMark(q) {
  return shared?.bookmarks?.find((r) => r.ref.id === shared.store.key(q, true));
}
function updateStudyStar() {
  const b = $(".quiz .line button:last-child");
  if (!b || !run) return;
  const on = !!studyMark(current());
  b.classList.toggle("on", on);
  b.setAttribute("aria-pressed", String(on));
  b.innerHTML = icon("bookmark") + (on ? "已收藏" : "收藏");
}
async function changeStudyMark(q, button) {
  if (!shared.bookmarks) return alert("收藏尚在載入，請稍後再試。");
  const old = studyMark(q);
  if (old?.note && !confirm("取消收藏也會刪除 App 收藏筆記，確定繼續？"))
    return;
  button.disabled = true;
  try {
    await shared.store.bookmark(q, !old, undefined, old?.note);
  } catch {
    alert("收藏未同步，請重新確認連線與筆記。");
  } finally {
    button.disabled = false;
  }
}
function openThread(s, r, group) {
  const { f } = s;
  popup(
    esc(group ? r.name : r.title),
    `${group ? advisorButton("AI 群組摘要", "group", r.ref.id) + sharedButton("抽題至草稿", "groupQuiz", r.ref.id) : ""}<div id="studyMessages">讀取中…</div><label>以 ${esc(s.profile.displayName)} 回覆<textarea id="studyReply" maxlength="${group ? 1000 : 1500}"></textarea></label>${sharedButton("送出", "reply", r.ref.id)}<small id="replyStatus" role="status"></small>`,
  );
  s.thread = r.ref.id;
  renderStudy(s, "messages");
  s.stopThread = live(
    s,
    "messages",
    f.query(
      f.collection(r.ref, group ? "messages" : "replies"),
      f.where("published", "==", true),
    ),
  );
  modal.addEventListener(
    "close",
    () => {
      s.stopThread();
      s.thread = null;
      s.messages = null;
      modal.replaceChildren();
    },
    { once: true },
  );
}
if (typeof document !== "undefined")
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-study]"),
      s = shared;
    if (!s || !b || b.disabled || s.auth.currentUser?.uid !== s.uid) return;
    const { study: action, key } = b.dataset;
    if (action === "retry") {
      if (!s.error && s.failed) return flushGrades(s);
      return connectShared(s.auth, s.instance, true);
    }
    if (action === "switch") {
      s.local = !s.local;
      return go(page);
    }
    const { store: t, profile: p } = s;
    if (!p) return alert("正在讀取帳號，請稍後再試。");
    const r = [...(s.mistakes || []), ...(s.bookmarks || [])].find(
      (x) => x.ref.path === key,
    );
    const entry = s[s.feed]?.find((x) => x.ref.id === key),
      group = !communityTab;
    b.disabled = true;
    try {
      switch (action) {
        case "voice":
          return voiceDialog(
            s,
            r ? byId[r.examId + "-" + r.questionNumber] : null,
          );
        case "playVoice":
        case "deleteVoice":
        case "memo": {
          const voice = s.voiceNotes.find((v) => v.ref.id === key);
          if (action === "playVoice") return await playVoice(s, voice);
          if (action === "memo") {
            const note = prompt("文字筆記（最多 2000 字）", voice.memoText);
            if (note !== null && note.length <= 2000)
              await t.edit(voice, "memoText", note);
          } else if (confirm("確定刪除此語音筆記和這個瀏覽器中的錄音？")) {
            await s.f.deleteDoc(voice.ref);
            await recordingStore(voice.ref.path, null);
          }
          break;
        }
        case "drill":
          return start(
            s.mistakes
              .filter((x) => !x.resolved && dueIn(x) <= 0)
              .sort((a, b) => dueIn(a) - dueIn(b))
              .map((x) => byId[x.examId + "-" + x.questionNumber])
              .filter(Boolean)
              .slice(0, 15),
            "今日到期",
          );
        case "dueOnly":
          $("#studyResolved").selectedIndex = 3;
          return renderStudy(s);
        case "remember":
        case "forgot":
          return await advanceReview(s, r, action === "remember");
        case "reviewMark":
          return await changeStudyMark(
            byId[r.examId + "-" + r.questionNumber],
            b,
          );
        case "removeWrong":
          if (confirm("刪除這筆同步錯題、解析與筆記？無法復原。"))
            await s.f.deleteDoc(r.ref);
          break;
        case "folder": {
          const folder = prompt("收藏分類（最多 40 字）", r.folderTag)?.trim();
          if (folder && folder.length <= 40)
            await t.edit(r, "folderTag", folder);
          break;
        }
        case "resolve":
          await t.edit(r, "resolved", !r.resolved);
          rememberStage(r, r.resolved ? 0 : 5, r.reviewCount, !r.resolved);
          if (shared === s) renderStudy(s, "mistakes");
          if (
            !r.resolved &&
            s.mistakes.filter((x) => x.resolved || x.ref.path === key).length >=
              3
          )
            await t.preferences({}, "mistake_crusher");
          break;
        case "practice":
          return start([byId[r.examId + "-" + r.questionNumber]], "同步重練");
        case "remove":
          if (confirm("確定從 App 與網頁移除此收藏及其筆記？"))
            await s.f.deleteDoc(r.ref);
          break;
        case "saveNote": {
          const q = all[Number(key)],
            note = b.previousElementSibling.querySelector("textarea").value,
            old = studyMark(q);
          if (!s.bookmarks || !note.trim() || note.length > 2000)
            return alert("請等收藏載入後，輸入 1 至 2000 字。");
          if (
            confirm(
              old
                ? "將目前筆記寫入 App，取代原收藏筆記？"
                : "加入 App 收藏並同步這則筆記？",
            )
          ) {
            await t.bookmark(q, true, note, old?.note);
            b.textContent = "已存入 App 收藏";
          }
          break;
        }
        case "note": {
          const field =
            r.ref.parent.id === "mistakes" ? "personalNote" : "note";
          const note = prompt("同步筆記（最多 2000 字）", r[field] || "");
          if (note !== null && note.length <= 2000)
            await t.edit(r, field, note);
          if (note?.length > 2000) alert("筆記超過 2000 字，未儲存。");
          break;
        }
        case "nickname": {
          const displayName = prompt(
            "App 與網頁共用的公開暱稱（最多 60 字）",
            p.displayName,
          )?.trim();
          if (displayName && displayName.length <= 60)
            await t.preferences({ displayName });
          break;
        }
        case "goal": {
          const dailyGoal = Number(
            prompt("App 每日目標（5 至 200 題）", p.dailyGoal),
          );
          if (Number.isInteger(dailyGoal) && dailyGoal >= 5 && dailyGoal <= 200)
            await t.preferences({ dailyGoal });
          break;
        }
        case "rank":
          if (
            p.publicLeaderboard ||
            confirm(
              "公開「" +
                p.displayName +
                "」的積分、作答數、正確率、連續天數及徽章數？",
            )
          )
            await t.preferences({ publicLeaderboard: !p.publicLeaderboard });
          break;
        case "publish": {
          const a = $("#studyTitle"),
            c = $("#studyContent");
          if (
            a.value.trim().length < 2 ||
            (!group && c.value.trim().length < 2)
          )
            return alert("標題與討論內容須至少兩字。");
          const draft = s.drafts[communityTab],
            tab = communityTab;
          s.publishing = true;
          try {
            await t.publish(
              group,
              p.displayName,
              $("#studySubject").value,
              a.value.trim(),
              c.value.trim(),
            );
            if (s.drafts[tab] === draft) {
              delete s.drafts[tab];
              if (shared === s && page === 8 && communityTab === tab)
                $("#studyTitle").value = $("#studyContent").value = "";
            }
          } finally {
            s.publishing = false;
          }
          if (!group) t.preferences({}, "community_helper").catch(() => {});
          break;
        }
        case "thread":
          return openThread(s, entry, group);
        case "reply": {
          const c = $("#studyReply");
          const text = c.value;
          if (!text.trim()) {
            $("#replyStatus").textContent = "請先輸入回覆內容。";
            c.focus();
            return;
          }
          s.replying = true;
          replyStatus(s);
          try {
            await t.reply(entry.ref, group, p.displayName, text.trim());
            if (c.value === text) c.value = "";
          } finally {
            s.replying = false;
            replyStatus(s);
          }
          break;
        }
        case "join":
        case "leave":
          if (
            confirm(
              (action === "join" ? "以「" + p.displayName + "」加入" : "退出") +
                "「" +
                entry.name +
                "」？",
            )
          )
            await t.membership(entry.ref, p.displayName, action === "join");
          break;
        default:
          await communityAction(s, action, entry, key);
      }
    } catch {
      if (shared === s) alert("未能儲存，請確認連線與最新資料後再試。");
    } finally {
      b.disabled = action === "reply" && !navigator.onLine;
      if (action === "publish") studyStatus(s);
    }
  });
