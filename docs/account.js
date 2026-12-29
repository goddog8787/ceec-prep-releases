// Only the public Web app settings from Firebase Console belong here.
const firebaseConfig = {
  apiKey: "AIzaSyD7QnaG1LDaskcBsxPmwcqXtntk8en9Gx0",
  authDomain: "gen-lang-client-0468974588.firebaseapp.com",
  projectId: "gen-lang-client-0468974588",
  appId: "1:961546808361:web:7ed1a8010c128716a40038",
};
let accountClient;
const siteKey = "6LdO-FEuAAAAADMYi_y8Yb3ZzD-lGxL8QAj9MQi2";
let checkedApp;
async function openAccount() {
  const [app, sdk] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
  ]);
  const instance =
    app.getApps().find((a) => a.name === "study") ||
    app.initializeApp(firebaseConfig, "study");
  // Only the production Pages origin is registered with the score-based provider.
  if (location.hostname === "goddog8787.github.io" && !checkedApp) {
    const check =
      await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app-check.js");
    checkedApp = check.initializeAppCheck(instance, {
      provider: new check.ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const auth = sdk.getAuth(instance);
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  await auth.authStateReady();
  sdk.onAuthStateChanged?.(auth, () => {
    const changed = shared?.uid !== auth.currentUser?.uid;
    connectShared(auth, instance);
    if (changed && $("#account")) accountPanel();
  });
  connectShared(auth, instance);
  return { auth, sdk, instance };
}
async function accountPanel() {
  const panel = $("#account");
  panel.innerHTML =
    "<h2>" +
    icon("cloud") +
    ' Google 帳號</h2><p id="accountState" role="status"></p><button type="button" id="login" class="outline wide" disabled>使用 Google 登入</button><small>使用 Google reCAPTCHA 防止濫用。登入後新作答與收藏自動同步至 App。登出後，本機資料仍會保留，請勿在共用裝置同步。</small><div id="studyStatus" role="status"></div><div id="studySettings"></div><div id="cloudControls"></div>';
  const label = panel.querySelector("#accountState"),
    button = panel.querySelector("button");
  if (
    !firebaseConfig?.apiKey ||
    !firebaseConfig.authDomain ||
    !firebaseConfig.projectId ||
    !firebaseConfig.appId
  ) {
    label.textContent = "本機模式・尚未設定 Firebase 網頁登入。";
    return;
  }
  if (location.protocol === "file:") {
    label.textContent = "請從網站開啟 Google 登入。";
    return;
  }
  if (!navigator.onLine && !shared) {
    label.textContent = "目前離線，可繼續使用本機紀錄。連線後會重新確認帳號。";
    return;
  }
  label.textContent = "正在確認登入狀態…";
  try {
    accountClient ??= openAccount();
    const { auth, sdk, instance } = await accountClient;
    if (!label.isConnected) return;
    const draw = () => {
      const user = auth.currentUser;
      connectShared(auth, instance);
      if (!label.isConnected) return;
      if (shared) renderStudy(shared);
      cloudControls(auth, instance, panel);
      label.textContent = user
        ? [user.displayName, user.email].filter(Boolean).join(" · ") || "已登入"
        : "尚未登入";
      button.textContent = user ? "登出" : "使用 Google 登入";
      button.disabled = false;
    };
    draw();
    button.onclick = async () => {
      button.disabled = true;
      try {
        if (auth.currentUser) {
          if (
            shared?.queue.length &&
            !confirm(
              "還有未同步作答，登出後需在此分頁登入原帳號重試。繼續登出？",
            )
          ) {
            button.disabled = false;
            return;
          }
          stopSync();
          await sdk.signOut(auth);
        } else await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider());
        draw();
      } catch (e) {
        label.textContent =
          {
            "auth/popup-closed-by-user": "已取消登入。",
            "auth/popup-blocked": "請允許登入彈出視窗。",
            "auth/unauthorized-domain": "此網域尚未加入 Firebase 授權網域。",
            "auth/operation-not-allowed": "尚未啟用 Google 登入。",
          }[e.code] || "帳號服務暫時無法使用，請檢查網路後重試。";
        button.disabled = false;
      }
      if (!panel.isConnected && $("#account")) accountPanel();
    };
  } catch {
    if (!label.isConnected) return;
    accountClient = null;
    label.textContent = "無法連線到 Google 帳號服務。";
    button.textContent = "重試";
    button.disabled = false;
    button.onclick = accountPanel;
  }
}
