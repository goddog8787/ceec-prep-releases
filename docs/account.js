// Only the public Web app settings from Firebase Console belong here.
const firebaseConfig = null;
let accountClient;
async function openAccount() {
  const [app, sdk] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
  ]);
  const instance =
    app.getApps().find((a) => a.name === "study") ||
    app.initializeApp(firebaseConfig, "study");
  const auth = sdk.getAuth(instance);
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  await auth.authStateReady();
  return { auth, sdk, instance };
}
async function accountPanel() {
  const panel = $("#account");
  panel.innerHTML =
    "<h2>" +
    icon("cloud") +
    ' Google 帳號</h2><p id="accountState" role="status"></p><button type="button" id="login" class="outline wide" disabled>使用 Google 登入</button><small>登入後可啟用同步。登出後，本機資料仍會保留，請勿在共用裝置同步。</small><div id="cloudControls"></div>';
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
  label.textContent = "正在確認登入狀態…";
  try {
    accountClient ??= openAccount();
    const { auth, sdk, instance } = await accountClient;
    const draw = () => {
      const user = auth.currentUser;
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
    accountClient = null;
    label.textContent = "無法連線到 Google 帳號服務。";
    button.textContent = "重試";
    button.disabled = false;
    button.onclick = accountPanel;
  }
}
