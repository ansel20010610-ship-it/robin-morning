// 書房：把「從書牆退回前廳」放慢 k 倍播（rAF 與 performance.now 一起放慢），邊播邊連拍，找閃的那一格。?k=8&dir=…&dir2=走進（in）或退出（out）
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), k = Number(q.get("k") || 8), way = q.get("way") || "out";
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window);
  let slow = 1, base = realNow(), vbase = base;
  const vnow = () => vbase + (realNow() - base) / slow;
  const setSlow = (s) => { vbase = vnow(); base = realNow(); slow = s; };
  try { performance.now = vnow; } catch (e) { post(`LOG cannot patch now ${e}`); }
  window.requestAnimationFrame = (cb) => realRAF(() => cb(vnow()));
  window.__efMinutes = 720; document.dispatchEvent(new Event("visibilitychange"));
  await sleep(1500);
  if (way === "out") { location.hash = "#/shelf"; await sleep(4000); }
  const log = [];
  const state = () => { const pl = document.querySelector(".pl"); const w = pl?.querySelector(".pl-walk"); return `${pl?.dataset.at} moving=${pl?.classList.contains("moving")} walk=${w ? (w.classList.contains("pl-turn") ? "turn" : "step") : "-"} st=${[...pl.querySelectorAll(".pl-st")].map((s) => `${s.style.visibility || "v"}/${s.style.opacity || "1"}`).join(",")}`; };
  setSlow(k);
  const t0 = realNow();
  if (way === "out") history.back(); else location.hash = "#/shelf";
  const span = (850 + 1700 + 500) * k, n = 160, gap = span / n; // 160 格平均分在整段（播放時間約每 19 ms 一格）
  for (let i = 0; i < n; i++) {
    const t = realNow() - t0;
    log.push(`${String(i).padStart(3, "0")} ${(t / k).toFixed(0).padStart(5)}ms(播放時間) ${state()} ${document.visibilityState}`);
    await grab(`${dir}/f${String(i).padStart(3, "0")}.png`);
    const wait = t0 + (i + 1) * gap - realNow(); if (wait > 0) await sleep(wait);
  }
  setSlow(1);
  post(`LOG ${log.join("\nLOG ")}`);
  post("END film");
})();
