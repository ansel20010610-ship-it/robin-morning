// 前廳（調查 B）：這一頁第一次點平面圖（真的冷）。?w=前廳畫好後等幾毫秒才點（150＝還沒預先解碼、3000＝引擎 ready() 已經先解碼）
// 記：點到「轉身開始」（.pl-turn 出現＝兩站的圖都解碼好了）、點到「近看出現」的毫秒；近看兩張圖的下載時間（Resource Timing）與 decode 時間；點下去那一刻有沒有在走路。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search), w = Number(q.get("w") || 150);
  const T = () => performance.now(), dl = [], fr = [];
  const raf = (t) => { fr.push(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  const dec = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () { const t0 = T(), s = String(this.src).split("/").slice(-2).join("/"); return dec.call(this).finally(() => dl.push([s, t0, T()])); };
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-2)));
  window.__efMinutes = 720; location.hash = "#/archive"; await sleep(800);
  const tDraw = T(); location.hash = "#/saved";
  const pl = () => document.querySelector(".pl");
  const until = (f, max = 10000) => new Promise((r) => { const t0 = T(); const k = () => { if (f()) r(T() - t0); else if (T() - t0 > max) r(-1); else requestAnimationFrame(k); }; k(); });
  await until(() => pl()?.dataset.at === "vorzimmer.axis"); await sleep(w);
  const mv = pl()?.classList.contains("moving"), t0 = T(); location.hash = "#/saved/plan";
  let turn = -1; until(() => document.querySelector(".pl-turn")).then((ms) => { turn = ms; });
  const ms = await until(() => pl()?.dataset.at === "vorzimmer.plan" && !pl()?.classList.contains("moving") && document.querySelector('.pl-vorzimmer-hot a[href="#/shelf"]'));
  const rt = performance.getEntriesByType("resource").filter((e) => /vorzimmer\.plan\/noon/.test(e.name)).map((e) => `下載 ${e.name.split("/").pop()} ${Math.round(e.startTime - t0)}→${Math.round(e.responseEnd - t0)} ms`);
  const dd = dl.filter(([s]) => /vorzimmer\.plan\//.test(s)).map(([s, a, b]) => `decode ${s.split("/").pop()} ${Math.round(a - t0)}→${Math.round(b - t0)} ms`);
  const fs = fr.filter((t) => t >= t0 && t <= t0 + (ms < 0 ? 10000 : ms)); let gap = 0, ga = 0; for (let i = 1; i < fs.length; i++) if (fs[i] - fs[i - 1] > gap) { gap = fs[i] - fs[i - 1]; ga = fs[i - 1] - t0; }
  post(`END firsttap w=${w} rAF ${fs.length} 格、最大停頓 ${Math.round(gap)} ms（點後 ${Math.round(ga)} ms 起） 點下去時在走路=${mv} 轉身開始 ${Math.round(turn)} ms 近看出現 ${ms < 0 ? "沒到（10 秒）" : Math.round(ms) + " ms"}｜${rt.join("；")}｜${dd.join("；")}`);
})();
