// One opt-in session per tab. Never silently replace a different revision.
const webDatabase = "ai-studio-android-9efa57f9-645b-4859-acb5-fe103f484183";
let syncSession, syncTimer;
function stopSync() {
  clearTimeout(syncTimer);
  syncSession = null;
}
function syncStatus(msg) {
  const label = $("#syncState");
  if (label) label.textContent = msg;
}
function learningData() {
  const { log, wrong, stars, notes, schedule, favorites } =
    portableProgress(state);
  return JSON.stringify({ log, wrong, stars, notes, schedule, favorites });
}
function checkedCloud(payload) {
  if (typeof payload !== "string" || new Blob([payload]).size > 950000)
    throw Error();
  const data = JSON.parse(payload);
  if (
    !data ||
    !["log", "wrong", "stars", "favorites"].every((k) =>
      Array.isArray(data[k]),
    ) ||
    !["schedule", "notes"].every(
      (k) => data[k] && typeof data[k] === "object" && !Array.isArray(data[k]),
    )
  )
    throw Error();
  const { log, wrong, stars, notes, schedule, favorites } = data;
  const parsed = normalizeProgress(
    { log, wrong, stars, notes, schedule, favorites },
    byId,
  );
  if (parsed.backupNeeded) throw Error();
  return { log, wrong, stars, notes, schedule, favorites };
}
function syncChanged() {
  const s = syncSession;
  if (!s || s.busy) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sendChanges(s), 1600);
}
async function sendChanges(s) {
  if (s !== syncSession || s.busy) return;
  if (!$("#storage").hidden) {
    stopSync();
    syncStatus("本機儲存異常，已停止同步。");
    return;
  }
  const payload = learningData();
  if (payload === s.saved) return;
  s.busy = true;
  try {
    if (new Blob([payload]).size > 950000) throw Error("large");
    await s.sdk.runTransaction(s.db, async (tx) => {
      const doc = await tx.get(s.ref);
      if (s !== syncSession || s.auth.currentUser?.uid !== s.uid)
        throw Error("signed-out");
      if ((doc.exists() ? doc.data().revision : 0) !== s.rev)
        throw Error("conflict");
      tx.set(s.ref, {
        revision: s.rev + 1,
        payload,
        updated: s.sdk.serverTimestamp(),
      });
    });
    if (s !== syncSession) return;
    s.saved = payload;
    s.rev++;
    s.busy = false;
    syncStatus("已同步・本分頁會自動上傳變更");
    if (learningData() !== payload) syncChanged();
  } catch (e) {
    if (s !== syncSession) return;
    stopSync();
    syncStatus(
      e.message === "conflict"
        ? "其他裝置已更新，已暫停上傳。請重新比對。"
        : e.message === "large"
          ? "進度過大，請先下載本機備份。"
          : "上傳失敗，進度仍在本機，請重新比對。",
    );
  }
}
async function syncStart(auth, instance, button) {
  const uid = auth.currentUser?.uid;
  if (!uid || !button.isConnected) return;
  if (syncSession?.busy) return syncStatus("正在上傳，請稍候。");
  stopSync();
  button.disabled = true;
  syncStatus("正在讀取雲端版本…");
  try {
    const sdk =
      await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore-lite.js");
    const db = sdk.getFirestore(instance, webDatabase),
      ref = sdk.doc(db, "webProgress", uid);
    const doc = await sdk.getDoc(ref);
    if (!button.isConnected || auth.currentUser?.uid !== uid) return;
    const { revision: rev, payload } = doc.exists()
      ? doc.data()
      : { revision: 0, payload: null };
    if (doc.exists() && (!Number.isSafeInteger(rev) || rev < 1)) throw Error();
    const remote = rev ? checkedCloud(payload) : null;
    const local = learningData();
    if (!$("#storage").hidden) return syncStatus("請先處理本機儲存警告。");
    if (remote && local !== payload) {
      if (run) return syncStatus("請先完成本機練習，再比對雲端紀錄。");
      const choose = $("#cloudChoice");
      choose.innerHTML =
        '<p></p><button class="outline" id="pull">套用雲端</button> <button class="outline" id="push">以本機取代雲端</button>';
      choose.querySelector("p").textContent =
        "本機 " +
        state.log.length +
        " 筆作答，雲端 " +
        remote.log.length +
        " 筆。兩邊資料不同，不會自動合併。";
      const valid = () =>
        choose.isConnected &&
        auth.currentUser?.uid === uid &&
        learningData() === local &&
        !run;
      $("#pull").onclick = () => {
        if (!valid()) return syncStatus("請重新比對。");
        try {
          if (
            importProgress(
              JSON.stringify({
                ...portableProgress(state),
                ...remote,
                lastResult: null,
                showResult: false,
              }),
            )
          )
            location.reload();
        } catch (e) {
          syncStatus(e.message);
        }
      };
      $("#push").onclick = () => {
        if (
          !valid() ||
          !confirm("下載雲端備份後，用本機進度取代雲端並在本分頁自動上傳？")
        )
          return;
        window.recovery.download(payload, "cloud-backup.json");
        choose.replaceChildren();
        activate();
      };
      return syncStatus("請選擇要保留的版本。");
    }
    if (
      !confirm(
        "將這台裝置的作答、錯題、收藏、公式收藏和筆記同步至目前 Google 帳號？本分頁會自動上傳後續變更。",
      )
    )
      return syncStatus("尚未啟用同步。");
    activate();
    function activate() {
      syncSession = { uid, auth, db, ref, sdk, rev, saved: payload };
      syncStatus("已啟用本分頁自動上傳。其他裝置請按比對進度。");
      sendChanges(syncSession);
    }
  } catch {
    syncStatus("無法讀取雲端進度，請檢查網路、登入與資料庫權限。");
  } finally {
    button.disabled = false;
  }
}
function cloudControls(auth, instance, panel) {
  const el = panel.querySelector("#cloudControls");
  el.replaceChildren();
  if (!auth.currentUser?.uid) return;
  el.innerHTML =
    '<hr><h3>網頁逐題備份（獨立於 App）</h3><p id="syncState" role="status"></p><div id="cloudChoice"></div><div class="pair"><button class="sand">比對進度</button><button class="outline">停止同步</button></div>';
  const [start, stop] = el.querySelectorAll("button");
  start.onclick = () => {
    el.querySelector("#cloudChoice").replaceChildren();
    syncStart(auth, instance, start);
  };
  stop.onclick = () => {
    stopSync();
    cloudControls(auth, instance, panel);
  };
  syncStatus(
    syncSession?.uid === auth.currentUser.uid
      ? "本分頁自動上傳中"
      : "尚未啟用網頁備份。",
  );
}
function tutorButton(index = "photo") {
  if (!firebaseConfig?.appId)
    return index === "photo"
      ? "<p><small>AI 解題尚未啟用，目前可比對本機題庫。</small></p>"
      : "";
  return (
    '<div class="tutor"><button type="button" class="sand wide" data-tutor="' +
    index +
    '">' +
    (index === "photo" ? "傳送給 AI 解題" : "請 AI 講解這一題") +
    '</button><small>送出後由 Google Gemini 處理，請勿提供個資。AI 可能答錯，請核對。</small><div role="status"></div></div>'
  );
}
async function imagePart(file) {
  if (
    !/^image\/(png|jpeg|webp)$/i.test(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("image");
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("image"));
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(file);
  });
  return { inlineData: { mimeType: file.type, data } };
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tutor]");
  if (!b || b.disabled || expireIfDue()) return;
  const out = b.parentNode.querySelector('[role="status"]');
  const photo = b.dataset.tutor === "photo";
  const q = photo ? null : all[Number(b.dataset.tutor)];
  if (!firebaseConfig?.appId) {
    out.textContent = "AI 服務尚未啟用，仍可使用本機題庫。";
    return;
  }
  if (run?.exam) {
    out.textContent = "請交卷後再使用 AI。";
    return;
  }
  const file = photo ? selectedPhoto : null;
  const prompt = photo
    ? [$("#photoSub").value, $("#photoTerm").value.trim()].join("：")
    : [q.paper.sub, q.s, ...q.o, "參考答案：" + referenceAnswer(q)].join("\n");
  if (photo && !file && !$("#photoTerm").value.trim()) {
    out.textContent = "請選擇照片或輸入題目。";
    return;
  }
  b.disabled = true;
  out.textContent = "正在準備題目…";
  try {
    const { instance, auth } = await (accountClient ??= openAccount());
    const user = auth.currentUser;
    if (!user) {
      out.textContent = "請先到設定使用 Google 登入。";
      return;
    }
    const s = shared;
    if (!s || s.uid !== user.uid) throw Error("changed");
    const active = () => b.isConnected && (!photo || file === selectedPhoto);
    if (!active()) return;
    if (photo) $("#photoSave").replaceChildren();
    out.textContent = "AI 解題中…";
    const instruction = photo
      ? "辨識紙本題目，忽略手寫痕跡。detectedSubject 選擇國綜、英文、數學A、數學B、自然或社會。recognizedQuestion 包含選項。給出建議答案、正解解析、步驟、考點與驗算。" +
        ($("#photoLevel").selectedIndex
          ? "另用獨立方法反向驗算，核對單位、邊界、題型和問法。"
          : "")
      : "依序列出考點、解題步驟、答案與驗算。";
    const text = await askGemini(
      s,
      instruction + "\n題目\n" + prompt,
      file ? [file] : q?.i || [],
      photo ? photoFields : null,
      active,
    );
    if (!photo) {
      out.textContent = text;
      return;
    }
    const solution = parseAnalysis(text, true);
    out.textContent = solution.aiAnalysis;
    const area = $("#photoSave"),
      examId = "photo_" + Date.now();
    area.innerHTML =
      '<label>補充筆記<textarea maxlength="2000"></textarea></label><button type="button" class="primary wide">收錄到 App 錯題本</button><small>僅儲存辨識文字、解析與筆記，原照片不寫入錯題本。</small>';
    const save = area.querySelector("button");
    save.onclick = async () => {
      if (s !== shared || s.auth.currentUser?.uid !== s.uid) return;
      save.disabled = true;
      try {
        await s.store.savePhoto(
          solution,
          area.querySelector("textarea").value,
          examId,
        );
        save.textContent = "已收錄至錯題本";
      } catch {
        save.textContent = "未能儲存，重試收錄";
        save.disabled = false;
      }
    };
  } catch (err) {
    if (!photo || selectedPhoto === file) out.textContent = aiError(err);
  } finally {
    b.disabled = false;
  }
});
