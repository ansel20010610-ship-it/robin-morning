// 長廊畫廊 Galerie (宮殿穿堂, 派工 04; 2026-11-30). The owner: 「再做一個房間」, then, asked whether to see samples first,
// 「直接做最好的」 — so the arrangement is the 畫廊 window's own (編輯部自訂): the north wall (on the left) hung salon-style,
// gilt frames on red damask, a brass picture light over each. The frames are salon.js museumFrame's (the owner,
// 2026-11-23: 「美術館點進去畫框要和外面一樣」, 「跟著換成房間的紅花緞」): pale gilt, narrow, leaves turned out of the
// corners, a crest above and below the largest ones, on the damask of the work's own page. The newest work is the
// largest, in the middle of the first stretch of wall (galerie.wall0, #/museum), at the eye's height, under its light
// (the owner, 2026-11-19: 「先Ｂ點進去Ａ」); the older ones on along the wall into the gallery.
// 最大那幅前面的地板空著，留給引擎寫在畫面下方的房名（社長 11-30「我不要有museum的牌子 因為之後會有字 設計的時候要考慮進去」）。
// 件數照舊只在門楣下的銅牌（引擎的 DRAWERS）；空房間由白布表示。
//
// The rendered wall is bare (共同底子/blender rooms/galerie.py). Three more renderings of each station hang every place on
// it, with tall, upright and wide frames (galerie_fullT / P / L); post/galerie_hang.py cut each frame
// out of them with its shadow, fading into the wall (assets/palace/galerie.hang.js, VIEW). A place shows its frame as
// soon as a work hangs in it, in the frame nearest the work's own shape; the work itself (its picture, museum.js's) lies
// on the frame's wine velvet at its own proportions — nothing of it is cut off (a work far wider or taller than any frame
// lies on an ivory mount inside it, as a drawing would) — and takes the light of the hour from the
// velvet under it (dimmer at dusk, at night bright under its lamp, lighter at the top). The wall holds CAP works: the
// newest; the older ones are still one ‹ › away on each work's own page (museum.js roomHtml).
//
// A swipe walks along the wall (galerie.wall0 … wall3, one station apart, the same height and heading; the picture
// follows the finger: a swipe to the left walks on, deeper into the gallery): the engine walks the camera there by depth
// (slide() → enfilade.js walkAlong; the owner, 2026-11-30 14:1x: 「我要彷彿真的在走」; 一、8), the frames and the works
// carried with the wall (along()); where it cannot, the picture simply changes. A tap on a work opens its page, #/museum/<date> (toWork(),
// also a placeholder for the engine's walk up to the picture; the owner 15:0x: 「轉身我也想要彷彿是真的轉身」); back
// from it, the wall is where it was. A work not yet seen here is hung on its hook once (salon.js arrive; rm.salon.seen).
// Empty, the largest frame alone hangs under a dust sheet (the station's `empty` variant, chosen by enfilade.js); the first
// time it is seen with a work, the sheet slides off.
import { esc, store } from "../util.js";
import { calm } from "../motion.js";
import { arrive } from "../salon.js";
import * as P from "../palace/suite.js";
import { CAP, ASPECT, CELLS, VIEW } from "../palace/galerie.hang.js";

