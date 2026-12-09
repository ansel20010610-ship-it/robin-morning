// 許願池 Garten（宮殿穿堂，派工 11；三、17 完整版 app，2026-12-09）。穿堂盡頭、棕櫚溫室的落地門外：花園與許願池，池左後方一棵樹上掛小瓜的鳥屋。
// 兩站都是共同底子算的圖（共同底子/blender rooms/garten.py）：garten.axis（落地門門檻，#/wish）、garten.pool（池前，yaw 0，#/wish/pool；
// 只能點水面進來）。這個模組加的：
//   overlay（兩站共用，疊在圖上、帶 data-d）：池底的硬幣（數量＝投過幾次）、特供版的小瓜（白天停池緣或枝頭）、巢口的小燈（晚上，照七個時段）；
//   wire：點按層（池前站的水面＝打開願望紙籤；鳥屋、小瓜 → #/nest）、紙籤（社長 12-09 選「丙二 池面金幣」，樣張
//     接力單_附件/三17_1209/樣張_浮上來/樣張丙.html 下排）、投幣（弧線、入水水珠、透視漣漪、水下搖擺沉底；紙籤摺起來跟著沉）、
//     到期的願望從池底浮上來（微光 → 紙籤浮起 → 出水打開 → 字一筆一筆顯出來；只浮一次）。
// 錨點一律執行時從這一站的 items 讀（garden.pool.water／floor／rim、garden.birdhouse.door／branch），不寫座標：圖之後會重算。
// 入口（編輯部讀法，主線要翻只改 openCard 那一處）：點水面 → 紙籤浮上來；按「投進池裡」才真的投一枚（硬幣 +1、水花漣漪），有字就連願望一起存，
//   沒字就只是一枚硬幣。另一種讀法（點水面立刻投、紙籤另開入口）沒做。
// 儲存（主線 12-09 定）：rm.palace.garten.wishes＝[{ id, text, made, due, seen }]（日期都是台北時間 YYYY-MM-DD），rm.palace.garten.coins＝投過幾次。
// 不 import nest.js／salon.js（正式站版本化後會載成兩份）：特供版看 app.js 給的 d.bird（sonder()），鳥用 util.js 的 ROBIN_PATHS 畫。
// 只動 transform 與 opacity；不用 blend mode、filter；藏起來或減少動態時不動。
import { esc, twNow, ROBIN_PATHS } from "../util.js";
import { calm } from "../motion.js";

if (typeof document !== "undefined" && !document.querySelector('link[data-room="garten"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("./garten.css", import.meta.url).href; l.dataset.room = "garten"; document.head.append(l);
}

const K = "pl-garten";
const AXIS = "garten.axis", POOL = "garten.pool";
const W = 804, H = 1748, SAFE = [24, 130, 780, 1560], TAP_Y = 1404; // 熱區在 CSS y 702 以上（播放列＋home 條）
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st?.items || []).find((a) => a.id === id && a.quad) || null;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const pc = ([x0, y0, x1, y1]) => `left:${f((x0 / W) * 100)}%;top:${f((y0 / H) * 100)}%;width:${f(((x1 - x0) / W) * 100)}%;height:${f(((y1 - y0) / H) * 100)}%`;

// ═══════════ 儲存 ═══════════
const WISHES = "rm.palace.garten.wishes", COINS = "rm.palace.garten.coins";
export const KEYS = { wishes: WISHES, coins: COINS };
const load = (k, d) => { try { const v = k === WISHES ? localStorage.getItem(WISHES) : localStorage.getItem(COINS); return v == null ? d : JSON.parse(v); } catch { return d; } };
const save = (k, v) => { try { if (k === WISHES) localStorage.setItem(WISHES, JSON.stringify(v)); else localStorage.setItem(COINS, JSON.stringify(v)); return true; } catch { return false; } };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const wishes = () => { const w = load(KEYS.wishes, []); return Array.isArray(w) ? w.filter((x) => x && typeof x.text === "string" && ISO.test(x.due)) : []; };
export const coins = () => Math.max(0, Math.floor(Number(load(KEYS.coins, 0)) || 0));
const today = () => twNow().date; // 台北時間

// ═══════════ 日期（字串與 UTC 算，不經過手機的時區） ═══════════
const ymd = (s) => s.split("-").map(Number);
const iso = (y, m, d) => `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m：1～12
// 加幾個月：日子夾到那個月的最後一天（1/31 加一個月＝2/28 或 2/29；8/31 加半年＝2/28；2/29 加一年＝2/28）
export function addMonths(s, n) {
  const [y, m, d] = ymd(s), t = m - 1 + n, Y = y + Math.floor(t / 12), M = (((t % 12) + 12) % 12) + 1;
  return iso(Y, M, Math.min(d, daysIn(Y, M)));
}
export const addDays = (s, k) => new Date(Date.parse(`${s}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
export const SPANS = [["m1", "一個月", 1], ["m6", "半年", 6], ["y1", "一年", 12], ["y3", "三年", 36]];
const DIG = "〇一二三四五六七八九";
const small = (n) => (n < 10 ? DIG[n] : n === 10 ? "十" : n < 20 ? `十${DIG[n - 10]}` : `${DIG[Math.floor(n / 10)]}十${n % 10 ? DIG[n % 10] : ""}`);
export const zhDate = (s) => { const [y, m, d] = ymd(s); return `${[...String(y)].map((c) => DIG[Number(c)]).join("")}年${small(m)}月${small(d)}日`; };
// 到期＝到期日 ≤ 今天（台北時間）且還沒看過（不是只有剛好那一天）；最早的先浮
export const dueNow = (t = today()) => wishes().filter((w) => !w.seen && w.due <= t).sort((a, b) => a.due.localeCompare(b.due) || String(a.made).localeCompare(String(b.made)));
function markSeen(id) { const all = load(KEYS.wishes, []); if (!Array.isArray(all)) return; for (const w of all) if (w && w.id === id) w.seen = today(); save(KEYS.wishes, all); }
function addWish(text, due) {
  const all = wishes(), id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  all.push({ id, text, made: today(), due, seen: false });
  return save(KEYS.wishes, all);
}

