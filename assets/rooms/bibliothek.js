// 書房 Bibliothek (宮殿穿堂, 派工 02; 2026-11-30). The owner: 「不要做樣張 直接做你覺得最好的」 — so the arrangement is
// the 書房 window's own (編輯部自訂): a two-storey walnut book wall on the left with a gallery and a rolling ladder, a
// tall bookcase on each side of the door to the music room, and on the wall's middle bay, at the eye's height, one
// shelf lined with wine velvet under a brass plate (知更鳥藏書) and its own lamp. That shelf is the owner's.
//
// The rendered picture has it empty. Two more renderings of the same station (共同底子/blender rooms/bibliothek.py)
// fill it — twelve wine-leather spines and the book facing out, its ribbon over the shelf's edge — and one of them
// looks closer (the same camera at twice the resolution, only round the shelf): post/bibliothek_row.py cut them into
// assets/palace/bibliothek.row.js (ROW: the strip in the wall's picture; ZOOM: the close picture and its strip). The
// strip is shown as far as there are books, so light, shadow and hour are the picture's own; the titles are gold on
// the spines and on the cover. The book being read faces out at the right end (else the newest finished one); the
// others stand spine out, the oldest on the left.
//
// On the wall a tap on his shelf looks closer: the picture enlarges about the shelf and gives way to the close one,
// where every book can be told and tapped. A tap there draws the book forward and opens it (#/shelf/<slug>); coming
// back from it, the shelf is still close. Back, a swipe up or a tap beside the books steps back to the wall. The
// notebook on the standing desk opens 劃線本 (#/marks).
//
// When nothing has been read yet the room is under dust sheets (the station's `empty` variant, chosen by enfilade.js);
// the first time it is seen again with a book in it, the sheets slide off (once: rm.palace.bibliothek.*).
import { esc, store, ROBIN_PATHS } from "../util.js";
import { calm } from "../motion.js";
import { ROW, ZOOM } from "../palace/bibliothek.row.js";
import { ST } from "../palace/suite.js";

