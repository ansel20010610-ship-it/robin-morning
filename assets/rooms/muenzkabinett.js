// 錢幣陳列室 Münzkabinett (宮殿穿堂, 派工 07; 2026-11-30). Asked whether to see samples first, the owner took 「直接做最好的」,
// so the arrangement and the light are the 錢幣陳列室 window's own (編輯部自訂); the lining and how the medals are drawn are the
// main thread's (施工補充). Mahogany walls and deep blue damask, no window: the room is dark and the case is lit. Against the north
// wall a glazed mahogany case, lined with wine velvet, two shelves of three places, one box a year standing open — the box the
// 紀念章 page opens (medals.js and style.css .md-: the cherry box, the lid's ivory silk with the gilt robin in its ring, Medaillen
// and the year in Roman figures, the brass hinge, the wine velvet with twelve hollows and the month's name pressed into each),
// filled from the top left: 2026, 2027, 2028 / 2029, 2030, 2031. All of that is rendered (共同底子/blender rooms/muenzkabinett.py).
//
// What this module adds: the boxes of the years since the first (a year's box shows from its first day, as the page shows "from the
// first issue's year to this year"; 2026's is in the station's own picture) and the medals earned — each cut from the same camera
// with every box in place and every hollow filled (muenzkabinett.crops.js), only the months earned shown (the 書房's precedent: the
// full shelf rendered once, the books shown by the count). The light, the glass, the gleam are in the pictures. The brass under the
// glass is cut with 「Medaillen」 and the count in Roman figures (DOM, between its screws, black wax like the plates under the
// lintels); with no medal yet the case is under a dust sheet (the station's `empty` variant, chosen by enfilade.js) and the brass
// says 「還沒有紀念章」. The first time the case is seen again with a medal the sheet slides off (once: rm.palace.muenzkabinett.*).
//
// #/medals is the case (muenzkabinett.case, the north wall). A tap anywhere on it (one link, the brass with it) takes a step
// toward what was tapped, then opens the 紀念章 page as it was (#/medals/box: app.js viewMedals, medals.js untouched — the owner,
// 2026-11-19: 「入口是很多的那個」, 2026-11-23: 「點進去要和原本一樣」), unless the palace was left meanwhile: then the step is
// undone and nothing opens. The months come from app.js (drawEnfilade's d.medals: medals() as it is, and the first issue's
// date): this module does not import medals.js and does not count medals itself (one thing in one place).
//
// 郵票冊 (一、7, 2026-12-06; the owner, 12-04: 「郵票紀念章合併」 — the 書信小間 is gone and its stamp album came here): on
// the south wall, opposite the case, a mahogany stand with the green leather album of the 書信小間 open on it, larger (an
// exhibition album, so that a stamp can be told on the phone), rendered (rooms/muenzkabinett.py album_stand). #/stamps is that
// station (muenzkabinett.album; for now as #/medals is the case — 甲, the owner has not picked yet); a tap on the album (or the
// brass under it) opens the album page as it was (#/stamps/album: app.js viewStamps, stamps.js untouched). The stamps on its pages
// are the owner's own, drawn by app.js (drawEnfilade's d.stamps: the stamped issues newest first, and `html`, which is stampHtml as
// the album page calls it — not imported here, not copied), one in each printed frame (the frames' anchors muenzkabinett.stamp00…17,
// written by the render from schreibkabinett_tex.CELLS: the left page row by row, then the right), the newest first; the other
// frames are paper. Their pictures are put in only once the turn has arrived and they are decoded (the turn never waits for a
// remote picture); the filters and the moving sheen of the album page's stamps are taken off (no filter in the palace); each stamp
// takes the light of the paper under it as one colour laid over it (worked out from its anchor's light, between this hour's and the
// next as the pictures are: one layer, never two stacked, so nothing jumps where one hour hands over to the next). The brass says
// Briefmarken and the count in Roman figures, or 還沒有郵票; with none the album lies shut (一、7 完整版): the station rendered with
// the album closed, cut where it differs (muenzkabinett.crops.js SHUT, post/muenzkabinett_album.py), laid over the open album as
// one piece with its depth, its two hours following the station's. From the first stamp on the album is open (no turn of the cover
// yet: how the 0 → 1 moment should look is the owner's to say).
import { esc, store, twNow } from "../util.js";
import { calm } from "../motion.js";
import * as CROPS from "../palace/muenzkabinett.crops.js";
const { SHEET, BARE, BOXES, MEDALS } = CROPS;
const SHUT = CROPS.SHUT?.box && CROPS.SHUT.slots ? CROPS.SHUT : null; // the album shut (absent from an older crops.js: then it lies open)

