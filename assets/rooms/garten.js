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

// ——— 許願池的天空（三、17；社長 12-09 挑甲）———
// 七個時段各一張畫好的天空（assets/palace/garten.sky/<時段>.webp，804×1100，地平線在 vp 的 y=1080；花園各格、舞廳到花園那幾步都朝東 yaw 0，
// 天空在無限遠，同一張對得上每一格）。日月都在畫面外（light.py 的方位），只畫光暈。墊在引擎的 .pl-sky 裡、站圖後面：
// 引擎每次 paint 與走路的每一格都叫 sky(el, pose, mix)（enfilade.js skyOwn）。兩張照 mix.t 交叉淡化；整片淡進來的程度照相機
// 往前走到哪（pose[1]：67.15 m 是 0、76.95 m 是 1，平滑），轉向側面（舞廳水池那一面）就淡掉。只動 opacity；
// 換時段時新的那張解碼好才換上（不閃一下空白）。圖用 <img>：引擎進子畫面時複製 .pl-sky 那一份（veilUp）也帶得走。
const SKY0 = 67.15, SKY1 = 76.95, SKYC = `${K}-sky`;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const skySrc = (k) => new URL(`../palace/garten.sky/${k}.webp`, import.meta.url).href;
const SKYP = new Map(); // 時段 → 解碼好的承諾
const skyReady = (k) => { if (!SKYP.has(k)) { const im = new Image(); im.src = skySrc(k); SKYP.set(k, (im.decode ? im.decode() : Promise.resolve()).then(() => k, () => k)); } return SKYP.get(k); };
function skyPut(box, im, k) {
  if (im.dataset.k === k || im.dataset.want === k) return;
  im.dataset.want = k;
  skyReady(k).then(() => {
    if (im.dataset.want !== k) return;
    im.src = skySrc(k); im.dataset.k = k;
    box.style.transition = "opacity .6s ease-out"; skyShow(box); // 第一次解碼好（還站著不動、下一次 paint 要兩分鐘後）：慢慢淡進來，不一下跳出來
    setTimeout(() => { box.style.transition = ""; }, 700);
  });
}
function skyShow(box) {
  const s = box.plSky, [ia, ib] = box.children;
  if (!s) return;
  // 還沒解碼好的那張先不露臉：a 沒好時整片先不淡進來（引擎的漸層墊著），b 沒好時停在 a
  box.style.opacity = ia.dataset.k === s.mix.a ? f(s.w) : "0";
  ib.style.opacity = ib.dataset.k === s.mix.b ? f(s.mix.t) : "0";
}
export function sky(el, pose, mix) {
  if (!el || !pose || !mix) return;
  const w = smooth(clamp01((pose[1] - SKY0) / (SKY1 - SKY0))) * clamp01(1 - Math.abs(pose[2] || 0) / 30);
  let box = el.querySelector(`.${SKYC}`);
  if (!(w > 0.001)) { if (box) { box.plSky = null; box.style.opacity = "0"; } return; }
  if (!box) { box = document.createElement("i"); box.className = SKYC; box.setAttribute("aria-hidden", "true"); box.innerHTML = `<img alt=""><img alt="">`; el.append(box); }
  box.plSky = { w, mix };
  const [ia, ib] = box.children;
  skyPut(box, ia, mix.a); skyPut(box, ib, mix.b);
  skyShow(box);
}

export function overlay(id, d, c) {
  if (id !== AXIS && id !== POOL) return "";
  return coinsHtml(c.st, coins(), c.mix, c.lit, c.quadMatrix) + (d.bird ? nestHtml(c.st, c.mix) : "");
}

