// Only public bank questions cross this boundary. Never serialize progress or screen HTML.
function outputControls(label) {
  return (
    '<div class="output-tools">' +
    btn(label, "printSheet", "outline") +
    btn("分享單題", "shareQuestion", "outline") +
    '<span role="status" class="output-status"></span></div>'
  );
}

function publicLink(q, source = location) {
  if (!/^https?:$/.test(source.protocol)) return "";
  const url = new URL("./", source.href);
  url.username = url.password = "";
  url.hash = "q=" + q.id;
  return url.href;
}

function questionLabel(q) {
  return q.paper.name + " · 第 " + q.n + " 題";
}

function showShare(questions) {
  if (!questions.length) return;
  popup(
    "分享單題",
    '<label>選擇題目<select id="shareItem">' +
      questions
        .map((q) => "<option>" + esc(questionLabel(q)) + "</option>")
        .join("") +
      '</select></label><p class="muted">只分享所選的公開試題，不含作答、成績、筆記或其他題目。</p>' +
      '<label>摘要預覽<textarea id="shareText" readonly rows="5"></textarea></label>' +
      '<div class="output-tools"><button type="button" class="primary" id="shareLink">分享連結</button>' +
      '<button type="button" class="outline" id="copyLink">複製連結</button>' +
      '<button type="button" class="outline" id="copySummary">複製摘要</button></div>' +
      '<p id="shareStatus" role="status"></p>',
  );
  const item = $("#shareItem"),
    preview = $("#shareText"),
    status = $("#shareStatus");
  const share = $("#shareLink"),
    link = $("#copyLink"),
    copy = $("#copySummary");
  let content;
  function update() {
    const q = questions[item.selectedIndex];
    const url = publicLink(q);
    const title = "學測++｜" + questionLabel(q);
    const stem = Array.from(q.s.replace(/\s+/g, " "));
    const excerpt =
      stem.slice(0, 120).join("") + (stem.length > 120 ? "…" : "");
    content = {
      title,
      url,
      summary: [title, excerpt, url].filter(Boolean).join("\n"),
    };
    preview.value = content.summary;
    link.hidden = !url;
    share.hidden = !url || typeof navigator.share !== "function";
    status.textContent = url ? "" : "本機檔案只能複製文字摘要。";
  }
  async function write(text, label) {
    const selected = content;
    try {
      await navigator.clipboard.writeText(text);
      if (selected === content) status.textContent = label + "已複製。";
    } catch {
      if (selected !== content || !modal.open || !preview.isConnected) return;
      preview.value = content.summary;
      preview.focus();
      const start =
        text === content.url ? preview.value.length - text.length : 0;
      preview.setSelectionRange(start, preview.value.length);
      status.textContent = "無法自動複製，請手動複製已選取的" + label + "。";
    }
  }
  share.onclick = async () => {
    const selected = content;
    try {
      await navigator.share({ title: selected.title, url: selected.url });
    } catch (err) {
      if (selected === content)
        status.textContent =
          err.name === "AbortError"
            ? "已取消分享。"
            : "無法開啟分享選單，請改用複製連結。";
    }
  };
  item.onchange = update;
  link.onclick = () => write(content.url, "連結");
  copy.onclick = () => write(content.summary, "摘要");
  update();
}

function renderShared(q) {
  document.title = "學測++｜分享試題";
  main.innerHTML =
    heading("分享試題") +
    (q
      ? '<section class="card"><h2>' +
        esc(questionLabel(q)) +
        "</h2>" +
        questionContent(q) +
        optionParagraphs(q) +
        '<details><summary>查看參考答案</summary><div class="feedback on">' +
        esc(referenceAnswer(q)) +
        '</div></details></section><div class="output-tools">' +
        btn("練習這一題", "single:" + all.indexOf(q), "primary") +
        btn("分享單題", "shareQuestion", "outline") +
        "</div>"
      : "<p>找不到這道試題，請確認連結或更新題庫。</p>" +
        btn("回首頁", "go:0", "primary"));
}

function optionParagraphs(q) {
  return q.o.map((o) => "<p>" + esc(optionText(o)) + "</p>").join("");
}

function referenceAnswer(q) {
  if (q.e === "【大考中心公布標準答案】" + q.a) return q.a;
  return q.a + "\n" + q.e;
}

// Complete math scans already contain the options. Retain text if any scan is missing.
function preferScans(sheet) {
  for (const article of sheet.querySelectorAll("article")) {
    const images = [...article.querySelectorAll("img")];
    if (
      images.some((img) => /_math(?:_[ab])?_q\d+_band\./.test(img.src)) &&
      images.every((img) => img.complete && img.naturalWidth)
    )
      article.classList.add("scanned");
  }
}

function worksheet(questions, review) {
  const sheet = document.createElement("div");
  sheet.id = "worksheet";
  // Build a separate document so closed details, textareas and private labels never print.
  sheet.innerHTML =
    "<h1>學測++ · " +
    (review ? "試題回顧" : "複習練習單") +
    "（共 " +
    questions.length +
    " 題）</h1>" +
    questions
      .map(
        (q, i) =>
          "<article><h2>" +
          (i + 1) +
          ". " +
          esc(questionLabel(q)) +
          "</h2>" +
          questionContent(q, "print") +
          optionParagraphs(q) +
          (review
            ? '<div class="solution">參考答案　' +
              esc(referenceAnswer(q)) +
              "</div>"
            : '<div class="blank">作答　________________</div>') +
          "</article>",
      )
      .join("") +
    (review
      ? ""
      : "<section><h2>參考答案</h2>" +
        questions
          .map((q, i) => "<p>" + (i + 1) + ".　" + esc(q.a) + "</p>")
          .join("") +
        "</section>");
  return sheet;
}

function prepareSheet() {
  const questions = outputQuestions();
  $("#worksheet")?.remove();
  if (!questions.length) return;
  const sheet = worksheet(questions, page === 6);
  document.body.append(sheet);
  return sheet;
}

async function printSheet(_, button) {
  const sheet = prepareSheet();
  if (!sheet) return;
  const status = $(".output-status");
  let requested = false;
  button.disabled = true;
  status.textContent = "正在準備列印…";
  try {
    const images = [...sheet.querySelectorAll("img")];
    const loaded = await Promise.allSettled(images.map((img) => img.decode()));
    if (!button.isConnected || !sheet.isConnected || modal.open) return;
    preferScans(sheet);
    const missing = loaded.filter((r) => r.status === "rejected").length;
    status.textContent = missing
      ? missing + " 張附圖載入失敗，請連線後重試。"
      : "";
    if (missing && !confirm("有附圖未載入，仍要列印嗎？")) return;
    window.print();
    requested = true;
  } finally {
    if (!requested) sheet.remove();
    button.disabled = false;
    if (status.textContent === "正在準備列印…") status.textContent = "";
  }
}

window.addEventListener("beforeprint", () => {
  const sheet = $("#worksheet") || prepareSheet();
  if (sheet) preferScans(sheet);
});
window.addEventListener("afterprint", () => $("#worksheet")?.remove());
