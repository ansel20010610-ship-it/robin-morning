// 音樂廳（派工 03）WebKit 量測：前廳 → 唱片角（走兩間＋轉身）、點唱片箱 → 原本的唱片頁、返回、點留聲機 → 唱盤頁、返回、
// 走回前廳、再走進來、停著、換時段、白布滑落。?records=0 量沒有唱片的樣子（白布、只有唱片箱可點）。
// 每一段記 rAF 的每秒格數與最大停頓（pl_probe.js 的 __stat），頁面被當成看不見的時段另外記。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const out = [], hid = [];
  document.addEventListener("visibilitychange", () => hid.push(`${document.visibilityState}@${Math.round(performance.now())}`));
  post("LOG probe start");
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(34)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => { if (!el) post("LOG MISSING element"); el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); };
  const at = () => document.querySelector(".pl")?.dataset.at;
  // test data: ?records=0 drops every 古典音樂 piece from what was read (the probe's own non-persistent store), then the app is drawn anew
  const want0 = q.get("records") === "0";
  const read = JSON.parse(localStorage.getItem("rm.read") || "[]"), hasMusic = read.some((k) => k.endsWith("/music"));
  if (want0 && hasMusic) { localStorage.setItem("rm.read", JSON.stringify(read.filter((k) => !k.endsWith("/music")))); location.reload(); return; }
  await sleep(1500);
  const n = (document.querySelector(".pl") && JSON.stringify([...document.querySelectorAll(".pl-plaque span")].map((s) => s.textContent))) || "";
  post(`LOG records=${want0 ? 0 : "all"} plaques=${n}`);
  await run("walk in → record corner (warm)", () => { location.hash = "#/records"; }, 4800);
  const taps = () => [...document.querySelectorAll(".pl-musikzimmer-tap a")];
  post(`LOG corner at=${at()} taps=${taps().map((a) => a.getAttribute("href")).join(",")} label=${Boolean(document.querySelector(".pl-st .pl-musikzimmer-label"))} variant=${(document.querySelector(".pl-st .pl-im")?.src || "").split("/").slice(-2, -1)[0]}`);
  if (dir) await grab(`${dir}/1_corner.png`);
  // the real hit areas: the middle of each tap, and what is under it
  for (const a of taps()) { const r = a.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a"); post(`LOG hit ${a.getAttribute("href")} rect=${[r.left, r.top, r.width, r.height].map(Math.round).join(",")} → ${el?.getAttribute("href")}`); }
  await run("tap the crate → record page", () => click(document.querySelector('.pl-musikzimmer-tap a[href="#/records/crate"]')), 2200);
  post(`LOG after crate: ${location.hash} crate=${Boolean(document.querySelector(".crate-scene"))} pl=${Boolean(document.querySelector(".pl"))}`);
  if (dir) await grab(`${dir}/2_crate_page.png`);
  await run("back → record corner (cold)", () => history.back(), 2000);
  post(`LOG back at=${at()} hash=${location.hash}`);
  const ph = document.querySelector('.pl-musikzimmer-tap a[href^="#/records/2"]');
  if (ph) {
    await run("tap the gramophone → turntable", () => click(ph), 2200);
    post(`LOG after phono: ${location.hash} deck=${Boolean(document.querySelector(".deck-scene"))}`);
    if (dir) await grab(`${dir}/3_turntable.png`);
    await run("back → record corner (cold)", () => history.back(), 2000);
    post(`LOG back2 at=${at()} hash=${location.hash}`);
  } else post("LOG no gramophone tap (no record)");
  await run("walk out → 前廳", () => history.back(), 4500);
  post(`LOG out: ${location.hash} at=${at()}`);
  await sleep(600);
  await run("walk in 2", () => { location.hash = "#/records"; }, 4800);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the corner (2 s)".padEnd(34)} ${window.__stat(t0, t0 + 2000)}`); }
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    out.push(`${("repaint at " + m + " min").padEnd(34)} ${window.__stat(t0, t0 + 1200)}`);
    const k = (sel) => [...document.querySelectorAll(sel)].map((i) => i.src.split("/").slice(-1)[0].split(".")[0]).join("/");
    post(`LOG repaint ${m}: station=${k(".pl-st .pl-im")} gilt=${document.querySelector(".pl-st .pl-musikzimmer-label")?.style.color}`);
  }
  if (!want0) {
    // the dust sheets slide off (seen empty once, now with a record): leave, set the marks, come back
    localStorage.setItem("rm.palace.musikzimmer.sawEmpty", "1"); localStorage.removeItem("rm.palace.musikzimmer.unveiled");
    await run("walk out (for the sheets)", () => history.back(), 4500);
    // 11-30 第二輪: the walk in and the slide measured apart (the slide from the moment its animation starts, 2.6 s)
    { const t0 = performance.now(); location.hash = "#/records";
      const sheetAnim = () => document.getAnimations().find((a) => /pl-musikzimmer-sheet/.test(String(a.effect?.target?.className || "")));
      let a0 = null; for (let n = 0; n < 400 && !a0; n++) { await sleep(20); a0 = sheetAnim(); }
      const t1 = performance.now(); out.push(`${"walk in (sheets carried in)".padEnd(34)} ${window.__stat(t0, t1 - 20)}`);
      post(`LOG sheets anim=${Boolean(a0)} after ${Math.round(t1 - t0)} ms pieces=${[...document.querySelectorAll(".pl-musikzimmer-sheet, .pl-musikzimmer-bare")].map((e) => e.className).join(",")} imgs=${[...document.querySelectorAll(".pl-musikzimmer-sheet img, .pl-musikzimmer-bare img")].map((i) => i.src.split("/").slice(-2).join("/")).join(",")}`);
      await sleep(2900); out.push(`${"sheets slide off (2.6 s)".padEnd(34)} ${window.__stat(t1, t1 + 2600)}`); }
    post(`LOG unveiled=${localStorage.getItem("rm.palace.musikzimmer.unveiled")} sheets_left=${document.querySelectorAll(".pl-musikzimmer-sheet, .pl-musikzimmer-bare").length}`);
  }
  // 11-30 第二輪: a tap, then the tab bar's 今日 at once — the page must stay 今日 (not be pulled to the crate page)
  if (at() === "musikzimmer.crate") {
    const c = document.querySelector('.pl-musikzimmer-tap a[href="#/records/crate"]'), seen = [];
    const hc = () => seen.push(location.hash); addEventListener("hashchange", hc);
    click(c); await sleep(160); document.querySelector('#nav a[href="#/"]')?.click(); await sleep(1600);
    removeEventListener("hashchange", hc);
    post(`LOG race: tapped the crate, 今日 after 160 ms → hashes ${seen.join(" ")} now ${location.hash} front=${Boolean(document.querySelector(".masthead"))}`);
  }
  if (hid.length) post(`LOG visibility ${hid.join(" ")}`);
  post(`END ${out.join("\n")}`);
})();
