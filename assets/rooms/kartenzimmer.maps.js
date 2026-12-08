// 地圖室的掛毯近看（宮殿穿堂 派工 08；接力單 三、1）。社長 12-08 21:33「我是要轉身過去看到地圖掛毯 可以連到世界真有這個地方的搜集」，
// 21:57 樣張挑甲：點北牆的掛毯，鏡頭推近，整幅掛毯在眼前；每讀一篇「地球上真有這種地方」（geography 欄），就在那個地方繡一顆金結；
// 點金結跳出名字，再點一下開那一篇。兩幅（MAPPE-MONDE 東西半球、ASIA ORIENTALIS 東亞）左右滑換。地球儀不轉。
//
// 網址：#/world/maps/world、#/world/maps/asia（房間站是 #/world/maps；返回照 subview.js）。
// 掛毯的圖就是房間裡那兩幅的貼圖（共同底子/blender rooms/kartenzimmer_tex.py 織的，1200×2000），金結的位置照同一套投影算（下面 pos），
// 所以房間站上那兩幅的金結（kartenzimmer.js 疊在站圖上）跟推近以後的這一頁是同一個位置。
// 子畫面規格：畫出來、不算圖；明暗跟時段（--sv-dark 四周暗下來、--sv-warm 燈下暖黃），字不變；可點的在 CSS y 702 以上；只動 transform、opacity。
import { esc } from "../util.js";
import { calm } from "../motion.js";
import { mountSub } from "../palace/subview.js";

const K = "pl-kartenzimmer";
export const SHEETS = ["world", "asia"];
const NAME = { world: "MAPPE-MONDE", asia: "ASIA ORIENTALIS" };
const IMG = (w) => `assets/rooms/kartenzimmer/tap_${w}.webp`;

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

export function mapsHtml(which, list) {
  return `<section class="${K}-tp" aria-label="地圖掛毯"><i class="${K}-dark" aria-hidden="true"></i>
    <div class="${K}-track">${SHEETS.map((w) => sheetHtml(w, list)).join("")}</div>
    <i class="${K}-warm" aria-hidden="true"></i>
    <nav class="${K}-dots">${SHEETS.map((w, i) => `<button type="button" data-sv-turn="${i ? 1 : -1}" class="${w === which ? "on" : ""}" aria-label="${NAME[w]}"></button>`).join("")}</nav>
    <a class="sc-back" data-sv-back href="#/world/maps" aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a></section>`;
}

export function wireMaps(root, which, list) {
  const track = root.querySelector(`.${K}-track`), sheets = [...root.querySelectorAll(`.${K}-sheet`)], dots = [...root.querySelectorAll(`.${K}-dots button`)];
  let at = Math.max(0, SHEETS.indexOf(which)), tag = null;
  const place = (x, ms = 0) => { track.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.2,1)` : "none"; track.style.transform = `translateX(${f(-x * 100)}%)`; };
  place(at);
  const close = () => { tag?.remove(); tag = null; root.querySelectorAll(`.${K}-knot.on`).forEach((k) => k.classList.remove("on")); };
  const open = (k) => {
    close();
    const e = list[Number(k.dataset.i)]; if (!e) return;
    k.classList.add("on");
    const t = document.createElement("a");
    t.className = `${K}-tag`; t.href = `#/a/${e.date}/geography`;
    t.style.left = k.style.left; t.style.top = k.style.top;
    if (parseFloat(k.style.top) < 22) t.classList.add("below");
    t.innerHTML = `<b>${esc(e.spot.name || e.title)}</b><i>${md(e.date)}讀過　開這一篇 ›</i>`;
    k.parentElement.append(t); tag = t;
  };
  const onTap = (ev) => {
    const k = ev.target.closest(`.${K}-knot`);
    if (k) { ev.preventDefault(); if (k.classList.contains("on")) close(); else open(k); return; }
    if (!ev.target.closest(`.${K}-tag`)) close();
  };
  root.addEventListener("click", onTap);
  const stop = mountSub(root, {
    back: "#/world/maps",
    pages: {
      n: SHEETS.length, at,
      drag(p) { close(); place(at - p); },
      settle(i, dir, how) {
        const ms = calm() ? 0 : how?.ms || 320;
        place(i, ms);
        return new Promise((res) => setTimeout(() => {
          at = i; track.style.transition = "none";
          dots.forEach((d, k) => d.classList.toggle("on", k === at));
          if (dir) location.replace(`#/world/maps/${SHEETS[at]}`); // the address follows the tapestry, no new history entry
          res();
        }, ms));
      },
    },
  });
  return () => { root.removeEventListener("click", onTap); close(); for (const im of root.querySelectorAll("img")) im.removeAttribute("src"); stop(); };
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
.${K}-knot.on { transform: translate(-50%, -50%) scale(1.3); box-shadow: 0 0 0 3px rgba(255,230,150,.55), 0 1px 3px rgba(0,0,0,.6); }
.${K}-tag { position: absolute; z-index: 4; transform: translate(-50%, calc(-100% - 14px)); background: #f4e7c6; border: 1px solid #a97c2c; border-radius: 3px; padding: 6px 10px 7px;
  white-space: nowrap; box-shadow: 0 3px 8px rgba(0,0,0,.35); text-align: center; color: #2b2119; text-decoration: none; }
.${K}-tag.below { transform: translate(-50%, 14px); }
.${K}-tag b { display: block; font: 600 15px/1.2 var(--serif, "Noto Serif TC", serif); letter-spacing: .08em; }
.${K}-tag i { display: block; font-style: normal; font-size: 11px; color: #6b5636; margin-top: 3px; }
.${K}-foot { margin: 12px 0 0; text-align: center; color: #3a2814; color: color-mix(in srgb, #ecd9a4 calc(var(--sv-dark, 0) * 100%), #3a2814); }
.${K}-foot b { display: block; font: 500 15px/1 "Cormorant SC", "Cormorant Garamond", Georgia, serif; letter-spacing: .24em; }
.${K}-foot span { display: block; font-size: 12px; margin-top: 7px; opacity: .85; letter-spacing: .06em; }
.${K}-dots { position: absolute; left: 0; right: 0; top: 26px; display: flex; justify-content: center; gap: 10px; z-index: 5; }
.${K}-dots button { width: 7px; height: 7px; padding: 0; border: 0; border-radius: 50%; background: rgba(60,40,15,.35); background: color-mix(in srgb, rgba(236,217,164,.35) calc(var(--sv-dark, 0) * 100%), rgba(60,40,15,.35)); }
.${K}-dots button.on { background: #6d4f1c; background: color-mix(in srgb, #ecd9a4 calc(var(--sv-dark, 0) * 100%), #6d4f1c); }
.${K}-dark { position: absolute; inset: 0; z-index: 0; pointer-events: none; background: radial-gradient(75% 55% at 50% 40%, rgba(20,10,4,0) 40%, rgba(20,10,4,.78)); opacity: var(--sv-dark, 0); }
.${K}-warm { position: absolute; inset: 0; z-index: 6; pointer-events: none; background: radial-gradient(70% 50% at 50% 38%, rgba(255,190,100,.20), rgba(255,170,80,.05) 70%); opacity: var(--sv-warm, 0); }
.${K}-tp .sc-back { z-index: 7; color: #f0dca6; }
`;
  document.head.append(st);
}