const DIR = "assets/palace/", CASE = "muenzkabinett.case", PAGE = "#/medals/box", ALBUM = "muenzkabinett.album", ALBUM_PAGE = "#/stamps/album";
const K_EMPTY = "palace.muenzkabinett.sawEmpty", K_UNVEILED = "palace.muenzkabinett.unveiled"; // store adds "rm." (localStorage rm.palace.muenzkabinett.*)
const SAFE = [24, 130, 780, 1560]; // camera.SAFE: the status bar above, the tab bar below
const YEARS = Object.keys(MEDALS).map(Number).sort((a, b) => a - b); // the six places the case was rendered with (2026…2031)
const f = (n) => (Math.round(n * 100) / 100).toString();
const item = (st, id) => (st?.items || []).find((a) => a.id === id) || null;
const drawer = (d) => (d.drawers || []).find(([k]) => k === "medals");
const empty = (d) => { const x = drawer(d); return Boolean(x) && !x[2]; };
const count = (d) => drawer(d)?.[2] || 0;
const countOf = (d, k) => (d.drawers || []).find(([x]) => x === k)?.[2] || 0;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const ROMAN = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]
  .reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");

if (typeof document !== "undefined" && !document.querySelector('link[data-room="muenzkabinett"]')) { // the room's own styles (收尾 may fold them into style.css)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/muenzkabinett.css"; l.dataset.room = "muenzkabinett"; document.head.append(l);
}

// ——— what is in the case: the years from the first issue's to this one (as the page), the months earned in them ———
// d.medals: { earned: [{ month: "YYYY-MM", days }], first: "YYYY-MM-DD" } from app.js; the case holds the years it was rendered
// with (YEARS): a year past the last place is not shown (the case full: rendered again with a row more, see 交件說明).
function held(d) {
  const m = d.medals || {}, y0 = Math.max(YEARS[0], Number(String(m.first || "").slice(0, 4)) || YEARS[0]), y1 = Number(twNow().date.slice(0, 4));
  const years = YEARS.filter((y) => y >= y0 && y <= y1);
  const months = (m.earned || []).map((e) => [Number(e.month.slice(0, 4)), Number(e.month.slice(5, 7))]).filter(([y, mo]) => years.includes(y) && mo >= 1 && mo <= 12);
  return { years, months };
}

