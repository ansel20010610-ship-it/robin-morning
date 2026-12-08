// 地圖室 Kartenzimmer (宮殿穿堂, 派工 08; 接力單 三、1, 2026-12-08). The owner, 12-08 20:28: 「地圖室我想要的是牆上有掛地圖地毯
// 地球儀可保留」; 20:3x 「地球儀正面保留即可」「我是說面對房間看得到地球儀 轉身可不必」 (the globe: seen from the front at the
// threshold); 21:33 「我是要轉身過去看到地圖掛毯 可以連到世界真有這個地方的搜集」; 21:40 picked 甲 (the end wall only the door);
// 21:48 the side words → 「地圖掛毯」; 21:57 the tapestry close look 甲 (gold knots woven where each 「地球上真有這種地方」 read is; the
// globe does not turn; tapping the globe opens it too).
// So: at the threshold (kartenzimmer.axis, the room's own route in suite.js) the floor globe at the left facing you, a brass telescope
// at the right window; a swipe turns left to the north wall (kartenzimmer.maps, its route in suite.js): two woven map tapestries (the
// two hemispheres; ASIA ORIENTALIS). Nothing read yet: the globe stands under a dust sheet (the station's ~drape pictures; the drawer
// "world" counts the places read, app.js drawEnfilade). The rest is the 三、1 window's own (編輯部自訂). All of it is rendered
// (共同底子/blender rooms/kartenzimmer.py); this module adds:
//   the close look of one tapestry (ROUTE below; app.js viewWorld draws it with mapsHtml／wireMaps): the cloth itself, a gold knot for
//     every place read, a tap on a knot gives its name, a second tap opens the piece; the two tapestries side by side, swiped (subview.js);
//   on the wall the same knots on both tapestries (overlay), and the taps: a tapestry → the engine's camera takes it in (enterSub, 二、1)
//     → its close look; at the threshold the globe → a step toward it (lift, below) → the close look of MAPPE-MONDE.
// The news-country page as it was has its own route (app.js viewWorld), from a 快訊's 「這則帶你去了」.
// 子畫面規格：畫出來、不算圖；明暗跟時段（--sv-dark 四周暗下來、--sv-warm 燈下暖黃）；可點的在 CSS y 702 以上；只動 transform、opacity。
// 掛毯的圖就是房間裡那兩幅的貼圖，金結的位置照同一套投影算（下面 pos），所以站上那兩幅的金結跟推近以後的這一頁是同一個位置。
import { esc } from "../util.js";
import { calm } from "../motion.js";
import { mountSub } from "../palace/subview.js";

