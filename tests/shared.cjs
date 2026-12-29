// NODE_PATH pointing to firebase 11 and @firebase/rules-unit-testing 4.
// Run against a local demo-study emulator started with the Android firestore.rules.
const assert = require("node:assert/strict"),
  f = require("firebase/firestore"),
  {
    initializeTestEnvironment,
    assertFails,
  } = require("@firebase/rules-unit-testing"),
  store = require("../docs/shared.js");
global.crypto ??= require("node:crypto").webcrypto;
(async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-study",
    firestore: { host: "127.0.0.1", port: 8794 },
  });
  try {
    const uid = "student" + Date.now(),
      db = env.authenticatedContext(uid).firestore(),
      other = env.authenticatedContext("peer").firestore();
    const s = store(f, db, uid),
      peer = store(f, other, "peer");
    const q = {
      paper: { name: "學測", id: "ceec_115_chinese", year: "115", sub: "國綜" },
      n: 1,
      s: "題",
      a: "B",
    };
    const grade = (id, ok) =>
      s.grades(id, [{ q, ok, answer: ok ? "B" : "A" }], "2026-06-01");
    await grade("first", false);
    await grade("first", false);
    const mistake = f.doc(s.user, "mistakes", "ceec_115_chinese_q1");
    await f.updateDoc(mistake, { personalNote: "手機筆記" });
    const original = { ...(await f.getDoc(mistake)).data(), ref: mistake };
    const analysis = { aiAnalysis: "【正解解析】選 B", conceptTag: "詞義" };
    await s.analysis(original, analysis);
    await assert.rejects(
      s.analysis(original, { ...analysis, aiAnalysis: "覆蓋" }),
      /conflict/,
    );
    const reopened = env.authenticatedContext(uid).firestore();
    const restored = (
      await f.getDocFromServer(f.doc(reopened, mistake.path))
    ).data();
    assert.equal(restored.aiAnalysis, analysis.aiAnalysis);
    assert.equal(restored.conceptTag, "詞義");
    await assertFails(f.updateDoc(f.doc(other, mistake.path), analysis));
    await s.savePhoto(
      {
        ...analysis,
        detectedSubject: "國綜",
        recognizedQuestion: "題目",
        suggestedAnswer: "B",
      },
      "筆記",
      "photo_1234",
    );
    assert.equal(
      (
        await f.getDoc(f.doc(reopened, s.user.path + "/mistakes/photo_1234_q1"))
      ).data().personalNote,
      "筆記",
    );
    await grade("again", true);
    const row = (await f.getDoc(mistake)).data();
    assert.equal(row.personalNote, "手機筆記");
    assert.equal(row.resolved, true);
    assert.equal((await f.getDoc(s.user)).data().totalSolved, 2);
    await assertFails(f.getDoc(f.doc(other, mistake.path)));
    await assertFails(f.getDoc(f.doc(other, "leaderboard", uid)));
    await s.preferences({ publicLeaderboard: true });
    assert.equal(
      (await f.getDoc(f.doc(other, "leaderboard", uid))).data().xpPoints,
      20,
    );
    await s.bookmark(q, true, "保留");
    await assert.rejects(s.bookmark(q, true, "覆蓋"), /conflict/);
    const post = await s.publish(false, "匿名", "英文", "求解", "題目");
    await peer.reply(f.doc(other, post.path), false, "同學", "回答");
    assert.equal((await f.getDoc(post)).data().repliesCount, 1);
    const group = await s.publish(true, "匿名", "英文", "讀書", "一起讀書"),
      ref = f.doc(other, group.path);
    await assertFails(peer.reply(ref, true, "同學", "未加入"));
    await peer.membership(ref, "同學", true);
    await peer.reply(ref, true, "同學", "早安");
    await peer.membership(ref, "同學", false);
    console.log("Shared Android rules and transactions OK");
  } finally {
    await env.cleanup();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