// ——— the boxes and the medals: pieces cut from the same camera, two pictures each (this hour's and the next, as the station's) ———
// Each piece is a child of the overlay of its own, with its depth (data-d, metres: the anchor's, written into crops.js by the cut):
// on a turn or a walk enfilade.js carries each child of the overlay by its own depth (layerOf), so a box goes with the box in the
// picture, not with the glass in front of it. A year's medals go as one piece (their windows inside it): one depth, few layers.
const pic = (L, k, y, kind, mix, style = "") => `<img src="${DIR + L.slots[mix[k]]}" data-y="${y}" data-c="${kind}" data-k="${k}" decoding="sync" alt="" style="${style}${k === "b" ? `opacity:${f(mix.t)}` : ""}">`;
const dd = (L) => (Number(L?.d) > 0 ? ` data-d="${L.d}"` : "");
function caseHtml(d, mix) {
  const { years, months } = held(d);
  let s = "";
  for (const y of years) { // a year's box (2026's is in the station's own picture)
    const L = BOXES[y]; if (!L) continue;
    const [x0, y0, x1, y1] = L.box;
    s += `<div class="pl-muenzkabinett-box"${dd(L)} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px">${pic(L, "a", y, "box", mix)}${pic(L, "b", y, "box", mix)}</div>`;
  }
  for (const y of new Set(months.map(([y]) => y))) { // a year's medals: one piece the size of that year's sheet of medals
    const L = MEDALS[y]; if (!L) continue;
    const [bx, by, bx1, by1] = L.box;
    let w = "";
    for (const [yy, mo] of months) { // each medal: the window of its hollow on that year's sheet of medals
      const c = yy === y && L.cells[String(mo)]; if (!c) continue;
      const [x0, y0, x1, y1] = c, off = `left:${bx - x0}px;top:${by - y0}px;width:${bx1 - bx}px;height:${by1 - by}px;`;
      w += `<div class="pl-muenzkabinett-m" data-m="${y}-${mo}" style="left:${x0 - bx}px;top:${y0 - by}px;width:${x1 - x0}px;height:${y1 - y0}px">${pic(L, "a", y, "med", mix, off)}${pic(L, "b", y, "med", mix, off)}</div>`;
    }
    if (w) s += `<div class="pl-muenzkabinett-mg"${dd(L)} style="left:${bx}px;top:${by}px;width:${bx1 - bx}px;height:${by1 - by}px">${w}</div>`;
  }
  return s;
}
const READY = new Map(); // pictures decoded ahead (on the way in), so they show with the station's from its first frame
function preload(urls) {
  for (const u of urls) {
    if (!u || READY.has(u)) continue;
    const im = new Image(); im.decoding = "async"; im.src = u;
    READY.set(u, (im.decode ? im.decode() : Promise.resolve()).catch(() => {}));
    if (READY.size > 60) READY.delete(READY.keys().next().value);
  }
}
function wanted(d, mix) { // the pieces this case will show at this hour
  const { years, months } = held(d), out = [];
  for (const k of [mix.a, mix.b]) {
    for (const y of years) if (BOXES[y]) out.push(DIR + BOXES[y].slots[k]);
    for (const y of new Set(months.map(([y]) => y))) if (MEDALS[y]) out.push(DIR + MEDALS[y].slots[k]);
    if (unveil(d)) for (const L of [SHEET, BARE]) out.push(DIR + L.slots[k]);
    if (shut(d)) out.push(DIR + SHUT.slots[k]);
  }
  return out;
}

// ——— the brass under the glass: 400 × 64 mm, the screws 22 mm in from either end; one line, sized to what it holds ———
const PW = 400, PH = 64, INNER = 318; // between the screws, less their heads and a margin
function plateHtml(st, d, c) {
  const an = item(st, "muenzkabinett.plate");
  if (!an) return "";
  const n = count(d), l = f(c.lit(an, c.mix));
  const fit = (s, em, max) => Math.min(max, INNER / Math.max(1, [...s].length * em)); // em: a letter's advance, spacing included
  const body = n ? (() => { const t = `Medaillen · ${ROMAN(n)}`; return `<b style="font-size:${f(fit(t, 0.66, 34))}px">Medaillen<i> · </i>${esc(ROMAN(n))}</b>`; })()
    : (() => { const t = "還沒有紀念章"; return `<b class="pl-muenzkabinett-zh" style="font-size:${f(fit(t, 1.16, 40))}px">${t}</b>`; })();
  return `<div class="pl-muenzkabinett-plate"${dd(an)} style="--l:${l};transform:${c.quadMatrix(PW, PH, an.quad)}" aria-hidden="true">${body}</div>`;
}

