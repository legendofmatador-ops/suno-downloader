const WORKER_URL = "https://suno-downloader.legendofmatador-ops.workers.dev";
const $ = selector => document.querySelector(selector);
const input = $("#song");
const submit = $("#submit");
const status = $("#status");
const track = $("#track");
const copy = $("#copy");
const cover = $("#cover");
cover.onerror = () => { cover.hidden = true; };
let current;

function resetPlayer() {
  current?.abort();
  submit.disabled = false;
  track.hidden = true;
  $("#player").replaceChildren();
  cover.removeAttribute("src");
  cover.hidden = true;
  status.textContent = "";
  copy.textContent = "曲名をコピー";
  $("#manual-copy").hidden = true;
}
input.oninput = resetPlayer;

$("#paste").onclick = async () => {
  try {
    input.value = (await navigator.clipboard.readText()).trim();
    resetPlayer();
  } catch {
    input.focus();
    status.textContent = "入力欄を長押しして「ペースト」を選んでください。";
  }
};

$("#lookup").onsubmit = async event => {
  event.preventDefault();
  resetPlayer();
  const song = input.value.trim();
  const invalid = "リンクの形式が違います。Sunoの曲リンクまたは曲IDを入力してください。";
  if (!song) {
    status.textContent = invalid;
    return;
  }
  current = new AbortController();
  const { signal } = current;
  submit.disabled = true;
  status.textContent = "曲を確認しています…";
  try {
    const url = new URL(WORKER_URL);
    url.searchParams.set("song", song);
    url.searchParams.set("view", "player");
    const response = await fetch(url, { signal, credentials: "omit" });
    if (signal.aborted) return;
    if (response.status === 400 || response.status === 404) {
      status.textContent = response.status === 400 ? invalid : "曲が見つかりません。リンクや公開設定を確認してください。";
      return;
    }
    if (!response.ok) throw Error();
    const { id, title, image_url } = await response.json();
    if (signal.aborted) return;
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error();
    const frame = document.createElement("iframe");
    frame.src = "https://suno.com/embed/" + id;
    frame.title = "Suno公式プレイヤー " + (title || "");
    frame.allow = "autoplay; encrypted-media; fullscreen";
    $("#player").replaceChildren(frame);
    if (image_url?.startsWith("https://")) {
      cover.src = image_url;
      cover.hidden = false;
    }
    $("#song-page").href = "https://suno.com/song/" + id;
    copy.hidden = !title;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(title);
        if (!signal.aborted) copy.textContent = "コピーしました";
      } catch {
        if (signal.aborted) return;
        $("#manual-copy").textContent = title;
        $("#manual-copy").hidden = false;
      }
    };
    track.hidden = false;
    status.textContent = "";
  } catch {
    if (!signal.aborted) status.textContent = "曲を取得できませんでした。通信環境を確認して、もう一度お試しください。";
  } finally {
    if (!signal.aborted) submit.disabled = false;
  }
};

// Conversion uses only the file the user picks. A song lookup is optional.
const picker = $("#picker");
const job = $("#job");
const progress = $("#progress");
const progressText = $("#progress-text");
const message = $("#message");
const clear = $("#clear");
const audio = $("audio");
const save = $("#save");
const share = $("#share");
let converter;
let output;

if (!window.AudioDecoder || !window.AudioEncoder) {
  picker.hidden = true;
  message.textContent = "このブラウザでは変換できません。iPhoneではSafari 26以降でお試しください。";
}

function resetFile() {
  converter?.terminate();
  converter = null;
  audio.onerror = null;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  if (save.hasAttribute("href")) URL.revokeObjectURL(save.href);
  save.removeAttribute("href");
  output = null;
  message.textContent = "";
  job.hidden = $("#ready").hidden = true;
  picker.hidden = false;
}
clear.onclick = () => {
  const replace = !!output;
  resetFile();
  if (replace) $("#mp3").click();
};

function showOutput(buffer, name) {
  const stem = Array.from(name.replace(/\.mp3$/i, "").replace(/[\\/:*?"<>|\x00-\x1f]/g, ""))
    .slice(0, 60).join("").trim().replace(/[. ]+$/, "");
  const file = new File([buffer], (stem || "無題") + ".m4a", { type: "audio/mp4" });
  output = file;
  save.href = URL.createObjectURL(file);
  save.download = file.name;
  audio.onerror = () => {
    resetFile();
    message.textContent = "変換した音声を再生できません。元のMP3を確認してください。";
  };
  $("#filename").textContent = file.name;
  progress.hidden = true;
  progressText.textContent = "変換完了 · " + (file.size / 1000000).toFixed(2) + " MB";
  clear.textContent = "別のMP3を選ぶ";
  $("#ready").hidden = false;
  share.hidden = !navigator.share || !navigator.canShare?.({ files: [file] });
  audio.src = save.href;
}

share.onclick = async () => {
  const file = output;
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (file === output && error.name !== "AbortError") {
      message.textContent = "共有できませんでした。「M4Aをダウンロード」をお試しください。";
    }
  }
};

$("#mp3").onchange = event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  resetFile();
  if (!file.size || !/\.mp3$/i.test(file.name)) {
    message.textContent = "音声の入ったMP3ファイルを選択してください。";
    return;
  }
  picker.hidden = true;
  job.hidden = progress.hidden = false;
  progress.value = 0;
  progressText.textContent = "変換を準備しています…";
  $("#filename").textContent = file.name;
  clear.textContent = "中止";
  const fail = reason => {
    resetFile();
    message.textContent = reason;
  };
  const loadError = "変換機能を読み込めませんでした。ページを再読み込みしてください。";
  try {
    const worker = new Worker(new URL("./convert.js", import.meta.url), { type: "module" });
    converter = worker;
    worker.onerror = () => {
      if (converter === worker) fail(loadError);
    };
    worker.onmessage = ({ data }) => {
      if (converter !== worker) return;
      if (data.error) return fail(data.error);
      if (data.buffer) {
        worker.terminate();
        converter = null;
        showOutput(data.buffer, file.name);
      } else {
        progress.value = data.progress;
        progressText.textContent = "変換中 " + data.progress + "%";
      }
    };
    worker.postMessage(file);
  } catch {
    fail(loadError);
  }
};
