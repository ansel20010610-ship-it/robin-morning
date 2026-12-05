// Spotify: in-app listening (embed player) + add to playlist (Web API, PKCE — no server, no secret).
// Endpoints follow Spotify's February 2026 Web API changes (/playlists/{id}/items, POST /me/playlists).
import { esc, inline, store, toast, $, ICON } from "./util.js";

const AUTH = "https://accounts.spotify.com/authorize";
const TOKEN = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";
// playlist-read-collaborative: without it /me/playlists leaves collaborative playlists out (takes effect on the next login).
// streaming + user-read-email + user-read-private: the Web Playback SDK (full tracks in the page); user-modify-playback-state:
// starting a piece on that player. A login from before they were added keeps working without them (canStream is false).
const SCOPES = "playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public streaming user-read-email user-read-private user-modify-playback-state";

let cfg = { client_id: "", playlist_name: "知更鳥晨間記事・古典" };

export function initSpotify(c) { cfg = { ...cfg, ...(c || {}) }; }
export const hasClient = () => Boolean(cfg.client_id);
export const isLoggedIn = () => Boolean(store.get("sp.token"));
// The app's directory (site root on the custom domain) and the redirect URI registered in the Spotify dashboard.
const appBase = () => location.origin + location.pathname.replace(/[^/]*$/, "");
const redirectUri = () => appBase() + "oauth/spotify/callback";

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a).slice(0, n); };

export async function login(returnHash = location.hash) {
  if (!hasClient()) { toast("尚未設定 Spotify Client ID，請見「設定」頁說明"); return; }
  const verifier = rand(64), state = rand(16);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  // The page's own query (e.g. `?preview`) is restored after the trip; redirect_uri itself stays query-free.
  const search = location.search.replace(/[?&](code|state|error)=[^&]*/g, "").replace(/^&/, "?");
  store.set("sp.pkce", { verifier, state, returnHash, search });
  const q = new URLSearchParams({ client_id: cfg.client_id, response_type: "code", redirect_uri: redirectUri(),
    code_challenge_method: "S256", code_challenge: challenge, scope: SCOPES, state });
  location.assign(`${AUTH}?${q}`);
}

// iPhone home-screen app: Spotify's sign-in page often fails inside its separate in-app browser
// ("Oops! Something went wrong"), so the connection is made in Safari and handed over with a link code.
export function isStandaloneIOS() {
  const standalone = navigator.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  return Boolean(standalone && isWebKitITP());
}

const encodeCode = (obj) => "RM1." + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function decodeCode(code) {
  const m = String(code || "").replace(/\s+/g, "").match(/^RM1\.([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  try { return JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))))); } catch { return null; }
}

// Hand this browser's Spotify connection to another one (e.g. Safari → the home-screen app, whose storage is separate).
// The connection moves: this browser disconnects, because a shared refresh token can be rotated out from under the other side.
export async function exportLinkCode() {
  const t = store.get("sp.token");
  if (!t?.refresh) throw new Error("這個瀏覽器還沒有連結 Spotify");
  const code = encodeCode({ r: t.refresh });
  await navigator.clipboard.writeText(code);
  store.del("sp.token");
  return code;
}

export async function importLinkCode(code) {
  const data = decodeCode(code);
  if (!data?.r) throw new Error("連結碼不正確，請重新複製一次");
  store.set("sp.token", { access: "", refresh: data.r, exp: 0 });
  try { await api("/me"); }
  catch (e) { store.del("sp.token"); throw e.code === "auth" ? new Error("連結碼已失效，請在 Safari 重新連結後再複製") : e; }
}

export function logout() {
  store.del("sp.token");
  store.del("sp.playlist");
  for (const k of Object.keys(localStorage)) if (k.startsWith("rm.sp.resolve")) localStorage.removeItem(k);
  toast("已中斷 Spotify 連結");
}

function saveToken(t) {
  const old = store.get("sp.token") || {};
  store.set("sp.token", { access: t.access_token, refresh: t.refresh_token || old.refresh, exp: Date.now() + (t.expires_in - 60) * 1000, scope: t.scope ?? old.scope });
}

const authError = (msg) => Object.assign(new Error(msg), { code: "auth" });

async function tokenRequest(params) {
  let r;
  try {
    r = await fetch(TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: cfg.client_id, ...params }) });
  } catch { throw new Error("連不上 Spotify，請確認網路後再試"); }
  if (r.ok) return r.json();
  // Only a rejected grant means the saved login is dead; network trouble and 5xx keep it for the next try.
  const body = await r.json().catch(() => ({}));
  if (r.status === 400 && body.error === "invalid_grant") throw authError("Spotify 登入已過期，請重新連結");
  throw new Error(`Spotify 授權失敗（${r.status}）`);
}

// Call on boot. Returns the hash to restore if we just came back from Spotify.
export async function handleCallback() {
  const q = new URLSearchParams(location.search);
  if (!q.has("code") && !q.has("error")) return null;
  const pkce = store.get("sp.pkce");
  const search = String(pkce?.search || "").startsWith("?") ? pkce.search : "";
  history.replaceState(null, "", appBase() + search + (pkce?.returnHash || ""));
  store.del("sp.pkce");
  if (q.get("error")) { toast("Spotify 授權已取消"); return pkce?.returnHash || ""; }
  if (!pkce || q.get("state") !== pkce.state) { toast("Spotify 授權狀態不符，請再試一次"); return ""; }
  try {
    saveToken(await tokenRequest({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri(), code_verifier: pkce.verifier }));
    toast("已連結 Spotify");
  } catch (e) { toast(e.message); }
  return pkce.returnHash || "";
}

