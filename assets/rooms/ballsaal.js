// 棕櫚溫室 Palmenhaus（宮殿穿堂 10 號房，派工 10 的檔名 ballsaal；三、12，2026-12-09，編輯部自訂）。
// 三、6 蓋了房間；三、12 粗版曾讓生靈住在棲位上，社長 12-09 22:5x 改：溫室不住生靈（拿掉住客、作息、躲雨、溜出），
// 池邊點水池開圖鑑（原話在接力單「依據」）。兩站：ballsaal.axis（門檻，#/ballsaal）、ballsaal.pool（池邊，#/ballsaal/pool）。
// 這個模組加的：
//   overlay（帶 data-d）：博物桌上的蛋、穹頂下緣一排燈（套組：收齊一套亮一盞）、往花園那扇門兩側的銅章（套組：收齊一套多一枚）、
//     池邊站噴泉台座上的族印（一族收齊多一枚）。
//   wire：池邊站點池水 → 圖鑑（#/bailing/book；圖鑑的關閉鈕照 app.js 交的「從哪裡來」回到池邊）。
// 資料一律經 assets/bailing/game.js（G.house；規則在 world.js）。不靜態 import：
//   跟 lens.js 一樣在 wire 時 import("../bailing/game.js")，跟觀測鏡、圖鑑拿到的是同一份（同一個網址），存檔才不會兩份互蓋。
// overlay 是同步的：畫上一次 wire 算好的那一份（SNAP）；第一次走進來沒有，wire 算好再補上、淡進來。
// 只動 transform 與 opacity；不用 filter、blend mode。
import { esc } from "../util.js";
import { calm } from "../motion.js";

