// Keep the browser's one-use prompt until the user explicitly requests it.
window.webApp = (() => {
  const mode = matchMedia("(display-mode: standalone)");
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let installed = false;
  let invitation;
  const available = () =>
    isSecureContext &&
    location.protocol !== "file:" &&
    !installed &&
    !mode.matches &&
    !navigator.standalone;

  function refresh() {
    for (const element of document.querySelectorAll("[data-install]"))
      element.hidden = !available();
    const native = document.querySelector("#nativeInstall");
    if (native) native.hidden = !invitation;
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    invitation = event;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    invitation = null;
    refresh();
    const result = document.querySelector("#installResult");
    if (result) result.textContent = "已安裝學測++。";
  });
  mode.addEventListener?.("change", refresh);

  function instructions() {
    const guide = ios
      ? "用 Safari 開啟本站，點「分享」→「加入主畫面」。若有「以 Web App 打開」，請開啟後點「加入」。"
      : /Android/.test(navigator.userAgent)
        ? "在 Chrome 右上角點「⋮」，選「加到主畫面」或「安裝應用程式」，再依畫面確認。"
        : "若瀏覽器支援安裝，可在網址列或瀏覽器選單中選擇「安裝學測++」。";
    return (
      "<section data-install><h2>安裝學測++</h2><p>" +
      guide +
      '</p><p class="muted">安裝後可能使用獨立的儲存空間。建議先下載進度，再到主畫面版本匯入。</p>' +
      '<button type="button" class="primary" id="nativeInstall">立即安裝</button></section>' +
      '<p id="installResult" role="status"></p>'
    );
  }
  async function promptInstall() {
    if (!invitation || !available()) return;
    const event = invitation;
    invitation = null;
    refresh();
    const result = document.querySelector("#installResult");
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (!installed)
        result.textContent =
          outcome === "accepted"
            ? "已送出安裝要求，請依系統提示完成安裝。"
            : "已取消。之後可從瀏覽器選單安裝。";
    } catch {
      result.textContent = "無法開啟安裝視窗，請使用瀏覽器選單。";
    }
  }
  function bind() {
    refresh();
    document.querySelector("#nativeInstall").onclick = promptInstall;
  }

  function watch(registration) {
    const notice = document.querySelector("#updateNotice");
    const apply = document.querySelector("#applyUpdate");
    const later = document.querySelector("#deferUpdate");
    const label = document.querySelector("#updateText");
    const initial = label.textContent;
    let watched, dismissed, requested, timer;
    function reset(message) {
      clearTimeout(timer);
      requested = null;
      apply.disabled = later.disabled = false;
      label.textContent = message;
    }
    function check() {
      const worker = registration.waiting;
      if (worker && watched !== worker) {
        watched = worker;
        worker.addEventListener("statechange", check);
        reset(initial);
      }
      notice.hidden = !(
        registration.active &&
        worker?.state === "installed" &&
        dismissed !== worker
      );
    }
    later.onclick = () => {
      dismissed = registration.waiting;
      check();
      focusContent();
    };
    apply.onclick = () => {
      const worker = registration.waiting;
      if (!worker || worker.state !== "installed") return check();
      const reason = updateBlocker();
      if (reason) return reset(reason);
      requested = worker;
      apply.disabled = later.disabled = true;
      label.textContent = "正在確認其他分頁…";
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        if (requested !== worker) return;
        reset(
          "請先完成或儲存其他學測++ 分頁與主畫面 App 的作答，關閉其他分頁後再試。",
        );
        apply.focus();
      };
      timer = setTimeout(() => {
        channel.port1.close();
        reset("更新未完成，請稍後再試。");
        check();
      }, 10000);
      worker.postMessage("activate-update", [channel.port2]);
    };
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      const reload =
        requested && navigator.serviceWorker.controller === requested;
      reset(initial);
      check();
      // Recheck after activation in case the student resumed or edited a draft.
      if (reload && !updateBlocker()) location.reload();
    });
    function track() {
      registration.installing?.addEventListener("statechange", check);
      check();
    }
    registration.addEventListener("updatefound", track);
    window.addEventListener("pageshow", check);
    track();
    let checked = Date.now();
    document.addEventListener("visibilitychange", () => {
      check();
      if (
        !document.hidden &&
        navigator.onLine &&
        Date.now() - checked > 3600000
      ) {
        checked = Date.now();
        registration.update().catch(() => {});
      }
    });
  }
  return { instructions, bind, refresh, watch };
})();