let refreshing = null; // the refresh in flight, shared by every caller (Spotify may rotate the refresh token)

async function refresh(t) {
  if (!t.refresh) { store.del("sp.token"); return null; }
  try {
    const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh });
    if (!store.get("sp.token")) return null; // logged out meanwhile
    saveToken(fresh);
  } catch (e) {
    // Another tab may have refreshed (and rotated the refresh token) meanwhile: use its newer token.
    const cur = store.get("sp.token");
    if (cur && cur.access !== t.access && Date.now() < cur.exp) return cur.access;
    if (e.code === "auth" && cur?.refresh === t.refresh) store.del("sp.token");
    throw e;
  }
  return store.get("sp.token")?.access || null;
}

// A usable access token; refreshes when it has expired or when the API has just rejected `stale`.
async function accessToken(stale = null) {
  const t = store.get("sp.token");
  if (!t) return null;
  if (Date.now() < t.exp && t.access !== stale) return t.access;
  if (!refreshing) refreshing = refresh(t).finally(() => { refreshing = null; });
  return refreshing;
}

async function api(path, opts = {}) {
  // A request that cannot go out fails as the browser's own TypeError (「Load failed」 on Safari), which reached the reader
  // as a toast in English: said in the paper's words, and still a TypeError for the callers that tell the network from
  // an answer (runAuto).
  const send = async (tok) => { try { return await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json", ...(opts.headers || {}) } }); } catch { throw new TypeError("連不上 Spotify，請確認網路後再試"); } };
  const tok = await accessToken();
  if (!tok) throw authError("請先連結 Spotify");
  let r = await send(tok);
  if (r.status === 401) {
    // Refresh once and retry before giving up on the login.
    const again = await accessToken(tok);
    if (again) r = await send(again);
    if (!again || r.status === 401) {
      if (store.get("sp.token")?.access === (again || tok)) store.del("sp.token");
      throw authError("Spotify 登入已過期，請重新連結");
    }
  }
  if (r.status === 403) throw new Error("Spotify 拒絕這個操作（開發者模式需要 Premium，且帳號須在 App 的使用者名單內）");
  if (r.status === 429) throw new Error("Spotify 請求太頻繁，請稍後再試");
  if (!r.ok) throw new Error(`Spotify 錯誤 ${r.status}`);
  if (r.status === 204) return null;
  const text = await r.text(); // some calls (starting playback) may answer 200/202 with no body
  return text ? JSON.parse(text) : null;
}

// The reader's own 「知更鳥晨間記事・古典」 playlist, for the music page's "open in Spotify" link: looked up once, then
// remembered. Null when it does not exist yet (nothing added so far) or anything goes wrong; never starts a login.
export async function defaultPlaylist() {
  const known = store.get("sp.playlist");
  if (known?.url) return known;
  if (!isLoggedIn()) return null;
  try {
    const { def } = await myPlaylists();
    return def ? rememberPlaylist(def) : null;
  } catch { return null; }
}
// The reader's own (and collaborative) playlists, the default one first. Pages on (up to 500) until the default turns
// up, so it never gets created twice.
async function myPlaylists() {
  const me = await api("/me");
  const mine = (p) => p && (p.owner?.id === me.id || p.collaborative);
  const isDef = (p) => mine(p) && p.name === cfg.playlist_name;
  let page = await api("/me/playlists?limit=50");
  let pls = page.items || [];
  while (page.next && !pls.some(isDef) && pls.length < 500) {
    page = await api(page.next.replace(API, ""));
    pls = pls.concat(page.items || []);
  }
  const own = pls.filter(mine);
  const def = own.find(isDef);
  return { def, own: def ? [def, ...own.filter((x) => x !== def)] : own };
}
async function createDefault() {
  const p = await api("/me/playlists", { method: "POST", body: JSON.stringify({ name: cfg.playlist_name, public: false, description: "知更鳥晨間記事每日古典導聆的錄音" }) });
  rememberPlaylist(p);
  return p;
}
const playlistRows = (def, own) => [
  def ? "" : `<button class="opt" data-new>${ICON.plus.replace("<svg", '<svg width="18" height="18"')}建立「${esc(cfg.playlist_name)}」</button>`,
  ...own.map((p) => { const n = p.items?.total ?? p.tracks?.total ?? ""; return `<button class="opt" data-id="${esc(p.id)}" data-name="${esc(p.name)}">${esc(p.name)}<small>${n !== "" ? n + " 首" : ""}</small></button>`; }),
].join("");
function rememberPlaylist(p) {
  const v = { id: p.id, name: p.name, url: p.external_urls?.spotify || `https://open.spotify.com/playlist/${p.id}` };
  store.set("sp.playlist", v);
  return v;
}

// ——— Matching the editor's recording description to Spotify ———
const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9㐀-鿿]+/g, " ").trim();
// v2: matches made before the performer was enforced may name another recording, so they are looked up again.
const cacheKey = (sp) => "sp.resolve2." + norm(sp.query).slice(0, 80);
// Whole-word match, so "Symphony No. 4" doesn't also hit No. 40 and "Op. 6" doesn't hit Op. 61.
const hasTok = (hay, w) => (" " + norm(hay) + " ").includes(" " + norm(w) + " ");
const filterWords = (filter) => (filter || []).filter((w) => norm(w));

