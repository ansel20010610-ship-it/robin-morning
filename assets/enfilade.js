// 宮殿穿堂 (Enfilade), photographic (共同底子, 2026-11-29 night; the owner picked 丙 照片級 and, for its light, 乙 暗一階).
// 收藏 is a wing of a Viennese palace, room after room with the doorways in one line, the garden and its wishing pool
// beyond the ballroom's French doors. Every room is a set of photographs rendered in Blender (共同底子/blender), one
// per station (where the camera stands) and per hour (seven: sunrise … night, the key frames of salon.js lightAt):
// the page shows the two around the minute, one faded over the other. What changes (the counts on the brass, the
// candles lit on the wreath, the doorways to tap) is DOM laid on the picture by four corners rendered with it
// (matrix3d). Walking from one doorway to the next is the picture itself, drawn three times by depth (the room,
// its near part, the rooms beyond) and each enlarged as the camera's step enlarges it, the next station's picture
// showing through the doorway: only transform and opacity move, on four canvases made before the step is taken.
// The data is assets/palace/suite.js (written by 共同底子/blender/post/suite.py, never by hand).
import { esc, twNow, ROBIN_PATHS } from "./util.js";
import { lightAt } from "./salon.js";
import { sunTimes } from "./wetter.js";
import { advent } from "./feasts.js";
import { calm } from "./motion.js";
import * as P from "./palace/suite.js";
import { ROOMS } from "./palace/rooms.js"; // each room's own DOM on its pictures (assets/rooms/<key>.js), listed by the integration

const W = P.RES[0], H = P.RES[1], DIR = "assets/palace/";
const f = (n) => (Math.round(n * 100) / 100).toString();
// the page at an address, if it is a station of the palace: the station's id, else null
export const station = (h) => P.ROUTES[String(h || "").replace(/\/+$/, "")] || null;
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
const src = (id, k) => DIR + slotsOf(id)[k];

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

function overlays(id, d, mix) {
  const S = P.ST[id], by = Object.fromEntries(d.drawers.map(([k, name, count, unit]) => [k, { name, count, unit }]));
  let s = "";
  for (const p of S.plaques || []) { // the brass under a lintel: what is inside (cut and filled with black wax)
    const t = countLine(p.room, by), [x0, , x1] = bbox(p.quad);
    if (!t || x1 - x0 < 80) continue; // too far to be read: the brass as it was rendered
    const w = Math.round(p.size[0] * 1000), h = Math.round(p.size[1] * 1000), fs = Math.min(86, (w * 0.8) / Math.max(2.2, [...t].length * 0.92));
    s += `<div class="pl-plaque" style="width:${w}px;height:${h}px;font-size:${f(fs)}px;--l:${f(lit(p, mix))};transform:${quadMatrix(w, h, p.quad)}"><span>${esc(t)}</span></div>`;
  }
  const n = candles(twNow().date);
  (S.flames || []).slice(0, n).forEach((fl, i) => {
    const [x0, y0, x1, y1] = bbox(fl.quad), cx = (x0 + x1) / 2, sz = Math.max(4, (y1 - y0));
    s += `<i class="pl-flame" style="left:${f(cx)}px;top:${f(y1)}px;--s:${f(sz / 40)};--d:${f(i * 0.37)}s"><i></i></i>`;
  });
  const R = ROOMS[S.room];
  if (R?.overlay) s += R.overlay(id, d, { mix, quadMatrix, bbox, lit, W, H, st: S });
  if (d.bird && S.bird) s += `<svg class="pl-robin" viewBox="6 16 54 38" style="left:${f(S.bird[0])}px;top:${f(S.bird[1])}px;width:${f(S.bird[2])}px" aria-hidden="true">${ROBIN_PATHS.replace(/class="e-robin"/g, 'fill="#c0562a"').replace(/class="e-(wing|legs)"/g, 'fill="none" stroke="#2a1a10"').replace(/class="e-[a-z]+"/g, 'fill="#2a1a10"')}</svg>`;
  return s;
}
function hotspots(id, d) {
  const S = P.ST[id];
  return (S.hot || []).map((h) => {
    const [x0, y0, x1, y1] = bbox(h.quad), built = station(h.route);
    return `<a class="pl-door" href="${esc(h.route)}" style="left:${f((x0 / W) * 100)}%;top:${f((y0 / H) * 100)}%;width:${f(((x1 - x0) / W) * 100)}%;height:${f(((y1 - y0) / H) * 100)}%" aria-label="${built ? "走進" : "打開"}${esc(h.label || "")}"></a>`;
  }).join("");
}
function stationHtml(id, d, mix) {
  return `<div class="pl-st" data-id="${id}"><img class="pl-im" src="${src(id, mix.a)}" alt="" draggable="false"><img class="pl-im b" src="${src(id, mix.b)}" style="opacity:${f(mix.t)}" alt="" draggable="false"><div class="pl-ov">${overlays(id, d, mix)}</div></div>`;
}