// ═══════════ 透視：盒子的 (u, v)（0..1，左上起）→ 圖的像素（跟引擎 quadMatrix 同一條） ═══════════
function homo(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, k = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const den = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / den; k = (dx1 * sy - sx * dy1) / den; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return (u, v) => { const w = g * u + k * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
}
function inQuad(q, [x, y]) { // 凸四邊形裡面
  let s = 0;
  for (let i = 0; i < 4; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c !== 0) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } }
  return true;
}

// ═══════════ 池底的硬幣 ═══════════
// 第 i 枚落在池底哪裡：固定的（同一枚每次畫都在同一處），落在水面內接正方形裡偏遠的那一半（近的那一半在畫面下緣、房名那一條）。
// 池底錨點 garden.pool.floor 匯出時把水面當成遮擋（visible 0），圖上其實看得到池底（深色馬賽克）：看不看得到用水面 garden.pool.water 的 visible，
// 座標照用 floor 的四角（主線 12-09）。只畫落在水面四角裡、房名那一條以上的。
const COIN_CAP = 160, COIN_U = 1000, COIN_PX = 30; // 盒子 1000 單位＝水面內接正方形（約 3.4 m），一枚 30 單位（約 10 cm 寬的金幣光斑）
const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
// 噴泉的柱腳站在池心（garten.py：底座半徑約 0.44 m，正方形半邊 1.70 m）：從池前看，它後面那一條池底被擋著，硬幣不擺在那一條（|u − 0.5| < 0.16）
const FOUNTAIN_U = 0.16;
export function coinAt(i) {
  for (let j = 0; ; j++) {
    const a = rnd(i + j * 9973, 1) * Math.PI * 2, r = Math.sqrt(rnd(i + j * 9973, 2)) * 0.44, u = 0.5 + r * Math.cos(a);
    if (Math.abs(u - 0.5) >= FOUNTAIN_U || j > 40) return [u, 0.28 + 0.5 * r * Math.sin(a)]; // u 0.06～0.94、v 0.06～0.50
  }
}
function coinHtml(i, st, cls = "") {
  const [u, v] = coinAt(i), floor = item(st, "garden.pool.floor"), water = item(st, "garden.pool.water");
  if (!floor || !water || !(Number(water.visible ?? 1) > 0)) return "";
  const p = homo(floor.quad)(u, v);
  if (!inQuad(water.quad, p) || p[1] > 1500 || p[0] < 8 || p[0] > W - 8) return ""; // 看不到的那幾枚不畫
  const tilt = Math.round(rnd(i, 3) * 360);
  return `<i class="${K}-coin${cls}" style="left:${f(u * COIN_U - COIN_PX / 2)}px;top:${f(v * COIN_U - COIN_PX / 2)}px;--a:${tilt}deg" data-i="${i}"></i>`;
}
function coinsHtml(st, n, mix, lit, quadMatrix) {
  const floor = item(st, "garden.pool.floor");
  if (!floor) return "";
  let s = "";
  for (let i = Math.max(0, n - COIN_CAP); i < n; i++) s += coinHtml(i, st);
  return `<div class="${K}-floor" data-d="${floor.d || ""}" style="--l:${f(lit(floor, mix))};transform:${quadMatrix(COIN_U, COIN_U, floor.quad)}" aria-hidden="true">${s}</div>`;
}

// ═══════════ 小瓜與巢口的燈（特供版） ═══════════
// 七個時段：白天在外面（池緣或枝頭，照日子輪），黃昏起回巢，巢口那盞小燈照時段亮（編輯部自訂的亮度）。
const LAMP = { sunrise: 0.3, morning: 0, noon: 0, afternoon: 0, golden: 0.25, dusk: 0.85, night: 1 };
const lampAt = (mix) => (LAMP[mix.a] ?? 0) * (1 - mix.t) + (LAMP[mix.b] ?? 0) * mix.t;
const home = (mix) => lampAt(mix) >= 0.5; // 回巢了
const perchOf = () => (Number(today().slice(8, 10)) % 2 ? "garden.pool.rim" : "garden.birdhouse.branch"); // 單日池緣、雙日枝頭（編輯部自訂）
const BIRD = ROBIN_PATHS.replace(/class="e-robin"/g, 'fill="#c0562a"').replace(/class="e-(wing|legs)"/g, 'fill="none" stroke="#2a1a10"').replace(/class="e-[a-z]+"/g, 'fill="#2a1a10"');
function birdBox(st) { // 停的那一點＝錨點方框的下緣正中（garten.py 的 at）；鳥寬約 0.55 個方框（方框 0.32 m）
  const a = item(st, perchOf());
  if (!a) return null;
  const [x0, , x1, y1] = bb(a.quad), w = (x1 - x0) * 0.55, h = (w * 38) / 54;
  return { a, x: (x0 + x1) / 2 - w / 2, y: y1 - h, w, h };
}
function nestHtml(st, mix) {
  const door = item(st, "garden.birdhouse.door"), b = birdBox(st);
  let s = "";
  if (door) {
    const [x0, y0, x1, y1] = bb(door.quad), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 0.82 * (y1 - y0), r = Math.max(12, (x1 - x0) * 2.2); // 燈在巢口上方一點（garten.py 的 lamp）
    s += `<i class="${K}-lamp" data-d="${door.d || ""}" style="left:${f(cx - r)}px;top:${f(cy - r)}px;width:${f(2 * r)}px;height:${f(2 * r)}px;opacity:${f(lampAt(mix))}" aria-hidden="true"><i></i></i>`;
  }
  if (b) s += `<svg class="${K}-bird" data-d="${b.a.d || ""}" viewBox="6 16 54 38" style="left:${f(b.x)}px;top:${f(b.y)}px;width:${f(b.w)}px;height:${f(b.h)}px;opacity:${home(mix) ? 0 : 1}" aria-hidden="true">${BIRD}</svg>`;
  return s;
}

export function overlay(id, d, c) {
  if (id !== AXIS && id !== POOL) return "";
  return coinsHtml(c.st, coins(), c.mix, c.lit, c.quadMatrix) + (d.bird ? nestHtml(c.st, c.mix) : "");
}

