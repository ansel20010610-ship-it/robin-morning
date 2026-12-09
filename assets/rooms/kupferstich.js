// 版畫室 Kupferstichkabinett (宮殿穿堂, 派工 05; 2026-11-30). Asked whether to see samples first, the owner took 「直接做最好的」,
// so the arrangement is the 版畫室 window's own (編輯部自訂): pale grey walls and green damask, lit by its one north window and
// nothing else by day (no sun comes in: a print room is meant to be so); against the south wall a mahogany easel turned to that
// window, the blue leather portfolio standing on it — the one the 版畫冊 page opens (prints.js: the blue leather, the gilt rule,
// a wine tie at either side, the brass plate) — and behind it a plan chest with a print, a brass-armed glass and a green-shaded
// lamp on it. All of that is rendered (共同底子/blender rooms/kupferstich.py); what this module adds is small.
//
// #/prints is the easel (kupferstich.easel, facing the south wall). A tap on the portfolio or its brass: the engine's camera
// takes it in (enterSub, 二、5, as 書房's 劃線本 and 音樂廳's crate): pushed in by depth to the portfolio, then the 版畫冊 page
// opens (#/prints/folio; the owner, 2026-11-19: 「入口是很多的那個」, so from here it opens on every print laid out, as from
// 收藏), and back from it the engine draws the camera back out — unless the palace was left meanwhile (then nothing opens).
// The brass under the portfolio is cut with what is in it (DOM on the rendered brass, between its two screws, filled with black
// wax like the plates under the lintels): 「Radierungen」 over the number in Roman figures, as the page's own brass says it; with
// no print yet the portfolio is under a dust sheet (the station's `empty` variant, chosen by enfilade.js) and the brass says
// 「還沒有版畫」. The first time the easel is seen again with a print, the sheets slide off (once: rm.palace.kupferstich.*) —
// only the cloth moves (assets/palace/kupferstich.unveil.js), what was put away fades back where it stands.
// The count is the drawers' own (app.js DRAWERS, handed in by drawEnfilade): this module does not import prints.js (its
// module state — the print on top, the way in — belongs to the page).
import { esc, store } from "../util.js";
import { calm } from "../motion.js";
import { SHEET, BARE } from "../palace/kupferstich.unveil.js";

const DIR = "assets/palace/", EASEL = "kupferstich.easel", PAGE = "#/prints/folio";
const K_EMPTY = "palace.kupferstich.sawEmpty", K_UNVEILED = "palace.kupferstich.unveiled"; // store adds "rm." (localStorage rm.palace.kupferstich.*)
const SAFE = [24, 130, 780, 1560]; // camera.SAFE: the status bar above, the tab bar below
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st?.items || []).find((a) => a.id === id) || null;
const drawer = (d) => (d.drawers || []).find(([k]) => k === "prints");
const empty = (d) => { const x = drawer(d); return Boolean(x) && !x[2]; };
const count = (d) => drawer(d)?.[2] || 0;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
// the page's own Roman figures (prints.js ROMAN, upper case as on its brass)
const ROMAN = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]
  .reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");

if (typeof document !== "undefined" && !document.querySelector('link[data-room="kupferstich"]')) { // the room's own styles (收尾 may fold them into style.css)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/kupferstich.css"; l.dataset.room = "kupferstich"; document.head.append(l);
}

// ——— the brass: its face in millimetres (rendered 520 × 108), the words kept between the screws (35 and 485 mm from its left) ———
// Each line is sized to what it holds (as enfilade.js sizes the count under a lintel): a long figure (LXXXVIII) set smaller,
// never past the screws.
const PW = 520, PH = 108, INNER = 410; // the space between the screws, less their heads and a margin
function plateHtml(st, d, c) {
  const an = item(st, "kupferstich.plate");
  if (!an) return "";
  const n = count(d), l = f(c.lit(an, c.mix));
  const fit = (s, em, max) => Math.min(max, INNER / Math.max(1, [...s].length * em)); // em: a letter's advance, spacing included
  let body;
  if (!n) { const t = "還沒有版畫"; body = `<b class="pl-kupferstich-zh" style="font-size:${f(fit(t, 1.14, 46))}px">${t}</b>`; }
  else {
    const r = ROMAN(n);
    body = `<b style="font-size:${f(fit("Radierungen", 0.70, 40))}px">Radierungen</b><i style="font-size:${f(fit(r, 0.80, 44))}px">${esc(r)}</i>`;
  }
  return `<div class="pl-kupferstich-plate" style="--l:${l};transform:${c.quadMatrix(PW, PH, an.quad)}" aria-hidden="true">${body}</div>`;
}

// ——— the dust sheets, for the one turn after the easel was last seen empty: carried with the picture into the station, slid off
// on arrival. Two pieces of the sheeted picture at this hour (kupferstich.unveil.js): the cloth, which slides down as it fades,
// and the bits of wall where the lamp, the glass and the print were put away, which only fade (so nothing pokes out of the cloth).
// Each piece is a thing of its own on the picture with its depth (data-d, metres: kupferstich.unveil.js d), so the engine carries
// it at the cloth's depth and the wall's, not as one flat sheet (走路規格 第三節第 3 點; as the 音樂廳 has it, 609f8582)
const unveil = (d) => !empty(d) && store.get(K_EMPTY, 0) && !store.get(K_UNVEILED, 0);
const pieceHtml = (L, cls, mix) => { const [x0, y0, x1, y1] = L.box;
  return `<div class="pl-kupferstich-${cls}"${L.d ? ` data-d="${L.d}"` : ""} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px"><img src="${DIR + L.slots[mix.a]}" decoding="sync" alt=""><img src="${DIR + L.slots[mix.b]}" decoding="sync" style="opacity:${f(mix.t)}" alt=""></div>`; };