// ═══════════ 特效：投幣與浮上來（社長 12-09「浮上來和許願的特效 不能太廉價」；主線 12-09 退回後的第二版） ═══════════
// 投下去、浮上來時整個站圖層（.pl-st：圖和疊在上面的層）朝水面那一點推近 1.7 倍（照引擎推近進子畫面那條：倍數照指數變、兩頭緩），完了再退回。
// 圖上的東西（硬幣、水花、漣漪、水下的紙封）畫在 .pl-ov 裡的 .pl-garten-fx（圖的像素，跟著推近）；紙籤摺起來／打開在紙籤那一層（CSS px）。
// 只動 transform、opacity；圖層都是預先畫好的（CSS 漸層、事先畫好的 canvas：漣漪圈、水下暖光、一格一格的皇冠水花）。不用 filter、blend mode。
// 水下「越沉越暗越模糊」＝清楚的那一層淡掉、預先畫好的模糊那一層與暗的那一層淡進來。減少動態、畫面藏起來時不播（呼叫的那邊先看 calm()）。
const lerp = (a, b, t) => a + (b - a) * t;
const deg = (r) => (r * 180) / Math.PI;
const SLIP = 2.4, ZOOM = 1.7, PERSP = 5000; // 紙封寬＝幾枚硬幣寬；推近倍數（站圖 804 寬，再推就糊）；摺紙的透視（遠一點，翻的那半不變梯形）
const smooth = (a) => a * a * (3 - 2 * a);
const done = (a) => new Promise((ok) => a.finished.then(ok, ok));
function fxOf(o) {
  let x = o.querySelector(`:scope > .${K}-fx`);
  if (!x) { x = document.createElement("div"); x.className = `${K}-fx`; x.setAttribute("aria-hidden", "true"); o.append(x); }
  return x;
}
// 水面或池底 (u, v) 那一點：一枚硬幣在那裡看起來多寬、多扁（圖的像素；近大遠小）
function footAt(q, u, v) {
  const h = homo(q), p = h(u, v), e = 0.01, a = h(u + e, v), b = h(u, v + e), s = COIN_PX / COIN_U / e;
  const w = Math.hypot(a[0] - p[0], a[1] - p[1]) * s, hh = Math.abs(b[1] - p[1]) * s;
  return { p, w, h: hh, flat: Math.min(1, hh / w) };
}
function el(fx, cls, [x, y], w, h, html = "") { // 中心放在 (x, y)，transform 從這裡起算
  const e = document.createElement("i"); e.className = cls; e.innerHTML = html;
  e.style.cssText = `left:${f(x - w / 2)}px;top:${f(y - h / 2)}px;width:${f(w)}px;height:${f(h)}px`;
  fx.append(e);
  return e;
}
// 一封信的紙（事先畫一次）：深墨綠的厚紙、手工毛邊、邊上一圈金色細框、很淡的紙紋；seal：正中封一枚小金幣當封蠟（丙二金幣同一種畫法）
const LET = {};
function letterUrl(aspect, seal) {
  const key = `${aspect.toFixed(2)}${seal ? "s" : ""}`;
  if (LET[key]) return LET[key];
  const w = 480, h = Math.max(60, Math.round(480 * aspect)), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const x = cv.getContext("2d");
  let sd = 20261209 + Math.round(aspect * 1000);
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, m = 6, jit = () => (rnd() - 0.5) * 3.4, pts = [];
  for (let X = m; X < w - m; X += 5) pts.push([X, m + jit()]);
  for (let Y = m; Y < h - m; Y += 5) pts.push([w - m + jit(), Y]);
  for (let X = w - m; X > m; X -= 5) pts.push([X, h - m + jit()]);
  for (let Y = h - m; Y > m; Y -= 5) pts.push([m + jit(), Y]);
  const path = () => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
  x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 5; x.shadowOffsetY = 2; path();
  const g = x.createLinearGradient(0, 0, w * 0.35, h); g.addColorStop(0, "#264539"); g.addColorStop(0.55, "#1b3229"); g.addColorStop(1, "#14251f");
  x.fillStyle = g; x.fill(); x.restore();
  x.save(); path(); x.clip();
  for (let i = 0; i < (w * h) / 70; i++) { x.fillStyle = rnd() < 0.5 ? "rgba(255,246,222,.045)" : "rgba(0,0,0,.08)"; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.6, 1); }
  x.lineWidth = 0.7;
  for (let i = 0; i < 60; i++) { const a = rnd() * w, b = rnd() * h; x.strokeStyle = "rgba(240,230,200,.05)"; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + rnd() * 24 - 12, b + rnd() * 24 - 12, a + rnd() * 34 - 17, b + rnd() * 34 - 17); x.stroke(); }
  const v = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.32)");
  x.fillStyle = v; x.fillRect(0, 0, w, h); x.restore();
  x.lineWidth = 1.3; x.strokeStyle = "rgba(242,228,186,.3)"; path(); x.stroke(); // 毛邊吃到一點光
  x.strokeStyle = "rgba(226,196,126,.88)"; x.lineWidth = 2; x.strokeRect(20, 20, w - 40, h - 40);
  x.strokeStyle = "rgba(226,196,126,.34)"; x.lineWidth = 1; x.strokeRect(26, 26, w - 52, h - 52);
  if (seal) {
    const r = Math.min(w, h) * 0.15, cx = w / 2, cy = h / 2;
    x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 9; x.shadowOffsetY = 3;
    const cg = x.createRadialGradient(cx - r * 0.32, cy - r * 0.44, 0, cx, cy, r * 1.05);
    cg.addColorStop(0, "#fbe7a9"); cg.addColorStop(0.45, "#d9b45f"); cg.addColorStop(0.85, "#a87f33"); cg.addColorStop(1, "#7c5a1f");
    x.fillStyle = cg; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.restore();
    x.lineWidth = r * 0.09; x.strokeStyle = "rgba(255,236,170,.5)"; x.beginPath(); x.arc(cx, cy, r * 0.88, 0, Math.PI * 2); x.stroke();
    x.lineWidth = r * 0.045; x.strokeStyle = "rgba(110,78,22,.6)"; x.beginPath(); x.arc(cx, cy, r * 0.79, 0, Math.PI * 2); x.stroke();
    x.font = `${Math.round(r * 0.95)}px "Songti TC", serif`; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "rgba(255,240,200,.55)"; x.fillText("❦", cx - 0.8, cy + r * 0.04 - 0.8);
    x.fillStyle = "rgba(96,66,16,.8)"; x.fillText("❦", cx, cy + r * 0.04);
  }
  LET[key] = cv.toDataURL(); cv.width = 0; cv.height = 0;
  return LET[key];
}
const URLS = {};
function pre(key, N, draw) { // 事先畫一次的 canvas → 圖（之後只放大、淡入淡出）
  if (URLS[key]) return URLS[key];
  const cv = document.createElement("canvas"); cv.width = N; cv.height = N; draw(cv.getContext("2d"), N);
  URLS[key] = cv.toDataURL(); cv.width = 0; cv.height = 0;
  return URLS[key];
}
const nightDim = (water, c) => 0.35 + 0.65 * Math.min(1, c.lit(water, c.mix)); // 水面這一刻多亮（正午 1，夜裡約 0.4）
const ringUrl = () => pre("ring", 512, (x, N) => { // 一圈漣漪：外側亮的浪峰、內側暗的浪谷、再一道淡的
  const R = N / 2 - 6, ring = (r, lw, s) => { x.lineWidth = lw; x.strokeStyle = s; x.beginPath(); x.arc(N / 2, N / 2, r, 0, Math.PI * 2); x.stroke(); };
  ring(R - 10, 8, "rgba(10,24,22,.34)"); ring(R, 3.6, "rgba(250,248,236,.92)"); ring(R - 24, 2, "rgba(250,248,236,.3)");
});
const glowUrl = () => pre("glow", 256, (x, N) => { // 水下暈開的一團暖光
  const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, "rgba(255,230,170,.9)"); g.addColorStop(0.3, "rgba(255,214,140,.42)"); g.addColorStop(0.65, "rgba(255,200,120,.12)"); g.addColorStop(1, "rgba(255,196,110,0)");
  x.fillStyle = g; x.fillRect(0, 0, N, N);
});

// ——— 推近 ———
function zoomPlan(root, P, s) {
  const k = root.clientWidth / W || 0.5, hv = root.clientHeight / k || H;
  const tx = Math.min(0, Math.max(W - s * W, W / 2 - s * P[0])), ty = Math.min(0, Math.max(hv - s * H, hv * 0.55 - s * P[1]));
  const frames = (out, m = 1) => { // m：天空那一層在螢幕的像素裡（圖的像素 × k）
    const kf = [], ex = tx + s * P[0], ey = ty + s * P[1];
    for (let j = 0, n = 16; j <= n; j++) {
      const e = smooth(j / n), v = out ? 1 - e : e, sc = Math.exp(Math.log(s) * v);
      const x = Math.min(0, Math.max(W - sc * W, P[0] + (ex - P[0]) * v - sc * P[0])), y = Math.min(0, Math.max(hv - sc * H, P[1] + (ey - P[1]) * v - sc * P[1]));
      kf.push({ transform: `translate(${f(x * m)}px,${f(y * m)}px) scale(${sc.toFixed(5)})` });
    }
    return kf;
  };
  return { k, s, tx, ty, hv, frames, screen: ([x, y]) => [(tx + s * x) * k, (ty + s * y) * k], bottom: (hv - ty) / s };
}

