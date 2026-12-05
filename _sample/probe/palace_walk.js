// 宮殿穿堂（照片級）WebKit 量測：前廳 → 書房門檻的走路，熱的、冷的、倒退、第二次、停著；每一段 rAF 時間戳
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const out = [];
  const ms = 2600;
  const run = async (label, fn, wait = ms) => { const t0 = performance.now(); fn(); await sleep(wait); out.push(`${label.padEnd(26)} ${window.__stat(t0, t0 + wait - 200)}`); };
  // warm: the step's canvases were made while the hall stood still (as when the reader looks before tapping)
  await sleep(1500);
  await run("walk in (warm)", () => { location.hash = "#/shelf"; });
  if (dir) await grab(`${dir}/at_library.png`);
  await run("walk out (warm)", () => history.back());
  await sleep(800);
  await run("walk in 2", () => { location.hash = "#/shelf"; });
  await run("walk out 2", () => history.back());
  // cold: 收藏 drawn anew from another tab, the doorway tapped 150 ms later (canvases made at the tap)
  location.hash = "#/archive"; await sleep(1200);
  location.hash = "#/saved"; await sleep(150);
  await run("walk in (cold, 150 ms)", () => { location.hash = "#/shelf"; });
  await run("walk out", () => history.back());
  await sleep(600);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle hall (flame, 2 s)".padEnd(26)} ${window.__stat(t0, t0 + 2000)}`); }
  // the hour's cross-fade: an hour's worth of fade set at once (opacity only)
  { const t0 = performance.now(); for (let k = 0; k < 20; k++) { window.__efMinutes = 600 + k * 9; } await sleep(1200); out.push(`${"after slot changes".padEnd(26)} ${window.__stat(t0, t0 + 1000)}`); }
  post(`END ${out.join("\n")}`);
})();