// Compilations carry cut-down versions under the same title; the article is about the whole piece. A word the editor
// put in the filter is part of the title (Glass's "Opening"), not a sign of a cut.
const PARTIAL = /\b(excerpts?|opening|highlights?|edit|abridged|ausschnitt|auszug|extrait)\b/i;

function tracksMatching(items, filter) {
  const f = filterWords(filter);
  const cut = (name) => PARTIAL.test(name) && !f.some((w) => PARTIAL.test(w));
  return items.filter((t) => f.every((w) => hasTok(t.name, w)) && !cut(t.name));
}

async function albumTracks(id, filter) {
  const al = await api(`/albums/${id}`);
  let items = al.tracks?.items || [];
  let next = al.tracks?.next;
  while (next && items.length < 300) {
    const page = await api(next.replace(API, ""));
    items = items.concat(page.items || []);
    next = page.next;
  }
  return { album: al, all: items, tracks: tracksMatching(items, filter) };
}

async function searchAlbums(sp) {
  const res = await api(`/search?${new URLSearchParams({ q: sp.query, type: "album", limit: "10" })}`);
  const hint = norm(sp.artist_hint);
  return (res.albums?.items || []).filter(Boolean).map((a) => {
    const artists = a.artists.map((x) => x.name).join(", ");
    let score = 0;
    if (hint && (norm(artists).includes(hint) || norm(a.name).includes(hint))) score += 3;
    for (const w of filterWords(sp.track_filter)) if (hasTok(a.name, w)) score += 1;
    return { id: a.id, name: a.name, artists, year: (a.release_date || "").slice(0, 4), score };
  }).sort((a, b) => b.score - a.score);
}

