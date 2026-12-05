// 前廳（調查 B）：點平面圖到近看出現要幾毫秒。冷（前廳剛畫好 150 ms 就點）、熱（停好 1.5 秒才點）、走路後（從書房退回來 800 ms 就點，跟量測腳本一樣）各 n 次。
// 「出現」＝ .pl 的 data-at 是 vorzimmer.plan、沒有 moving、房間模組的熱區在。也記點下去那一刻 .pl 有沒有 moving（是不是跟前一段走路撞在一起）。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search), n = Number(q.get("n") || 10);
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-2)));
  window.__efMinutes = 720;
  const pl = () => document.querySelector(".pl");
  const at = (id) => pl()?.dataset.at === id && !pl()?.classList.contains("moving");
  const arrived = () => at("vorzimmer.plan") && document.querySelector('.pl-vorzimmer-hot a[href="#/shelf"]');
  const until = (f, max = 8000) => new Promise((r) => { const t0 = performance.now(); const k = () => { if (f()) r(performance.now() - t0); else if (performance.now() - t0 > max) r(-1); else requestAnimationFrame(k); }; k(); });
  const tap = async () => { const mv = pl()?.classList.contains("moving"); location.hash = "#/saved/plan"; const ms = await until(arrived); return [ms, mv]; };
  const res = { cold: [], warm: [], afterwalk: [] };
  for (let i = 0; i < n; i++) { // 冷
    location.hash = "#/archive"; await sleep(800); location.hash = "#/saved"; await sleep(150);
    res.cold.push(await tap()); history.back(); await until(() => at("vorzimmer.axis")); await sleep(300);
  }
  for (let i = 0; i < n; i++) { // 熱
    await until(() => at("vorzimmer.axis")); await sleep(1500);
    res.warm.push(await tap()); history.back(); await until(() => at("vorzimmer.axis"));
  }
  for (let i = 0; i < n; i++) { // 走路後
    await sleep(800); location.hash = "#/shelf"; await until(() => at("bibliothek.axis")); await sleep(600);
    history.back(); await until(() => at("vorzimmer.axis")); await sleep(800);
    res.afterwalk.push(await tap()); history.back(); await until(() => at("vorzimmer.axis"));
  }
  const fmt = (a) => a.map(([ms, mv]) => `${ms < 0 ? "沒到" : Math.round(ms)}${mv ? "*" : ""}`).join(" ");
  const st = (a) => { const v = a.map(([ms]) => ms).filter((x) => x >= 0).sort((x, y) => x - y); return v.length ? `最快 ${Math.round(v[0])}、中位 ${Math.round(v[v.length >> 1])}、最慢 ${Math.round(v[v.length - 1])} ms；沒到 ${a.length - v.length} 次` : "全部沒到"; };
  post(`END plantap n=${n}（* ＝點下去時還在走路）\n冷：${fmt(res.cold)}\n  ${st(res.cold)}\n熱：${fmt(res.warm)}\n  ${st(res.warm)}\n走路後：${fmt(res.afterwalk)}\n  ${st(res.afterwalk)}`);
})();
