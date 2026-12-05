// 前廳（調查 A）：停在前廳 N 分鐘，記每一個 rAF、引擎的 setInterval、長的 setTimeout（指針每分鐘那一下）、img.decode 開始與結束、img.src 換圖。
// ?mode=real（照真的時間）｜cross（每兩分鐘那一下之前先把時間撥到另一對時段，逼引擎 paint() 換圖解碼）&min=6.5
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search), mode = q.get("mode") || "real", dur = Number(q.get("min") || 6.5);
  const ev = [], T = () => performance.now(), short = (s) => String(s || "").split("/").slice(-2).join("/");
  const si = window.setInterval;
  window.setInterval = function (fn, ms, ...a) { return si.call(window, function () { const t0 = T(); try { return fn.apply(this, arguments); } finally { ev.push([`setInterval(${ms}) 跑了`, t0, T()]); } }, ms, ...a); };
  const st = window.setTimeout;
  window.setTimeout = function (fn, ms, ...a) { if (!(ms >= 20000)) return st.call(window, fn, ms, ...a); return st.call(window, function () { const t0 = T(); try { return fn.apply(this, arguments); } finally { ev.push([`setTimeout(${Math.round(ms / 1000)}s) 跑了（指針）`, t0, T()]); } }, ms, ...a); };
  const dec = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () { const t0 = T(), s = short(this.src); return dec.call(this).finally(() => ev.push([`decode ${s}`, t0, T()])); };
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", { configurable: true, get() { return d.get.call(this); }, set(v) { const t0 = T(); d.set.call(this, v); ev.push([`src= ${short(v)}`, t0, T()]); } });
  const fr = []; const raf = (t) => { fr.push(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  document.addEventListener("visibilitychange", () => ev.push([`visibilitychange → ${document.visibilityState}`, T(), T()]));
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-2)));
  if (mode === "cross") window.__efMinutes = 720; else delete window.__efMinutes;
  location.hash = "#/archive"; await sleep(800); location.hash = "#/saved"; await sleep(3000);
  const t0 = T(); ev.push(["開始停著", t0, t0]);
  const cross = [600, 800, 1000, 640, 900];   // 上午｜正午、正午｜午後、午後｜夕照…：每一個都跟前一個不同一對
  let k = 0;
  while (T() - t0 < dur * 60000) {
    await sleep(1000);
    if (mode === "cross" && Math.floor((T() - t0) / 60000) % 2 === 0 && Math.floor((T() - t0) / 60000) >= 1 && (T() - t0) % 60000 < 1000) { window.__efMinutes = cross[k++ % cross.length]; ev.push([`撥時間 → ${window.__efMinutes}`, T(), T()]); }
  }
  const t1 = T(), fs = fr.filter((t) => t >= t0 && t <= t1), gaps = [];
  for (let i = 1; i < fs.length; i++) if (fs[i] - fs[i - 1] > 50) gaps.push([fs[i - 1], fs[i]]);
  const rel = (t) => ((t - t0) / 1000).toFixed(2);
  const lines = [`mode=${mode} 停著 ${((t1 - t0) / 60000).toFixed(2)} 分鐘：rAF ${fs.length} 格（每秒 ${(fs.length / ((t1 - t0) / 1000)).toFixed(1)}），超過 50 ms 的停頓 ${gaps.length} 次`];
  for (const [a, b] of gaps) {
    lines.push(`  停頓 ${rel(a)}→${rel(b)} s（${(b - a).toFixed(0)} ms）；前後 0.3 秒內：` + (ev.filter(([, s, e]) => e >= a - 300 && s <= b + 300).map(([n, s, e]) => `${n} [${rel(s)}～${rel(e)}]`).join("；") || "沒有記到的事"));
  }
  lines.push("全部事件：");
  for (const [n, s, e] of ev) lines.push(`  ${rel(s)}～${rel(e)} s（${(e - s).toFixed(1)} ms） ${n}`);
  post(`END ${lines.join("\n")}`);
})();
