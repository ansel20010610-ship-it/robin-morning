// 宮殿穿堂 (Enfilade), photographic (共同底子, 2026-11-29 night; the owner picked 丙 照片級 and, for its light, 乙 暗一階).
// 收藏 is a wing of a Viennese palace, room after room with the doorways in one line, the garden and its wishing pool
// beyond the ballroom's French doors. Every room is a set of photographs rendered in Blender (共同底子/blender), one
// per station (where the camera stands) and per hour (seven: sunrise … night, the key frames of salon.js lightAt):
// the page shows the two around the minute, one faded over the other. What changes (the counts on the brass, the
// candles lit on the wreath, the doorways to tap) is DOM laid on the picture by four corners rendered with it
// (matrix3d). Walking from one doorway to the next, and turning from a threshold to a room's wall, is the camera itself
// moving: every pixel of the nearest pictures carried by its own depth onto the camera where it stands (palace/walkgl.js,
// one WebGL2 canvas; see 「moves by depth」 below). Without WebGL2 (or ?nogl=1) the step is the picture drawn three times
// by depth and enlarged, the turn a slide: only transform and opacity move, on canvases made before the move is taken.
// The data is assets/palace/suite.js (written by 共同底子/blender/post/suite.py, never by hand).
import { esc, twNow, ROBIN_PATHS, store } from "./util.js";
import { lightAt, swiped } from "./salon.js";
import { sunTimes } from "./wetter.js";
import { advent } from "./feasts.js";
import { calm } from "./motion.js";
import * as P from "./palace/suite.js";
import { ROOMS } from "./palace/rooms.js"; // each room's own DOM on its pictures (assets/rooms/<key>.js), listed by the integration
import { glReady, glView, glHas, glKeep, glStats, glDraw, glWarm, glAlive, glFree, glEpoch, glStale, glWatch, depthOf, depthKeep, qAt } from "./palace/walkgl.js"; // moves by depth (WebGL2): the camera itself walks and turns

const W = P.RES[0], H = P.RES[1], DIR = "assets/palace/";
const f = (n) => (Math.round(n * 100) / 100).toString();
// A threshold's own address (the owner, 11-30: 「我要走進房間 我滑再轉頭」; the address is 編輯部自訂): walking on into a room
// stops at its threshold, #/saved/<room>, looking on; the antechamber's stays #/saved, a room's pages keep theirs (#/shelf).
// Made here, from suite.js's ORDER, and nowhere else.
const ROUTES = { ...P.ROUTES };
P.ORDER.forEach((id, i) => { if (i) ROUTES[`#/saved/${P.ST[id].room}`] = id; });
const ADDR = Object.fromEntries(Object.entries(ROUTES).map(([r, id]) => [id, r])); // a station's address (a threshold's own the last made)
// the page at an address, if it is a station of the palace: the station's id, else null
export const station = (h) => ROUTES[String(h || "").replace(/\/+$/, "")] || null;
// Each history entry, as it is made, keeps the address it was made from (before app.js's route() stamps it: this module is
// evaluated first): a step back within the palace is the browser's own back when the entry before is where it goes back to.
// LASTHASH：最近一次換網址從哪裡到哪裡（子畫面退回房間站時，引擎認「是不是從 enterSub 進去的那一頁回來」用；二、1）
let LASTHASH = { from: "", to: "" };
if (typeof addEventListener === "function") addEventListener("hashchange", (e) => {
  try { LASTHASH = { from: new URL(e.oldURL).hash || "#/", to: new URL(e.newURL).hash || "#/" }; } catch { /* ignore */ }
  if (history.state == null) { try { history.replaceState({ efPrev: new URL(e.oldURL).hash || "#/" }, ""); } catch { /* ignore */ } }
});
// which drawer of 收藏 (app.js DRAWERS) a room's brass counts
const DRAWER = { bibliothek: "shelf", musikzimmer: "records", galerie: "museum", kupferstich: "prints", schreibkabinett: "poems",
  muenzkabinett: "medals", kartenzimmer: "world" };

// ——— the hour: the two pictures around the minute (the key frames of salon.js lightAt's DAY) ———
const KEYS = [["night", "R", -80], ["sunrise", "R", 15], ["morning", "R", 160], ["noon", "N", 0], ["afternoon", "S", -95],
  ["golden", "S", -30], ["dusk", "S", 30], ["night", "S", 75]];
const hm = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export function slotMix(m, rise, set) {
  let R = hm(rise), S = hm(set);
  if (!(R + 240 < S)) [R, S] = [370, 1040];
  const at = { R, N: (R + S) / 2, S }, K = KEYS.map(([k, a, d]) => [at[a] + d, k]);
  if (m <= K[0][0] || m >= K[K.length - 1][0]) return { a: "night", b: "night", t: 0 };
  const j = K.findIndex(([t]) => t > m), [t0, a] = K[j - 1], [t1, b] = K[j], u = (m - t0) / (t1 - t0);
  return { a, b, t: u * u * (3 - 2 * u) };
}
const minutes = () => (Number.isFinite(window.__efMinutes) ? window.__efMinutes : twNow().minutes);
const nowMix = () => { const { rise, set } = sunTimes(); return slotMix(minutes(), rise, set); };
// a station's pictures today: a variant if one holds (the room still empty under its white cloths, Christmas in the
// antechamber…), else its own; `when` is "empty" (that room's drawer has nothing yet) or "MM-DD..MM-DD" (each year)
let EMPTY = new Set();
function inDays(when, md) { const [a, b] = when.split(".."); return a <= b ? md >= a && md <= b : md >= a || md <= b; }
function slotsOf(id) {
  const S = P.ST[id], md = twNow().date.slice(5);
  for (const v of S.variants || []) if (v.when === "empty" ? EMPTY.has(S.room) : v.when && v.when.includes("..") && inDays(v.when, md)) return v.slots;
  return S.slots;
}
const src = (id, k) => { const s = slotsOf(id); return DIR + (s[k] || s.noon || Object.values(s)[0]); }; // a station rendered at fewer hours: its noon

