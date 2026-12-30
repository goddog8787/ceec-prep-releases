// Recordings never leave this browser. Only Android-compatible metadata is synced.
async function recordingStore(path, value) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("study-recordings", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("audio");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
          "audio",
          value === undefined ? "readonly" : "readwrite",
        ),
        store = tx.objectStore("audio");
      const req =
        value === undefined
          ? store.get(path)
          : value === null
            ? store.delete(path)
            : store.put(value, path);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
async function encryptVoice(blob) {
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {
    key,
    iv,
    type: blob.type,
    bytes: await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      await blob.arrayBuffer(),
    ),
  };
}
async function playVoice(s, r) {
  const item = await recordingStore(r.ref.path);
  if (!item) return alert("這台裝置沒有此錄音，請在錄製裝置播放。");
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: item.iv },
    item.key,
    item.bytes,
  );
  if (s !== shared) return;
  // Decode the in-memory recording directly. No media URL or CSP exception.
  popup(
    esc(r.title),
    '<button type="button" class="primary wide" id="listen">播放錄音</button><p role="status" id="playStatus"></p>',
  );
  const button = $("#listen"),
    status = $("#playStatus");
  let context, source, buffer;
  modal.addEventListener(
    "close",
    () => {
      context?.close();
    },
    { once: true },
  );
  button.onclick = async () => {
    if (source) {
      source.stop();
      return;
    }
    button.disabled = true;
    try {
      context ??= new AudioContext();
      await context.resume();
      buffer ??= await context.decodeAudioData(bytes.slice(0));
      if (!modal.open || !button.isConnected || shared !== s) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        source = null;
        button.textContent = "重新播放";
      };
      source.start();
      button.textContent = "停止播放";
      status.textContent = "長度 " + Math.ceil(buffer.duration) + " 秒";
    } catch {
      source = null;
      status.textContent = "無法播放，請使用錄製時的瀏覽器。";
    } finally {
      button.disabled = false;
    }
  };
}
function voiceDialog(s, q) {
  if (
    !window.MediaRecorder ||
    !navigator.mediaDevices?.getUserMedia ||
    !crypto.subtle ||
    !window.indexedDB
  )
    return alert("此瀏覽器無法安全錄音。請使用支援麥克風與本機加密的瀏覽器。");
  popup(
    "新增語音筆記",
    `<p>錄音以 AES-256-GCM 加密，音檔與金鑰僅存於這個瀏覽器。清除網站資料會失去錄音，請勿在共用裝置錄製。文字與錄音資訊同步至 App。</p>
 <label>標題<input id="voiceTitle" maxlength="100" autocomplete="off" enterkeyhint="done" value="${q ? esc(q.paper.sub + " 第 " + q.n + " 題") : "複習筆記"}"></label>
 <label>筆記<textarea id="voiceText" maxlength="2000"></textarea></label>
 <p role="status" id="voiceInfo">最長 30 分鐘</p><button class="primary wide" id="voiceStart" type="button">開始錄音</button><button class="sand wide" hidden id="voiceSave" type="button">儲存筆記</button>`,
  );
  const info = $("#voiceInfo"),
    start = $("#voiceStart"),
    save = $("#voiceSave"),
    title = $("#voiceTitle"),
    text = $("#voiceText");
  const ref = s.f.doc(s.f.collection(s.store.user, "voiceNotes"));
  let stream,
    recorder,
    timer,
    data,
    duration,
    closed = false,
    stored = false;
  const active = () =>
    !closed &&
    modal.open &&
    info.isConnected &&
    s === shared &&
    s.auth.currentUser?.uid === s.uid;
  function cleanup() {
    clearInterval(timer);
    stream?.getTracks().forEach((track) => track.stop());
  }
  function close() {
    closed = true;
    cleanup();
    window.removeEventListener("pagehide", close);
  }
  window.addEventListener("pagehide", close);
  modal.addEventListener("close", close, { once: true });
  start.onclick = async () => {
    start.disabled = true;
    if (recorder?.state === "recording") {
      recorder.stop();
      cleanup();
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active()) return cleanup();
      recorder = new MediaRecorder(stream);
      const chunks = [],
        began = Date.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        cleanup();
        if (!active()) return;
        if (!chunks.length) {
          info.textContent = "沒有收到聲音，請重新錄製。";
          start.disabled = false;
          start.textContent = "開始錄音";
          return;
        }
        duration = Math.min(1800, Math.ceil((Date.now() - began) / 1000));
        data = new Blob(chunks, { type: recorder.mimeType || chunks[0].type });
        info.textContent = "已錄製 " + duration + " 秒";
        start.hidden = true;
        save.hidden = false;
      };
      recorder.start();
      start.textContent = "停止錄音";
      start.disabled = false;
      timer = setInterval(() => {
        const n = Math.floor((Date.now() - began) / 1000);
        info.textContent = "錄音中 · " + n + " 秒";
        if (n >= 1800) start.click();
      }, 500);
    } catch {
      cleanup();
      start.disabled = false;
      info.textContent = "無法開始錄音，請確認麥克風權限。";
    }
  };
  save.onclick = async () => {
    save.disabled = true;
    try {
      if (!stored) {
        await recordingStore(ref.path, await encryptVoice(data));
        stored = true;
      }
      if (!active()) {
        await recordingStore(ref.path, null);
        return;
      }
      const stamp = s.f.serverTimestamp();
      await s.f.setDoc(ref, {
        examTitle: q?.paper.name.slice(0, 120) || "自主複習",
        subject: q?.paper.sub || "綜合",
        questionLabel: q ? "第 " + q.n + " 題" : "複習",
        title: title.value.trim() || "語音筆記",
        memoText: text.value,
        localFileName: "web_" + ref.id,
        durationSeconds: duration,
        encrypted: true,
        createdAt: stamp,
        updatedAt: stamp,
      });
      if (active()) modal.close();
    } catch {
      if (active()) {
        save.disabled = false;
        info.textContent = "儲存失敗，請檢查可用空間及網路後重試。";
      }
    }
  };
}
function editPicture() {
  const source = $("#photo img"),
    original = selectedPhoto;
  if (!source?.naturalWidth) return alert("請先選擇照片。");
  popup(
    "框選題目",
    '<div class="cropFrame"><img alt="選取範圍"><div></div></div>' +
      ["左", "右", "上", "下"]
        .map(
          (name, i) =>
            "<label>" +
            name +
            '側裁切<input type="range" min="0" max="95" value="0" id="crop' +
            i +
            '"></label>',
        )
        .join("") +
      '<label><input type="checkbox" id="contrast"> 增強對比與亮度</label><button type="button" class="primary wide" id="applyCrop">套用至本次拍題</button>',
  );
  const preview = modal.querySelector("img"),
    box = modal.querySelector(".cropFrame div"),
    ranges = Array.from(modal.querySelectorAll("input[type=range]")),
    contrast = $("#contrast"),
    apply = $("#applyCrop");
  preview.src = source.src;
  ranges.forEach(
    (r, i) =>
      (r.oninput = () => {
        r.value = Math.min(+r.value, 98 - Number(ranges[i ^ 1].value));
        const [l, right, t, b] = ranges.map((x) => x.value + "%");
        box.style.inset = [t, right, b, l].join(" ");
      }),
  );
  contrast.onchange = () =>
    (preview.style.filter = contrast.checked
      ? "contrast(1.25) brightness(1.1)"
      : "");
  apply.onclick = () => {
    const w = source.naturalWidth,
      h = source.naturalHeight,
      [l, r, t, b] = ranges.map((x, i) =>
        Math.floor((+x.value * (i < 2 ? w : h)) / 100),
      );
    if (!l && !r && !t && !b && !contrast.checked) return modal.close();
    const c = document.createElement("canvas");
    c.width = w - l - r;
    c.height = h - t - b;
    if (c.width * c.height > 16000000)
      return alert("範圍過大，請再縮小選取範圍。");
    const ctx = c.getContext("2d");
    ctx.drawImage(source, -l, -t);
    if (contrast.checked) {
      const pixels = ctx.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < pixels.data.length; i++)
        if (i % 4 !== 3)
          pixels.data[i] = ((pixels.data[i] - 128) * 1.25 + 128) * 1.1;
      ctx.putImageData(pixels, 0, 0);
    }
    apply.disabled = true;
    c.toBlob((blob) => {
      if (!modal.open || !apply.isConnected || original !== selectedPhoto)
        return;
      if (!blob || blob.size > 8388608) {
        apply.disabled = false;
        return alert("無法輸出 8 MB 以內的原尺寸 PNG，請縮小選取範圍。");
      }
      clearPicture();
      selectedPhoto = blob;
      picture = URL.createObjectURL(blob);
      source.src = picture;
      $("#photoSave").replaceChildren();
      $(".tutor [role=status]").textContent = "";
      modal.close();
    }, "image/png");
  };
}