// Albums holding the editor's performer's recording, found track by track: the album search misses reissues and
// compilations whose album artist is someone else. Albums whose matching tracks run longest come first.
async function albumsByPerformer(sp) {
  const hint = norm(sp.artist_hint);
  if (!hint) return [];
  const q = `${filterWords(sp.track_filter).join(" ")} ${sp.artist_hint}`.trim();
  const res = await api(`/search?${new URLSearchParams({ q, type: "track", limit: "10" })}`); // 10 is the cap since February 2026
  const length = new Map();
  for (const t of res.tracks?.items || []) {
    if (!t?.album?.id || !norm(t.artists.map((x) => x.name).join(", ")).includes(hint)) continue;
    if (!tracksMatching([t], sp.track_filter).length) continue;
    length.set(t.album.id, (length.get(t.album.id) || 0) + (t.duration_ms || 0));
  }
  return [...length.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

// The matched track's own performers, not the album's: a compilation lists every orchestra on it.
const found = (album, tracks, cands, substitute = false) => ({ album: album.id, albumName: album.name,
  artists: (tracks[0]?.artists?.length ? tracks[0].artists : album.artists).map((x) => x.name).join(", "),
  year: (album.release_date || "").slice(0, 4), tracks: tracks.map((t) => t.id), trackNames: tracks.map((t) => t.name),
  candidates: cands, source: "search", ...(substitute ? { substitute: true } : {}) });

// `albumId`: the reader picked this album in the version sheet. `candidates`: reuse an earlier search.
// `count`: how many movements the article lists (caps a picked album whose track titles don't pass the filter).
export async function resolve(sp, { force = false, albumId = null, candidates = null, count = 0 } = {}) {
  if (!force && !albumId && sp.tracks?.length) return { tracks: sp.tracks, album: sp.album, source: "editor" };
  const key = cacheKey(sp);
  if (!force && !albumId) { const c = store.get(key); if (c) return c; }
  if (!isLoggedIn()) return null;
  const cands = candidates || await searchAlbums(sp);
  const filtered = filterWords(sp.track_filter).length > 0;
  if (albumId) {
    // Stay on the reader's pick; if no track title passes the filter, follow the album's track order.
    const { album, all, tracks } = await albumTracks(albumId, sp.track_filter);
    const out = filtered && tracks.length ? found(album, tracks, cands) : { ...found(album, all.slice(0, count || all.length), cands), loose: true };
    if (!out.tracks.length) return { tracks: [], candidates: cands, source: "none" };
    store.set(key, out);
    return out;
  }
  // No track_filter: every track of any album would "match", so let the reader choose the recording.
  if (!filtered) return { tracks: [], candidates: cands, source: "none" };
  // The article is about one performance: look for the editor's performer first, by album and then by track,
  // and only then settle for someone else's recording, saying so.
  const hint = norm(sp.artist_hint);
  const byPerformer = (c) => Boolean(hint) && (norm(c.artists).includes(hint) || norm(c.name).includes(hint));
  const tryAlbum = async (id, substitute) => {
    const { album, tracks } = await albumTracks(id, sp.track_filter);
    if (!tracks.length) return null;
    const out = found(album, tracks, cands, substitute);
    store.set(key, out);
    return out;
  };
  for (const c of cands.slice(0, 6).filter(byPerformer)) { const out = await tryAlbum(c.id, false); if (out) return out; }
  const seen = new Set(cands.filter(byPerformer).map((c) => c.id));
  const more = await albumsByPerformer(sp).catch((e) => { if (e.code === "auth") throw e; return []; });
  for (const id of more.filter((x) => !seen.has(x)).slice(0, 4)) { const out = await tryAlbum(id, false); if (out) return out; }
  for (const c of cands.slice(0, 6).filter((c) => !byPerformer(c))) { const out = await tryAlbum(c.id, Boolean(hint)); if (out) return out; }
  return { tracks: [], candidates: cands, source: "none" };
}

// ——— Full tracks in the page (Spotify Web Playback SDK) ———
// With the "streaming" permission and Premium the page itself becomes a Spotify device and plays whole tracks, also on
// iPhone, where the embed only gets 30-second previews. Whatever goes wrong falls back to the embed.
const SDK = "https://sdk.scdn.co/spotify-player.js";
export const canStream = () => /(^|\s)streaming(\s|$)/.test(store.get("sp.token")?.scope || "");
let streamOff = false; // this account cannot stream (not Premium, or the SDK refused): the embed for the rest of the visit
const streamable = () => canStream() && !streamOff;
let sdkScript = null, player = null, ready = null, deviceId = "", playing = false, startedTrack = "";
let attempt = 0, needsTap = false; // which play request is current; iPhone refused to start without one more tap

// Fetch the SDK script ahead of a tap (no device is registered yet), so the tap can create the player at once.
export function preloadPlayer() {
  if (!streamable()) return Promise.reject(new Error("off"));
  return sdkScript || (sdkScript = new Promise((res, rej) => {
    if (window.Spotify?.Player) return res();
    window.onSpotifyWebPlaybackSDKReady = () => res();
    const s = document.createElement("script");
    s.src = SDK;
    s.onerror = () => { sdkScript = null; rej(new Error("播放器載入失敗")); };
    document.head.appendChild(s);
  }));
}
function dropPlayer() { try { player?.disconnect(); } catch {} player = null; ready = null; deviceId = ""; }

// Call inside the tap itself (before any await): iPhone only lets audio start from a user gesture.
function primePlayer() {
  if (window.Spotify?.Player && !player) {
    player = new window.Spotify.Player({ name: "知更鳥晨間記事", volume: 0.8,
      getOAuthToken: (cb) => { accessToken().then((t) => cb(t || "")).catch(() => cb("")); } });
    const p = player;
    ready = new Promise((res, rej) => {
      const fail = (why) => { clearTimeout(timer); if (player === p) dropPlayer(); rej(new Error(why)); };
      const timer = setTimeout(() => fail("timeout"), 15000);
      p.addListener("ready", ({ device_id }) => { clearTimeout(timer); deviceId = device_id; res(); });
      p.addListener("not_ready", () => { if (player === p) dropPlayer(); });
      p.addListener("account_error", () => { streamOff = true; fail("account"); });
      p.addListener("initialization_error", () => { streamOff = true; fail("init"); });
      p.addListener("authentication_error", () => fail("auth"));
      p.addListener("playback_error", () => toast("Spotify 播放出了問題，請再按一次"));
      p.addListener("autoplay_failed", () => { needsTap = true; playing = false; showToggle(); toast("請按播放器上的「播放」"); });
      p.addListener("player_state_changed", onState);
      p.connect();
    });
  }
  player?.activateElement?.();
}
// Progress: Spotify reports the position on each change; between reports it is counted on from the clock.
let pos = 0, dur = 0, at = 0, seeking = false, tick = 0;
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function drawProgress() {
  const now = playing ? Math.min(dur, pos + Date.now() - at) : pos;
  const seek = $("#dock-seek");
  if (!seek || seeking) return;
  const frac = dur ? now / dur : 0;
  seek.value = String(Math.round(frac * 1000));
  seek.style.setProperty("--p", `${(frac * 100).toFixed(2)}%`);
  $("#dock-pos").textContent = clock(now);
  $("#dock-dur").textContent = clock(dur);
}
function onState(s) {
  if (!s) return;
  playing = !s.paused;
  pos = s.position || 0; dur = s.duration || 0; at = Date.now();
  drawProgress();
  showToggle();
  // Movements play on one after another: once the next one starts, the dock names it.
  const cur = s.track_window?.current_track;
  if (cur?.id && cur.id !== startedTrack) { startedTrack = cur.id; $("#dock-title").textContent = cur.name; }
}
function showToggle() { const b = $("#dock-toggle"); if (b) b.textContent = playing ? "暫停" : "播放"; }

async function streamPlay(ids, at) {
  if (!player) { await preloadPlayer(); primePlayer(); }
  await ready;
  const body = JSON.stringify({ uris: ids.map((id) => `spotify:track:${id}`), offset: { position: at } });
  try { await api(`/me/player/play?device_id=${deviceId}`, { method: "PUT", body }); }
  catch (e) {
    // Spotify may not list a brand-new device for a moment.
    if (!/404/.test(e.message)) throw e;
    await new Promise((r) => setTimeout(r, 1200));
    await api(`/me/player/play?device_id=${deviceId}`, { method: "PUT", body });
  }
}

// ——— Player dock (stays open while you keep reading) ———
// `ids`: every movement of the piece, so the rest play on after `trackId`.
export async function play(trackId, title, ids = [trackId]) {
  if (streamable()) {
    primePlayer(); // still inside the tap
    const mine = ++attempt;
    try {
      startedTrack = trackId;
      needsTap = false;
      await streamPlay(ids, Math.max(0, ids.indexOf(trackId)));
      showDock(title, true);
      // Spotify can accept the request and still play nothing (reported on iPhone): if the track hasn't started moving
      // after a few seconds, switch to the preview player rather than leave a silent bar.
      setTimeout(async () => {
        if (mine !== attempt || needsTap || $("#dock").hidden || !$("#dock").classList.contains("sdk")) return;
        const s = await player?.getCurrentState().catch(() => null);
        if (s && !s.paused && s.position > 0) return;
        if (s?.paused && s.position > 0) return; // paused by the reader
        toast("整首播放沒有開始，先用試聽播放器");
        $("#dock-frame").src = `https://open.spotify.com/embed/track/${trackId}?utm_source=generator`;
        showDock(title, false);
      }, 6000);
      return;
    } catch (e) {
      toast(e.message === "account" || /Premium/.test(e.message) ? "整首播放需要 Spotify Premium，先用試聽播放器" : "整首播放暫時不行，先用試聽播放器");
    }
  }
  $("#dock-frame").src = `https://open.spotify.com/embed/track/${trackId}?utm_source=generator`;
  showDock(title, false);
}
function showDock(title, sdk) {
  const dock = $("#dock");
  if (sdk) { try { $("#dock-frame").src = "about:blank"; } catch {} playing = true; showToggle(); }
  else if (player) player.pause().catch(() => {});
  $("#dock-frame").hidden = sdk;
  $("#dock-toggle").hidden = !sdk;
  $("#dock-prog").hidden = !sdk;
  clearInterval(tick);
  if (sdk) { pos = 0; dur = 0; at = Date.now(); drawProgress(); tick = setInterval(drawProgress, 500); }
  dock.classList.toggle("sdk", sdk);
  $("#dock-title").textContent = title || "正在播放";
  dock.hidden = false;
  document.documentElement.style.setProperty("--dock-h", dock.offsetHeight + "px");
  document.documentElement.classList.add("dock-on"); // (宮殿的房名看它：style.css .pl-name)
}
export function initDock() {
  $("#dock-toggle").addEventListener("click", () => {
    needsTap = false;
    player?.activateElement?.();
    player?.togglePlay().catch(() => {});
  });
  const seek = $("#dock-seek");
  // While the finger is on the dot the time follows it; letting go moves the music there.
  seek.addEventListener("input", () => {
    seeking = true;
    const ms = (Number(seek.value) / 1000) * dur;
    seek.style.setProperty("--p", `${Number(seek.value) / 10}%`);
    $("#dock-pos").textContent = clock(ms);
  });
  seek.addEventListener("change", () => {
    const ms = Math.round((Number(seek.value) / 1000) * dur);
    pos = ms; at = Date.now(); seeking = false;
    player?.seek(ms).catch(() => {});
    drawProgress();
  });
  $("#dock-close").addEventListener("click", () => {
    attempt++;
    clearInterval(tick);
    $("#dock-frame").src = "about:blank";
    if (player) player.pause().catch(() => {});
    $("#dock").hidden = true;
    document.documentElement.style.setProperty("--dock-h", "0px");
    document.documentElement.classList.remove("dock-on");
  });
}

// WebKit (every browser on iOS/iPadOS, Safari on the desktop) blocks third-party cookies, so the embed
// can't see the reader's Spotify login and may only play ~30-second previews.
export function isWebKitITP() {
  const ua = navigator.userAgent;
  const iOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua);
  return iOS || safari;
}

// Show an API error; a lost login goes back through Spotify's sign-in.
// Start Spotify's sign-in, or send the home-screen app to the link-code form in settings.
async function connect() {
  if (isStandaloneIOS()) { toast("主畫面 App 請用「連結碼」連結 Spotify"); location.hash = "#/settings"; return; }
  await login(location.hash);
}

function report(e) {
  toast(e.message);
  if (e.code !== "auth") return;
  // the home-screen app reconnects with a link code (Spotify's sign-in page fails there)
  setTimeout(connect, 900);
}

// ——— Playlist sheet ———
async function addToPlaylist(uris, label) {
  const sheet = $("#sheet");
  sheet.innerHTML = `<div class="sheet"><h2>加入 Spotify 歌單</h2><p class="sub">${esc(label)}・${uris.length} 首</p><p class="sub" data-err hidden style="color:var(--red)"></p><div class="list"><p class="sub">讀取你的歌單……</p></div>
    <div class="btns" style="margin-top:14px"><button class="btn ghost" data-close>取消</button></div></div>`;
  sheet.querySelector("[data-close]").onclick = () => sheet.close();
  sheet.showModal();
  const list = sheet.querySelector(".list"), err = sheet.querySelector("[data-err]");
  const shown = () => sheet.open && sheet.contains(list);
  const lock = (on) => list.querySelectorAll("button").forEach((b) => (b.disabled = on));
  // Errors are shown inside the sheet (the toast sits under the modal); a lost login closes it and signs in again.
  const fail = (e) => {
    if (e.code === "auth" || !shown()) { if (shown()) sheet.close(); report(e); return; }
    lock(false);
    err.textContent = e.message;
    err.hidden = false;
  };
  try {
    const { def, own } = await myPlaylists();
    list.innerHTML = playlistRows(def, own) || `<p class="sub">沒有可加入的歌單。</p>`;
    const sent = {}; // tracks already added per playlist, so a retry after a partial failure picks up where it stopped
    const add = async (id, name) => {
      lock(true);
      err.hidden = true;
      // At most 100 items per request; batches without a position are appended in order.
      for (let i = sent[id] || 0; i < uris.length; i += 100) {
        try { await api(`/playlists/${id}/items`, { method: "POST", body: JSON.stringify({ uris: uris.slice(i, i + 100) }) }); }
        catch (e) { if (i) e.message = `已加入前 ${i} 首，其餘未加入：${e.message}`; throw e; }
        sent[id] = i + 100;
      }
      if (shown()) sheet.close();
      toast(`已加入「${name}」`);
    };
    list.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => add(b.dataset.id, b.dataset.name).catch(fail)));
    const nb = list.querySelector("[data-new]");
    if (nb) nb.onclick = async () => {
      lock(true);
      err.hidden = true;
      let p;
      try { p = await createDefault(); }
      catch (e) { fail(e); return; }
      // The button now stands for the new playlist, so a retry adds to it instead of creating another.
      nb.removeAttribute("data-new");
      nb.dataset.id = p.id;
      nb.innerHTML = `${esc(p.name)}<small></small>`;
      nb.onclick = () => add(p.id, p.name).catch(fail);
      nb.onclick();
    };
  } catch (e) {
    if (e.code === "auth") fail(e); else list.innerHTML = `<p class="sub">${esc(e.message)}</p>`;
  }
}

