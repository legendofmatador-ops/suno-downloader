const WORKER_URL = "https://suno-downloader.legendofmatador-ops.workers.dev";
const $ = selector => document.querySelector(selector);
const input = $("#song");
const submit = $("#submit");
const status = $("#status");
const result = $("section");
const audio = $("audio");
const save = $("a");
let current;

$("#paste").onclick = async () => {
  try {
    input.value = (await navigator.clipboard.readText()).trim();
    input.dispatchEvent(new Event("input"));
  } catch {
    input.focus();
    status.textContent = "入力欄を長押しして「ペースト」を選んでください。";
  }
};

function reset() {
  current?.abort();
  submit.disabled = false;
  result.hidden = true;
  audio.hidden = save.hidden = true;
  save.style.display = "none";
  document.querySelector("#official")?.remove();
  status.textContent = "";
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  if (save.hasAttribute("href")) URL.revokeObjectURL(save.href);
  save.removeAttribute("href");
}
input.oninput = reset;

$("form").onsubmit = async event => {
  event.preventDefault();
  reset();
  const song = input.value.trim();
  const invalid = "リンクの形式が違います。Suno の曲リンクまたは曲IDを入力してください。";
  if (!song) {
    status.textContent = invalid;
    return;
  }
  current = new AbortController();
  const { signal } = current;
  submit.disabled = true;
  status.textContent = "曲を取得しています…";
  try {
    const url = new URL(WORKER_URL);
    url.searchParams.set("song", song);
    const response = await fetch(url, { signal, credentials: "omit" });
    if (signal.aborted) return;
    if (response.status === 400 || response.status === 404) {
      status.textContent = response.status === 400 ? invalid : "曲が見つかりません。リンクや公開設定を確認してください。";
      return;
    }
    if (!response.ok) throw Error();
    const data = await response.json();
    const media = data.media_urls.find(item =>
      /^https:\/\/[\w.-]+\.cloudfront\.net\/[^?#]+\.m4a(?:[?#]|$)/i.test(item.url));
    if (!media) throw Error();
    // Safari でタップした瞬間に保存を開始できるよう、先に音声を用意する。
    const stream = await fetch(media.url, { signal, credentials: "omit" });
    if (!stream.ok) throw Error();
    const blob = await stream.blob();
    if (signal.aborted) return;
    if (!blob.size) throw Error();
    const title = data.title?.trim() || "無題";
    const name = Array.from(title.replace(/[\\/:*?"<>|\x00-\x1f]/g, "")).slice(0, 60).join("").trim().replace(/[. ]+$/, "");
    $("h2").textContent = title;
    const cover = $("img");
    cover.hidden = !data.image_url?.startsWith("https://");
    cover.onerror = () => { cover.hidden = true; };
    if (!cover.hidden) cover.src = data.image_url;
    result.hidden = false;
    const header = new Uint8Array(await blob.slice(4, 8).arrayBuffer());
    if (signal.aborted) return;
    if (String.fromCharCode(...header) !== "ftyp") {
      status.textContent = "取得したデータをM4Aとして確認できませんでした。Sunoで曲を開き、公式のダウンロード機能をご利用ください。";
      const official = document.createElement("a");
      official.id = "official";
      official.style.marginTop = "16px";
      official.textContent = "Sunoで曲を開く";
      official.href = /^https:\/\/suno\.com\//i.test(song) ? song : "https://suno.com/song/" + encodeURIComponent(song);
      result.append(official);
      return;
    }
    audio.hidden = save.hidden = false;
    save.style.display = "flex";
    save.download = (name || "無題") + ".m4a";
    save.href = URL.createObjectURL(blob.slice(0, blob.size, "audio/mp4"));
    audio.src = save.href;
    status.textContent = "";
  } catch {
    if (!signal.aborted) status.textContent = "取得に失敗しました。通信環境を確認して、もう一度お試しください。";
  } finally {
    if (!signal.aborted) submit.disabled = false;
  }
};
audio.onerror = () => {
  if (!result.hidden) status.textContent = "この端末では再生できません。ダウンロードは可能です。";
};
