// 宮殿穿堂 子畫面的共同底子（二、1）：在房間裡點東西打開的那一頁（子畫面）怎麼「到」、怎麼翻、怎麼回房間、明暗怎麼跟著時段。
// 規格：共同底子/子畫面規格.md（社長 12-08 點的四題與進出鏡頭）、走路規格.md 第二節（往上滑退回、宮殿裡不收下拉更新）。
// 前例：stamps.js 的 #/stamps/album（wireStampsAlbum／wireStampsClose，社長在 iPhone 看過說好）。那支不改；這裡把它共用的部分抽出來。
//
// ——— 用法 ———
//   main.innerHTML = 頁面Html(…);                         // root 的返回鍵：<a class="sc-back" data-sv-back href="#/shelf" aria-label="返回">…</a>
//   cleanup = mountSub(main.querySelector(".pl-<key>-…"), { back: "#/shelf", pages, onArrive, onLeave });
// 回傳的 cleanup 是函式（app.js 直接設成 cleanup；叫兩次沒事）。上面另掛三個：go(i)、turn(±1)、at()。頁面自己發動的翻頁（目錄跳頁、
// 報讀用的上一頁／下一頁）走 go／turn，跟手指共用同一把「翻的當中不收第二次」的鎖；at() 是現在這一頁（翻的當中＝翻去的那頁）。
// 同時只活一個：掛新的之前，前一個還沒 cleanup 就先替它 cleanup。
//
// ——— opts ———
// back（必填）房間站的網址，例 "#/shelf"。
//   返回＝跟 app.js 的 wireBack 一樣：這一頁載入以後換過網址（站內走過）就 history.back()——回到點進來的那一頁（例：從連載「全書完」點進
//   一本書，返回回連載），不然（冷開）location.hash = back。另外瀏覽器有 Navigation API 時，這一筆是這個分頁的第一筆（冷開後只用
//   location.replace 換過，例：書頁左右翻）也照 back，不 history.back()（退無可退）。回到的是不是房間站，由離開時的網址定（下面「離開」）。
//   （12-08 二、1 改：原本只在上一筆就是 back 時才 history.back()；從連載點進來的書返回會跑去書房。）
//   觸發：root 裡 [data-sv-back] 的 click（左下返回鍵，照 .sc-back：left 4、bottom 5、44×44，x 4～48）；往上滑（起手是直向，放開時比按下
//   高 60 px 以上；翻頁中不收）。返回鍵只帶 data-sv-back：**不要**同時帶 data-back、也不要再叫 app.js 的 wireBack()（會退兩步）。
//   這裡在 root 的捕獲階段先接住並擋下，所以就算忘了也只退一步。
//   往下滑：什麼都不做（root 的 touchstart 停在 root，pull.js 掛在 document 的下拉更新收不到）。瀏覽器返回照常（不經這裡）。
// pages（可省；沒有就左右滑不動）：{ n, at, drag(p, to), settle(i, dir, how) → Promise, prep(i) → Promise }
//   n 頁數（每次用到才讀，頁面改了會跟著）、at 開在第幾頁（0 起算，超出就夾回）。
//   手指往左＝下一頁（i + 1）。一次手勢在起手（動了 9 px）時鎖定方向：橫的歸翻頁、直的歸返回，橫的那一下也鎖定往哪邊翻。
//   drag(p, to)：拖動中每格叫一次（requestAnimationFrame，一格最多一次）。p＝手指橫移 ÷ root 寬，就是手指的位置：往左拖是負的
//   （−0.4＝往左拖了四成寬，正要翻到下一頁），往右是正的。鎖定方向後 p 不跨零（往左起手的整段都在 −1..0）。
//   to＝這一拖會翻到的那頁（at ± 1）；頭尾拖過頭時 to＝at，p 只給手指的 0.12 倍（像拉不動），放開一定彈回。
//   settle(i, dir, how)：放開時叫。過三分之一（|p| > 1/3）或往同方向甩（放開那一下 > 0.35 px/ms，且 |p| > 0.04）就 settle(at±1, ±1)；
//   不然 settle(at, 0) 彈回。dir：1 往後翻、−1 往前翻、0 彈回。how＝{ p 放開時的 p, v 放開時的速度（px/ms，正值）, ms 建議的時長 }：
//   ms 照前例算（剩下的路 × 420 ÷ (1 + v)，夾在 150～420），減少動態時是 0＝直接換；頁面可以不用。
//   回傳 Promise：settle 好了（含 reject、沒回傳東西）才收下一次；最多等 2000 ms（頁面的 Promise 永遠不好也不會卡死）。
//   翻的當中：新的手勢不翻也不返回，root 裡的點擊被吃掉（返回鍵除外）。pointercancel＝彈回。
//   prep(i)：準備第 i 頁（畫 DOM、抓圖）。「到了」以後、每次翻到一頁停下來 80 ms 後，各叫前後一頁一次；手指按著或翻的當中就等放開再叫。
//   只是提示：不等它的 Promise，同一頁可能叫好幾次（頁面自己記），drag 時那頁還沒好也要畫得出來。
//   root 裡的 [data-sv-turn="1"｜"-1"] 按鈕（給報讀）點了就翻一頁。
// onArrive()：頁面「到了」叫一次（cleanup 以後不叫）。到了＝畫面最上層的幕（document.body 底下的 .pl-sv-veil，引擎推近時放的）淡掉、
//   拿走以後。淡掉前先等 root 裡有 src 的 <img> decode 完（壞圖、沒 src 的不等；最多 600 ms）；淡出 220 ms，只動 opacity；減少動態
//   時不淡、直接拿掉。沒有幕（冷開、減少動態時引擎直接換）就下一格叫。幕等的當中被引擎逾時拿掉了，照樣叫一次。頁面的動作（例：第一次
//   開書的儀式）在這之後才開始。
// onLeave({ toRoom })（可省）：cleanup 一開始叫（監聽、計時器已拆，圖還在）。toRoom＝這一刻的網址就是 back。
//
// ——— 明暗（規格卡第 2 題：跟著時段，但字一直讀得清）———
// 讀宮殿的時鐘（window.__efMinutes，沒有就 twNow().minutes；跟 enfilade.js、medals.js 同一個），用 enfilade.js 的 slotMix 算出這一刻
// 兩個時段與比例，照下面 LIGHT 表對成 0..1，寫在 root 的 CSS 變數：
//   --sv-dark 「四周暗下來」那一層的 opacity（夜晚 1、正午 0）
//   --sv-warm 「紙面變暖黃」那一層的 opacity（夜晚 1、正午 0）
// 頁面只拿這兩個調那兩層的 opacity；字的顏色不跟著變。掛上時就寫（第一格就對）；之後每秒比一次分鐘，變了才重算、值變了才寫
// （驗收台換時段是重新載入頁面，沒有事件可聽；探針在執行中改 __efMinutes，一秒內跟上）。
//
// ——— 播放列 ———
// --sv-safe-b（px，寫在 root，一直有值）：從 root 的下緣往上量，到「可點的東西與重要的字要高於的那條線」的距離，沒有東西蓋住就是 0px。
//   那條線＝螢幕上蓋住下方的那一條的上緣：播放列開著（html.dock-on）時是播放列的上緣，關著時是分頁列的上緣。
//   算法：線的視窗 y ＝ innerHeight − env(safe-area-inset-bottom) − --nav-h −（dock-on 時 --dock-h）；--sv-safe-b ＝ max(0, root 下緣 − 線)。
//   402×874、播放列 80 px：線在 CSS y 702（874 − 34 − 58 − 80），跟規格那條一樣。
//   root 照前例的高（calc(100svh − var(--nav-h) − var(--dock-h) − env(safe-area-inset-bottom))）時，播放列一開 root 自己縮，值一直是 0；
//   root 用全高（不扣 --dock-h）的頁面，靠它把可點的東西頂上去：bottom: calc(var(--sv-safe-b) + 5px)。
//   html 的 class／style 一變（播放列開關、--dock-h 改）與 root 的大小一變就重算。
//
// ——— 離開（cleanup）———
// 先拆自己綁的（下面「監聽」那些、計時器、rAF），還沒淡完的幕當場拿掉（不然會蓋住下一頁），再叫 onLeave。然後：
// - 這一刻的網址就是 back（回房間）：量好 root 在視窗上的位置，在 document.body 底下放一層固定的 .pl-sv-leave（擺在原本的位置、
//   z-index 28＝在頁面之上、播放列 29 與分頁列 30 之下，跟 root 原本的疊法一樣；inert、不收點擊），把 root 搬進去（position absolute、
//   0,0、寬高寫死成量到的），在層上掛 __svRelease()。**先不放圖。**
//   引擎畫回房間站時：找 document.body 底下的 .pl-sv-leave，開始淡之前在層上設 data-sv="taken"，淡掉以後叫 __svRelease()
//   （它把層拿掉、放圖；叫幾次都沒事，引擎自己先拿掉層也要叫它）。
//   沒人接：1500 ms 後層還在、沒被標 taken，就自己淡掉（220 ms）、拿掉、放圖；被標 taken 的再等 1500 ms，還沒叫就直接拿掉、放圖。
//   減少動態時不放這一層（引擎直接換），照下一條。新的子畫面掛上時，還站著的 leave 層一律當場放掉。
// - 不是回房間（例：點一句劃線進文章）：等 root 離開畫面（下一頁畫進 main 取代它）才放圖；看 10 秒還在畫面上就不看了、也不放（那就是還在用）。不在 cleanup 當場放：app.js
//   的 route() 先叫 cleanup 才畫下一頁，換頁的淡入（startViewTransition）在那之後才拍舊畫面，還沒載入的文章要等 fetch 回來才畫，
//   當場放的話舊頁會空著圖站在畫面上。
// 放圖＝root 裡 <img> 的 src／srcset 拿掉、<source> 的 srcset 拿掉、<canvas> 寬高設 0。背景圖（CSS url）放不掉，大圖不要用背景。
// 頁面作者注意：root 回房間時會被搬到 body 底下，外觀不能靠 main 的後代選擇器（#main .x）或從 main 繼承的值；root 本身不要被頁面
// transform（量位置用的是畫出來的框）。
//
// ——— 約定 ———
// - class 一律 pl-sv-；mountSub 在 root 加上 .pl-sv-root（touch-action: none、不能選字、不跳長按選單：少了它 iPhone 拖幾 px 就 pointercancel）。
//   頁面裡有自己捲動的區塊，在那塊另設 touch-action（那裡上下滑歸捲動，返回鍵照樣能用）。
// - 只動 transform 與 opacity；不用 filter、blend mode、keydown。樣式由這支注入一次（<style data-pl-sv>），沒有另外的 css 檔。
// - 監聽只綁 root：pointerdown／move／up／cancel、click（捕獲）、touchstart（passive）；ResizeObserver 看 root。例外，寫清楚誰拿掉：
//   html 的 MutationObserver（class、style，為了播放列）與每秒的時鐘計時，cleanup 拆；root 不在畫面上了計時那一下自己 cleanup。
//   幕（.pl-sv-veil）是引擎的，這支只淡掉、拿掉它；leave 層是這支的，引擎或這支的逾時拿掉（上面）。
// - 減少動態（motion.js calm()）：幕不淡直接拿掉、不放 leave 層、settle 的 how.ms 是 0（翻頁直接換）。拖動照樣跟手。
// - 正式站：這支用 ../ 載 util、motion、wetter、enfilade。scripts/version_shell.py 現在只替 assets/ 第一層的 "./x.js" 加版本，
//   ../enfilade.js 會跟 app.js 的 ./enfilade.js?v=… 載成兩份（enfilade 模組頂層只有一條不怕重複的 hashchange，slotMix 是純函式，
//   所以只是多抓一次）；sw.js 的 SHELL 也要加這支。兩件都歸四、1，修好以前不能發佈。
// - 時間數字（600、220、1500、80、0.12、1/3、0.35、9、60）與 LIGHT 表都是編輯部自訂；0.35、9、60、150～420 照前例。翻過去的門檻是派工
//   定的 root 寬三分之一（402 寬約 134 px）；前例是 0.8 頁寬的 0.32（約 95 px），手指要多走約四成，手感要社長看。
import { twNow } from "../util.js";
import { calm } from "../motion.js";
import { sunTimes } from "../wetter.js";
import { slotMix } from "../enfilade.js";