// ——— Daily auto-add: every issue's recording goes into the playlist the reader chose ———
// No server holds the Spotify login, so this runs in the app each time it opens; the days it stayed closed are caught up.
// sp.auto = { id, name, since: first issue date to add, done: [dates], miss: { date: work }, tried: { date: day }, error }
export const autoPlaylist = () => store.get("sp.auto");
export function setAutoPlaylist(p, since) {
  if (!p) { store.del("sp.auto"); return; }
  const old = autoPlaylist();
  // the same playlist keeps its record; another one starts over (what is already in it is never added twice)
  store.set("sp.auto", old?.id === p.id ? { ...old, since, error: "" } : { id: p.id, name: p.name, since, done: [], miss: {}, tried: {} });
}
const updateAuto = (f) => { const a = autoPlaylist(); if (a) store.set("sp.auto", f(a)); };

// Choose the auto-add playlist: resolves to { id, name }, or null when the sheet is closed.
export function choosePlaylist() {
  return new Promise((done) => {
    const sheet = $("#sheet");
    sheet.innerHTML = `<div class="sheet"><h2>每日自動加入的歌單</h2><p class="sub">之後每天的古典錄音都會加進你選的歌單。</p><p class="sub" data-err hidden style="color:var(--red)"></p><div class="list"><p class="sub">讀取你的歌單……</p></div>
      <div class="btns" style="margin-top:14px"><button class="btn ghost" data-close>取消</button></div></div>`;
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; done(v); } };
    sheet.addEventListener("close", () => finish(null), { once: true }); // closed with Esc
    sheet.querySelector("[data-close]").onclick = () => { finish(null); sheet.close(); };
    sheet.showModal();
    const list = sheet.querySelector(".list"), err = sheet.querySelector("[data-err]");
    const take = (p) => { finish({ id: p.id, name: p.name }); sheet.close(); };
    const fail = (e) => {
      if (e.code === "auth") { sheet.close(); report(e); return; }
      list.querySelectorAll("button").forEach((b) => (b.disabled = false));
      err.textContent = e.message;
      err.hidden = false;
    };
    myPlaylists().then(({ def, own }) => {
      list.innerHTML = playlistRows(def, own);
      list.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => take({ id: b.dataset.id, name: b.dataset.name })));
      const nb = list.querySelector("[data-new]");
      if (nb) nb.onclick = () => { list.querySelectorAll("button").forEach((b) => (b.disabled = true)); createDefault().then(take, fail); };
    }, (e) => { if (e.code === "auth") fail(e); else list.innerHTML = `<p class="sub">${esc(e.message)}</p>`; });
  });
}

