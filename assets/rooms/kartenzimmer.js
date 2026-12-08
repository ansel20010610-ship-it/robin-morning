// 地圖室 Kartenzimmer (宮殿穿堂, 派工 08; 接力單 三、1, 2026-12-08). The owner, 12-08 20:28: 「地圖室我想要的是牆上有掛地圖地毯
// 地球儀可保留」; 20:3x 「地球儀正面保留即可」「我是說面對房間看得到地球儀 轉身可不必」 (the globe: seen from the front at the
// threshold); 21:33 「我是要轉身過去看到地圖掛毯 可以連到世界真有這個地方的搜集」; 21:40 picked 甲 (the end wall only the door);
// 21:48 the side words → 「地圖掛毯」; 21:57 the tapestry close look 甲 (gold knots woven where each 「地球上真有這種地方」 read is; the
// globe does not turn).
// So: at the threshold (kartenzimmer.axis, #/world) the floor globe at the left facing you, a brass telescope at the right window;
// a swipe turns left to the north wall (kartenzimmer.maps, #/world/maps): two woven map tapestries (the two hemispheres; ASIA
// ORIENTALIS). Nothing read yet: the globe stands under a dust sheet (the station's ~drape pictures; the drawer "world" counts the
// places read, app.js drawEnfilade). The rest is the 三、1 window's own (編輯部自訂). All of it is rendered (共同底子/blender
// rooms/kartenzimmer.py); this module adds the gold knots on the two tapestries and the taps:
//   on the wall a tapestry → the engine's camera takes it in (enterSub, 二、1) → #/world/maps/<world|asia> (rooms/kartenzimmer.maps.js);
//   at the threshold the globe → the same close look of MAPPE-MONDE (甲: 「點它也開這一頁」).
// The page as it was (the news countries) is #/world/map, from a 快訊's 「這則帶你去了」.
import { esc } from "../util.js";
import { knotsHtml } from "./kartenzimmer.maps.js";

const AXIS = "kartenzimmer.axis", MAPS = "kartenzimmer.maps", SHEETS = ["world", "asia"];
const SAFE = [24, 130, 780, 1560]; // camera.SAFE
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st?.items || []).find((a) => a.id === id) || null;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
const pc = ([x0, y0, x1, y1]) => `left:${f((x0 / 804) * 100)}%;top:${f((y0 / 1748) * 100)}%;width:${f(((x1 - x0) / 804) * 100)}%;height:${f(((y1 - y0) / 1748) * 100)}%`;

if (typeof document !== "undefined" && !document.querySelector('link[data-room="kartenzimmer"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/kartenzimmer.css"; l.dataset.room = "kartenzimmer"; document.head.append(l);
}

// ——— the knots on the wall: the same layer as the close look (1200 × 2000, the tapestry's own texture), set on the cloth's four corners ———
export function overlay(id, d, c) {
  if (id !== MAPS || !(d.spots || []).length) return "";
  return SHEETS.map((w) => {
    const an = item(c.st, `kartenzimmer.tap_${w}`);
    return an ? `<div class="pl-kartenzimmer-knots" data-w="${w}" style="--l:${f(c.lit(an, c.mix))};transform:${c.quadMatrix(1200, 2000, an.quad)}" aria-hidden="true">${knotsHtml(w, d.spots)}</div>` : "";
  }).join("");
}

// ——— a tap: the engine's camera takes it in (enterSub; 二、1, as 書房's 劃線本). Without the engine's (an older one): the page opens at once ———
const enter = (c, spec) => (c.enterSub ? c.enterSub(spec) : ((location.hash = spec.href), Promise.resolve("cut")));

export function wire(root, id, d, c) {
  if (id !== AXIS && id !== MAPS) return null;
  const st = c.st, n = (d.spots || []).length;
  const targets = id === AXIS
    ? [["kartenzimmer.globe", "#/world/maps/world", n ? `地球儀：掛毯上繡了 ${n} 處，走近看` : "地球儀：還沒出發，看地圖掛毯"]]
    : SHEETS.map((w) => [`kartenzimmer.tap_${w}`, `#/world/maps/${w}`, `地圖掛毯 ${w === "world" ? "MAPPE-MONDE" : "ASIA ORIENTALIS"}，走近看`]);
  const taps = document.createElement("div"); taps.className = "pl-kartenzimmer-tap";
  taps.innerHTML = targets.map(([it, href, label]) => { const a = item(st, it); return a ? `<a href="${href}" data-it="${it}" style="${pc(inSafe(bb(a.quad).map((v, i) => v + (i < 2 ? -10 : 10))))}" aria-label="${esc(label)}"></a>` : ""; }).join("");
  const onTap = (e) => {
    const a = e.target.closest("a[data-it]"); if (!a) return;
    e.preventDefault();
    if (root.classList.contains("moving") || !root.isConnected) return;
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
  function undo() { if (off) return; off = true; mo.disconnect(); taps.removeEventListener("click", onTap); taps.remove(); }
  return undo;
}
