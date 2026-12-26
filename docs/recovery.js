// Loaded ahead of the bank. Recovery must work even when the app never initializes.
window.recovery = (() => {
  const main = document.getElementById("content");
  const network = document.getElementById("connection");
  let app,
    showing = false;

  function connection() {
    network.hidden = navigator.onLine;
  }
  connection();
  window.addEventListener("online", connection);
  window.addEventListener("offline", connection);

  function download(text, filename) {
    const link = document.createElement("a");
    link.download = filename;
    link.href = URL.createObjectURL(
      new Blob([text], { type: "application/json" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  function backup(status) {
    try {
      if (app) app.exportProgress();
      else {
        // Do not normalize against a missing or damaged bank.
        const raw = localStorage.getItem("xuece-v1");
        if (raw === null) {
          status.textContent = "這個瀏覽器沒有已儲存的進度。";
          return;
        }
        download(raw, "xuece-original.json");
      }
      status.textContent = "已要求下載，請確認檔案已儲存。";
    } catch {
      status.textContent = "無法下載。請保留此分頁並確認儲存與下載權限。";
    }
  }

  function show() {
    if (showing || document.getElementById("recoveryRetry")) return;
    showing = true;
    try {
      document.querySelector("dialog[open]")?.close();
      document.getElementById("worksheet")?.remove();
      const box = document.createElement("section");
      box.id = "loading";
      box.className = "card empty recovery";
      box.innerHTML =
        '<h1 tabindex="-1"></h1><p role="alert"></p>' +
        '<button type="button" class="primary" id="recoveryRetry">重試</button>' +
        '<button type="button" class="outline" id="recoveryBackup">下載備份</button>' +
        '<button type="button" class="outline" id="recoveryHome">回首頁</button>' +
        '<p role="status"></p>';
      const title = box.querySelector("h1");
      title.textContent = app ? "畫面發生錯誤" : "題庫或程式載入失敗";
      box.querySelector("[role=alert]").textContent = app
        ? "重試會重新顯示目前頁面。計時仍會繼續。若進度尚未儲存，請先下載備份。"
        : "請確認連線或檔案是否完整，再試一次。可先下載原始進度，請勿清除網站資料。";
      const status = box.querySelector("[role=status]");
      function resume(home) {
        if (!app) {
          if (!navigator.onLine && location.protocol !== "file:") {
            status.textContent = "目前離線，請恢復連線後再試。";
            return;
          }
          if (home && location.protocol !== "file:")
            history.replaceState(
              null,
              "",
              new URL("./index.html#home", location.href),
            );
          location.reload();
          return;
        }
        try {
          app.render(home);
        } catch {
          status.textContent = "仍無法顯示，請先下載備份再重新整理。";
          if (!box.isConnected) show();
        }
      }
      box.querySelector("#recoveryRetry").onclick = () => resume(false);
      box.querySelector("#recoveryHome").onclick = () => resume(true);
      box.querySelector("#recoveryBackup").onclick = () => backup(status);
      main.replaceChildren(box);
      title.focus();
    } finally {
      showing = false;
    }
  }

  // Resource errors (e.g. a single figure) have their own local retry controls.
  window.addEventListener("error", (event) => {
    if (event instanceof ErrorEvent) show();
  });
  window.addEventListener("unhandledrejection", show);
  window.addEventListener(
    "load",
    () => {
      if (!app) show();
    },
    { once: true },
  );
  const watchdog = setTimeout(() => {
    if (!app) show();
  }, 15000);
  return {
    show,
    download,
    ready(handlers) {
      clearTimeout(watchdog);
      app = handlers;
    },
  };
})();
