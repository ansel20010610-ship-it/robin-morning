// 錢幣陳列室（派工 07）WebKit 量測：前廳 → 走到書信小間門檻（#/poems；這個副本沒有書信小間自己的寫字檯站）→ 點門 6 走進錢幣陳列室、
// 轉到展櫃、點展櫃 → 原本的紀念章頁（#/medals/box）、返回、走出去（回書信小間門檻）、再走進來、停著、換時段、白布滑落、點了馬上點「今日」。
// ?medals=0 量沒有紀念章的樣子（白布、黃銅牌「還沒有紀念章」）；?medals=2（預設）把 11-30 也算讀完，十月、十一月兩枚。
// 每一段記 rAF 的每秒格數與最大停頓（pl_probe.js 的 __stat），頁面被當成看不見的時段另外記。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const out = [], hid = [];
  document.addEventListener("visibilitychange", () => hid.push(`${document.visibilityState}@${Math.round(performance.now())}`));
  post("LOG probe start");
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(36)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => { if (!el) post("LOG MISSING element"); el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); };
  const at = () => document.querySelector(".pl")?.dataset.at;
  // test data (the probe's own non-persistent store): ?medals=0 drops October's first day from what was read through (no month
  // complete), ?medals=2 adds 11-30 (November complete on its last day, read through)
  const want = q.get("medals") ?? "2";
  const done = JSON.parse(localStorage.getItem("rm.digest.done") || "[]");
  const tgt = want === "0" ? done.filter((x) => x !== "2026-10-11" && x !== "2026-11-30") : want === "2" ? [...new Set([...done, "2026-11-30"])] : done;
  if (JSON.stringify(tgt.slice().sort()) !== JSON.stringify(done.slice().sort())) { localStorage.setItem("rm.digest.done", JSON.stringify(tgt)); location.reload(); return; }
  await sleep(1500);
  const plate = () => [...document.querySelectorAll(".pl-st .pl-muenzkabinett-plate > *")].map((e) => { const r = e.getBoundingClientRect(); return `${e.textContent}[w${e.offsetWidth}mm h${Math.round(r.height)}px@${Math.round(r.left)},${Math.round(r.top)}]`; }).join(" ");
  const medals = () => [...document.querySelectorAll(".pl-st .pl-muenzkabinett-m")].map((e) => e.dataset.m).join(",");
  post(`LOG medals=${want} done=${tgt.length}`);
  // to the 書信小間's threshold (#/poems is schreibkabinett.axis in this copy)
  location.hash = "#/poems"; await sleep(9000);
  post(`LOG at ${at()} hot=${[...document.querySelectorAll(".pl-hot a")].map((a) => a.getAttribute("href")).join(",")}`);
  if (dir) await grab(`${dir}/0_schreibkabinett.png`);
  const door = () => document.querySelector('.pl-hot a[href="#/medals"]');
  await run("walk in from the 書信小間 → case", () => click(door()), 5000);
  const taps = () => [...document.querySelectorAll(".pl-muenzkabinett-tap a")];
  post(`LOG case at=${at()} taps=${taps().map((a) => a.getAttribute("href") + " " + a.getAttribute("aria-label")).join(",")} plate=${plate()} medals=${medals()} boxes=${document.querySelectorAll(".pl-st .pl-muenzkabinett-box").length} variant=${(document.querySelector(".pl-st .pl-im")?.src || "").split("/").slice(-2, -1)[0]}`);
  if (dir) await grab(`${dir}/1_case.png`);
  for (const a of taps()) { const r = a.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a"); post(`LOG hit ${a.getAttribute("href")} rect=${[r.left, r.top, r.width, r.height].map(Math.round).join(",")} → ${el?.getAttribute("href")}`); }
  await run("tap the case → 紀念章 page", () => click(taps()[0]), 2400);
  post(`LOG after tap: ${location.hash} scene=${Boolean(document.querySelector(".medals-scene"))} boxes=${document.querySelectorAll(".md-box").length} got=${document.querySelectorAll(".md-cell.got").length} first=${document.querySelector(".md-box")?.getAttribute("aria-label")} pl=${Boolean(document.querySelector(".pl"))}`);
  if (dir) await grab(`${dir}/2_page.png`);
  await run("back → case (cold)", () => history.back(), 2200);
  post(`LOG back at=${at()} hash=${location.hash} medals=${medals()}`);
  await run("walk out → 書信小間 threshold", () => history.back(), 5000);
  post(`LOG out: ${location.hash} at=${at()}`);
  await sleep(600);
  await run("walk in 2", () => { location.hash = "#/medals"; }, 5000);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the case (2 s)".padEnd(36)} ${window.__stat(t0, t0 + 2000)}`); }
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    out.push(`${("repaint at " + m + " min").padEnd(36)} ${window.__stat(t0, t0 + 1200)}`);
    const k = (sel) => [...document.querySelectorAll(sel)].map((i) => i.src.split("/").slice(-1)[0].split(".")[0]).join("/");
    post(`LOG repaint ${m}: station=${k(".pl-st .pl-im")} pieces=${[...new Set([...document.querySelectorAll(".pl-st .pl-muenzkabinett-case img")].map((i) => i.src.split("/").slice(-1)[0].split("-")[0]))].join("/")} brass-l=${document.querySelector(".pl-st .pl-muenzkabinett-plate")?.style.getPropertyValue("--l")}`);
  }
  if (want !== "0") {
    // the dust sheet slides off (seen empty once, now with a medal): leave, set the marks, come back
    localStorage.setItem("rm.palace.muenzkabinett.sawEmpty", "1"); localStorage.removeItem("rm.palace.muenzkabinett.unveiled");
    await run("walk out (for the sheet)", () => history.back(), 5000);
    { const t0 = performance.now(); location.hash = "#/medals";
      const sheetAnim = () => document.getAnimations().find((a) => /pl-muenzkabinett-sheet/.test(String(a.effect?.target?.className || "")));
      let a0 = null; for (let n = 0; n < 400 && !a0; n++) { await sleep(20); a0 = sheetAnim(); }
      const t1 = performance.now(); out.push(`${"walk in (sheet carried in)".padEnd(36)} ${window.__stat(t0, t1 - 20)}`);
      post(`LOG sheet anim=${Boolean(a0)} after ${Math.round(t1 - t0)} ms pieces=${[...document.querySelectorAll(".pl-muenzkabinett-drape > *")].map((e) => e.className).join(",")}`);
      if (dir) { await sleep(1150); await grab(`${dir}/3_unveil_1150ms.png`); await sleep(1750); } else await sleep(2900);
      out.push(`${"sheet slides off (2.6 s)".padEnd(36)} ${window.__stat(t1, t1 + 2600)}`); }
    post(`LOG unveiled=${localStorage.getItem("rm.palace.muenzkabinett.unveiled")} sheets_left=${document.querySelectorAll(".pl-muenzkabinett-drape").length}`);
  }
  // a tap, then the tab bar's 今日 at once — the page must stay 今日 (not be pulled to the medals' page)
  if (at() === "muenzkabinett.case") {
    const c = taps()[0], seen = [];
    const hc = () => seen.push(location.hash); addEventListener("hashchange", hc);
    click(c); await sleep(160); document.querySelector('#nav a[href="#/"]')?.click(); await sleep(1600);
    removeEventListener("hashchange", hc);
    post(`LOG race: tapped the case, 今日 after 160 ms → hashes ${seen.join(" ")} now ${location.hash} front=${Boolean(document.querySelector(".masthead"))}`);
  }
  if (hid.length) post(`LOG visibility ${hid.join(" ")}`);
  post(`END ${out.join("\n")}`);
})();
