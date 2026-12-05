// 音樂廳：放慢 k 倍連拍（rAF 與 performance.now 一起放慢，照書房 palace_bib_film.js 的做法），找到站、出發那一刻有沒有東西冒出或消失。
// ?k=8&dir=…&way=in（前廳 → 唱片角：走兩間、轉身、到站）或 out（唱片角 → 轉身離開 → 走回前廳的頭一段）
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), k = Number(q.get("k") || 8), way = q.get("way") || "in";
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window);
  let slow = 1, base = realNow(), vbase = base;
  const vnow = () => vbase + (realNow() - base) / slow;
  const setSlow = (s) => { vbase = vnow(); base = realNow(); slow = s; };
  try { performance.now = vnow; } catch (e) { post(`LOG cannot patch now ${e}`); }
  window.requestAnimationFrame = (cb) => realRAF(() => cb(vnow()));
  window.__efMinutes = 720; document.dispatchEvent(new Event("visibilitychange"));
  await sleep(1500);
  if (way === "out") { location.hash = "#/records"; await sleep(5000); }
  const log = [];
  const state = () => { const pl = document.querySelector(".pl"); const w = pl?.querySelector(".pl-walk"); return `${pl?.dataset.at} moving=${pl?.classList.contains("moving")} walk=${w ? (w.classList.contains("pl-turn") ? "turn" : "step") : "-"} st=${[...pl.querySelectorAll(".pl-st")].map((s) => `${s.style.visibility || "v"}/${s.style.opacity || "1"}`).join(",")} lab=${pl.querySelectorAll(".pl-musikzimmer-label").length} taps=${pl.querySelectorAll(".pl-musikzimmer-tap a").length}`; };
  setSlow(k);
  const t0 = realNow();
  if (way === "out") history.back(); else location.hash = "#/records";
  // in：兩步（約 1.06 + 1.37 s）＋轉身 0.9 s＋到站後 0.6 s；out：轉身 0.85 s＋第一步 1.37 s＋0.3 s
  const span = (way === "in" ? 1060 + 1370 + 900 + 600 : 850 + 1370 + 300) * k, n = way === "in" ? 200 : 140, gap = span / n;
  for (let i = 0; i < n; i++) {
    const t = realNow() - t0;
    log.push(`${String(i).padStart(3, "0")} ${(t / k).toFixed(0).padStart(5)}ms(播放時間) ${state()} ${document.visibilityState}`);
    await grab(`${dir}/f${String(i).padStart(3, "0")}.png`);
    const wait = t0 + (i + 1) * gap - realNow(); if (wait > 0) await sleep(wait);
  }
  setSlow(1);
  await sleep(800);
  await grab(`${dir}/settled.png`);
  log.push(`settled ${state()}`);
  post(`LOG ${log.join("\nLOG ")}`);
  post("END film");
})();