// ——— 漣漪：二到三圈同心環，貼在水面四角那個盒子裡（照水面透視壓扁），慢慢擴散變淡 ———
function ripples(o, st, c, [u, v], n = 3, size = 1, delay = 0) {
  const water = item(st, "garden.pool.water");
  if (!water) return;
  const N = 512, wrap = document.createElement("div"), D = 270 * size;
  wrap.className = `${K}-rip`; wrap.setAttribute("aria-hidden", "true"); wrap.style.transform = c.quadMatrix(N, N, water.quad);
  wrap.style.opacity = f(nightDim(water, c)); // 夜裡亮的浪峰跟著水面暗下來（只有 opacity）
  o.append(wrap);
  const url = `url(${ringUrl()})`, all = [];
  for (let k = 0; k < n; k++) {
    const r = document.createElement("i"); r.className = `${K}-ring`;
    r.style.cssText = `left:${f(u * N - D / 2)}px;top:${f(v * N - D / 2)}px;width:${f(D)}px;height:${f(D)}px`; r.style.backgroundImage = url;
    wrap.append(r);
    const end = 1 - k * 0.2, pk = 0.9 - k * 0.16;
    const kf = [{ transform: "scale(.03)", opacity: 0 }, { transform: `scale(${f(end * 0.16)})`, opacity: pk, offset: 0.08 }, { transform: `scale(${f(end * 0.6)})`, opacity: pk * 0.5, offset: 0.5 }, { transform: `scale(${f(end)})`, opacity: 0 }];
    all.push(done(r.animate(kf, { duration: 2700 - k * 200, delay: delay + k * 280, easing: "cubic-bezier(.2,.55,.35,1)", fill: "backwards" })));
  }
  Promise.all(all).then(() => wrap.remove());
  setTimeout(() => wrap.remove(), delay + 4000);
}

