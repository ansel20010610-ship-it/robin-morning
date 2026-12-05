// 音樂廳 Musikzimmer (宮殿穿堂, 派工 03; 2026-11-30). Asked whether to see samples first, the owner took 「直接做最好的」,
// so the arrangement is the 音樂廳 window's own (編輯部自訂): ivory walls and champagne damask, a candle-lit room (the
// chandelier, the sconces and two candles on the piano burn by day too); a black Bösendorfer grand on the left, its lid up
// toward the room and 《朱彼特》 (KV 551) open on its desk; a gilt harp in the far right corner; and near the door on the
// left wall the record corner — a mahogany cabinet with a horn gramophone on it, beside it on a stand the record crate,
// full, the front sleeve pulled up with its disc half out — under a gilt mirror between two sconces. All of that is
// rendered (共同底子/blender rooms/musikzimmer.py); what this module adds is small.
//
// #/records is the record corner (musikzimmer.crate): the palace walks there from the antechamber and turns to it. A tap on
// the crate opens the record page as it was (#/records/crate: app.js viewRecords, records.js untouched — the owner,
// 2026-11-23: 「唱片點進去要和原本的一樣」); a tap on the gramophone puts its record on the turntable (#/records/<date>),
// the record the crate has in front (records.js's own choice, the same one 收藏's old room put on its gramophone). A tap
// first takes a step toward what was tapped (the station's picture enlarges about that point), then the page opens —
// unless the palace was left meanwhile (the tab bar, back): then the step is undone and nothing opens. With no record
// there is nothing on the platter to play: the gramophone has no tap, and the corner is under dust sheets (the station's
// `empty` variant, chosen by enfilade.js); the first time it is seen again with a record, the sheets slide off (once:
// rm.palace.musikzimmer.*) — only the cloth moves (assets/palace/musikzimmer.unveil.js), the wall stays where it is.
//
// The label of the record on the platter is gilt DOM on the rendered red paper (the turntable's ROTKEHLCHEN, the piece, the
// composer), laid on the label's own square (musikzimmer.label). It stands still: 11-30 it turned while the dock played, but
// with the camera lowered the label is about 20×2 points on the phone, the turning could not be seen, and it was read off
// spotify.js's dock (not the music box) with observers on #dock and the document that nothing undid on leaving the palace
// for a page — so the turning and those observers were taken out (編輯部自訂; 交件說明 says how to bring it back).
import { esc, store } from "../util.js";
import { calm } from "../motion.js";
import { crateHtml, workName } from "../records.js";
import { SHEET, BARE } from "../palace/musikzimmer.unveil.js";

const DIR = "assets/palace/", CRATE = "musikzimmer.crate";
const K_EMPTY = "palace.musikzimmer.sawEmpty", K_UNVEILED = "palace.musikzimmer.unveiled"; // store adds "rm." (localStorage rm.palace.musikzimmer.*)
const GOLD = [214, 176, 98]; // gold leaf on the label's red paper, at noon (lit() carries it through the hours)
const SAFE = [24, 130, 780, 1560]; // camera.SAFE: the status bar above, the tab bar below
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st.items || []).find((a) => a.id === id) || null;
const empty = (d) => { const x = (d.drawers || []).find(([k]) => k === "records"); return Boolean(x) && !x[2]; };
const count = (d) => (d.drawers || []).find(([k]) => k === "records")?.[2] || 0;
const gold = (l) => `rgb(${GOLD.map((v) => Math.round(Math.min(255, v * l))).join(",")})`;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const bare = (s) => String(s || "").replace(/^[《〈]|[》〉]$/g, "");
const piece = (n) => (n.work.match(/〈[^〉]+〉/) || n.work.match(/《[^》]+》/) || [n.work])[0];

if (typeof document !== "undefined" && !document.querySelector('link[data-room="musikzimmer"]')) { // the room's own styles (收尾 may fold them into style.css)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/musikzimmer.css"; l.dataset.room = "musikzimmer"; document.head.append(l);
}