if (typeof document !== "undefined" && !document.querySelector('link[data-room="kartenzimmer"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/kartenzimmer.css"; l.dataset.room = "kartenzimmer"; document.head.append(l);
}

// ═══════════ 掛毯近看（子畫面） ═══════════
const K = "pl-kartenzimmer";
export const SHEETS = ["world", "asia"];
const NAME = { world: "MAPPE-MONDE", asia: "ASIA ORIENTALIS" };
const CLOTH = { world: "world.c49c11bf.webp", asia: "asia.fb490903.webp" }; // kartenzimmer_tex.py 織的那兩幅（1200×2000），跟房間裡的同一張
const IMG = (w) => `assets/palace/kartenzimmer.maps~cloth/${CLOTH[w]}`;
const ROUTE = { world: "#/world/mappemonde", asia: "#/world/asia" }; // 子畫面：一幅一個網址
export const sheetOf = (hash) => Object.keys(ROUTE).find((w) => ROUTE[w] === hash) || null;
// 返回回點進來的那一站（三、2 複核）：北牆點掛毯 → #/world/maps；門檻點地球儀 → #/world。subview.js 只在返回後的網址＝back 時才把這一頁
// 交給引擎淡掉（不然頁面當場消失）；原本一律寫 #/world，從北牆點進來的返回接不上。記在這一筆的 history.state，點進文章再回來也記得；冷開回北牆。
const BACK_AXIS = "#/world", BACK_MAPS = "#/world/maps";
let from = null; // wire 的點擊寫：剛剛是從哪一站點進來
const backOf = () => { const k = history.state?.kartenzimmerBack; return k === BACK_AXIS || k === BACK_MAPS ? k : from === "axis" ? BACK_AXIS : BACK_MAPS; };

// ——— 位置：貼圖上的百分比（kartenzimmer_tex.py 的 mappemonde_v／asia，再照 woven 等比縮進 110 px 花邊）———
const TW = 1200, TH = 2000, BAND = 110;
const KW = Math.floor(TW * Math.min((TW - 2 * BAND) / TW, (TH - 2 * BAND) / TH)), KH = Math.floor(TH * Math.min((TW - 2 * BAND) / TW, (TH - 2 * BAND) / TH));
const OX = Math.floor((TW - KW) / 2), OY = Math.floor((TH - KH) / 2);
const woven = (x, y) => [((OX + (x * KW) / TW) / TW) * 100, ((OY + (y * KH) / TH) / TH) * 100];
function world(lat, lon) { // 兩個半球上下疊（東半球在上），赤道面立體投影，半徑 420
  const R = 420, east = lon >= 0, lon0 = east ? 90 : -90, cy = east ? 290 + R : 290 + 3 * R + 70;
  const l = ((lon - lon0) * Math.PI) / 180, p = (lat * Math.PI) / 180, k = 1 / (1 + Math.cos(p) * Math.cos(l));
  return woven(TW / 2 - R - 1 + R + 1 + R * k * Math.cos(p) * Math.sin(l), cy - R - 1 + R + 1 - R * k * Math.sin(p));
}
const AS = (() => { const lo0 = 88, lo1 = 148, la0 = -12, la1 = 62, mx0 = 70, mx1 = TW - 70, my0 = 250, my1 = TH - 80;
  const s = Math.min((mx1 - mx0) / (lo1 - lo0), (my1 - my0) / (la1 - la0));
  return { s, cx0: (mx0 + mx1) / 2 - ((lo0 + lo1) / 2) * s, cy0: (my0 + my1) / 2 + ((la0 + la1) / 2) * s, mx0, mx1, my0, my1 }; })();
function asia(lat, lon) { // 東亞：等距圓柱，只有圖框裡的才繡
  const x = AS.cx0 + lon * AS.s, y = AS.cy0 - lat * AS.s;
  return x < AS.mx0 + 8 || x > AS.mx1 - 8 || y < AS.my0 + 8 || y > AS.my1 - 8 ? null : woven(x, y);
}
export const pos = (w, sp) => (w === "asia" ? asia(sp.lat, sp.lon) : world(sp.lat, sp.lon));
const f = (n) => (Math.round(n * 100) / 100).toString();

// 讀過的「地球上真有這種地方」：[{ date, title, spot }]，新的在前（app.js 給 publishedIssues 與 readSet）
export function spotsRead(issues, read) {
  const out = [];
  for (const i of issues) for (const a of i.articles || [])
    if (a.column === "geography" && a.spot && Number.isFinite(a.spot.lat) && Number.isFinite(a.spot.lon) && read.has(`${i.date}/geography`)) out.push({ date: i.date, title: a.title || "", spot: a.spot });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

// 金結（房間站上那兩幅也用這個：kartenzimmer.js 把這一層用 quadMatrix 貼到掛毯的四個角）
export function knotsHtml(w, list, { tags = false } = {}) {
  return list.map((e, i) => { const p = pos(w, e.spot); return p ? `<i class="${K}-knot" data-i="${i}" style="left:${f(p[0])}%;top:${f(p[1])}%"${tags ? ` role="button" tabindex="0" aria-label="${esc(e.spot.name || "")}"` : ""}></i>` : ""; }).join("");
}

const md = (d) => `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8, 10))} 日`;
function sheetHtml(w, list) {
  const n = list.filter((e) => pos(w, e.spot)).length;
  return `<div class="${K}-sheet" data-w="${w}"><i class="${K}-rod" aria-hidden="true"></i>
    <div class="${K}-hang"><div class="${K}-cloth"><img src="${IMG(w)}" alt="" draggable="false" decoding="async">${knotsHtml(w, list, { tags: true })}</div>
    <p class="${K}-foot"><b>${NAME[w]}</b><span>${list.length ? (n ? `繡上 ${n} 處` : "這一幅還沒有") : "讀完一篇〈地球上真有這種地方〉，就在這裡繡上一處"}</span></p></div></div>`;
}

const dotOn = (i, at) => (i === at ? `${K}-on` : ""); // 換幅小圓點：現在這一幅
export function mapsHtml(which, list) {
  const kept = Number(history.state?.kartenzimmerSheet), at = Number.isInteger(kept) && SHEETS[kept] ? kept : Math.max(0, SHEETS.indexOf(which));
  return `<section class="${K}-tp" aria-label="地圖掛毯"><i class="${K}-dark" aria-hidden="true"></i>
    <div class="${K}-track">${SHEETS.map((w) => sheetHtml(w, list)).join("")}</div>
    <i class="${K}-warm" aria-hidden="true"></i>
    <nav class="${K}-dots">${SHEETS.map((w, i) => `<button type="button" data-sv-turn="${i ? 1 : -1}" class="${dotOn(i,at)}" aria-label="${NAME[w]}"></button>`).join("")}</nav>
    <a class="sc-back" data-sv-back href="${backOf()}" aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a></section>`;
}

export function wireMaps(root, which, list) {
  const track = root.querySelector(`.${K}-track`), sheets = [...root.querySelectorAll(`.${K}-sheet`)], dots = [...root.querySelectorAll(`.${K}-dots button`)];
  const kept = Number(history.state?.kartenzimmerSheet); // 換過幅又點進文章、再返回：回到剛剛那一幅（網址不跟著換：同一頁裡翻看）
  let at = Number.isInteger(kept) && SHEETS[kept] ? kept : Math.max(0, SHEETS.indexOf(which)), tag = null;
  const back = backOf(); from = null;
  try { history.replaceState({ ...(history.state || {}), kartenzimmerBack: back }, ""); } catch {}
  const place = (x, ms = 0) => { track.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.2,1)` : "none"; track.style.transform = `translateX(${f(-x * 100)}%)`; };
  place(at);
  const close = () => { tag?.remove(); tag = null; root.querySelectorAll(`.${K}-knot.${K}-on`).forEach((k) => k.classList.remove(`${K}-on`)); };
  const open = (k) => {
    close();
    const e = list[Number(k.dataset.i)]; if (!e) return;
    k.classList.add(`${K}-on`);
    const t = document.createElement("a");
    t.className = `${K}-tag`; t.href = `#/a/${e.date}/geography`;
    t.style.left = k.style.left; t.style.top = k.style.top;
    if (parseFloat(k.style.top) < 22) t.classList.add(`${K}-below`);
    t.innerHTML = `<b>${esc(e.spot.name || e.title)}</b><i>${md(e.date)}讀過　開這一篇 ›</i>`;
    k.parentElement.append(t); tag = t;
  };
  const onTap = (ev) => {
    const k = ev.target.closest(`.${K}-knot`);
    if (k) { ev.preventDefault(); if (k.classList.contains(`${K}-on`)) close(); else open(k); return; }
    if (!ev.target.closest(`.${K}-tag`)) close();
  };
  root.addEventListener("click", onTap);
  const stop = mountSub(root, {
    back,
    pages: {
      n: SHEETS.length, at,
      drag(p) { close(); place(at - p); },
      settle(i, dir, how) {
        const ms = calm() ? 0 : how?.ms || 320;
        place(i, ms);
        return new Promise((res) => setTimeout(() => {
          at = i; track.style.transition = "none";
          dots.forEach((d, k) => d.classList.toggle(`${K}-on`, k === at));
          if (dir) try { history.replaceState({ ...(history.state || {}), kartenzimmerSheet: at }, ""); } catch {} // 網址不換（換幅是在同一頁裡翻看）
          res();
        }, ms));
      },
    },
  });
  return () => { root.removeEventListener("click", onTap); close(); stop(); }; // 圖不拿掉：返回時這一頁還在淡出、拉回（拿掉就剩金結浮在空框上，12-08 23:2x 看到）
}

if (typeof document !== "undefined" && !document.querySelector(`style[data-room="${K}-maps"]`)) {
  const st = document.createElement("style"); st.dataset.room = `${K}-maps`;
  st.textContent = `
.${K}-tp { position: relative; height: calc(100svh - var(--nav-h, 58px) - var(--dock-h, 0px) - env(safe-area-inset-bottom)); overflow: hidden; touch-action: pan-y;
  background: radial-gradient(120% 70% at 50% 35%, #d8b77a 0%, #9c7a45 55%, #4a3620 100%); color: #2b2119; }
.${K}-track { position: absolute; inset: 0; z-index: 1; display: flex; will-change: transform; }
.${K}-sheet { position: relative; flex: 0 0 100%; height: 100%; }
.${K}-rod { position: absolute; left: 8px; right: 8px; top: 58px; height: 9px; border-radius: 5px; background: linear-gradient(#f6dc93, #b88a33 60%, #6d4f1c); box-shadow: 0 3px 6px rgba(0,0,0,.4); z-index: 2; }
.${K}-hang { position: absolute; left: 50%; top: 64px; width: min(358px, calc(100% - 44px)); transform: translateX(-50%); }
.${K}-cloth { position: relative; width: 100%; aspect-ratio: 1200 / 2000; box-shadow: 0 10px 22px rgba(40,20,0,.45); }
.${K}-cloth img { display: block; width: 100%; height: 100%; }
.${K}-cloth::before { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none; background: radial-gradient(90% 70% at 50% 42%, rgba(20,10,4,.12), rgba(20,10,4,.45)); opacity: var(--sv-dark, 0); }
.${K}-cloth::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(0,0,0,.10), rgba(255,240,200,.06) 30%, rgba(0,0,0,.05) 55%, rgba(255,240,200,.05) 75%, rgba(0,0,0,.12)); }
.${K}-knot { position: absolute; width: 3.6%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; z-index: 3;
  background: radial-gradient(circle at 35% 30%, #fff6cf 0 18%, #f1c75a 30%, #a7721b 75%, #5b3a0a 100%); box-shadow: 0 1px 2px rgba(0,0,0,.6), 0 0 0 1.5px rgba(60,30,0,.35); }
.${K}-tp .${K}-knot { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.${K}-tp .${K}-knot::before { content: ""; position: absolute; inset: -11px; border-radius: 50%; }
.${K}-knot.${K}-on { transform: translate(-50%, -50%) scale(1.3); box-shadow: 0 0 0 3px rgba(255,230,150,.55), 0 1px 3px rgba(0,0,0,.6); }
.${K}-tag { position: absolute; z-index: 4; transform: translate(-50%, calc(-100% - 14px)); background: #f4e7c6; border: 1px solid #a97c2c; border-radius: 3px; padding: 6px 10px 7px;
  white-space: nowrap; box-shadow: 0 3px 8px rgba(0,0,0,.35); text-align: center; color: #2b2119; text-decoration: none; }
.${K}-tag.${K}-below { transform: translate(-50%, 14px); }
.${K}-tag b { display: block; font: 600 15px/1.2 var(--serif, "Noto Serif TC", serif); letter-spacing: .08em; }
.${K}-tag i { display: block; font-style: normal; font-size: 11px; color: #6b5636; margin-top: 3px; }
.${K}-foot { margin: 12px 0 0; text-align: center; color: #3a2814; color: color-mix(in srgb, #ecd9a4 calc(var(--sv-dark, 0) * 100%), #3a2814); }
.${K}-foot b { display: block; font: 500 15px/1 "Cormorant SC", "Cormorant Garamond", Georgia, serif; letter-spacing: .24em; }
.${K}-foot span { display: block; font-size: 12px; margin-top: 7px; opacity: .85; letter-spacing: .06em; }
.${K}-dots { position: absolute; left: 0; right: 0; top: 26px; display: flex; justify-content: center; gap: 10px; z-index: 5; }
.${K}-dots button { width: 7px; height: 7px; padding: 0; border: 0; border-radius: 50%; background: rgba(60,40,15,.35); background: color-mix(in srgb, rgba(236,217,164,.35) calc(var(--sv-dark, 0) * 100%), rgba(60,40,15,.35)); }
.${K}-dots button.${K}-on { background: #6d4f1c; background: color-mix(in srgb, #ecd9a4 calc(var(--sv-dark, 0) * 100%), #6d4f1c); }
.${K}-dark { position: absolute; inset: 0; z-index: 0; pointer-events: none; background: radial-gradient(75% 55% at 50% 40%, rgba(20,10,4,0) 40%, rgba(20,10,4,.78)); opacity: var(--sv-dark, 0); }
.${K}-warm { position: absolute; inset: 0; z-index: 6; pointer-events: none; background: radial-gradient(70% 50% at 50% 38%, rgba(255,190,100,.20), rgba(255,170,80,.05) 70%); opacity: var(--sv-warm, 0); }
.${K}-tp .sc-back { z-index: 7; color: #f0dca6; }
`;
  document.head.append(st);
}

// ═══════════ 房間站上：金結與點擊 ═══════════
const AXIS = "kartenzimmer.axis", MAPS = "kartenzimmer.maps";
const SAFE = [24, 130, 780, 1560]; // camera.SAFE
const item = (st, id) => (st?.items || []).find((a) => a.id === id) || null;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
const pc = ([x0, y0, x1, y1]) => `left:${f((x0 / 804) * 100)}%;top:${f((y0 / 1748) * 100)}%;width:${f(((x1 - x0) / 804) * 100)}%;height:${f(((y1 - y0) / 1748) * 100)}%`;

// ——— the knots on the wall: the same layer as the close look (1200 × 2000, the tapestry's own texture), set on the cloth's four corners ———
export function overlay(id, d, c) {
  if (id !== MAPS || !(d.spots || []).length) return "";
  return SHEETS.map((w) => {
    const an = item(c.st, `kartenzimmer.tap_${w}`);
    return an ? `<div class="pl-kartenzimmer-knots" data-w="${w}" style="--l:${f(c.lit(an, c.mix))};transform:${c.quadMatrix(1200, 2000, an.quad)}" aria-hidden="true">${knotsHtml(w, d.spots)}</div>` : "";
  }).join("");
}

// ——— a tap on a tapestry: the engine's camera takes it in (enterSub; 二、1, as 書房's 劃線本). Without the engine's (an older one): the page opens at once ———
const enter = (c, spec) => (c.enterSub ? c.enterSub(spec) : ((location.hash = spec.href), Promise.resolve("cut")));

// ——— a tap on the globe: a step toward it, then its close look (as kupferstich.js does for the portfolio; the rough version 21:50 「ok」).
// Not the engine's push: the globe stands at the picture's left edge, and a camera moved in on it shows what the still never saw (the
// streaks at the doorway and under the stand, 12-08 23:2x). Moving in on it needs rendered push keyframes (as 前廳's letter rack, 二、5). ———
const LIFT_MS = 380, LIFT_K = 1.45;
function lift(root, [px, py], href) {
  const s = root.querySelector(".pl-st"), from = location.hash;
  if (!s || calm()) { location.hash = href; return null; }
  root.classList.add("moving");
  s.style.transformOrigin = `${f(px)}px ${f(py)}px`;
  const a = s.animate([{ transform: "scale(1)" }, { transform: `scale(${LIFT_K})` }], { duration: LIFT_MS, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
  let done = false, timer = 0;
  const end = () => { done = true; clearTimeout(timer); removeEventListener("hashchange", stop); };
  const undo = () => { a.cancel(); s.style.transformOrigin = ""; };
  function stop() {
    if (done) return;
    end(); undo();
    if (root.dataset.at === AXIS) root.classList.remove("moving");
  }
  function go() {
    if (done) return;
    if (!(root.isConnected && root.dataset.at === AXIS && location.hash === from)) { stop(); return; }
    end();
    location.hash = href;
    setTimeout(() => { if (root.isConnected && root.dataset.at === AXIS) { undo(); root.classList.remove("moving"); } }, 1500);
  }
  addEventListener("hashchange", stop);
  timer = setTimeout(go, LIFT_MS + 250);
  a.finished.then(go, () => {});
  return stop;
}

export function wire(root, id, d, c) {
  if (id !== AXIS && id !== MAPS) return null;
  const st = c.st, n = (d.spots || []).length;
  const targets = id === AXIS
    ? [["kartenzimmer.globe", ROUTE.world, n ? `地球儀：掛毯上繡了 ${n} 處，走近看` : "地球儀：還沒出發，看地圖掛毯"]]
    : SHEETS.map((w) => [`kartenzimmer.tap_${w}`, ROUTE[w], `地圖掛毯 ${w === "world" ? "MAPPE-MONDE" : "ASIA ORIENTALIS"}，走近看`]);
  const taps = document.createElement("div"); taps.className = "pl-kartenzimmer-tap";
  taps.innerHTML = targets.map(([it, href, label]) => { const a = item(st, it); return a ? `<a href="${href}" data-it="${it}" style="${pc(inSafe(bb(a.quad).map((v, i) => v + (i < 2 ? -10 : 10))))}" aria-label="${esc(label)}"></a>` : ""; }).join("");
  let stopLift = null;
  const onTap = (e) => {
    const a = e.target.closest("a[data-it]"); if (!a) return;
    e.preventDefault();
    if (root.classList.contains("moving") || !root.isConnected) return;
    if (a.dataset.it === "kartenzimmer.globe") {
      const g = item(st, "kartenzimmer.globe"), r = inSafe(bb(g.quad)), b = root.getBoundingClientRect(), k = b.width / 804;
      const p = e.detail && k > 0 ? [(e.clientX - b.left) / k, (e.clientY - b.top) / k] : null;
      const inside = p && p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3];
      from = "axis";
      stopLift = lift(root, inside ? p : [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], a.getAttribute("href"));
      return;
    }
    from = "maps";
    enter(c, { href: a.getAttribute("href"), item: a.dataset.it });
  };
  taps.addEventListener("click", onTap);
  root.querySelector(".pl-hot")?.after(taps);
  // the hour: the knots follow the station's two pictures (as the brass of 05／07 does)
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const [a, b] = ims(), k = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const mix = { a: k(a) || c.mix.a, b: k(b) || c.mix.b, t: Number(b?.style.opacity || 0) };
    root.querySelectorAll(".pl-st .pl-kartenzimmer-knots").forEach((el) => { const an = item(st, `kartenzimmer.tap_${el.dataset.w}`); if (an) el.style.setProperty("--l", f(c.lit(an, mix))); });
  };
  const mo = new MutationObserver(sync);
  if (id === MAPS) ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  let off = false;
  function undo() { if (off) return; off = true; stopLift?.(); mo.disconnect(); taps.removeEventListener("click", onTap); taps.remove(); }
  return undo;
}
