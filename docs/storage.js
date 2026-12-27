const motionModes = ["flow", "quiet", "off"];

function normalizeProgress(raw, byId) {
  let backupNeeded = false;
  const known = (id) => typeof id === "string" && Object.hasOwn(byId, id);
  const object = (x) => x && typeof x === "object" && !Array.isArray(x);
  const text = (x) => (typeof x === "string" ? x : "");
  function list(value) {
    if (Array.isArray(value)) return value;
    if (value !== undefined) backupNeeded = true;
    return [];
  }
  function ids(value) {
    const original = list(value);
    const valid = [...new Set(original.filter(known))];
    if (valid.length !== original.length) backupNeeded = true;
    return valid;
  }
  function validRecord(r) {
    if (
      !object(r) ||
      !known(r.id) ||
      typeof r.ok !== "boolean" ||
      typeof r.day !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.day)
    )
      return false;
    const day = new Date(r.day + "T00:00:00Z");
    return (
      Number.isFinite(day.getTime()) && day.toISOString().startsWith(r.day)
    );
  }
  function record(r) {
    if (r.answer === undefined || typeof r.answer === "string") return r;
    backupNeeded = true;
    return {
      ...r,
      answer: typeof r.answer === "number" ? String(r.answer) : "",
    };
  }
  function restoreRun(r) {
    if (
      !object(r) ||
      !Array.isArray(r.ids) ||
      !r.ids.every(known) ||
      new Set(r.ids).size !== r.ids.length ||
      !Number.isInteger(r.pos) ||
      r.pos < 0 ||
      r.pos >= r.ids.length
    )
      return null;
    if (r.exam === true) {
      if (
        !Number.isSafeInteger(r.end) ||
        r.end <= 0 ||
        r.answers?.length ||
        !Array.isArray(r.responses) ||
        r.responses.length !== r.ids.length
      )
        return null;
      const responses = [];
      for (const [i, response] of r.responses.entries()) {
        const question = byId[r.ids[i]];
        if (
          !object(response) ||
          typeof response.draft !== "string" ||
          (question.auto && response.draft) ||
          !Array.isArray(response.choice) ||
          new Set(response.choice).size !== response.choice.length ||
          (question.t === "SINGLE" && response.choice.length > 1) ||
          !response.choice.every((key) => question.o.some((o) => o[1] === key))
        )
          return null;
        responses.push({ choice: response.choice, draft: response.draft });
      }
      return {
        exam: true,
        ids: r.ids,
        pos: r.pos,
        name: text(r.name) || "模擬考",
        end: r.end,
        responses,
        answers: [],
        ...responses[r.pos],
      };
    }
    if (r.exam != null && r.exam !== false) return null;
    const answers = r.answers ?? [];
    // Do not shift a grade onto a different question or count it a second time.
    if (
      !Array.isArray(answers) ||
      ![r.pos, r.pos + 1].includes(answers.length) ||
      !answers.every((a, i) => validRecord(a) && a.id === r.ids[i])
    )
      return null;
    const q = byId[r.ids[r.pos]];
    const keys = q.o.map((o) => o[1]);
    const choices = list(r.choice);
    const choice = [...new Set(choices.filter((k) => keys.includes(k)))];
    if (
      choice.length !== choices.length ||
      (r.draft !== undefined && typeof r.draft !== "string")
    )
      backupNeeded = true;
    if ((q.auto && r.draft) || (q.t === "SINGLE" && choice.length > 1))
      return null;
    if (r.end != null && (!Number.isSafeInteger(r.end) || r.end < 0))
      return null;
    return {
      ...r,
      answers: answers.map(record),
      choice,
      draft: text(r.draft),
      end: r.end ?? 0,
      name: text(r.name) || "上次練習",
      reveal: !q.auto && r.reveal === true,
    };
  }
  const history = list(raw.log);
  const log = history.filter(validRecord).map(record);
  if (log.length !== history.length) backupNeeded = true;
  // Keep all attempts for statistics. Only the latest outcome determines review.
  const previous = ids(raw.wrong);
  const outcomes = new Map();
  for (let i = log.length - 1; i >= 0; i--) {
    const { id, ok } = log[i];
    if (!outcomes.has(id)) outcomes.set(id, ok);
  }
  const wrong = new Set(previous.filter((id) => !outcomes.get(id)));
  for (const [id, ok] of outcomes) if (!ok) wrong.add(id);
  if (previous.some((id) => !wrong.has(id))) backupNeeded = true;
  const notes = {};
  if (raw.notes !== undefined && !object(raw.notes)) backupNeeded = true;
  for (const [id, value] of Object.entries(
    object(raw.notes) ? raw.notes : {},
  )) {
    if (!known(id) || typeof value !== "string") backupNeeded = true;
    else if (value.trim()) notes[id] = value;
  }
  function restoreResult(value) {
    if (
      !object(value) ||
      typeof value.name !== "string" ||
      typeof value.timeout !== "boolean" ||
      !Array.isArray(value.items) ||
      !value.items.length
    )
      return null;
    const items = [];
    const visited = new Set();
    for (const item of value.items) {
      if (
        !object(item) ||
        visited.has(item.id) ||
        !validRecord(item.ok === null ? { ...item, ok: false } : item) ||
        (item.answer !== undefined && typeof item.answer !== "string") ||
        (item.ok === null && item.answer && byId[item.id].auto)
      )
        return null;
      visited.add(item.id);
      const { id, day, answer, ok } = item;
      items.push({ id, day, answer, ok });
    }
    return { name: value.name, timeout: value.timeout, items };
  }
  const lastResult = restoreResult(raw.lastResult);
  if (raw.lastResult != null && !lastResult) backupNeeded = true;
  const run = restoreRun(raw.run);
  if (raw.run != null && !run) backupNeeded = true;
  const goal = typeof raw.goal === "string" ? Number(raw.goal) : raw.goal;
  const validGoal = Number.isInteger(goal) && goal >= 1 && goal <= 999;
  if (raw.goal !== undefined && !validGoal) backupNeeded = true;
  const state = {
    ...raw,
    log,
    wrong: [...wrong],
    stars: ids(raw.stars),
    notes,
    run,
    lastResult,
    showResult: raw.showResult === true && !!lastResult && !run,
    goal: validGoal ? goal : raw.goal === undefined ? 5 : 20,
    followSystem: raw.followSystem === true,
    compact: raw.compact === true && raw.large !== true,
    minimal: raw.minimal === true,
    targetDate:
      typeof raw.targetDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(raw.targetDate) &&
      Number.isFinite(Date.parse(raw.targetDate))
        ? raw.targetDate
        : "2027-01-22",
    targets: [13, 13, 13, 11, 13, 13].map((v, i) =>
      Number.isInteger(raw.targets?.[i]) &&
      raw.targets[i] > 0 &&
      raw.targets[i] <= 15
        ? raw.targets[i]
        : v,
    ),
    favorites: [
      ...new Set(
        list(raw.favorites).filter(
          (i) => Number.isInteger(i) && i >= 0 && i < 53,
        ),
      ),
    ],
    schedule: Object.fromEntries(
      Object.entries(object(raw.schedule) ? raw.schedule : {}).filter(
        ([id, r]) =>
          known(id) &&
          object(r) &&
          Number.isInteger(r.step) &&
          r.step >= 0 &&
          r.step <= 4 &&
          Number.isSafeInteger(r.due),
      ),
    ),
    focusLog: object(raw.focusLog)
      ? Object.fromEntries(
          Object.entries(raw.focusLog).filter(
            ([k, v]) =>
              /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isSafeInteger(v) && v > 0,
          ),
        )
      : {},
    focusEnd:
      Number.isSafeInteger(raw.focusEnd) &&
      raw.focusEnd > 0 &&
      raw.focusEnd <= Date.now() + 1500000
        ? raw.focusEnd
        : 0,
    motion: motionModes.includes(raw.motion) ? raw.motion : "flow",
    dark: raw.dark === true,
    large: raw.large === true,
    shortcuts: raw.shortcuts !== false,
  };
  return { state, backupNeeded };
}
// Keep the v1 shape, including fields introduced by other releases.
function loadProgress(byId) {
  const key = "xuece-v1";
  const notice = document.querySelector("#storage");
  let snapshot,
    backupNeeded = false,
    raw = {};

  function warn(message, retry = false) {
    notice.hidden = false;
    notice.querySelector("span").textContent = message;
    notice.querySelector("#retrySave").hidden = !retry;
  }
  try {
    snapshot = localStorage.getItem(key);
    if (snapshot !== null) {
      const parsed = JSON.parse(snapshot);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        raw = parsed;
      else backupNeeded = true;
    }
  } catch {
    if (snapshot !== undefined) backupNeeded = true;
    else warn("無法讀取瀏覽器儲存空間。本次進度只在此分頁保留。", true);
  }

  const normalized = normalizeProgress(raw, byId);
  const state = normalized.state;
  backupNeeded ||= normalized.backupNeeded;
  if (backupNeeded) warn("部分舊紀錄無法使用。下次儲存前會先備份原始紀錄。");

  const conflict = () =>
    warn("其他分頁已更新紀錄。此頁暫停儲存，請先下載本頁進度再重新整理。");
  window.addEventListener("storage", (e) => {
    if ((e.key === key || e.key === null) && e.storageArea === localStorage)
      conflict();
  });
  function backupSnapshot() {
    if (snapshot === null) return;
    const backup = key + "-backup-" + Date.now();
    if (localStorage.getItem(backup) !== null) throw Error("Backup exists");
    localStorage.setItem(backup, snapshot);
  }
  function guardUnsaved(event) {
    event.preventDefault();
    event.returnValue = true;
  }
  function persist() {
    window.addEventListener("beforeunload", guardUnsaved);
    try {
      const current = localStorage.getItem(key);
      // An unreadable initial snapshot is not permission to overwrite existing data.
      if (snapshot === undefined && current === null) snapshot = null;
      if (current !== snapshot) return conflict();
      if (backupNeeded) {
        backupSnapshot();
        backupNeeded = false;
      }
      const next = JSON.stringify(state);
      localStorage.setItem(key, next);
      snapshot = next;
      notice.hidden = true;
      window.removeEventListener("beforeunload", guardUnsaved);
    } catch (error) {
      const reason =
        error?.name === "QuotaExceededError" ? "儲存空間已滿" : "無法儲存";
      warn(
        reason + "。新進度僅在此頁保留，請先下載備份，排除問題後再重試。",
        true,
      );
    }
  }
  notice.querySelector("#retrySave").onclick = persist;
  function exportProgress() {
    window.recovery.download(
      JSON.stringify(portableProgress(state)),
      "xuece-progress.json",
    );
  }
  notice.querySelector("#downloadProgress").onclick = exportProgress;
  function importProgress(data) {
    let value;
    try {
      value = JSON.parse(data);
    } catch {
      throw Error("請選擇有效的 JSON 進度檔。");
    }
    if (
      !value ||
      !Array.isArray(value.log) ||
      !Array.isArray(value.wrong) ||
      !Array.isArray(value.stars) ||
      !value.notes ||
      typeof value.notes !== "object" ||
      Array.isArray(value.notes) ||
      (value.format !== undefined && value.format !== "xuece-v1") ||
      ["dark", "large", "shortcuts"].some(
        (k) => value[k] !== undefined && typeof value[k] !== "boolean",
      )
    )
      throw Error("進度檔格式不符。");
    const result = normalizeProgress(value, byId);
    if (result.backupNeeded) throw Error("進度含有無效紀錄或題號，未匯入。");
    const next = portableProgress(result.state);
    const r = next.run;
    if (
      r &&
      r.answers.some((a, i) => {
        const l = next.log[next.log.length - r.answers.length + i];
        return (
          !l ||
          a.id !== l.id ||
          a.ok !== l.ok ||
          a.day !== l.day ||
          a.answer !== l.answer
        );
      })
    )
      throw Error("練習進度與作答紀錄不一致。");
    if (snapshot === undefined || !notice.hidden)
      throw Error("請先處理儲存警告並重新整理，再匯入。");
    if (
      !confirm(
        `匯入 ${next.log.length} 筆作答、${next.stars.length} 題收藏、${Object.keys(next.notes).length} 則筆記？將備份並取代本機進度及設定，不會合併。`,
      )
    )
      return false;
    try {
      if (localStorage.getItem(key) !== snapshot) {
        conflict();
        return false;
      }
      backupSnapshot();
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      throw Error("無法備份或儲存，原進度未變更。");
    }
  }
  return { state, persist, exportProgress, importProgress };
}

// Share only the documented fields. Older downloads have the same shape without format.
function portableProgress(s) {
  const { goal, dark, large, shortcuts, wrong, stars, notes, log, run } = s;
  const attempt = ({ id, day, ok, answer }) => ({ id, day, ok, answer });
  const result = {
    format: "xuece-v1",
    motion: s.motion,
    followSystem: s.followSystem,
    compact: s.compact,
    minimal: s.minimal,
    targetDate: s.targetDate,
    targets: s.targets,
    favorites: s.favorites,
    schedule: s.schedule,
    focusLog: s.focusLog,
    focusEnd: s.focusEnd,
    goal,
    dark,
    large,
    shortcuts,
    wrong,
    stars,
    notes,
    log: log.map(attempt),
    lastResult: s.lastResult,
    showResult: s.showResult,
    run: null,
  };
  if (run) {
    const { ids, pos, name, answers, end, choice, draft, reveal } = run;
    result.run = {
      ...(run.exam ? { exam: true, responses: run.responses } : {}),
      ids,
      pos,
      name,
      answers: answers.map(attempt),
      end,
      choice,
      draft,
      reveal,
    };
  }
  return result;
}
