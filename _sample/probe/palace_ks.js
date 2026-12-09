// 版畫室（派工 05）WebKit 量測：前廳 → 走三間到長廊畫廊門檻（只是為了站到畫廊門檻）→ 點門 4 走進版畫室、轉到畫架、
// 點版畫冊 → 原本的版畫冊頁（全部攤開）、返回、走出去（回畫廊門檻）、再走進來、停著、換時段、白布滑落、點了馬上點「今日」。
// ?prints=0 量沒有版畫的樣子（白布、黃銅牌「還沒有版畫」）；?prints=1 只留一張。
// 每一段記 rAF 的每秒格數與最大停頓（pl_probe.js 的 __stat），頁面被當成看不見的時段另外記。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const out = [], hid = [];
  document.addEventListener("visibilitychange", () => hid.push(`${document.visibilityState}@${Math.round(performance.now())}`));
  post("LOG probe start");
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(36)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => { if (!el) post("LOG MISSING element"); el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); };
  const at = () => document.querySelector(".pl")?.dataset.at;
  // test data: ?prints=0 drops every 建築 piece from what was read, ?prints=1 keeps the newest (the probe's own non-persistent store)
  const want = q.get("prints");
  const read = JSON.parse(localStorage.getItem("rm.read") || "[]"), arch = read.filter((k) => k.endsWith("/architecture")).sort();
  if (want !== null && arch.length > Number(want)) {
    const keepK = new Set(arch.slice(arch.length - Number(want)));
    localStorage.setItem("rm.read", JSON.stringify(read.filter((k) => !k.endsWith("/architecture") || keepK.has(k)))); location.reload(); return;
  }
  await sleep(1500);
  const plate = () => [...document.querySelectorAll(".pl-st .pl-kupferstich-plate > *")].map((e) => { const r = e.getBoundingClientRect(); return `${e.textContent}[w${e.offsetWidth}mm h${Math.round(r.height)}px@${Math.round(r.left)},${Math.round(r.top)}]`; }).join(" ");
  post(`LOG prints=${want ?? "all"} read_arch=${arch.length}`);
  // to the gallery's threshold (#/museum is galerie.axis in this copy: the gallery's own page station is not here)
  location.hash = "#/museum"; await sleep(5200);
  post(`LOG at ${at()} hot=${[...document.querySelectorAll(".pl-hot a")].map((a) => a.getAttribute("href")).join(",")}`);
  if (dir) await grab(`${dir}/0_galerie.png`);
  const door = () => document.querySelector('.pl-hot a[href="#/prints"]');
  await run("walk in from the gallery → easel", () => click(door()), 5000);
  const taps = () => [...document.querySelectorAll(".pl-kupferstich-tap a")];
  post(`LOG easel at=${at()} taps=${taps().map((a) => a.getAttribute("href") + " " + a.getAttribute("aria-label")).join(",")} plate=${plate()} variant=${(document.querySelector(".pl-st .pl-im")?.src || "").split("/").slice(-2, -1)[0]}`);
  if (dir) await grab(`${dir}/1_easel.png`);
  for (const a of taps()) { const r = a.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a"); post(`LOG hit ${a.getAttribute("href")} rect=${[r.left, r.top, r.width, r.height].map(Math.round).join(",")} → ${el?.getAttribute("href")}`); }
  await run("tap the portfolio → 版畫冊 page", () => click(taps()[0]), 2400);
  post(`LOG after tap: ${location.hash} prints=${Boolean(document.querySelector(".prints-scene"))} spread=${Boolean(document.querySelector(".prints-scene.spread"))} minis=${document.querySelectorAll(".pr-mini").length} empty=${Boolean(document.querySelector(".prints-scene .sc-empty"))} pl=${Boolean(document.querySelector(".pl"))}`);
  if (dir) await grab(`${dir}/2_page.png`);
  await run("back → easel (cold)", () => history.back(), 2200);
  post(`LOG back at=${at()} hash=${location.hash}`);
  await run("walk out → gallery threshold", () => history.back(), 5000);
  post(`LOG out: ${location.hash} at=${at()}`);
  await sleep(600);
  await run("walk in 2", () => { location.hash = "#/prints"; }, 5000);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the easel (2 s)".padEnd(36)} ${window.__stat(t0, t0 + 2000)}`); }
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    out.push(`${("repaint at " + m + " min").padEnd(36)} ${window.__stat(t0, t0 + 1200)}`);
    const k = (sel) => [...document.querySelectorAll(sel)].map((i) => i.src.split("/").slice(-1)[0].split(".")[0]).join("/");
    post(`LOG repaint ${m}: station=${k(".pl-st .pl-im")} brass-l=${document.querySelector(".pl-st .pl-kupferstich-plate")?.style.getPropertyValue("--l")}`);
  }
  if (want !== "0") {
    // the dust sheets slide off (seen empty once, now with a print): leave, set the marks, come back
    localStorage.setItem("rm.palace.kupferstich.sawEmpty", "1"); localStorage.removeItem("rm.palace.kupferstich.unveiled");
    await run("walk out (for the sheets)", () => history.back(), 5000);
    { const t0 = performance.now(); location.hash = "#/prints";
      const sheetAnim = () => document.getAnimations().find((a) => /pl-kupferstich-sheet/.test(String(a.effect?.target?.className || "")));
      let a0 = null; for (let n = 0; n < 400 && !a0; n++) { await sleep(20); a0 = sheetAnim(); }
      const t1 = performance.now(); out.push(`${"walk in (sheets carried in)".padEnd(36)} ${window.__stat(t0, t1 - 20)}`);
      post(`LOG sheets anim=${Boolean(a0)} after ${Math.round(t1 - t0)} ms pieces=${[...document.querySelectorAll(".pl-kupferstich-sheet, .pl-kupferstich-bare")].map((e) => e.className).join(",")} imgs=${[...document.querySelectorAll(".pl-kupferstich-sheet img, .pl-kupferstich-bare img")].map((i) => i.src.split("/").slice(-2).join("/")).join(",")}`);
      if (dir) { await sleep(1150); await grab(`${dir}/3_unveil_1150ms.png`); await sleep(1750); } else await sleep(2900);
      out.push(`${"sheets slide off (2.6 s)".padEnd(36)} ${window.__stat(t1, t1 + 2600)}`); }
    post(`LOG unveiled=${localStorage.getItem("rm.palace.kupferstich.unveiled")} sheets_left=${document.querySelectorAll(".pl-kupferstich-sheet, .pl-kupferstich-bare").length}`);
  }
  // a tap, then the tab bar's 今日 at once — the page must stay 今日 (not be pulled to the portfolio)
  if (at() === "kupferstich.easel") {
    const c = taps()[0], seen = [];
    const hc = () => seen.push(location.hash); addEventListener("hashchange", hc);
    click(c); await sleep(160); document.querySelector('#nav a[href="#/"]')?.click(); await sleep(1600);
    removeEventListener("hashchange", hc);
    post(`LOG race: tapped the portfolio, 今日 after 160 ms → hashes ${seen.join(" ")} now ${location.hash} front=${Boolean(document.querySelector(".masthead"))}`);
  }
  if (hid.length) post(`LOG visibility ${hid.join(" ")}`);
  post(`END ${out.join("\n")}`);
})();
