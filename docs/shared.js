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
  if (!box && retry) {
    main.insertAdjacentHTML(
      "afterbegin",
      '<div id="studyStatus" role="status"></div>',
    );
    box = $("#studyStatus");
  }
  if (box)
    box.innerHTML = retry
      ? "同步中斷，請檢查網路。" + sharedButton("重試", "retry")
      : s.busy
        ? "正在同步作答…"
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
  if (s.busy || !s.store || shared !== s) return;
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
        studyStatus(s);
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
  if (!force && shared?.uid === uid) return;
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
    stops: [],
    queue: [],
    queueKey: "study-pending-" + uid,
  });
  try {
    s.queue = JSON.parse(sessionStorage.getItem(s.queueKey) || "[]");
    if (!Array.isArray(s.queue)) s.queue = [];
  } catch {}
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
    studyStatus(s);
  }
}
function restoreStudy() {
  try {
    if (sessionStorage.getItem("study-active"))
      (accountClient ??= openAccount()).catch(() => {
        accountClient = null;
      });
  } catch {}
  window.addEventListener("online", () => {
    if (shared) flushGrades(shared);
  });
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
          ? '<input type="search" id="studyFilter" aria-label="搜尋同步紀錄" placeholder="搜尋科目、考卷、題目或筆記">' +
            (page === 2
              ? '<select id="studyResolved" aria-label="複習狀態"><option>全部錯題</option><option>待複習</option><option>已掌握</option></select>'
              : "")
          : "") +
        '<div id="studyList"></div>';
      if ($("#studyFilter")) $("#studyFilter").oninput = () => renderStudy(s);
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
 <input id="studyTitle" aria-label="標題" placeholder="${group ? "群組名稱" : "討論標題"}" maxlength="${group ? 30 : 120}">
 <textarea id="studyContent" aria-label="內容" placeholder="${group ? "讀書計畫" : "分享問題或心得"}" maxlength="${group ? 300 : 3000}"></textarea>
 ${sharedButton(group ? "建立群組" : "公開發文", "publish")}<div id="studyStatus" role="status"></div></section>
 <div><input type="search" id="studySearch" aria-label="搜尋" placeholder="搜尋科目、內容或邀請碼"><div id="studyList"></div></div></div>`;
    $("#studySearch").oninput = () => renderStudy(s);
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
  if (!p) return "讀取中…";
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
  return (
    `<section class="card"><h2>${esc(p.displayName)} · ${esc(p.xpPoints)} XP</h2><p>累計 ${esc(p.totalSolved)} 題 · 答對 ${esc(p.totalCorrect)} 題 · 連續 ${esc(p.streakDays)} 天</p>每日目標 ${esc(p.dailyGoal)} 題</section><h2>練習紀錄</h2>` +
    studyCards(
      s.sessions,
      (r) =>
        `<small>${esc(r.dateKey)} · ${esc(r.subject)}</small><h3>${esc(r.examTitle)}</h3>答對 ${esc(r.correctCount)} / ${esc(r.totalQuestions)} 題${r.durationSeconds ? " · " + esc(r.durationSeconds) + " 秒" : ""}`,
    )
  );
}
function studyCards(rows, draw) {
  if (!rows) return "讀取中…";
  if (!rows.length) return '<p class="card">目前沒有紀錄</p>';
  return rows
    .map((r, i) => '<article class="card">' + draw(r, i) + "</article>")
    .join("");
}
function studyReview(s) {
  if (page === 13) {
    const notes = [...(s.mistakes || []), ...(s.bookmarks || [])].filter(
      (r) => r.note || r.personalNote,
    );
    return (
      "<h2>文字筆記</h2>" +
      studyCards(
        notes,
        (r) =>
          `<b>${esc(r.examTitle)} · 第 ${esc(r.questionNumber)} 題</b><p>${esc(r.note || r.personalNote)}</p>${sharedButton("編輯", "note", r.ref.path)}`,
      ) +
      "<h2>語音筆記</h2><small>音檔保留在錄製的手機上</small>" +
      studyCards(
        s.voiceNotes,
        (r) =>
          `<h3>${esc(r.title)}</h3>${esc(r.examTitle)} · ${esc(r.questionLabel)} · ${esc(r.durationSeconds)} 秒<p>${esc(r.memoText)}</p>`,
      )
    );
  }
  const wrong = page === 2;
  const term = $("#studyFilter").value.trim().toLowerCase(),
    status = $("#studyResolved")?.selectedIndex;
  const rows = (wrong ? s.mistakes : s.bookmarks)?.filter(
    (r) =>
      (!status || r.resolved === (status === 2)) &&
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
  return studyCards(rows, (r) => {
    const q = byId[r.examId + "-" + r.questionNumber],
      id = r.ref.path;
    return `<small>${esc(r.examTitle)} · 第 ${esc(r.questionNumber)} 題</small><h3>${esc(wrong ? (r.resolved ? "已掌握" : "待複習") : r.folderTag)}</h3>
 ${q ? questionContent(q, "review") : "<p>" + esc(r.questionText) + "</p>"}
 <details><summary>查看答案與解析</summary>${wrong ? "作答 " + esc(r.userAnswer) + " · " : ""}參考答案 ${esc(r.correctAnswer)}<p>${esc(r.officialExplanation)}</p><p>${esc(r.aiAnalysis || "")}</p></details>
 <p>${esc(r.personalNote || r.note || "")}</p>${q ? sharedButton("重練", "practice", id) : ""}${sharedButton("編輯筆記", "note", id)}${wrong ? sharedButton(r.resolved ? "重新複習" : "已掌握", "resolve", id) : sharedButton("取消收藏", "remove", id)}`;
  });
}
function studyCommunity(s) {
  const group = !communityTab,
    term = $("#studySearch").value.trim().toLowerCase();
  return studyCards(
    s[s.feed]?.filter((r) =>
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
      return `<small>${esc(r.subject)} · ${esc(group ? r.creatorName : r.authorName)} · ${group ? Object.keys(r.members).length + " / " + esc(r.maxMembers) + " 人" : esc(r.repliesCount) + " 則回覆"}</small><h2>${esc(group ? r.name : r.title)}</h2><p>${esc(group ? r.description : r.content)}</p><p>${esc(r.announcement || "")}</p>${actions}`;
    },
  );
}
function renderStudy(s, key) {
  if (shared !== s) return;
  studyStatus(s);
  if (key === "messages") {
    const target = $("#studyMessages");
    if (target)
      target.innerHTML = studyCards(
        s.messages,
        (r) => "<b>" + esc(r.authorName) + "</b><p>" + esc(r.content) + "</p>",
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
  if (key && page === 2 && key !== "mistakes") return;
  if (key && page === 3 && key !== "bookmarks") return;
  if (page === 8) {
    $("#byline").textContent = p
      ? "以「" + p.displayName + "」公開發布"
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
  $("#studyList").innerHTML =
    page === 8
      ? studyCommunity(s)
      : page === 4
        ? studyStats(s)
        : studyReview(s);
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
    `<div id="studyMessages">讀取中…</div><label>以 ${esc(s.profile.displayName)} 回覆<textarea id="studyReply" maxlength="${group ? 1000 : 1500}"></textarea></label>${sharedButton("送出", "reply", r.ref.id)}`,
  );
  s.thread = r.ref.id;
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
    if (action === "retry") return connectShared(s.auth, s.instance, true);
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
        case "resolve":
          await t.edit(r, "resolved", !r.resolved);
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
          await t.publish(
            group,
            p.displayName,
            $("#studySubject").value,
            a.value.trim(),
            c.value.trim(),
          );
          a.value = c.value = "";
          if (!group) t.preferences({}, "community_helper").catch(() => {});
          break;
        }
        case "thread":
          return openThread(s, entry, group);
        case "reply": {
          const c = $("#studyReply");
          if (c.value.trim()) {
            await t.reply(entry.ref, group, p.displayName, c.value.trim());
            c.value = "";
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
      }
    } catch {
      if (shared === s) alert("未能儲存，請確認連線與最新資料後再試。");
    } finally {
      b.disabled = false;
    }
  });
