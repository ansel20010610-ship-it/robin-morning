// 二、5 前廳信插 #/saved/list：捲動順不順（施工 C 自己走一次看，不是正式量測）。go=lt_scroll&n=100&ms=5000
// 每一格把內捲往下推一點（rAF 驅動，等速），從頂捲到底再捲回頂，各記一次 __stat（格數、最大停頓）。程式捲動，不是手指慣性捲動。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  document.startViewTransition = null;
  const idx = await fetch("content/index.json").then((r) => r.json());
  const keys = []; for (const i of idx.issues) for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`);
  const n = Number(q.get("n") || 100), ms = Number(q.get("ms") || 5000), want = JSON.stringify(keys.slice(0, n));
  if (localStorage.getItem("rm.saved") !== want) { localStorage.setItem("rm.saved", want); location.reload(); return; }
  location.hash = "#/saved"; await sleep(2500); location.hash = "#/saved/list"; await sleep(2500);
  const sc = document.querySelector(".pl-vorzimmer-lt-scroll"), H = sc.scrollHeight - sc.clientHeight;
  const run = (a, b) => new Promise((res) => { const t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / ms); sc.scrollTop = a + (b - a) * k; if (k < 1) requestAnimationFrame(f); else res([t0, t]); }; requestAnimationFrame(f); });
  for (const [a, b, nm] of [[0, H, "往下"], [H, 0, "往上"]]) {
    const [t0, t1] = await run(a, b); await sleep(200);
    post(`LOG 捲動 ${nm} n${n} 高 ${H}px ${ms}ms ${window.__stat(t0, t1)}`);
  }
  post("END scroll");
})();
