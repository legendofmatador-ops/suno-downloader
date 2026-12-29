const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const headers = {
  "Access-Control-Allow-Origin": "https://legendofmatador-ops.github.io",
  "Cache-Control": "no-store"
};
const reply = (body, status = 200) => Response.json(body, { status, headers });

async function resolveSong(input, signal) {
  if (uuid.test(input)) return input;
  if (!/^https:\/\/suno\.com\//i.test(input)) return null;
  let url = new URL(input);
  for (let hop = 0; hop <= 5; hop++) {
    if (url.origin !== "https://suno.com" || url.username || url.password) return null;
    const song = /^\/song\/([^/]+)\/?$/.exec(url.pathname);
    if (song && uuid.test(song[1])) return song[1];
    if (!/^\/s\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)) return null;
    const res = await fetch(url, { redirect: "manual", signal });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410 || res.ok) return "";
    const location = res.headers.get("location");
    if (!location || res.status < 300 || res.status >= 400) throw Error();
    url = new URL(location, url);
  }
  throw Error();
}

export default {
  async fetch(request) {
    if (request.method !== "GET") return reply({ error: "method" }, 405);
    try {
      const params = new URL(request.url).searchParams;
      const input = params.get("song")?.trim() || "";
      const signal = AbortSignal.timeout(15000);
      const id = await resolveSong(input, signal);
      if (id === null) return reply({ error: "invalid" }, 400);
      if (!id) return reply({ error: "missing" }, 404);
      const res = await fetch("https://studio-api.prod.suno.com/api/clip/" + id.toLowerCase(),
        { redirect: "manual", signal });
      if (res.status === 404 || res.status === 410) return reply({ error: "missing" }, 404);
      if (!res.ok) throw Error();
      const { title, image_url, media_urls, video_url } = await res.json();
      // Keep the original response for cached clients. The new page needs no stream URLs.
      if (params.get("view") === "player") return reply({ id: id.toLowerCase(), title, image_url });
      return reply({ title, image_url, media_urls, video_url });
    } catch {
      return reply({ error: "upstream" }, 502);
    }
  }
};
