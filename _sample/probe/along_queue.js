// 一、8 複核修正第 1 條：沿牆走等圖（GL_WAIT）的當中按收藏。go() 把 #/saved 記進 live.queued、回報已處理（app.js 不畫頁）；
// walkAlong 走不了的出口要跟 arrived() 一樣接著走排隊的網址，否則網址已是 #/saved、畫面停在長廊牆上。
// ?go=along_queue&mode=slot|arrive|slow&click=<手指放開後幾 ms 點收藏，預設 100>
//   arrive：第一次走到長廊北牆 wall0，一站定（20 ms 內）就往左滑（往 wall1 的圖還沒備）
//   slot  ：在 wall0 站 5 秒（wall0→1 正午的圖已在 GPU），宮殿時鐘撥到黃昏（日落前 30 分）＋visibilitychange（paint 換時段），再往左滑（新時段的圖要重備）
//   slow  ：同 slot，另把黃昏的長廊牆圖 decode 延後 800 ms（模擬 iPhone 解碼慢；Mac 上 300 ms 內就備好、重現不出來時用）
// 點收藏＝點底部導覽的「收藏」（app.js #nav：rushHome＋換網址），跟手指點的同一條路。
// 輸出（手指放開起算，每 25 ms 看一次，有變才印）：
//   LOG Q +<ms> at=<.pl 的 data-at> hash=<網址> 站=<網址對到的站> sec=<data-galerie-sec> moving=<0/1> walk=<無/along/gl/2d>
//   END Q <mode>｜…｜網址與站 對得上/對不上｜回到前廳 是/否
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const mode = q.get("mode") || "slot", clickAt = Number(q.get("click") || 100);
  const ef = await import("../../assets/enfilade.js"), Wt = await import("../../assets/wetter.js");
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at, sec = () => pl()?.dataset.galerieSec ?? "-";
  const hm = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const { rise, set } = Wt.sunTimes();
  let R = hm(rise), S = hm(set);
  if (!(R + 240 < S)) [R, S] = [370, 1040];
  const NOON = Math.ceil((R + S) / 2), GOLD = S - 30; // 兩個時段的關鍵時刻：混合比 0，備圖的 key 只有一個時段
  const log = (s) => post("LOG " + s);
  const walkKind = () => { const w = document.querySelector(".pl-walk"); return !w ? "無" : w.classList.contains("pl-along") ? "along" : w.classList.contains("pl-glw") ? "gl" : "2d"; };
  const state = () => `at=${at()} hash=${location.hash} 站=${ef.station(location.hash) ?? "-"} sec=${sec()} moving=${pl()?.classList.contains("moving") ? 1 : 0} walk=${walkKind()}`;
  const repaint = (m) => { window.__efMinutes = m; document.dispatchEvent(new Event("visibilitychange")); };
  const settle = async (pred, maxMs = 25000, every = 100) => { const t = performance.now(); while (performance.now() - t < maxMs) { await sleep(every); if (pred() && !document.querySelector(".pl.moving, .pl-walk")) return true; } return false; };
  // 手指：在宮殿上從右往左滑 160 px，120 ms（rooms/galerie.js 聽 touchstart／touchend）；touchend 送出時 resolve
  const swipe = (dx) => new Promise((done) => {
    const el = pl(), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
    const ev = (type, cx) => { const e = new Event(type, { bubbles: true }); const t = [{ clientX: cx, clientY: y, identifier: 1 }]; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : t }); Object.defineProperty(e, "changedTouches", { value: t }); el.dispatchEvent(e); };
    ev("touchstart", x - dx / 2); setTimeout(() => { ev("touchend", x + dx / 2); done(performance.now()); }, 120);
  });
  if (mode === "slow") { // 黃昏的長廊牆圖解碼慢 800 ms（引擎的 image() 與 paint 都經 HTMLImageElement.decode）
    const od = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () { const p = od.call(this); return /palace\/galerie\.wall\d\/golden\./.test(this.src) ? p.then((v) => sleep(800).then(() => v)) : p; };
  }

  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; for (let n = 0; n < 30 && !at(); n++) await sleep(300); }
  repaint(NOON); await sleep(2000);
  log(`along_queue mode ${mode} click +${clickAt}ms｜日出 ${rise} 日落 ${set}｜正午 ${NOON} 黃昏 ${GOLD}｜起點 ${state()}`);
  location.hash = "#/museum"; // wall0 的網址（app.js route → walk）：照手指點的路走過去，網址跟站對得上；walkTo 不換網址，點收藏會變成點同一頁
  const arrived = await settle(() => at() === "galerie.wall0", 25000, mode === "arrive" ? 20 : 100);
  if (!arrived) { post(`END Q ${mode}｜沒走到 wall0：${state()}`); return; }
  if (mode !== "arrive") {
    await sleep(5000);
    log(`站在 wall0 5 秒｜wall: ${JSON.stringify(ef.glInfo().rigs.filter((k) => k.startsWith("wall:")))}`);
    repaint(GOLD); await sleep(60);
    log(`時鐘撥到 ${GOLD}（黃昏）＋visibilitychange｜${state()}`);
  }
  const navA = document.querySelector('#nav a[href="#/saved"]');
  log(`往左滑（到站後）｜${state()}｜收藏連結 ${navA ? "有" : "沒有"}`);
  const tUp = await swipe(-160);
  let last = "", along = false, glw = false;
  const t0 = performance.now();
  const mark = (why = "") => { const s = state(); if (s !== last || why) { last = s; log(`Q +${(performance.now() - tUp).toFixed(0)} ${s}${why ? "  ← " + why : ""}`); } };
  mark("手指放開");
  let clicked = false;
  while (performance.now() - t0 < 9000) {
    if (!clicked && performance.now() - tUp >= clickAt) {
      clicked = true;
      if (navA) navA.click(); else { ef.rushHome(location.hash); location.hash = "#/saved"; }
      mark(navA ? "點收藏（底部導覽）" : "換網址 #/saved（沒有導覽連結）");
    }
    const w = document.querySelector(".pl-walk");
    if (w?.classList.contains("pl-along")) along = true;
    if (w?.classList.contains("pl-glw") && !w.classList.contains("pl-along")) glw = true;
    mark();
    await sleep(25);
  }
  await settle(() => true, 6000);
  mark("最後");
  const ok = ef.station(location.hash) === at(), home = at() === "vorzimmer.axis";
  post(`END Q ${mode}｜沿牆畫面出現過：${along ? "是" : "否"}｜往前廳的走路畫面出現過：${glw ? "是" : "否"}｜最後 ${state()}｜網址與站 ${ok ? "對得上" : "對不上"}｜回到前廳 ${home ? "是" : "否"}`);
})();
