// 許願池 Garten（宮殿穿堂，派工 11；三、17 完整版 app，2026-12-09）。穿堂盡頭、棕櫚溫室的落地門外：花園與許願池，池左後方一棵樹上掛小瓜的鳥屋。
// 兩站都是共同底子算的圖（共同底子/blender rooms/garten.py）：garten.axis（落地門門檻，#/wish）、garten.pool（池前，yaw 0，#/wish/pool；
// 只能點水面進來）。這個模組加的：
//   overlay（兩站共用，疊在圖上、帶 data-d）：池底的硬幣（數量＝投過幾次）、特供版的小瓜（白天停池緣或枝頭）、巢口的小燈（晚上，照七個時段）；
//   wire：點按層（池前站的水面＝打開願望紙籤；鳥屋、小瓜 → #/nest）、紙籤（社長 12-09 選「丙二 池面金幣」，樣張
//     接力單_附件/三17_1209/樣張_浮上來/樣張丙.html 下排）、投幣的水花與漣漪（水面四角透視的小 canvas）、到期的願望從池底浮上來（只浮一次）。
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
// 池底在兩站都被水面擋著（錨點 visible 0）：只畫落在水面四角裡、房名那一條以上的（池底看不到時＝擺在看得到的水面下緣；回報給主線）。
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
  if (!floor || !water) return "";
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