// ——— the dust sheet, for the one turn after the case was last seen empty: carried with the picture into the station, slid off on
// arrival. Two pieces of the sheeted picture at this hour: the cloth, which slides down as it fades, and the bits round it where
// the sheeted picture differs (the case's lamps are off under the sheet), which only fade ———
const unveil = (d) => !empty(d) && store.get(K_EMPTY, 0) && !store.get(K_UNVEILED, 0);
// Each its own child of the overlay with its own depth (the cloth hangs in front of the glass, the bits round it are on the brass).
const pieceHtml = (L, cls, mix) => { const [x0, y0, x1, y1] = L.box;
  return `<div class="pl-muenzkabinett-${cls}"${dd(L)} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px"><img src="${DIR + L.slots[mix.a]}" decoding="sync" alt=""><img src="${DIR + L.slots[mix.b]}" decoding="sync" style="opacity:${f(mix.t)}" alt=""></div>`; };
function sheetsHtml(st, c) {
  if (!(st.variants || []).some((x) => x.when === "empty") || !SHEET.slots[c.mix.a] || !SHEET.slots[c.mix.b]) return "";
  return pieceHtml(BARE, "bare", c.mix) + pieceHtml(SHEET, "sheet", c.mix);
}

// ——— 郵票冊: the owner's stamps in the album's printed frames ———
const STAMP_W = 176, STAMP_H = 211.2; // a stamp laid out at four times its millimetres (44 × 52.8, the printed frame's), carried onto its frame
const PAPER = [237, 229, 213]; // style.css .stamp --s-paper: the stamp's own paper, which the light laid over it is worked out against
const cellsOf = (st) => (st?.items || []).filter((a) => /^muenzkabinett\.stamp\d\d$/.test(a.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
const unesc = (u) => u.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
// stampHtml's markup for an issue, drawn once per d.stamps (a new drawing of the palace brings a new one: a robin found since shows),
// its pictures' addresses taken out (data-src, no lazy loading): they go in once the turn has arrived (wire)
const DRAWN = new WeakMap();
function drawn(d, n) {
  const s = d.stamps;
  if (!s || !Array.isArray(s.list) || typeof s.html !== "function") return [];
  let m = DRAWN.get(s);
  if (!m) DRAWN.set(s, (m = new Map()));
  return s.list.slice(0, n).map((iss) => {
    let x = m.get(iss.date);
    if (!x) {
      let h = ""; try { h = String(s.html(iss) || ""); } catch { /* drawn as nothing: the frame stays paper */ }
      const urls = [...h.matchAll(/<img src="([^"]+)"/g)].map((r) => unesc(r[1]));
      x = { date: iss.date, html: h.replace(/<img src="/g, '<img data-src="').replace(/\sloading="lazy"/g, ""), urls };
      m.set(iss.date, x);
    }
    return x;
  });
}
// the stamps' pictures fetched ahead at the threshold, as the album page fetches them (no referrer), and kept decoded
const STAMP_PIC = new Map();
function stampPic(url) {
  let p = STAMP_PIC.get(url);
  if (!p) {
    const im = new Image(); im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.src = url;
    p = (im.decode ? im.decode() : new Promise((r) => { im.onload = im.onerror = r; })).then(() => im, () => im);
    STAMP_PIC.set(url, p);
    if (STAMP_PIC.size > 48) STAMP_PIC.delete(STAMP_PIC.keys().next().value);
  }
  return p;
}
const N_FRAMES = 18; // the open spread's frames (3 × 3 a page)
function warmStamps(d) { if (typeof Image !== "undefined") for (const x of drawn(d, N_FRAMES)) x.urls.forEach(stampPic); }
// the light on a stamp: its frame's paper in the picture at this hour against the stamp's own paper — a dark tone of the paper's
// colour in the picture laid over it, as much as brings the stamp's paper down to the frame's (a rough first go: one layer, never
// two stacked; none where the frame's paper is the lighter)
function shade(an, mix) {
  const L = an?.light; if (!L || !L[mix.a] || !L[mix.b]) return null;
  const T = [0, 1, 2].map((i) => L[mix.a][i] * (1 - mix.t) + L[mix.b][i] * mix.t), C = T.map((v) => Math.round(v * 0.35));
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], a = Math.min(0.85, Math.max(0, (lum(PAPER) - lum(T)) / Math.max(1, lum(PAPER) - lum(C))));
  return a < 0.01 ? null : { a, c: C };
}
const shadeCss = (sh) => (sh ? `background:rgb(${sh.c.join(" ")});opacity:${f(sh.a)}` : "opacity:0");
// the light laid inside the stamp's perforation (its .sp, which the stamp's mask cuts): just before the .sp closes
const lay = (h, sh) => h.replace(/<\/span><\/(span|a)>\s*$/, (end) => `<i class="pl-muenzkabinett-shade" style="${shadeCss(sh)}"></i>${end}`);
const SEEN = new Set(); // the sets of stamps already shown once (their pictures decoded): those come in at once on arrival
function albumHtml(d, c) {
  const st = c.st, cells = cellsOf(st), al = item(st, ALBUM), list = drawn(d, cells.length);
  let s = "";
  if (al && list.length) { // one piece the size of the open album (its depth), each stamp carried onto its frame inside it
    const [x0, y0, x1, y1] = bb(al.quad).map((v, i) => (i < 2 ? Math.floor(v) : Math.ceil(v)));
    const k = list.map((x) => x.date).join(",");
    s += `<div class="pl-muenzkabinett-stamps"${dd(al)} data-key="${esc(k)}" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px" aria-hidden="true">`
      + list.map((x, i) => `<div class="pl-muenzkabinett-cell" data-i="${i}" style="transform:${c.quadMatrix(STAMP_W, STAMP_H, cells[i].quad.map(([x_, y_]) => [x_ - x0, y_ - y0]))}">${lay(x.html, shade(cells[i], c.mix))}</div>`).join("")
      + "</div>";
  }
  return s + (shut(d) ? shutHtml(c.mix) : "") + aplateHtml(st, d, c);
}
// no stamp yet: the album shut, laid over the open one (one piece, the cover's depth), the station's two hours
const shut = (d) => Boolean(SHUT) && !countOf(d, "stamps");
function shutHtml(mix) {
  if (!SHUT.slots[mix.a] || !SHUT.slots[mix.b]) return "";
  const [x0, y0, x1, y1] = SHUT.box;
  return `<div class="pl-muenzkabinett-shut"${dd(SHUT)} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px" aria-hidden="true">`
    + `<img src="${DIR + SHUT.slots[mix.a]}" data-k="a" decoding="sync" alt=""><img src="${DIR + SHUT.slots[mix.b]}" data-k="b" decoding="sync" style="opacity:${f(mix.t)}" alt=""></div>`;
}
// the brass on the stand (300 × 40 mm): Briefmarken and the count in Roman figures between its screws, as the case's; or 還沒有郵票
function aplateHtml(st, d, c) {
  const an = item(st, "muenzkabinett.album_plate");
  if (!an) return "";
  const n = countOf(d, "stamps"), w = Math.round((an.size_m?.[0] || 0.3) * 1000), h = Math.round((an.size_m?.[1] || 0.04) * 1000);
  const sc = an.screws_m || [0.016, w / 1000 - 0.016], room = Math.max(40, (sc[1] - sc[0]) * 1000 - 28); // between the screws, less their heads and a margin
  const fit = (t, em, max) => Math.min(max, room / Math.max(1, [...t].length * em));
  const body = n ? `<b style="font-size:${f(fit(`Briefmarken · ${ROMAN(n)}`, 0.66, h * 0.56))}px">Briefmarken<i> · </i>${esc(ROMAN(n))}</b>`
    : `<b class="pl-muenzkabinett-zh" style="font-size:${f(fit("還沒有郵票", 1.16, h * 0.62))}px">還沒有郵票</b>`;
  return `<div class="pl-muenzkabinett-plate pl-muenzkabinett-aplate"${dd(an)} style="width:${w}px;height:${h}px;--l:${f(c.lit(an, c.mix))};transform:${c.quadMatrix(w, h, an.quad)}" aria-hidden="true">${body}</div>`;
}

export function overlay(id, d, c) {
  if (id === ALBUM) return albumHtml(d, c);
  if (id !== CASE) { preload(wanted(d, c.mix)); warmStamps(d); return ""; } // at the threshold (or stepping into it): the pieces and the stamps made ready
  if (empty(d)) return plateHtml(c.st, d, c); // under the sheet: the brass alone, outside the cloth
  return caseHtml(d, c.mix) + (unveil(d) ? sheetsHtml(c.st, c) : "") + plateHtml(c.st, d, c);
}

// ——— a tap: a step toward what was tapped (the station's picture enlarges about the point tapped), then the page ———
// The page opens only if the palace is still on screen, at the case, at the address it had when tapped; gone elsewhere meanwhile
// (the tab bar, back, a doorway), the step is undone and nothing opens. Only transform moves.
const LIFT_MS = 380, LIFT_K = 1.45;
const pc = ([x, y, w, h]) => `left:${f((x / 804) * 100)}%;top:${f((y / 1748) * 100)}%;width:${f((w / 804) * 100)}%;height:${f((h / 1748) * 100)}%`;
const inSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
function lift(root, [px, py], href, at = CASE) { // returns what stops it (null once it cannot be stopped)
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
    if (root.dataset.at === at) root.classList.remove("moving");
  }
  function go() {
    if (done) return;
    if (!(root.isConnected && root.dataset.at === at && location.hash === from)) { stop(); return; }
    end();
    location.hash = href; // the page is drawn in the palace's place (app.js), the step held as it is cross-faded away
    setTimeout(() => { if (root.isConnected && root.dataset.at === at) { undo(); root.classList.remove("moving"); } }, 1500); // the palace still here after all
  }
  addEventListener("hashchange", stop);
  timer = setTimeout(go, LIFT_MS + 250); // the page opens even if the animation's end never comes (a hidden tab)
  a.finished.then(go, () => {});
  return stop;
}

// the last wiring's undo, held weakly: enfilade.js's settle() calls it when the palace moves on, but nothing does when the palace
// is left for a page — so the next wiring calls it if it is still there (and a wiring stops by itself on finding its palace gone)
let last = null;
const keep = (fn) => (typeof WeakRef === "function" ? new WeakRef(fn) : { deref: () => fn });

export function wire(root, id, d, c) {
  last?.deref()?.(); last = null;
  if (id === ALBUM) return wireAlbum(root, d, c);
  const st = c.st, gone = [];
  if (id !== CASE) { preload(wanted(d, c.mix)); warmStamps(d); return null; }
  if (empty(d)) { try { store.set(K_EMPTY, 1); } catch { /* private mode */ } } // the empty case seen (at the case, not from its threshold)
  let off = false;
  const undo = () => { if (off) return; off = true; gone.forEach((g) => g()); };
  last = keep(undo);
  // the sheet carried in with the picture slides off, once, its pictures decoded first: the cloth down and away, round it a fade
  const cloth = root.querySelector(".pl-st .pl-muenzkabinett-sheet"), bare = root.querySelector(".pl-st .pl-muenzkabinett-bare");
  const sh = [cloth, bare].filter(Boolean), drop = () => sh.forEach((e) => e.remove());
  if (sh.length) {
    store.set(K_UNVEILED, 1);
    if (calm()) drop();
    else {
      const o = { duration: 2600, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" };
      Promise.all(sh.flatMap((e) => [...e.querySelectorAll("img")]).map((i) => (i.decode ? i.decode().catch(() => {}) : 0))).then(() => {
        if (!sh.every((e) => e.isConnected)) return;
        return Promise.all([
          cloth?.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(0)", opacity: 1, offset: 0.25 }, { transform: "translateY(26px)", opacity: 0 }], o).finished,
          bare?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], o).finished,
        ]);
      }).catch(() => {}).then(drop);
    }
  }
  // the tap: the case and the brass under it, one link
  const ca = item(st, "muenzkabinett.case"), pl = item(st, "muenzkabinett.plate");
  if (ca) {
    const qs = [ca.quad, ...(pl ? [pl.quad] : [])].map(bb);
    const rect = inSafe([Math.min(...qs.map((q) => q[0])) - 6, Math.min(...qs.map((q) => q[1])) - 6, Math.max(...qs.map((q) => q[2])) + 6, Math.max(...qs.map((q) => q[3])) + 8]);
    const taps = document.createElement("div"); taps.className = "pl-muenzkabinett-tap";
    const n = count(d), label = n ? `紀念章：${n} 枚` : "紀念章：還沒有紀念章";
    taps.innerHTML = `<a href="${PAGE}" style="${pc([rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]])}" aria-label="${esc(label)}"></a>`;
    let stopLift = null;
    taps.querySelector("a").addEventListener("click", (e) => {
      e.preventDefault();
      if (root.classList.contains("moving") || !root.isConnected) return;
      const b = root.getBoundingClientRect(), k = b.width / 804;
      const p = e.detail && k > 0 ? [(e.clientX - b.left) / k, (e.clientY - b.top) / k] : null; // the point tapped (a key: the middle)
      const inside = p && p[0] >= rect[0] && p[0] <= rect[2] && p[1] >= rect[1] && p[1] <= rect[3];
      stopLift = lift(root, inside ? p : [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], PAGE);
    });
    root.querySelector(".pl-hot")?.after(taps);
    gone.push(() => { stopLift?.(); taps.remove(); });
  }
  // the hour: when enfilade.js changes the station's two pictures, the boxes and the medals take the same two hours and the same
  // fade, and the light on the brass follows
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const [a, b] = ims(); const k = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const m = { a: k(a) || c.mix.a, b: k(b) || c.mix.b, t: Number(b?.style.opacity || 0) };
    const dec = new Map(); // one decode a picture (a year's medals all show pieces of one picture an hour)
    for (const im of root.querySelectorAll(".pl-st .pl-muenzkabinett-box img, .pl-st .pl-muenzkabinett-mg img")) {
      const L = (im.dataset.c === "box" ? BOXES : MEDALS)[im.dataset.y], u = L && DIR + L.slots[m[im.dataset.k]];
      if (u && !im.src.endsWith(u)) { // decoded first, then swapped (no blank frame)
        if (!dec.has(u)) { const t = new Image(); t.src = u; dec.set(u, (t.decode ? t.decode() : Promise.resolve()).catch(() => {})); }
        dec.get(u).then(() => { if (im.isConnected) im.src = u; });
      }
      if (im.dataset.k === "b") im.style.opacity = f(m.t);
    }
    const el = root.querySelector(".pl-st .pl-muenzkabinett-plate");
    if (el && pl) el.style.setProperty("--l", f(c.lit(pl, m)));
  };
  const mo = new MutationObserver(sync); // on the station's own two pictures (inside the palace): nothing outside it is watched
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());
  return undo;
}