// ——— 入水：一圈皇冠形的水花（一格一格事先畫在 canvas 上，播的時候只換哪一格看得到） ———
function crownFrames(S, n) {
  const w = S.w, Cw = w * 8, Ch = w * 7, by = Ch * 0.68, fl = Math.max(0.25, S.flat), Q = 3, cx = Cw / 2;
  const spikes = Array.from({ length: 20 }, (_, j) => ({ a: (j / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.25, h: 0.65 + Math.random() * 0.55, v: 0.7 + Math.random() * 0.6, sz: 0.8 + Math.random() * 0.5 }));
  const drop = (x, X, Y, r, al) => {
    const g = x.createRadialGradient(X - r * 0.35, Y - r * 0.4, 0, X, Y, r);
    g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(0.45, `rgba(228,240,238,${al * 0.8})`); g.addColorStop(1, `rgba(150,180,178,${al * 0.15})`);
    x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fill();
    x.lineWidth = Math.max(0.6, r * 0.12); x.strokeStyle = `rgba(30,52,50,${al * 0.35})`; x.stroke();
  };
  const frames = [];
  for (let i = 0; i < n; i++) {
    const p = (i + 0.5) / n, cv = document.createElement("canvas"); cv.width = Math.ceil(Cw * Q); cv.height = Math.ceil(Ch * Q);
    const x = cv.getContext("2d"); x.scale(Q, Q);
    const r = w * (0.5 + 1.0 * p), hg = w * 2.2 * Math.sin(Math.PI * Math.min(1, p * 1.3)) * (1 - 0.3 * p);
    if (p < 0.75) { // 水面被砸開的那一圈：暗的坑、亮的邊
      const al = 1 - p / 0.75;
      x.fillStyle = `rgba(8,22,20,${0.32 * al})`; x.beginPath(); x.ellipse(cx, by, r * 0.92, r * 0.92 * fl, 0, 0, Math.PI * 2); x.fill();
      x.lineWidth = w * 0.09; x.strokeStyle = `rgba(250,250,240,${0.7 * al})`; x.beginPath(); x.ellipse(cx, by, r, r * fl, 0, 0, Math.PI * 2); x.stroke();
    }
    const wall = (front) => {
      for (const sp of spikes) {
        const s = Math.sin(sp.a), c = Math.cos(sp.a);
        if ((s > 0) !== front) continue;
        const h = hg * sp.h; if (h < 0.6) continue;
        const bx = cx + r * c, byy = by + r * s * fl, tx = bx + c * h * 0.32, ty = byy - h + s * fl * h * 0.32, bw = w * 0.15;
        const g = x.createLinearGradient(tx, ty, bx, byy);
        const al = front ? 0.95 : 0.55;
        g.addColorStop(0, `rgba(255,255,252,${al})`); g.addColorStop(0.55, `rgba(232,242,240,${al * 0.6})`); g.addColorStop(1, `rgba(200,220,218,${al * 0.12})`);
        x.fillStyle = g; x.beginPath(); x.moveTo(bx - bw, byy); x.quadraticCurveTo(tx - bw * 0.2, (ty + byy) / 2, tx, ty); x.quadraticCurveTo(tx + bw * 0.2, (ty + byy) / 2, bx + bw, byy); x.closePath(); x.fill();
        if (p < 0.45) drop(x, tx, ty, w * 0.09 * sp.sz, al);
      }
    };
    wall(false); wall(true);
    if (p > 0.38) { // 尖端甩出去的水珠：往外飛、往下落（有重量）
      const q = (p - 0.38) / 0.62;
      spikes.forEach((sp, j) => {
        if (j % 2) return;
        const s = Math.sin(sp.a), c = Math.cos(sp.a), h0 = w * 2.0 * sp.h;
        const x0 = cx + w * 1.0 * c + c * h0 * 0.3, y0 = by + w * 1.0 * s * fl - h0;
        const X = x0 + c * w * 2.4 * sp.v * q, Y = y0 + s * fl * w * 2.4 * sp.v * q - w * 1.3 * q + w * 5.2 * q * q;
        if (Y > by + s * fl * w * 3.4) return;
        drop(x, X, Y, w * 0.11 * sp.sz, 1 - q * 0.55);
      });
    }
    if (p > 0.42) { // 中間往上竄的那一柱
      const q = (p - 0.42) / 0.58, hh = w * 2.6 * Math.sin(Math.PI * Math.min(1, q * 1.1)), cw = w * 0.12;
      const g = x.createLinearGradient(cx, by - hh, cx, by);
      g.addColorStop(0, "rgba(255,255,252,.9)"); g.addColorStop(1, "rgba(210,228,226,.15)");
      x.fillStyle = g; x.beginPath(); x.moveTo(cx - cw, by); x.quadraticCurveTo(cx - cw * 0.3, by - hh * 0.5, cx, by - hh); x.quadraticCurveTo(cx + cw * 0.3, by - hh * 0.5, cx + cw, by); x.fill();
      if (q > 0.35) drop(x, cx, by - hh - w * 0.25 * (q - 0.35), w * 0.14, 0.95);
    }
    frames.push(cv);
  }
  return { frames, Cw, Ch, by };
}
function crown(fx, S, ms = 760, dim = 1) {
  const n = 12, { frames, Cw, Ch, by } = crownFrames(S, n);
  const wrap = el(fx, `${K}-crown`, [S.p[0], S.p[1] + Ch / 2 - by], Cw, Ch);
  wrap.style.opacity = f(dim);
  frames.forEach((cv, i) => {
    cv.style.opacity = "0"; wrap.append(cv);
    const a = i / n, b = (i + 1) / n, kf = [{ opacity: 0, offset: 0 }];
    if (a > 0) kf.push({ opacity: 0, offset: a });
    kf.push({ opacity: 1, offset: Math.min(1, a + 0.0001) }, { opacity: 1, offset: b - 0.0001 }, { opacity: 0, offset: b });
    if (b < 1) kf.push({ opacity: 0, offset: 1 }); else kf[kf.length - 1] = { opacity: 0, offset: 1 };
    cv.animate(kf, { duration: ms, easing: "linear", fill: "forwards" });
  });
  setTimeout(() => { frames.forEach((cv) => { cv.width = 0; cv.height = 0; }); wrap.remove(); }, ms + 120);
}

// ——— 硬幣 ———
const TILT = 18;
const COIN_IN = `<i class="${K}-face"><i class="${K}-sweep"></i></i><i class="${K}-soft"></i><i class="${K}-dim"></i>`;
// 從畫面下方（手的位置）劃一道弧線落到水面那一點：近大遠小、翻著轉，金屬面上一道高光掃過
function flight(fx, S, from, ms, delay) {
  const [sx, sy] = S.p, w = S.w, lie = deg(Math.acos(S.flat)), e = el(fx, `${K}-coin3`, [0, 0], w, w, COIN_IN);
  const [x0, y0] = from, A = Math.max(180, (y0 - sy) * 0.6), kf = [];
  for (let j = 0, M = 36; j <= M; j++) {
    const t = j / M, x = lerp(x0, sx, t), y = lerp(y0, sy, t) - A * 4 * t * (1 - t), s = 1 / ((1 - t) / 3.2 + t), rx = lerp(25, 720 + lie, t);
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) scale(${f(s)}) rotateZ(${TILT}deg) rotateX(${f(rx)}deg)`, opacity: t < 0.06 ? t / 0.06 : 1 });
  }
  const o = { duration: ms, delay, easing: "linear", fill: "backwards" };
  e.querySelector(`.${K}-sweep`).animate([{ transform: "translateX(-130%) rotate(24deg)", opacity: 0 }, { transform: "translateX(-40%) rotate(24deg)", opacity: 1, offset: 0.3 }, { transform: "translateX(130%) rotate(24deg)", opacity: 0, offset: 0.7 }, { transform: "translateX(130%) rotate(24deg)", opacity: 0 }], { duration: ms / 2, delay, iterations: 2, easing: "ease-in-out", fill: "backwards" });
  return done(e.animate(kf, o)).then(() => e.remove());
}
// 水下：搖晃著沉到池底那一點（之後擺硬幣的地方），越沉越暗、越模糊
function sinkCoin(fx, S, F, opa, ms) {
  const lieS = deg(Math.acos(S.flat)), lieF = deg(Math.acos(F.flat)), e = el(fx, `${K}-coin3`, [0, 0], S.w, S.w, COIN_IN), kf = [];
  for (let j = 0, M = 30; j <= M; j++) {
    const t = j / M, q = 1 - (1 - t) ** 1.8, damp = 1 - t;
    const x = lerp(S.p[0], F.p[0], q) + Math.sin(t * Math.PI * 3) * S.w * 0.5 * damp, y = lerp(S.p[1], F.p[1], q);
    const rx = lerp(lieS, lieF, q) + Math.sin(t * Math.PI * 4 + 0.6) * 26 * damp, rz = TILT + Math.sin(t * Math.PI * 3) * 18 * damp;
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) scale(${f(lerp(1, F.w / S.w, q))}) rotateZ(${f(rz)}deg) rotateX(${f(rx)}deg)`, opacity: f(lerp(1, opa, t)) });
  }
  const o = { duration: ms, easing: "linear", fill: "forwards" };
  murk(e, ms, 0.55, 0.5);
  return done(e.animate(kf, o)).then(() => e);
}
// 清楚的那層淡掉、模糊的那層與暗的那層淡進來（反過來＝從水下浮起來）
function murk(e, ms, soft, dim, up = false, delay = 0) {
  const [face, sf, dm] = [e.firstElementChild, e.querySelector(`.${K}-soft`), e.querySelector(`.${K}-dim`)];
  const o = { duration: ms, delay, easing: "ease-in-out", fill: "both" }, ab = (a, b) => (up ? [{ opacity: b }, { opacity: a }] : [{ opacity: a }, { opacity: b }]);
  face?.animate(ab(1, 1 - soft * 0.8), o); sf?.animate(ab(0, soft), o); dm?.animate(ab(0, dim), o);
}