// ═══════════ 水花與漣漪 ═══════════
// 漣漪：一張小 canvas 用水面四角貼在水面上（quadMatrix），在水面自己的平面上畫圓，透視交給轉換。水花：幾顆水珠（DOM，只動 transform、opacity）。
function ripple(ov, st, c, [u, v], ms = 1900) {
  const water = item(st, "garden.pool.water");
  if (!water || calm() || document.hidden) return () => {};
  const N = 512, wrap = document.createElement("div");
  wrap.className = `${K}-rip`; wrap.dataset.d = String(water.d || ""); wrap.setAttribute("aria-hidden", "true");
  wrap.style.transform = c.quadMatrix(N, N, water.quad);
  const cv = document.createElement("canvas"); cv.width = N; cv.height = N; wrap.append(cv); ov.append(wrap);
  const x = cv.getContext("2d"), t0 = performance.now();
  let raf = 0, off = false;
  const stop = () => { if (off) return; off = true; cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", stop); cv.width = 0; cv.height = 0; wrap.remove(); };
  const frame = (now) => {
    if (off) return;
    if (!wrap.isConnected || document.hidden) { stop(); return; }
    const t = (now - t0) / ms;
    if (t >= 1) { stop(); return; }
    x.clearRect(0, 0, N, N);
    for (let k = 0; k < 3; k++) {
      const s = t - k * 0.13; if (s <= 0) continue;
      const r = 6 + s * 150, al = Math.pow(1 - Math.min(1, s), 1.6) * 0.55;
      x.lineWidth = 3 - k * 0.6; x.strokeStyle = `rgba(236,232,214,${al.toFixed(3)})`;
      x.beginPath(); x.arc(u * N, v * N, r, 0, Math.PI * 2); x.stroke();
    }
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener("visibilitychange", stop);
  raf = requestAnimationFrame(frame);
  return stop;
}
function splash(layer, [px, py], scale = 1) { // px, py：圖的像素；水珠在點按層（百分比座標）
  if (calm() || document.hidden) return;
  for (let k = 0; k < 7; k++) {
    const dr = document.createElement("i"); dr.className = `${K}-drop`;
    dr.style.left = `${f((px / W) * 100)}%`; dr.style.top = `${f((py / H) * 100)}%`;
    layer.append(dr);
    const ang = -Math.PI / 2 + (k - 3) * 0.32 + (Math.random() - 0.5) * 0.2, sp = (22 + Math.random() * 16) * scale;
    const dx = Math.cos(ang) * sp * 0.8, up = Math.sin(ang) * sp;
    const a = dr.animate([
      { transform: "translate(-50%,-50%) translate(0,0) scale(.6)", opacity: 0.95 },
      { transform: `translate(-50%,-50%) translate(${f(dx * 0.6)}px,${f(up)}px) scale(1)`, opacity: 0.9, offset: 0.45 },
      { transform: `translate(-50%,-50%) translate(${f(dx)}px,${f(up * 0.1)}px) scale(.5)`, opacity: 0 },
    ], { duration: 640 + k * 30, easing: "cubic-bezier(.25,.6,.45,1)" });
    a.finished.then(() => dr.remove(), () => dr.remove());
    setTimeout(() => dr.remove(), 1200);
  }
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
    <div class="${K}-wish ${K}-said">${esc(w.text)}</div>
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
  const st = c.st, water = item(st, "garden.pool.water"), door = item(st, "garden.birdhouse.door");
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
  let sh = null, kb = () => {}, stopRip = () => {}, timers = [], off = false, span = "y1", pick = null, cal = null, text = "";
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
    if (!calm()) card.animate([{ transform: "translateY(34px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.2,.7,.2,1)" });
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
    ta?.blur(); closeSheet("sink");
    drop(n - 1);
  }
  function drop(i) { // 第 i 枚：從水面上落下、水花、漣漪，然後躺在池底
    const floor = item(st, "garden.pool.floor"), lay = ov()?.querySelector(`.${K}-floor`);
    const [u, v] = coinAt(i), wp = water ? homo(water.quad)(u, v) : null;
    const put = () => {
      if (!here() || !lay || !floor) return;
      const h = coinHtml(i, st, ` ${K}-new`); if (!h) return;
      lay.querySelectorAll(`.${K}-coin`).length >= COIN_CAP && lay.querySelector(`.${K}-coin`)?.remove();
      lay.insertAdjacentHTML("beforeend", h);
    };
    if (calm() || !wp) { put(); return; }
    const k = root.clientWidth / W || 0.5, c0 = document.createElement("i");
    c0.className = `${K}-falling`; c0.style.left = `${f((wp[0] / W) * 100)}%`; c0.style.top = `${f((wp[1] / H) * 100)}%`; tap.append(c0);
    const a = c0.animate([{ transform: `translate(-50%,-50%) translateY(${f(-230 * k)}px) rotateX(0deg) scale(1.15)`, opacity: 0 },
      { transform: `translate(-50%,-50%) translateY(${f(-170 * k)}px) rotateX(40deg) scale(1.05)`, opacity: 1, offset: 0.2 },
      { transform: "translate(-50%,-50%) translateY(0) rotateX(70deg) scale(.7)", opacity: 1 }], { duration: 620, delay: 260, easing: "cubic-bezier(.5,0,.9,.6)", fill: "backwards" });
    const land = () => {
      c0.remove();
      if (!here()) return;
      splash(tap, wp, k * 2.2);
      const o = ov(); if (o) { stopRip(); stopRip = ripple(o, st, c, [u, v]); }
      later(put, 420);
    };
    a.finished.then(land, () => c0.remove());
  }

  // ——— 到期的願望：從池底慢慢浮上來，在水面打開成深色的籤（只在池前站；真的顯示出來才記成看過） ———
  let rising = null;
  function surface() {
    if (id !== POOL || busy() || sh || rising || document.hidden) return;
    const w = dueNow()[0];
    if (!w) return;
    rising = w.id;
    sh = sheet(root, riseHtml(w));
    sh.addEventListener("click", onSheet);
    const card = sh.querySelector(`.${K}-card`), floor = item(st, "garden.pool.floor");
    const seen = () => { if (sh && here() && !document.hidden && sh.contains(card)) { markSeen(w.id); sh.dataset.seen = w.id; } };
    if (calm() || !floor) { seen(); return; }
    // 起點：池底那一點（圖的像素 → 這張籤的座標）；籤先縮成一小片沉在那裡，慢慢浮起、變大、打開
    const k = root.clientWidth / W || 0.5, [u, v] = [0.5, 0.3], p = homo(floor.quad)(u, v), R = card.getBoundingClientRect(), B = root.getBoundingClientRect();
    const dx = p[0] * k - (R.left - B.left + R.width / 2), dy = p[1] * k - (R.top - B.top + R.height / 2);
    card.style.opacity = "0";
    const a = card.animate([
      { transform: `translate(${f(dx)}px,${f(dy)}px) scale(.08,.03)`, opacity: 0 },
      { transform: `translate(${f(dx)}px,${f(dy - 16 * k)}px) scale(.14,.08)`, opacity: 0.55, offset: 0.4 },
      { transform: `translate(${f(dx * 0.3)}px,${f(dy * 0.3)}px) scale(.55,.5)`, opacity: 0.9, offset: 0.7 },
      { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 2600, easing: "cubic-bezier(.3,.1,.3,1)" });
    later(() => { const o = ov(); if (o && water) { stopRip(); stopRip = ripple(o, st, c, [u, v], 2400); } }, 1000);
    a.finished.then(() => { card.style.opacity = ""; seen(); }, () => { card.style.opacity = ""; });
  }
  function keep() { // 收好：沉回去；還有到期的，過一下再浮下一則
    const was = sh?.dataset.seen;
    closeSheet("sink"); rising = null;
    if (was) later(surface, 1400);
  }
  const onDue = () => later(surface, 300); // 驗收台「到期」
  addEventListener("garten:due", onDue);
  const onVis = () => { if (!document.hidden) later(surface, 900); else { stopRip(); } };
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
    stopRip(); mo.disconnect(); kb();
    removeEventListener("garten:due", onDue); document.removeEventListener("visibilitychange", onVis);
    root.removeEventListener("click", onHot, true); tap.removeEventListener("click", onTap);
    tap.remove(); sh?.remove(); sh = null;
  }
  return undo;
}
