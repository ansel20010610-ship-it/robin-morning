// 棕櫚溫室 Palmenhaus（宮殿穿堂 10 號房，派工 10 的檔名 ballsaal；三、12 粗版，2026-12-09，編輯部自訂）。
// 三、6 蓋了房間與空的棲位（共同底子/blender rooms/ballsaal.py 的 ballsaal.perch.*）；這一格讓收到的生靈住進來。
// 兩站：ballsaal.axis（門檻，#/ballsaal）、ballsaal.pool（池邊，#/ballsaal/pool）。這個模組加的：
//   overlay（帶 data-d）：住在棲位上的生靈（醒著／睡著〔疊眼皮那一層〕／下雨躲進葉下〔只露上半〕，夜裡照錨點的光變暗）、
//     博物桌上的蛋、穹頂下緣一排燈（套組：收齊一套亮一盞）、往花園那扇門兩側的銅章（套組：收齊一套多一枚）、
//     池邊站噴泉台座上的族印（一族收齊多一枚）。
//   wire：點生靈 → 夥伴卡（帶牠隨行／不帶；最多三隻；看圖鑑）。
//   別的房間：strayHtml／strayWire（enfilade.js 每一站都叫）：今天溜出溫室的那一隻坐在牠那一間門檻站的門洞旁，點牠帶回。
// 資料一律經 assets/bailing/game.js（G.house／party／setParty／stray／strayBack；規則在 world.js）。不靜態 import：
//   跟 lens.js 一樣在 wire 時 import("../bailing/game.js")，跟觀測鏡、圖鑑拿到的是同一份（同一個網址），存檔才不會兩份互蓋。
// overlay 是同步的：畫上一次 wire 算好的那一份（SNAP）與已經抓過的圖（INFO）；第一次走進來沒有，wire 算好再補上、淡進來。
// 生靈多大：照片裡的真實大小在 10 公尺外只有幾個像素，粗版照棲位的錨點放大（BOX_K），大小給社長看。
// 只動 transform 與 opacity；不用 filter、blend mode。夜裡變暗＝疊一層用剪影當遮罩的暗色（-webkit-mask）。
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
let G = null, A = null, LOAD = null;
function load() {
  return (LOAD ||= Promise.all([import("../bailing/game.js"), import("../bailing/art.js")]).then(async ([g, a]) => { await g.ready(); G = g; A = a; return true; }));
}
const INFO = new Map(); // 種 id → art.js 的 info（抓過的）
async function infoOf(id) {
  if (INFO.has(id)) return INFO.get(id);
  const i = await A.artInfo(id).catch(() => null);
  if (i) INFO.set(id, i);
  return i;
}
let SNAP = null; // 上一次算好的 { date, slot, house, seats: { 棲位 id → 住民 } }

// ═══════════ 誰住哪個棲位 ═══════════
// species.json 的 perch（8 種）→ 三、6 蓋的棲位（共同底子/blender rooms/ballsaal.py：葉、池緣、銅架、花台；博物桌是 ballsaal.desk）
const GROUP = { 棕櫚: "leaf", 蕨叢: "leaf", 穹頂: "leaf", 水池: "rim", 銅架: "stand", 花盆: "ledge", 地面: "ledge", 博物桌: "desk" };
// 兩站共用一套棲位 id（池緣 rim_s 兩站都看得到）；順序＝先填哪一個（近的、看得清的先）
const SEATS = ["stand0", "rim_s", "rim_n", "stand1", "ledge2", "leaf4", "stand2", "leaf1", "ledge3", "leaf0", "desk"];
const seatGroup = (s) => (s === "desk" ? "desk" : s.replace(/\d+$/, "").replace(/_[ns]$/, ""));
const seatAnchor = (st, s) => item(st, s === "desk" ? "ballsaal.desk" : `ballsaal.perch.${s}`);
const SHOW_MAX = 6; // 同屏只露幾隻，保持留白（v0 第 10 節）；粗版先 6
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function assign(house) {
  const live = house.residents.filter((r) => !r.out);
  const order = [...live.filter((r) => r.party), ...live.filter((r) => !r.party).sort((a, b) => hash(house.date + a.id) - hash(house.date + b.id))];
  const free = new Set(SEATS), seats = {};
  let n = 0;
  for (const r of order) {
    if (n >= SHOW_MAX) break;
    const g = r.hidden ? "leaf" : GROUP[r.perch] || "ledge"; // 躲雨的鑽到葉下
    let s = SEATS.find((x) => free.has(x) && seatGroup(x) === g);
    if (!s && r.party && !r.hidden) s = SEATS.find((x) => free.has(x) && x !== "desk"); // 隨行的一定看得到
    if (!s) continue;
    free.delete(s); seats[s] = r; n++;
  }
  return seats;
}

