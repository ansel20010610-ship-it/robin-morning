// 前廳 Vorzimmer：這一間自己的 DOM（宮殿穿堂，前廳視窗 2026-11-30）。引擎 assets/enfilade.js 經 assets/palace/rooms.js 接上：
//   overlay(id, d, ctx) → 疊在圖上的 HTML（圖的像素座標，804×1748）；wire(root, id, d, ctx) → 綁事件與計時，回傳清掉的函式。
// 門檻站 vorzimmer.axis（第一眼）：
// - 落地鐘的指針（錨點 vorzimmer.clock＝鐘面的方框）：台灣時間，每分鐘走一格（rotate）；顏色跟著這一刻的光（ctx.lit）。
// - 信插的剪報：正式圖插 RACK.full 張。收進來的篇數比這少，就疊同一台相機算的那一張補圖（只有信插那一塊，四邊柔化）；
//   跟底下的圖一樣兩個時段淡入淡出，看著引擎換圖跟著換（MutationObserver）；到站後挪到 .pl-ov 底下（降臨環火焰的光暈蓋在它上面）。補圖與熱區的資料是 palace/vorzimmer.data.js
//   （共同底子/blender/palace/rooms/vorzimmer_tex.py --app 產生）。
// - 平面圖：點了到近看（#/saved/plan）。
// 近看站 vorzimmer.plan：每一間一塊熱區（格子，加上從格子邊到房名外緣、至少 44 點高的一條），網址是那一間的；
//   引擎一路穿堂走過去，還沒蓋好的房間打開它現在的內頁（舞廳、花園還沒有內頁，蓋好以前不給點）。
// 只動 transform 與 opacity；藏起來時不走。
import { esc, twNow } from "../util.js";
import { ROUTES } from "../palace/suite.js";
import { RACK, PLAN } from "../palace/vorzimmer.data.js";

const DIR = "assets/palace/", SAFE = [24, 130, 780, 1560];
if (typeof document !== "undefined" && !document.querySelector("link[data-pl-vorzimmer]")) { // this room's stylesheet, once
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = new URL("./vorzimmer.css", import.meta.url).href; l.dataset.plVorzimmer = "";
  document.head.append(l);
}
const f = (n) => (Math.round(n * 100) / 100).toString();
const minutes = () => (Number.isFinite(window.__efMinutes) ? window.__efMinutes : twNow().minutes);
const item = (st, id) => (st.items || []).find((i) => i.id === id);
const listCount = (d) => Number(d.drawers.find((x) => x[0] === "list")?.[2]) || 0;

// ——— the long-case clock: blued-steel hands, the hour's with a Breguet ring, the minute's a slender spear; drawn
// pointing at twelve (1000 units to the dial's width), laid on the dial's four corners, each turned about the centre ———
const HOUR = `<path d="M482 566 Q484 532 489 500 L493 330 Q478 318 476 298 Q476 272 500 262 Q524 272 524 298 Q522 318 507 330 L511 500 Q516 532 518 566 Q500 586 482 566Z
  M500 276 Q489 282 489 298 Q489 312 500 318 Q511 312 511 298 Q511 282 500 276Z" fill-rule="evenodd"/><path d="M497 262 L500 222 L503 262Z"/>`;
const MINUTE = `<path d="M487 596 Q489 550 492 500 L496 200 L500 96 L504 200 L508 500 Q511 550 513 596 Q500 610 487 596Z"/>`;
const angles = () => { const m = minutes(), h = Math.floor(m / 60) % 12, mm = m % 60; return [h * 30 + mm * 0.5, mm * 6]; };
const steel = (l) => `rgb(${[26, 30, 47].map((c) => Math.round(c * Math.max(0.35, Math.min(1.15, l)))).join(",")})`;
function clockHtml(st, mix, ctx) {
  const ck = item(st, "vorzimmer.clock");
  if (!ck) return "";
  const [x0, y0, x1, y1] = ctx.bbox(ck.quad), w = Math.max(8, Math.round(x1 - x0)), h = Math.max(8, Math.round(y1 - y0)), [ha, ma] = angles();
  return `<div class="pl-vorzimmer-clock" style="width:${w}px;height:${h}px;transform:${ctx.quadMatrix(w, h, ck.quad)};color:${steel(ctx.lit(ck, mix))}" aria-hidden="true">
    <i class="pl-vorzimmer-hand" data-h style="transform:rotate(${f(ha)}deg)"><svg viewBox="0 0 1000 1000" fill="currentColor">${HOUR}</svg></i>
    <i class="pl-vorzimmer-hand" data-m style="transform:rotate(${f(ma)}deg)"><svg viewBox="0 0 1000 1000" fill="currentColor">${MINUTE}</svg></i>
    <i class="pl-vorzimmer-boss"></i></div>`;
}

// ——— the letter rack: the clippings the articles starred, up to RACK.full; fewer is the same picture with fewer ———
const rackFor = (d) => { const n = listCount(d); return n < RACK.full ? RACK.n[String(n)] || null : null; };
function rackHtml(d, mix) {
  const R = rackFor(d);
  if (!R) return "";
  const [x0, y0, x1, y1] = RACK.box, box = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
  return `<img class="pl-vorzimmer-rack" src="${DIR + R[mix.a]}" style="${box}" alt="" draggable="false"><img class="pl-vorzimmer-rack" src="${DIR + R[mix.b]}" style="${box};opacity:${f(mix.t)}" alt="" draggable="false">`;
}