// Everything already in the playlist, read once per run, so a piece added by the button or on another device
// never goes in twice.
async function playlistUris(id) {
  const out = new Set();
  let path = `/playlists/${id}/items?limit=50`;
  while (path && out.size < 3000) {
    const page = await api(path);
    for (const x of page.items || []) { const u = x?.item?.uri || x?.track?.uri; if (u) out.add(u); }
    path = page.next ? page.next.replace(API, "") : null;
  }
  return out;
}

let autoRun = null;
// `dates`: published issues that have a music article. `musicOf(date)`: that day's music block (null if none).
export function autoAdd(dates, musicOf) {
  return autoRun || (autoRun = runAuto(dates, musicOf).catch(() => {}).finally(() => { autoRun = null; }));
}
async function runAuto(dates, musicOf) {
  const a = autoPlaylist();
  if (!a || !isLoggedIn() || !navigator.onLine) return;
  const today = new Date().toDateString();
  const todo = dates.filter((d) => d >= a.since && !a.done.includes(d)).sort();
  let have = null;
  const added = [];
  for (const d of todo) {
    if (autoPlaylist()?.id !== a.id) return; // turned off or changed meanwhile
    let b;
    try { b = await musicOf(d); } catch { continue; } // offline: next time
    if (!b?.spotify) { updateAuto((x) => ({ ...x, done: [...x.done, d] })); continue; }
    const sp = b.spotify;
    // A piece that found no match is looked up again once a day, or at once after the reader picked a version.
    if (a.tried?.[d] === today && !store.get(cacheKey(sp))) continue;
    const n = (b.movements || []).length || 1;
    try {
      const r = await resolve(sp, { count: n });
      // Only the editor's tracks or a clean match go in unattended; more tracks than movements means the search was unsure.
      if (!r?.tracks?.length || (r.source !== "editor" && r.tracks.length > n)) {
        updateAuto((x) => ({ ...x, miss: { ...x.miss, [d]: b.work }, tried: { ...x.tried, [d]: today } }));
        continue;
      }
      const uris = r.tracks.map((id) => `spotify:track:${id}`);
      have ||= await playlistUris(a.id).catch((e) => { if (e.code === "auth" || /404/.test(e.message)) throw e; return new Set(); });
      const fresh = uris.filter((u) => !have.has(u));
      if (fresh.length) await api(`/playlists/${a.id}/items`, { method: "POST", body: JSON.stringify({ uris: fresh }) });
      fresh.forEach((u) => have.add(u));
      updateAuto((x) => { const miss = { ...x.miss }; delete miss[d]; return { ...x, done: [...x.done, d].slice(-400), miss, error: "" }; });
      if (fresh.length) added.push(b.work);
    } catch (e) {
      // A TypeError from fetch is the network, not Spotify: Safari says "Load failed", Chrome "Failed to fetch".
      const msg = e.code === "auth" ? "Spotify 登入已過期，重新連結後會自動補上。"
        : /404/.test(e.message) ? `找不到歌單「${a.name}」，請重新選擇。`
        : e instanceof TypeError ? "自動加入暫停：剛才連不上 Spotify（多半是網路不穩），下次打開晨報會再試。"
        : `自動加入暫停：${e.message}`;
      updateAuto((x) => ({ ...x, error: msg }));
      return; // try again next time the app opens
    }
  }
  // The run went through — with or without anything to add — so an earlier failure's note comes off the settings page.
  if (autoPlaylist()?.id === a.id && autoPlaylist()?.error) updateAuto((x) => ({ ...x, error: "" }));
  if (added.length) toast(added.length === 1 ? `今日古典已加入「${a.name}」` : `已把 ${added.length} 期古典加入「${a.name}」`);
}