if (typeof document !== "undefined" && !document.querySelector('link[data-room="ballsaal"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("./ballsaal.css", import.meta.url).href; l.dataset.room = "ballsaal"; document.head.append(l);
}

const K = "pl-ballsaal";
const AXIS = "ballsaal.axis", POOL = "ballsaal.pool";
const W = 804, H = 1748, SAFE = [24, 130, 780, 1560], TAP_Y = 1404; // 熱區在 CSS y 702 以上（播放列＋home 條）
const f = (n) => (Math.round(n * 100) / 100).toString();
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const pc = ([x0, y0, x1, y1]) => `left:${f((x0 / W) * 100)}%;top:${f((y0 / H) * 100)}%;width:${f(((x1 - x0) / W) * 100)}%;height:${f(((y1 - y0) / H) * 100)}%`;
const item = (st, id) => (st?.items || []).find((a) => a.id === id && a.quad) || null;

// ═══════════ 載入（動態 import，整個 app 一份） ═══════════
let G = null, LOAD = null;
function load() {
  return (LOAD ||= import("../bailing/game.js").then(async (g) => { await g.ready(); G = g; return true; }));
}
let SNAP = null; // 上一次算好的 { key, house }

// ═══════════ 蛋、燈、銅章、族印（粗版的位置；圖是這裡畫的向量，不是種類表的圖） ═══════════
const eggCls = (crack) => (crack ? `${K}-egg ${K}-crack` : `${K}-egg`);
const lampCls = (done, night) => (done ? (night ? `${K}-lamp ${K}-on ${K}-glow` : `${K}-lamp ${K}-on`) : `${K}-lamp`);
const EGG = `<svg viewBox="0 0 40 52" aria-hidden="true"><defs><radialGradient id="ballsaal-eg" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fbf4e2"/><stop offset=".6" stop-color="#e7d6b2"/><stop offset="1" stop-color="#b59a6c"/></radialGradient></defs>`
  + `<path d="M20 2C9 2 3 20 3 32c0 11 8 18 17 18s17-7 17-18C37 20 31 2 20 2z" fill="url(#ballsaal-eg)" stroke="#5b4527" stroke-width="1.1"/>`
  + `<g fill="#7a5a33" opacity=".75"><circle cx="14" cy="18" r="1.4"/><circle cx="24" cy="13" r="1"/><circle cx="27" cy="26" r="1.6"/><circle cx="12" cy="31" r="1.1"/><circle cx="21" cy="38" r="1.3"/><circle cx="30" cy="36" r=".9"/></g>`
  + `<g stroke="#5b4527" stroke-width=".5" opacity=".45" fill="none"><path d="M30 14c3 5 4 11 4 17"/><path d="M32 22c1 4 1.6 8 1.4 12"/><path d="M27 40c2-2 4-5 5-8"/></g></svg>`;
function eggsHtml(st, eggs) {
  const desk = item(st, "ballsaal.desk");
  if (!desk || !eggs.length) return "";
  const [x0, y0, x1] = bb(desk.quad), w = x1 - x0, e = Math.max(12, w * 0.16);
  let s = "";
  eggs.slice(0, 3).forEach((g, i) => {
    const cx = x0 + w * (0.22 + i * 0.13), crack = g.n >= g.need - 1; // 下一次遭遇就孵：殼上一道裂
    s += `<i class="${eggCls(crack)} ${K}-it" data-d="${desk.d || ""}" style="left:${f(cx - e / 2)}px;top:${f(y0 - e * 1.24)}px;width:${f(e)}px;height:${f(e * 1.3)}px">${EGG}</i>`;
  });
  return `<i class="${K}-nest ${K}-it" data-d="${desk.d || ""}" style="left:${f(x0 + w * 0.12)}px;top:${f(y0 - e * 0.32)}px;width:${f(w * 0.44)}px;height:${f(e * 0.5)}px"></i>` + s;
}
// 穹頂下緣那一排金飾底下（門檻站，約 14 m）：8 盞燈＝8 套組；收齊的亮
const LAMPS = { y: 742, x0: 338, x1: 612, d: 14.6 };
function lampsHtml(sets, mix) {
  const n = sets.length; if (!n) return "";
  const night = mix && /dusk|night|golden/.test(`${mix.a} ${mix.b}`);
  let s = "";
  sets.forEach((x, i) => {
    const cx = LAMPS.x0 + ((LAMPS.x1 - LAMPS.x0) * i) / Math.max(1, n - 1);
    s += `<i class="${lampCls(x.done,night)} ${K}-it" data-d="${LAMPS.d}" data-set="${esc(x.id)}" style="left:${f(cx - 7)}px;top:${f(LAMPS.y)}px"><i></i></i>`;
  });
  return s;
}
// 往花園那扇門（door9）兩側的門框：收齊一套多一枚銅章（左四、右四，由上往下）
function medalsHtml(st, sets) {
  const op = (st?.hot || []).find((h) => h.id === "door9.opening"), pl = (st?.plaques || []).find((p) => /door9/.test(p.id || "")) || null;
  if (!op) return "";
  const [x0, y0, x1, y1] = bb(op.quad), d = pl?.d || 14.3, r = Math.max(6, (x1 - x0) * 0.055), done = sets.filter((x) => x.done);
  let s = "";
  done.slice(0, 8).forEach((x, i) => {
    const left = i % 2 === 0, row = Math.floor(i / 2), cx = left ? x0 - r * 1.5 : x1 + r * 1.5, cy = y0 + (y1 - y0) * (0.14 + row * 0.13);
    s += `<i class="${K}-medal ${K}-it" data-d="${d}" data-set="${esc(x.id)}" style="left:${f(cx - r)}px;top:${f(cy - r)}px;width:${f(2 * r)}px;height:${f(2 * r)}px"></i>`;
  });
  return s;
}
// 池邊站：噴泉台座正面（約 5.5 m）一排族印，一族收齊多一枚
const SEALS = { y: 1222, x0: 336, x1: 470, d: 5.6, r: 15 };
const SEAL_ORDER = ["pluvia", "avis", "lumina", "flora", "astra", "aula"];
function sealsHtml(seals) {
  let s = "";
  SEAL_ORDER.forEach((fam, i) => {
    const x = seals.find((z) => z.family === fam);
    if (!x || !x.done) return;
    const cx = SEALS.x0 + ((SEALS.x1 - SEALS.x0) * i) / 5;
    s += `<i class="${K}-seal ${K}-seal-${fam} ${K}-it" data-d="${SEALS.d}" title="${esc(x.zh)}" style="left:${f(cx - SEALS.r)}px;top:${f(SEALS.y - SEALS.r)}px;width:${f(2 * SEALS.r)}px;height:${f(2 * SEALS.r)}px"></i>`;
  });
  return s;
}

function houseHtml(id, st, mix) {
  if (!SNAP) return "";
  const h = SNAP.house;
  let s = eggsHtml(st, h.eggs);
  if (id === AXIS) s += lampsHtml(h.sets, mix) + medalsHtml(st, h.sets);
  if (id === POOL) s += sealsHtml(h.seals);
  return s.replace(/\bpl-ballsaal-it"/g, `pl-ballsaal-it" data-snap="${esc(SNAP.key)}"`);
}
export function overlay(id, d, c) {
  if (id !== AXIS && id !== POOL) return "";
  return houseHtml(id, c.st, c.mix);
}

// ═══════════ 算一次（wire 時） ═══════════
async function refresh() {
  await load();
  const house = G.house();
  const key = `${house.eggs.map((e) => `${e.n}/${e.need}`).join(".")}|${house.sets.filter((x) => x.done).map((x) => x.id).join(".")}|${house.seals.filter((x) => x.done).map((x) => x.family).join(".")}`;
  SNAP = { key, house };
  return SNAP;
}
// 把 .pl-ov 裡的那一份換成新的；新的淡進來。每一件都是 .pl-ov 的直接子元素，引擎走路時照各自的 data-d 搬（enfilade.js fasten）
function paintHouse(root, id, c) {
  const ov = root.querySelector(".pl-st .pl-ov");
  if (!ov) return;
  const old = [...ov.querySelectorAll(`:scope > .${K}-it`)];
  if (old.length && old[0].dataset.snap === SNAP.key) return;
  const tmp = document.createElement("div"); tmp.innerHTML = houseHtml(id, c.st, c.mix);
  const nu = [...tmp.children];
  if (!nu.length && !old.length) return;
  for (const e of old) e.remove();
  const fresh = !old.length && !calm();
  for (const e of nu) { if (fresh) e.classList.add(`${K}-in`); ov.append(e); }
}

// ═══════════ 池水 → 圖鑑 ═══════════
// 點的範圍：兩個池緣錨點（ballsaal.perch.rim_n／rim_s）左右各放寬一點，上到池緣、下到熱區線
function poolRect(st) {
  const n = item(st, "ballsaal.perch.rim_n"), s = item(st, "ballsaal.perch.rim_s");
  if (!n || !s) return null;
  const [nx0, ny0] = bb(n.quad), [, sy0, sx1] = bb(s.quad);
  return [Math.max(SAFE[0], nx0 - 50), Math.max(SAFE[1], Math.min(ny0, sy0) + 10), Math.min(SAFE[2], sx1 + 50), TAP_Y];
}

export function wire(root, id, d, c) {
  if (id !== AXIS && id !== POOL) return null;
  let off = false;
  const here = () => !off && root.isConnected && root.dataset.at === id;
  let tap = null;
  if (id === POOL) {
    const rc = poolRect(c.st);
    if (rc) {
      tap = document.createElement("div"); tap.className = `${K}-tap`;
      tap.innerHTML = `<a class="${K}-pool" href="#/bailing/book" style="${pc(rc)}" aria-label="打開圖鑑"></a>`;
      tap.addEventListener("click", (e) => { if (root.classList.contains("moving")) e.preventDefault(); });
      root.querySelector(".pl-hot")?.after(tap);
    }
  }
  const update = async () => {
    try { await refresh(); } catch { return; }
    if (here()) paintHouse(root, id, c);
  };
  const onClock = () => { update(); };
  window.addEventListener("bl:clock", onClock);
  update();
  return () => { off = true; window.removeEventListener("bl:clock", onClock); tap?.remove(); };
}
