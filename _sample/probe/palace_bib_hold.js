// 書房：走路某一格（holdAt）截圖，只截圖、不量格數。?ps=0.55,1&dir=…
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js");
  window.__efMinutes = 720; document.dispatchEvent(new Event("visibilitychange")); await sleep(1500);
  for (const p of (q.get("ps") || "0.55,1").split(",").map(Number)) { await ef.holdAt(p, "vorzimmer.axis", "bibliothek.axis"); await sleep(900); await grab(`${dir}/hold_${p}.png`); }
  post("END hold");
})();