function versionSheet(sp, current, onPick) {
  const sheet = $("#sheet");
  const cands = current?.candidates || [];
  sheet.innerHTML = `<div class="sheet"><h2>選擇錄音版本</h2><p class="sub">搜尋「${esc(sp.query)}」的結果。本報指定：${esc(sp.artist_hint || "")}</p>
    <div class="list">${cands.map((c) => `<button class="opt" data-id="${esc(c.id)}">${esc(c.name)}<small>${esc(c.artists)} ${esc(c.year)}</small></button>`).join("") || '<p class="sub">沒有其他候選。</p>'}</div>
    <div class="btns" style="margin-top:14px"><button class="btn ghost" data-close>取消</button></div></div>`;
  sheet.querySelector("[data-close]").onclick = () => sheet.close();
  sheet.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => { sheet.close(); onPick(b.dataset.id); }));
  sheet.showModal();
}

// ——— Music card in the article ———
export function renderMusic(b) {
  const sp = b.spotify || {};
  const el = document.createElement("section");
  el.className = "music";
  const mv = b.movements || [];
  // Where the page can play whole tracks itself, the in-app button is the main way to listen again.
  const full = streamable();
  const itp = isWebKitITP() && !full;
  let state = null, loading = null;
  if (full) preloadPlayer().catch(() => {});

  const searchUrl = `https://open.spotify.com/search/${encodeURIComponent(sp.query || b.work_original || b.work)}`;
  const title = (i) => `${b.composer?.split("（")[0] || ""}・${b.work}${mv[i] ? `　${mv[i]}` : ""}`;
  // One lookup at a time: the background resolve and a tap on a button share it.
  const load = () => loading || (loading = resolve(sp, { count: mv.length }).finally(() => { loading = null; }));

  function draw() {
    const ready = state?.tracks?.length;
    const match = state?.source === "search" ? `<p class="match">${state.substitute ? `本期指定的錄音（${esc(sp.artist_hint)}）在 Spotify 上找不到，先對應到另一個版本：` : "已對應錄音："}${esc(state.albumName)}｜${esc(state.artists)}${state.year ? `（${esc(state.year)}）` : ""}${state.loose ? "（曲名未能逐一核對，依專輯曲序對應）" : ""}・<a href="#" data-ver>換一個版本</a></p>`
      : state?.source === "none" ? `<p class="match">在 Spotify 找不到完全相符的錄音・<a href="#" data-ver>從搜尋結果挑選</a></p>` : "";
    // Where WebKit limits the embed to previews, opening Spotify itself (first movement first) is the main way to listen.
    const openUrl = itp && state?.tracks?.[0] ? `https://open.spotify.com/track/${state.tracks[0]}` : state?.album ? `https://open.spotify.com/album/${state.album}` : searchUrl;
    const listenBtn = `<button class="btn${itp ? " ghost" : ""}" type="button" data-listen>${ICON.play}在 App 內收聽</button>`;
    const addBtn = `<button class="btn gold" type="button" data-add>${ICON.plus}加入 Spotify 歌單</button>`;
    const openBtn = `<a class="btn${itp ? "" : " ghost"}" href="${esc(openUrl)}" target="_blank" rel="noopener">${ICON.ext}在 Spotify 開啟</a>`;
    el.innerHTML = `
      <div class="composer">${esc(b.composer)}</div>
      <div class="work">${esc(b.work)}</div>
      ${b.work_original ? `<div class="orig">${esc(b.work_original)}</div>` : ""}
      <div class="m-meta">${[b.composed && `作於 ${esc(b.composed)}`, b.duration && esc(b.duration)].filter(Boolean).join("・")}<br>
        本期錄音：${esc(b.performers)}<br>${esc(b.recording)}</div>
      ${mv.length ? `<ol class="mv">${mv.map((m, i) => `<li><button type="button" data-play="${i}" aria-label="播放 ${esc(m)}" ${ready && state.tracks[i] ? "" : "disabled"}>${ICON.play.replace("<svg", '<svg width="13" height="13"')}</button><span>${esc(m)}</span></li>`).join("")}</ol>` : ""}
      ${match}
      <div class="btns">${itp ? openBtn + addBtn + listenBtn : listenBtn + addBtn + openBtn}</div>
      ${itp ? `<p class="match" style="margin-top:10px">這個瀏覽器會擋住內嵌播放器讀取你的 Spotify 登入，「在 App 內收聽」可能只能試聽約 30 秒；完整收聽請按「在 Spotify 開啟」。${isLoggedIn() ? "到「設定」重新連結一次 Spotify（需要 Premium），之後就能在 App 內聽整首。" : ""}</p>` : ""}
      ${!isLoggedIn() && !sp.tracks?.length ? `<p class="match" style="margin-top:10px">第一次使用請先連結 Spotify，App 會依本期指定的錄音自動找到曲目。</p>` : ""}`;
    el.querySelector("[data-listen]").onclick = () => act("listen");
    el.querySelector("[data-add]").onclick = () => act("add");
    el.querySelectorAll("[data-play]").forEach((x) => (x.onclick = () => play(state.tracks[Number(x.dataset.play)], title(Number(x.dataset.play)), state.tracks)));
    const ver = el.querySelector("[data-ver]");
    if (ver) ver.onclick = (e) => { e.preventDefault(); versionSheet(sp, state, pick); };
  }

  // The reader picked a recording in the version sheet: resolve that album only, reusing the search results.
  async function pick(id) {
    try {
      const s = await resolve(sp, { albumId: id, candidates: state?.candidates, count: mv.length });
      if (!s) { await connect(); return; }
      state = s;
      draw();
      if (s.source === "none") toast("這個版本找不到對應曲目，請換一個");
    } catch (e) { report(e); }
  }

  async function ensure() {
    if (state?.tracks?.length) return true;
    if (state?.source === "none") return false; // already looked; the reader picks from the search results
    if (!sp.tracks?.length && !isLoggedIn()) {
      if (!hasClient()) { window.open(searchUrl, "_blank", "noopener"); return false; }
      await connect();
      return false;
    }
    state = await load();
    draw();
    return Boolean(state?.tracks?.length);
  }

  async function act(kind) {
    if (kind === "listen" && streamable()) primePlayer(); // inside the tap, before anything waits
    try {
      if (!(await ensure())) { if (state?.source === "none") toast("找不到相符錄音，請從搜尋結果挑選"); return; }
      if (kind === "listen") await play(state.tracks[0], title(0), state.tracks);
      else {
        if (!isLoggedIn()) { await connect(); return; }
        await addToPlaylist(state.tracks.map((id) => `spotify:track:${id}`), `${b.work}｜${b.performers}`);
      }
    } catch (e) { report(e); }
  }

  draw();
  if (sp.tracks?.length || isLoggedIn()) load().then((s) => { state = s; draw(); }).catch(() => {});
  return el;
}