// 各時段 [暗, 暖]（編輯部自訂；夜晚＝1、正午＝0）。日出、夕照的太陽本來就是暖的，暖比暗高；黃昏已點燈，兩個都高。
const LIGHT = { night: [1, 1], sunrise: [0.5, 0.55], morning: [0.1, 0.12], noon: [0, 0], afternoon: [0.06, 0.12], golden: [0.3, 0.6], dusk: [0.72, 0.88] };
const VEIL_WAIT = 600, FADE = 220, LEAVE_WAIT = 1500, PREP_AFTER = 80, SETTLE_CAP = 2000, GONE_CAP = 10000, TICK = 1000;
const SLOP = 9, UP = 60, PAST = 1 / 3, FLING = 0.35, EDGE = 0.12;

const STYLE = `.pl-sv-root { touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.pl-sv-leave { position: fixed; z-index: 28; overflow: hidden; pointer-events: none; }`;
if (typeof document !== "undefined" && !document.querySelector("style[data-pl-sv]")) {
  const s = document.createElement("style"); s.setAttribute("data-pl-sv", ""); s.textContent = STYLE; document.head.append(s);
}

const minutes = () => (Number.isFinite(window.__efMinutes) ? window.__efMinutes : twNow().minutes);
const norm = (h) => String(h || "").replace(/\/+$/, "");
// 站內走過沒有（返回用；同 app.js 的 routed：這一頁載入以後換過幾次網址）
let MOVES = 0;
if (typeof addEventListener === "function") addEventListener("hashchange", () => { MOVES++; });
const walked = () => { const i = globalThis.navigation?.currentEntry?.index; return MOVES > 0 && !(Number.isInteger(i) && i <= 0); };
// 這一刻（或 m 分）的 { dark, warm }，0..1，照 LIGHT 在 slotMix 的兩個時段之間內插
export function svLight(m = minutes()) {
  const { rise, set } = sunTimes(), { a, b, t } = slotMix(m, rise, set), A = LIGHT[a] || LIGHT.noon, B = LIGHT[b] || LIGHT.noon;
  return { dark: A[0] + (B[0] - A[0]) * t, warm: A[1] + (B[1] - A[1]) * t };
}