// ——— DOM on the picture: a w×h box carried onto four corners (tl, tr, br, bl, picture pixels) ———
function quadMatrix(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, k = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const den = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / den; k = (dx1 * sy - sx * dy1) / den; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map((v) => +v.toFixed(8)).join(",")})`;
}
const bbox = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
// the light on an anchor at this hour, 0..1 of its noon brightness (post/station.py measured it under each picture)
function lit(an, mix) {
  const L = an.light; if (!L) return 1;
  const v = (k) => (L[k] ? (L[k][0] + L[k][1] + L[k][2]) / 3 : 128), n = Math.max(1, v("noon"));
  return Math.min(1.3, (v(mix.a) * (1 - mix.t) + v(mix.b) * mix.t) / n);
}

// the Advent wreath's candles lit today (advent.js's count: one more on each Sunday of Advent), none outside Advent
function candles(date) {
  const y = Number(date.slice(0, 4)), first = advent(y);
  if (date < first || date > `${y}-12-24`) return 0;
  return [0, 7, 14, 21].filter((k) => new Date(Date.parse(first) + k * 864e5).toISOString().slice(0, 10) <= date).length;
}
const countLine = (room, by) => { const x = by[DRAWER[room]]; return x ? (x.count ? `${x.count} ${x.unit}` : x.unit) : ""; };
// ——— 新到小銅點（二、5；社長 2026-11-25 挑的樣張，舊客廳 salon.js newDot）：通往有新東西那一間的門，門楣下那塊銅牌上緣正中亮一顆金點 ———
// 哪一間有新到：app.js drawEnfilade 給的 d.fresh（museum／records／prints，freshIn 的日期），再對一次 rm.salon.seen——長廊在宮殿裡就清
// （galerie.js），d 是進宮殿那一刻的，走回來時可能已經看過了。清只在原本 saw() 的時機（頁面 arrive、長廊），路過門檻不清。
// 只亮在讀得清的銅牌（有字的那些）；畫在銅牌裡面，跟它同一個深度、同一個轉換，走路轉身時跟著動、讀不清時跟著淡掉。
// 樣子照 newDot：一圈暖光（半徑 2.9 顆）、偏右下一點的影子、球面金（亮點在左上）；球的直徑在手機上約 8.5 點（圖 17 px），不跟著銅牌大小變。
// 畫成 CSS 漸層（不用 SVG 漸層 id：走路時同一塊銅牌會有好幾份）。只是畫著，不動。
const ND_PX = 8.5; // 球的半徑，圖的像素（手機 8.5 點寬，dpr 2 的圖 1 點＝2 px）
function isNew(d, room) {
  const k = DRAWER[room], f = d.fresh?.[k];
  return Boolean(f) && !(store.get("salon.seen", null)?.[k] || []).includes(f);
}
function newDot(w, px) { // w：銅牌盒子的寬（單位）；px：它在圖上有多寬
  const R = (ND_PX * w) / px, g = 2.9 * R, f2 = (n) => f(n);
  return `<i class="pl-nd" aria-hidden="true" style="position:absolute;left:${f2(w / 2 - g)}px;top:${f2(-g)}px;width:${f2(2 * g)}px;height:${f2(2 * g)}px;border-radius:50%;background:radial-gradient(closest-side, rgba(255,226,150,.85), rgba(255,206,110,.35) 45%, rgba(255,200,100,0))">`
    + `<i style="position:absolute;left:${f2(g - 1.023 * R + 0.097 * R)}px;top:${f2(g - 1.023 * R + 0.177 * R)}px;width:${f2(2.046 * R)}px;height:${f2(2.046 * R)}px;border-radius:50%;background:rgba(40,20,0,.45)"></i>`
    + `<i style="position:absolute;left:${f2(g - R)}px;top:${f2(g - R)}px;width:${f2(2 * R)}px;height:${f2(2 * R)}px;border-radius:50%;background:radial-gradient(circle ${f2(1.4 * R)}px at 38% 34%, #fffbe8, #f6d36a 35%, #c08a1e 80%, #7a520c)"></i></i>`;
}

function overlays(id, d, mix) {
  const S = P.ST[id], by = Object.fromEntries(d.drawers.map(([k, name, count, unit]) => [k, { name, count, unit }]));
  let s = "";
  for (const p of S.plaques || []) { // the brass under a lintel: what is inside (cut and filled with black wax)
    const t = countLine(p.room, by), [x0, , x1] = bbox(p.quad);
    if (!t || x1 - x0 < 80) continue; // too far to be read: the brass as it was rendered
    const w = Math.round(p.size[0] * 1000), h = Math.round(p.size[1] * 1000), fs = Math.min(86, (w * 0.8) / Math.max(2.2, [...t].length * 0.92));
    s += `<div class="pl-plaque" data-pid="${esc(p.id)}"${p.d ? ` data-d="${p.d}"` : ""} style="width:${w}px;height:${h}px;font-size:${f(fs)}px;--l:${f(lit(p, mix))};transform:${quadMatrix(w, h, p.quad)}"><span>${esc(t)}</span>${isNew(d, p.room) ? newDot(w, x1 - x0) : ""}</div>`;
  }
  const n = candles(twNow().date);
  (S.flames || []).slice(0, n).forEach((fl, i) => {
    const [x0, y0, x1, y1] = bbox(fl.quad), cx = (x0 + x1) / 2, sz = Math.max(4, (y1 - y0));
    s += `<i class="pl-flame"${fl.d ? ` data-d="${fl.d}"` : ""} style="left:${f(cx)}px;top:${f(y1)}px;--s:${f(sz / 40)};--d:${f(i * 0.37)}s"><i></i></i>`;
  });
  const R = ROOMS[S.room];
  if (R?.overlay) s += R.overlay(id, d, { mix, quadMatrix, bbox, lit, W, H, st: S });
  s += ROOMS.ballsaal?.strayHtml?.(id, d, { mix, quadMatrix, bbox, lit, W, H, st: S }) || ""; // 百靈誌三、12：今天溜出溫室的那一隻（坐在牠那一間的門檻站）
  if (d.bird && S.bird) s += `<svg class="pl-robin" viewBox="6 16 54 38" style="left:${f(S.bird[0])}px;top:${f(S.bird[1])}px;width:${f(S.bird[2])}px" aria-hidden="true">${ROBIN_PATHS.replace(/class="e-robin"/g, 'fill="#c0562a"').replace(/class="e-(wing|legs)"/g, 'fill="none" stroke="#2a1a10"').replace(/class="e-[a-z]+"/g, 'fill="#2a1a10"')}</svg>`;
  return s;
}
// a doorway leads to the next room's threshold once that is built (else, as before, opens that room's page as it is)
const isDoor = (h) => /^door\d+\.opening$/.test(h.id);
function doorTo(h) { const id = station(h.route), ax = id && axisOf(id); return isDoor(h) && ax && P.ORDER.includes(ax) ? ADDR[ax] : h.route; }
// where a step back goes: from a room's page its threshold, from a threshold the one before (none from the antechamber)
const backOf = (id) => (P.ST[id]?.kind === "page" ? P.ST[id].axis : P.ORDER[P.ORDER.indexOf(id) - 1] || null);
function backLink(el, id) { const b = backOf(id); el.hidden = !b; el.href = ADDR[b] || "#/saved"; el.setAttribute("aria-label", `退回${P.NAMES?.[P.ST[b]?.room]?.[0] || "前廳"}`); }
function hotspots(id, d) {
  const S = P.ST[id];
  return (S.hot || []).map((h) => {
    const [x0, y0, x1, y1] = bbox(h.quad), to = doorTo(h), built = station(to);
    return `<a class="pl-door" href="${esc(to)}" style="left:${f((x0 / W) * 100)}%;top:${f((y0 / H) * 100)}%;width:${f(((x1 - x0) / W) * 100)}%;height:${f(((y1 - y0) / H) * 100)}%" aria-label="${built ? "走進" : "打開"}${esc(h.label || "")}"></a>`;
  }).join("");
}
function stationHtml(id, d, mix) {
  return `<div class="pl-st" data-id="${id}"><img class="pl-im" src="${src(id, mix.a)}" alt="" draggable="false"><img class="pl-im b" src="${src(id, mix.b)}" style="opacity:${f(mix.t)}" alt="" draggable="false"><div class="pl-ov">${overlays(id, d, mix)}</div></div>`;
}
// ——— 門檻兩側的直排金字（一、8；社長 12-06 23:2x「在子畫面那側要有直的金字注記子畫面的方向與內容」）———
// 門檻站上，有內頁站的那一側寫那一站的名字（suite.js ST[id].label，房間的 STATIONS 給的，不在這裡手寫）。左右照 yaw 判，跟
// pageToward 同一條：yaw 比門檻大（+90，左牆）寫在畫面左側，小（−90，右牆）寫在右側；loc 的 x 不準（版畫室畫架 x −0.65 在右牆）。
// 前廳的平面圖 yaw 0，不算側邊。樣子：社長 12-07 20:2x「直排金字選旁邊一條線的」——字靠畫面邊那一側一條細金線（線中間一個朝外
// 的小尖，編輯部自訂）。只在門檻站、站定時看得到，跟房名同一套（style.css .pl-side 看 .pl 的 data-kind 與 .moving）；不收點擊。
function sideHtml(ax) {
  if (P.ST[ax]?.kind !== "axis") return "";
  return [[1, "l"], [-1, "r"]].map(([sg, s]) => { const pg = pageToward(ax, sg), t = pg && P.ST[pg].label; return t ? `<div class="pl-sd" data-s="${s}"><b>${esc(t)}</b><i></i></div>` : ""; }).join("");
}
function sideAt(at) { // arrived: the words of this room's threshold (at a page they stay, hidden)
  const el = live.root.querySelector(".pl-side"), ax = axisOf(at);
  if (el && el.dataset.at !== ax) { el.dataset.at = ax; el.innerHTML = sideHtml(ax); }
}

// d: { drawers: app.js's DRAWERS, bird (a 特供版 phone), at: a station id, enter }
const emptyRooms = (d) => new Set(Object.entries(DRAWER).filter(([, k]) => d.drawers.some(([dk, , n]) => dk === k && !n)).map(([room]) => room));
export function enfiladeHtml(d) {
  EMPTY = emptyRooms(d);
  const mix = nowMix(), b = backOf(d.at);
  return `<div class="pl" data-at="${d.at}" data-kind="${esc(P.ST[d.at]?.kind || "")}" aria-label="收藏：宮殿穿堂">
    <i class="pl-sky" aria-hidden="true"></i>
    <div class="pl-box">${stationHtml(d.at, d, mix)}</div>
    <div class="pl-hot">${hotspots(d.at, d)}</div>
    <a class="sc-back pl-back"${b ? "" : " hidden"} href="${esc(ADDR[b] || "#/saved")}" aria-label="退回${esc(P.NAMES?.[P.ST[b]?.room]?.[0] || "前廳")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></a>
    <div class="pl-name" data-room="${esc(P.ST[d.at]?.room || "")}"${NAME_OFF.has(d.at) ? ' style="opacity:0"' : ""} aria-live="polite">${nameHtml(P.ST[d.at]?.room)}</div>
    <div class="pl-side" data-at="${esc(axisOf(d.at))}" aria-hidden="true">${sideHtml(axisOf(d.at))}</div>
  </div>`;
}

// ——— the room's name under the picture (社長 11-30 點樣張「甲」: gold, no ground; 中文 large, the German small) ———
// It stays put on the screen. Walking, it goes as the doorway comes near and the next room's comes once through it:
// each threshold station stands just past its doorway, so on the way in the doorway is crossed near the end of the
// step, on the way back near its start. In a run of steps (the plan) only the room arrived at is named.
// Stations where it is not written: 近看平面圖, whose gold frame runs along the bottom under it (社長 11-30
// 「近看平面圖修正一下就好」); the plan names every room itself. It goes as the eyes turn to the plan, comes back as they turn away.
const NAME_OFF = new Set(["vorzimmer.plan"]);
function nameHtml(room) { const n = P.NAMES?.[room]; return n ? `<b>${esc(n[0])}</b><i>${esc(n[1])}</i>` : ""; }
function nameTo(room, ms, frames, swap) { // frames: [opacity, offset]…; swap: when (share of ms) the words change, unseen
  const el = live.root.querySelector(".pl-name");
  if (!el) return;
  live.nameA?.cancel(); clearTimeout(live.nameT);
  el.style.opacity = String(frames[frames.length - 1][0]);
  live.nameA = el.animate(frames.map(([opacity, offset]) => ({ opacity, offset })), { duration: ms });
  if (room != null && el.dataset.room !== room) live.nameT = setTimeout(() => { el.dataset.room = room; el.innerHTML = nameHtml(room); }, ms * swap);
}
// step k of n; off0: the walk set out from a station without the name (it is not there to fade), off1: it ends at one
function nameStep(A, B, fw, ms, k, n, off0 = false, off1 = false) {
  const room = P.ST[fw ? B : A].room, out = k === 0 && !off0, inn = k === n - 1 && !off1;
  const F = fw ? { o: [[1, 0], [1, 0.35], [0, 0.65]], i: [[0, 0.75], [1, 1]], s: 0.7 } : { o: [[1, 0], [0, 0.2]], i: [[0, 0.3], [1, 0.6], [1, 1]], s: 0.25 };
  if (out && inn) nameTo(room, ms, [...F.o, ...F.i], F.s);
  else if (out) nameTo(null, ms, [...F.o, [0, 1]]);
  else if (inn) nameTo(room, ms, [[0, 0], ...F.i], 0);
  else if (k === n - 1) nameTo(room, ms, [[0, 0], [0, 1]], 0); // arriving where it stays off: only the words change, unseen
}
// a turn within the room to or from a station without the name (no step on the way): it goes or comes with the turn
function nameTurn(A, B, ms) {
  if (NAME_OFF.has(B) && !NAME_OFF.has(A)) nameTo(null, ms, [[1, 0], [0, 0.45], [0, 1]]);
  else if (NAME_OFF.has(A) && !NAME_OFF.has(B)) nameTo(P.ST[B].room, ms, [[0, 0], [0, 0.4], [1, 1]], 0);
}
function nameAt(at) { // arrived (or no walk: 減少動態): the name as it should stand
  const el = live.root.querySelector(".pl-name"), room = P.ST[at]?.room || "";
  if (!el) return;
  const a = live.nameA;
  if (a?.playState === "running") { a.finished.then(() => { if (mounted() && live.at === at) nameAt(at); }, () => {}); return; }
  clearTimeout(live.nameT); el.style.opacity = NAME_OFF.has(at) ? "0" : "";
  if (el.dataset.room !== room) { el.dataset.room = room; el.innerHTML = nameHtml(room); }
}

let live = null; // { root, box, at, data, mix, moving, rigs }
export const mounted = () => Boolean(live?.root?.isConnected);

// ——— pictures, decoded before they are wanted ———
const IMG = new Map();
function image(url) {
  let p = IMG.get(url);
  if (!p) {
    const im = new Image(); im.decoding = "async"; im.src = url;
    // (not loaded — offline a moment, a picture not yet kept: not kept broken, it is asked for again the next time it is wanted)
    p = (im.decode ? im.decode() : new Promise((r) => { im.onload = r; })).then(() => im, () => { if (!im.naturalWidth && IMG.get(url) === p) IMG.delete(url); return im; });
    IMG.set(url, p);
    if (IMG.size > 40) IMG.delete(IMG.keys().next().value);
  }
  return p;
}
const mixImages = (id, mix) => Promise.all([image(src(id, mix.a)), image(src(id, mix.b))]);
// 只留這一間和前後各兩間的圖與深度（建議 8，編輯部自訂：iPhone 逛久了不白屏重載）。一張解開的站圖約 5.6 MB（804×1748×4）；
// 圖的網址是 assets/palace/<站>[~變體]/<時段>.<雜湊>，站屬於哪一間照 suite.js；認不出的留著（40 張的上限照舊兜底）。
// GPU 上的圖另由 ready() 收（只留從這一站出發的走路與轉身用得到的）。
function keepNear(at) {
  const i = P.ORDER.indexOf(axisOf(at));
  if (i < 0) return;
  const near = new Set(P.ORDER.slice(Math.max(0, i - 2), i + 3).map((id) => P.ST[id].room));
  const roomOf = (url) => { const id = url.startsWith(DIR) ? url.slice(DIR.length).split("/")[0].split("~")[0] : ""; return P.ST[id]?.room; };
  for (const u of [...IMG.keys()]) { const r = roomOf(u); if (r && !near.has(r)) IMG.delete(u); }
  depthKeep((u) => { const r = roomOf(u); return !r || near.has(r); });
}

// a room's own sky in .pl-sky (三、17 許願池): the room draws it for where the camera stands, at every paint and every frame of a walk
const skyOwn = (pose, mix) => { const el = live.root.querySelector(".pl-sky"); for (const R of Object.values(ROOMS)) R.sky?.(el, pose, mix); };
// the hour's light: the two pictures and the fade between them; the sky behind the panes (salon.js lightAt's sky)
function paint() {
  if (!mounted() || live.moving || live.busy) return;
  const mix = nowMix(), st = live.box.querySelector(".pl-st"), [ia, ib] = st.querySelectorAll(".pl-im"), id = live.at;
  const { rise, set } = sunTimes(), L = lightAt(minutes(), rise, set);
  live.root.querySelector(".pl-sky").style.background = `linear-gradient(${L.sky.map((c, i) => `rgb(${c.map(Math.round).join(",")}) ${i * 33}%`).join(",")})`;
  skyOwn([...P.ST[id].loc.slice(0, 2), P.ST[id].yaw || 0], mix);
  const same = live.mix && live.mix.a === mix.a && live.mix.b === mix.b;
  live.mix = mix;
  if (same) { ib.style.opacity = f(mix.t); return; }
  mixImages(id, mix).then(() => { if (!mounted() || live.at !== id || live.moving || live.busy) return; ia.src = src(id, mix.a); ib.src = src(id, mix.b); ib.style.opacity = f(mix.t); });
}

// ——— the step from one doorway to the next ———
// One station's picture drawn into three canvases — whole, the room (masks.room), its near part (masks.near) — and
// the next station's whole; each scaled about the vanishing point by d / (d − m) for its depth d as the camera
// steps m metres on: the near part fastest, the room, the rooms seen through the doorway, the next picture exact.
function canvasOf(imgs, mix, mask, tone = null) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.drawImage(imgs[0], 0, 0, W, H);
  if (mix.t > 0.003) { x.globalAlpha = mix.t; x.drawImage(imgs[1], 0, 0, W, H); x.globalAlpha = 1; }
  if (tone) toned(x, tone);
  if (mask) { x.globalCompositeOperation = "destination-in"; x.drawImage(mask, 0, 0, W, H); }
  return c;
}
// The dark theme dims every picture (style.css: img { filter: brightness(.93) contrast(1.02) }); a move is drawn on canvases,
// which it does not reach, so each move's first frame came out a little brighter than the station it left and its last
// brighter than the one it reached. toneNow: that filter as k·x + o, read off the station's own img as a move begins (so the
// numbers stay in style.css alone), null when the pictures are not dimmed. walkgl.js draws with it; a canvas drawn as before
// has it put in once, as it is made (toned), never as a filter on the canvas (redone every frame).
function toneNow() {
  const im = live?.root?.querySelector(".pl-st .pl-im");
  if (!im) return live?.tone ?? null;
  let k = 1, o = 0;
  for (const [, fn, v, pc] of String(getComputedStyle(im).filter || "").matchAll(/(brightness|contrast)\(\s*([-\d.e]+)(%?)\s*\)/g)) {
    const a = Number(v) / (pc ? 100 : 1);
    if (!Number.isFinite(a)) continue;
    if (fn === "brightness") { k *= a; o *= a; } else { k *= a; o = a * o + 0.5 * (1 - a); }
  }
  const t = Math.abs(k - 1) < 1e-4 && Math.abs(o) < 1e-4 ? null : [k, o];
  if (live) live.tone = t;
  return t;
}
function toned(x, [k, o]) {
  const d = x.getImageData(0, 0, x.canvas.width, x.canvas.height), a = d.data, lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = k * v + o * 255;
  for (let i = 0; i < a.length; i += 4) { a[i] = lut[a[i]]; a[i + 1] = lut[a[i + 1]]; a[i + 2] = lut[a[i + 2]]; }
  x.putImageData(d, 0, 0);
}
// the rooms beyond a picture's own room: every pixel its room mask does not wholly hold, opaque — so where the room's
// soft edge lets them through, the layer under them never shows (a seam round the far doorway as a step began)
const FAR = new Map();
function farOf(mask) {
  let c = FAR.get(mask.src);
  if (c) return c;
  c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.drawImage(mask, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] < 250 ? 255 : 0;
  x.putImageData(d, 0, 0);
  FAR.set(mask.src, c);
  if (FAR.size > 8) FAR.delete(FAR.keys().next().value);
  return c;
}
// the next picture's edges softened (so it melts into the soft copy under it), and that soft copy
function feather(c, px) {
  const m = document.createElement("canvas"); m.width = W; m.height = H;
  const y = m.getContext("2d"), ramp = (x1, y1, n) => { const g = y.createLinearGradient(0, 0, x1, y1); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(px / n, "#000"); g.addColorStop(1 - px / n, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); return g; };
  y.fillStyle = ramp(W, 0, W); y.fillRect(0, 0, W, H);
  y.globalCompositeOperation = "destination-in"; y.fillStyle = ramp(0, H, H); y.fillRect(0, 0, W, H);
  const x = c.getContext("2d"); x.globalCompositeOperation = "destination-in"; x.drawImage(m, 0, 0); x.globalCompositeOperation = "source-over";
  return c;
}
function softOf(imgs, mix, tone = null) { // a twelfth the size: only the colours and the light are left, as at the edge of the eye when walking
  const c = document.createElement("canvas"); c.width = W / 12; c.height = H / 12;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(imgs[0], 0, 0, c.width, c.height);
  if (mix.t > 0.003) { x.globalAlpha = mix.t; x.drawImage(imgs[1], 0, 0, c.width, c.height); x.globalAlpha = 1; }
  if (tone) toned(x, tone);
  return c;
}
// the next station's wide-angle picture (共同底子/blender/render_wide.py: the same place, the lens widened by k, the
// vanishing point where it was), if it has one: under the next picture as the camera steps on it shows, sharp, the
// rooms just past the doorway that neither picture has (the owner, 2026-11-30: 「往前走的時候 旁邊霧霧的 我不喜歡」;
// without it the soft copy below, a twelfth the size, fills them)
function wideOf(id) {
  const v = (P.ST[id]?.variants || []).find((x) => /^wide:/.test(x.when || ""));
  return v ? { k: Number(v.when.slice(5)) || 1, slots: v.slots } : null;
}
// the pictures a step drawn as before is made of, decoded (rig; 快速走 asks for them all at once, before making any canvas)
function rigPics(A, B, mix) {
  const SA = P.ST[A], SB = P.ST[B], wide = wideOf(B);
  return Promise.all([mixImages(A, mix), mixImages(B, mix), SA.masks?.room ? image(DIR + SA.masks.room) : null, SA.masks?.near ? image(DIR + SA.masks.near) : null,
    wide ? Promise.all([image(DIR + (wide.slots[mix.a] || wide.slots.noon)), image(DIR + (wide.slots[mix.b] || wide.slots.noon))]) : null, SB.masks?.room ? image(DIR + SB.masks.room) : null]);
}
// (when the move cannot be drawn by depth: no WebGL2, ?nogl=1, a variant shown, the pictures at different hours — see glRun)
async function rig(A, B, mix) {
  const tone = toneNow(), key = `${A}>${B}>${mix.a}${mix.b}${mix.t.toFixed(2)}>${tone ? tone.map((v) => v.toFixed(4)).join() : ""}`;
  if (live.rigs.has(key)) return live.rigs.get(key);
  const keep = (r) => {
    live.rigs.set(key, r);
    if (live.rigs.size > 4) live.rigs.delete(live.rigs.keys().next().value);
    return r;
  };
  const SA = P.ST[A], SB = P.ST[B], wide = wideOf(B);
  const [ia, ib, mr, mn, iw, mbr] = await rigPics(A, B, mix);
  // the next picture in two depths when it has its room mask (the owner, 2026-11-30: 「退出的時候遠景會閃」): its room, scaled for its
  // far wall, and the rooms beyond its doorway, scaled for the wall after — one scale for both left the far rooms too small
  // early in the step and the picture behind them too large, two copies of the far doorways crossing as they faded
  const r = { c2: canvasOf(ia, mix, null, tone), c1: canvasOf(ia, mix, mr, tone), c0: canvasOf(ia, mix, mn, tone), cB: iw ? canvasOf(ib, mix, mbr, tone) : feather(canvasOf(ib, mix, mbr, tone), 64), cF: mbr ? canvasOf(ib, mix, farOf(mbr), tone) : null, // with the wide picture under it the next one needs no soft edge
    cW: iw ? canvasOf(iw, mix, null, tone) : softOf(ib, mix, tone),
    wide: iw ? wide.k : 0, move: SB.loc[1] - SA.loc[1], dW: SA.masks?.d_wall ?? 6, dN: SA.masks?.d_next ?? 12, dB: SB.masks?.d_wall ?? Math.max(2, (SA.masks?.d_next ?? 12) - (SB.loc[1] - SA.loc[1])), dBn: mbr ? SB.masks.d_next : 0, z0: (SA.masks?.d_near ?? 3) * 0.85, vp: SA.vp }; // （masks 防空：沒有門洞遮罩的站〔花園 garten.axis〕masks 是 null，照舊畫法走、不出錯；三、17 主線准）
  return keep(r);
}
const smooth = (t) => t * t * (3 - 2 * t), clamp = (x) => Math.max(0, Math.min(1, x));
function frame(r, layers, p) {
  const m = r.move * p, sc = (d) => d / Math.max(0.04, d - m);
  const s0 = sc(r.z0), s1 = sc(r.dW), s2 = sc(r.dN), sB = r.dB / Math.max(0.04, r.dN - m);
  const [l0, l1, l2, lB, lW, lF] = layers;
  if (lF) { lF.style.transform = `scale(${(r.dBn / Math.max(0.04, r.dBn + r.move - m)).toFixed(5)})`; lF.style.opacity = clamp((p - 0.02) / 0.3).toFixed(3); }
  // bottom up: the next picture, wider and soft (what the doorway's camera cannot see: the walls just past the door);
  // this picture as the rooms beyond, fading as the next picture comes in over it; the room and its near part on top
  // the next station wide (scaled as the next picture is, times its lens), else the next picture as taken, soft: it covers the screen
  lW.style.transform = r.wide ? `scale(${(sB * r.wide).toFixed(5)})` : "none";
  lW.style.opacity = clamp((p - 0.01) / 0.05).toFixed(3); // not at the doorway itself: there the sky shows through where the sky is
  l2.style.transform = `scale(${s2.toFixed(5)})`; l2.style.opacity = (1 - clamp((p - 0.04) / 0.34)).toFixed(3);
  lB.style.transform = `scale(${sB.toFixed(5)})`; lB.style.opacity = clamp((p - 0.02) / 0.3).toFixed(3);
  const o1 = m >= r.dW - 0.05 ? 0 : 1 - clamp((s1 - 3.0) / 0.8), o0 = m >= r.z0 - 0.05 ? 0 : 1 - clamp((s0 - 1.8) / 0.6);
  l1.style.opacity = o1.toFixed(3); l1.style.transform = `scale(${o1 > 0 ? s1.toFixed(5) : 1})`;
  l0.style.opacity = o0.toFixed(3); l0.style.transform = `scale(${o0 > 0 ? s0.toFixed(5) : 1})`;
}
// one step, forward (A to B) or back (B to A), `ms` long; `ease` the shape of the walk ("both" alone, "in"/"out"/"none" in a run of steps)
// what is laid on a station's picture (the counts on the brass, the candles' flames, a room's own DOM), for a move to carry
// with that picture — so nothing appears or vanishes at once as a step or a turn begins or ends (the owner, 2026-11-30:
// 「再退回前廳的那一瞬間會閃一下」: the brass's count, a lit candle's halo came in all at once on arriving)
function ovOf(id, mix) {
  const o = document.createElement("div"); o.className = "pl-ov"; o.innerHTML = overlays(id, live.data, mix);
  return o;
}
// `last`: the move that arrives draws the station; one that another move follows leaves its last frame (live.carry) for it;
// `first`: called as its first frame is drawn (the room's name keeps time with the picture)
const still = (me) => mounted() && live === me; // the palace this move began in is still the one on screen (not drawn again)
async function step(A, B, fw, ms, ease, last = true, first = null, pre = null) { // pre: its canvases made already (快速走)
  const me = live, mix = live.mix || nowMix(), r = pre || await rig(A, B, mix);
  if (!still(me)) return;
  const wrap = document.createElement("div"); wrap.className = "pl-walk";
  wrap.style.cssText = `--vx:${f(r.vp[0])}px;--vy:${f(r.vp[1])}px`;
  const layers = [r.c0, r.c1, r.c2, r.cB, r.cW, r.cF];
  for (const c of [r.cW, r.c2, r.cF, r.cB, r.c1, r.c0]) if (c) wrap.append(c);
  // A's things go with A's room as the step leaves it, B's come with B's picture as it arrives (scaled about the vanishing point)
  const oA = ovOf(A, mix), oB = ovOf(B, mix);
  for (const o of [oA, oB]) { o.style.transformOrigin = `${f(r.vp[0])}px ${f(r.vp[1])}px`; wrap.append(o); }
  const ovs = (p) => {
    const m = r.move * p, s1 = r.dW / Math.max(0.04, r.dW - m), sB = r.dB / Math.max(0.04, r.dB + r.move - m);
    oA.style.transform = `scale(${s1.toFixed(5)})`; oA.style.opacity = (1 - clamp(p / 0.12)).toFixed(3);
    oB.style.transform = `scale(${sB.toFixed(5)})`; oB.style.opacity = clamp((p - 0.88) / 0.12).toFixed(3);
  };
  frame(r, layers, fw ? 0 : 1); ovs(fw ? 0 : 1);
  live.box.append(wrap); first?.(ms);
  live.carry?.remove(); live.carry = null;
  const old = live.box.querySelector(".pl-st");
  old.style.visibility = "hidden";
  const e = (t) => (ease === "both" ? smooth(t) : ease === "in" ? t * t : ease === "out" ? 1 - (1 - t) * (1 - t) : t);
  await new Promise((done) => {
    const t0 = performance.now();
    const tick = (now) => {
      const u = Math.min(1, (now - t0) / ms), p = fw ? e(u) : 1 - e(u);
      frame(r, layers, p); ovs(p);
      if (u < 1 && mounted()) live.moving = requestAnimationFrame(tick); else done();
    };
    live.moving = requestAnimationFrame(tick);
  });
  if (!still(me)) return;
  if (!last) { live.carry = wrap; return; } // the next move takes over from this frame: no station drawn between (its plaques' words came and went)
  const to = fw ? B : A;
  old.remove();
  const tmp = document.createElement("div"); tmp.innerHTML = stationHtml(to, live.data, mix);
  const st = tmp.firstElementChild; st.style.visibility = "hidden";
  live.box.append(st); // under the walk's last frame, which is already the station as it stands: shown once its pictures are ready
  await Promise.all([...st.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
  st.style.visibility = "";
  await new Promise((r2) => requestAnimationFrame(() => r2()));
  wrap.remove();
}

// A turn within a room, from its threshold to a page station (or back): the room swings past — the one picture slides
// away the way the eyes turn and fades, the other comes in from the other side. `yaw` from the stations (+90 = left).
async function turn(A, B, ms, last = true, first = null) {
  const me = live, mix = live.mix || nowMix(), [ia, ib] = await Promise.all([mixImages(A, mix), mixImages(B, mix)]);
  if (!still(me)) return;
  const tone = toneNow(), cA = canvasOf(ia, mix, null, tone), cB = canvasOf(ib, mix, null, tone), dy = (P.ST[B].yaw || 0) - (P.ST[A].yaw || 0), sg = dy === 0 ? 1 : Math.sign(dy);
  const wrap = document.createElement("div"); wrap.className = "pl-walk pl-turn";
  const oA = ovOf(A, mix), oB = ovOf(B, mix); oB.style.opacity = "0";
  wrap.append(cB, oB, cA, oA); live.box.append(wrap); first?.(ms);
  live.carry?.remove(); live.carry = null;
  const old = live.box.querySelector(".pl-st"); old.style.visibility = "hidden";
  await new Promise((done) => {
    const t0 = performance.now();
    const tick = (now) => {
      const u = Math.min(1, (now - t0) / ms), e = smooth(u);
      cA.style.transform = oA.style.transform = `translateX(${(sg * W * 0.42 * e).toFixed(1)}px) scale(${(1 + 0.05 * e).toFixed(4)})`; cA.style.opacity = oA.style.opacity = (1 - clamp((e - 0.15) / 0.6)).toFixed(3);
      cB.style.transform = oB.style.transform = `translateX(${(-sg * W * 0.30 * (1 - e)).toFixed(1)}px) scale(${(1.04 - 0.04 * e).toFixed(4)})`; cB.style.opacity = oB.style.opacity = clamp(e / 0.55).toFixed(3);
      if (u < 1 && mounted()) live.moving = requestAnimationFrame(tick); else done();
    };
    live.moving = requestAnimationFrame(tick);
  });
  if (!still(me)) return;
  if (!last) { live.carry = wrap; return; }
  old.outerHTML = stationHtml(B, live.data, mix);
  await Promise.all([...live.box.querySelectorAll(".pl-st img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
  wrap.remove();
}
const axisOf = (id) => (P.ST[id]?.kind === "page" ? P.ST[id].axis : id);

// ——— moves by depth (palace/walkgl.js): the camera itself walks on and turns (the owner, 2026-11-30: 「我要彷彿真的在走」
// 「轉身我也想要彷彿是真的轉身」) ———
// Every station's picture has its depth (a ray per 2×2 pixels), and so do a few pictures rendered on the way (kind "walk" in
// suite.js: a step's look from part-way, a turn's looks at 22.5°, 45°, 67.5°). Each frame the camera is where the move has it
// then (place and yaw), and the two or three pictures nearest that pose are carried pixel by pixel onto it by their depths.
// Its first frame is the station it leaves and its last the station it reaches, as they are. The DOM laid on a station's
// picture (the brass's words, the candles, a room's own) is carried with it, each thing by its own depth (a plane's homography).
// A turn: walking on into the room while turning to the wall, the walk easing off first and the turn settling last (轉身路徑
// below). A step that meets a turn does not stop at the threshold: it ends at speed and the turn takes that speed on.
const F_PX = 1003.2; // the lens in picture pixels (共同底子/blender/palace/camera.py F_PX); every station shares it
const VP = P.ST[P.ORDER[0]]?.vp || [W / 2, H * 0.618];
const TURN_MS = 1400;
const GL_WAIT = 300; // ms a swipe waits for a move's pictures to be on the GPU (else that move is drawn as before)
const RUSH_PREP = 2500; // ms at most a fast walk (快速走) stands waiting for its pictures and canvases (編輯部自訂)
const rad = (d) => (d * Math.PI) / 180;
const ss5 = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
// an ease from slope m0 to slope m1 (cubic Hermite; the steps' own eases are its cases: both 0,0 · in 0,2 · out 2,0 · none 1,1)
const herm3 = (a, m0, m1) => (a * a * a - 2 * a * a + a) * m0 + (3 * a * a - 2 * a * a * a) + (a * a * a - a * a) * m1;
const herm5 = (a, m0) => clamp(m0 * (a - 6 * a ** 3 + 8 * a ** 4 - 3 * a ** 5) + ss5(a)); // from slope m0 to rest, no jolt
// a pose: [x, y, yaw°, z] — z the eye's height (a room's page may stand lower than its threshold: a desk, a crate; the lens stays
// level, the horizon at the vanishing point). A pose given without z (a probe's) is drawn at each picture's own height.
const poseOf = (S) => [S.loc[0], S.loc[1], S.yaw || 0, S.loc[2]];
const zAlong = (a, b, t) => (Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * t : a); // (the same height: a, exactly)
const pick = (slots, k) => (slots[k] ? k : slots.noon ? "noon" : Object.keys(slots)[0]);
// the picture a station shows at this hour, as one key: its slot (a station with noon only shows noon all day), or two and the fade
const pairOf = (slots, mix) => { const a = pick(slots, mix.a), b = mix.t > 0.003 ? pick(slots, mix.b) : a; return a === b ? a : `${a}/${b}/${mix.t.toFixed(2)}`; };
const PROBE = (() => { try { const q = new URLSearchParams(location.search); return { dbg: Number(q.get("dbg")) || 0, only: q.get("only") || "" }; } catch { return { dbg: 0, only: "" }; } })();

// a picture that can be carried by its depth: a station's own, the variant it shows today if that has its own depth, or its wide one
function srcOf(id, wide) {
  const S = P.ST[id];
  if (!S) return null;
  if (wide) {
    const v = (S.variants || []).find((x) => /^wide:/.test(x.when || ""));
    return v?.depth ? { key: id + "~wide", slots: v.slots, depth: v.depth, pose: poseOf(S), k: Number(v.when.slice(5)) || 1, opaque: !S.alpha } : null;
  }
  const sl = slotsOf(id);
  if (sl !== S.slots) { // a variant shown (聖誕樹、白布…): by depth only with its own (its things stand elsewhere), else as before
    const v = (S.variants || []).find((x) => x.slots === sl);
    return v?.depth ? { key: `${id}~${v.key}`, slots: sl, depth: v.depth, pose: poseOf(S), k: 1, opaque: !S.alpha } : null;
  }
  if (!S.depth) return null;
  return { key: id, slots: S.slots, depth: S.depth, pose: poseOf(S), k: 1, opaque: !S.alpha };
}
// on the GPU, one a frame (the pictures drawn into a canvas at the hour, then uploaded): while nothing moves
let UPQ = Promise.resolve();
async function glViewOf(s, mix) {
  const key = `${s.key}|${pairOf(s.slots, mix)}`;
  if (glHas(key)) return glView(key, {});
  const [imgs, q] = await Promise.all([Promise.all([image(DIR + s.slots[pick(s.slots, mix.a)]), image(DIR + s.slots[pick(s.slots, mix.b)])]), depthOf(DIR + s.depth.file)]);
  // (not once 收藏 is left: what was queued then would stay on the GPU after it was let go)
  const up = UPQ.then(() => new Promise((r) => requestAnimationFrame(() => r()))).then(() => (mounted() ? glView(key, { pic: canvasOf(imgs, mix), q, dw: s.depth.w, dh: s.depth.h, step: s.depth.step, k: s.k, pose: s.pose, opaque: s.opaque }) : null));
  UPQ = up.catch(() => {});
  return up;
}
// the pictures of a move, all at one hour (or null: then the move is drawn as before)
async function viewsOf(list, mix) {
  if (list.some((x) => !x.src)) return null;
  const p0 = pairOf(list[0].src.slots, mix);
  if (list.some((x) => pairOf(x.src.slots, mix) !== p0)) return null;
  const vs = await Promise.all(list.map((x) => glViewOf(x.src, mix)));
  return vs.some((v) => !v) ? null : list.map((x, i) => ({ ...x, v: vs[i] }));
}
const GLR = new Map(), RIGS = new Map(); // a move's pictures on the GPU, by its stations and what they show at this hour → Promise<rig | null>; the rigs made
let PENDING = 0;
const MAKING = new Set(); // the GLR promises not settled yet
const rigKey = (kind, A, B, mix) => { const sl = (id) => (srcOf(id) || P.ST[id]).slots; return `${kind}:${A}>${B}|${pairOf(sl(A), mix)}|${pairOf(sl(B), mix)}`; };
const viewKeys = () => new Set([...RIGS.values()].flatMap((x) => [...[x, ...Object.values(x.lines || {})].flatMap((l) => l.path.flatMap((y) => [y.v.key, y.wv?.v.key])), x.wide?.key]).filter(Boolean)); // (推近：每一樣東西那條路上的關鍵格也留著)
// the context as it is now (walkgl.js glReady: made anew if the GPU took it away). One made since the moves here were made: they are
// let go (and each rig keeps the context it was made on, ep: one made on an older one is never drawn)
let GL_EP = -1;
function glNow() {
  const g = glReady(W, H), e = glEpoch();
  if (e !== GL_EP) { GL_EP = e; GLR.clear(); RIGS.clear(); if (HOLD) HOLD.key = ""; }
  return g;
}
function glRig(kind, A, B, mix) {
  glNow();
  const base = `${kind}:${A}>${B}|`, key = rigKey(kind, A, B, mix), ep = glEpoch();
  let p = GLR.get(key);
  if (!p) {
    let stale = false; // the same move at an hour gone by: its pictures go once nothing is being made
    for (const k of [...GLR.keys()]) if (k.startsWith(base)) { GLR.delete(k); RIGS.delete(k); stale = true; }
    PENDING++;
    let failed = false; // (a picture or a depth that would not load: not kept as "cannot", made again the next time it is wanted)
    p = (kind === "step" ? stepRig(A, B, mix) : kind === "wall" ? wallRig(A, B, mix) : kind === "push" ? pushRig(A, mix) : kind === "pushk" ? pushKeysRig(A, mix) : turnRig(A, B, mix)).catch((e) => { console.warn("move by depth off:", e?.message); failed = true; return null; }).then((r) => {
      PENDING--; MAKING.delete(p);
      if (r) r.ep = ep;
      if (r && GLR.get(key) === p) RIGS.set(key, r);
      if (!r && failed && GLR.get(key) === p) GLR.delete(key);
      if (stale && !PENDING) glKeep(viewKeys());
      return r;
    });
    MAKING.add(p);
    GLR.set(key, p);
  }
  return p;
}
// a step along the line of doorways: the two thresholds, the looks rendered on the way, the next threshold's wide look
async function stepRig(A, B, mix) {
  if (!glReady(W, H)) return null;
  const SA = P.ST[A], SB = P.ST[B], M = SB.loc[1] - SA.loc[1];
  const mids = Object.keys(P.ST).filter((id) => { const e = P.ST[id]; return e.kind === "walk" && Math.abs(e.loc[0] - SA.loc[0]) < 1e-3 && !(e.yaw || 0) && e.loc[1] > SA.loc[1] + 0.05 && e.loc[1] < SB.loc[1] - 0.05; })
    .sort((a, b) => P.ST[a].loc[1] - P.ST[b].loc[1]);
  const list = [A, ...mids, B].map((id) => ({ id, src: srcOf(id), m: P.ST[id].loc[1] - SA.loc[1] }));
  const wides = [...mids, B].map((id) => ({ id: id + "~wide", of: id, src: srcOf(id, true), wide: true })).filter((x) => x.src);
  const all = await viewsOf([...list, ...wides], mix);
  if (!all) return null;
  const path = all.filter((x) => !x.wide);
  for (const x of all) if (x.wide) path.find((y) => y.id === x.of).wv = x; // a look's wide one, with it
  return { kind: "step", A, B, M, path };
}
// a turn from a threshold to one of its room's pages: the threshold, the looks on the way (turn.<page>.*), the page
async function turnRig(A, S, mix) {
  if (!glReady(W, H)) return null;
  const SA = P.ST[A], SS = P.ST[S], L = SS.loc[1] - SA.loc[1], dw = (SS.yaw || 0) - (SA.yaw || 0);
  const lam = (e) => 0.5 * (L ? clamp((e.loc[1] - SA.loc[1]) / L) : 0) + 0.5 * (dw ? clamp(((e.yaw || 0) - (SA.yaw || 0)) / dw) : 0);
  const keys = Object.keys(P.ST).filter((id) => P.ST[id].kind === "walk" && id.startsWith(`turn.${S}.`)).sort((a, b) => lam(P.ST[a]) - lam(P.ST[b]));
  // looks on the way farther apart than the lens sees (2·atan(402 / 1003.2) ≈ 43.6°: half-way, the walls between two pictures that
  // far apart are seen by neither, smeared or empty): the turn drawn as before, a slide (35° 編輯部自訂; the 書房's are 22.5° apart)
  const ys = [A, ...keys, S].map((id) => P.ST[id].yaw || 0);
  if (ys.some((y, i) => i && Math.abs(y - ys[i - 1]) > 35)) return null;
  const list = [A, ...keys, S].map((id) => ({ id, src: srcOf(id), lam: lam(P.ST[id]) })), ws = srcOf(A, true);
  const all = await viewsOf(ws ? [...list, { id: A + "~wide", src: ws, wide: true }] : list, mix);
  return all && { kind: "turn", A, S, path: all.filter((x) => !x.wide), wide: all.find((x) => x.wide)?.v || null, wideId: A + "~wide", L, dw, lam };
}
// 沿牆走（一、8）：同一面牆上的兩站（長廊畫廊 wall0…wall3），A 在前、B 在深處（loc[1] 小的在前；往回走用同一副，方向在走的那一段）。
// 只有兩張站圖，沒有路上的關鍵格與廣角圖：兩站 1.9 m、牆在 5 m，兩張各看得到 4 m 寬的牆，走到一半畫面上每一點至少有一張看得到。
async function wallRig(A, B, mix) {
  if (!glReady(W, H)) return null;
  const all = await viewsOf([{ id: A, src: srcOf(A), m: 0 }, { id: B, src: srcOf(B), m: 1 }], mix);
  return all && { kind: "wall", A, B, path: all };
}
// 推近（二、1 共同鏡頭）：這一站自己的圖（跟轉身到這一站那一副共用 GPU 上的同一張）；相機從站往那樣東西走（pushPlan）。
// 路上的關鍵格（push.<錨點>.<位置百分比>，kind walk；共同底子/工具/重算.sh 的 push_keys 照 pushPlan 算的位置）另一副（glRig "pushk"）：
// 一樣東西一條（lines[錨點]），跟一、8 平面圖側移同一套——照走到哪裡（位置投影到 P0→P1 的比例 lam），前後兩張各信多少。
// 分開兩副：只有站圖那副一下就好（圖已在 GPU 上），點得快的時候不等關鍵格載完（PUSHK_WAIT 內沒好就照舊只用站圖）；ready() 先備兩副。
// 只在這些時候用：站顯示的是本來的圖（白布等變體那幾天沒有對應的關鍵格）、每一張都在這一次 pushPlan 的直線上（1 cm 內、同一個 yaw；
// 錨點的框改過、沒重算就不用）、都載得到；不然那一樣東西照舊只用站圖。最後一張在終點（100%）時，終點就用它的位置（差不到 1 mm），
// 停下那一格是它原樣。
const PUSHK_WAIT = 200; // 編輯部自訂：點下去最多等關鍵格那一副多久（ready() 備好了就是 0）
const pushLam = (P0, P1) => { const d = [0, 1, 3].map((i) => P1[i] - P0[i]), n = d.reduce((s, v) => s + v * v, 0) || 1; return (p) => [0, 1, 3].reduce((s, i, k) => s + (p[i] - P0[i]) * d[k], 0) / n; };
// 二、5：門檻站也推近（前廳門檻點信插）。門檻站的 items 也有別間望得到的東西（劃線本、唱片箱…），它們的關鍵格是那一間內頁站的（yaw 不同）：
// 只算朝向跟這一站一樣的。站顯示變體（前廳 12-24～01-06 的聖誕樹 ~weihnacht）時，每一張關鍵格也要顯示同一個變體（有自己的深度）才用；
// 白布（~drape）沒有對應的關鍵格，照舊不用。
const shows = (id) => { const s = srcOf(id); return s ? s.key.slice(id.length) : null; }; // ""＝本來的圖、"~weihnacht"…；null＝不能照深度
const pushIds = (it, A) => (it?.quad ? Object.keys(P.ST).filter((id) => P.ST[id].kind === "walk" && id.startsWith(`push.${it.id}.`) && (!A || Math.abs((P.ST[id].yaw || 0) - (P.ST[A].yaw || 0)) < 0.01)) : []);
const hasPushKeys = (A) => { const v = shows(A); return v != null && (P.ST[A]?.items || []).some((it) => pushIds(it, A).some((id) => shows(id) === v)); };
async function pushRig(A, mix) {
  if (!glReady(W, H)) return null;
  const all = await viewsOf([{ id: A, src: srcOf(A), lam: 0 }], mix);
  return all && { kind: "push", A, path: all };
}
async function pushKeysRig(A, mix) {
  if (!glReady(W, H) || !hasPushKeys(A)) return null;
  const all = await viewsOf([{ id: A, src: srcOf(A), lam: 0 }], mix);
  if (!all) return null;
  const r = { kind: "push", A, path: all, lines: {} }, v = shows(A);
  for (const it of P.ST[A].items || []) {
    const ids = pushIds(it, A);
    if (!ids.length) continue;
    const { P0, P1 } = pushPlan(A, it), lam = pushLam(P0, P1), off = (p) => { const k = lam(p); return Math.hypot(...[0, 1, 3].map((i) => p[i] - (P0[i] + (P1[i] - P0[i]) * k))); };
    const keys = ids.map((id) => ({ id, src: srcOf(id), lam: lam(poseOf(P.ST[id])) })).sort((a, b) => a.lam - b.lam);
    if (ids.some((id) => Math.abs((P.ST[id].yaw || 0) - P0[2]) > 0.01 || off(poseOf(P.ST[id])) > 0.01) || keys.some((k) => !k.src || shows(k.id) !== v || k.lam <= 0.01 || k.lam > 1.01)) continue;
    const vs = await viewsOf([all[0], ...keys], mix).catch(() => null);
    if (!vs) continue;
    const last = keys[keys.length - 1];
    r.lines[it.id] = { kind: "push", A, lam, P0, P1: last.lam > 0.99 ? poseOf(P.ST[last.id]) : P1, path: vs };
  }
  return Object.keys(r.lines).length ? r : null;
}
// 推近那一樣東西用的一副：關鍵格那副有它就是那一條（同一個 GPU 繪圖環境：ep 跟著），沒有就是 null
function pushLine(r, item) {
  const l = r?.lines?.[item];
  if (!l) return null;
  l.ep = r.ep;
  return l;
}
// 點下去／拉回時：那一樣東西有路上的關鍵格、kwait（預設 PUSHK_WAIT）內備得好就用那一條；不然只有站圖那副（等 wait）；GPU 不能用就 null。
// 拉回給 kwait＝SUBV.wait（二、2 整合）：離開宮殿 0.9 秒後 leftPalace 放掉 GPU 上的圖，回來時關鍵格那副（站圖＋5 張＋深度）從頭做，
// 實測 192～314 ms（正午 218～257），常超過 200 ms → 正午拉回 4/4 只用站圖而拉絲。拉回時子畫面的 leave 層還蓋著，本來就肯等 GPU
// SUBV.wait；給 kwait 時兩段合起來不超過 wait（關鍵格等滿了沒好，站圖那副只等剩下的，再不行就放大站圖那一格）。點下去照舊 200 ms（ready() 已備好）。
async function pushRigFor(at, item, mix, wait, kwait) {
  if (glStale() || !glNow()) return null;
  const t0 = performance.now();
  if (hasPushKeys(at)) { const l = pushLine(await Promise.race([glRig("pushk", at, at, mix), nap(kwait ?? PUSHK_WAIT)]), item); if (l) return l; }
  return Promise.race([glRig("push", at, at, mix), nap(kwait == null ? wait : Math.max(0, wait - (performance.now() - t0)))]);
}
// how much each picture is believed at a pose: the two on either side of it along the move (each wholly itself at its own
// pose), and on a step the next threshold's wide look a little, to fill what neither sees (walkgl.js: a picture only counts
// where it sees the nearest surface; one that is sharper there counts for more)
function bracket(path, key, x) {
  let j = 0;
  while (j < path.length - 2 && x > path[j + 1][key]) j++;
  const a = path[j], b = path[j + 1], t = clamp((x - a[key]) / Math.max(1e-6, b[key] - a[key]));
  return [{ view: a.v, w: 1 - t, id: a.id }, { view: b.v, w: t, id: b.id }];
}
function weightsAt(r, pose) {
  let l;
  if (r.kind === "step") {
    const m = pose[1] - P.ST[r.A].loc[1];
    l = bracket(r.path, "m", m);
    // the wide look rendered where the next (else this) look stands, a little, inside the stretch between the two (none at either end)
    const [a, b] = l.map((x) => r.path.find((y) => y.id === x.id)), wv = b.wv || a.wv;
    if (wv) { const t = l[1].w; l.push({ view: wv.v, w: 0.05 * clamp(t / 0.15) * clamp((1 - t) / 0.1), id: wv.id }); }
  } else if (r.kind === "wall") { // 沿牆走：照走到哪裡，兩站各信多少（各在自己那一站時全信自己）
    const ya = P.ST[r.A].loc[1], yb = P.ST[r.B].loc[1];
    l = bracket(r.path, "m", clamp((pose[1] - ya) / (yb - ya || 1)));
  } else if (r.kind === "push") { // 推近：有路上的關鍵格（pushLine）就照走到哪裡，前後兩張；沒有就只有這一站自己那一張
    l = r.lam ? bracket(r.path, "lam", r.lam(pose)) : [{ view: r.path[0].v, w: 1, id: r.path[0].id }];
  } else {
    const lam = r.lam({ loc: pose, yaw: pose[2] });
    l = bracket(r.path, "lam", lam);
    // the threshold's wide look, early in the turn: the walls and floor just beside the camera that neither nearest look has
    if (r.wide) l.push({ view: r.wide, w: 0.05 * clamp(lam / 0.05) * clamp((0.6 - lam) / 0.2), id: r.wideId });
  }
  if (PROBE.only) { const one = [...r.path, ...r.path.filter((x) => x.wv).map((x) => x.wv), ...(r.wide ? [{ v: r.wide, id: r.wideId }] : [])].find((x) => x.id.includes(PROBE.only)); if (one) l = [{ view: one.v, w: 1, id: one.id }]; }
  l.kind = r.kind; // (吊燈殘影乙只在直走用；glDraw 不看它以外的東西)
  return l;
}
// where the camera is at u (0..1) of one part of a move
// 轉身路徑 (編輯部自訂, 11-30): the walk to the wall's place eases in and is done at 85% of the turn (smootherstep: no jolt at
// either end); the yaw begins a beat later (5%) and settles at the end, so the last steps are the body squaring up to the
// shelf. Met at speed from a step (m0), the walk keeps that speed on as it eases off. Back out, the same path in reverse.
// The eye's height (編輯部自訂, 12-01): on a turn it goes with the walk (the same ease as the place, sig), so it has reached the page's
// as the walk is done; on a step it stays (the thresholds stand at one height; were two not, it would go along the step evenly).
function segPose(s, u) {
  const SA = P.ST[s.A];
  // 沿牆走（一、8）：從 A 側移到 B（不轉頭；兩頭緩＝走一間的 "both"），眼高照走的比例
  if (s.kind === "wall") { const SB = P.ST[s.B], e = herm3(u, 0, 0); return [SA.loc[0] + (SB.loc[0] - SA.loc[0]) * e, SA.loc[1] + (SB.loc[1] - SA.loc[1]) * e, SA.yaw || 0, zAlong(SA.loc[2], SB.loc[2], e)]; }
  // 推近／拉回（二、1）：從 s.P0 沿直線到 s.P1（位置與眼高；不轉頭），兩頭緩
  if (s.kind === "push") { const e = herm3(u, 0, 0); return s.P0.map((v, i) => (i === 2 ? v : v + (s.P1[i] - v) * e)); }
  if (s.kind === "step") { const e = herm3(u, s.m0, s.m1), m = s.L * (s.fw ? e : 1 - e), SB = P.ST[s.B]; return [SA.loc[0], SA.loc[1] + m, SA.yaw || 0, zAlong(SA.loc[2], SB?.loc[2], s.L ? m / s.L : 0)]; }
  const SS = P.ST[s.S], v = s.out ? 1 - u : u, a = clamp(v / 0.85), sig = s.m0 ? herm5(a, s.m0) : ss5(a), phi = ss5((v - 0.05) / 0.95);
  return [SA.loc[0] + (SS.loc[0] - SA.loc[0]) * smooth(sig), SA.loc[1] + (SS.loc[1] - SA.loc[1]) * sig, (SA.yaw || 0) + ((SS.yaw || 0) - (SA.yaw || 0)) * phi, zAlong(SA.loc[2], SS.loc[2], sig)];
}
// a plane d metres along the axis of the camera at pose ps, seen by the camera at pose pd: picture px → picture px (3×3, row-major).
// The eyes' heights (pose[3], when both have one): the plane's points move down on the picture by F·(zd − zs) / d as the eye rises
// (walkgl.js does the same for every pixel).
function homog(ps, pd, d) {
  const [cx, cy] = VP, Fp = F_PX, D = rad(ps[2] - pd[2]), c = Math.cos(D), s = Math.sin(D), cd = Math.cos(rad(pd[2])), sd = Math.sin(rad(pd[2]));
  const dx = ps[0] - pd[0], dy = ps[1] - pd[1], tx = (dx * cd + dy * sd) / d, tz = (-dx * sd + dy * cd) / d, wz = (-s * cx) / Fp + c + tz;
  const ty = Number.isFinite(ps[3]) && Number.isFinite(pd[3]) ? (Fp * (pd[3] - ps[3])) / d : 0;
  return [c + (cx * s) / Fp, 0, Fp * ((-c * cx) / Fp - s + tx) + cx * wz, (cy * s) / Fp, 1, -cy + cy * wz + ty, s / Fp, 0, wz];
}
// a wrapper's own box starts at x0, y0: T(−x0,−y0)·H·T(x0,y0), as CSS matrix3d
function m3d(h, x0, y0) {
  const m = [h[0], h[1], h[0] * x0 + h[1] * y0 + h[2], h[3], h[4], h[3] * x0 + h[4] * y0 + h[5], h[6], h[7], h[6] * x0 + h[7] * y0 + h[8]];
  for (let i = 0; i < 3; i++) { m[i] -= x0 * m[6 + i]; m[3 + i] -= y0 * m[6 + i]; }
  const n = m[8];
  return `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map((v) => +(v / n).toPrecision(9)).join(",")})`;
}
// a station's DOM for a move: built as the station builds it, then (in the page) each thing in a wrapper of its own box
function layerOf(id, mix) {
  const o = document.createElement("div"); o.className = "pl-ov pl-ovm"; o.innerHTML = overlays(id, live.data, mix);
  return { id, o, S: P.ST[id], pose: poseOf(P.ST[id]), els: [], on: null };
}
function fasten(L, q) {
  const R = L.o.getBoundingClientRect(), kx = W / (R.width || W), ky = H / (R.height || H), items = (L.S.items || []).filter((a) => a.d);
  const kids = [...L.o.children], rects = kids.map((el) => el.getBoundingClientRect());
  L.els = kids.map((el, i) => {
    const r = rects[i], b = [(r.left - R.left) * kx, (r.top - R.top) * ky, (r.right - R.left) * kx, (r.bottom - R.top) * ky], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    let d = Number(el.dataset.d) || 0; // a plaque's, a flame's: its anchor's; a room's things: the item they are laid on, else the picture's depth there
    if (!d) { const it = items.find((a) => { const [x0, y0, x1, y1] = bbox(a.quad); return cx >= x0 - 2 && cx <= x1 + 2 && cy >= y0 - 2 && cy <= y1 + 2; }); d = it ? it.d : 0; }
    if (!d && q && L.S.depth) { const v = qAt(q, L.S.depth.w, L.S.depth.h, L.S.depth.step, cx, cy); d = v > 0 ? 1 / v : 0; }
    if (!d) d = L.S.masks?.d_wall || 4;
    const pad = el.classList.contains("pl-flame") ? 110 : 3, x0 = Math.floor(b[0] - pad), y0 = Math.floor(b[1] - pad), x1 = Math.ceil(b[2] + pad), y1 = Math.ceil(b[3] + pad);
    const w = document.createElement("div"); w.className = "pl-ovd"; w.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
    const inner = document.createElement("div"); inner.className = "pl-ovi"; inner.style.cssText = `left:${-x0}px;top:${-y0}px`;
    el.before(w); inner.append(el); w.append(inner);
    return { w, d, box: [x0, y0, x1, y1], plaque: el.classList.contains("pl-plaque"), op: 1, tf: "none" };
  });
}
// each thing where its plane is seen from this pose; a plaque's words only while they can be read (as a station draws them)
function carryLayer(L, pose, on) {
  if (!on) { if (L.on !== false) { L.o.style.opacity = "0"; L.on = false; } return; }
  if (L.on !== true) { L.o.style.opacity = ""; L.on = true; }
  const same = Math.abs(pose[0] - L.pose[0]) < 1e-6 && Math.abs(pose[1] - L.pose[1]) < 1e-6 && Math.abs(pose[2] - L.pose[2]) < 1e-6
    && !(Math.abs(pose[3] - L.pose[3]) >= 1e-6), Hs = new Map(); // (a height missing on either: not told apart by it)
  for (const e of L.els) {
    let h = Hs.get(e.d);
    if (!h) { h = homog(L.pose, pose, e.d); Hs.set(e.d, h); }
    const [x0, y0, x1, y1] = e.box;
    let op = 1;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) if (h[6] * x + h[7] * y + h[8] < 0.05) op = 0; // behind the camera
    if (op && e.plaque) { const yc = (y0 + y1) / 2, X = (x) => (h[0] * x + h[1] * yc + h[2]) / (h[6] * x + h[7] * yc + h[8]); op = clamp((Math.abs(X(x1 - 3) - X(x0 + 3)) - 60) / 20); }
    const tf = same || !op ? "none" : m3d(h, x0, y0);
    if (tf !== e.tf) { e.w.style.transform = tf; e.tf = tf; }
    if (op !== e.op) { e.w.style.opacity = op >= 1 ? "" : op.toFixed(3); e.op = op; }
  }
}
// one move by depth: its parts (steps along the doorways, turns at the ends) run as one, with one canvas and one clock.
// Returns true (done; `last`: the station drawn, else its last frame left for the next part), "landed" (the GPU lost on the
// way: the station drawn at once), false (it cannot be drawn so: draw it as before), null (another move took over)
const WARM = new WeakSet(); // the rigs drawn once already (into the hidden target): the GPU has their pictures in hand
function warm(r, kind) {
  if (WARM.has(r) || document.hidden) return false; // (not while the app is in the background: no work sent to the GPU then)
  const g = glNow();
  if (!g || r.ep !== glEpoch()) return false;
  if (r.kind === "push") { // 推近：站與每一條路上的每一張都上一次 GPU（一畫兩張：在相鄰兩張中間）
    const ls = r.lines ? Object.values(r.lines) : [r];
    glWarm(g, poseOf(P.ST[r.A]), [{ view: r.path[0].v, w: 1, id: r.A }], { F: F_PX, c: VP });
    for (const l of ls) {
      for (let i = 1; i < l.path.length; i += 2) {
        const a = l.path[i], b = l.path[i + 1] || l.path[i - 1], k = (a.lam + b.lam) / 2, pose = l.P0.map((v, j) => (j === 2 ? v : v + (l.P1[j] - v) * k));
        glWarm(g, pose, [{ view: a.v, w: 0.5, id: a.id }, { view: b.v, w: 0.5, id: b.id }], { F: F_PX, c: VP });
      }
      WARM.add(l);
    }
    WARM.add(r);
    return true;
  }
  const s = kind === "step" ? { kind, A: r.A, B: r.B, L: r.M, fw: true, m0: 0, m1: 0 } : kind === "wall" ? { kind, A: r.A, B: r.B } : { kind, A: r.A, S: r.S, m0: 0 };
  const pose = segPose(s, 0.5);
  glWarm(g, pose, weightsAt(r, pose), { F: F_PX, c: VP });
  WARM.add(r);
  return true;
}
async function glRun(segs, rigs, to, mix, last = true) {
  const g = glStale() ? null : glNow(), me = live, tone = toneNow();
  if (!g || rigs.some((r) => !r || r.ep !== glEpoch()) || !glAlive(g)) return false;
  // a move tapped before its pictures were made ready (just come back to 收藏): drawn once while still standing, so the first
  // frames of the move do not wait for the GPU to take the pictures in
  if (rigs.map((r, i) => warm(r, segs[i].kind)).some(Boolean)) { await new Promise((r2) => requestAnimationFrame(() => r2())); if (!still(me) || live.at !== to) return null; }
  let T = 0;
  const parts = segs.map((s, i) => { const p = { s, r: rigs[i], t0: T, t1: T + s.ms }; T += s.ms; return p; });
  const ids = [...new Set(segs.flatMap((s) => (s.kind === "step" ? [s.A, s.B] : [s.A, s.S])))];
  const layers = new Map(ids.map((id) => [id, layerOf(id, mix)]));
  for (const s of segs) if (s.kind === "step") { // a plaque both thresholds draw is carried once (the farther one's)
    const keep = new Set([...layers.get(s.B).o.querySelectorAll("[data-pid]")].map((e) => e.dataset.pid));
    layers.get(s.A).o.querySelectorAll("[data-pid]").forEach((e) => { if (keep.has(e.dataset.pid)) e.remove(); });
  }
  const qs = await Promise.all(ids.map((id) => (P.ST[id].depth ? depthOf(DIR + P.ST[id].depth.file).catch(() => null) : null)));
  // the pictures in the DOM (a room's strips of books…) decoded before the first frame: what the station showed stays shown
  await Promise.all([...layers.values()].flatMap((L) => [...L.o.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0))));
  if (!still(me) || live.at !== to) return null;
  const wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw";
  wrap.append(g.canvas, ...[...layers.values()].map((L) => L.o));
  const at = (t) => { const p = parts.find((x) => t < x.t1) || parts[parts.length - 1]; return { p, pose: segPose(p.s, clamp((t - p.t0) / p.s.ms)) }; };
  const draw = (t) => {
    const { p, pose } = at(t);
    if (!glDraw(g, pose, weightsAt(p.r, pose), { F: F_PX, c: VP, dbg: PROBE.dbg, tone })) return false;
    for (const L of layers.values()) carryLayer(L, pose, L.id === p.s.A || L.id === p.s.B || L.id === p.s.S);
    live.pose = pose;
    skyOwn(pose, mix);
    return true;
  };
  live.box.append(wrap);
  [...layers.values()].forEach((L, i) => fasten(L, qs[i]));
  const old = live.box.querySelector(".pl-st");
  const land = () => { // the GPU gone on the way: the station reached, at once
    wrap.remove();
    live.box.querySelectorAll(".pl-st, .pl-walk").forEach((e) => e.remove());
    const tmp = document.createElement("div"); tmp.innerHTML = stationHtml(to, live.data, mix); live.box.append(tmp.firstElementChild);
    return "landed";
  };
  if (!draw(0)) return land();
  live.carry?.remove(); live.carry = null;
  live.box.querySelectorAll(".pl-walk").forEach((w) => { if (w !== wrap) w.remove(); }); // a move this one took over from: its last frame goes now
  if (old) old.style.visibility = "hidden";
  const done = await new Promise((fin) => {
    let t0 = null;
    const tick = (now) => {
      if (!still(me) || live.at !== to) return fin(null);
      if (t0 === null) t0 = now;
      const t = Math.min(T, now - t0);
      if (!draw(t)) return fin(false);
      const { p } = at(t); // a part's first frame on screen (the one before this, at once for the first): the room's name keeps time with it
      if (p.s.first) { const f1 = p.s.first; p.s.first = null; f1(); }
      if (t < T) live.moving = requestAnimationFrame(tick); else fin(true);
    };
    live.moving = requestAnimationFrame(tick);
  });
  if (done === null) { if (wrap.isConnected && still(me)) { if (live.carry !== wrap) live.carry?.remove(); live.carry = wrap; } return null; } // the next move takes over from this frame
  if (!still(me)) return null;
  if (done === false) return land();
  if (!last) { live.carry = wrap; return true; } // the next part (drawn as before) takes over from this frame
  old?.remove();
  const tmp = document.createElement("div"); tmp.innerHTML = stationHtml(to, live.data, mix);
  const st = tmp.firstElementChild; st.style.visibility = "hidden";
  live.box.append(st); // under the last frame, which is already the station as it stands: shown once its pictures are ready
  await Promise.all([...st.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
  st.style.visibility = "";
  await new Promise((r2) => requestAnimationFrame(() => r2()));
  wrap.remove();
  return true;
}
// ——— 快速走（社長 12-06 21:2x「按收藏要退回前聽 以及按平面圖要快速進入房間 走路速度要很快」）———
// 在宮殿裡（房間、內頁站、子畫面）按下方導覽列的「收藏」走回前廳門檻（rushHome，app.js 呼叫），整趟照下面的速度。一樣是一間一間
// 走過去（直走、轉身照舊），只是快；平常一步一步滑著走、點門洞、返回箭頭的速度不動（另一種讀法「全部走路都加快」沒做）。
// 近看平面圖點一間房，原本也是這樣快走進去；一、8 起不走了，直接換場、房名飛下來（社長 12-06 23:2x，見下面 flyCut）。
// 速度：社長 12-06 又說「我說的走路要快但也不要太快」，預覽站給了三種樣張（甲 整趟約 2 秒／乙 約 3 秒／丙 照遠近），他 22:1x 挑「丙」，
// 樣張開關（?walk=、localStorage rm.palace.walk）已拿掉。丙：直走每公尺 90 ms，整趟上限 4 秒（前廳門檻到錢幣陳列室門檻約 3.5 秒）。
//   轉身（轉回門檻、轉向那一間的內頁站）每次 turn ms（編輯部自訂），其餘給直走、照各段長短分；每一段都不比平常慢。
const PLAN_AT = "vorzimmer.plan";
const RUSH = { perM: 90, cap: 4000, turn: 500 };
function rushTimes(segs) {
  const p = RUSH, st = segs.filter((s) => s.kind === "step"), nt = segs.length - st.length, L = st.reduce((a, s) => a + s.L, 0);
  const tStep = L * p.perM, sum = tStep + nt * p.turn;
  const k = p.cap && sum > p.cap ? p.cap / sum : 1;
  for (const s of segs) {
    const ms = Math.round(s.kind === "turn" ? p.turn * k : (tStep * k * s.L) / L);
    s.ms = Math.min(s.ms, ms); // (as drawn before, a turn is 850 / 900 ms: s.ms2d)
    if (s.kind === "turn") s.ms2d = Math.min(s.out ? 850 : 900, ms);
  }
}
// 收藏 tapped on the bottom bar at `h` (app.js): a station of the palace, or a room's page opened close (#/medals/box, #/shelf/<book>…:
// the station whose address it goes on from) — the walk home that follows is the fast one; from a room's page opened close, the palace
// is drawn at that station first (homeFrom), then walked home from. At the antechamber's threshold, or not in the palace: nothing.
let HOME = { t: 0, at: null };
// （單張郵票 #/stamp/<日期> 是郵票冊 #/stamps 翻開的一張，網址少一個 s：先當成 #/stamps/<日期>，削到 #/stamps＝郵票冊站；一、8）
// 削到底都不是站（#/marks 不在 #/shelf 底下）：照站上 items／熱區的 route 反查——哪一個內頁站上的東西點了開這一頁（或它上面一層），就是那一站
// （二、1）。只查內頁站，而且門檻（與走路途中）也點得到的網址不算：門洞與花園玻璃（#/wish）每一間門檻都有，平面圖站也有那片玻璃，不算誰的
// 子畫面（在許願池按收藏照舊直接回前廳）。錨點的 route 在 suite.js 沒寫的，房間模組可以 export routes＝{ 錨點 id: 網址 } 補（routeOf；
// 例：書房的劃線本）。
const routeOf = (S, a) => a.route || ROOMS[S.room]?.routes?.[a.id] || null;
let OPEN = null; // 門檻、走路途中的站點得到的網址（第一次用到才算）
const openRoutes = () => OPEN || (OPEN = new Set(Object.values(P.ST).filter((S) => S.kind !== "page").flatMap((S) => [...(S.items || []).map((a) => a.route), ...(S.hot || []).map((a) => a.route)]).filter(Boolean)));
function stationAt(h) {
  const x0 = String(h || "").replace(/\/+$/, "").replace(/^#\/stamp\//, "#/stamps/");
  for (let x = x0; ; x = x.slice(0, x.lastIndexOf("/"))) { const id = station(x); if (id) return id; if (x.lastIndexOf("/") <= 1) break; }
  for (let x = x0; x.length > 2; x = x.slice(0, x.lastIndexOf("/"))) {
    const id = openRoutes().has(x) ? null : Object.keys(P.ST).find((k) => { const S = P.ST[k]; return S.kind === "page" && [...(S.items || []).map((a) => routeOf(S, a)), ...(S.hot || []).map((a) => a.route)].includes(x); });
    if (id) return id;
    if (x.lastIndexOf("/") <= 1) break;
  }
  return null;
}
export function rushHome(h) {
  const at = stationAt(h);
  HOME = at && at !== P.ORDER[0] ? { t: performance.now(), at } : { t: 0, at: null };
  return Boolean(HOME.at);
}
const homeLive = () => HOME.at && performance.now() - HOME.t < 4000; // (4 s: 收藏 may wait for 我的書架's data before it is drawn)
export const homeFrom = () => (homeLive() && !mounted() && station(location.hash) === P.ORDER[0] ? HOME.at : null);
const takeHome = (to) => { const ok = to === P.ORDER[0] && homeLive(); if (to === P.ORDER[0]) HOME = { t: 0, at: null }; return Boolean(ok); };

// ——— 點平面圖：直接換場，房名飛下來（一、8；社長 12-06 23:2x「我希望點平面圖快速進到房間是 字變大 變成下方房名 畫面直接轉換成那間房間。
// 然後點平面圖之後不要進子畫面」）———
// 近看平面圖點一間蓋好的房（rooms/vorzimmer.js 的熱區開那一間的門檻：#/saved/<key>，前廳 #/saved）：不走路，畫面直接換成那一間的門檻站。
// 平面圖上那一間的中文刻在平面圖的圖裡（每個字的方框由 rooms/vorzimmer.js 的 planWords 給），由一份 DOM 接手：.pl-name 的複本（.pl-fly），
// 中文一字一個 span，各自從刻字的地方、差不多的大小飛到畫面下方房名的位置，放大成房名；全部落地的那一格換成真的 .pl-name——複本跟真的
// 同一套樣式、排在同一個位置，落地時兩邊一樣（不閃、不疊兩層）。只動 transform 與 opacity。以下編輯部自訂：
// - 換畫面：短淡出，不硬切。那一間的門檻站先畫在平面圖底下，平面圖 FLY.fade 毫秒淡掉（字一離開平面圖，底下就是那一間）；硬切的話，
//   字還貼在平面圖的位置背景就換了，像跳了一格。
// - 飛字：整個詞一起飛 FLY.ms（1.0 秒），字距跟著放大；先慢慢離開平面圖、中段快、落地放慢。FLY.stagger 是一字晚幾毫秒出發：試過 30 ms，
//   五個字在半路斜成一排、像散掉，定 0。頭一成淡入（刻在圖上的字在底下，跟著平面圖淡掉）。德文那一行（平面圖上在中文上面、房名在下面）
//   不跟著飛，後半段淡入。
// - 換之前先把那一間的圖解好（最多等 FLY.prep 毫秒，等不到照換：圖晚到就晚出現）；等的時候畫面不動（字還沒出現、真的房名藏著）。
//   只解這一間，不預先解全部房間（iPhone 記憶體）。
// - 播放列開著（html.dock-on，房名本來就藏著）：字照樣起飛，飛到一半（45%～80%）淡掉，不落地；德文不出現。倒回平面圖時不飛字、只淡出。
// - 減少動態：go() 照舊直接換站，不飛字、不淡出。
// - 回平面圖：換過去以後還沒走開（沒有走路、轉身）就按瀏覽器返回，倒著來一次——房名縮回平面圖上的字、在字上淡掉，那一間淡回平面圖。
//   別的路回平面圖（前廳門檻點平面圖、走開以後再返回）照舊走路、轉身；返回箭頭與往上滑在門檻是退回上一間，不變。
// - 換的當中再點（瀏覽器返回、收藏、門洞）照走路的規矩：記在 queued，落地以後從那一站接著走（收藏照舊快走回前廳）。
// - 內頁站只在門檻以外，沒有房名：換到內頁站（舊的歷史紀錄才會）只淡出，不飛字。
const FLY = { ms: 1000, stagger: 0, fade: 420, prep: 1200 };
async function flyCut(from, to, me) {
  const back = to === PLAN_AT, at = back ? from : to, root = live.root, mix = live.mix || nowMix();
  const room = P.ST[at]?.room, words = P.NAMES?.[room], boxes = P.ST[at]?.kind === "axis" ? ROOMS[P.ST[PLAN_AT].room]?.planWords?.(room) : null;
  const dock = document.documentElement.classList.contains("dock-on"), name = root.querySelector(".pl-name");
  const flying = Boolean(name && words && boxes && [...words[0]].length === boxes.length && !(back && dock));
  const anims = [], old = live.box.querySelector(".pl-st");
  let el = null;
  try {
    live.nameA?.cancel(); clearTimeout(live.nameT); live.carry?.remove(); live.carry = null;
    const tmp = document.createElement("div"); tmp.innerHTML = stationHtml(to, live.data, mix);
    const st = tmp.firstElementChild;
    live.box.insertBefore(st, old); // 畫在底下（上面的站蓋著，看不到），圖解好才開始淡出
    if (old) anims.push(old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY.fade, easing: "ease-in-out", fill: "forwards" }));
    // 往前：真的房名換好字、藏到落地（data-kind 剛換成門檻，style.css 的淡入在藏著的時候跑完）；往回：有複本接手才藏
    if (name && !back) { name.style.visibility = "hidden"; name.dataset.room = room || ""; name.innerHTML = nameHtml(room); }
    if (flying) { // 這一段同步做完（go() 換了 data-kind 的同一格）：真的房名立刻藏起來，複本擺在起點（往回：就在真的房名上）
      el = document.createElement("div"); el.className = "pl-name pl-fly"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = `<b>${[...words[0]].map((c) => `<span>${esc(c)}</span>`).join("")}</b><i>${esc(words[1])}</i>`;
      root.append(el);
      name.style.visibility = "hidden";
      const R = root.getBoundingClientRect(), k = root.clientWidth / W, b = el.querySelector("b"), fs = parseFloat(getComputedStyle(b).fontSize) || 19;
      const spans = [...b.children], total = FLY.ms + FLY.stagger * (spans.length - 1), Z = "translate(0px, 0px) scale(1)";
      spans.forEach((s, j) => {
        const r = s.getBoundingClientRect(), [x, y, e] = boxes[j], sc = (e * k) / fs; // 字的方框（字級 e、圖的像素）→ 畫面上；span 的左緣與上下中心對上去
        const A = `translate(${f(x * k - (r.left - R.left))}px, ${f(y * k + (e * k) / 2 - (r.top - R.top) - (sc * r.height) / 2)}px) scale(${sc.toFixed(4)})`;
        const o = { duration: FLY.ms, delay: j * FLY.stagger, fill: "both" };
        anims.push(s.animate([{ transform: back ? Z : A }, { transform: back ? A : Z }], { ...o, easing: back ? "cubic-bezier(.45, 0, .35, 1)" : "cubic-bezier(.5, 0, .18, 1)" }));
        const op = back ? [[1, 0], [1, 0.8], [0, 1]] : dock ? [[0, 0], [1, 0.12], [1, 0.45], [0, 0.8], [0, 1]] : [[0, 0], [1, 0.12], [1, 1]];
        anims.push(s.animate(op.map(([opacity, offset]) => ({ opacity, offset })), o));
      });
      const de = el.querySelector("i");
      if (dock && !back) de.style.opacity = "0";
      else anims.push(de.animate((back ? [[1, 0], [0, 0.35], [0, 1]] : [[0, 0], [0, 0.55], [1, 1]]).map(([opacity, offset]) => ({ opacity, offset })), { duration: total, fill: "both" }));
    }
    anims.forEach((a) => a.pause()); // 停在第一格（fill both），圖解好才一起走
    await Promise.race([Promise.all([...st.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0))), new Promise((r) => setTimeout(r, FLY.prep))]);
    if (!still(me) || live.at !== to) return;
    anims.forEach((a) => a.play());
    // 保險：動畫該走完了還沒走完（頁面沒在畫——量測時視窗被蓋住碰過；不然宮殿一直 busy、什麼都點不動），直接跳到最後一格交棒
    const stuck = setTimeout(() => anims.forEach((a) => { try { a.finish(); } catch { /* cancelled */ } }), FLY.ms * 3);
    await Promise.all(anims.map((a) => a.finished.catch(() => {})));
    clearTimeout(stuck);
    if (!still(me) || live.at !== to) return;
    // 交棒：同一格裡真的房名出來、複本拿掉、上一站拿掉（之後 settle 的 nameAt 照門檻／平面圖定房名的透明度）
    name && (name.style.visibility = ""); el?.remove(); old?.remove();
    live.flew = back ? null : to; live.root.classList.remove("moving");
    arrived();
  } catch (e) { // 出錯：那一站直接畫好、熱區回來（跟走路出錯一樣）
    console.warn("cut off, drawn at once:", e?.message);
    if (!still(me) || live.at !== to) return;
    anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } });
    el?.remove(); if (name) name.style.visibility = "";
    live.box.querySelectorAll(".pl-st, .pl-walk").forEach((x) => x.remove());
    try { const t = document.createElement("div"); t.innerHTML = stationHtml(to, live.data, live.mix || nowMix()); live.box.append(t.firstElementChild); } catch { /* the taps at least */ }
    live.root.classList.remove("moving");
    arrived();
  }
}

// the parts of a move from one station to another: turn back to the threshold, the steps, turn to the page
// (rush: the fast walk above — every part shorter, none longer than it is now)
function planOf(from, to, rush = false) {
  const a0 = axisOf(from), a1 = axisOf(to), i0 = P.ORDER.indexOf(a0), i1 = P.ORDER.indexOf(a1), fw = i1 > i0, hops = [];
  for (let i = i0; i !== i1; i += fw ? 1 : -1) hops.push(fw ? [P.ORDER[i], P.ORDER[i + 1]] : [P.ORDER[i - 1], P.ORDER[i]]);
  const turnOut = from !== a0, turnIn = to !== a1, n = hops.length, segs = [];
  if (turnOut) segs.push({ kind: "turn", A: a0, S: from, out: true, ms: TURN_MS, m0: 0 });
  hops.forEach(([A, B], k) => {
    // 走一間每公尺 230 ms、連走好幾間 150 ms（社長 12-05「走路速度加快一點」：原本 290／190，快約兩成；轉身 TURN_MS 沒動）
    const L = P.ST[B].loc[1] - P.ST[A].loc[1], ms = Math.max(650, L * (n === 1 ? 230 : 150));
    const ease = n === 1 ? "both" : k === 0 ? "in" : k === n - 1 ? "out" : "none", [m0d, m1d] = { both: [0, 0], in: [0, 2], out: [2, 0], none: [1, 1] }[ease];
    // met at speed from the turn, or ending at speed into it: not stopping at the threshold (when the turn is drawn by depth) —
    // only when the turn goes along the line the way the step goes; a page deeper than its threshold turned back from, then on
    // into the next room (the turn walking back as it ends, the step setting out forward), or the reverse: both stop there
    const g = fw ? 1 : -1, outOK = turnOut && g * (P.ST[a0].loc[1] - P.ST[from].loc[1]) > 0.01, inOK = turnIn && g * (P.ST[to].loc[1] - P.ST[a1].loc[1]) > 0.01;
    const m0l = outOK && k === 0 ? 1 : m0d, m1l = inOK && k === n - 1 ? 1 : m1d;
    segs.push({ kind: "step", A, B, fw, L, ms, ease, k, n, m0d, m1d, m0l, m1l, m0: m0l, m1: m1l });
  });
  if (turnIn) segs.push({ kind: "turn", A: a1, S: to, out: false, ms: TURN_MS, m0: 0 });
  if (rush) rushTimes(segs);
  for (let k = 0; k < segs.length; k++) { // a turn takes the step's speed on (or hands it on): the same metres per millisecond
    const s = segs[k];
    if (s.kind !== "turn") continue;
    const st = s.out ? segs[k + 1] : segs[k - 1], Lt = Math.abs(P.ST[s.S].loc[1] - P.ST[s.A].loc[1]);
    if (st?.kind === "step" && Lt > 0.01) s.m0 = ((s.out ? st.m0l : st.m1l) * st.L / st.ms) * (0.85 * s.ms) / Lt;
    s.m0l = s.m0;
  }
  return { segs, hops, fw, turnOut, turnIn, a0, a1, i0, i1 };
}

// For app.js: the page at `h` is a station of the palace already on screen — walk there instead of drawing:
// turn back to the room's threshold if at one of its pages, step along the line of doorways (one room at a time,
// several in one run when the plan is tapped), turn to the page.
export function walk(h) { return go(station(h)); }
export const walkTo = (id) => go(P.ST[id] ? id : null); // probe only: a station by its id (also one with no address: kind walk)
function go(to, rushIn = false) {
  if (!to || !mounted()) return false;
  const home = takeHome(to); // 收藏 just tapped (rushHome): this walk home is the fast one
  // A move under way, from the swipe that began it to its arrival (its first frame not yet drawn included): an address that
  // comes meanwhile (the bottom bar's 收藏, the browser's back or forward, the page drawn again by 下拉更新 or on coming back
  // to the app) is walked to once this move has arrived, from there — not begun from where this one is going (a jump to its
  // end and back), nor the palace drawn again under it (app.js draws the page when this says false)
  if (live.busy) { live.queued = to; live.queuedRush = rushIn || home; return true; }
  if (live.at === to) return false;
  // 點平面圖直接換場（flyCut，一、8）：從近看平面圖到別間，或點了平面圖上的前廳；和換過去以後還沒走開就回平面圖（瀏覽器返回；在前廳門檻
  // 點平面圖不算，照舊轉身）。data-plan-tap：rooms/vorzimmer.js 點熱區時記的「時間 網址」，2 秒內、網址對得上才算；讀了就清
  const [tt, th] = String(live.root.dataset.planTap || "").split(" "), tap = Date.now() - Number(tt) < 2000 ? th : null, flew = live.flew;
  delete live.root.dataset.planTap; live.flew = null;
  const from = live.at, cut = from === PLAN_AT ? axisOf(to) !== axisOf(from) || tap === ADDR[to] : to === PLAN_AT && flew === from && tap !== ADDR[to];
  const rush = rushIn || home, { segs, i0, i1 } = planOf(from, to, rush), me = live;
  live.at = to; live.root.dataset.at = to; live.busy = true; live.queued = null; live.queuedRush = false;
  live.root.dataset.kind = P.ST[to]?.kind || ""; // 房名只在門檻顯示（社長 12-06 挑丙；style.css .pl[data-kind]）
  live.root.querySelector(".pl-hot").innerHTML = "";
  backLink(live.root.querySelector(".pl-back"), to);
  // drawn at once: 減少動態; or the browser's own swipe back (iOS, from the screen's edge) has slid the page in already (salon.js swiped)
  if (calm() || swiped() || i0 < 0 || i1 < 0) { live.box.innerHTML = stationHtml(to, live.data, live.mix || nowMix()); settle(); return true; }
  live.root.classList.add("moving");
  live.unwire?.(); live.unwire = null; // the room's taps and close look go as the move begins (they are drawn again on arriving)
  if (cut) { flyCut(from, to, me); return true; }
  // the room's name, as each part's first frame is drawn (by depth or as before): a step's (nameStep, step k of n); a turn's
  // only when the move is that turn alone (nameTurn: to or from a station without the name). `ms`: how long it runs drawn so
  const n = segs.filter((s) => s.kind === "step").length;
  for (const s of segs) s.first = s.kind === "step" ? (ms = s.ms) => nameStep(s.A, s.B, s.fw, ms, s.k, s.n, NAME_OFF.has(from), NAME_OFF.has(to))
    : n ? null : (ms = s.ms) => (s.out ? nameTurn(s.S, s.A, ms) : nameTurn(s.A, s.S, ms));
  (async () => {
    const mix = live.mix || nowMix();
    // a move whose pictures are not on the GPU yet (收藏 just opened, still loading) is not waited for: drawn as before this
    // once, while they go on loading for the next
    const late = () => new Promise((r) => setTimeout(() => r(null), GL_WAIT));
    // (the GPU's context lost and not yet made anew: not made now, as the move sets out — this move as before, the context made
    // anew while standing, ready)
    const gl = !glStale() && glNow() ? segs.map((s) => glRig(s.kind, s.A, s.kind === "step" ? s.B : s.S, mix)) : segs.map(() => null);
    // 快速走：一段只有零點幾秒，走到門口才備圖就會停住——先把整趟的圖解好、舊畫法那幾步的畫布做好，才出第一格（站在原地等，
    // 不超過 RUSH_PREP；超過就照舊邊走邊備）。預抓（keepNear、ready）只留這一間和前後各兩間，從平面圖或錢幣陳列室跳到另一頭不夠，
    // 所以在這裡補（編輯部自訂）。新畫法那幾步跟平常一樣，GPU 上的圖等 GL_WAIT。
    // 圖一起解（解碼不在主執行緒）；畫布一格做一步（一步五張全尺寸畫布，一起做會讓站著的那一下停到 150 ms 以上）
    const pre = segs.map(() => null), ks = (only) => segs.map((s, k) => k).filter((k) => segs[k].kind === "step" && only(k));
    let halt = false; // (waited RUSH_PREP already: what is not made yet is made by the step itself, as before — not both)
    const prep = async (only) => {
      await Promise.all([...segs.filter((s) => s.kind === "turn").flatMap((s) => [mixImages(s.A, mix), mixImages(s.S, mix)]), ...ks(only).map((k) => rigPics(segs[k].A, segs[k].B, mix))]);
      for (const k of ks(only)) {
        if (halt || !still(me) || live.at !== to) return;
        const t = performance.now();
        pre[k] = await rig(segs[k].A, segs[k].B, mix);
        if (performance.now() - t > 8) await new Promise((r) => requestAnimationFrame(() => r())); // (made, not kept from before: the next one a frame later)
      }
    };
    const byDepth = (s) => s.kind === "step" && Boolean(srcOf(s.A) && srcOf(s.B));
    const t0 = performance.now(), capped = (p) => Promise.race([p, new Promise((r) => setTimeout(r, Math.max(0, RUSH_PREP - (performance.now() - t0))))]);
    if (rush) await capped(prep((k) => !byDepth(segs[k]))).catch(() => {});
    const rigs = await Promise.all(gl.map((p) => (p ? Promise.race([p, late()]) : null)));
    if (rush) await capped(prep((k) => !rigs[k] && !pre[k])).catch(() => {});
    halt = true;
    if (!still(me) || live.at !== to) return;
    // each part by depth where it can be (else as before: no WebGL2, ?nogl=1, a variant shown, its pictures at different hours —
    // the layered step, the sliding turn); a part drawn as before starts and ends at rest, so its neighbours meet it at rest
    const relink = () => segs.forEach((s, k) => {
      const prev = segs[k - 1], next = segs[k + 1];
      if (s.kind === "step") { s.m0 = prev?.kind === "turn" && !rigs[k - 1] ? s.m0d : s.m0l; s.m1 = next?.kind === "turn" && !rigs[k + 1] ? s.m1d : s.m1l; }
      else s.m0 = (s.out ? next : prev)?.kind === "step" && !rigs[s.out ? k + 1 : k - 1] ? 0 : s.m0l;
    });
    relink();
    for (let k = 0; k < segs.length;) {
      if (!still(me) || live.at !== to) return;
      if (rigs[k]) {
        let j = k;
        while (j < segs.length && rigs[j]) j++;
        const r = await glRun(segs.slice(k, j), rigs.slice(k, j), to, mix, j === segs.length);
        if (r === null) return;
        if (r === "landed") break; // the GPU gone on the way: at the station already
        if (r === false) { for (let i = k; i < j; i++) rigs[i] = null; relink(); continue; }
        k = j; continue;
      }
      const s = segs[k], last = k === segs.length - 1;
      if (s.kind === "turn") await (s.out ? turn(s.S, s.A, s.ms2d || 850, last, s.first) : turn(s.A, s.S, s.ms2d || 900, last, s.first));
      else await step(s.A, s.B, s.fw, s.ms, s.ease, last, s.first, pre[k]);
      k++;
    }
    if (!still(me) || live.at !== to) return;
    live.moving = null; live.root.classList.remove("moving");
    arrived();
  })().catch((e) => { // a move that threw on the way (a picture that would not draw…): the station at once, its taps back
    console.warn("walk off, drawn at once:", e?.message);
    if (!still(me) || live.at !== to) return;
    if (live.moving > 0) cancelAnimationFrame(live.moving);
    live.box.querySelectorAll(".pl-st, .pl-walk").forEach((x) => x.remove()); live.carry = null;
    try { const t = document.createElement("div"); t.innerHTML = stationHtml(to, live.data, live.mix || nowMix()); live.box.append(t.firstElementChild); } catch { /* the taps at least */ }
    live.moving = null; live.root.classList.remove("moving");
    arrived();
  });
  return true;
}
// a move arrived: settled there, then the address that came on the way (if any) walked to from there
function arrived() {
  settle();
  const q = live.queued, qr = live.queuedRush; live.queued = null; live.queuedRush = false;
  if (q && q !== live.at) go(q, qr);
}
// arrived: the doorways to tap, the hour's light, the next steps made ready
function settle() {
  if (!mounted()) return;
  live.moving = null; live.busy = false;
  live.carry?.remove(); live.carry = null;
  live.unwire?.(); live.unwire = null;
  const R = ROOMS[P.ST[live.at]?.room];
  if (R?.wire) live.unwire = R.wire(live.root, live.at, live.data, { mix: live.mix || nowMix(), quadMatrix, bbox, lit, W, H, st: P.ST[live.at], walkAlong, alongReady, enterSub, pullBack }) || null; // 沿牆走（一、8）、推近進子畫面與拉回（二、1）交給房間（房間不 import 這個模組：版本化後會載成兩份）
  { const sw = ROOMS.ballsaal?.strayWire?.(live.root, live.at, live.data, { mix: live.mix || nowMix(), quadMatrix, bbox, lit, W, H, st: P.ST[live.at] }); if (sw) { const u = live.unwire; live.unwire = () => { u?.(); sw(); }; } } // 百靈誌三、12：溜出溫室的那一隻，點牠帶回
  live.root.querySelector(".pl-hot").innerHTML = hotspots(live.at, live.data);
  nameAt(live.at);
  sideAt(live.at); // 門檻兩側的直排金字（一、8）：換成這一間的；看不看得到照 style.css .pl-side
  paint();
  setTimeout(() => { if (live) ready(live.at); }, 300); // 站定 0.3 秒，趁空備好下一步（建議 8，編輯部自訂）(收藏 left meanwhile: live let go)
}
// the steps that can be taken from here (on and back), their canvases made while nothing moves
// (by depth: the pictures of every move that can start here on the GPU — the steps on and back, the turns to the pages of
// this room and of the rooms either side, so that a tap on the plan walks and turns without stopping — and each move drawn
// once into a hidden target, so its first frame does not wait for the GPU; as before where a move cannot be drawn so)
// Not while the app is in the background (no work sent to the GPU then): done when it is back (wireEnfilade's visibilitychange).
// Done, the moves that do not start here (the rooms left behind) are let go, and their pictures on the GPU with them — not one still
// being made (編輯部自訂: a tap on the plan meanwhile may be waiting for it).
function ready(at) {
  if (!mounted() || live.at !== at || live.moving || live.busy) return;
  if (document.hidden) { live.held = true; return; }
  live.held = false;
  keepNear(at);
  const ax = axisOf(at), i = P.ORDER.indexOf(ax), mix = live.mix || nowMix(); // at a room's page, the steps from its threshold
  for (const [id, e] of Object.entries(P.ST)) if (e.axis === at || id === P.ST[at]?.axis) mixImages(id, mix).catch(() => {}); // the room's pages, decoded
  const jobs = [];
  // 推近（二、1）：站上有東西點了開子畫面的（錨點有 route，例：書房的劃線本）才備；只是這一站自己那張，轉身到這裡時已在 GPU 上
  if (P.ST[at]?.kind === "page" && (P.ST[at].items || []).some((a) => { const r = routeOf(P.ST[at], a); return r && !openRoutes().has(r); })) { jobs.push(["push", at, at]); if (hasPushKeys(at)) jobs.push(["pushk", at, at]); }
  if (i >= 0 && i + 1 < P.ORDER.length) jobs.push(["step", ax, P.ORDER[i + 1]]);
  if (i > 0) jobs.push(["step", P.ORDER[i - 1], ax]);
  for (const a of [P.ORDER[i], P.ORDER[i - 1], P.ORDER[i + 1]].filter(Boolean)) for (const [id, e] of Object.entries(P.ST)) if (e.kind === "page" && e.axis === a) jobs.push(["turn", a, id]);
  // 門檻站上點了推近的（二、5：前廳門檻的信插）：門檻的 items 路由都算 openRoutes，上面那條認不出來——房間模組 export routes 宣告了這一站上的
  // 錨點才備。排在走路、轉身之後（門檻上最常做的是往前走）
  if (P.ST[at]?.kind === "axis" && (P.ST[at].items || []).some((a) => ROOMS[P.ST[at].room]?.routes?.[a.id])) { jobs.push(["push", at, at]); if (hasPushKeys(at)) jobs.push(["pushk", at, at]); }
  (async () => {
    for (const [k, A, B] of jobs) {
      if (!mounted() || live.at !== at) return;
      if (document.hidden) { live.held = true; return; }
      const r = await glRig(k, A, B, mix);
      if (!mounted()) return;
      if (!r) { if (k === "step") rig(A, B, mix).catch(() => {}); continue; }
      if (live.moving || live.busy) continue;
      warm(r, k);
    }
    if (!mounted() || live.at !== at || live.moving || live.busy) return;
    const keep = new Set(jobs.map(([k, A, B]) => rigKey(k, A, B, mix)));
    if (alongWall(at)) for (const k of wallKeys(at, mix)) keep.add(k); // 站在有好幾站的牆前：沿牆走的（房間要的，alongReady）留著——只留這個時段的（前一個時段的用不到，佔著 GPU）
    for (const [k, p] of [...GLR]) if (!keep.has(k) && !MAKING.has(p)) { GLR.delete(k); RIGS.delete(k); }
    if (!PENDING) glKeep(viewKeys());
  })().catch(() => {});
}

// A swipe (the owner, 11-30: 「我要走進房間 我滑再轉頭」). Up: on into the next room, stopping at its threshold, looking on
// (or its page opened as it is, if it is not built yet). Across: the eyes turn to the room's page that way — the picture
// follows the finger, as in a street view (編輯部自訂): the finger to the right turns the head to the left (yaw +), so on the
// 書房's threshold to the book wall on the left; the other way nothing (no page there). On a page, across the other way, or
// down, turns back to the threshold; down on a threshold steps back a room. One swipe, one whole move.
function pageToward(ax, sg) {
  const y0 = P.ST[ax]?.yaw || 0, dy = (id) => (P.ST[id].yaw || 0) - y0;
  return Object.keys(P.ST).filter((id) => P.ST[id].kind === "page" && P.ST[id].axis === ax && ADDR[id] && Math.sign(dy(id)) === sg)
    .sort((a, b) => Math.abs(dy(a)) - Math.abs(dy(b)))[0] || null;
}
const alongWall = (id) => { const S = P.ST[id]; return Object.values(P.ST).some((e) => e.kind === "side" && e.room === S?.room && (e.yaw || 0) === (S?.yaw || 0)); };
function stepBack(id) { // the entry before, if that is where it goes back to (so back and forth stay the browser's own), else a new one
  const h = ADDR[id];
  if (!h) return false;
  if (history.state?.efPrev === h) history.back(); else location.hash = h;
  return true;
}
// (ms: how long the finger was down) Not while a move is under way, its first frame not yet drawn included (go: busy), nor
// while a room's own move runs (the 書房's close look coming or going: .moving on the palace).
function swipe(dx, dy, ms = 0) {
  if (!mounted() || live.moving || live.busy || live.root.classList.contains("moving")) return false;
  const S = P.ST[live.at], ax = Math.abs(dx), ay = Math.abs(dy);
  if (!S) return false;
  // 同一面牆有好幾站（長廊畫廊 wall0…wall3，kind "side"）：牆面上的左右滑歸房間（rooms/galerie.js 沿牆走），引擎只收上下滑與
  // 返回（12-05 一、3 定，共同底子/走路規格.md 第三節第 6 點；照 04 交件說明「到了牆面，左右滑歸畫廊模組」）
  if (ax >= 60 && ax > 1.5 * ay && S.kind === "page" && alongWall(live.at)) return false;
  if (ax >= 60) {
    // across where the head can turn that way: a slow swipe (to 1.2 s) too (編輯部自訂). On a threshold only one more across than up
    // or down (|dx| > |dy|: down there is on into the next room, up back a room, as the spec has it); on a page a thumb's arc leaning
    // as far as 56° from level still turns back (編輯部自訂). Where it cannot turn, a level swipe does nothing and a leaning one is up
    // or down, as before
    const sg = Math.sign(dx), back = S.kind === "page" && Math.sign((P.ST[S.axis]?.yaw || 0) - (S.yaw || 0)) === sg, pg = S.kind === "page" ? null : pageToward(live.at, sg);
    if ((back || pg) && (back ? 1.5 * ax > ay : ax > ay) && ms <= 1200) { if (back) return stepBack(S.axis); location.hash = ADDR[pg]; return true; }
    if (ax > 1.5 * ay) return false;
  }
  if (ay < 60 || ms > 700) return false;
  // 往下滑走進下一間、往上滑退回（社長 12-05「退回上一個房間我要往上滑」，問過他選甲：上下對調，像用手指把地板拉過來）
  if (dy > 0) { const door = (S.hot || []).find(isDoor); if (door) location.hash = doorTo(door); return Boolean(door); }
  const b = backOf(live.at);
  return Boolean(b) && stepBack(b);
}

// ——— 沿牆走（一、8；社長 11-30「我要彷彿真的在走」）———
// 同一面牆有好幾站（長廊畫廊 wall0…wall3，共同底子/走路規格.md 第三節第 6 點）：牆面上的左右滑歸房間（rooms/galerie.js slide()），
// 房間叫 walkAlong(A, B)，相機照深度從這一站側移到那一站（不轉頭）。引擎只記門檻與內頁站（live.at 一直是 wall0），走到牆的第幾段由
// 房間記，這裡不改 live.at、不改網址。
// 疊在圖上的 DOM：兩站各自那一面（房間的 overlay，跟站上畫的同一份）各成一層，照牆的平面（單應性；正對著牆側移就是平移）跟著走。
// 房間模組可以 export along(A, B, d) → { px, each }：px＝它的東西整段走下來在畫面上移幾 px（引擎拿來算那個平面的深度；沒給就用 A
// 的深度檔畫面中段那面牆）；each(t, a, b)＝走到 t（0＝A、1＝B，照位置）時兩層裡各顯示什麼（例：畫框在一站被畫面邊切掉一截，就用另一站的）。
// 時間照走一間的規則：每公尺 230 ms、最少 650 ms、兩頭緩（社長 12-05「走路速度加快一點」那一套；沿牆一段 1.9 m＝650 ms），編輯部自訂。
// 回傳 Promise：false＝走不了、畫面沒動（沒有 WebGL2、?nogl=1、減少動態、正在走、圖等 GL_WAIT 還沒上 GPU、第一格前出錯、走到一半繪圖
// 環境掉了）→ 房間照舊直接換圖；null＝走的當中宮殿重畫或離開，或走完（走不了也一樣）時有排隊的網址（按收藏、瀏覽器返回…）由引擎從這一格接著走 →
// 房間什麼都不做；函式 end＝走到了：最後一格（就是 B 站原本的樣子）留在最上面，房間把 B 那一面擺好、解碼、顯示後叫 end() 拿掉它。
// 走的當中（含等圖那 GL_WAIT）busy＋.moving：再滑、返回箭頭、點畫都不收，跟引擎自己的走路一樣；網址照 go() 排隊。
const ALONG = { perM: 230, min: 650, hold: 2000 }; // hold：走到了、end() 一直沒來（解碼卡住）時最多擋手勢這麼久（編輯部自訂）
let ALONG_N = 0; // 開始過的沿牆走（只有最後一次的收 .moving）
const yOrder = (A, B) => (P.ST[A].loc[1] <= P.ST[B].loc[1] ? [A, B] : [B, A]); // GPU 上那一副：前面那站在前（來回共用）
function wallD(q, dp) { // 一張深度檔在畫面中段（站圖 x 100～700、y 300～1100）的中位數：正對的那面牆
  const v = [];
  for (let y = 300; y <= 1100; y += 100) for (let x = 100; x <= 700; x += 100) { const k = qAt(q, dp.w, dp.h, dp.step, x, y); if (k > 0) v.push(1 / k); }
  v.sort((a, b) => a - b);
  return v.length ? v[v.length >> 1] : 0;
}
// 一段沿牆走備好：GPU 上的兩張圖（wait ms 內等不到就 null）、兩站的 DOM 層（圖解碼好）、平面的深度；draw(u) 畫時間比例 u 那一格
async function alongMake(A, B, mix, wait = 0) {
  const SA = P.ST[A], SB = P.ST[B], [lo, hi] = yOrder(A, B), p = glRig("wall", lo, hi, mix);
  const r = await (wait ? Promise.race([p, new Promise((res) => setTimeout(() => res(null), wait))]) : p);
  if (!r || r.ep !== glEpoch() || !mounted()) return null;
  const L = Math.hypot(SB.loc[0] - SA.loc[0], SB.loc[1] - SA.loc[1]), seg = { kind: "wall", A, B, ms: Math.max(ALONG.min, L * ALONG.perM) };
  const own = ROOMS[SA.room]?.along?.(A, B, live.data) || {}, LA = layerOf(A, mix), LB = layerOf(B, mix);
  let d = own.px ? (F_PX * L) / Math.abs(own.px) : 0;
  if (!(d > 0) && SA.depth) { const q = await depthOf(DIR + SA.depth.file).catch(() => null); if (q) d = wallD(q, SA.depth); }
  if (!(d > 0)) d = SA.masks?.d_wall || 4;
  for (const X of [LA, LB]) { X.o.style.transformOrigin = "0 0"; X.tf = ""; }
  await Promise.all([LA, LB].flatMap((X) => [...X.o.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0))));
  const g = glNow(), dy = SB.loc[1] - SA.loc[1];
  const draw = (u, tone) => { // false：畫不出來（繪圖環境掉了）
    const pose = segPose(seg, u);
    if (!g || !glDraw(g, pose, weightsAt(r, pose), { F: F_PX, c: VP, dbg: PROBE.dbg, tone })) return false;
    for (const X of [LA, LB]) { const tf = m3d(homog(X.pose, pose, d), 0, 0); if (tf !== X.tf) { X.o.style.transform = tf; X.tf = tf; } }
    own.each?.(clamp(dy ? (pose[1] - SA.loc[1]) / dy : u), LA.o, LB.o);
    live.pose = pose;
    return true;
  };
  return { r, seg, LA, LB, d, g, draw };
}
export function walkAlong(A, B) {
  const SA = P.ST[A], SB = P.ST[B];
  if (!mounted() || !SA || !SB || A === B || SA.room !== SB.room || (SA.yaw || 0) !== (SB.yaw || 0) || P.ST[live.at]?.room !== SA.room) return Promise.resolve(false);
  if (live.moving || live.busy || calm() || swiped() || glStale() || !glNow()) return Promise.resolve(false);
  const me = live, at = live.at, mix = live.mix || nowMix(), n = ++ALONG_N, root = live.root;
  live.busy = true; root.classList.add("moving");
  const free = () => { if (still(me)) { live.busy = false; live.moving = null; if (n === ALONG_N) root.classList.remove("moving"); } };
  // 走不了（畫面照原樣）：走的當中排隊的網址（按收藏、瀏覽器返回…；go() 已回報處理過，app.js 不會畫）跟 arrived() 一樣從這裡接著走，
  // 回 null（房間不再擺那一段）；沒有排隊的回 false（房間照舊直接換圖）
  const off = () => {
    free();
    if (!still(me)) return false;
    const q = live.queued, qr = live.queuedRush; live.queued = null; live.queuedRush = false;
    if (q && q !== live.at) { go(q, qr); return null; }
    return false;
  };
  let wrap = null, hid = [];
  return (async () => {
    const m = await alongMake(A, B, mix, GL_WAIT);
    if (!still(me) || live.at !== at) return null;
    if (!m) return off();
    const tone = toneNow();
    if (warm(m.r, "wall")) { await new Promise((r2) => requestAnimationFrame(() => r2())); if (!still(me) || live.at !== at) return null; }
    wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw pl-along";
    wrap.append(m.g.canvas, m.LA.o, m.LB.o);
    live.box.append(wrap);
    if (!m.draw(0, tone)) { wrap.remove(); return off(); }
    live.carry?.remove(); live.carry = null;
    live.box.querySelectorAll(".pl-walk").forEach((w) => { if (w !== wrap) w.remove(); }); // 上一步留下的最後一格
    hid = [...live.box.children].filter((e) => e !== wrap && e.style.visibility !== "hidden"); // 站上那一面（.pl-st，或房間疊的那一段牆）走的時候不畫
    hid.forEach((e) => { e.style.visibility = "hidden"; });
    const T = m.seg.ms;
    const done = await new Promise((fin) => {
      let t0 = null;
      const late = setTimeout(() => fin(still(me) ? "late" : null), T + 1500); // 時鐘停了（App 到背景；宮殿被拿掉時 bye 取消了下一格）
      const tick = (now) => {
        if (!still(me) || live.at !== at) { clearTimeout(late); return fin(null); }
        if (t0 === null) t0 = now;
        const t = Math.min(T, now - t0);
        if (!m.draw(t / T, tone)) { clearTimeout(late); return fin(false); }
        if (t < T) live.moving = requestAnimationFrame(tick); else { clearTimeout(late); fin(true); }
      };
      live.moving = requestAnimationFrame(tick);
    });
    if (!still(me) || live.at !== at) return null;
    if (done === false) { wrap.remove(); hid.forEach((e) => { e.style.visibility = ""; }); return off(); }
    if (done === "late") { if (live.moving > 0) cancelAnimationFrame(live.moving); m.draw(1, tone); }
    live.carry = wrap; live.busy = false; live.moving = null; // 最後一格留著，房間的 end（或下一步）接手
    const q = live.queued, qr = live.queuedRush; live.queued = null; live.queuedRush = false;
    if (q && q !== live.at) { root.classList.remove("moving"); go(q, qr); return null; }
    let ended = false;
    const hold = setTimeout(() => { if (n === ALONG_N && still(me) && !live.busy && !ended) root.classList.remove("moving"); }, ALONG.hold);
    return () => {
      if (ended) return;
      ended = true; clearTimeout(hold);
      wrap.remove();
      if (live === me && live.carry === wrap) live.carry = null;
      if (n === ALONG_N && still(me) && !live.busy) root.classList.remove("moving");
    };
  })().catch((e) => {
    console.warn("walk along off, drawn at once:", e?.message);
    if (!still(me) || live.at !== at) return null;
    wrap?.remove(); hid.forEach((x) => { x.style.visibility = ""; });
    if (live.moving > 0) cancelAnimationFrame(live.moving);
    return off();
  });
}
// 這面牆（A 那一面、同一條線上的站）相鄰兩站的沿牆走，在 mix 這個時段的 key（alongReady 與 ready() 留哪些備圖照這份）
function wallKeys(A, mix) {
  const SA = P.ST[A], line = Object.keys(P.ST).filter((s) => P.ST[s].room === SA.room && (P.ST[s].yaw || 0) === (SA.yaw || 0) && P.ST[s].loc[0] === SA.loc[0]).sort((a, b) => P.ST[a].loc[1] - P.ST[b].loc[1]);
  return new Set(line.slice(1).map((s, j) => rigKey("wall", line[j], s, mix)));
}
// 房間站定在牆的某一段（rooms/galerie.js near）：往兩邊走的那兩段先備好（圖上 GPU、先畫一次到看不見的地方）。這面牆走過的段留著
// （同一個時段）：再走回來不用重備——重備那一下主執行緒停過 0.9 秒（12-07 量到）；別間、別的時段的放掉
export function alongReady(A, near) {
  if (!mounted() || !P.ST[A] || live.moving || live.busy || document.hidden || calm() || glStale() || !glNow()) return;
  const mix = live.mix || nowMix(), want = new Set(), me = live, kept = wallKeys(A, mix);
  for (const B of near) {
    if (!P.ST[B] || B === A) continue;
    const [lo, hi] = yOrder(A, B);
    want.add(rigKey("wall", lo, hi, mix));
    glRig("wall", lo, hi, mix).then((r) => { if (r && still(me) && !live.moving && !live.busy) warm(r, "wall"); }, () => {});
  }
  let freed = false;
  for (const [k, p] of [...GLR]) if (k.startsWith("wall:") && !want.has(k) && !kept.has(k) && !MAKING.has(p)) { GLR.delete(k); RIGS.delete(k); freed = true; }
  if (freed && !PENDING) glKeep(viewKeys());
}

// ——— 推近進子畫面、退回時拉回（二、1 共同鏡頭；社長 11-30「我要彷彿真的在走」「也要是流暢查看」）———
// 規格：共同底子/子畫面規格.md「進出鏡頭」；幕 .pl-sv-veil 與離開層 .pl-sv-leave 的約定在 assets/palace/subview.js 檔頭。
// 房間點了東西叫 enterSub(spec)（經 wire 的 ctx；房間不 import 這個模組）。兩種起點，第一格都跟當下的畫面一樣：
//   站上點：spec = { href, item }（item＝這一站 suite.js items 的錨點 id，用它的 quad 與 d）。有 WebGL2 → 相機照深度往它走（不轉頭；pushPlan），
//     停在它約佔畫面寬七成那一格；它不在正中就順著走過去（側移、眼高跟著，但不超過站圖看得到的範圍）。GPU 上的圖等 GL_WAIT 沒好、沒有
//     WebGL2、第一格畫不出 → 放大站圖本身（.pl-st，照同一個終點；不複製圖塊）。
//   近看裡點：spec = { href, layer, rect }（layer＝房間自己放大的那一層，蓋滿宮殿、用圖的像素座標，例：書房的 .pl-bibliothek-zoom；
//     rect＝[x0, y0, x1, y1] 那樣東西在那一層裡的框）。不接 GL，照那一層繼續放大到那樣東西（fit2d）。
//   減少動態：直接換網址。
// 停下的最後一格整個搬到 body 底下的 .pl-sv-veil（固定、蓋住宮殿那一塊；z-index 28＝跟 leave 層一樣在頁面之上、播放列與分頁列之下；inert），
// 再換網址。子畫面掛上後 subview.js 標 data-sv="taken"、淡掉、拿掉；沒人接（「翻書中……」等資料、「這本書還沒讀完」、還沒改成 mountSub 的舊頁）
// SUBV.cap 毫秒後自己淡掉拿掉（標了 taken 的再等一次才拿）。
// 移動中 busy＋.moving：手勢、再點、返回箭頭不收；網址照 go() 排隊。推完時有排隊的（按收藏、瀏覽器返回…）就不進子畫面：倒回站上、從那裡走
// 排隊的。走不了（GPU 等不到又放大不了、出錯）：有排隊的走排隊的，沒有就直接換網址。宮殿被拆、網址已經換了：什麼都不做。
// 回傳 Promise："gl"（照深度推近）、"2d"（放大站圖）、"zoom"（近看那一層）、"cut"（直接換網址）、null（沒進：正在動、宮殿不在、排隊的接手）。
// 房間拿到什麼都不用做。
// 拉回：引擎記著最後一次 enterSub（SUB：哪一站、哪一種起點、哪個網址）。app.js 回到那一站重畫宮殿（wireEnfilade）時，剛剛那一次換網址是從那個
// 子畫面（或同一層的另一個：書頁左右翻到 #/shelf/<另一本>）回來的，才拉回：
//   站上點的：引擎自己來——先畫推近停下那一格（GL；GPU 等 SUBV.wait 還沒好就用放大站圖那一格），接走 body 底下的 .pl-sv-leave（標 taken、
//     SUBV.fade 毫秒淡掉、拿掉後叫 __svRelease()），再倒著走回站上。
//   近看裡點的：房間在 wire 裡（同步）叫 pullBack(Promise<{ layer, rect }>)，近看擺回來時 resolve（rect＝「現在這一本」在近看裡的框；沒有就給
//     null，只淡掉 leave 層），引擎把那一層放大到停下那一格、接走 leave 層、再縮回去。房間沒叫（近看沒擺回來）就只快淡掉、不卡手勢；
//     SUBV.wait＋300 毫秒還沒擺回來也是。
//   拉回的當中 busy＋.moving；完了才走排隊的網址、備下一步（ready）。iOS 從邊緣滑回（swiped）、減少動態：不拉，leave 層當場拿掉。
// 不是從 enterSub 進去的（冷開子畫面再返回、03／05／07 現在的推近）：照舊直接畫站，有 .pl-sv-leave 也接走、SUBV.quick 毫秒淡掉。
// 數字都是編輯部自訂：推近 700 ms、近看放大 600 ms、拉回 650 ms、leave 層淡 200 ms（不是從 enterSub 進去的 160 ms）、幕最多 2500 ms、
// GPU 拉回時最多等 700 ms；停在七成寬（近看：七成寬或可見高度的 55%，取小的，最多 3 倍）、離它至少 0.35 m；在眼睛下方（上方）超過 10° 的東西，
// 停下時角度壓到一半、不小於 10°（書房的劃線本在立桌上：停下時在畫面 y 約 1257／1748，不跑到分頁列後面）。
// 停短（二、5，編輯部自訂；主線 12-08「停在桌子前」）：這幾樣東西推近時沿同一條直線最多走幾公尺（水平），停在那裡再淡進子畫面。
// 前廳門檻的信插：直推到信插前會從降臨環小圓桌上方 0.18 m 掠過。照桌子外緣算：桌心 (−1.20, 7.60)（vorzimmer.py TX、TY；suite.js
// vorzimmer.wreath 的 d 3.8 對得上）、欄杆外緣半徑 0.325×0.85＝0.276 m，再留 SUBV.near 0.35 m → 離桌心 0.626 m 那一點，
// 沿這條路 3.38 m（全長 4.83 m 的 70%）。~weihnacht 的聖誕樹（中心 x +1.20、離端牆 1.15 m、枝最寬約 0.53 m）離這條路最近 2.50 m，
// 不在路上。重算.sh 的 push_plan 讀這一行（同一個數字）；改了要重算那一組關鍵格。
const PUSH_STOP = { "vorzimmer.letters": 3.38 };
const SUBV = { fill: 0.7, ms: 700, zoomMs: 600, pullMs: 650, fade: 200, quick: 160, cap: 2500, wait: 700, zmax: 3, fillH: 0.55, near: 0.35, tilt: 10 };
let KEYS_IN = 0; // 量測用：最近一次照深度推近用了幾張路上的關鍵格（subInfo 的 keys）
let SUB = null; // 最後一次 enterSub：{ at, href, kind: "item" | "zoom", item }
const SUBNOW = { in: null, out: null }; // 量測用（subInfo）：最近一次推近／拉回 { how, t0 第一格, t1 到了 }
export const subInfo = () => SUBNOW;
const nap = (ms) => new Promise((r) => setTimeout(() => r(null), ms));
const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
// 站上點的推近：起點 P0（站）、終點 P1（[x, y, yaw, 眼高]），s＝它在終點放大幾倍，c→to＝它的中心在畫面上從哪裡到哪裡（放大站圖照這兩個）。
// 側移不超過往前的 VP[0]/F 倍、眼高降不超過 (H − VP[1])/F 倍（升不超過 VP[1]/F 倍）：同一顆鏡頭、不轉頭時，這樣終點看到的每一點都在站圖的
// 視野裡，畫面邊不破洞（條件跟深度無關）；留 5%。
function pushPlan(at, it) {
  const S = P.ST[at], P0 = poseOf(S), [x0, y0, x1, y1] = bbox(it.quad), Z = Number(it.d) || S.masks?.d_wall || 3;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2], X = ((c[0] - VP[0]) / F_PX) * Z, Yd = ((c[1] - VP[1]) / F_PX) * Z; // 右、下為正（公尺）
  const d1 = Math.max(Math.min(SUBV.near, Z * 0.85), Math.min(Z * 0.85, (Z * (x1 - x0)) / (SUBV.fill * W))), m0 = Z - d1;
  const lat0 = Math.max(-(VP[0] / F_PX) * m0 * 0.95, Math.min(((W - VP[0]) / F_PX) * m0 * 0.95, X));
  const th0 = Math.atan2(Yd, Z), lim = rad(SUBV.tilt), th1 = Math.abs(th0) <= lim ? th0 : Math.sign(th0) * Math.max(lim, Math.abs(th0) / 2);
  const dz0 = Math.max(-(VP[1] / F_PX) * m0 * 0.95, Math.min(((H - VP[1]) / F_PX) * m0 * 0.95, Yd - Math.tan(th1) * d1)); // 眼睛往下移多少
  const k = PUSH_STOP[it.id] ? Math.min(1, PUSH_STOP[it.id] / (Math.hypot(lat0, m0) || 1)) : 1, m = m0 * k, lat = lat0 * k, dz = dz0 * k, d = k < 1 ? Z - m : d1; // 停短：同一條直線走到 k（沒停短的照舊，逐位不變）
  const yw = rad(P0[2]), P1 = [P0[0] + Math.cos(yw) * lat - Math.sin(yw) * m, P0[1] + Math.sin(yw) * lat + Math.cos(yw) * m, P0[2], P0[3] - dz];
  return { P0, P1, s: Z / d, c, to: [VP[0] + ((X - lat) / d) * F_PX, VP[1] + ((Yd - dz) / d) * F_PX] };
}
// 平面放大：c 放大 s 倍搬到 to（translate(tx, ty) scale(s)，原點 0 0），宮殿看得到的那一塊（寬 W、高 hv，圖的像素）一直蓋滿
function fitT(s, c, to, hv) {
  s = Math.max(1, s);
  return { s, c, tx: Math.min(0, Math.max(W - s * W, to[0] - s * c[0])), ty: Math.min(0, Math.max(hv - s * H, to[1] - s * c[1])) };
}
const fit2d = (r, hv) => fitT(Math.min(SUBV.zmax, (SUBV.fill * W) / Math.max(1, r[2] - r[0]), (SUBV.fillH * hv) / Math.max(1, r[3] - r[1])), [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], [W / 2, hv * 0.45], hv);
// 一路的關鍵格（給 WAAPI，跑在合成執行緒）：倍數照指數變（看起來等速放大），中心沿直線走，每一格都蓋滿；兩頭緩
function zoomFrames(T, hv, out) {
  const n = 16, kf = [], c = T.c, ex = T.tx + T.s * c[0], ey = T.ty + T.s * c[1];
  for (let k = 0; k <= n; k++) {
    const e = herm3(k / n, 0, 0), v = out ? e : 1 - e, s = Math.exp(Math.log(T.s) * v);
    const tx = Math.min(0, Math.max(W - s * W, c[0] + (ex - c[0]) * v - s * c[0])), ty = Math.min(0, Math.max(hv - s * H, c[1] + (ey - c[1]) * v - s * c[1]));
    kf.push({ transform: `translate(${f(tx)}px, ${f(ty)}px) scale(${s.toFixed(5)})`, offset: k / n });
  }
  return kf;
}
async function play(el, kf, ms) { // 關鍵格走完（藏著的分頁動畫不報完：計時兜底）；最後一格寫進 style
  el.style.transformOrigin = "0 0";
  let a = null;
  try { a = el.animate(kf, { duration: ms, easing: "linear", fill: "forwards" }); } catch { /* none */ }
  if (a) await Promise.race([a.finished.catch(() => {}), nap(ms + 300)]);
  el.style.transform = kf[kf.length - 1].transform;
  try { a?.cancel(); } catch { /* gone */ }
}
const hvOf = (root) => { const k = root.clientWidth / W || 0.5; return root.clientHeight / k || H; };
// 停下的最後一格搬上幕：宮殿那一塊的天空（複本）、整個 .pl-box（站、房間的層、GL 那一格的拷貝）、返回鍵（複本）；宮殿接著被 app.js 換掉
const dropVeils = () => document.querySelectorAll("body > .pl-sv-veil").forEach((v) => v.remove()); // 幕是引擎的：上一張沒人接走的（舊頁、等資料的出口）
function veilUp() {
  dropVeils();
  const root = live.root, R = root.getBoundingClientRect();
  const v = document.createElement("div"); v.className = "pl-sv-veil"; v.inert = true; v.setAttribute("aria-hidden", "true");
  v.style.cssText = `position:fixed;left:${R.left}px;top:${R.top}px;width:${R.width}px;height:${R.height}px;z-index:28;overflow:hidden;pointer-events:none;background:#1c140e;--k:${(root.clientWidth / W).toFixed(5)}`;
  const sky = root.querySelector(".pl-sky"), bk = root.querySelector(".pl-back");
  if (sky) v.append(sky.cloneNode(true));
  v.append(live.box);
  if (bk && !bk.hidden) v.append(bk.cloneNode(true));
  document.body.append(v);
  const free = () => { for (const c of v.querySelectorAll("canvas")) { c.width = 0; c.height = 0; } for (const im of v.querySelectorAll("img")) { im.removeAttribute("srcset"); im.removeAttribute("src"); } };
  const gone = () => { v.remove(); free(); };
  const check = (again) => setTimeout(() => {
    if (!v.isConnected) { free(); return; } // 子畫面接走、拿掉了
    if (v.getAttribute("data-sv") === "taken") { if (again) gone(); else check(true); return; } // 正在淡：再等一次，還在就直接拿
    if (calm()) { gone(); return; }
    let fin = false; const end = () => { if (!fin) { fin = true; gone(); } };
    try { v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-out", fill: "forwards" }).finished.then(end, end); } catch { end(); }
    setTimeout(end, 400);
  }, SUBV.cap);
  check(false);
  return v;
}
export function enterSub(spec = {}) {
  const href = String(spec.href || "");
  if (!mounted() || !href || station(href)) return Promise.resolve(null);
  const root = live.root;
  if (live.busy || live.moving || root.classList.contains("moving")) return Promise.resolve(null);
  const me = live, at = live.at, S = P.ST[at], h0 = location.hash;
  const it = spec.item ? (S?.items || []).find((a) => a.id === spec.item && a.quad) || null : null;
  const zl = !it && spec.layer?.isConnected && Array.isArray(spec.rect) ? spec.layer : null;
  if (calm() || swiped() || (!it && !zl)) { SUBNOW.in = { how: "cut", t0: 0, t1: performance.now() }; location.hash = href; return Promise.resolve("cut"); }
  live.busy = true; root.classList.add("moving");
  const here = () => still(me) && live.at === at;
  const free = () => { live.busy = false; live.moving = null; root.classList.remove("moving"); };
  const queued = () => { const q = live.queued, qr = live.queuedRush; live.queued = null; live.queuedRush = false; if (q && q !== live.at) { go(q, qr); return true; } return false; };
  let wrap = null, el = null, st = null, T0 = 0;
  const undo = () => { wrap?.remove(); wrap = null; if (st) st.style.visibility = ""; if (el) el.style.transform = ""; };
  const cut = () => { // 走不了：畫面照原樣
    if (!here()) return null;
    undo(); free();
    if (queued()) return null;
    SUBNOW.in = { how: "cut", t0: 0, t1: performance.now() };
    if (location.hash === h0) location.hash = href;
    return "cut";
  };
  const land = (how) => { // 推到了：有排隊的就倒回站上走排隊的；不然最後一格搬上幕、換網址
    if (!here()) return null;
    if (live.queued || location.hash !== h0) { undo(); free(); queued(); return null; }
    SUB = { at, href, kind: it ? "item" : "zoom", item: it?.id || null };
    SUBNOW.in = { how, t0: T0, t1: performance.now(), keys: KEYS_IN };
    veilUp();
    location.hash = href;
    return how;
  };
  return (async () => {
    const mix = live.mix || nowMix(), hv = hvOf(root);
    KEYS_IN = 0;
    if (zl) { el = zl; T0 = performance.now(); await play(el, zoomFrames(fit2d(spec.rect, hv), hv, true), SUBV.zoomMs); return land("zoom"); }
    const plan = pushPlan(at, it);
    const r = await pushRigFor(at, it.id, mix, GL_WAIT); // 有路上的關鍵格（劃線本）就用那一條
    if (!here()) return null;
    const g = r && r.ep === glEpoch() ? glNow() : null;
    if (g && glAlive(g)) { // 照深度推近
      const tone = toneNow();
      if (warm(r, "push")) { await raf(); if (!here()) return null; }
      const L = layerOf(at, mix), q = S.depth ? await depthOf(DIR + S.depth.file).catch(() => null) : null;
      await Promise.all([...L.o.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
      if (!here()) return null;
      wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw pl-push";
      wrap.append(g.canvas, L.o); live.box.append(wrap); fasten(L, q);
      const seg = { kind: "push", P0: plan.P0, P1: r.P1 || plan.P1 }; // (有終點那張關鍵格：停在它的位置)
      KEYS_IN = r.lam ? r.path.length - 1 : 0;
      const draw = (u) => { const pose = segPose(seg, u); if (!glDraw(g, pose, weightsAt(r, pose), { F: F_PX, c: VP, dbg: PROBE.dbg, tone })) return false; carryLayer(L, pose, true); live.pose = pose; return true; };
      if (draw(0)) {
        T0 = performance.now();
        live.carry?.remove(); live.carry = null;
        live.box.querySelectorAll(".pl-walk").forEach((w) => { if (w !== wrap) w.remove(); });
        st = live.box.querySelector(".pl-st"); if (st) st.style.visibility = "hidden";
        const T = SUBV.ms;
        const done = await new Promise((fin) => {
          let t0 = null;
          const late = setTimeout(() => fin(here() ? "late" : null), T + 600); // 時鐘停了（App 到背景）
          const tick = (now) => {
            if (!here()) { clearTimeout(late); return fin(null); }
            if (t0 === null) t0 = now;
            const t = Math.min(T, now - t0);
            if (!draw(t / T)) { clearTimeout(late); return fin(false); }
            if (t < T) live.moving = requestAnimationFrame(tick); else { clearTimeout(late); fin(true); }
          };
          live.moving = requestAnimationFrame(tick);
        });
        if (!here()) return null;
        if (done === "late" && live.moving > 0) cancelAnimationFrame(live.moving);
        live.moving = null;
        if (done === true || (done === "late" && draw(1))) {
          // 最後一格：GL 的畫布在同一格裡（還沒送上畫面、緩衝還在）拷進一張 2D 畫布——GL 那張是共用的，宮殿一離開就收回
          const snap = document.createElement("canvas"); snap.width = W; snap.height = H;
          let ok = true;
          try { snap.getContext("2d").drawImage(g.canvas, 0, 0); } catch { ok = false; }
          if (ok) { g.canvas.replaceWith(snap); return land("gl"); }
        }
      }
      undo(); // 畫不出、繪圖環境掉了：放大站圖接著做
    }
    el = live.box.querySelector(".pl-st");
    if (!el) return cut();
    T0 = performance.now();
    await play(el, zoomFrames(fitT(plan.s, plan.c, plan.to, hv), hv, true), SUBV.ms);
    return land("2d");
  })().catch((e) => { console.warn("enter sub off, cut:", e?.message); return cut(); });
}

// 退回：是不是從 enterSub 進去的那一頁回到這一站（網址就是這一站的，剛剛那一次換網址從那個子畫面、或同一層的另一個來）
const bare = (h) => String(h || "").replace(/\/+$/, "");
function subBack(at) {
  const s = SUB;
  if (!s || s.at !== at || station(location.hash) !== at || bare(LASTHASH.to) !== bare(location.hash)) return null;
  const from = bare(LASTHASH.from), h = bare(s.href), up = h.slice(0, h.lastIndexOf("/"));
  // （同一層的另一頁不算宮殿的站：信插 #/saved/list 的上一層是 #/saved，#/saved/plan、#/saved/<房間> 是站，從那裡回來不是從信插回來；二、5）
  return from === h || (up.length > 2 && from.startsWith(`${up}/`) && !from.slice(up.length + 1).includes("/") && !station(from)) ? s : null;
}
const takeLeave = () => { const ls = [...document.querySelectorAll("body > .pl-sv-leave")]; ls.forEach((l) => l.setAttribute("data-sv", "taken")); return ls; };
function fadeLeave(ls, ms) { // 淡掉、拿掉（叫它的 __svRelease：subview.js 放圖）
  return Promise.all(ls.map((l) => new Promise((done) => {
    let fin = false;
    const end = () => { if (fin) return; fin = true; if (l.__svRelease) l.__svRelease(); else l.remove(); done(); };
    if (!ms || calm() || !l.isConnected) { end(); return; }
    try { l.animate([{ opacity: getComputedStyle(l).opacity }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" }).finished.then(end, end); } catch { end(); }
    setTimeout(end, ms + 150);
  })));
}
function subFree(me) { // 拉回完了：手勢回來、排隊的網址、備下一步
  if (!still(me)) return;
  live.busy = false; live.moving = null; live.root.classList.remove("moving");
  if (SUBNOW.out && !SUBNOW.out.t1) SUBNOW.out.t1 = performance.now();
  const q = live.queued, qr = live.queuedRush; live.queued = null; live.queuedRush = false;
  if (q && q !== live.at) { go(q, qr); return; }
  const at = live.at;
  setTimeout(() => { if (live === me) ready(at); }, 300);
}
// 平面拉回：el 先擺在停下那一格，leave 層淡掉，再縮回去
async function pull2d(el, T, hv, ls, here) {
  const kf = zoomFrames(T, hv, false);
  el.style.transformOrigin = "0 0"; el.style.transform = kf[0].transform;
  SUBNOW.out = { how: el.classList.contains("pl-st") ? "2d" : "zoom", t0: performance.now(), t1: 0 };
  await fadeLeave(ls, SUBV.fade);
  if (!here()) return;
  await play(el, kf, SUBV.pullMs);
  el.style.transform = "";
}
// wireEnfilade 畫好站以後：從 enterSub 進去的就拉回，不是的有 leave 層就快淡掉
function subArrive(root) {
  if (!mounted() || live.root !== root) return;
  const me = live, at = live.at, sb = subBack(at), ls = takeLeave(), ask = me.pullAsk;
  me.pullAsk = null;
  dropVeils(); // 進去時的幕沒人接（舊頁、「翻書中……」）就很快回來：不留著蓋住畫回來的站
  if (!sb) { if (ls.length) fadeLeave(ls, SUBV.quick); return; }
  SUB = null;
  SUBNOW.out = { how: "none", t0: performance.now(), t1: 0 };
  if (calm() || swiped()) { SUBNOW.out = { how: "cut", t0: 0, t1: performance.now() }; fadeLeave(ls, 0); return; }
  // 近看裡點的：房間在 wire 裡（settle，比這裡早）已經叫了 pullBack 才拉；沒叫（近看沒擺回來，例：去過連載才回來）只快淡掉，不卡手勢
  if (sb.kind === "zoom" && !ask) { fadeLeave(ls, SUBV.quick).then(() => { if (SUBNOW.out && !SUBNOW.out.t1) SUBNOW.out.t1 = performance.now(); }); return; }
  live.busy = true; root.classList.add("moving");
  const here = () => still(me) && live.at === at;
  if (sb.kind === "zoom") { pullZoom(me, ask, ls, here); return; }
  let wrap = null, st = null;
  (async () => {
    const S = P.ST[at], it = (S.items || []).find((a) => a.id === sb.item && a.quad), mix = live.mix || nowMix();
    if (!it) { await fadeLeave(ls, SUBV.quick); return; }
    const plan = pushPlan(at, it);
    const r = await pushRigFor(at, it.id, mix, SUBV.wait, SUBV.wait); // 拉回：關鍵格那副多半要從頭做，等得比點下去久（pushRigFor 註解）
    if (!here()) return;
    const g = r && r.ep === glEpoch() ? glNow() : null;
    if (g && glAlive(g)) { // 照深度倒著走
      const tone = toneNow();
      if (warm(r, "push")) { await raf(); if (!here()) return; }
      const L = layerOf(at, mix), q = S.depth ? await depthOf(DIR + S.depth.file).catch(() => null) : null;
      await Promise.all([...L.o.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
      if (!here()) return;
      wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw pl-push";
      wrap.append(g.canvas, L.o); live.box.append(wrap); fasten(L, q);
      const seg = { kind: "push", P0: r.P1 || plan.P1, P1: plan.P0 };
      const draw = (u) => { const pose = segPose(seg, u); if (!glDraw(g, pose, weightsAt(r, pose), { F: F_PX, c: VP, dbg: PROBE.dbg, tone })) return false; carryLayer(L, pose, true); live.pose = pose; return true; };
      if (draw(0)) {
        SUBNOW.out = { how: "gl", t0: performance.now(), t1: 0, keys: r.lam ? r.path.length - 1 : 0 };
        st = live.box.querySelector(".pl-st"); if (st) st.style.visibility = "hidden";
        await fadeLeave(ls, SUBV.fade);
        if (!here()) return;
        const T = SUBV.pullMs;
        await new Promise((fin) => {
          let t0 = null;
          const late = setTimeout(fin, T + 600);
          const tick = (now) => {
            if (!here()) { clearTimeout(late); return fin(); }
            if (t0 === null) t0 = now;
            const t = Math.min(T, now - t0);
            if (!draw(t / T)) { clearTimeout(late); return fin(); } // 繪圖環境掉了：站上那張就是終點
            if (t < T) live.moving = requestAnimationFrame(tick); else { clearTimeout(late); fin(); }
          };
          live.moving = requestAnimationFrame(tick);
        });
        if (!here()) return;
        if (live.moving > 0) cancelAnimationFrame(live.moving);
        if (st) st.style.visibility = "";
        await raf();
        wrap.remove(); wrap = null;
        return;
      }
      wrap.remove(); wrap = null;
    }
    const el = live.box.querySelector(".pl-st"); // GPU 還沒好：放大站圖那一格起
    if (el) await pull2d(el, fitT(plan.s, plan.c, plan.to, hvOf(root)), hvOf(root), ls, here); else await fadeLeave(ls, SUBV.quick);
  })().catch((e) => {
    console.warn("pull back off:", e?.message);
    if (!here()) return;
    wrap?.remove(); if (st) st.style.visibility = "";
    const el = live.box.querySelector(".pl-st"); if (el) el.style.transform = "";
    fadeLeave(ls, 0);
  }).then(() => subFree(me));
}
// 房間的近看擺回來了（書房 resume）：那一層從停下那一格縮回去（見上面「拉回」）
// 近看裡點的拉回：房間在 wire 裡叫 pullBack(spec 或 Promise<spec>)（spec＝{ layer, rect }：近看擺回來的那一層、「現在這一本」在裡面的框；
// rect 給 null＝只淡掉 leave 層）。叫的時候 subArrive 還沒來（settle 先 wire），先記著；subArrive 認出是從近看推進去的那一頁回來，才拉。
// 擺回來等太久（SUBV.wait＋300 毫秒）就不拉、快淡掉。
function pullBack(spec = {}) {
  if (!mounted()) return Promise.resolve(false);
  const p = Promise.resolve(spec);
  live.pullAsk = p;
  return p.then(() => true, () => false);
}
function pullZoom(me, ask, ls, here) {
  Promise.race([ask.catch(() => null), nap(SUBV.wait + 300).then(() => "late")]).then((spec) => {
    const el = spec?.layer, r = spec?.rect;
    if (!el?.isConnected || !Array.isArray(r) || !here()) return here() ? fadeLeave(ls, SUBV.quick) : null;
    const hv = hvOf(me.root);
    return pull2d(el, fit2d(r, hv), hv, ls, here).catch((e) => { console.warn("pull back off:", e?.message); el.style.transform = ""; fadeLeave(ls, 0); });
  }).then(() => subFree(me));
}

let BYE = false;
// A palace no longer on screen (drawn again, or 收藏 left): what it holds let go — the room's own taps and watchers (its
// wire()), its clock and window listeners, a move under way; and the GPU's pictures, the canvas taken out of the old DOM
// (palace/walkgl.js glFree), so nothing keeps the old tree
function bye(L) {
  if (!L || L.gone) return;
  L.gone = true;
  L.unwire?.(); L.unwire = null;
  if (L.moving) cancelAnimationFrame(L.moving);
  L.nameA?.cancel(); clearTimeout(L.nameT);
  L.off?.(); L.carry = null;
  if (HOLD?.wrap && !HOLD.wrap.isConnected) HOLD = null;
}
const freeGL = () => { glFree(); GLR.clear(); RIGS.clear(); };
// 收藏 left: the GPU let go, and the palace itself (live: its tree, the 2D moves' canvases in live.rigs, not kept while away). These two
// are made here, not in wireEnfilade: a function made there keeps that palace's whole scope (root…), and these stay for good — the
// first palace drawn was kept so, as long as the page lived (12-01: Chromium heap snapshot)
const leftPalace = () => setTimeout(() => { if (!mounted() && live && !live.gone) { bye(live); freeGL(); live = null; } }, 900);
const glBack = () => { if (mounted() && !document.hidden && glStale()) ready(live.at); }; // the browser handing a lost context back: the moves from here made anew
export function wireEnfilade(root, d) {
  if (!root) return;
  if (live && live.root !== root) { bye(live); freeGL(); } // the palace drawn before this one (left, or drawn again)
  const box = root.querySelector(".pl-box");
  live = { root, box, at: d.at, data: d, mix: null, moving: null, rigs: new Map(), unwire: null };
  EMPTY = emptyRooms(d);
  const fit = () => root.style.setProperty("--k", (root.clientWidth / W).toFixed(5));
  fit(); addEventListener("resize", fit);
  paint();
  const tick = setInterval(() => { if (!root.isConnected) { clearInterval(tick); removeEventListener("resize", fit); return; } if (!document.hidden) paint(); }, 2 * 60 * 1000);
  if (!BYE) { BYE = true; addEventListener("hashchange", leftPalace); glWatch(glBack); }
  // back from the background: the hour's light; and the moves from here made ready again if the GPU took the context away meanwhile, or
  // if they were not made while the app was hidden (ready)
  const vis = () => { if (document.hidden || !root.isConnected) return; paint(); if (live?.root === root && !live.gone && (glStale() || live.held)) ready(live.at); };
  document.addEventListener("visibilitychange", vis);
  live.off = () => { clearInterval(tick); removeEventListener("resize", fit); document.removeEventListener("visibilitychange", vis); };
  // the back arrow: the same step back as a swipe up (from a page its threshold, from a threshold the room before; the browser's
  // own back when the entry before is that one) — not app.js's wireBack, which always went back in history, wherever that led
  root.querySelector(".pl-back")?.addEventListener("click", (e) => {
    if (!live || live.root !== root || live.gone) return;
    const b = backOf(live.at);
    if (!b || !ADDR[b]) return;
    e.preventDefault();
    if (!live.busy) stepBack(b);
  });
  let x0 = 0, y0 = null, t0 = 0;
  const gStart = (x, y) => { x0 = x; y0 = y; t0 = Date.now(); };
  const gEnd = (x, y) => {
    if (y0 == null) return;
    const dx = x - x0, dy = y - y0, ms = Date.now() - t0; y0 = null;
    if (ms <= 1200) swipe(dx, dy, ms);
  };
  // a second finger down (a pinch, two fingers tapped): not a swipe; the system taking the touch (its swipe back from the edge, a
  // call): none either (編輯部自訂)
  root.addEventListener("touchstart", (e) => { if (e.touches.length > 1) { y0 = null; return; } gStart(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  root.addEventListener("touchcancel", () => { y0 = null; }, { passive: true });
  root.addEventListener("touchend", (e) => gEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY), { passive: true });
  settle();
  const pulled = subBack(d.at); // （二、5：從信插 #/saved/list 退回前廳，app.js 的 d.enter 也是 true——要拉回就不播進場那一步，兩個動畫不疊在同一張站圖上）
  subArrive(root); // 子畫面退回這一站（二、1）：從 enterSub 進去的拉回；不是的，有 leave 層就快淡掉
  if (d.enter && !pulled && !calm() && !swiped()) { // arriving from another tab: the camera settles a step forward as the light comes up (not after the browser's own swipe back: it slid the page in already)
    const st = box.querySelector(".pl-st"), vp = P.ST[d.at].vp;
    st.style.transformOrigin = `${vp[0]}px ${vp[1]}px`;
    st.animate([{ transform: "scale(.965)", opacity: 0.2 }, { transform: "scale(1)", opacity: 1 }], { duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
}

// probe only (共同底子/工具): hold a move still (frames for the report). holdAt: the step from A to B at fraction p;
// holdPose: the camera at any pose [x, y, yaw°, z] drawn by that step's or turn's pictures (to set beside a true rendering; z, the eye's
// height, A's when not given);
// holdTurn: the turn from threshold A to page S at u of its time (m0: met at speed, out: the way back). Each returns "gl" or "2d".
let HOLD = null;
async function hold(kind, A, B, pose, item) {
  if (!mounted()) return null;
  const mix = live.mix || nowMix(), r = kind === "push" && item ? (pushLine(await glRig("pushk", A, A, mix), item) || (await glRig(kind, A, B, mix))) : await glRig(kind, A, B, mix);
  if (!r) {
    if (kind !== "step") return "none";
    const r2 = await rig(A, B, mix), wrap = document.createElement("div"); wrap.className = "pl-walk"; wrap.style.cssText = `--vx:${f(r2.vp[0])}px;--vy:${f(r2.vp[1])}px`;
    for (const c of [r2.cW, r2.c2, r2.cF, r2.cB, r2.c1, r2.c0]) if (c) wrap.append(c);
    HOLD?.wrap.remove(); live.box.append(wrap); live.box.querySelector(".pl-st").style.visibility = "hidden"; HOLD = null;
    frame(r2, [r2.c0, r2.c1, r2.c2, r2.cB, r2.cW, r2.cF], clamp((pose[1] - P.ST[A].loc[1]) / r2.move));
    return "2d";
  }
  const g = glReady(W, H), key = `${kind}:${A}>${B}`, ids = A === B ? [A] : [A, B]; // (推近：同一站)
  if (!HOLD || HOLD.key !== key || !HOLD.wrap.isConnected) {
    HOLD?.wrap.remove();
    const wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw";
    const layers = ids.map((id) => layerOf(id, mix));
    wrap.append(g.canvas, ...layers.map((L) => L.o)); live.box.append(wrap);
    const qs = await Promise.all(ids.map((id) => (P.ST[id].depth ? depthOf(DIR + P.ST[id].depth.file).catch(() => null) : null)));
    layers.forEach((L, i) => fasten(L, qs[i]));
    live.box.querySelector(".pl-st").style.visibility = "hidden";
    HOLD = { key, wrap, layers, tone: toneNow() };
  }
  glDraw(g, pose, weightsAt(r, pose), { F: F_PX, c: VP, dbg: PROBE.dbg, tone: HOLD.tone });
  for (const L of HOLD.layers) carryLayer(L, pose, true);
  return "gl";
}
export async function holdAt(p, A = P.ORDER[0], B = P.ORDER[1]) {
  const SA = P.ST[A], SB = P.ST[B];
  return hold("step", A, B, [SA.loc[0], SA.loc[1] + (SB.loc[1] - SA.loc[1]) * p, SA.yaw || 0, zAlong(SA.loc[2], SB.loc[2], p)]);
}
export const holdPose = (pose, kind = "turn", A = "bibliothek.axis", B = "bibliothek.shelf") => hold(kind, A, B, pose.length > 3 ? pose : [...pose.slice(0, 3), P.ST[A]?.loc[2]]);
// probe only（二、1）：推近停在 u（0＝站、1＝停下那一格）那一格，回傳 { how, pose, plan, keys（用到的關鍵格；空的＝只有站圖）, w（這一格各張的權重）}
export async function holdPush(u, item = "bibliothek.marks", at = live?.at) {
  const it = (P.ST[at]?.items || []).find((a) => a.id === item);
  if (!mounted() || !it) return { how: "none" };
  const mix = live.mix || nowMix(), r = pushLine(await glRig("pushk", at, at, mix), item) || (await glRig("push", at, at, mix));
  const plan = pushPlan(at, it), pose = segPose({ kind: "push", P0: plan.P0, P1: r?.P1 || plan.P1 }, u);
  const how = await hold("push", at, at, pose, item);
  return { how, pose, plan, keys: r?.lam ? r.path.map((x) => x.id) : [], w: r ? weightsAt(r, pose).map((x) => [x.id, +x.w.toFixed(3)]) : [] };
}
export function holdTurn(u, A = "bibliothek.axis", S = "bibliothek.shelf", m0 = 0, out = false) {
  const pose = segPose({ kind: "turn", A, S, m0, out, ms: TURN_MS }, u);
  return hold("turn", A, S, pose).then((how) => ({ how, pose }));
}
// probe only: where a move puts the camera through its time (the plan from one station to another, sampled every dt ms)
export function planPoses(from, to, dt = 50) {
  const { segs } = planOf(from, to), out = [];
  let T = 0;
  for (const s of segs) { for (let t = 0; t < s.ms; t += dt) out.push([T + t, s.kind, ...segPose(s, t / s.ms).map((v) => +v.toFixed(4))]); T += s.ms; }
  const s = segs[segs.length - 1]; if (s) out.push([T, s.kind, ...segPose(s, 1).map((v) => +v.toFixed(4))]);
  return out;
}
// probe only（一、8）：沿牆走停在 u（時間的比例）那一格：GPU 的畫面加兩站的 DOM 層，跟走的時候同一個 draw（房間的 each 也照跑）。
// 站上那一面藏起來；holdEnd() 收掉（房間疊的那一段牆要重畫才回來，探針之後換頁或重載）
export async function holdAlong(u, A = "galerie.wall0", B = "galerie.wall1") {
  if (!mounted()) return null;
  const m = await alongMake(A, B, live.mix || nowMix());
  if (!m) return { how: "none" };
  HOLD?.wrap.remove(); HOLD = null; live.box.querySelectorAll(".pl-walk").forEach((w) => w.remove());
  const wrap = document.createElement("div"); wrap.className = "pl-walk pl-glw pl-along";
  wrap.append(m.g.canvas, m.LA.o, m.LB.o); live.box.append(wrap);
  [...live.box.children].forEach((e) => { if (e !== wrap) e.style.visibility = "hidden"; });
  const ok = m.draw(u, toneNow());
  return { how: ok ? "gl" : "lost", pose: live.pose, d: m.d, ms: m.seg.ms };
}
export const glInfo = () => ({ rigs: [...GLR.keys()], pose: live?.pose || null, gpu: glStats() });
export function holdEnd() { HOLD?.wrap.remove(); HOLD = null; live?.box.querySelectorAll(".pl-walk").forEach((w) => w.remove()); const st = live?.box.querySelector(".pl-st"); if (st) st.style.visibility = ""; }