const DIR = "assets/palace/", SHELF = "bibliothek.shelf";
const K_EMPTY = "palace.bibliothek.sawEmpty", K_UNVEILED = "palace.bibliothek.unveiled"; // store adds "rm." (localStorage rm.palace.bibliothek.*)
const GOLD = [206, 166, 92]; // gold leaf pressed into leather, at noon (lit() carries it through the hours)
const f = (n) => (Math.round(n * 100) / 100).toString();
let resume = null; // the book opened from the close look (its address): coming straight back from it, the shelf is still close
if (typeof addEventListener === "function") addEventListener("hashchange", () => { if (resume && location.hash !== resume && !/^#\/shelf\/?$/.test(location.hash)) resume = null; }); // gone elsewhere (on to 連載…): the wall again next time

if (typeof document !== "undefined" && !document.querySelector('link[data-room="bibliothek"]')) { // the room's own styles (收尾 may fold them into style.css)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/bibliothek.css"; l.dataset.room = "bibliothek"; document.head.append(l);
}

const item = (st, id) => (st.items || []).find((a) => a.id === id) || null;
const slotOf = (src) => (String(src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp(?:$|\?)/) || [])[1] || null;
const empty = (d) => { const x = (d.drawers || []).find(([k]) => k === "shelf"); return Boolean(x) && !x[2]; };
const gold = (l) => `rgb(${GOLD.map((v) => Math.round(Math.min(255, v * l))).join(",")})`;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const roman = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");
const ROBIN = ROBIN_PATHS.replace(/class="e-(ink|robin|gold)"/g, 'fill="currentColor"').replace(/class="e-paper"/g, 'fill="#3a0c16"')
  .replace(/class="e-(wing|legs)"/g, 'fill="none" stroke="currentColor"');

// the books where they stand: the one facing out (being read, else the newest finished) and the spines, oldest first
function arrange(d) {
  const list = (d.books || []).slice(), reading = d.reading || null;
  return { face: reading || list.at(-1) || null, spines: (reading ? list : list.slice(0, -1)).slice(-ROW.n), reading };
}

// ——— the two looks at the shelf: the wall's picture, and the close one (k times, from x0,y0 of the wall's picture) ———
const toZ = ([x, y]) => [(x - ZOOM.x0) * ZOOM.k, (y - ZOOM.y0) * ZOOM.k];
function looks(st) {
  const row = item(st, "bibliothek.row"), face = item(st, "bibliothek.face"), plate = item(st, "bibliothek.plate");
  if (!row) return null;
  const a = { row, face, plate };
  return { wall: { strip: ROW, row: row.quad, face: face?.quad, plate: plate?.quad, a },
    close: { strip: ZOOM.strip, row: row.quad.map(toZ), face: face?.quad.map(toZ), plate: plate?.quad.map(toZ), a } };
}
const rowX = (q, m) => q[0][0] + ((q[1][0] - q[0][0]) * m) / (ROW.n * ROW.pitch);
const spineRect = (q, i) => [rowX(q, i * ROW.pitch), q[0][1], rowX(q, i * ROW.pitch + ROW.w), q[3][1]];

// The wall's strip, only where it shows the books (11-30, 複查 F4): in the turn from the threshold the strip is carried on one
// plane over the room drawn by depth, and what it holds as rendered round the books — the posts, the boards, the books on the
// shelf below — showed as a box out of step at its edges. So it is masked to where it differs from the wall's own picture
// (the books, their shadow in the velvet, the ribbon; the grain left out, thin slivers dropped), grown and feathered over the
// velvet (編輯部自訂): at rest the same picture as before. Made once from noon (the books stand where they stand at every
// hour) when the room is first drawn; until it is ready, the strip as before.
let MASK = null, MASKING = false;
function filt(a, w, h, r, op) { // over rows, then columns: the mean, min or max of 2r + 1 (edges held)
  const f2 = op === "min" ? Math.min : Math.max, t = new Float32Array(a.length), o = new Float32Array(a.length);
  const pass = (src, dst, n, m, at) => {
    for (let l = 0; l < n; l++) for (let k = 0; k < m; k++) {
      let s = op === "mean" ? 0 : src[at(l, k)];
      for (let j = -r; j <= r; j++) { const v = src[at(l, Math.max(0, Math.min(m - 1, k + j)))]; s = op === "mean" ? s + v : f2(s, v); }
      dst[at(l, k)] = op === "mean" ? s / (2 * r + 1) : s;
    }
  };
  pass(a, t, h, w, (l, k) => l * w + k);
  pass(t, o, w, h, (l, k) => k * w + l);
  return o;
}
function mask() {
  const S = ST[SHELF];
  if (MASK || MASKING || typeof document === "undefined" || !S?.slots?.noon || !ROW.slots.noon) return MASK;
  MASKING = true;
  const load = (src) => { const i = new Image(); i.src = src; return (i.decode ? i.decode() : new Promise((r, j) => { i.onload = r; i.onerror = j; })).then(() => i); };
  Promise.all([load(DIR + ROW.slots.noon), load(DIR + S.slots.noon)]).then(([sa, sb]) => {
    const [x0, y0, x1, y1] = ROW.box, w = x1 - x0, h = y1 - y0, c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d");
    const px = (...a) => { x.clearRect(0, 0, w, h); x.drawImage(...a); return x.getImageData(0, 0, w, h).data; };
    const pa = px(sa, 0, 0, w, h), pb = px(sb, x0, y0, w, h, 0, 0, w, h);
    let m = new Float32Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = Math.max(Math.abs(pa[4 * i] - pb[4 * i]), Math.abs(pa[4 * i + 1] - pb[4 * i + 1]), Math.abs(pa[4 * i + 2] - pb[4 * i + 2]));
    m = filt(m, w, h, 1, "mean");
    // only round his shelf and below the book facing out (its ribbon): not what stands before the wall at the strip's foot
    const rq = item(S, "bibliothek.row"), fq = item(S, "bibliothek.face"), R = rq ? bb(rq.quad) : [x0, y0, x1, y1], Q = fq ? bb(fq.quad) : R;
    const keep = (X, Y) => (X >= Math.min(R[0], Q[0]) - 14 && X <= Math.max(R[2], Q[2]) + 14 && Y <= Math.max(R[3], Q[3]) + 14) || (X >= Q[0] - 6 && X <= Q[2] + 6);
    for (let i = 0; i < m.length; i++) m[i] = m[i] > 12 && keep(x0 + (i % w), y0 + Math.floor(i / w)) ? 1 : 0;
    m = filt(filt(m, w, h, 2, "min"), w, h, 6, "max");
    m = filt(filt(m, w, h, 3, "mean"), w, h, 3, "mean");
    const d = x.createImageData(w, h);
    for (let i = 0; i < m.length; i++) d.data[4 * i + 3] = Math.round(m[i] * 255);
    x.putImageData(d, 0, 0);
    c.toBlob((bl) => { if (bl) MASK = URL.createObjectURL(bl); else MASKING = false; });
  }).catch(() => { MASKING = false; });
  return null;
}

// a window onto a look's strip (its books as rendered) from x0 to x1 of that look's picture
function strip(L, x0, x1, mix) {
  const [bx0, by0, bx1, by1] = L.strip.box, a = Math.max(bx0, x0), b = Math.min(bx1, x1);
  if (b - a < 1) return "";
  const mk = L.strip === ROW && mask(), ms = mk ? `;-webkit-mask-image:url(${mk});mask-image:url(${mk});-webkit-mask-size:100% 100%;mask-size:100% 100%` : "";
  const im = (k) => `<img data-k="${k}" src="${DIR + L.strip.slots[mix[k]]}" style="position:absolute;top:0;max-width:none;left:${f(bx0 - a)}px;width:${bx1 - bx0}px;height:${by1 - by0}px${k === "b" ? `;opacity:${f(mix.t)}` : ""}${ms}" alt="" draggable="false">`;
  return `<div class="pl-bibliothek-sp" style="overflow:hidden;left:${f(a)}px;top:${by0}px;width:${f(b - a)}px;height:${by1 - by0}px">${im("a")}${im("b")}</div>`;
}
// what is laid on a look: the brass's words, the books from the strip, the gold on their spines and on the cover
function books(L, d, c) {
  const { face, spines } = arrange(d), lr = c.lit(L.a.row, c.mix);
  let s = "";
  if (L.plate) s += `<div class="pl-bibliothek-plate" style="--l:${f(c.lit(L.a.plate, c.mix))};transform:${c.quadMatrix(560, 95, L.plate)}"><span><i>Ex Libris</i>知更鳥藏書</span></div>`;
  if (spines.length) s += strip(L, L.strip.box[0], spineRect(L.row, spines.length - 1)[2] + 1.5, c.mix);
  if (face && L.face) s += strip(L, bb(L.face)[0] - 12, L.strip.box[2], c.mix);
  spines.forEach((e, i) => { // the title between the spine's two raised bands
    const [x0, y0, x1, y1] = spineRect(L.row, i), h = y1 - y0, t0 = y0 + h * 0.183, t1 = y0 + h * 0.817;
    const n = [...e.title].length || 1, fs = Math.min(42, Math.floor(182 / (n * 1.04)));
    s += `<div class="pl-bibliothek-t" data-gold style="color:${gold(lr)};transform:${c.quadMatrix(57, 190, [[x0, t0], [x1, t0], [x1, t1], [x0, t1]])}"><b style="font-size:${fs}px">${esc(e.title)}</b></div>`;
  });
  if (face && L.face) { // the cover: the robin in the rayed medallion (rendered), title, author, the years read
    const n = [...face.title].length || 1, fs = Math.min(22, Math.floor(150 / (n * 1.12))); // inside the cover's inner gilt frame (170 mm)
    const y0 = Number(String(face.start || "").slice(0, 4)), y1 = Number(String(face.done || "").slice(0, 4)) || y0;
    s += `<div class="pl-bibliothek-c" data-gold style="color:${gold(c.lit(L.a.face, c.mix) * 1.05)};transform:${c.quadMatrix(210, 300, L.face)}">`
      + `<svg viewBox="6 16 54 38" aria-hidden="true">${ROBIN}</svg><b style="font-size:${fs}px">${esc(face.title)}</b><i>${esc(face.author)}</i>`
      + `${y0 ? `<u>${y1 && y1 !== y0 ? `${roman(y0)} · ${roman(y1)}` : roman(y0)}</u>` : ""}</div>`;
  }
  return s;
}

export function overlay(id, d, c) {
  if (id !== SHELF || empty(d)) return "";
  const L = looks(c.st);
  return L ? books(L.wall, d, c) : "";
}

// ——— a tap: what was tapped comes forward (a copy, enlarging toward the middle and fading), its place shows empty ———
// copy / hole: { srcs: [this hour's picture, the next], t: the fade between them, box: [x, y, w, h] of those pictures }
const pair = (p, [x0, y0]) => p.srcs.map((s, k) => `<img src="${s}" style="left:${f(p.box[0] - x0)}px;top:${f(p.box[1] - y0)}px;width:${p.box[2]}px;height:${p.box[3]}px${k ? `;opacity:${f(p.t)}` : ""}" alt="">`).join("");
function lift(root, into, rect, copy, hole, href) {
  if (!into || calm()) { location.hash = href; return; }
  const [x0, y0, x1, y1] = rect, box = `left:${f(x0)}px;top:${f(y0)}px;width:${f(x1 - x0)}px;height:${f(y1 - y0)}px`;
  const tmp = document.createElement("div");
  tmp.innerHTML = (hole ? `<div class="pl-bibliothek-lift hole" style="${box}">${pair(hole, [x0, y0])}</div>` : "") + `<div class="pl-bibliothek-lift" style="${box}">${pair(copy, [x0, y0])}</div>`;
  const els = [...tmp.children]; into.append(...els);
  const me = els.at(-1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = (402 - cx) * 0.42, dy = (800 - cy) * 0.42;
  root.classList.add("moving");
  let done = false;
  const go = () => { if (done) return; done = true; root.classList.remove("moving"); location.hash = href; setTimeout(() => els.forEach((e) => e.remove()), 400); };
  setTimeout(go, 700); // the page opens even if the animation's end never comes (a hidden tab)
  me.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${f(dx * 0.6)}px,${f(dy * 0.6)}px) scale(1.35)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${f(dx)}px,${f(dy)}px) scale(1.8)`, opacity: 0 }], { duration: 520, easing: "cubic-bezier(.3,.1,.3,1)" }).finished.catch(() => {}).then(go);
}

const pc = ([x, y, w, h]) => `left:${f((x / 804) * 100)}%;top:${f((y / 1748) * 100)}%;width:${f((w / 804) * 100)}%;height:${f((h / 1748) * 100)}%`;
const ease = "cubic-bezier(.45,0,.2,1)";

export function wire(root, id, d, c) {
  const st = c.st, gone = [];
  if (!empty(d)) mask(); // (made while standing anywhere in the room: ready before the turn to the wall)
  // the dust sheets: remember an empty room; the first time it is seen with a book in it, they slide off (once)
  if (empty(d)) { try { store.set(K_EMPTY, 1); } catch { /* private mode */ } }
  else if (store.get(K_EMPTY, 0) && !store.get(K_UNVEILED, 0)) {
    const v = (st.variants || []).find((x) => x.when === "empty"), ov = root.querySelector(".pl-st .pl-ov");
    if (v && ov) {
      store.set(K_UNVEILED, 1);
      const im = document.createElement("img"); im.className = "pl-bibliothek-drape"; im.alt = ""; im.src = DIR + v.slots[c.mix.t > 0.5 ? c.mix.b : c.mix.a];
      ov.append(im);
      if (calm()) im.remove();
      else im.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(0)", opacity: 1, offset: 0.25 }, { transform: "translateY(26px)", opacity: 0 }],
        { duration: 2600, easing: "cubic-bezier(.45,0,.4,1)" }).finished.catch(() => {}).then(() => im.remove());
    }
  }
  if (id !== SHELF || empty(d)) { resume = null; return null; }
  const L = looks(st), mk = item(st, "bibliothek.marks");
  if (!L) return null;
  const { face, spines, reading } = arrange(d);
  const box = root.querySelector(".pl-box"), stEl = () => root.querySelector(".pl-st");
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const mixNow = () => { const [a, b] = ims(); return { a: slotOf(a?.src) || c.mix.a, b: slotOf(b?.src) || c.mix.b, t: Number(b?.style.opacity || 0) }; };
  const srcs = (slots, m) => [DIR + slots[m.a], DIR + slots[m.b]];
  const K = ZOOM.k, O = [(ZOOM.x0 * K) / (K - 1), (ZOOM.y0 * K) / (K - 1)]; // the point that stays put as the wall enlarges onto the close look
  const SB = ZOOM.strip.box, stripBox = [SB[0], SB[1], SB[2] - SB[0], SB[3] - SB[1]];

  // the wall: his shelf (a tap looks closer) and the notebook on the desk
  const wallTaps = document.createElement("div"); wallTaps.className = "pl-bibliothek-tap";
  const rb = bb(L.wall.row), fb = L.wall.face ? bb(L.wall.face) : rb, pb = L.wall.plate ? bb(L.wall.plate) : rb;
  const bx0 = Math.min(rb[0], pb[0]) - 14, bay = [bx0, pb[1] - 12, Math.max(fb[2], rb[2]) + 16 - bx0, rb[3] + 70 - (pb[1] - 12)];
  const mr = mk ? bb(mk.quad) : null;
  wallTaps.innerHTML = `<a href="#/shelf" data-do="close" style="${pc(bay)}" aria-label="知更鳥藏書：讀完 ${(d.books || []).length} 冊${reading ? `，正在讀《${esc(reading.title)}》` : ""}，走近看"></a>`
    + (mr ? `<a href="#/marks" data-do="marks" style="${pc([mr[0] - 10, mr[1] - 16, mr[2] - mr[0] + 20, mr[3] - mr[1] + 32])}" aria-label="劃線本"></a>` : "");
  // the close look: built when first wanted, over the wall's picture
  let zoomed = false, zl = null, closeTaps = null;
  const buildClose = () => {
    const m = mixNow();
    zl = document.createElement("div"); zl.className = "pl-bibliothek-zoom"; zl.style.opacity = "0";
    zl.innerHTML = `<img class="pl-bibliothek-zim" src="${DIR + ZOOM.slots[m.a]}" alt="" draggable="false"><img class="pl-bibliothek-zim" src="${DIR + ZOOM.slots[m.b]}" style="opacity:${f(m.t)}" alt="" draggable="false"><div class="pl-bibliothek-zov">${books(L.close, d, { ...c, mix: m })}</div>`;
    box.append(zl);
    const links = [], q = L.close.row, p = rowX(q, ROW.pitch) - rowX(q, 0);
    spines.forEach((e, i) => { // each spine its own slice of the row (the two ends a little wider)
      const r = spineRect(q, i), g = (p - (r[2] - r[0])) / 2, l = i ? r[0] - g : r[0] - 18, rr = i < spines.length - 1 ? r[2] + g : r[2] + 18;
      links.push([`#/shelf/${e.slug}`, `《${e.title}》`, [l, r[1] - 24, rr - l, r[3] - r[1] + 48], [r[0] - 2, r[1] - 8, r[2] + 2, r[3] + 6]]);
    });
    if (face && L.close.face) { const r = bb(L.close.face); links.push([`#/shelf/${face.slug}`, `《${face.title}》${reading && face.slug === reading.slug ? "，正在讀" : ""}`, [r[0] - 18, r[1] - 20, r[2] - r[0] + 36, r[3] - r[1] + 120], [r[0] - 12, r[1] - 10, SB[2], SB[3]]]); }
    closeTaps = document.createElement("div"); closeTaps.className = "pl-bibliothek-tap close"; closeTaps.hidden = true;
    closeTaps.innerHTML = `<button type="button" class="pl-bibliothek-away" aria-label="退回書牆"></button>` + links.map(([href, label, rect]) => `<a href="${esc(href)}" style="${pc(rect)}" aria-label="${esc(label)}"></a>`).join("");
    [...closeTaps.querySelectorAll("a")].forEach((a, i) => a.addEventListener("click", (e) => {
      e.preventDefault();
      if (root.classList.contains("moving")) return;
      const [href, , , rect] = links[i], m2 = mixNow();
      resume = href;
      lift(root, zl, rect, { srcs: srcs(ZOOM.strip.slots, m2), t: m2.t, box: stripBox }, { srcs: srcs(ZOOM.slots, m2), t: m2.t, box: [0, 0, 804, 1748] }, href);
    }));
    closeTaps.querySelector(".pl-bibliothek-away").addEventListener("click", () => far(true));
    let y0 = null; // a swipe up steps back to the wall (and no further: the palace's own swipe is not told; 社長 12-05 退回改往上滑)
    closeTaps.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    closeTaps.addEventListener("touchend", (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; e.stopPropagation(); if (dy < -60) far(true); }, { passive: true });
    wallTaps.after(closeTaps);
  };
  const anim = (el, kf, ms) => el.animate(kf, { duration: ms, easing: ease, fill: "forwards" });
  const both = (a, b, ms) => Promise.race([Promise.all([a.finished, b.finished]).catch(() => {}), new Promise((r) => setTimeout(r, ms + 200))]);
  async function near(animate) {
    if (zoomed) return; zoomed = true;
    if (!zl) buildClose();
    await Promise.all([...zl.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : 0)));
    const s = stEl(); if (!s || !zoomed || !zl) return;
    s.style.transformOrigin = `${f(O[0])}px ${f(O[1])}px`;
    wallTaps.hidden = true; closeTaps.hidden = false;
    if (!animate || calm()) { s.style.transform = `scale(${K})`; zl.style.opacity = "1"; return; }
    root.classList.add("moving");
    const a1 = anim(s, [{ transform: "scale(1)" }, { transform: `scale(${K})` }], 720), a2 = anim(zl, [{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }], 720);
    await both(a1, a2, 720);
    s.style.transform = `scale(${K})`; zl.style.opacity = "1"; a1.cancel(); a2.cancel();
    root.classList.remove("moving");
  }
  async function far(animate) {
    if (!zoomed) return; zoomed = false; resume = null;
    const s = stEl(); if (closeTaps) closeTaps.hidden = true; wallTaps.hidden = false;
    if (!s || !zl) return;
    if (!animate || calm()) { s.style.transform = ""; zl.style.opacity = "0"; return; }
    root.classList.add("moving");
    const a2 = anim(zl, [{ opacity: 1 }, { opacity: 0 }], 180), a1 = anim(s, [{ transform: `scale(${K})` }, { transform: "scale(1)" }], 620);
    await both(a1, a2, 620);
    s.style.transform = ""; zl.style.opacity = "0"; a1.cancel(); a2.cancel();
    root.classList.remove("moving");
  }
  wallTaps.querySelector('[data-do="close"]').addEventListener("click", (e) => { e.preventDefault(); if (!root.classList.contains("moving")) near(true); });
  wallTaps.querySelector('[data-do="marks"]')?.addEventListener("click", (e) => {
    e.preventDefault();
    if (root.classList.contains("moving")) return;
    const m = mixNow();
    lift(root, root.querySelector(".pl-st .pl-ov"), [mr[0] - 6, mr[1] - 18, mr[2] + 6, mr[3] + 10], { srcs: srcs(st.slots, m), t: m.t, box: [0, 0, 804, 1748] }, null, "#/marks");
  });
  root.querySelector(".pl-hot")?.after(wallTaps);
  gone.push(() => { wallTaps.remove(); closeTaps?.remove(); zl?.remove(); const s = stEl(); if (s) s.style.transform = ""; });
  // close: the back arrow steps back to the wall first
  const backFirst = (e) => { if (zoomed && e.target.closest?.(".pl-back")) { e.preventDefault(); e.stopPropagation(); far(true); } };
  root.addEventListener("click", backFirst, true); gone.push(() => root.removeEventListener("click", backFirst, true));
  // leaving (the palace walks on: its station changes): the close look goes at once
  const leave = new MutationObserver(() => { if (root.dataset.at !== SHELF && zl) { zoomed = false; zl.remove(); zl = null; closeTaps?.remove(); closeTaps = null; } });
  leave.observe(root, { attributes: true, attributeFilter: ["data-at"] }); gone.push(() => leave.disconnect());
  // the hour: when enfilade.js changes the room's two pictures, the strips, the close picture and the gold follow
  const sync = () => {
    const m = mixNow(); if (!ROW.slots[m.a] || !ROW.slots[m.b]) return;
    const set = (img, src) => { if (img && !img.src.endsWith(src)) img.src = DIR + src; };
    const pairs = (sel, slots) => root.querySelectorAll(sel).forEach((el) => { const [ia, ib] = el.querySelectorAll("img"); set(ia, slots[m.a]); set(ib, slots[m.b]); if (ib) ib.style.opacity = f(m.t); });
    pairs(".pl-st .pl-bibliothek-sp", ROW.slots);
    if (zl) { const [za, zb] = zl.querySelectorAll(".pl-bibliothek-zim"); set(za, ZOOM.slots[m.a]); set(zb, ZOOM.slots[m.b]); zb.style.opacity = f(m.t); pairs(".pl-bibliothek-zoom .pl-bibliothek-sp", ZOOM.strip.slots); }
    const lr = c.lit(L.wall.a.row, m), lf = L.wall.a.face ? c.lit(L.wall.a.face, m) * 1.05 : lr;
    root.querySelectorAll(".pl-bibliothek-t[data-gold]").forEach((el) => { el.style.color = gold(lr); });
    root.querySelectorAll(".pl-bibliothek-c[data-gold]").forEach((el) => { el.style.color = gold(lf); });
    if (L.wall.a.plate) root.querySelectorAll(".pl-bibliothek-plate").forEach((el) => el.style.setProperty("--l", f(c.lit(L.wall.a.plate, m))));
  };
  const mo = new MutationObserver(sync);
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());
  // the close pictures decoded while the wall stands still, so the first look closer does not wait
  setTimeout(() => { const m = mixNow(); for (const s of [...srcs(ZOOM.slots, m), ...srcs(ZOOM.strip.slots, m)]) { const i = new Image(); i.decoding = "async"; i.src = s; } }, 600);
  if (resume) { resume = null; near(false); } // straight back from a book opened close: still close (once)
  return () => gone.forEach((g) => g());
}
