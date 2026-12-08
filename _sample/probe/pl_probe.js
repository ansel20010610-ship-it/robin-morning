// Enfilade sample probe (scratch copy only). ?h=<hash>&shot=<png path>&go=<script name>&t=<minutes TW>
(() => {
  const post = (m) => { try { window.webkit?.messageHandlers?.probe?.postMessage(m); } catch {} console.log("PROBE", m); };
  addEventListener("error", (e) => post(`LOG ERR ${e.message} ${e.filename}:${e.lineno}`));
  addEventListener("unhandledrejection", (e) => post(`LOG REJ ${e.reason}`));
  const q = new URLSearchParams(location.search);
  // calm=1（二、1 減少動態那一輪）：app.js 載入以前，把 prefers-reduced-motion: reduce 回成 true（不改系統設定；CSS 的 @media 不跟）
  if (q.get("calm") === "1") { const mm = window.matchMedia.bind(window); window.matchMedia = (s) => (/prefers-reduced-motion:\s*reduce/.test(s) ? Object.assign(new EventTarget(), { matches: true, media: s, onchange: null, addListener() {}, removeListener() {} }) : mm(s)); }
  if (q.get("t")) window.__efMinutes = Number(q.get("t"));
  // 二、1 整合（查「資料還沒載完就畫」）：content/*.json 抓失敗或不是 200 就記一行
  { const f0 = window.fetch.bind(window); window.fetch = (u, o) => { const s = String(u?.url || u); return f0(u, o).then((r) => { if (/content\/.*\.json/.test(s) && !r.ok) post(`LOG FETCH ${r.status} ${s}`); return r; }, (e) => { if (/content\//.test(s)) post(`LOG FETCH 失敗 ${s} ${e}`); throw e; }); }; }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = (path) => new Promise((r) => { window.__shot = r; post(`SHOT ${path} ${innerWidth} ${innerHeight}`); });
  const grab = (path) => new Promise((r) => { window.__shot = r; post(`GRAB ${path}`); });
  window.__probe = { post, sleep, shot, grab };
  const frames = []; const tick = (t) => { frames.push(t); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  window.__stat = (t0, t1) => { const fs = frames.filter((t) => t >= t0 && t <= t1); let gap = 0, slow = 0; for (let k = 1; k < fs.length; k++) { const g = fs[k] - fs[k - 1]; gap = Math.max(gap, g); if (g > 34) slow++; } return `n${fs.length} fps${(fs.length / ((t1 - t0) / 1000)).toFixed(1)} maxGap${gap.toFixed(1)} slow${slow}`; };
  async function seed() {
    const idx = await fetch("content/index.json").then((r) => r.json());
    const keys = [], dates = [];
    for (const i of idx.issues) { if (i.date > "2026-11-29") continue; dates.push(i.date); for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`); }
    localStorage.setItem("rm.read", JSON.stringify(keys)); localStorage.setItem("rm.digest.done", JSON.stringify(dates));
    if (q.get("sonder") !== "0") localStorage.setItem("rm.sonder", "true");
  }
  async function run() {
    if (!localStorage.getItem("rm.read")) { await seed(); location.reload(); return; }
    const h = "#/" + (q.get("h") || "saved").replace(/^(%23|#)?\/?/, "");
    await sleep(1200);
    for (const b of document.querySelectorAll("button")) if (/知道了|知 道 了/.test(b.textContent.replace(/\s/g, ""))) b.click(); // the 出門前 card
    await sleep(300);
    if (location.hash !== h) location.hash = h;
    for (let n = 0; n < 12 && h.startsWith("#/saved") && !document.querySelector(".pl"); n++) {
      for (const b of document.querySelectorAll("button, a")) if (/^知道了$/.test(b.textContent.replace(/\s/g, ""))) b.click();
      if (n % 3 === 2) { location.hash = "#/archive"; await sleep(200); location.hash = h; }
      await sleep(700);
    }
    post(`LOG at ${location.hash} pl=${Boolean(document.querySelector(".pl"))} dialogs=${[...document.querySelectorAll("dialog[open], .outdoor, [class*=outdoor]")].map((d) => d.className || d.id).join(",")}`);
    await sleep(Number(q.get("wait") || 4000)); await document.fonts.ready;
    const go = q.get("go");
    if (go && window.__efScripts?.[go]) { await window.__efScripts[go](q); return; }
    if (go) { const s = document.createElement("script"); s.src = `_sample/probe/${go}.js`; document.head.append(s); return; }
    if (q.get("shot")) await shot(q.get("shot"));
    if (q.get("grab")) await grab(q.get("grab"));
    post("END done");
  }
  addEventListener("load", () => run());
})();