// the record in front of the crate (records.js keeps which: the newest, or the one flipped or brought to the front since) —
// the one 收藏's old room put on its gramophone (phonoCabinetHtml) and the crate page pulls up (crateHtml links it; ~1 ms)
const FRONT = new WeakMap();
function front(d) {
  const list = d.records;
  if (!Array.isArray(list) || !list.length) return null;
  if (!FRONT.has(list)) {
    const date = (crateHtml(list).match(/class="cr-top[^"]*" href="#\/records\/(\d{4}-\d{2}-\d{2})"/) || [])[1];
    FRONT.set(list, list.find((r) => r.date === date) || list[0]);
  }
  return FRONT.get(list);
}

// the gilt on the label: the house's name round the top, the piece across the middle, the composer under it
function labelHtml(st, d, c) {
  const an = item(st, "musikzimmer.label"), r = front(d);
  if (!an || !r) return "";
  const n = workName(r.a), name = bare(piece(n)), fs = Math.min(30, Math.floor(150 / Math.max(3, [...name].length * 1.05)));
  return `<div class="pl-musikzimmer-label" style="color:${gold(c.lit(an, c.mix))};transform:${c.quadMatrix(200, 200, an.quad)}" aria-hidden="true">`
    + `<svg class="pl-musikzimmer-gilt" viewBox="0 0 200 200"><defs><path id="musikzimmer-arc" d="M38 100a62 62 0 0 1 124 0"/></defs>`
    + `<circle cx="100" cy="100" r="93" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width=".9"/>`
    + `<text font-size="17" letter-spacing="3" fill="currentColor"><textPath href="#musikzimmer-arc" startOffset="50%" text-anchor="middle">ROTKEHLCHEN</textPath></text>`
    + `<circle cx="100" cy="100" r="5" fill="#120808"/>`
    + `<text x="100" y="132" font-size="${fs}" text-anchor="middle" fill="currentColor" class="w">${esc(name)}</text>`
    + `<text x="100" y="156" font-size="13" text-anchor="middle" fill="currentColor" letter-spacing="2">${esc(n.by)}</text></svg></div>`;
}
// the dust sheets, for the one turn after the corner was last seen empty: carried with the picture into the station, slid off on
// arrival. Two pieces of the sheeted picture at this hour (musikzimmer.unveil.js): the cloth, which slides down as it fades, and
// the bits of wall where the record, the sleeves and the horn were put away, which only fade (so nothing pokes out of the cloth)
const unveil = (d) => !empty(d) && store.get(K_EMPTY, 0) && !store.get(K_UNVEILED, 0);
const pieceHtml = (L, cls, mix) => { const [x0, y0, x1, y1] = L.box;
  return `<div class="pl-musikzimmer-${cls}" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px"><img src="${DIR + L.slots[mix.a]}" alt=""><img src="${DIR + L.slots[mix.b]}" style="opacity:${f(mix.t)}" alt=""></div>`; };
function sheetsHtml(st, c) {
  if (!(st.variants || []).some((x) => x.when === "empty") || !SHEET.slots[c.mix.a] || !SHEET.slots[c.mix.b]) return "";
  return `<div class="pl-musikzimmer-drape">${pieceHtml(BARE, "bare", c.mix)}${pieceHtml(SHEET, "sheet", c.mix)}</div>`;
}

export function overlay(id, d, c) {
  if (id !== CRATE || empty(d)) return "";
  return labelHtml(c.st, d, c) + (unveil(d) ? sheetsHtml(c.st, c) : ""); // the label under the cloth
}

// ——— a tap: a step toward what was tapped (the station's picture enlarges about the point tapped), then its page ———
// The page opens only if the palace is still on screen, at this corner, at the address it had when tapped; gone elsewhere
// meanwhile (the tab bar, back, a doorway), the step is undone and nothing opens. Only transform moves.
const LIFT_MS = 380, LIFT_K = 1.45;
const pc = ([x, y, w, h]) => `left:${f((x / 804) * 100)}%;top:${f((y / 1748) * 100)}%;width:${f((w / 804) * 100)}%;height:${f((h / 1748) * 100)}%`;
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
function lift(root, [px, py], href) { // returns what stops it (null once it cannot be stopped)
  const s = root.querySelector(".pl-st"), from = location.hash;
  if (!s || calm()) { location.hash = href; return null; }
  root.classList.add("moving");
  s.style.transformOrigin = `${f(px)}px ${f(py)}px`;
  const a = s.animate([{ transform: "scale(1)" }, { transform: `scale(${LIFT_K})` }], { duration: LIFT_MS, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
  let done = false, timer = 0;
  const end = () => { done = true; clearTimeout(timer); removeEventListener("hashchange", stop); };
  const undo = () => { a.cancel(); s.style.transformOrigin = ""; };
  function stop() { // left before the page opened: no page, the picture as it was (and the walk, if one began, keeps its "moving")
    if (done) return;
    end(); undo();
    if (root.dataset.at === CRATE) root.classList.remove("moving");
  }
  function go() {
    if (done) return;
    if (!(root.isConnected && root.dataset.at === CRATE && location.hash === from)) { stop(); return; }
    end();
    location.hash = href; // the page is drawn in the palace's place (app.js), the step held as it is cross-faded away
    setTimeout(() => { if (root.isConnected && root.dataset.at === CRATE) { undo(); root.classList.remove("moving"); } }, 1500); // the palace still here after all
  }
  addEventListener("hashchange", stop);
  timer = setTimeout(go, LIFT_MS + 250); // the page opens even if the animation's end never comes (a hidden tab)
  a.finished.then(go, () => {});
  return stop;
}

// the last wiring's undo, held weakly: enfilade.js's settle() calls it when the palace moves on, but nothing does when the
// palace is left for a page — so the next wiring calls it if it is still there (and a wiring stops by itself on finding its
// palace gone)
let last = null;
const keep = (fn) => (typeof WeakRef === "function" ? new WeakRef(fn) : { deref: () => fn });

export function wire(root, id, d, c) {
  last?.deref()?.(); last = null;
  const st = c.st, gone = [];
  if (empty(d)) { try { store.set(K_EMPTY, 1); } catch { /* private mode */ } }
  if (id !== CRATE) return null;
  let off = false;
  const undo = () => { if (off) return; off = true; gone.forEach((g) => g()); };
  last = keep(undo);
  // the sheets carried in with the picture slide off, once: the cloth down and away, the wall where things were put away fading
  const sh = root.querySelector(".pl-st .pl-musikzimmer-drape");
  if (sh) {
    store.set(K_UNVEILED, 1);
    if (calm()) sh.remove();
    else {
      const o = { duration: 2600, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" };
      Promise.all([
        sh.querySelector(".pl-musikzimmer-sheet")?.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(0)", opacity: 1, offset: 0.25 }, { transform: "translateY(26px)", opacity: 0 }], o).finished,
        sh.querySelector(".pl-musikzimmer-bare")?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], o).finished,
      ]).catch(() => {}).then(() => sh.remove());
    }
  }
  const cr = item(st, "musikzimmer.crate"), ph = item(st, "musikzimmer.phono"), r = front(d);
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const taps = document.createElement("div"); taps.className = "pl-musikzimmer-tap";
  const links = [];
  if (cr) { const [x0, y0, x1, y1] = inSafe((([a, b, c2, d2]) => [a - 14, b - 18, c2 + 14, d2 + 10])(bb(cr.quad))); links.push(["#/records/crate", count(d) ? `唱片箱：${count(d)} 張唱片` : "唱片箱：還沒有唱片", [x0, y0, x1, y1]]); }
  if (ph && r && !empty(d)) { const [x0, y0, x1, y1] = inSafe((([a, b, c2, d2]) => [a - 8, b - 10, c2 + 8, d2 + 6])(bb(ph.quad))); links.push([`#/records/${r.date}`, `留聲機：放《${bare(workName(r.a).work)}》`, [x0, y0, x1, y1]]); }
  taps.innerHTML = links.map(([href, label, [x0, y0, x1, y1]]) => `<a href="${esc(href)}" style="${pc([x0, y0, x1 - x0, y1 - y0])}" aria-label="${esc(label)}"></a>`).join("");
  let stopLift = null;
  [...taps.querySelectorAll("a")].forEach((a, i) => a.addEventListener("click", (e) => {
    e.preventDefault();
    if (root.classList.contains("moving") || !root.isConnected) return;
    const [href, , rect] = links[i], b = root.getBoundingClientRect(), k = b.width / 804;
    const p = e.detail && k > 0 ? [(e.clientX - b.left) / k, (e.clientY - b.top) / k] : null; // the point tapped (a key: the middle)
    const inside = p && p[0] >= rect[0] && p[0] <= rect[2] && p[1] >= rect[1] && p[1] <= rect[3];
    stopLift = lift(root, inside ? p : [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], href);
  }));
  root.querySelector(".pl-hot")?.after(taps);
  gone.push(() => { stopLift?.(); taps.remove(); });
  // the hour: when enfilade.js changes the station's two pictures, the gilt on the label follows the light
  const an = item(st, "musikzimmer.label"), lab = () => root.querySelector(".pl-st .pl-musikzimmer-label");
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const el = lab(); if (!el || !an) return; const [a, b] = ims(); const k = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const m = { a: k(a) || c.mix.a, b: k(b) || c.mix.b, t: Number(b?.style.opacity || 0) }; el.style.color = gold(c.lit(an, m));
  };
  const mo = new MutationObserver(sync); // on the station's own two pictures (inside the palace): nothing outside it is watched
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());
  return undo;
}