const DIR = "assets/palace/", ENTRY = "galerie.wall0";
const SECS = Object.keys(P.ST).filter((k) => /^galerie\.wall\d+$/.test(k)).sort((a, b) => Number(a.slice(12)) - Number(b.slice(12)));
const K_EMPTY = "palace.galerie.sawEmpty", K_UNVEILED = "palace.galerie.unveiled"; // store adds "rm." (localStorage rm.palace.galerie.*)
const NOON = 0.76;      // a work's picture at noon: this much of its own brightness (the gallery's light, BASE_EV 乙)
const MOUNT = 0.72;     // a work filling less of its frame's sight than this (far wider or taller than any frame) lies on an ivory mount
const TINT = { sunrise: 0.03, golden: 0.05, dusk: 0.08, night: 0.10 }; // the lamps' warm light over the picture
const f = (n) => (Math.round(n * 100) / 100).toString();
let resume = null; // { date, sec }: the work opened from the wall, and the stretch it was tapped on; straight back from it, the wall is where it was
if (typeof addEventListener === "function") addEventListener("hashchange", () => {
  const m = location.hash.match(/^#\/museum\/(\d{4}-\d{2}-\d{2})/);
  if (m && resume) resume.date = m[1]; // ‹ › on the work's page: back from there, to that one's stretch of wall
  else if (!m && !/^#\/museum\/?$/.test(location.hash)) resume = null;
});

if (typeof document !== "undefined" && !document.querySelector('link[data-room="galerie"]')) { // the room's own styles (收尾 may fold them into style.css)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/rooms/galerie.css"; l.dataset.room = "galerie"; document.head.append(l);
}

const works = (d) => (Array.isArray(d.museum) ? d.museum : []); // app.js museum(): the works read, newest first
const empty = (d) => { const x = (d.drawers || []).find(([k]) => k === "museum"); return Boolean(x) && !x[2]; };
const ratio = (a) => (a.hero?.width > 0 && a.hero?.height > 0 ? a.hero.width / a.hero.height : 0.8); // museum.js's
const pic = (a) => a.hero?.thumb || a.hero?.src || "";
// the frame nearest the work's own shape (rooms/galerie.py shape_of: the bounds are the two frames' geometric mean)
const shapeOf = (w) => { const r = ratio(w.a); return r < Math.sqrt(ASPECT.T * ASPECT.P) ? "T" : r < Math.sqrt(ASPECT.P * ASPECT.L) ? "P" : "L"; };
const slotOf = (src) => (String(src || "").match(/\/([a-z]+)\.[0-9a-f]{8}\.webp(?:$|\?)/) || [])[1] || null;
const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const secOf = (i) => CELLS[i]?.sec ?? 0;
// a box carried onto four corners: a plain 2D matrix when they make a rectangle's image under no perspective (the wall seen
// square on: one layer less for each work), else enfilade.js's matrix3d
const flat = (q) => Math.abs(q[0][0] + q[2][0] - q[1][0] - q[3][0]) < 0.05 && Math.abs(q[0][1] + q[2][1] - q[1][1] - q[3][1]) < 0.05;
const carry = (w, h, q, c) => (flat(q) ? `matrix(${[(q[1][0] - q[0][0]) / w, (q[1][1] - q[0][1]) / w, (q[3][0] - q[0][0]) / h, (q[3][1] - q[0][1]) / h, q[0][0], q[0][1]].map((v) => +v.toFixed(6)).join(",")})` : c.quadMatrix(w, h, q));
const reach = (d) => Math.min(SECS.length - 1, Math.max(0, ...works(d).slice(0, CAP).map((_, i) => secOf(i)))); // the farthest stretch with a work on it

// ——— a work's light: from the velvet under it in the rendered frames (top and bottom of the sight), relative to noon ———
function shade(e, mix) {
  const L = e.l; if (!L || !L.noon) return { a: [1 - NOON, 1 - NOON], tint: 0 };
  const ref = Math.max(8, (L.noon[0] + L.noon[1]) / 2);
  const m = (k, j) => Math.min(1, (NOON * (L[k] || L.noon)[j]) / ref);
  const at = (j) => m(mix.a, j) * (1 - mix.t) + m(mix.b, j) * mix.t;
  return { a: [1 - at(0), 1 - at(1)], tint: (TINT[mix.a] || 0) * (1 - mix.t) + (TINT[mix.b] || 0) * mix.t };
}
const shadeBg = (s) => `linear-gradient(rgba(26,14,6,${f(s.a[0])}),rgba(26,14,6,${f(s.a[1])}))${s.tint ? `,linear-gradient(rgba(255,168,84,${f(s.tint)}),rgba(255,168,84,${f(s.tint)}))` : ""}`;

// ——— what is laid on a station of the gallery: each work's frame cut from the hung picture, the work on its velvet ———
const LIFT = "translateY(-64px) rotate(-1.5deg)"; // salon.js arrive's pose (rise 64 picture px, leaning 1.5°): drawn so, the turn carries it lifted
// the work not yet seen here (app.js freshIn) and not yet marked seen since this palace was drawn: its place, or -1
function dueOf(d) {
  const f = d.fresh?.museum, kept = store.get("salon.seen", null)?.museum;
  if (!f || (Array.isArray(kept) && kept.includes(f))) return -1;
  const i = works(d).slice(0, CAP).findIndex((w) => w.date === f);
  return i;
}
function hang(id, d, mix, c, lift = -1) {
  const V = VIEW[id] || { cells: {}, sprite: {} };
  const list = works(d).slice(0, CAP);
  let s = "";
  list.forEach((w, i) => {
    const k = shapeOf(w), e = V.cells[i]?.[k], sp = V.sprite[k];
    if (!e || !sp) return;
    const [x0, y0, x1, y1] = e.box, im = (j) => `<img data-k="${j}" src="${DIR + sp.slots[mix[j]]}" style="left:${-e.at[0]}px;top:${-e.at[1]}px;width:${sp.size[0]}px;height:${sp.size[1]}px${j === "b" ? `;opacity:${f(mix.t)}` : ""}" alt="" draggable="false">`;
    let p = "";
    const src = pic(w.a);
    if (e.q && src) { // the work on the velvet, at its own proportions (contained in the sight; museum.js crops nothing either)
      const sw = CELLS[i].s[k][0], sh = CELLS[i].s[k][1], bw = 600, bh = Math.round((600 * sh) / sw), r = ratio(w.a);
      const fit = (W, H) => (r > W / H ? [W, W / r] : [H * r, H]), [cw, ch] = fit(bw, bh), mount = (cw * ch) / (bw * bh) < MOUNT;
      const m = mount ? Math.round(Math.min(bw, bh) * 0.09) : 0, [iw, ih] = mount ? fit(bw - 2 * m, bh - 2 * m) : [cw, ch], ix = (bw - iw) / 2, iy = (bh - ih) / 2;
      const sh_ = shadeBg(shade(e, mix));
      p = `<div class="pl-galerie-p" style="width:${bw}px;height:${bh}px;transform:${carry(bw, bh, e.q, c)}">${mount ? `<b class="pl-galerie-mount"><i style="background:${sh_}"></i></b>` : ""}<span style="left:${f(ix)}px;top:${f(iy)}px;width:${f(iw)}px;height:${f(ih)}px"><img src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer" draggable="false"><i style="background:${sh_}"></i></span></div>`;
    }
    s += `<div class="pl-galerie-w" data-i="${i}" data-k="${k}" data-date="${esc(w.date)}" style="transform-origin:${f((x0 + x1) / 2)}px ${f(y0)}px${i === lift ? `;transform:${LIFT}` : ""}"><div class="pl-galerie-f" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px">${im("a")}${im("b")}</div>${p}</div>`;
  });
  return s;
}

// the sheet still over the largest frame, to slide off once now that a work hangs there (drawn with the station, so the
// turn into it carries the sheet and nothing appears or vanishes as it ends)
const veiled = (id, d) => id === ENTRY && !empty(d) && store.get(K_EMPTY, 0) && !store.get(K_UNVEILED, 0);
export function overlay(id, d, c) {
  const due = id === ENTRY && !veiled(id, d) ? dueOf(d) : -1;
  let s = hang(id, empty(d) ? { ...d, museum: [] } : d, c.mix, c, due >= 0 && secOf(due) === 0 ? due : -1);
  const D = veiled(id, d) && VIEW[ENTRY]?.drape; // only the sheet (and its shadow), cut from the empty room's picture: it alone slides off
  if (D) s += `<div class="pl-galerie-drape" style="left:${D.box[0]}px;top:${D.box[1]}px;width:${D.box[2] - D.box[0]}px;height:${D.box[3] - D.box[1]}px"><img src="${DIR + D.slots[c.mix.t > 0.5 ? c.mix.b : c.mix.a]}" alt="" draggable="false"></div>`;
  return s;
}

// ——— walking along the wall (一、8): the engine walks the camera there by depth (enfilade.js walkAlong); the stretch reached
// is drawn (L.show) under the walk's last frame, which goes once that stretch is shown. Where the walk cannot be drawn so (no
// WebGL2, 減少動態, its pictures not on the GPU in time, the GPU lost on the way) the picture simply changes, as before.
// slide(layer, from, to): from one stretch of wall to the next (`to` − `from` = ±1). Only this block moves the view.
async function slide(L, from, to) {
  const end = L.along ? await L.along(SECS[from], SECS[to]) : false; // (the engine's walkAlong, handed in with wire's ctx: not imported, one enfilade.js only)
  if (end === null || L.dead) return; // 走的當中宮殿重畫、離開，或引擎接著走去別站（按收藏、返回）：那邊收拾
  L.show(to, typeof end === "function" ? end : null);
}

// 沿牆走時引擎問房間的兩件事（enfilade.js walkAlong 的 along；兩站各自那一面由引擎照牆的平面帶著走）：
//  px：畫框與作品整段走下來在畫面上移幾 px（畫心四角 q 在兩站的位置差，兩站都看得到的那幾格平均；框面比牆近幾公分，引擎拿它算平面的
//      深度，畫框才不會在牆上滑）。
//  each(t, a, b)：走到 t（0＝A、1＝B，照位置）時每一格怎麼畫。兩站裁的那兩塊樣子差一點（框的立體邊兩站看的角度不同），兩頭各用那一站
//      原本的那塊，出發與到站那一格不跳。一站裁到畫面邊上的框缺一截（box 碰到 0 或 804），切口一走進畫面就破相，所以只在切口還在畫面外、
//      或離邊 EDGE 以內時用它：兩塊都完整的整段從 A 慢慢換成 B；A 那塊會破的，頭一小段（切口走進 EDGE 以前）就換成 B；B 那塊會破的，
//      最後一小段才換；兩塊都會破的，B 在頭一小段疊上來、A 到最後一小段才退，中間兩塊疊在同一個位置，缺的那截由另一塊補上。
//      淡入淡出只動框（.pl-galerie-f）和畫（.pl-galerie-p）這兩小塊、整段夾在 0.004～0.999：動整格（.pl-galerie-w 是整張 804×1748）的透明度，
//      WebKit 每格開一張整頁大的圖層，走到一半卡 88～109 ms、2→3 那段整個停 2 秒；剛好 0 或 1 換到中間值，那一層也要重做（12-07 量的）。
const EDGE = 60; // 編輯部自訂：切口離畫面邊 60 px（站圖像素，手機上 30 pt）以內，換的時候看得到也只在邊上一瞬
export function along(A, B, d) {
  const VA = VIEW[A], VB = VIEW[B];
  if (!VA || !VB) return {};
  const list = works(d).slice(0, CAP), dx = [];
  list.forEach((w, i) => { const k = shapeOf(w), a = VA.cells[i]?.[k]?.q, b = VB.cells[i]?.[k]?.q; if (a && b) a.forEach((p, j) => dx.push(b[j][0] - p[0])); });
  const px = dx.length ? dx.reduce((s, v) => s + v, 0) / dx.length : 0, m = px ? Math.min(0.5, EDGE / Math.abs(px)) : 0.5;
  const cutL = (b) => Boolean(b) && b[0] <= 0.5, cutR = (b) => Boolean(b) && b[2] >= 803.5;
  const parts = (w) => [...w.children].filter((e) => e.matches(".pl-galerie-f, .pl-galerie-p"));
  const op = (els, v) => { const s = Math.min(0.999, Math.max(0.004, v)).toFixed(3); for (const e of els) if (e.style.opacity !== s) e.style.opacity = s; };
  let fade = null;
  return { px, each(t, oa, ob) {
    if (!fade) {
      fade = [];
      const byI = (o) => new Map([...o.querySelectorAll(".pl-galerie-w[data-i]")].map((el) => [el.dataset.i, el]));
      const mb = byI(ob);
      for (const [i, a] of byI(oa)) {
        const b = mb.get(i);
        if (!b) continue; // 只有一站畫了它：整段用那一塊（另一站看不到它，所以它的切口一直在畫面外）
        const k = a.dataset.k, ba = VA.cells[i]?.[k]?.box, bb = VB.cells[i]?.[k]?.box;
        // 牆往左移（往深處走，px < 0）：A 那塊右邊的切口會走進畫面、B 那塊左邊的切口要到最後才走出去；往回走反過來
        const aOk = px < 0 ? !cutR(ba) : !cutL(ba), bOk = px < 0 ? !cutL(bb) : !cutR(bb);
        // B 在 [b0, b1] 疊上來、A 在 [a0, a1] 退（B 那層在上面）：B 先上到幾乎滿、A 才開始退，兩塊各半透明時牆不會透出來
        const [w0, w1] = aOk && bOk ? [0, 1] : bOk ? [0, m] : [1 - m, 1], L = w1 - w0;
        const [a0, a1, b0, b1] = aOk || bOk ? [w0 + 0.5 * L, w1, w0, w0 + 0.6 * L] : [1 - m, 1, 0, m];
        const pa = parts(a), pb = parts(b);
        for (const e of [...pa, ...pb]) e.style.willChange = "opacity";
        fade.push([pa, pb, a0, a1, b0, b1]);
      }
    }
    const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    for (const [pa, pb, a0, a1, b0, b1] of fade) { op(pa, 1 - ss((t - a0) / (a1 - a0))); op(pb, ss((t - b0) / (b1 - b0))); }
  } };
}

// ——— a tap on a work: the engine's camera takes it in (enterSub; 二、4, as 書房's books in the near view) ———
// 牆是正對著看的平面：把現在顯示的那一段牆（sec 0 是站圖 .pl-st，其他段是 .pl-galerie-side）照那一幅的畫心放大，就跟走到畫前一樣，
// 所以用引擎「近看裡點」那一種（{ href, layer, rect }，rect＝畫心在那一層的框，站圖像素），引擎不用改。退回時 wire 叫 pullBack。
// 沒有引擎的（舊版）：直接開頁。
const enter = (c, spec) => (c.enterSub ? c.enterSub(spec) : ((location.hash = spec.href), Promise.resolve("cut")));

export function wire(root, id, d, c) {
  const gone = [];
  let unveil = false; // the first work's coming is the sheet sliding off (design: 第一件收藏進來時白布滑落…之後新到的一件照舊放進去一次)
  // the dust sheet: remember an empty room; the first time it is seen with a work in it, the sheet slides off (once)
  if (id === ENTRY) {
    if (empty(d)) { try { store.set(K_EMPTY, 1); } catch { /* private mode */ } }
    else if (veiled(id, d)) {
      const im = root.querySelector(".pl-st .pl-ov .pl-galerie-drape"); // over the works: as it slides off they are there
      if (im) {
        store.set(K_UNVEILED, 1); unveil = true;
        if (calm()) im.remove();
        else im.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(0)", opacity: 1, offset: 0.25 }, { transform: "translateY(26px)", opacity: 0 }],
          { duration: 2600, easing: "cubic-bezier(.45,0,.4,1)" }).finished.catch(() => {}).then(() => im.remove());
      }
    }
  }
  if (id !== ENTRY || empty(d) || !works(d).length) { resume = null; return null; }
  const list = works(d).slice(0, CAP);
  const ims = () => [...root.querySelectorAll(".pl-st .pl-im")];
  const mixNow = () => { const [a, b] = ims(); return { a: slotOf(a?.src) || c.mix.a, b: slotOf(b?.src) || c.mix.b, t: Number(b?.style.opacity || 0) }; };
  const ctx = (sid) => ({ ...c, st: P.ST[sid] });
  const seen = d.seen?.museum || (() => {});
  let due = dueOf(d); // the work to hang on its hook, where it is first seen (not again once seen since this palace was drawn)
  const pending = d.fresh?.museum && !(store.get("salon.seen", null)?.museum || []).includes(d.fresh.museum);
  if (pending && (due < 0 || unveil)) { due = -1; seen(); } // beyond the wall's places (only the newest CAP hang), or come with the sheet sliding off

  // the stretch of wall shown: 0 is the station itself (the engine's picture under it), 1.. a layer over it
  let sec = 0, side = null;
  const taps = document.createElement("div"); taps.className = "pl-galerie-tap";
  const tapsFor = (sid) => {
    const V = VIEW[sid];
    taps.innerHTML = list.map((w, i) => {
      const e = V?.cells[i]?.[shapeOf(w)]; if (!e || !e.q) return "";
      const [x0, y0, x1, y1] = bb(e.q), pad = 10;
      return `<a href="#/museum/${esc(w.date)}" data-date="${esc(w.date)}" style="left:${f(((x0 - pad) / 804) * 100)}%;top:${f(((y0 - pad) / 1748) * 100)}%;width:${f(((x1 - x0 + 2 * pad) / 804) * 100)}%;height:${f(((y1 - y0 + 2 * pad) / 1748) * 100)}%" aria-label="${esc(w.name || w.a.title || "")}"></a>`;
    }).join("");
  };
  const hangDue = (scope) => { // a work not seen here yet comes onto its hook once, in the stretch it hangs in
    if (due < 0 || secOf(due) !== sec) return;
    const el = scope.querySelector(`.pl-galerie-w[data-i="${due}"]`); due = -1;
    if (!el) { seen(); return; }
    el.style.transform = ""; // drawn lifted (overlay): arrive poses it the same, in the same frame, and brings it down
    arrive(el, { rise: 64, seen });
  };
  // Another stretch is drawn hidden and shown once its pictures (the wall and the frames cut for it) are decoded; while it
  // shows, the station's own picture under it is hidden too — one heavy face at a time. Back to 0, or leaving, it comes back.
  const stEl = () => root.querySelector(".pl-st");
  const local = (el) => [...el.querySelectorAll("img")].filter((i) => i.src.includes("/" + DIR));
  let token = 0;
  // end：沿牆走的最後一格（enfilade.js walkAlong），這一段顯示出來的同一刻拿掉
  const L = {
    along: c.walkAlong || null,
    show(k, end = null, shown = null) { // shown()：這一段擺好、看得到的那一刻（從作品退回時給 pullBack）
      const my = ++token;
      sec = k; root.dataset.galerieSec = String(k);
      tapsFor(SECS[k]);
      if (k === 0) { side?.remove(); side = null; if (stEl()) stEl().style.visibility = ""; end?.(); shown?.(); hangDue(root.querySelector(".pl-st .pl-ov")); setTimeout(() => near(k), 400); return; }
      const sid = SECS[k], S = P.ST[sid], m = mixNow();
      const el = document.createElement("div"); el.className = "pl-galerie-side"; el.dataset.id = sid; el.style.visibility = "hidden";
      el.innerHTML = `<img class="pl-im" src="${DIR + S.slots[m.a]}" alt="" draggable="false"><img class="pl-im b" src="${DIR + S.slots[m.b]}" style="opacity:${f(m.t)}" alt="" draggable="false"><div class="pl-ov">${hang(sid, d, m, ctx(sid))}</div>`;
      stEl()?.after(el);
      Promise.all(local(el).map((i) => (i.decode ? i.decode().catch(() => {}) : 0))).then(() => {
        if (my !== token || !el.isConnected) { el.remove(); shown?.(true); return; }
        el.style.visibility = ""; side?.remove(); side = el;
        if (stEl()) stEl().style.visibility = "hidden";
        end?.(); shown?.();
        hangDue(side);
        setTimeout(() => near(k), 400);
      });
    },
  };
  const near = (k) => { // the next stretches' pictures fetched and decoded while the wall stands still
    if (!root.isConnected || sec !== k) return;
    const m = mixNow();
    for (const j of [k - 1, k + 1]) {
      const sid = SECS[j]; if (!sid || j > reach(d)) continue;
      const urls = [P.ST[sid].slots[m.a], P.ST[sid].slots[m.b], ...Object.keys(ASPECT).flatMap((q) => VIEW[sid]?.sprite[q] ? [VIEW[sid].sprite[q].slots[m.a], VIEW[sid].sprite[q].slots[m.b]] : [])];
      for (const u of new Set(urls)) { const i = new Image(); i.decoding = "async"; i.src = DIR + u; i.decode?.().catch(() => {}); }
    }
    c.alongReady?.(SECS[k], [k - 1, k + 1].filter((j) => j >= 0 && j <= reach(d)).map((j) => SECS[j])); // 往兩邊沿牆走的圖先上 GPU（一、8）
  };
  const go = (dir) => {
    if (root.classList.contains("moving")) return;
    const to = sec + dir;
    if (to < 0 || to > reach(d)) return;
    slide(L, sec, to);
  };
  // 那一幅畫心在第 k 段牆上的框（站圖像素；那一段看不到它就是 null）與那一段的層
  const sightOf = (k, i) => { const e = i >= 0 ? VIEW[SECS[k]]?.cells[i]?.[shapeOf(list[i])] : null; return e?.q ? bb(e.q) : null; };
  const layerAt = (k) => (k === 0 ? stEl() : side?.dataset.id === SECS[k] ? side : null);
  taps.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-date]"); if (!a) return;
    e.preventDefault();
    if (root.classList.contains("moving")) return;
    const date = a.dataset.date, href = `#/museum/${date}`, layer = layerAt(sec), rect = sightOf(sec, list.findIndex((w) => w.date === date));
    resume = { date, sec };
    enter(c, layer && rect ? { href, layer, rect } : { href });
  });
  root.querySelector(".pl-hot")?.after(taps);
  gone.push(() => { token++; taps.remove(); side?.remove(); side = null; if (stEl()) stEl().style.visibility = ""; delete root.dataset.galerieSec; });
  gone.push(() => { L.dead = true; }); // 走到一半被收掉（引擎接著走去別站、宮殿重畫）：走完不再擺這一段

  // a swipe left walks on along the wall (deeper into the gallery), right walks back; the palace's own swipe is up and down
  let x0 = null, y0 = 0, t0 = 0;
  const ts = (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); };
  const te = (e) => {
    if (x0 == null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, from = x0; x0 = null;
    if (from > 24 && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - t0 < 700) go(dx < 0 ? 1 : -1);
  };
  root.addEventListener("touchstart", ts, { passive: true }); root.addEventListener("touchend", te, { passive: true });
  gone.push(() => { root.removeEventListener("touchstart", ts); root.removeEventListener("touchend", te); });

  // leaving (the palace walks on: its station changes): back to the station's own picture at once, so the turn starts from it
  const leave = new MutationObserver(() => {
    if (root.dataset.at === ENTRY) return;
    token++; taps.innerHTML = ""; sec = 0; root.dataset.galerieSec = "0";
    if (side) { side.remove(); side = null; if (stEl()) stEl().style.visibility = ""; }
  });
  leave.observe(root, { attributes: true, attributeFilter: ["data-at"] }); gone.push(() => leave.disconnect());

  // the hour: when enfilade.js changes the station's two pictures, the stretch shown, the frames and the works' light follow
  const sync = () => {
    const m = mixNow();
    const set = (img, src) => { if (img && !img.src.endsWith(src)) img.src = DIR + src; };
    if (side) { const S = P.ST[side.dataset.id], [ia, ib] = side.querySelectorAll(":scope > .pl-im"); set(ia, S.slots[m.a]); set(ib, S.slots[m.b]); ib.style.opacity = f(m.t); }
    for (const scope of [root.querySelector(".pl-st"), side].filter(Boolean)) {
      const sid = scope === side ? side.dataset.id : ENTRY, V = VIEW[sid];
      scope.querySelectorAll(".pl-galerie-w").forEach((w) => {
        const i = Number(w.dataset.i), k = w.dataset.k, sp = V.sprite[k], e = V.cells[i]?.[k];
        const [a, b] = w.querySelectorAll(".pl-galerie-f img"); set(a, sp.slots[m.a]); set(b, sp.slots[m.b]); if (b) b.style.opacity = f(m.t);
        const sh = w.querySelector(".pl-galerie-p i"); if (sh && e) sh.style.background = shadeBg(shade(e, m));
      });
    }
  };
  const mo = new MutationObserver(sync);
  ims().forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
  gone.push(() => mo.disconnect());

  // straight back from a work's page: the stretch of wall it hangs in (once)
  // (the one tapped, or another one reached by ‹ › on its page: then the stretch it is seen in, if not on the one left)
  const came = Boolean(resume?.date), back = came ? list.findIndex((w) => w.date === resume.date) : -1, was = resume?.sec ?? 0;
  const seenOn = (i, k) => Boolean(VIEW[SECS[k]]?.cells[i]?.[shapeOf(list[i])]?.q);
  resume = null;
  const at = back < 0 ? 0 : Math.min(seenOn(back, was) ? was : secOf(back), reach(d));
  if (!came || !c.pullBack) { L.show(at); return () => gone.forEach((g) => g()); }
  // 從作品退回：那一段牆擺好時交給引擎，從那一幅（不在牆上的較舊作品：沒有框，引擎只淡掉）縮回來。pullBack 要在 wire 裡同步叫
  let fin; c.pullBack(new Promise((r) => { fin = r; }));
  L.show(at, null, (lost) => { const rect = lost ? null : sightOf(at, back), layer = rect ? layerAt(at) : null; fin({ layer, rect: layer ? rect : null }); });
  return () => gone.forEach((g) => g());
}
