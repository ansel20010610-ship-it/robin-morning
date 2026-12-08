// 前廳 Vorzimmer：這一間自己的 DOM（宮殿穿堂，前廳視窗 2026-11-30）。引擎 assets/enfilade.js 經 assets/palace/rooms.js 接上：
//   overlay(id, d, ctx) → 疊在圖上的 HTML（圖的像素座標，804×1748）；wire(root, id, d, ctx) → 綁事件與計時，回傳清掉的函式。
// 門檻站 vorzimmer.axis（第一眼）：
// - 落地鐘的指針（錨點 vorzimmer.clock＝鐘面的方框）：台灣時間，每分鐘走一格（rotate）；顏色跟著這一刻的光（ctx.lit）。
// - 信插的剪報：正式圖插 RACK.full 張。收進來的篇數比這少，就疊同一台相機算的那一張補圖（只有信插那一塊，四邊柔化）；
//   跟底下的圖一樣兩個時段淡入淡出，看著引擎換圖跟著換（MutationObserver）；到站後挪到 .pl-ov 底下（降臨環火焰的光暈蓋在它上面）。補圖與熱區的資料是 palace/vorzimmer.data.js
//   （共同底子/blender/palace/rooms/vorzimmer_tex.py --app 產生）。
// - 平面圖：點了到近看（#/saved/plan）。
// - 信插（二、5）：熱區是引擎畫的（suite.js 這一站 hot 的 vorzimmer.letters，.pl-hot 底下 href #/saved/list）；點了交給引擎的共同鏡頭
//   enterSub——從門檻照深度往信插推近，再開 #/saved/list；返回時引擎拉回門檻。引擎在 settle() 叫完 wire 才重寫 .pl-hot 的內容，
//   所以監聽綁在 .pl-hot 本身（委派），不綁在那個連結上。沒有 enterSub（舊引擎）就直接換網址。
// 近看站 vorzimmer.plan：每一間一塊熱區（格子，加上從格子邊到房名外緣、至少 44 點高的一條）。蓋好的房間開那一間的門檻
//   （#/saved/<key>，前廳是 #/saved；一、8 社長 12-06 23:2x「點平面圖之後不要進子畫面」），引擎不走路、直接換場，平面圖上的字飛下來
//   變成房名（enfilade.js flyCut；字從哪裡起飛由這裡的 planWords 給）；還沒蓋好的房間打開它現在的內頁（舞廳、花園還沒有內頁，蓋好以前不給點）。
//   點熱區時在 .pl 記一筆 data-plan-tap（時間與網址），引擎靠它分辨「點平面圖上的前廳」與返回鍵、往上滑（後兩者照舊轉身走回門檻）。
// 只動 transform 與 opacity；藏起來時不走。
import { esc, twNow } from "../util.js";
import { ROUTES, ORDER, ST, NAMES } from "../palace/suite.js";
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
// 推近進子畫面的錨點（引擎 ready() 照這張在門檻站定時備好推近；門檻站的 items 路由引擎一律當成門檻點得到的網址，認不出來）
export const routes = { "vorzimmer.letters": "#/saved/list" };
const enter = (c, spec) => (c.enterSub ? c.enterSub(spec) : ((location.hash = spec.href), Promise.resolve("cut")));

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
  const dd = RACK.d ? ` data-d="${RACK.d}"` : ""; // its depth (m): the engine's moves (push in, walk) carry it with the picture (fasten)
  return `<img class="pl-vorzimmer-rack"${dd} src="${DIR + R[mix.a]}" style="${box}" alt="" draggable="false"><img class="pl-vorzimmer-rack"${dd} src="${DIR + R[mix.b]}" style="${box};opacity:${f(mix.t)}" alt="" draggable="false">`;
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
// 平面圖上一間的連結：蓋好的（suite.js 的 ORDER 有它的門檻）到它的門檻（前廳 #/saved、其他 #/saved/<key>，跟引擎 enfilade.js ROUTES 同一個規則），
// 不到內頁站；還沒蓋好的照舊開 PLAN 的 route（原頁）
const nth = (key) => ORDER.findIndex((id) => ST[id].room === key);
const hrefOf = (r) => { const i = nth(r.key); return i < 0 ? r.route : i === 0 ? "#/saved" : `#/saved/${r.key}`; };
// 平面圖上刻的房名（共同底子/blender/palace/rooms/vorzimmer_tex.py labels()：德文在上、中文在下；左邊的靠右對齊、右邊的靠左對齊，
// 整塊以引線的高度置中）——中文那一行每個字的方框 [左, 上, 字級]，圖的像素座標。PLAN 只有熱區（格子＋到房名外緣的一條，以引線置中），
// 字的位置照 12-07 那張圖（vorzimmer.plan noon）量：字級 22、字距 0.14 字、跟格子邊隔 21.7（左）／20.7（右）、中文那一行的中心在引線下 8.8，
// 德文長到折成兩行（超過 14 個字母，現在只有 KUPFERSTICH-／KABINETT）再低 8.2。平面圖重刻字（字級、字距、位置）要重量（編輯部自訂）。
const WORDS = { em: 22, track: 0.14, inL: 21.7, inR: 20.7, dy: 8.8, dy2: 8.2, wrap: 14 };
export function planWords(key) {
  const r = PLAN.find((x) => x.key === key);
  if (!r || nth(key) < 0) return null;
  const [c, b] = r.rects, left = b[0] < c[0], zh = [...r.zh], e = WORDS.em, w = zh.length * e + (zh.length - 1) * WORDS.track * e;
  const x0 = left ? c[0] - WORDS.inL - w : c[2] + WORDS.inR, cy = (b[1] + b[3]) / 2 + WORDS.dy + ((NAMES?.[key]?.[1] || "").length > WORDS.wrap ? WORDS.dy2 : 0);
  return zh.map((ch, j) => [x0 + j * e * (1 + WORDS.track), cy - e / 2, e]);
}
// 還沒有內頁的房間（dims.py 註明：舞廳、花園）：蓋好以前點了會掉到今日頭版（app.js 的 else viewFront），平面圖上先不給點；
// 那一站算好（suite.js 的 ROUTES 有它）就自己恢復
const NO_PAGE = new Set(["#/ballsaal", "#/wish"]);