// 淡掉（只動 opacity）；動畫沒報完（面板藏著時）也由計時器收尾。done 只叫一次。
function fadeOut(el, ms, done, setT) {
  let fin = false;
  const end = () => { if (!fin) { fin = true; done(); } };
  try { el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" }).finished.then(end, end); }
  catch { el.style.opacity = "0"; }
  setT(end, ms + 120);
}
// 放圖
function free(el) {
  for (const s of el.querySelectorAll("source")) s.removeAttribute("srcset");
  for (const im of el.querySelectorAll("img")) { im.removeAttribute("srcset"); im.removeAttribute("src"); }
  for (const c of el.querySelectorAll("canvas")) { c.width = 0; c.height = 0; }
}
// 等 el 離開畫面才放圖；GONE_CAP 後還在畫面上就不看了、不放（同一個 root 再掛一次 mountSub，或文章 fetch 很久：還在用）
function freeWhenGone(el) {
  const t0 = performance.now();
  const check = () => { if (!el.isConnected) free(el); else if (performance.now() - t0 < GONE_CAP) setTimeout(check, 100); };
  check();
}
// 回房間：root 搬進 body 底下固定的一層，等引擎淡掉它（見檔頭「離開」）
function handOver(root) {
  const r = root.getBoundingClientRect(), st = root.scrollTop;
  const layer = document.createElement("div");
  layer.className = "pl-sv-leave"; layer.inert = true; layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  Object.assign(root.style, { position: "absolute", left: "0", top: "0", margin: "0", width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(layer); layer.append(root);
  if (st) root.scrollTop = st;
  let done = false, t = 0;
  const release = () => { if (done) return; done = true; clearTimeout(t); layer.remove(); free(root); };
  layer.__svRelease = release;
  t = setTimeout(() => {
    if (done) return;
    if (layer.getAttribute("data-sv") === "taken") { t = setTimeout(release, LEAVE_WAIT); return; } // 引擎正在淡：再等一次，還沒叫就直接放
    if (!layer.isConnected || calm()) { release(); return; }
    fadeOut(layer, FADE, release, (f, ms) => { t = setTimeout(f, ms); });
  }, LEAVE_WAIT);
  return layer;
}

let live = null; // 畫面上這一頁的 cleanup

export function mountSub(root, opts = {}) {
  live?.();
  if (!root) return () => {};
  for (const l of document.querySelectorAll("body > .pl-sv-leave")) l.__svRelease?.(); // 這一頁在上面了：還站著的 leave 層放掉
  root.classList.add("pl-sv-root");
  const backRaw = opts.back || "", back = norm(backRaw), pages = opts.pages || null;
  const n = () => Math.max(0, Number(pages?.n) || 0), inRange = (k) => k >= 0 && k < n();
  const S = { off: false, at: Math.max(0, Math.min(n() - 1, Number(pages?.at) || 0)), moving: false, arrived: false, leaving: false,
    raf: 0, fr: 0, pt: 0, prepAt: -1, dark: "", warm: "", safeB: "", min: NaN, sab: -1 };
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const unlater = (t) => { if (t) { clearTimeout(t); timers.delete(t); } };
  const call = (f, ...a) => { try { return f?.(...a); } catch (e) { console.error(e); return undefined; } };

  // ——— 明暗 ———
  const light = () => {
    const m = minutes();
    if (m === S.min) return;
    S.min = m;
    const { dark, warm } = svLight(m), d = dark.toFixed(3), w = warm.toFixed(3);
    if (d !== S.dark) { root.style.setProperty("--sv-dark", d); S.dark = d; }
    if (w !== S.warm) { root.style.setProperty("--sv-warm", w); S.warm = w; }
  };
  // ——— 播放列那條線 ———
  const safe = () => {
    if (S.off || !root.isConnected) return;
    if (S.sab < 0) {
      const pr = document.createElement("i");
      pr.style.cssText = "position:absolute;left:0;top:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
      root.append(pr); S.sab = pr.offsetHeight; pr.remove();
    }
    const html = document.documentElement, cs = getComputedStyle(html);
    const nav = parseFloat(cs.getPropertyValue("--nav-h")) || 0, dock = html.classList.contains("dock-on") ? parseFloat(cs.getPropertyValue("--dock-h")) || 0 : 0;
    const line = innerHeight - S.sab - nav - dock, v = `${Math.max(0, Math.round(root.getBoundingClientRect().bottom - line))}px`;
    if (v !== S.safeB) { root.style.setProperty("--sv-safe-b", v); S.safeB = v; }
  };
  light(); safe();

  // ——— 到了：幕 ———
  const veils = new Set();
  const takeVeils = () => { for (const v of document.querySelectorAll("body > .pl-sv-veil")) if (!veils.has(v)) { veils.add(v); v.setAttribute("data-sv", "taken"); } };
  const arrive = () => {
    if (S.arrived || S.off) return;
    S.arrived = true; veils.clear();
    call(opts.onArrive);
    kickPrep();
  };
  takeVeils();
  const startArrive = () => {
    if (S.off) return;
    S.fr = 0; takeVeils();
    if (![...veils].some((v) => v.isConnected)) { arrive(); return; }
    let went = false;
    const lift = () => {
      if (went || S.off) return;
      went = true;
      const vs = [...veils].filter((v) => v.isConnected);
      if (!vs.length || calm()) { vs.forEach((v) => v.remove()); arrive(); return; }
      let left = vs.length;
      vs.forEach((v) => fadeOut(v, FADE, () => { v.remove(); if (!--left) arrive(); }, later));
    };
    const imgs = [...root.querySelectorAll("img")].filter((im) => im.getAttribute("src"));
    Promise.all(imgs.map((im) => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}))).then(lift);
    later(lift, VEIL_WAIT);
  };
  { let once = false; const next = () => { if (once) return; once = true; if (S.fr) cancelAnimationFrame(S.fr); startArrive(); }; S.fr = requestAnimationFrame(next); later(next, 100); } // 下一格（面板藏著時 rAF 停：計時墊底）

  // ——— 前後頁 ———
  function kickPrep() {
    if (!pages?.prep || !S.arrived || S.off) return;
    unlater(S.pt);
    S.pt = later(() => {
      S.pt = 0;
      if (S.off || S.moving || P || S.prepAt === S.at) return; // 手指按著、翻的當中：放開／翻好再叫
      S.prepAt = S.at;
      for (const k of [S.at + 1, S.at - 1]) if (inRange(k)) { const r = call(pages.prep, k); r?.catch?.(() => {}); }
    }, PREP_AFTER);
  }

  // ——— 翻頁 ———
  function move(i, dir, p = 0, v = 0) {
    if (S.off || !pages) return false;
    S.moving = true; S.at = i;
    const rem = dir ? 1 - Math.abs(p) : Math.abs(p);
    const ms = calm() ? 0 : Math.round(Math.max(150, Math.min(420, (420 * rem) / (1 + v))));
    let fin = false, cap = 0;
    const done = () => { if (fin) return; fin = true; unlater(cap); if (S.off) return; S.moving = false; kickPrep(); };
    cap = later(done, SETTLE_CAP);
    Promise.resolve(call(pages.settle, i, dir, { p, v, ms })).then(done, done);
    return true;
  }
  const turn = (d) => { const k = Math.sign(Number(d) || 0); return !S.off && !S.moving && k !== 0 && inRange(S.at + k) && move(S.at + k, k); };
  const go = (i) => !S.off && !S.moving && Number.isInteger(i) && inRange(i) && i !== S.at && move(i, Math.sign(i - S.at));

  // ——— 返回 ———
  function goBack() {
    if (S.off || S.leaving) return;
    S.leaving = true; later(() => { S.leaving = false; }, 1000); // 沒換成頁（不該發生）就再收
    if (walked() || !back) history.back(); else location.hash = backRaw;
  }

  // ——— 手指（PointerEvent，照前例 wireStampsAlbum）———
  let P = null, swallow = false, want = 0;
  const frame = () => { S.raf = 0; if (P && P.mode === "x") call(pages.drag, want, P.to); };
  const onDown = (e) => {
    if (e.button > 0 || !e.isPrimary || S.leaving) return;
    P = { x: e.clientX, y: e.clientY, id: e.pointerId, mode: "", vx: 0, lx: e.clientX, lt: performance.now(), p: 0, w: root.clientWidth || innerWidth || 402 };
  };
  const onMove = (e) => {
    if (!P || e.pointerId !== P.id) return;
    const dx = e.clientX - P.x, dy = e.clientY - P.y, now = performance.now();
    if (!P.mode) {
      if (Math.hypot(dx, dy) < SLOP) return;
      P.mode = S.moving ? "none" : Math.abs(dx) > Math.abs(dy) * 1.1 ? (pages ? "x" : "none") : "y";
      try { root.setPointerCapture(e.pointerId); } catch { /* gone */ }
      if (P.mode === "x") { P.dir = dx < 0 ? 1 : -1; P.edge = !inRange(S.at + P.dir); P.to = P.edge ? S.at : S.at + P.dir; unlater(S.pt); S.pt = 0; }
    }
    P.vx = (e.clientX - P.lx) / Math.max(1, now - P.lt); P.lx = e.clientX; P.lt = now;
    if (P.mode !== "x") return;
    let p = dx / P.w;
    p = P.dir > 0 ? Math.max(-1, Math.min(0, p)) : Math.max(0, Math.min(1, p)); // 鎖定的那一邊，不跨零
    if (P.edge) p *= EDGE;
    P.p = p; want = p;
    if (!S.raf) S.raf = requestAnimationFrame(frame);
  };
  const onUp = (e) => {
    if (!P || e.pointerId !== P.id) return;
    const q = P; P = null;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (!q.mode) { kickPrep(); return; } // 點一下：交給 click
    swallow = true; later(() => { swallow = false; }, 0);
    if (q.mode === "y") { if (e.clientY - q.y < -UP && !S.moving) later(goBack, 0); kickPrep(); return; } // 往上滑＝退回（社長 12-05）
    if (q.mode !== "x") { kickPrep(); return; }
    const fling = Math.abs(q.vx) > FLING && Math.sign(q.vx) === -q.dir && Math.abs(q.p) > 0.04;
    const turnIt = !q.edge && (Math.abs(q.p) > PAST || fling);
    move(turnIt ? q.to : S.at, turnIt ? q.dir : 0, q.p, Math.abs(q.vx));
  };
  const onCancel = (e) => {
    if (!P || e.pointerId !== P.id) return;
    const q = P; P = null;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (q.mode === "x") move(S.at, 0, q.p, 0); else kickPrep();
  };
  const onClick = (e) => {
    if (swallow) { e.preventDefault(); e.stopPropagation(); return; }
    const t = e.target;
    if (t?.closest?.("[data-sv-back]")) { e.preventDefault(); e.stopPropagation(); goBack(); return; }
    if (S.moving) { e.preventDefault(); e.stopPropagation(); return; }
    const tn = t?.closest?.("[data-sv-turn]");
    if (tn && pages) { e.preventDefault(); e.stopPropagation(); turn(Number(tn.getAttribute("data-sv-turn"))); }
  };
  const onTouch = (e) => e.stopPropagation(); // 往下滑不是下拉更新（pull.js 聽 document）
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onCancel);
  root.addEventListener("click", onClick, true);
  root.addEventListener("touchstart", onTouch, { passive: true });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(safe) : null;
  ro?.observe(root);
  const mo = typeof MutationObserver === "function" ? new MutationObserver(safe) : null;
  mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
  const tick = setInterval(() => { if (!root.isConnected) stop(); else light(); }, TICK);

  // ——— 離開 ———
  function stop() {
    if (S.off) return;
    S.off = true;
    if (live === stop) live = null;
    root.removeEventListener("pointerdown", onDown); root.removeEventListener("pointermove", onMove); root.removeEventListener("pointerup", onUp);
    root.removeEventListener("pointercancel", onCancel); root.removeEventListener("click", onClick, true); root.removeEventListener("touchstart", onTouch);
    ro?.disconnect(); mo?.disconnect(); clearInterval(tick);
    for (const t of timers) clearTimeout(t);
    timers.clear();
    if (S.raf) cancelAnimationFrame(S.raf);
    if (S.fr) cancelAnimationFrame(S.fr);
    for (const v of veils) v.remove(); // 還沒淡完的幕：不拿掉會蓋住下一頁
    veils.clear();
    const toRoom = Boolean(back) && norm(location.hash || "#/") === back;
    call(opts.onLeave, { toRoom });
    if (toRoom && root.isConnected && !calm()) handOver(root); else freeWhenGone(root);
  }
  stop.go = go; stop.turn = turn; stop.at = () => S.at;
  live = stop;
  return stop;
}