// ——— One piece outside the music column (the 降臨節月曆's window, advent.js) ———
// The article's 「在 App 內收聽」 for a piece with no card of its own: the same lookup (query, artist_hint, track_filter),
// the same player and the same ways out — not linked: Spotify's search page (no client ID) or the sign-in; another
// performer's recording: said so; nothing found: the version sheet. Nothing here adds to a playlist (autoAdd takes the
// music column's pieces only). `max`: play no more of the matched tracks than this (0: all of them).
// lookUp: the one lookup that opening the door (advent.js looks ahead) and 播放 share. One search at a time, and a
// search that found nothing is kept for this visit, so the next tap opens the version sheet at once instead of
// searching again; what is found, and a recording picked in the sheet, resolve keeps itself, as in the column.
const lookups = new Map();
export function lookUp(sp) {
  const key = cacheKey(sp);
  if (!lookups.has(key)) lookups.set(key, resolve(sp, { count: 1 }).then(
    (s) => { if (!s?.candidates || s.tracks?.length) lookups.delete(key); return s; },
    (e) => { lookups.delete(key); throw e; }));
  return lookups.get(key);
}
export async function listen(sp, title, { max = 0 } = {}) {
  if (streamable()) primePlayer(); // inside the tap, before anything waits
  if (!isLoggedIn()) {
    if (!hasClient()) window.open(`https://open.spotify.com/search/${encodeURIComponent(sp.query)}`, "_blank", "noopener");
    else await connect();
    return;
  }
  const go = (s) => {
    // A picked album none of whose track titles passed the filter: its first track, and the reader told so (the
    // column's card says 「曲名未能逐一核對」 under the same circumstances).
    if (s.loose) toast("曲名未能逐一核對，先放這張專輯的第一軌");
    return play(s.tracks[0], title, max ? s.tracks.slice(0, max) : s.tracks);
  };
  try {
    const s = await lookUp(sp);
    if (s?.tracks?.length) {
      if (s.substitute) toast(`指定的錄音（${sp.artist_hint}）在 Spotify 上找不到，先放另一個版本`);
      await go(s);
      return;
    }
    versionSheet(sp, s, async (id) => {
      try {
        const p = await resolve(sp, { albumId: id, candidates: s?.candidates, count: 1 });
        if (p?.tracks?.length) { lookups.delete(cacheKey(sp)); await go(p); } else toast("這個版本找不到對應曲目，請換一個");
      } catch (e) { report(e); }
    });
  } catch (e) { report(e); }
}