// ——— 紙封（摺好的紙籤；水下那一段在圖的像素裡） ———
const ENV_IN = `<i class="${K}-sharp"></i><i class="${K}-gloss"></i><i class="${K}-soft"></i><i class="${K}-dim"></i>`;
const paperOn = (e, aspect) => { const p = e.querySelector(`.${K}-sharp`); if (p) p.style.backgroundImage = `url(${letterUrl(aspect, true)})`; return e; };
function envPath(fx, A, B, ms, { up = false, aspect = 0.9, opa = [1, 0.85] }) { // 躺在水裡從 A 到 B（照兩點的透視），邊走邊晃；水下照水面折射扭一點
  const w = A.w * SLIP, e = paperOn(el(fx, `${K}-env`, [0, 0], w, w * aspect, ENV_IN), aspect), kf = [];
  for (let j = 0, M = 40; j <= M; j++) {
    const t = j / M, q = up ? smooth(t) : 1 - (1 - t) ** 1.6, damp = up ? 1 - t * 0.8 : 1 - t * 0.5;
    const x = lerp(A.p[0], B.p[0], q) + Math.sin(t * Math.PI * (up ? 2 : 2.5)) * A.w * 0.7 * damp, y = lerp(A.p[1], B.p[1], q);
    const sk = Math.sin(t * Math.PI * 9) * 6 * damp, sxw = 1 + Math.sin(t * Math.PI * 7 + 1) * 0.06 * damp, rz = Math.sin(t * Math.PI * 2) * 10 * damp;
    const sc = lerp(A.w, B.w, q) / A.w, fl = lerp(A.flat, B.flat, q);
    kf.push({ transform: `translate(${f(x)}px,${f(y)}px) rotateZ(${f(rz)}deg) skewX(${f(sk)}deg) scale(${f(sc * sxw)},${f(sc * fl)})`, opacity: f(lerp(opa[0], opa[1], t)) });
  }
  return { e, a: e.animate(kf, { duration: ms, easing: "linear", fill: "forwards" }) };
}

