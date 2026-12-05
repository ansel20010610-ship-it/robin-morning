// 連續格的播放量測：24 格 WebP 全部先解碼，再用 opacity 一格一格換（img），或畫進一張 canvas（drawImage）
addEventListener('error', (e) => { try { window.webkit.messageHandlers.probe.postMessage('END ERR ' + e.message); } catch {} });
addEventListener('unhandledrejection', (e) => { try { window.webkit.messageHandlers.probe.postMessage('END REJ ' + e.reason); } catch {} });
(async () => {
  const post = (m) => { try { window.webkit?.messageHandlers?.probe?.postMessage(m); } catch {} console.log(m); };
  const q = new URLSearchParams(location.search), res = q.get("res") || "full", mode = q.get("mode") || "img", n = 24, ms = Number(q.get("ms") || 1600);
  const box = document.getElementById("box"), sleep = (t) => new Promise((r) => setTimeout(r, t));
  const frames = []; const tick = (t) => { frames.push(t); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  const stat = (t0, t1) => { const fs = frames.filter((t) => t >= t0 && t <= t1); let gap = 0, slow = 0; for (let k = 1; k < fs.length; k++) { const g = fs[k] - fs[k - 1]; gap = Math.max(gap, g); if (g > 34) slow++; } return `n${fs.length} fps${(fs.length / ((t1 - t0) / 1000)).toFixed(1)} maxGap${gap.toFixed(1)} slow${slow}`; };
  const t0 = performance.now();
  const imgs = await Promise.all(Array.from({ length: n }, async (_, i) => { const im = new Image(); im.src = `_sample/frames/${res}/${String(i).padStart(2, "0")}.webp`; try { await im.decode(); } catch { await new Promise((r) => { if (im.complete) r(); else im.onload = im.onerror = r; }); } return im; }));
  const tLoad = performance.now() - t0;
  let show;
  if (mode === "img") { for (const im of imgs) box.append(im); let cur = null; show = (k) => { if (cur) cur.style.opacity = 0; cur = imgs[k]; cur.style.opacity = 1; }; }
  else { const c = document.createElement("canvas"); c.width = 804; c.height = 1748; c.style.opacity = 1; box.append(c); const x = c.getContext("2d"); show = (k) => x.drawImage(imgs[k], 0, 0, 804, 1748); }
  show(0); await sleep(800);
  const out = [`frames ${res} ${mode}: load+decode ${n} in ${tLoad.toFixed(0)} ms`];
  for (let rep = 0; rep < 3; rep++) {
    const s0 = performance.now();
    await new Promise((done) => { const step = (now) => { const u = Math.min(1, (now - s0) / ms), k = Math.max(0, Math.min(n - 1, Math.floor(u * n))); show(k); if (u < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
    out.push(`play ${rep + 1} (${ms} ms, ${(n / (ms / 1000)).toFixed(0)} distinct/s)  ${stat(s0, s0 + ms)}`);
    await sleep(500);
  }
  post(`END ${out.join("\n")}`);
})();