const READY = new Map(); // the pieces' pictures decoded ahead (on the way in), so they show with the station's from its first frame
function preload(mix) {
  for (const L of [SHEET, BARE]) for (const k of [mix.a, mix.b]) {
    const u = DIR + (L.slots[k] || "");
    if (!L.slots[k] || READY.has(u)) continue;
    const im = new Image(); im.decoding = "async"; im.src = u;
    READY.set(u, (im.decode ? im.decode() : Promise.resolve()).catch(() => {}));
  }
}
function sheetsHtml(st, c) {
  if (!(st.variants || []).some((x) => x.when === "empty") || !SHEET.slots[c.mix.a] || !SHEET.slots[c.mix.b]) return "";
  return pieceHtml(BARE, "bare", c.mix) + pieceHtml(SHEET, "sheet", c.mix);
}

export function overlay(id, d, c) {
  if (id !== EASEL) { if (unveil(d)) preload(c.mix); return ""; } // at the threshold (or stepping into it): only the sheets made ready
  return (unveil(d) ? sheetsHtml(c.st, c) : "") + plateHtml(c.st, d, c); // the brass over the sheets (it stands outside the cloth)
}

// ——— a tap: the engine's camera takes it in (enterSub; 二、5). Without the engine's (an older one): the page opens at once ———
// routes: the engine's ready() makes the push in ready on arriving here only for an anchor with a route (suite.js has none for
// the portfolio), and finds the easel from the page's address (二、2 a4da46c, as 音樂廳)
export const routes = { "kupferstich.folio": PAGE };
const enter = (c, spec) => (c.enterSub ? c.enterSub(spec) : ((location.hash = spec.href), Promise.resolve("cut")));
const pc = ([x, y, w, h]) => `left:${f((x / 804) * 100)}%;top:${f((y / 1748) * 100)}%;width:${f((w / 804) * 100)}%;height:${f((h / 1748) * 100)}%`;
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
// the last wiring's undo, held weakly: enfilade.js's settle() calls it when the palace moves on, but nothing does when the
// palace is left for a page — so the next wiring calls it if it is still there (and a wiring stops by itself on finding its
// palace gone)
let last = null;
const keep = (fn) => (typeof WeakRef === "function" ? new WeakRef(fn) : { deref: () => fn });

export function wire(root, id, d, c) {
  last?.deref()?.(); last = null;
  const st = c.st, gone = [];
  if (empty(d)) { try { store.set(K_EMPTY, 1); } catch { /* private mode */ } }
  if (id !== EASEL) { if (unveil(d)) preload(c.mix); return null; }
  let off = false;
  const undo = () => { if (off) return; off = true; gone.forEach((g) => g()); };
  last = keep(undo);
  // the sheets carried in with the picture slide off, once, their pictures decoded first: the cloth down and away, the bits of
  // wall where things were put away fading
  const sheet = root.querySelector(".pl-st .pl-kupferstich-sheet"), wall = root.querySelector(".pl-st .pl-kupferstich-bare");
  if (sheet || wall) {
    store.set(K_UNVEILED, 1);
    const drop = () => { sheet?.remove(); wall?.remove(); };
    if (calm()) drop();
    else {
      const o = { duration: 2600, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" };
      Promise.all([sheet, wall].flatMap((p) => (p ? [...p.querySelectorAll("img")] : [])).map((i) => (i.decode ? i.decode().catch(() => {}) : 0))).then(() => {
        if (!(sheet || wall).isConnected) return;
        return Promise.all([
          sheet?.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(0)", opacity: 1, offset: 0.25 }, { transform: "translateY(26px)", opacity: 0 }], o).finished,
          wall?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], o).finished,
        ]);
      }).catch(() => {}).then(drop);
    }
  }
  // the tap: the portfolio and the brass under it, one link
  const fo = item(st, "kupferstich.folio"), pl = item(st, "kupferstich.plate");
  if (fo) {
    const qs = [fo.quad, ...(pl ? [pl.quad] : [])].map(bb);
    const rect = inSafe([Math.min(...qs.map((q) => q[0])) - 12, Math.min(...qs.map((q) => q[1])) - 12, Math.max(...qs.map((q) => q[2])) + 12, Math.max(...qs.map((q) => q[3])) + 10]);
    const taps = document.createElement("div"); taps.className = "pl-kupferstich-tap";
    const n = count(d), label = n ? `版畫冊：${n} 張版畫` : "版畫冊：還沒有版畫";
    taps.innerHTML = `<a href="${PAGE}" style="${pc([rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]])}" aria-label="${esc(label)}"></a>`;
    taps.querySelector("a").addEventListener("click", (e) => {
      e.preventDefault();
      if (root.classList.contains("moving") || !root.isConnected) return;
      enter(c, { href: PAGE, item: "kupferstich.folio" }); // 站上點：引擎照深度往冊子推近（item 寫成字面：重算.sh push_targets 照它排推近關鍵格）
    });
    root.querySelector(".pl-hot")?.after(taps);
    gone.push(() => taps.remove());
  }
  // the hour: when enfilade.js changes the station's two pictures, the light on the brass follows
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const brass = () => root.querySelector(".pl-st .pl-kupferstich-plate");
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const el = brass(); if (!el || !pl) return; const [a, b] = ims(); const k = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const m = { a: k(a) || c.mix.a, b: k(b) || c.mix.b, t: Number(b?.style.opacity || 0) }; el.style.setProperty("--l", f(c.lit(pl, m)));
  };
  const mo = new MutationObserver(sync); // on the station's own two pictures (inside the palace): nothing outside it is watched
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());
  return undo;
}