// ——— 紙籤真的對摺（紙籤那一層，CSS px）：第一摺下半張沿橫的中線往上翻；第二摺右半沿直的中線往左翻，成一小封（左上那四分之一）。
//     兩半都是那張籤本身的複本，翻的那半有陰影漸層；翻過去露出紙背（素面，最後那一面有小金紋）。倒著放就是打開。 ———
function copyOf(card, R, dy, blank) {
  const cl = card.cloneNode(true), ta = card.querySelector("textarea"), tb = cl.querySelector("textarea");
  if (ta && tb) { tb.value = ta.value; tb.tabIndex = -1; }
  cl.removeAttribute("role"); cl.removeAttribute("aria-label"); cl.classList.add(`${K}-ghost`); if (blank) cl.classList.add(`${K}-blank`);
  cl.style.cssText = `left:0;top:${f(dy)}px;width:${f(R.width)}px;height:${f(R.height)}px`;
  return cl;
}
const mk = (cls, ...kids) => { const e = document.createElement("i"); e.className = cls; e.append(...kids); return e; };
function foldBox(sh, R, B, card, { blank = false, packed = false } = {}) {
  const e = document.createElement("div"); e.className = `${K}-fold`; e.setAttribute("aria-hidden", "true");
  e.style.cssText = `left:${f(R.left - B.left)}px;top:${f(R.top - B.top)}px;width:${f(R.width)}px;height:${f(R.height)}px`;
  // 外面（紙背）是那封信的紙；裡面是丙二那張籤（金線、紋章），摺痕處有陰影
  const half = `url(${letterUrl(R.height / 2 / R.width, false)})`, sealed = `url(${letterUrl(R.height / R.width, true)})`;
  const face = mk(`${K}-face2`, copyOf(card, R, -R.height / 2, blank), mk(`${K}-crease ${K}-ct`), mk(`${K}-shade`)), back = mk(`${K}-paper`);
  back.style.backgroundImage = half;
  const flap = mk(`${K}-flap`, face, back);
  const f1 = mk(`${K}-f1`, mk(`${K}-fh`, copyOf(card, R, 0, blank), mk(`${K}-crease ${K}-cb`)), flap);
  const rface = mk(`${K}-paper ${K}-pr`, mk(`${K}-shadev`)), rback = mk(`${K}-paper ${K}-sealed`), lpan = mk(`${K}-paper ${K}-fl`);
  rface.style.backgroundImage = half; lpan.style.backgroundImage = half; rback.style.backgroundImage = sealed;
  const right = mk(`${K}-fr`, rface, rback);
  const f2 = mk(`${K}-f2`, lpan, right);
  e.append(f1, f2);
  e.parts = { f1, f2, flap, face, back, right, rface, rback };
  if (packed) { f1.style.opacity = "0"; flap.style.transform = `perspective(${PERSP}px) rotateX(178deg)`; face.style.opacity = "0"; right.style.transform = `perspective(${PERSP}px) rotateY(-178deg)`; rface.style.opacity = "0"; }
  else { f2.style.opacity = "0"; back.style.opacity = "0"; rback.style.opacity = "0"; }
  sh.append(e);
  return e;
}
function turn(panel, front, rear, shade, axis, a0, a1, ms, delay) { // 翻一半：同一條緩動的 0.5＝89°，正面換成紙背
  const ease = "cubic-bezier(.45,.05,.35,1)", o = { duration: ms, delay, easing: ease, fill: "both" }, fwd = Math.abs(a1) > Math.abs(a0); // fwd：摺（離開 0°）
  const swap = (a, b) => [{ opacity: a }, { opacity: a, offset: 0.5 }, { opacity: b, offset: 0.501 }, { opacity: b }];
  front.animate(swap(fwd ? 1 : 0, fwd ? 0 : 1), o); rear.animate(swap(fwd ? 0 : 1, fwd ? 1 : 0), o);
  shade?.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.5 }, { opacity: 0 }], o);
  return done(panel.animate([{ transform: `perspective(${PERSP}px) ${axis}(${a0}deg)` }, { transform: `perspective(${PERSP}px) ${axis}(${a1}deg)` }], { duration: ms, delay, easing: ease, fill: "forwards" }));
}
async function foldUp(e, ms1 = 440, ms2 = 360, delay = 0) {
  const p = e.parts;
  await turn(p.flap, p.face, p.back, p.face.lastChild, "rotateX", 0, 178, ms1, delay);
  p.f2.style.opacity = "1"; p.f1.style.opacity = "0";
  await turn(p.right, p.rface, p.rback, p.rface.firstChild, "rotateY", 0, -178, ms2, 0);
}
async function unfoldUp(e, ms2 = 340, ms1 = 420) {
  const p = e.parts;
  await turn(p.right, p.rface, p.rback, p.rface.firstChild, "rotateY", -178, 0, ms2, 0);
  p.f1.style.opacity = "1"; p.f2.style.opacity = "0";
  await turn(p.flap, p.face, p.back, p.face.lastChild, "rotateX", 178, 0, ms1, 0);
}
// 小封（左上四分之一，transform-origin 25% 25%）搬到紙籤那一層的 (cx, cy)、寬 w（CSS px）；flat：躺在水面上壓扁
function packetAt(R, B, [cx, cy], w, flat = 1) {
  const s = w / (R.width / 2), px = R.left - B.left + R.width / 4, py = R.top - B.top + R.height / 4;
  return `translate(${f(cx - px)}px,${f(cy - py)}px) scale(${f(s)},${f(s * flat)})`;
}
const PACK0 = "translate(0px,0px) scale(1,1)";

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
  // ——— 推近與擋手勢：特效播的時候整個站推近，蓋一層不收點、不收滑（免得走掉或點到推近前的熱區） ———
  let Zst = null;
  function pushIn(P, ms = 800, cw = 0) { // cw：那一點一枚硬幣的寬（圖的像素）；遠的那幾處推多一點，最多 2 倍
    const el0 = root.querySelector(".pl-st");
    if (!el0) return null;
    const Z = zoomPlan(root, P, cw ? Math.min(2, Math.max(ZOOM, 18 / (cw * (root.clientWidth / W || 0.5)))) : ZOOM), hold = document.createElement("div");
    hold.className = `${K}-hold`;
    const stop = (e) => e.stopPropagation();
    for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel", "click"]) hold.addEventListener(ev, stop, { passive: ev !== "click" });
    root.append(hold);
    el0.style.transformOrigin = "0 0";
    el0.animate(Z.frames(false), { duration: ms, easing: "linear", fill: "forwards" });
    const sk = root.querySelector(`.${SKYC}`); // 天空跟著一起推近（不然樹縫裡的雲不動，像貼在後面的紙）
    if (sk) { sk.style.transformOrigin = "0 0"; sk.animate(Z.frames(false, Z.k), { duration: ms, easing: "linear", fill: "forwards" }); }
    Zst = { Z, el: el0, hold, sk };
    return Z;
  }
  function pullOut(ms = 800, delay = 0) {
    const z = Zst; if (!z) return; Zst = null;
    let gone = false;
    const end = () => { if (gone) return; gone = true; z.el.getAnimations().forEach((x) => x.cancel()); z.el.style.transformOrigin = ""; z.sk?.getAnimations().forEach((x) => x.cancel()); z.hold.remove(); };
    z.el.animate(z.Z.frames(true), { duration: ms, delay, easing: "linear", fill: "forwards" }).finished.then(end, end);
    z.sk?.animate(z.Z.frames(true, z.Z.k), { duration: ms, delay, easing: "linear", fill: "forwards" });
    setTimeout(end, delay + ms + 500);
  }
  const unzoom = () => { const z = Zst; Zst = null; if (z) { z.el.getAnimations().forEach((x) => x.cancel()); z.el.style.transformOrigin = ""; z.sk?.getAnimations().forEach((x) => x.cancel()); z.hold.remove(); } };

  function toss() {
    const ta = sh?.querySelector(`textarea.${K}-wish`), words = (ta?.value || "").replace(/\s+/g, " ").trim();
    const due = pick || addMonths(today(), SPANS.find((s) => s[0] === span)[2]);
    if (words) addWish(words.slice(0, 60), due);
    const n = coins() + 1; save(KEYS.coins, n);
    ta?.blur();
    if (calm() || document.hidden || !water || !floorA || !ov() || Zst) { closeSheet("sink"); put(n - 1); return; } // 減少動態：直接是結果
    const [u, v] = coinAt(n - 1), S0 = footAt(water.quad, u, v), Z = pushIn(S0.p, 800, S0.w);
    if (!Z) { closeSheet("sink"); put(n - 1); return; }
    if (words && sh) foldAway(n - 1, Z);
    else { closeSheet("sink"); throwCoin(n - 1, Z, 450).then(() => pullOut(800, 150)); }
  }
  function put(i) { // 第 i 枚躺到池底（之後每次畫都在這裡）
    const lay = ov()?.querySelector(`.${K}-floor`);
    if (!here() || !lay) return;
    const h = coinHtml(i, st, ` ${K}-new`); if (!h) return;
    lay.querySelectorAll(`.${K}-coin`).length >= COIN_CAP && lay.querySelector(`.${K}-coin`)?.remove();
    lay.insertAdjacentHTML("beforeend", h);
  }
  // 投一枚：從畫面下方劃弧線進水面 → 皇冠水花、二到三圈漣漪 → 水下搖晃沉到池底那一點 → 換成池底那一枚
  async function throwCoin(i, Z, delay = 0) {
    const o = ov();
    if (!o || !here()) { put(i); return; }
    const fx = fxOf(o), [u, v] = coinAt(i), S = footAt(water.quad, u, v), F = footAt(floorA.quad, u, v);
    const from = [(W / 2 - Z.tx) / Z.s + (u - 0.5) * 90, Z.bottom + S.w * 2];
    await flight(fx, S, from, 660, delay);
    if (!here() || !o.isConnected) return;
    crown(fx, S, 760, nightDim(water, c)); ripples(o, st, c, [u, v], 3, 1, 80);
    const fl = o.querySelector(`.${K}-floor`), opa = (fl && Number(getComputedStyle(fl).opacity)) || 0.7;
    const e = await sinkCoin(fx, S, F, opa, 1050);
    if (!here() || !o.isConnected) { e.remove(); return; }
    put(i);
    e.animate([{ opacity: opa }, { opacity: 0 }], { duration: 380, fill: "forwards" }).finished.then(() => e.remove(), () => e.remove());
  }
  // 有寫願望：紙籤對摺兩次成一小封 → 落到硬幣旁的水面 → 跟著硬幣搖晃沉下去，越沉越暗、越模糊
  function foldAway(i, Z) {
    const s = sh; sh = null; kb(); kb = () => {};
    const card = s.querySelector(`.${K}-card`), o = ov();
    const [u, v] = coinAt(i), us = Math.min(0.92, Math.max(0.08, u + (u < 0.5 ? -0.07 : 0.07))), vs = Math.max(0.08, v - 0.04);
    const S2 = footAt(water.quad, us, vs), F2 = footAt(floorA.quad, us, Math.min(0.5, vs + 0.03));
    s.classList.add(`${K}-going`);
    const B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), fo = foldBox(s, R, B, card);
    card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    fo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "backwards" });
    const envW = S2.w * SLIP, aspect = R.height / R.width;
    foldUp(fo, 360, 300, 60)
      .then(() => {
        if (!s.isConnected) return null;
        const to = packetAt(R, B, Z.screen(S2.p), envW * Z.s * Z.k, S2.flat), [cx, cy] = Z.screen(S2.p);
        const mid = packetAt(R, B, [lerp(R.left - B.left + R.width / 4, cx, 0.5), lerp(R.top - B.top + R.height / 4, cy, 0.5) - 30], lerp(R.width / 2, envW * Z.s * Z.k, 0.7), lerp(1, S2.flat, 0.5));
        return done(fo.animate([{ transform: PACK0 }, { transform: mid }, { transform: to }], { duration: 420, easing: "cubic-bezier(.45,0,.7,.5)", fill: "forwards" }));
      })
      .then(() => {
        s.remove();
        if (!here() || !o.isConnected) return;
        ripples(o, st, c, [us, vs], 2, 0.55);
        const { e, a } = envPath(fxOf(o), S2, F2, 1500, { aspect, opa: [1, 0.55] });
        murk(e, 1500, 0.9, 0.75);
        done(a).then(() => e.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 500, fill: "forwards" }).finished.then(() => e.remove(), () => e.remove()));
      });
    setTimeout(() => s.remove(), 3000);
    throwCoin(i, Z, 780).then(() => pullOut(750, 80));
  }

  // ——— 到期的願望：推近到池底那一點 → 水下暈開一團暖光 → 紙封從水下搖晃浮起 → 破水（水線以下裁掉、一圈漣漪、幾滴水珠落回去）
  //     → 慢慢升起 → 真的對摺展開成丙二那張籤 → 字像墨暈開、一個一個顯出來（只在池前站；字顯完、畫面看得到才記成看過；收好＝摺回去沉下） ———
  let rising = null;
  const RU = 0.3, RV = 0.34; // 浮上來的那一處（噴泉柱腳左邊、看得到的池底）
  function surface() {
    if (id !== POOL || busy() || sh || rising || document.hidden || Zst) return;
    const w = dueNow()[0];
    if (!w) return;
    rising = w.id;
    const s = (sh = sheet(root, riseHtml(w)));
    s.addEventListener("click", onSheet);
    const card = s.querySelector(`.${K}-card`), o = ov();
    const seen = () => { if (sh === s && here() && !document.hidden && s.contains(card)) { markSeen(w.id); s.dataset.seen = w.id; } };
    if (calm() || !floorA || !water || !o) { seen(); return; }
    const Fp = footAt(floorA.quad, RU, RV), Sp = footAt(water.quad, RU, RV), Z = pushIn([Sp.p[0], (Sp.p[1] + Fp.p[1]) / 2], 750);
    if (!Z) { seen(); return; }
    s.classList.add(`${K}-going`); card.style.opacity = "0";
    const fx = fxOf(o), B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), aspect = R.height / R.width, envW = Sp.w * SLIP, envH = envW * aspect;
    const g = el(fx, `${K}-glow`, Fp.p, Fp.w * 5, Fp.w * 5 * Fp.flat); g.style.backgroundImage = `url(${glowUrl()})`;
    g.animate([{ opacity: 0, transform: "scale(.5)" }, { opacity: 0.9, transform: "scale(1)", offset: 0.45 }, { opacity: 0.6, transform: "scale(1.1)", offset: 0.8 }, { opacity: 0, transform: "scale(1.15)" }], { duration: 1600, delay: 150, easing: "ease-in-out", fill: "both" })
      .finished.then(() => g.remove(), () => g.remove());
    later(() => { // 水下：躺著、模糊、暗，搖晃著浮向水面
      if (!s.isConnected) return;
      const { e, a } = envPath(fx, Fp, Sp, 950, { up: true, aspect, opa: [0, 0.9] });
      murk(e, 950, 0.9, 0.7, true);
      done(a).then(() => { e.remove(); if (s.isConnected && o.isConnected) breach(); });
    }, 400);
    const LIFT = envH * 1.25;
    function breach() { // 破水：水線以下裁掉（overflow hidden 的容器底邊對齊水線），站起來往上升，微微 3D 搖擺、身上帶水光、往下滴水，水面上有淡淡的倒影
      const [sx, sy] = Sp.p, RISE = 1000, top = envH * 1.06 + LIFT, clip = document.createElement("i"), mir = document.createElement("i");
      clip.className = `${K}-clip`; clip.style.cssText = `left:${f(sx - envW)}px;top:${f(sy - envH * 4)}px;width:${f(envW * 2)}px;height:${f(envH * 4)}px`;
      mir.className = `${K}-clip`; mir.style.cssText = `left:${f(sx - envW)}px;top:${f(sy)}px;width:${f(envW * 2)}px;height:${f(envH * 3)}px`;
      const up = paperOn(mk(`${K}-env ${K}-up`), aspect); up.innerHTML = ENV_IN; paperOn(up, aspect);
      up.style.cssText = `left:${f(envW / 2)}px;top:${f(envH * 4)}px;width:${f(envW)}px;height:${f(envH)}px`;
      const rf = mk(`${K}-env ${K}-refl`); rf.innerHTML = ENV_IN; paperOn(rf, aspect);
      rf.style.cssText = `left:${f(envW / 2)}px;top:${f(-envH)}px;width:${f(envW)}px;height:${f(envH)}px`;
      clip.append(up); mir.append(rf); fx.append(mir, clip);
      ripples(o, st, c, [RU, RV], 3, 0.7);
      const kf = [], rk = [], q = (t) => 1 - (1 - t) ** 2.2;
      for (let j = 0, M = 30; j <= M; j++) {
        const t = j / M, d = top * q(t), damp = 1 - t, ax = Math.sin(t * Math.PI * 2.2) * 6 * damp, ay = Math.sin(t * Math.PI * 1.6 + 0.8) * 8 * damp, az = Math.sin(t * Math.PI * 2.5) * 3 * damp;
        kf.push({ transform: `translateY(${f(-d)}px) perspective(700px) rotateX(${f(ax)}deg) rotateY(${f(ay)}deg) rotateZ(${f(az)}deg)` });
        rk.push({ transform: `translateY(${f(d)}px) scaleY(-1) perspective(700px) rotateX(${f(ax)}deg) rotateY(${f(ay)}deg) rotateZ(${f(-az)}deg) skewX(${f(Math.sin(t * Math.PI * 6) * 3)}deg)`, opacity: f(0.3 * (1 - 0.6 * t)) });
      }
      up.querySelector(`.${K}-gloss`).animate([{ opacity: 0.95 }, { opacity: 0.55, offset: 0.6 }, { opacity: 0.3 }], { duration: RISE, easing: "ease-out", fill: "forwards" });
      rf.animate(rk, { duration: RISE, easing: "linear", fill: "forwards" });
      done(up.animate(kf, { duration: RISE, easing: "linear", fill: "forwards" })).then(() => { mir.remove(); handOff(clip); });
      [0.42, 0.55, 0.7].forEach((t, k) => later(() => { // 底邊離開水面之後：兩三滴水從紙封底下滴回水裡
        const bottom = sy + envH - top * q(t), dx = (k - 1) * envW * 0.3 + (Math.random() - 0.5) * envW * 0.1;
        const d = el(fx, `${K}-drip`, [sx + dx, bottom], Sp.w * 0.2, Sp.w * 0.28), fall = Math.max(2, sy - bottom);
        d.animate([{ transform: "translateY(0px) scale(.5,.8)", opacity: 0 }, { transform: "translateY(0px) scale(1,1.2)", opacity: 0.95, offset: 0.2 }, { transform: `translateY(${f(fall)}px) scale(.8,1.5)`, opacity: 0.8, offset: 0.95 }, { transform: `translateY(${f(fall)}px) scale(1.4,.3)`, opacity: 0 }], { duration: 380 + k * 40, easing: "cubic-bezier(.55,0,.9,.5)", fill: "both" })
          .finished.then(() => d.remove(), () => d.remove());
      }, RISE * t));
    }
    function handOff(clip) { // 搬到紙籤那一層（同一個位置、同一個大小），推近退回，紙封升到籤的位置
      if (!s.isConnected) { clip.remove(); return; }
      const fo = foldBox(s, R, B, card, { blank: true, packed: true }), [sx, sy] = Z.screen([Sp.p[0], Sp.p[1] - envH / 2 - LIFT - envH * 0.06]);
      fo.style.transform = packetAt(R, B, [sx, sy], envW * Z.s * Z.k);
      clip.remove();
      pullOut(650);
      done(fo.animate([{ transform: fo.style.transform }, { transform: PACK0 }], { duration: 600, easing: "cubic-bezier(.3,.1,.25,1)", fill: "forwards" }))
        .then(() => (s.isConnected ? unfoldUp(fo, 300, 360) : null))
        .then(() => {
          if (!s.isConnected) return;
          // 字像墨在紙上暈開，一個一個顯出來（每個字只動 opacity）
          const top = card.querySelector(`.${K}-top`), inks = [...card.querySelectorAll(`.${K}-ink`)], rest = [...card.querySelectorAll(`.${K}-date, .${K}-toss`)];
          const gap = Math.min(40, 520 / Math.max(1, inks.length)), t0 = 120, end = t0 + inks.length * gap + 520;
          if (top) top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 60, easing: "ease-out", fill: "backwards" });
          inks.forEach((n, j) => n.animate([{ opacity: 0 }, { opacity: 0.3, offset: 0.2 }, { opacity: 1 }], { duration: 520, delay: t0 + j * gap, easing: "ease-out", fill: "backwards" }));
          rest.forEach((n, j) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: end - 300 + j * 100, easing: "ease-out", fill: "backwards" }));
          card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: "backwards" });
          card.style.opacity = "";
          fo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 120, fill: "forwards" }).finished.then(() => fo.remove(), () => fo.remove());
          later(() => { if (sh === s) { s.classList.remove(`${K}-going`); seen(); } }, end + 400);
        });
    }
  }
  function keep() { // 收好：對摺成一小封、落到水面、搖晃著緩緩沉回池底；還有到期的，過一下再浮下一則
    const s = sh, was = s?.dataset.seen, o = ov();
    rising = null;
    if (!s || calm() || document.hidden || !water || !floorA || !o || Zst) { closeSheet("sink"); if (was) later(surface, 1400); return; }
    const Fp = footAt(floorA.quad, RU, RV), Sp = footAt(water.quad, RU, RV), Z = pushIn(Sp.p, 900);
    if (!Z) { closeSheet("sink"); if (was) later(surface, 1400); return; }
    sh = null; kb(); kb = () => {};
    s.classList.add(`${K}-going`);
    const card = s.querySelector(`.${K}-card`), B = s.getBoundingClientRect(), R = card.getBoundingClientRect(), fo = foldBox(s, R, B, card), aspect = R.height / R.width, envW = Sp.w * SLIP;
    card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" });
    fo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: "backwards" });
    foldUp(fo, 400, 320, 100)
      .then(() => (s.isConnected ? done(fo.animate([{ transform: PACK0 }, { transform: packetAt(R, B, Z.screen(Sp.p), envW * Z.s * Z.k, Sp.flat) }], { duration: 500, easing: "cubic-bezier(.45,0,.6,.6)", fill: "forwards" })) : null))
      .then(() => {
        s.remove();
        if (!here() || !o.isConnected) { unzoom(); return; }
        ripples(o, st, c, [RU, RV], 3, 0.6);
        const { e, a } = envPath(fxOf(o), Sp, Fp, 1500, { aspect, opa: [1, 0.5] });
        murk(e, 1500, 0.9, 0.8);
        done(a).then(() => e.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 500, fill: "forwards" }).finished.then(() => e.remove(), () => e.remove()));
        pullOut(750, 900);
      });
    setTimeout(() => s.remove(), 3500);
    if (was) later(surface, 5200);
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
    mo.disconnect(); kb(); unzoom();
    ov()?.querySelectorAll(`.${K}-fx, .${K}-rip`).forEach((x) => x.remove());
    removeEventListener("garten:due", onDue); document.removeEventListener("visibilitychange", onVis);
    root.removeEventListener("click", onHot, true); tap.removeEventListener("click", onTap);
    tap.remove(); sh?.remove(); sh = null;
  }
  return undo;
}