export function wire(root, id, d, ctx) {
  const off = [], hot = document.createElement("div");
  hot.className = "pl-vorzimmer-hot";
  if (id === "vorzimmer.plan") { // tap a room on the plan: straight to its threshold (or open its page, if not built yet)
    hot.innerHTML = PLAN.filter((r) => ROUTES[r.route] || !NO_PAGE.has(r.route)).map((r) => hotLink(hrefOf(r), verb(r.route) + r.zh, r.rects)).join("");
  } else if (id === "vorzimmer.axis") {
    const pl = item(ctx.st, "vorzimmer.plan");
    if (pl) hot.innerHTML = hotLink("#/saved/plan", "看平面圖", [clampSafe(ctx.bbox(pl.quad))]);
    const eh = root.querySelector(".pl-hot"), letters = (e) => { // the letter rack: the engine's camera pushes in to it, then the page
      const a = e.target.closest?.("a[href]");
      if (!a || a.getAttribute("href") !== routes["vorzimmer.letters"]) return;
      e.preventDefault();
      if (root.classList.contains("moving") || !root.isConnected) return;
      enter(ctx, { href: routes["vorzimmer.letters"], item: "vorzimmer.letters" }); // 站上點（item 寫成字面：重算.sh push_targets 照它排推近關鍵格）
    };
    if (eh) { eh.addEventListener("click", letters); off.push(() => eh.removeEventListener("click", letters)); }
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
      if (href) root.dataset.planTap = `${Date.now()} ${href}`; // 引擎（go）讀了就清：這一步是點這裡的熱區來的（一、8）
      if (href && href === location.hash && ctx.st.route && href !== ctx.st.route) { e.preventDefault(); history.replaceState(history.state, "", ctx.st.route); location.hash = href; }
    });
    root.append(hot);
  }
  return () => { hot.remove(); off.forEach((x) => x()); };
}