// ═══════════ 特效：投幣與浮上來（社長 12-09「浮上來和許願的特效 不能太廉價」；門檻是主線 12-09 給的） ═══════════
// 都畫在 .pl-ov 裡的一層 .pl-garten-fx（圖的像素）；漣漪在水面四角那個盒子裡（quadMatrix，透視交給轉換，圈照水面壓扁）。
// 只動 transform、opacity；圖層都是預先畫好的（CSS 漸層、一張事先畫好的漣漪圈 canvas）。不用粒子、星星、發光圓、彈跳。
// 減少動態、畫面藏起來時一律不播，直接給結果（呼叫的那一邊先看 calm()）。
const lerp = (a, b, t) => a + (b - a) * t;
const deg = (r) => (r * 180) / Math.PI;
const SLIP = 2.4; // 摺起來的紙籤寬＝幾枚硬幣寬
function fxOf(o) {
  let x = o.querySelector(`:scope > .${K}-fx`);
  if (!x) { x = document.createElement("div"); x.className = `${K}-fx`; x.setAttribute("aria-hidden", "true"); o.append(x); }
  return x;
}
// 水面或池底 (u, v) 那一點：一枚硬幣在那裡看起來多寬、多高（圖的像素；近大遠小、越遠越扁）
function footAt(q, u, v) {
  const h = homo(q), p = h(u, v), e = 0.01, a = h(u + e, v), b = h(u, v + e), s = COIN_PX / COIN_U / e;
  const w = Math.hypot(a[0] - p[0], a[1] - p[1]) * s, hh = Math.abs(b[1] - p[1]) * s;
  return { p, w, h: hh, flat: Math.min(1, hh / w) };
}
const done = (a) => new Promise((ok) => a.finished.then(ok, ok));
function el(fx, cls, [x, y], w, h, html = "") { // 中心放在 (x, y)，transform 從這裡起算
  const e = document.createElement("i"); e.className = cls; e.innerHTML = html;
  e.style.cssText = `left:${f(x - w / 2)}px;top:${f(y - h / 2)}px;width:${f(w)}px;height:${f(h)}px`;
  fx.append(e);
  return e;
}
// 漣漪圈：事先畫一次（亮的浪峰、內側一圈暗的浪谷、再一道淡的），之後只放大與淡出
let RING = "";
function ringUrl() {
  if (RING) return RING;
  const N = 512, cv = document.createElement("canvas"); cv.width = N; cv.height = N;
  const x = cv.getContext("2d"), R = N / 2 - 6, ring = (r, lw, s) => { x.lineWidth = lw; x.strokeStyle = s; x.beginPath(); x.arc(N / 2, N / 2, r, 0, Math.PI * 2); x.stroke(); };
  ring(R - 9, 7, "rgba(12,26,24,.28)"); ring(R, 3.4, "rgba(248,246,234,.9)"); ring(R - 22, 2, "rgba(248,246,234,.28)");
  RING = cv.toDataURL(); cv.width = 0; cv.height = 0;
  return RING;
}
function ripples(o, st, c, [u, v], n = 4, size = 1, delay = 0) {
  const water = item(st, "garden.pool.water");
  if (!water) return;
  const N = 512, wrap = document.createElement("div"), D = 250 * size;
  wrap.className = `${K}-rip`; wrap.setAttribute("aria-hidden", "true"); wrap.style.transform = c.quadMatrix(N, N, water.quad);
  o.append(wrap);
  const url = `url(${ringUrl()})`, all = [];
  for (let k = 0; k < n; k++) {
    const r = document.createElement("i"); r.className = `${K}-ring`;
    r.style.cssText = `left:${f(u * N - D / 2)}px;top:${f(v * N - D / 2)}px;width:${f(D)}px;height:${f(D)}px`; r.style.backgroundImage = url;
    wrap.append(r);
    const end = 1 - k * 0.16, pk = 0.85 - k * 0.13;
    const kf = [{ transform: "scale(.03)", opacity: 0 }, { transform: `scale(${f(end * 0.2)})`, opacity: pk, offset: 0.1 }, { transform: `scale(${f(end * 0.6)})`, opacity: pk * 0.45, offset: 0.5 }, { transform: `scale(${f(end)})`, opacity: 0 }];
    all.push(done(r.animate(kf, { duration: 2000 - k * 140, delay: delay + k * 170, easing: "cubic-bezier(.22,.6,.36,1)", fill: "backwards" })));
  }
  Promise.all(all).then(() => wrap.remove());
  setTimeout(() => wrap.remove(), delay + 3400);
}
// 入水的水珠：中間一柱往上、周圍幾顆往外；拋物線（有重量），往遠處去的照水面壓扁，快的時候拉長
function splash(fx, S) {
  const [x, y] = S.p, w = S.w * 1.4, list = [{ th: 0, hs: 0, up: w * 3.1, sz: w * 0.34, T: 640 }]; // 比真的大一點，手機上才看得出來
  for (let k = 0; k < 6; k++) list.push({ th: (k / 6) * Math.PI * 2 + Math.random() * 0.7, hs: w * (0.8 + Math.random() * 0.9), up: w * (1.3 + Math.random() * 1.3), sz: w * (0.15 + Math.random() * 0.1), T: 440 + Math.random() * 170 });
  for (const d of list) {
    const e = el(fx, `${K}-drop`, [x, y], d.sz, d.sz * 1.3), dx = Math.cos(d.th) * d.hs, dy = Math.sin(d.th) * d.hs * S.flat, kf = [];
    for (let j = 0, M = 10; j <= M; j++) {
      const t = j / M, z = d.up * 4 * t * (1 - t), st = 1 + 0.55 * Math.abs(1 - 2 * t);
      kf.push({ transform: `translate(${f(dx * t)}px,${f(dy * t - z)}px) scale(${f(1 / Math.sqrt(st))},${f(st)})`, opacity: j === 0 ? 0 : t < 0.8 ? 0.9 : 0.9 * (1 - t) * 5 });
    }
    e.animate(kf, { duration: d.T, easing: "linear" }).finished.then(() => e.remove(), () => e.remove());
  }
}
// 硬幣：照透視畫一道弧線落到水面（近大遠小、翻著轉，金屬面轉到對光那一下亮一道）
const TILT = 18;
function glintAt(rx) { const a = ((rx - 35) * Math.PI) / 180; return Math.max(0, Math.cos(a)) ** 10 * 0.95 + Math.abs(Math.sin((rx * Math.PI) / 180)) ** 14 * 0.45; }
function flight(fx, S, from, ms, delay) {
  const [sx, sy] = S.p, w = S.w, lie = deg(Math.acos(S.flat)), e = el(fx, `${K}-flip`, [0, 0], w, w, "<i></i>");
  const [x0, y0] = from, A = Math.max(240, (y0 - sy) * 0.72), kf = [], gk = [];
  for (let j = 0, M = 36; j <= M; j++) {
    const t = j / M, x = lerp(x0, sx, t), y = lerp(y0, sy, t) - A * 4 * t * (1 - t), s = 1 / ((1 - t) / 3.3 + t), rx = lerp(25, 720 + lie, t);
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) scale(${f(s)}) rotateZ(${TILT}deg) rotateX(${f(rx)}deg)`, opacity: t < 0.08 ? t / 0.08 : 1 });
    gk.push({ opacity: f(glintAt(rx)) });
  }
  const o = { duration: ms, delay, easing: "linear", fill: "backwards" };
  e.firstChild.animate(gk, o);
  return done(e.animate(kf, o)).then(() => e.remove());
}
// 水下：慢慢搖擺著沉到池底，停在之後擺硬幣的那一點（大小、壓扁照池底那一點的透視）
function sinkCoin(fx, S, F, opa, ms) {
  const lieS = deg(Math.acos(S.flat)), lieF = deg(Math.acos(F.flat)), e = el(fx, `${K}-flip ${K}-under`, [0, 0], S.w, S.w, "<i></i>"), kf = [], gk = [];
  for (let j = 0, M = 28; j <= M; j++) {
    const t = j / M, q = 1 - (1 - t) ** 1.8, damp = 1 - t;
    const x = lerp(S.p[0], F.p[0], q) + Math.sin(t * Math.PI * 3) * S.w * 0.45 * damp, y = lerp(S.p[1], F.p[1], q);
    const rx = lerp(lieS, lieF, q) + Math.sin(t * Math.PI * 4 + 0.6) * 24 * damp, rz = TILT + Math.sin(t * Math.PI * 3) * 16 * damp;
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) scale(${f(lerp(1, F.w / S.w, q))}) rotateZ(${f(rz)}deg) rotateX(${f(rx)}deg)`, opacity: f(lerp(0.88, opa, t)) });
    gk.push({ opacity: f(glintAt(rx) * 0.4 * damp) });
  }
  const o = { duration: ms, easing: "linear", fill: "forwards" };
  e.firstChild.animate(gk, o);
  return done(e.animate(kf, o)).then(() => e);
}
// 紙籤（摺起來的那一片）在水裡：從 A 到 B，邊走邊晃；水下那一段照水面折射扭一點（skew、scaleX 來回）
function slipPath(fx, A, B, ms, { up = false, wob = 1, fade = [0.95, 0], aspect = 0.8 }) { // 大小、壓扁照 A、B 兩點的透視
  const w = A.w * SLIP, e = el(fx, `${K}-slip`, [0, 0], w, w * aspect), kf = [];
  for (let j = 0, M = 40; j <= M; j++) {
    const t = j / M, q = up ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 1.6, damp = up ? 1 - t * 0.85 : 1 - t * 0.5;
    const x = lerp(A.p[0], B.p[0], q) + Math.sin(t * Math.PI * (up ? 2 : 2.5)) * A.w * 0.7 * wob * damp, y = lerp(A.p[1], B.p[1], q);
    const sk = Math.sin(t * Math.PI * 9) * 6 * wob * damp, sxw = 1 + Math.sin(t * Math.PI * 7 + 1) * 0.06 * wob * damp, rz = Math.sin(t * Math.PI * 2) * 9 * wob * damp;
    const sc = lerp(A.w, B.w, q) / A.w, flat = lerp(A.flat, B.flat, q);
    const op = up ? (t < 0.25 ? fade[0] * (t / 0.25) : lerp(fade[0], fade[1], (t - 0.25) / 0.75)) : lerp(fade[0], fade[1], Math.min(1, t / 0.8));
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) rotateZ(${f(rz)}deg) skewX(${f(sk)}deg) scale(${f(sc * sxw)},${f(sc * flat)})`, opacity: f(op) });
  }
  return { e, a: e.animate(kf, { duration: ms, easing: "linear", fill: "forwards" }) };
}
// 一張紙籤的兩半（在紙籤那一層，CSS px）：就是那張籤本身的兩份複本，各露一半；下半張沿中線往上翻、蓋到上半張上（摺起來），倒著放就是打開。
// 下半張翻過去露出的是紙背（素面）。blank：字先藏起來（浮上來時字要等打開後才一筆一筆顯出來）
function foldOver(sh, R, B, folded, card, blank) {
  const e = document.createElement("div"); e.className = `${K}-fold`; e.setAttribute("aria-hidden", "true");
  e.style.cssText = `left:${f(R.left - B.left)}px;top:${f(R.top - B.top)}px;width:${f(R.width)}px;height:${f(R.height)}px`;
  const copy = (dy) => {
    const cl = card.cloneNode(true), ta = card.querySelector("textarea"), tb = cl.querySelector("textarea");
    if (ta && tb) { tb.value = ta.value; tb.tabIndex = -1; }
    cl.removeAttribute("role"); cl.removeAttribute("aria-label"); cl.classList.add(`${K}-ghost`); if (blank) cl.classList.add(`${K}-blank`);
    cl.style.cssText = `left:0;top:${f(dy)}px;width:${f(R.width)}px;height:${f(R.height)}px`;
    return cl;
  };
  const top = document.createElement("i"); top.className = `${K}-fh`; top.append(copy(0));
  const flap = document.createElement("i"); flap.className = `${K}-flap`;
  const face = document.createElement("i"); face.className = `${K}-face`; face.append(copy(-R.height / 2));
  const shade = document.createElement("i"); shade.className = `${K}-shade`; face.append(shade);
  const back = document.createElement("i"); back.className = `${K}-back`; back.innerHTML = `<i class="${K}-seal">❦</i>`; // 紙背：素面、中間一個小金紋
  flap.append(face, back); e.append(top, flap);
  if (folded) { flap.style.transform = `perspective(${PERSP}px) rotateX(178deg)`; face.style.opacity = "0"; } else back.style.opacity = "0";
  sh.append(e);
  return e;
}
const PERSP = 2400;
function flapTo(e, open, ms, delay = 0) {
  const a0 = open ? 178 : 0, a1 = open ? 0 : 178, flap = e.lastChild, [face, back] = flap.children, shade = face.lastChild;
  const ease = "cubic-bezier(.45,.05,.35,1)", o = { duration: ms, delay, easing: ease, fill: "both" }; // 翻過一半（同一條緩動的 0.5＝89°）正面換成紙背
  const swap = (a, b) => [{ opacity: a }, { opacity: a, offset: 0.5 }, { opacity: b, offset: 0.501 }, { opacity: b }];
  face.animate(swap(open ? 0 : 1, open ? 1 : 0), o); back.animate(swap(open ? 1 : 0, open ? 0 : 1), o);
  shade.animate([{ opacity: 0 }, { opacity: 0.32, offset: 0.55 }, { opacity: 0 }], { duration: ms, delay, easing: "ease-in-out", fill: "both" });
  return done(flap.animate([{ transform: `perspective(${PERSP}px) rotateX(${a0}deg)` }, { transform: `perspective(${PERSP}px) rotateX(${a1}deg)` }], { duration: ms, delay, easing: ease, fill: "forwards" }));
}
// 摺好的紙籤（上半張那一塊）對準水面上 S 那一點、躺平在水面時的 transform（紙籤那一層的 CSS px；transform-origin 50% 25%）
function onWater(R, B, S, k) {
  const s = (S.w * SLIP * k) / R.width, tx = S.p[0] * k - (R.left - B.left + R.width / 2), ty = S.p[1] * k - (R.top - B.top + R.height * 0.25);
  const at = (t, lift = 0) => { const q = 1 - (1 - t) ** 2; return `translate(${f(tx * t)}px,${f(ty * t - lift)}px) scale(${f(lerp(1, s, q))},${f(lerp(1, s * S.flat, q))})`; }; // t：0＝紙籤原處，1＝躺在水面（縮得比走得快）
  return { at, end: at(1), mid: at(0.5, 26), start: at(0) };
}

// ═══════════ 紙籤（丙二 池面金幣） ═══════════
function cardHtml(span, open, pick, cal) {
  const t = today(), due = pick || addMonths(t, SPANS.find((s) => s[0] === span)[2]);
  const cc = open ? `${K}-card ${K}-open` : `${K}-card`;
  return `<div class="${cc}" role="dialog" aria-label="許願">
    <button type="button" class="${K}-x" data-do="close" aria-label="收起">×</button>
    <div class="${K}-top"><div class="${K}-de">WUNSCHBRUNNEN</div><div class="${K}-zh">許願</div><div class="${K}-orn">· ❦ ·</div></div>
    <textarea class="${K}-wish" rows="2" maxlength="60" placeholder="寫一句願望（不寫也可以，只投一枚硬幣）" aria-label="願望"></textarea>
    <div class="${K}-lbl">${open ? "挑一天" : "幾時浮上來"}</div>
    ${open ? calHtml(cal, due) : `<div class="${K}-coins">${SPANS.map(([k, zh]) => { const on = !pick && k === span, cn = on ? `${K}-cn ${K}-on` : `${K}-cn`; return `<button type="button" class="${cn}" data-span="${k}" aria-pressed="${on}"><b>${zh}</b><i></i></button>`; }).join("")}</div>`}
    <div class="${K}-silver"><button type="button" data-do="${open ? "spans" : "cal"}">${open ? "‹ 回到四枚金幣" : "挑一天…"}</button></div>
    <div class="${K}-date">浮上來的那天<b>${zhDate(due)}</b></div>
    <div class="${K}-toss"><button type="button" data-do="toss">投進池裡</button><small>只存在這支手機</small></div>
  </div>`;
}
const MON = ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
function calHtml(cal, pick) { // pick：現在選的那一天（挑過的，或四枚金幣算出來的）
  const first = addDays(today(), 1), [y0] = ymd(first), [y, m] = cal, lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = daysIn(y, m);
  const minYM = first.slice(0, 7), ym = iso(y, m, 1).slice(0, 7), maxY = y0 + 4;
  let g = ["日", "一", "二", "三", "四", "五", "六"].map((w) => `<span class="${K}-w">${w}</span>`).join("") + "<span></span>".repeat(lead);
  for (let d = 1; d <= n; d++) { const s = iso(y, m, d), off = s < first; const dc = s === pick ? `${K}-d ${K}-on` : `${K}-d`; g += `<button type="button" class="${dc}"${off ? " disabled" : ` data-day="${s}"`}>${d}</button>`; }
  return `<div class="${K}-cal"><div class="${K}-mh"><button type="button" data-mon="-1" aria-label="上一個月"${ym <= minYM ? " disabled" : ""}>‹</button><span>${MON[m - 1]}</span><button type="button" data-mon="1" aria-label="下一個月"${y >= maxY && m === 12 ? " disabled" : ""}>›</button></div>
    <div class="${K}-g">${g}</div>
    <div class="${K}-yrs">${[0, 1, 2, 3, 4].map((k) => { const yc = y0 + k === y ? `${K}-yr ${K}-on` : `${K}-yr`; return `<button type="button" data-yr="${y0 + k}" class="${yc}">${y0 + k}</button>`; }).join("")}</div></div>`;
}
function riseHtml(w) {
  return `<div class="${K}-card ${K}-risen" role="dialog" aria-label="浮上來的願望">
    <div class="${K}-top"><div class="${K}-de">WUNSCHBRUNNEN</div><div class="${K}-zh">浮上來了</div><div class="${K}-orn">· ❦ ·</div></div>
    <div class="${K}-wish ${K}-said">${[...w.text].map((ch) => `<span class="${K}-ink">${esc(ch)}</span>`).join("")}</div>
    <div class="${K}-date">${ISO.test(w.made || "") ? `${zhDate(w.made)}許下` : "許下的願"}<b>${zhDate(w.due)}浮上來</b></div>
    <div class="${K}-toss"><button type="button" data-do="keep">收好</button></div>
  </div>`;
}

// 浮著的那一層（紙籤、浮上來的願望）：蓋在宮殿上、擋住底下的點與滑（引擎的手勢綁在 .pl 上，這一層不往上傳）
function sheet(root, html) {
  const s = document.createElement("div");
  s.className = `${K}-sheet`; s.innerHTML = html;
  const keep = (e) => e.stopPropagation();
  for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"]) s.addEventListener(ev, keep, { passive: true });
  root.append(s);
  return s;
}
// iPhone 鍵盤彈出：籤往上挪到看得到願望那一格（visualViewport；只動 transform）
function keyboard(root, s) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  const fit = () => {
    if (!root.isConnected || !s.isConnected) { off(); return; }
    const card = s.querySelector(`.${K}-card`), ta = s.querySelector(`textarea.${K}-wish`);
    if (!card || !ta) return;
    card.style.translate = "";
    if (document.activeElement !== ta) return;
    const bottom = vv.offsetTop + vv.height - 10, r = ta.getBoundingClientRect(), c = card.getBoundingClientRect();
    const up = Math.min(Math.max(0, r.bottom - bottom), Math.max(0, c.top - vv.offsetTop - 6));
    if (up > 0) card.style.translate = `0 ${-Math.round(up)}px`;
  };
  function off() { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); s.removeEventListener("focusin", fit); s.removeEventListener("focusout", later); }
  const later = () => setTimeout(fit, 60);
  vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); s.addEventListener("focusin", fit); s.addEventListener("focusout", later);
  return off;
}

// ═══════════ 站上：點按、紙籤、投幣、浮上來、鳥跟著時段 ═══════════
export function wire(root, id, d, c) {
  if (id !== AXIS && id !== POOL) return null;
  const st = c.st, water = item(st, "garden.pool.water"), floorA = item(st, "garden.pool.floor"), door = item(st, "garden.birdhouse.door");
  const tap = document.createElement("div"); tap.className = `${K}-tap`;
  const links = [];
  if (id === POOL && water) { // 水面：夾在安全框與 CSS y 702 以上
    const [x0, y0, x1, y1] = bb(water.quad), r = [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0 - 10), Math.min(SAFE[2], x1), Math.min(TAP_Y, y1)];
    if (r[3] > r[1] + 40) links.push(`<button type="button" class="${K}-water" style="${pc(r)}" aria-label="許願池的水面：寫一句願望、投一枚硬幣"></button>`);
  }
  const grow = ([x0, y0, x1, y1], min = 88) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(min, x1 - x0 + 24), h = Math.max(min, y1 - y0 + 24); return [Math.max(SAFE[0], cx - w / 2), Math.max(SAFE[1], cy - h / 2), Math.min(SAFE[2], cx + w / 2), Math.min(TAP_Y, cy + h / 2)]; };
  if (door) links.push(`<a href="#/nest" class="${K}-house" style="${pc(grow(bb(door.quad)))}" aria-label="小瓜的家：到後院"></a>`);
  const bird = d.bird ? birdBox(st) : null;
  if (bird) links.push(`<a href="#/nest" class="${K}-perch" style="${pc(grow([bird.x, bird.y, bird.x + bird.w, bird.y + bird.h], 72))}" aria-label="小瓜：到後院"${home(c.mix) ? " hidden" : ""}></a>`);
  tap.innerHTML = links.join("");
  root.querySelector(".pl-hot")?.after(tap);

  const ov = () => root.querySelector(".pl-st .pl-ov");
  let sh = null, kb = () => {}, timers = [], off = false, span = "y1", pick = null, cal = null, text = "";
  const later = (fn, ms) => { const t = setTimeout(() => { timers = timers.filter((x) => x !== t); if (!off) fn(); }, ms); timers.push(t); };
  const here = () => !off && root.isConnected && root.dataset.at === id;
  const busy = () => root.classList.contains("moving") || !here();

  const closeSheet = (how = "sink") => {
    const s = sh; sh = null; kb(); kb = () => {};
    if (!s) return;
    const card = s.querySelector(`.${K}-card`);
    if (calm() || !card || how === "cut") { s.remove(); return; }
    s.classList.add(`${K}-going`);
    const a = card.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: how === "sink" ? "translateY(46px) scale(.96)" : "translateY(16px)", opacity: 0 }], { duration: how === "sink" ? 560 : 300, easing: "cubic-bezier(.4,0,.7,.4)", fill: "forwards" });
    a.finished.then(() => s.remove(), () => s.remove());
    setTimeout(() => s.remove(), 900);
  };
  const draw = () => { // 紙籤重畫（換長度、開月曆、換月）：打的字留著
    if (!sh) return;
    const ta = sh.querySelector(`textarea.${K}-wish`); if (ta) text = ta.value;
    sh.innerHTML = cardHtml(span, Boolean(cal), pick, cal);
    const nt = sh.querySelector(`textarea.${K}-wish`); if (nt) nt.value = text;
  };
  // 入口：點水面 → 紙籤浮上來（換讀法只改這裡）
  function openCard() {
    if (busy() || sh) return;
    span = "y1"; pick = null; cal = null; text = "";
    sh = sheet(root, cardHtml(span, false, null, null));
    const card = sh.querySelector(`.${K}-card`);
    if (!calm() && water) { // 從水面那裡升起來、展開（不是在畫面中間淡入）
      const B = root.getBoundingClientRect(), R = card.getBoundingClientRect(), k = root.clientWidth / W || 0.5, y = footAt(water.quad, 0.5, 0.5).p[1] * k - (R.top - B.top + R.height / 2);
      card.animate([{ transform: `translate(0px,${f(y)}px) scale(.3,.06)`, opacity: 0 }, { transform: `translate(0px,${f(y * 0.3)}px) scale(.86,.5)`, opacity: 1, offset: 0.45 }, { transform: "translate(0px,0px) scale(1,1)", opacity: 1 }], { duration: 640, easing: "cubic-bezier(.25,.6,.3,1)" });
    }
    kb = keyboard(root, sh);
    sh.addEventListener("click", onSheet);
  }
  function onSheet(e) {
    if (!sh) return;
    const b = e.target.closest("button");
    if (!b) { if (e.target === sh) { if (rising) keep(); else closeSheet("fade"); } return; } // 籤外面：收起（浮上來的那一則＝收好）
    if (b.disabled) return;
    const k = b.dataset;
    if (k.span) { span = k.span; pick = null; draw(); }
    else if (k.day) { pick = k.day; draw(); }
    else if (k.mon) { const [y, m] = cal, t = m - 1 + Number(k.mon); cal = [y + Math.floor(t / 12), (((t % 12) + 12) % 12) + 1]; draw(); }
    else if (k.yr) { const first = addDays(today(), 1), [fy, fm] = ymd(first); cal = [Number(k.yr), Number(k.yr) === fy ? Math.max(cal[1], fm) : cal[1]]; draw(); }
    else if (k.do === "cal") { const base = ymd(pick || addMonths(today(), SPANS.find((s) => s[0] === span)[2])); cal = [base[0], base[1]]; draw(); }
    else if (k.do === "spans") { cal = null; draw(); }
    else if (k.do === "close") closeSheet("fade");
    else if (k.do === "toss") toss();
    else if (k.do === "keep") keep();
  }
  function toss() {
    const ta = sh?.querySelector(`textarea.${K}-wish`), words = (ta?.value || "").replace(/\s+/g, " ").trim();
    const due = pick || addMonths(today(), SPANS.find((s) => s[0] === span)[2]);
    if (words) addWish(words.slice(0, 60), due);
    const n = coins() + 1; save(KEYS.coins, n);
    ta?.blur();
    if (calm() || document.hidden || !water || !floorA || !ov()) { closeSheet("sink"); put(n - 1); return; } // 減少動態：直接是結果
    if (words && sh) foldAway(n - 1);
    else { closeSheet("sink"); throwCoin(n - 1, 220); }
  }
  function put(i) { // 第 i 枚躺到池底（之後每次畫都在這裡）
    const lay = ov()?.querySelector(`.${K}-floor`);
    if (!here() || !lay) return;
    const h = coinHtml(i, st, ` ${K}-new`); if (!h) return;
    lay.querySelectorAll(`.${K}-coin`).length >= COIN_CAP && lay.querySelector(`.${K}-coin`)?.remove();
    lay.insertAdjacentHTML("beforeend", h);
  }
  // 投一枚：從看的人這邊照透視拋一道弧線進水面 → 入水的水珠與一圈圈漣漪 → 水下慢慢搖擺沉到池底那一點 → 換成池底那一枚
  async function throwCoin(i, delay = 0) {
    const o = ov();
    if (!o || !here()) { put(i); return; }
    const fx = fxOf(o), [u, v] = coinAt(i), S = footAt(water.quad, u, v), F = footAt(floorA.quad, u, v);
    await flight(fx, S, [W / 2 + (u - 0.5) * 260, H - 70], 700, delay);
    if (!here() || !o.isConnected) return;
    splash(fx, S); ripples(o, st, c, [u, v], 4, 1);
    const fl = o.querySelector(`.${K}-floor`), opa = (fl && Number(getComputedStyle(fl).opacity)) || 0.7;
    const e = await sinkCoin(fx, S, F, opa, 1050);
    if (!here() || !o.isConnected) { e.remove(); return; }
    put(i);
    e.animate([{ opacity: opa }, { opacity: 0 }], { duration: 340, fill: "forwards" }).finished.then(() => e.remove(), () => e.remove());
  }
  // 有寫願望：紙籤先摺起來（下半張翻上來），縮成一小片落到硬幣旁的水面，跟著硬幣沉下去，沉到一半化進池底的暗色裡
  function foldAway(i) {
    const s = sh; sh = null; kb(); kb = () => {};
    const card = s.querySelector(`.${K}-card`), o = ov(), k = root.clientWidth / W || 0.5;
    const [u, v] = coinAt(i), us = Math.min(0.92, Math.max(0.08, u + (u < 0.5 ? -0.09 : 0.09))), vs = Math.max(0.08, v - 0.05);
    const S2 = footAt(water.quad, us, vs), F2 = footAt(floorA.quad, us, Math.min(0.5, vs + 0.03));
    s.classList.add(`${K}-going`);
    const B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), fo = foldOver(s, R, B, false, card, false), path = onWater(R, B, S2, k);
    card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
    fo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: "backwards" });
    flapTo(fo, false, 460, 120)
      .then(() => (s.isConnected ? done(fo.animate([{ transform: path.start }, { transform: path.mid }, { transform: path.end }], { duration: 500, easing: "cubic-bezier(.5,0,.75,.45)", fill: "forwards" })) : null))
      .then(() => {
        s.remove();
        if (!here() || !o.isConnected) return;
        ripples(o, st, c, [us, vs], 2, 0.5);
        const { e, a } = slipPath(fxOf(o), S2, F2, 1400, { fade: [0.95, 0], aspect: R.height / 2 / R.width });
        done(a).then(() => e.remove());
      });
    setTimeout(() => s.remove(), 2600);
    throwCoin(i, 600);
  }

  // ——— 到期的願望：池底先有一點微光 → 深色紙籤從水下慢慢浮起（水波折射的晃）→ 出水打開成丙二那張籤 → 字一筆一筆顯出來
  //     （只在池前站；字顯完、畫面看得到才記成看過；收好＝摺回去、緩緩沉回池底） ———
  let rising = null;
  const RU = 0.3, RV = 0.34; // 浮上來的那一處（噴泉柱腳左邊、看得到的池底）
  function surface() {
    if (id !== POOL || busy() || sh || rising || document.hidden) return;
    const w = dueNow()[0];
    if (!w) return;
    rising = w.id;
    const s = (sh = sheet(root, riseHtml(w)));
    s.addEventListener("click", onSheet);
    const card = s.querySelector(`.${K}-card`), o = ov();
    const seen = () => { if (sh === s && here() && !document.hidden && s.contains(card)) { markSeen(w.id); s.dataset.seen = w.id; } };
    if (calm() || !floorA || !water || !o) { seen(); return; }
    s.classList.add(`${K}-going`); card.style.opacity = "0";
    const fx = fxOf(o), Fp = footAt(floorA.quad, RU, RV), Sp = footAt(water.quad, RU, RV), k = root.clientWidth / W || 0.5;
    const B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), path = onWater(R, B, Sp, k);
    const g = el(fx, `${K}-glim`, Fp.p, Fp.w * 3.2, Fp.w * 3.2 * Fp.flat);
    g.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 0.8, transform: "scale(1)", offset: 0.4 }, { opacity: 0.45, transform: "scale(1.05)", offset: 0.75 }, { opacity: 0, transform: "scale(1.1)" }], { duration: 2000, easing: "ease-in-out", fill: "forwards" })
      .finished.then(() => g.remove(), () => g.remove());
    later(() => {
      if (!s.isConnected) return;
      const { e, a } = slipPath(fx, Fp, Sp, 1300, { up: true, fade: [0.5, 0.92], aspect: R.height / 2 / R.width });
      done(a).then(() => {
        if (!s.isConnected || !o.isConnected) { e.remove(); return; }
        ripples(o, st, c, [RU, RV], 2, 0.6);
        e.animate([{ opacity: 0.92 }, { opacity: 0 }], { duration: 280, fill: "forwards" }).finished.then(() => e.remove(), () => e.remove());
        unfold();
      });
    }, 300);
    function unfold() {
      const fo = foldOver(s, R, B, true, card, true);
      fo.style.transform = path.end;
      fo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: "backwards" });
      done(fo.animate([{ transform: path.end }, { transform: path.mid }, { transform: path.start }], { duration: 560, easing: "cubic-bezier(.3,.1,.25,1)", fill: "forwards" }))
        .then(() => (s.isConnected ? flapTo(fo, true, 440) : null))
        .then(() => {
          if (!s.isConnected) return;
          // 字一筆一筆顯出來，像墨在紙上慢慢暈開（每個字只動 opacity）
          const top = card.querySelector(`.${K}-top`), inks = [...card.querySelectorAll(`.${K}-ink`)], rest = [...card.querySelectorAll(`.${K}-date, .${K}-toss`)];
          const gap = Math.min(55, 750 / Math.max(1, inks.length)), t0 = 200, end = t0 + inks.length * gap + 650;
          if (top) top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 60, easing: "ease-out", fill: "backwards" });
          inks.forEach((n, j) => n.animate([{ opacity: 0 }, { opacity: 0.3, offset: 0.2 }, { opacity: 1 }], { duration: 650, delay: t0 + j * gap, easing: "ease-out", fill: "backwards" }));
          rest.forEach((n, j) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: end - 250 + j * 150, easing: "ease-out", fill: "backwards" }));
          card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: "backwards" });
          card.style.opacity = "";
          fo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: 140, fill: "forwards" }).finished.then(() => fo.remove(), () => fo.remove());
          later(() => { if (sh === s) { s.classList.remove(`${K}-going`); seen(); } }, end + 400);
        });
    }
  }
  function keep() { // 收好：摺回去、落到水面、緩緩沉回池底；還有到期的，過一下再浮下一則
    const s = sh, was = s?.dataset.seen, o = ov();
    rising = null;
    if (!s || calm() || document.hidden || !water || !floorA || !o) { closeSheet("sink"); if (was) later(surface, 1400); return; }
    sh = null; kb(); kb = () => {};
    s.classList.add(`${K}-going`);
    const card = s.querySelector(`.${K}-card`), k = root.clientWidth / W || 0.5, Fp = footAt(floorA.quad, RU, RV), Sp = footAt(water.quad, RU, RV);
    const B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), fo = foldOver(s, R, B, false, card, false), path = onWater(R, B, Sp, k);
    card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
    fo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: "backwards" });
    flapTo(fo, false, 520, 200)
      .then(() => (s.isConnected ? done(fo.animate([{ transform: path.start }, { transform: path.mid }, { transform: path.end }], { duration: 700, easing: "cubic-bezier(.45,0,.6,.6)", fill: "forwards" })) : null))
      .then(() => {
        s.remove();
        if (!here() || !o.isConnected) return;
        ripples(o, st, c, [RU, RV], 2, 0.5);
        const { e, a } = slipPath(fxOf(o), Sp, Fp, 1700, { fade: [0.92, 0], aspect: R.height / 2 / R.width });
        done(a).then(() => e.remove());
      });
    setTimeout(() => s.remove(), 3000);
    if (was) later(surface, 3800);
  }
  const onDue = () => later(surface, 300); // 驗收台「到期」
  addEventListener("garten:due", onDue);
  const onVis = () => { if (!document.hidden) later(surface, 900); };
  document.addEventListener("visibilitychange", onVis);
  if (id === POOL) later(surface, 1100);

  // ——— 點 ———
  const onTap = (e) => {
    if (e.target.closest(`.${K}-water`)) { e.preventDefault(); openCard(); return; }
    const a = e.target.closest(`a.${K}-house, a.${K}-perch`);
    if (a && busy()) e.preventDefault();
  };
  tap.addEventListener("click", onTap);
  // 引擎自己畫的水面熱區（suite.js 的 route 指著自己 #/wish/pool）：在池前站點了也是投幣
  const onHot = (e) => { const a = e.target.closest?.(".pl-hot a"); if (id === POOL && a && a.getAttribute("href") === "#/wish/pool") { e.preventDefault(); e.stopPropagation(); openCard(); } };
  root.addEventListener("click", onHot, true);

  // ——— 時段：燈與鳥跟著這一站的兩張圖（引擎換 src／淡入淡出時跟著改） ———
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const [ia, ib] = ims(), slot = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const mix = { a: slot(ia) || c.mix.a, b: slot(ib) || c.mix.b, t: Number(ib?.style.opacity || 0) };
    const o = ov(); if (!o) return;
    const fl = o.querySelector(`.${K}-floor`), fa = item(st, "garden.pool.floor"); if (fl && fa) fl.style.setProperty("--l", f(c.lit(fa, mix)));
    if (!d.bird) return;
    const lamp = o.querySelector(`.${K}-lamp`); if (lamp) lamp.style.opacity = f(lampAt(mix));
    const bd = o.querySelector(`.${K}-bird`), away = home(mix); if (bd) bd.style.opacity = away ? "0" : "1";
    const pa = tap.querySelector(`.${K}-perch`); if (pa) pa.hidden = away;
  };
  const mo = new MutationObserver(sync);
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));

  function undo() {
    if (off) return; off = true;
    timers.forEach(clearTimeout); timers = [];
    mo.disconnect(); kb();
    ov()?.querySelectorAll(`.${K}-fx, .${K}-rip`).forEach((x) => x.remove());
    removeEventListener("garten:due", onDue); document.removeEventListener("visibilitychange", onVis);
    root.removeEventListener("click", onHot, true); tap.removeEventListener("click", onTap);
    tap.remove(); sh?.remove(); sh = null;
  }
  return undo;
}