// ——— at the album: its stamps' pictures put in now the turn is over, the tap, the hour ———
function wireAlbum(root, d, c) {
  const st = c.st, gone = [];
  let off = false;
  const undo = () => { if (off) return; off = true; gone.forEach((g) => g()); };
  last = keep(undo);
  // the pictures go in; the stamps come in once they are decoded (4 s at most), at once if this set was shown before
  const box = root.querySelector(".pl-st .pl-muenzkabinett-stamps");
  if (box) {
    const ims = [...box.querySelectorAll("img[data-src]")];
    for (const im of ims) { im.referrerPolicy = "no-referrer"; im.src = im.dataset.src; im.removeAttribute("data-src"); }
    const show = () => { if (!box.isConnected) return; box.classList.add("pl-muenzkabinett-in"); SEEN.add(box.dataset.key); };
    if (SEEN.has(box.dataset.key) || !ims.length || calm()) show();
    else {
      let t = 0;
      Promise.race([Promise.all(ims.map((i) => (i.decode ? i.decode().catch(() => {}) : 0))), new Promise((r) => { t = setTimeout(r, 4000); })]).then(() => { clearTimeout(t); show(); });
    }
  }
  // the tap: the album and the brass under it, one link
  const al = item(st, ALBUM), ap = item(st, "muenzkabinett.album_plate");
  if (al) {
    const qs = [al.quad, ...(ap ? [ap.quad] : [])].map(bb);
    const rect = inSafe([Math.min(...qs.map((q) => q[0])) - 6, Math.min(...qs.map((q) => q[1])) - 6, Math.max(...qs.map((q) => q[2])) + 6, Math.max(...qs.map((q) => q[3])) + 8]);
    const taps = document.createElement("div"); taps.className = "pl-muenzkabinett-tap";
    const n = countOf(d, "stamps"), label = n ? `郵票冊：${n} 張` : "郵票冊：還沒有郵票";
    taps.innerHTML = `<a href="${ALBUM_PAGE}" style="${pc([rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]])}" aria-label="${esc(label)}"></a>`;
    let stopLift = null;
    taps.querySelector("a").addEventListener("click", (e) => {
      e.preventDefault();
      if (root.classList.contains("moving") || !root.isConnected) return;
      const b = root.getBoundingClientRect(), k = b.width / 804;
      const p = e.detail && k > 0 ? [(e.clientX - b.left) / k, (e.clientY - b.top) / k] : null; // the point tapped (a key: the middle)
      const inside = p && p[0] >= rect[0] && p[0] <= rect[2] && p[1] >= rect[1] && p[1] <= rect[3];
      stopLift = lift(root, inside ? p : [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], ALBUM_PAGE, ALBUM);
    });
    root.querySelector(".pl-hot")?.after(taps);
    gone.push(() => { stopLift?.(); taps.remove(); });
  }
  // the hour: when enfilade.js changes the station's two pictures, the light on each stamp and on the brass follows
  const cells = cellsOf(st);
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const sync = () => {
    if (!root.isConnected) { undo(); return; }
    const [a, b] = ims(); const k = (im) => (String(im?.src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp/) || [])[1];
    const m = { a: k(a) || c.mix.a, b: k(b) || c.mix.b, t: Number(b?.style.opacity || 0) };
    for (const el of root.querySelectorAll(".pl-st .pl-muenzkabinett-cell")) {
      const sh = el.querySelector(".pl-muenzkabinett-shade"), an = cells[Number(el.dataset.i)];
      if (sh && an) sh.style.cssText = shadeCss(shade(an, m));
    }
    for (const im of root.querySelectorAll(".pl-st .pl-muenzkabinett-shut img")) { // the shut album: decoded first, then swapped
      const u = SHUT && SHUT.slots[m[im.dataset.k]] && DIR + SHUT.slots[m[im.dataset.k]];
      if (u && !im.src.endsWith(u)) { const t = new Image(); t.src = u; (t.decode ? t.decode() : Promise.resolve()).catch(() => {}).then(() => { if (im.isConnected) im.src = u; }); }
      if (im.dataset.k === "b") im.style.opacity = f(m.t);
    }
    const el = root.querySelector(".pl-st .pl-muenzkabinett-aplate");
    if (el && ap) el.style.setProperty("--l", f(c.lit(ap, m)));
  };
  const mo = new MutationObserver(sync);
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());
  return undo;
}
