// 快速走（eng6，社長 12-06「按收藏要退回前聽 以及按平面圖要快速進入房間 走路速度要很快」）的 WebKit 量測。
// go=rush_walk&t=705[&speeds=甲,乙,丙][&box=1][&dark=1]
//   speeds  每一種速度（localStorage rm.palace.walk）各量：平面圖點錢幣陳列室（#/saved/plan → #/medals）、在展櫃站按導覽列「收藏」回前廳；
//           box=1 再量：在盒頁（#/medals/box，子畫面）按「收藏」回前廳。dark=1：深色主題（站圖有 filter，畫布要先調色，最費工）。
//   每種速度開頭先離開收藏再回來（宮殿重畫，舊畫法的畫布不沿用上一種速度做好的），再走到近看平面圖站定（只留前後兩間的圖）。
// 每一趟一行總表，加上每一段（每換一層 .pl-walk 算一段：新畫法一整串算一段，舊畫法一步一段）一行：
//   HH:MM:SS–HH:MM:SS <標籤> [gl>2d…] start +Nms trip Tms move nX fpsY maxGapZ slowW | all …  A→B
//   start＝按下去到走路畫面出現；trip＝按下去到站定（沒有 .pl-walk、沒有 .moving）；move＝走路畫面出現到消失；all＝按下去到站定後 1 秒；
//   blank＝走路當中，既沒有走路畫面、站也藏著或不在的格數（白屏）。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const speeds = (q.get("speeds") || "甲,乙,丙").split(",").map((s) => s.trim()).filter(Boolean);
  const pl = () => document.querySelector(".pl");
  const at = () => pl()?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  const until = async (f, max = 20000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const settle = async (id) => { const ok = await until(() => still(id)); await sleep(1600); return ok; };
  const out = [];
  const run = async (label, fn, pair, target) => {
    const c0 = clock(), t0 = performance.now(), segs = [];
    let began = 0, ended = 0, lastW = null, blank = 0, on = true;
    const look = () => { if (!on) return; const st = document.querySelector(".pl-st"); if (began && !ended && !document.querySelector(".pl-walk") && (!st || st.style.visibility === "hidden")) blank++; requestAnimationFrame(look); };
    requestAnimationFrame(look);
    const id = setInterval(() => {
      const now = performance.now() - t0, ws = document.querySelectorAll(".pl-walk"), w = ws[ws.length - 1] || null;
      if (w && !began) began = now;
      if (w && w !== lastW) { segs.push([now, w.classList.contains("pl-glw") ? "gl" : "2d"]); lastW = w; }
      if (began && !ended && !w && !document.querySelector(".pl.moving")) ended = now;
    }, 4);
    fn();
    await until(() => ended > 0 || (!began && performance.now() - t0 > 4000 && !document.querySelector(".pl.moving")), 25000);
    const tEnd = ended || performance.now() - t0;
    await sleep(1100);
    clearInterval(id); on = false;
    const tag = segs.length ? segs.map((s) => s[1]).join(">") : "none";
    const mv = began ? window.__stat(t0 + began, t0 + tEnd) : "n0";
    const all = window.__stat(t0, t0 + tEnd + 1000);
    const ok = at() === target ? "" : `  （沒走到 ${target}，停在 ${at()}）`;
    out.push(`${c0}–${clock()} ${label.padEnd(24)} [${tag}] start +${began.toFixed(0)}ms trip ${tEnd.toFixed(0)}ms blank ${blank} move ${mv} | all ${all}  ${pair}${ok}`);
    segs.forEach(([s, k], i) => { const e = i + 1 < segs.length ? segs[i + 1][0] : tEnd; out.push(`    段 ${i + 1} [${k}] ${s.toFixed(0)}–${e.toFixed(0)}ms（${(e - s).toFixed(0)} ms）${window.__stat(t0 + s, t0 + e)}`); });
  };
  const navSaved = () => document.querySelector('#nav a[href="#/saved"]').click();

  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; await until(() => at(), 10000); }
  await settle("vorzimmer.axis");
  if (q.get("dark") === "1") document.documentElement.dataset.theme = "dark";
  post(`LOG rush_walk t ${q.get("t")} speeds ${speeds.join(",")} theme ${document.documentElement.dataset.theme || "系統"} ua ${navigator.userAgent.slice(0, 40)}`);
  for (const sp of speeds) {
    try { localStorage.setItem("rm.palace.walk", sp); } catch { /* ignore */ }
    location.hash = "#/archive"; await sleep(1200); location.hash = "#/saved"; await settle("vorzimmer.axis");
    location.hash = "#/saved/plan"; await settle("vorzimmer.plan");
    const a = document.querySelector('.pl-vorzimmer-hot a[href="#/medals"]');
    if (!a) { out.push(`${sp}: 平面圖上找不到 #/medals 的熱區`); continue; }
    await run(`平面圖→07 ${sp}`, () => a.click(), "vorzimmer.plan→muenzkabinett.case", "muenzkabinett.case");
    await settle("muenzkabinett.case");
    await run(`收藏 07→前廳 ${sp}`, navSaved, "muenzkabinett.case→vorzimmer.axis", "vorzimmer.axis");
    await settle("vorzimmer.axis");
    if (q.get("box") === "1") {
      location.hash = "#/medals"; await settle("muenzkabinett.case");
      location.hash = "#/medals/box"; await sleep(3000);
      await run(`收藏 盒頁→前廳 ${sp}`, navSaved, "#/medals/box→vorzimmer.axis", "vorzimmer.axis");
      await settle("vorzimmer.axis");
    }
  }
  post(`END ${out.join("\n")}`);
})();
