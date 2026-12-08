// 地圖室 Kartenzimmer (宮殿穿堂, 派工 08; 接力單 三、1, 2026-12-08). The owner, 12-08 20:2x: 「地圖室我想要的是牆上有掛地圖地毯
// 地球儀可保留」; 20:3x 「地球儀正面保留即可」「我是說面對房間看得到地球儀 轉身可不必」 (the globe: seen from the front at the
// threshold); 21:3x 「我是要轉身過去看到地圖掛毯 可以連到世界真有這個地方的搜集」; 21:40 picked 甲 (the end wall only the door); 21:48 the side words → 「地圖掛毯」.
// So: at the threshold (kartenzimmer.axis, #/world) the floor globe at the left facing you, a brass telescope at the right window;
// a swipe turns left to the north wall (kartenzimmer.maps, #/world/maps): two woven map tapestries (the two hemispheres;
// ASIA ORIENTALIS). The rest is the 三、1 window's own (編輯部自訂). All of it is rendered (共同底子/blender rooms/kartenzimmer.py);
// this module adds the tap on the globe.
//
// 粗版: position and composition only. Still to come: a tap on a tapestry opens the collection of 「地球上真有這種地方」 (the
// geography column; the integration line has no such column yet, so no page — its look goes to the owner as samples first);
// the places read as gold points on the globe (子畫面規格 4); the dust sheet of the empty room; the common way in (subview.js).
// Until then the globe opens the page as it was, #/world/map (#/world itself is now this room).
import { esc } from "../util.js";
import { calm } from "../motion.js";

const AXIS = "kartenzimmer.axis", PAGE = "#/world/map";
const SAFE = [24, 130, 780, 1560]; // camera.SAFE
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st?.items || []).find((a) => a.id === id) || null;
const drawer = (d) => (d.drawers || []).find(([k]) => k === "world");
const count = (d) => drawer(d)?.[2] || 0;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

if (typeof document !== "undefined" && !document.querySelector('link[data-room="kartenzimmer"]')) {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/kartenzimmer.css"; l.dataset.room = "kartenzimmer"; document.head.append(l);
}

export function overlay() { return ""; }

// ——— a tap on the globe: a step toward it, then #/world (as kupferstich.js does for the portfolio) ———
const LIFT_MS = 380, LIFT_K = 1.45;
const pc = ([x, y, w, h]) => `left:${f((x / 804) * 100)}%;top:${f((y / 1748) * 100)}%;width:${f((w / 804) * 100)}%;height:${f((h / 1748) * 100)}%`;
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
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

let last = null;
const keep = (fn) => (typeof WeakRef === "function" ? new WeakRef(fn) : { deref: () => fn });

export function wire(root, id, d, c) {
  last?.deref()?.(); last = null;
  if (id !== AXIS) return null;
  const st = c.st, gone = [];
  let off = false;
  const undo = () => { if (off) return; off = true; gone.forEach((g) => g()); };
  last = keep(undo);
  const gl = item(st, "kartenzimmer.globe");
  if (gl) {
    const q = bb(gl.quad), rect = inSafe([q[0] - 12, q[1] - 12, q[2] + 12, q[3] + 12]);
    const taps = document.createElement("div"); taps.className = "pl-kartenzimmer-tap";
    const n = count(d), label = n ? `地球儀：讀過 ${n} 處` : "地球儀：還沒出發";
    taps.innerHTML = `<a href="${PAGE}" style="${pc([rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]])}" aria-label="${esc(label)}"></a>`;
    let stopLift = null;
    taps.querySelector("a").addEventListener("click", (e) => {
      e.preventDefault();
      if (root.classList.contains("moving") || !root.isConnected) return;
      const b = root.getBoundingClientRect(), k = b.width / 804;
      const p = e.detail && k > 0 ? [(e.clientX - b.left) / k, (e.clientY - b.top) / k] : null;
      const inside = p && p[0] >= rect[0] && p[0] <= rect[2] && p[1] >= rect[1] && p[1] <= rect[3];
      stopLift = lift(root, inside ? p : [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], PAGE);
    });
    root.querySelector(".pl-hot")?.after(taps);
    gone.push(() => { stopLift?.(); taps.remove(); });
  }
  return undo;
}