// d: { drawers: app.js's DRAWERS, bird (a 特供版 phone), at: a station id, enter }
const emptyRooms = (d) => new Set(Object.entries(DRAWER).filter(([, k]) => d.drawers.some(([dk, , n]) => dk === k && !n)).map(([room]) => room));
export function enfiladeHtml(d) {
  EMPTY = emptyRooms(d);
  const mix = nowMix(), first = d.at === P.ORDER[0];
  return `<div class="pl" data-at="${d.at}" aria-label="收藏：宮殿穿堂">
    <i class="pl-sky" aria-hidden="true"></i>
    <div class="pl-box">${stationHtml(d.at, d, mix)}</div>
    <div class="pl-hot">${hotspots(d.at, d)}</div>
    <a class="sc-back pl-back"${first ? " hidden" : ""} data-back href="#/saved" aria-label="退回前廳"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></a>
    <div class="pl-name" data-room="${esc(P.ST[d.at]?.room || "")}"${NAME_OFF.has(d.at) ? ' style="opacity:0"' : ""} aria-live="polite">${nameHtml(P.ST[d.at]?.room)}</div>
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
    p = (im.decode ? im.decode() : new Promise((r) => { im.onload = r; })).then(() => im, () => im);
    IMG.set(url, p);
    if (IMG.size > 40) IMG.delete(IMG.keys().next().value);
  }
  return p;
}
const mixImages = (id, mix) => Promise.all([image(src(id, mix.a)), image(src(id, mix.b))]);

// the hour's light: the two pictures and the fade between them; the sky behind the panes (salon.js lightAt's sky)
function paint() {
  if (!mounted() || live.moving) return;
  const mix = nowMix(), st = live.box.querySelector(".pl-st"), [ia, ib] = st.querySelectorAll(".pl-im"), id = live.at;
  const { rise, set } = sunTimes(), L = lightAt(minutes(), rise, set);
  live.root.querySelector(".pl-sky").style.background = `linear-gradient(${L.sky.map((c, i) => `rgb(${c.map(Math.round).join(",")}) ${i * 33}%`).join(",")})`;
  const same = live.mix && live.mix.a === mix.a && live.mix.b === mix.b;
  live.mix = mix;
  if (same) { ib.style.opacity = f(mix.t); return; }
  mixImages(id, mix).then(() => { if (!mounted() || live.at !== id || live.moving) return; ia.src = src(id, mix.a); ib.src = src(id, mix.b); ib.style.opacity = f(mix.t); });
}

// ——— the step from one doorway to the next ———
// One station's picture drawn into three canvases — whole, the room (masks.room), its near part (masks.near) — and
// the next station's whole; each scaled about the vanishing point by d / (d − m) for its depth d as the camera
// steps m metres on: the near part fastest, the room, the rooms seen through the doorway, the next picture exact.
function canvasOf(imgs, mix, mask) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.drawImage(imgs[0], 0, 0, W, H);
  if (mix.t > 0.003) { x.globalAlpha = mix.t; x.drawImage(imgs[1], 0, 0, W, H); x.globalAlpha = 1; }
  if (mask) { x.globalCompositeOperation = "destination-in"; x.drawImage(mask, 0, 0, W, H); }
  return c;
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
function softOf(imgs, mix) { // a twelfth the size: only the colours and the light are left, as at the edge of the eye when walking
  const c = document.createElement("canvas"); c.width = W / 12; c.height = H / 12;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(imgs[0], 0, 0, c.width, c.height);
  if (mix.t > 0.003) { x.globalAlpha = mix.t; x.drawImage(imgs[1], 0, 0, c.width, c.height); }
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
async function rig(A, B, mix) {
  const key = `${A}>${B}>${mix.a}${mix.b}${mix.t.toFixed(2)}`;
  if (live.rigs.has(key)) return live.rigs.get(key);
  const SA = P.ST[A], SB = P.ST[B], wide = wideOf(B);
  const [ia, ib, mr, mn, iw, mbr] = await Promise.all([mixImages(A, mix), mixImages(B, mix), image(DIR + SA.masks.room), image(DIR + SA.masks.near),
    wide ? Promise.all([image(DIR + wide.slots[mix.a]), image(DIR + wide.slots[mix.b])]) : null, SB.masks?.room ? image(DIR + SB.masks.room) : null]);
  // the next picture in two depths when it has its room mask (the owner, 2026-11-30: 「退出的時候遠景會閃」): its room, scaled for its
  // far wall, and the rooms beyond its doorway, scaled for the wall after — one scale for both left the far rooms too small
  // early in the step and the picture behind them too large, two copies of the far doorways crossing as they faded
  const r = { c2: canvasOf(ia, mix), c1: canvasOf(ia, mix, mr), c0: canvasOf(ia, mix, mn), cB: iw ? canvasOf(ib, mix, mbr) : feather(canvasOf(ib, mix, mbr), 64), cF: mbr ? canvasOf(ib, mix, farOf(mbr)) : null, // with the wide picture under it the next one needs no soft edge
    cW: iw ? canvasOf(iw, mix) : softOf(ib, mix),
    wide: iw ? wide.k : 0, move: SB.loc[1] - SA.loc[1], dW: SA.masks.d_wall, dN: SA.masks.d_next, dB: SB.masks.d_wall, dBn: mbr ? SB.masks.d_next : 0, z0: SA.masks.d_near * 0.85, vp: SA.vp };
  live.rigs.set(key, r);
  if (live.rigs.size > 4) live.rigs.delete(live.rigs.keys().next().value);
  return r;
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
// `last`: the move that arrives draws the station; one that another move follows leaves its last frame (live.carry) for it
async function step(A, B, fw, ms, ease, last = true) {
  const mix = live.mix || nowMix(), r = await rig(A, B, mix);
  if (!mounted()) return;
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
  live.box.append(wrap);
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
  if (!mounted()) return;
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
async function turn(A, B, ms, last = true) {
  const mix = live.mix || nowMix(), [ia, ib] = await Promise.all([mixImages(A, mix), mixImages(B, mix)]);
  if (!mounted()) return;
  const cA = canvasOf(ia, mix), cB = canvasOf(ib, mix), dy = (P.ST[B].yaw || 0) - (P.ST[A].yaw || 0), sg = dy === 0 ? 1 : Math.sign(dy);
  const wrap = document.createElement("div"); wrap.className = "pl-walk pl-turn";
  const oA = ovOf(A, mix), oB = ovOf(B, mix); oB.style.opacity = "0";
  wrap.append(cB, oB, cA, oA); live.box.append(wrap);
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
  if (!mounted()) return;
  if (!last) { live.carry = wrap; return; }
  old.outerHTML = stationHtml(B, live.data, mix);
  await Promise.all([...live.box.querySelectorAll(".pl-st img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
  wrap.remove();
}
const axisOf = (id) => (P.ST[id]?.kind === "page" ? P.ST[id].axis : id);

// For app.js: the page at `h` is a station of the palace already on screen — walk there instead of drawing:
// turn back to the room's threshold if at one of its pages, step along the line of doorways (one room at a time,
// several in one run when the plan is tapped), turn to the page.
export function walk(h) {
  const to = station(h);
  if (!to || !mounted() || live.at === to) return false;
  const from = live.at, a0 = axisOf(from), a1 = axisOf(to), i0 = P.ORDER.indexOf(a0), i1 = P.ORDER.indexOf(a1);
  live.at = to; live.root.dataset.at = to;
  live.root.querySelector(".pl-hot").innerHTML = "";
  live.root.querySelector(".pl-back").hidden = to === P.ORDER[0];
  if (calm() || i0 < 0 || i1 < 0) { live.box.innerHTML = stationHtml(to, live.data, live.mix || nowMix()); settle(); return true; }
  const fw = i1 > i0, hops = [];
  for (let i = i0; i !== i1; i += fw ? 1 : -1) hops.push(fw ? [P.ORDER[i], P.ORDER[i + 1]] : [P.ORDER[i - 1], P.ORDER[i]]);
  live.root.classList.add("moving");
  (async () => {
    const turnIn = to !== a1, n = hops.length;
    if (from !== a0) { if (n === 0) nameTurn(from, a0, 850); await turn(from, a0, 850, n === 0 && !turnIn); }
    for (const [k, [A, B]] of hops.entries()) {
      if (!mounted() || live.at !== to) return;
      const ease = n === 1 ? "both" : k === 0 ? "in" : k === n - 1 ? "out" : "none";
      const ms = Math.max(650, (P.ST[B].loc[1] - P.ST[A].loc[1]) * (n === 1 ? 290 : 190));
      await rig(A, B, live.mix || nowMix()).catch(() => {}); // the step's canvases first (kept), so the name keeps time with the picture
      if (!mounted() || live.at !== to) return;
      nameStep(A, B, fw, ms, k, n, NAME_OFF.has(from), NAME_OFF.has(to));
      await step(A, B, fw, ms, ease, k === n - 1 && !turnIn);
    }
    if (mounted() && live.at === to && turnIn) { if (n === 0) nameTurn(a1, to, 900); await turn(a1, to, 900, true); }
    if (!mounted() || live.at !== to) return;
    live.moving = null; live.root.classList.remove("moving");
    settle();
  })();
  return true;
}
// arrived: the doorways to tap, the hour's light, the next steps made ready
function settle() {
  if (!mounted()) return;
  live.moving = null;
  live.carry?.remove(); live.carry = null;
  live.unwire?.(); live.unwire = null;
  const R = ROOMS[P.ST[live.at]?.room];
  if (R?.wire) live.unwire = R.wire(live.root, live.at, live.data, { mix: live.mix || nowMix(), quadMatrix, bbox, lit, W, H, st: P.ST[live.at] }) || null;
  live.root.querySelector(".pl-hot").innerHTML = hotspots(live.at, live.data);
  nameAt(live.at);
  paint();
  setTimeout(() => ready(live.at), 500);
}
// the steps that can be taken from here (on and back), their canvases made while nothing moves
function ready(at) {
  if (!mounted() || live.at !== at || live.moving) return;
  const ax = axisOf(at), i = P.ORDER.indexOf(ax), mix = live.mix || nowMix(); // at a room's page, the steps from its threshold
  if (i >= 0 && i + 1 < P.ORDER.length) rig(ax, P.ORDER[i + 1], mix).catch(() => {});
  if (i > 0) rig(P.ORDER[i - 1], ax, mix).catch(() => {});
  for (const [id, e] of Object.entries(P.ST)) if (e.axis === at || id === P.ST[at]?.axis) mixImages(id, mix).catch(() => {}); // the room's pages, decoded
}

export function wireEnfilade(root, d) {
  if (!root) return;
  const box = root.querySelector(".pl-box");
  live = { root, box, at: d.at, data: d, mix: null, moving: null, rigs: new Map(), unwire: null };
  EMPTY = emptyRooms(d);
  const fit = () => root.style.setProperty("--k", (root.clientWidth / W).toFixed(5));
  fit(); addEventListener("resize", fit);
  paint();
  const tick = setInterval(() => { if (!root.isConnected) { clearInterval(tick); removeEventListener("resize", fit); return; } if (!document.hidden) paint(); }, 2 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && root.isConnected) paint(); });
  // a swipe up walks on into the next room (or opens its page as it is, if it is not built yet), down walks back
  let y0 = null, t0 = 0;
  root.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
  root.addEventListener("touchend", (e) => {
    if (y0 == null || live.moving) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (Date.now() - t0 > 700 || Math.abs(dy) < 60) return;
    const i = P.ORDER.indexOf(live.at);
    if (dy < 0) { const next = P.ST[live.at]?.hot?.find((h) => /^door\d+\.opening$/.test(h.id)); if (next) location.hash = next.route; }
    else if (i > 0) history.back();
  }, { passive: true });
  settle();
  if (d.enter && !calm()) { // arriving from another tab: the camera settles a step forward as the light comes up
    const st = box.querySelector(".pl-st"), vp = P.ST[d.at].vp;
    st.style.transformOrigin = `${vp[0]}px ${vp[1]}px`;
    st.animate([{ transform: "scale(.965)", opacity: 0.2 }, { transform: "scale(1)", opacity: 1 }], { duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
}

// probe only (共同底子/工具): hold the walk from A to B at fraction p (still frames for the report)
export async function holdAt(p, A = P.ORDER[0], B = P.ORDER[1]) {
  if (!mounted()) return;
  const r = await rig(A, B, live.mix || nowMix());
  let wrap = live.box.querySelector(".pl-walk");
  if (!wrap) { wrap = document.createElement("div"); wrap.className = "pl-walk"; wrap.style.cssText = `--vx:${f(r.vp[0])}px;--vy:${f(r.vp[1])}px`; for (const c of [r.cW, r.c2, r.cF, r.cB, r.c1, r.c0]) if (c) wrap.append(c); live.box.append(wrap); live.box.querySelector(".pl-st").style.visibility = "hidden"; }
  frame(r, [r.c0, r.c1, r.c2, r.cB, r.cW, r.cF], p);
}
