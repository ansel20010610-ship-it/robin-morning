// 前廳正式版（前廳視窗 11-30）WebKit 量測：前廳 → 書房門檻走進去、走出來；點平面圖到近看、從近看點書房走過去；
// 停著讓指針與降臨環火焰動（指針每 0.5 秒假裝過一分鐘，順便觸發引擎換時段的圖與信插補圖同步）。每一段 rAF 時間戳。
(async () => {
  const { post, sleep } = window.__probe, qd = new URLSearchParams(location.search).get("date");
  if (qd) { const real = Date.now.bind(Date), off = Date.parse(`${qd}T12:00:00+08:00`) - real(); Date.now = () => real() + off; } // ?date=2026-12-25：在節期變體裡量
  const out = [], ms = 2600, vis = [], T0 = performance.now();
  let wasHidden = false; // 量測腳本自己也會丟假的 visibilitychange（指針那一段），只記真的變成 hidden 與之後回來
  document.addEventListener("visibilitychange", () => { if (document.hidden || wasHidden) vis.push(`${((performance.now() - T0) / 1000).toFixed(1)}s→${document.visibilityState}`); wasHidden = document.hidden; });
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-2))); // 兩篇：信插疊補圖
  const run = async (label, fn, wait = ms) => { const t0 = performance.now(); fn(); await sleep(wait); out.push(`${label.padEnd(30)} ${window.__stat(t0, t0 + wait - 200)}`); };
  window.__efMinutes = 720; location.hash = "#/archive"; await sleep(900); location.hash = "#/saved"; await sleep(2400);
  out.push(`rack patches ${document.querySelectorAll(".pl-vorzimmer-rack").length}, hands ${document.querySelectorAll(".pl-vorzimmer-hand").length}`);
  await run("walk in (warm)", () => { location.hash = "#/shelf"; });
  await run("walk out (warm)", () => history.back());
  await sleep(800);
  await run("walk in 2", () => { location.hash = "#/shelf"; });
  await run("walk out 2", () => history.back());
  location.hash = "#/archive"; await sleep(1200);
  location.hash = "#/saved"; await sleep(150);
  await run("walk in (cold, 150 ms)", () => { location.hash = "#/shelf"; });
  await run("walk out", () => history.back());
  await sleep(800);
  await run("tap plan → close-up", () => { location.hash = "#/saved/plan"; });
  const S = () => `hash=${location.hash} at=${document.querySelector(".pl")?.dataset.at} moving=${document.querySelector(".pl")?.classList.contains("moving")} st=${[...document.querySelectorAll(".pl-st")].map((s) => s.dataset.id).join("|")}`;
  for (let k = 0; k < 30 && !document.querySelector('.pl-vorzimmer-hot a[href="#/shelf"]'); k++) { if (!k) out.push(`not at the plan yet: ${S()}`); await sleep(100); }
  out.push(`plan hot rooms (舞廳、花園沒有內頁，不給點) ${document.querySelectorAll(".pl-vorzimmer-hot a").length}  ${S()}`);
  await run("plan: tap 書房 → walk", () => { document.querySelector('.pl-vorzimmer-hot a[href="#/shelf"] i').click(); }, 3400);
  out.push(`at ${location.hash} ${document.querySelector(".pl")?.dataset.at}`);
  await run("back to plan", () => history.back(), 3400);
  await run("plan: tap 前廳 → back", () => { document.querySelector('.pl-vorzimmer-hot a[href="#/saved"] i').click(); });
  out.push(`at ${location.hash} ${document.querySelector(".pl")?.dataset.at}`);
  await sleep(600);
  { const t0 = performance.now(); await sleep(3200); out.push(`${"idle hall (flame, 3 s)".padEnd(30)} ${window.__stat(t0, t0 + 3000)}`); }
  { // the hands step a minute every half second; each step is a visibilitychange, so the engine also repaints the hour
    const t0 = performance.now();
    for (let k = 0; k < 8; k++) { window.__efMinutes = 600 + k * 23; document.dispatchEvent(new Event("visibilitychange")); await sleep(500); }
    out.push(`${"hands + hour steps (4 s)".padEnd(30)} ${window.__stat(t0, t0 + 3800)}`);
  }
  const h = document.querySelector("[data-m]")?.style.transform, r = [...document.querySelectorAll(".pl-vorzimmer-rack")].map((i) => i.getAttribute("src").split("/").pop() + "@" + (i.style.opacity || 1)).join(" "), b = [...document.querySelectorAll(".pl-st > .pl-im")].map((i) => i.getAttribute("src").split("/").pop() + "@" + (i.style.opacity || 1)).join(" ");
  out.push(`after: minute ${h}; base ${b}; rack ${r}`);
  out.push(`page hidden during run: ${vis.length ? vis.join(" ") : "never"}；圖 ${document.querySelector(".pl-st > .pl-im")?.getAttribute("src")}`);
  post(`END ${out.join("\n")}`);
})();