// ═══════════ 畫一隻 ═══════════
// 生靈多大：照真實身長與棲位的距離（近大遠小，跟房間對得上），再統一放大 SCALE 倍（真的大小在 5～13 m 外只有幾個像素）；
// 太遠的夾到最小 MIN_PX（圖的像素，手機上約一半），太近的夾到 MAX_PX。粗版的倍數交給社長看。
const F_PX = 1003.2, SCALE = 2.4, MIN_PX = 46, MAX_PX = 130;
function creatureBox(an, info, len) {
  const [x0, y0, x1, y1] = bb(an.quad), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = an.d || 8;
  const [vw, vh] = info.viewBox, [bx0, by0, bx1, by1] = info.bbox || [0, 0, vw, vh];
  const want = Math.min(MAX_PX, Math.max(MIN_PX, (F_PX * ((len || 20) / 100) * SCALE) / d)), k = want / Math.max(1, bx1 - bx0);
  // 這隻的 bbox 底邊正中落在棲位正中
  return { x: cx - ((bx0 + bx1) / 2) * k, y: cy - by1 * k, w: vw * k, h: vh * k, k, foot: [cx, cy] };
}
function creatureHtml(st, s, r, mix, lit) {
  const an = seatAnchor(st, s), info = INFO.get(r.id);
  if (!an || !info) return "";
  const b = creatureBox(an, info, r.len);
  const el = A.artEl(info, { view: "plate", shiny: r.shiny || undefined, alt: r.zh });
  let lids = "";
  if (!r.awake && info.order && info.order.includes("lids")) { try { lids = `<img class="${K}-lids" src="${esc(A.layerUrl(info, "lids", { shiny: r.shiny || undefined }))}" alt="" decoding="async">`; } catch { lids = ""; } }
  const sil = (A.artSrcs(info, { view: "silhouette" }) || [])[0];
  const dk = Math.min(0.78, Math.max(0, 1 - lit(an, mix)) * 0.9 + (r.awake ? 0 : 0.18));
  const mask = sil ? `-webkit-mask-image:url('${esc(sil)}');mask-image:url('${esc(sil)}')` : "display:none";
  const cls = `${K}-cr${r.awake ? "" : ` ${K}-sleep`}${r.hidden ? ` ${K}-hide` : ""}${r.party ? ` ${K}-mate` : ""}`;
  return `<div class="${cls} ${K}-it" data-id="${esc(r.id)}" data-seat="${s}" data-d="${an.d || ""}" style="left:${f(b.x)}px;top:${f(b.y)}px;width:${f(b.w)}px;height:${f(b.h)}px" aria-hidden="true">${el.outerHTML}${lids}<i class="${K}-dk" style="opacity:${f(dk)};${mask}"></i></div>`;
}

// ═══════════ 蛋、燈、銅章、族印（粗版的位置；圖是這裡畫的向量，不是種類表的圖） ═══════════
const eggCls = (crack) => (crack ? `${K}-egg ${K}-crack` : `${K}-egg`);
const slotCls = (on) => (on ? `${K}-slot ${K}-filled` : `${K}-slot`);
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