export function overlay(id, d, ctx) {
  if (id !== "vorzimmer.axis") return "";
  return clockHtml(ctx.st, ctx.mix, ctx) + rackHtml(d, ctx.mix);
}

// the two pictures the engine shows right now (it swaps them as the hour goes on): which hours, and the fade
const SLOT = /\/(sunrise|morning|noon|afternoon|golden|dusk|night)\.[0-9a-f]+\.webp$/;
function shown(st) {
  const [a, b] = st.querySelectorAll(":scope > .pl-im");
  const k = (im) => (im?.getAttribute("src") || "").match(SLOT)?.[1];
  return a && b && k(a) && k(b) ? { a: k(a), b: k(b), t: Number(b.style.opacity) || 0 } : null;
}
const decoded = (url) => { const im = new Image(); im.src = url; return (im.decode ? im.decode() : Promise.resolve()).catch(() => {}); };

function hotLink(route, label, rects) {
  return `<a href="${esc(route)}" aria-label="${esc(label)}">${rects.map(([x0, y0, x1, y1]) => `<i style="left:${f(x0)}px;top:${f(y0)}px;width:${f(x1 - x0)}px;height:${f(y1 - y0)}px"></i>`).join("")}</a>`;
}
const clampSafe = ([x0, y0, x1, y1]) => [Math.max(SAFE[0], x0), Math.max(SAFE[1], y0), Math.min(SAFE[2], x1), Math.min(SAFE[3], y1)];
const verb = (route) => (route === "#/saved" ? "回到" : ROUTES[route] ? "走進" : "打開");
// 還沒有內頁的房間（dims.py 註明：舞廳、花園）：蓋好以前點了會掉到今日頭版（app.js 的 else viewFront），平面圖上先不給點；
// 那一站算好（suite.js 的 ROUTES 有它）就自己恢復
const NO_PAGE = new Set(["#/ballsaal", "#/wish"]);

export function wire(root, id, d, ctx) {
  const off = [], hot = document.createElement("div");
  hot.className = "pl-vorzimmer-hot";
  if (id === "vorzimmer.plan") { // tap a room on the plan: walk the enfilade there (or open its page, if not built yet)
    hot.innerHTML = PLAN.filter((r) => ROUTES[r.route] || !NO_PAGE.has(r.route)).map((r) => hotLink(r.route, verb(r.route) + r.zh, r.rects)).join("");
  } else if (id === "vorzimmer.axis") {
    const pl = item(ctx.st, "vorzimmer.plan");
    if (pl) hot.innerHTML = hotLink("#/saved/plan", "看平面圖", [clampSafe(ctx.bbox(pl.quad))]);
    const st = root.querySelector('.pl-st[data-id="vorzimmer.axis"]'), ck = item(ctx.st, "vorzimmer.clock");
    const face = st?.querySelector(".pl-vorzimmer-clock"), R = rackFor(d);
    let timer = 0, last = ctx.mix;
    const hands = () => { // the time, and the colour of the light on the dial
      if (!face?.isConnected) return;
      const [ha, ma] = angles();
      face.querySelector("[data-h]").style.transform = `rotate(${f(ha)}deg)`;
      face.querySelector("[data-m]").style.transform = `rotate(${f(ma)}deg)`;
      if (ck) face.style.color = steel(ctx.lit(ck, last));
    };
    const tick = () => { // once a minute, on the minute; not while the page is hidden
      clearTimeout(timer);
      if (!root.isConnected || !face?.isConnected) return;
      hands();
      if (!document.hidden) timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 40);
    };
    const vis = () => { if (!document.hidden) tick(); else clearTimeout(timer); };
    document.addEventListener("visibilitychange", vis);
    tick();
    off.push(() => { clearTimeout(timer); document.removeEventListener("visibilitychange", vis); });
    if (st) { // follow the engine's pictures: the rack's two patches the same hours and the same fade
      const imgs = [...st.querySelectorAll(".pl-vorzimmer-rack")], ov = st.querySelector(":scope > .pl-ov");
      if (ov) imgs.forEach((im) => st.insertBefore(im, ov)); // under the candles' halo and the brass (drawn in .pl-ov), on the picture
      const sync = () => {
        const m = shown(st);
        if (!m) return;
        last = m;
        if (R && imgs.length === 2) {
          imgs[1].style.opacity = f(m.t);
          [m.a, m.b].forEach((k, i) => { const u = DIR + R[k]; if (imgs[i].getAttribute("src") !== u) decoded(u).then(() => { if (imgs[i].isConnected) imgs[i].src = u; }); });
        }
        hands();
      };
      const mo = new MutationObserver(sync);
      st.querySelectorAll(":scope > .pl-im").forEach((im) => mo.observe(im, { attributes: true, attributeFilter: ["src", "style"] }));
      off.push(() => mo.disconnect());
    }
  }
  if (hot.childElementCount) {
    hot.addEventListener("click", (e) => {
      if (root.classList.contains("moving")) { e.preventDefault(); return; } // no second walk while walking
      // drawn here while the address already names where the link goes (app.js draws 收藏's threshold for #/saved/plan opened
      // cold, or after 下拉更新): the same address would not move, so step back to this station's own address and on again
      const href = e.target.closest("a")?.getAttribute("href");
      if (href && href === location.hash && ctx.st.route && href !== ctx.st.route) { e.preventDefault(); history.replaceState(history.state, "", ctx.st.route); location.hash = href; }
    });
    root.append(hot);
  }
  return () => { hot.remove(); off.forEach((x) => x()); };
}