function houseHtml(id, st, mix, lit) {
  if (!SNAP || !A) return "";
  const h = SNAP.house;
  let s = "";
  for (const seat of SEATS) { const r = SNAP.seats[seat]; if (r && seatAnchor(st, seat)) s += creatureHtml(st, seat, r, mix, lit); }
  s += eggsHtml(st, h.eggs);
  if (id === AXIS) s += lampsHtml(h.sets, mix) + medalsHtml(st, h.sets);
  if (id === POOL) s += sealsHtml(h.seals);
  return s.replace(/\bpl-ballsaal-it"/g, `pl-ballsaal-it" data-snap="${esc(SNAP.key)}"`);
}
export function overlay(id, d, c) {
  if (id !== AXIS && id !== POOL) return "";
  return houseHtml(id, c.st, c.mix, c.lit);
}

// ═══════════ 算一次（wire 時）：住民、棲位、要的圖都抓好 ═══════════
async function refresh() {
  await load();
  const house = G.house(), seats = assign(house);
  await Promise.all(Object.values(seats).map((r) => infoOf(r.id)));
  const key = `${house.date}|${house.slot}|${house.cat}|${Object.entries(seats).map(([s, r]) => `${s}:${r.id}:${r.awake ? 1 : 0}${r.hidden ? "h" : ""}${r.party ? "p" : ""}`).join(",")}|${house.eggs.map((e) => e.n).join(".")}|${house.sets.filter((x) => x.done).length}|${house.seals.filter((x) => x.done).length}`;
  SNAP = { key, date: house.date, slot: house.slot, house, seats };
  return SNAP;
}
// 把 .pl-ov 裡的那一份換成新的（圖先解碼完才換；新的淡進來）。每一件都是 .pl-ov 的直接子元素，引擎走路時照各自的 data-d 搬（enfilade.js fasten）
async function paintHouse(root, id, c) {
  const ov = root.querySelector(".pl-st .pl-ov");
  if (!ov) return;
  const old = [...ov.querySelectorAll(`:scope > .${K}-it`)];
  if (old.length && old[0].dataset.snap === SNAP.key) return;
  const tmp = document.createElement("div"); tmp.innerHTML = houseHtml(id, c.st, c.mix, c.lit);
  const nu = [...tmp.children];
  if (!nu.length && !old.length) return;
  const imgs = nu.flatMap((e) => [...e.querySelectorAll("img")]);
  await Promise.race([Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()))), new Promise((ok) => setTimeout(ok, 2500))]);
  if (!root.isConnected || root.dataset.at !== id) return;
  for (const e of ov.querySelectorAll(`:scope > .${K}-it`)) e.remove();
  const fresh = !old.length && !calm();
  for (const e of nu) { if (fresh) e.classList.add(`${K}-in`); ov.append(e); }
}

// ═══════════ 夥伴卡 ═══════════
const SKILL_LINE = (r) => (r.skillZh ? `${r.skillZh}：${r.skillText || ""}` : "");
function cardHtml(r, party, max) {
  const on = party.includes(r.id), full = !on && party.length >= max;
  const dots = Array.from({ length: max }, (_, i) => `<i class="${slotCls(i<party.length)}"></i>`).join("");
  const state = r.hidden ? "下雨了，牠躲在葉子底下。" : r.awake ? "" : "這個時辰牠在睡。";
  return `<div class="${K}-card" role="dialog" aria-label="${esc(r.zh)}">
    <div class="${K}-pic" data-id="${esc(r.id)}"></div>
    <div class="${K}-name">${esc(r.name || r.zh)}${r.name ? `<small>${esc(r.zh)}</small>` : ""}</div>
    ${state ? `<p class="${K}-state">${esc(state)}</p>` : ""}
    <p class="${K}-skill">${esc(SKILL_LINE(r))}</p>
    <div class="${K}-mates" aria-label="隨行">${dots}</div>
    <div class="${K}-acts">
      <button type="button" data-do="mate"${full ? " disabled" : ""}>${on ? "不帶牠了" : full ? "已經帶著三隻" : "帶牠隨行"}</button>
      <a href="#/bailing/book/${esc(r.id)}" data-do="book">翻圖鑑</a>
    </div>
    <button type="button" class="${K}-x" data-do="close" aria-label="收起">×</button>
  </div>`;
}

export function wire(root, id, d, c) {
  if (id !== AXIS && id !== POOL) return null;
  let off = false, sh = null;
  const here = () => !off && root.isConnected && root.dataset.at === id;
  const busy = () => root.classList.contains("moving") || !here();
  const tap = document.createElement("div"); tap.className = `${K}-tap`;
  root.querySelector(".pl-hot")?.after(tap);
  const drawTaps = () => {
    if (!SNAP) { tap.innerHTML = ""; return; }
    const links = [];
    for (const seat of SEATS) {
      const r = SNAP.seats[seat], an = seatAnchor(c.st, seat), info = r && INFO.get(r.id);
      if (!r || !an || !info) continue;
      const b = creatureBox(an, info, r.len), [bx0, by0, bx1, by1] = info.bbox;
      const rc = [Math.max(SAFE[0], b.x + bx0 * b.k - 10), Math.max(SAFE[1], b.y + by0 * b.k - 10), Math.min(SAFE[2], b.x + bx1 * b.k + 10), Math.min(TAP_Y, b.y + by1 * b.k + 10)];
      if (rc[3] - rc[1] < 30 || rc[2] - rc[0] < 30) continue;
      links.push(`<button type="button" class="${K}-who" data-id="${esc(r.id)}" style="${pc(rc)}" aria-label="${esc(r.zh)}"></button>`);
    }
    tap.innerHTML = links.join("");
  };
  const closeCard = () => { const s = sh; sh = null; if (!s) return; if (calm()) { s.remove(); return; } s.classList.add(`${K}-going`); setTimeout(() => s.remove(), 320); };
  const openCard = async (rid) => {
    if (busy() || sh || !SNAP) return;
    const r = SNAP.house.residents.find((x) => x.id === rid); if (!r) return;
    sh = document.createElement("div"); sh.className = `${K}-sheet`;
    const draw = () => { sh.innerHTML = cardHtml(r, G.party(), G.PARTY_MAX); const pic = sh.querySelector(`.${K}-pic`), info = INFO.get(r.id); if (pic && info) pic.append(A.artEl(info, { view: "plate", shiny: r.shiny || undefined, alt: r.zh })); };
    draw();
    for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"]) sh.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    sh.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]");
      if (!b) { if (e.target === sh) closeCard(); return; }
      if (b.dataset.do === "close") closeCard();
      else if (b.dataset.do === "book") closeCard();
      else if (b.dataset.do === "mate" && !b.disabled) {
        const p = G.party(), on = p.includes(r.id);
        G.setParty(on ? p.filter((x) => x !== r.id) : [...p, r.id]);
        r.party = !on;
        draw();
        update();
      }
    });
    root.append(sh);
  };
  tap.addEventListener("click", (e) => { const b = e.target.closest(`.${K}-who`); if (b) openCard(b.dataset.id); });
  const update = async () => {
    try { await refresh(); } catch { return; }
    if (!here()) return;
    await paintHouse(root, id, c);
    if (here()) drawTaps();
  };
  const onClock = () => { update(); };
  window.addEventListener("bl:clock", onClock);
  update();
  return () => { off = true; window.removeEventListener("bl:clock", onClock); tap.remove(); sh?.remove(); sh = null; };
}

// ═══════════ 溜出溫室：別的房間的門檻站（enfilade.js 每一站都叫這兩支） ═══════════
// 粗版的位置：那一間門檻站往下一間的門洞左下角，坐在地上（深度用門楣銅牌的 d）；許願池坐在池緣。完整版再一間一間挑譜架、畫框邊。
let STRAY = null; // { date, id, room, back }（上一次 wire 算的）
function strayBox(st, info) {
  if (st.room === "garten") {
    const rim = item(st, "garden.pool.rim"); if (!rim) return null;
    const [x0, y0, x1, y1] = bb(rim.quad), want = Math.max(60, (x1 - x0) * 3.2), k = want / Math.max(1, info.bbox[2] - info.bbox[0]);
    return { x: (x0 + x1) / 2 - ((info.bbox[0] + info.bbox[2]) / 2) * k, y: (y0 + y1) / 2 - info.bbox[3] * k, w: info.viewBox[0] * k, h: info.viewBox[1] * k, k, d: rim.d || "" };
  }
  const op = (st.hot || []).find((h) => /^door\d+\.opening$/.test(h.id || "")); if (!op) return null;
  const pl = (st.plaques || [])[0], [x0, y0, x1, y1] = bb(op.quad), want = Math.max(56, (y1 - y0) * 0.2), k = want / Math.max(1, info.bbox[2] - info.bbox[0]);
  const fx = x0 - want * 0.15, fy = y1 - 4;
  return { x: fx - ((info.bbox[0] + info.bbox[2]) / 2) * k, y: fy - info.bbox[3] * k, w: info.viewBox[0] * k, h: info.viewBox[1] * k, k, d: pl?.d || "" };
}
function strayEl(st, s) {
  const info = INFO.get(s.id); if (!info) return "";
  const b = strayBox(st, info); if (!b) return "";
  const el = A.artEl(info, { view: "plate", alt: s.zh });
  return `<div class="${K}-stray ${K}-sit" data-id="${esc(s.id)}" data-d="${b.d}" style="left:${f(b.x)}px;top:${f(b.y)}px;width:${f(b.w)}px;height:${f(b.h)}px" aria-hidden="true">${el.outerHTML}</div>`;
}
const strayHere = (id, st) => STRAY && !STRAY.back && st && st.room === STRAY.room && st.kind === "axis" && id === `${st.room}.axis`;
export function strayHtml(id, d, c) {
  if (!A || !strayHere(id, c.st)) return "";
  return strayEl(c.st, STRAY);
}
export function strayWire(root, id, d, c) {
  if (id === AXIS || id === POOL) return null;
  let off = false;
  const tap = document.createElement("div"); tap.className = `${K}-tap`;
  root.querySelector(".pl-hot")?.after(tap);
  const go = async () => {
    try { await load(); } catch { return; }
    const s = G.stray();
    STRAY = s;
    if (off || !s || s.back || !strayHere(id, c.st)) { tap.innerHTML = ""; return; }
    const info = await infoOf(s.id);
    if (off || !info || !root.isConnected || root.dataset.at !== id) return;
    const ov = root.querySelector(".pl-st .pl-ov");
    if (ov && !ov.querySelector(`.${K}-stray`)) {
      const t = document.createElement("div"); t.innerHTML = strayEl(c.st, s);
      const nu = t.firstElementChild;
      if (nu) { await Promise.all([...nu.querySelectorAll("img")].map((im) => (im.decode ? im.decode().catch(() => {}) : null))); if (off) return; if (!calm()) nu.classList.add(`${K}-in`); ov.append(nu); }
    }
    const b = strayBox(c.st, info); if (!b) return;
    const [bx0, by0, bx1, by1] = info.bbox;
    const rc = [Math.max(SAFE[0], b.x + bx0 * b.k - 14), Math.max(SAFE[1], b.y + by0 * b.k - 14), Math.min(SAFE[2], b.x + bx1 * b.k + 14), Math.min(TAP_Y, b.y + by1 * b.k + 14)];
    tap.innerHTML = `<button type="button" class="${K}-who" style="${pc(rc)}" aria-label="${esc(s.zh)}：帶牠回溫室"></button>`;
  };
  tap.addEventListener("click", (e) => {
    if (!e.target.closest(`.${K}-who`) || root.classList.contains("moving")) return;
    if (!G || !G.strayBack()) return;
    STRAY = G.stray();
    tap.innerHTML = "";
    const el = root.querySelector(`.pl-st .pl-ov .${K}-stray`);
    if (!el) return;
    if (calm()) { el.remove(); return; }
    el.classList.add(`${K}-home`);
    setTimeout(() => el.remove(), 700);
  });
  go();
  return () => { off = true; tap.remove(); };
}
