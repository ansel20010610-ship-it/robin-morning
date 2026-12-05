// 長廊畫廊（派工 04）WebKit 量測：從音樂廳門檻走進畫廊（走一間＋轉身到 galerie.wall0）、沿牆側移、點一幅畫（單件頁）、
// 返回仍在那一段牆、走出、再走進、停著、換時段、新到一件掛上鉤、白布滑落。每一段記 rAF 的每秒格數與最大停頓。
// ?mode=fresh：先把最新一件設成「還沒看過」；?mode=unveil：先記成「看過空的畫廊」（白布滑落一次）。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), mode = q.get("mode") || "";
  const out = [];
  post("LOG probe start " + mode);
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(34)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  // a swipe on the palace (galerie.js listens for touchstart/touchend on .pl): the finger to the left walks on along the wall
  const swipe = (dx) => { const el = document.querySelector(".pl"), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
    const ev = (type, cx) => { const e = new Event(type, { bubbles: true }); const t = [{ clientX: cx, clientY: y }]; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : t }); Object.defineProperty(e, "changedTouches", { value: t }); el.dispatchEvent(e); };
    ev("touchstart", x + dx / 2); setTimeout(() => ev("touchend", x - dx / 2), 120); };
  const key = (k) => swipe(k === "ArrowRight" ? 160 : -160);
  const at = () => document.querySelector(".pl")?.dataset.at;
  const sec = () => document.querySelector(".pl")?.dataset.galerieSec;
  if (mode === "fresh" && !sessionStorage.getItem("gal.fresh")) { // the newest work not yet seen in the gallery (rm.salon.seen.museum without it)
    sessionStorage.setItem("gal.fresh", "1");
    const s = JSON.parse(localStorage.getItem("rm.salon.seen") || "{}"), idx = await fetch("content/index.json").then((r) => r.json());
    const arts = idx.issues.filter((i) => i.date <= "2026-11-29" && i.articles.some((a) => a.column === "artwork")).map((i) => i.date).sort().reverse();
    s.museum = arts.slice(1); localStorage.setItem("rm.salon.seen", JSON.stringify(s)); location.reload(); return;
  }
  if (mode === "unveil" && !sessionStorage.getItem("gal.unveil")) {
    sessionStorage.setItem("gal.unveil", "1");
    localStorage.setItem("rm.palace.galerie.sawEmpty", "1"); localStorage.removeItem("rm.palace.galerie.unveiled"); location.reload(); return;
  }
  await sleep(1200);
  // to the music room's threshold first (two rooms on), then the step into the gallery is measured alone
  location.hash = "#/records"; await sleep(4200);
  post(`LOG start at=${at()}`);
  if (dir) await grab(`${dir}/0_music.png`);
  await run(mode ? `walk in → wall + ${mode === "fresh" ? "hook" : "sheet"} (5.6 s)` : "walk in → gallery wall (warm)", () => { location.hash = "#/museum"; }, mode ? 5600 : 3600);
  if (mode) post(`LOG seen.museum has newest=${(JSON.parse(localStorage.getItem("rm.salon.seen") || "{}").museum || []).length} unveiled=${localStorage.getItem("rm.palace.galerie.unveiled")} drape=${Boolean(document.querySelector(".pl-galerie-drape"))}`);
  post(`LOG wall at=${at()} sec=${sec()} works=${document.querySelectorAll(".pl-st .pl-galerie-w").length} pics=${document.querySelectorAll(".pl-st .pl-galerie-p").length} taps=${document.querySelectorAll(".pl-galerie-tap a").length}`);
  if (dir) await grab(`${dir}/1_wall0.png`);
  if (mode) { post(`END ${out.join("\n")}`); return; }
  await run("along the wall → 1", () => key("ArrowRight"), 1200);
  post(`LOG sec=${sec()} side=${document.querySelector(".pl-galerie-side")?.dataset.id} taps=${document.querySelectorAll(".pl-galerie-tap a").length}`);
  if (dir) await grab(`${dir}/2_wall1.png`);
  await run("along the wall → 2 (if hung)", () => key("ArrowRight"), 1200);
  post(`LOG sec=${sec()}`);
  await run("along the wall ← back", () => key("ArrowLeft"), 1200);
  post(`LOG sec=${sec()}`);
  const a = document.querySelector(".pl-galerie-tap a");
  const date = a?.dataset.date;
  await run("tap a work → its page", () => click(a), 1800);
  post(`LOG after tap: ${location.hash} (tapped ${date})`);
  if (dir) await grab(`${dir}/3_work.png`);
  await run("back: the same stretch (cold)", () => history.back(), 2000);
  post(`LOG back at=${at()} sec=${sec()} hash=${location.hash}`);
  if (dir) await grab(`${dir}/4_back.png`);
  await run("walk out → music room", () => click(document.querySelector(".pl-back")), 3600);
  post(`LOG out: ${location.hash} at=${at()}`);
  await sleep(600);
  await run("walk in 2", () => { location.hash = "#/museum"; }, 3600);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the wall (2 s)".padEnd(34)} ${window.__stat(t0, t0 + 2000)}`); }
  key("ArrowRight"); await sleep(900);
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    const side = document.querySelector(".pl-galerie-side img.pl-im"), fr = document.querySelector(".pl-galerie-side .pl-galerie-f img");
    out.push(`${`hour ${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} (stretch 1)`.padEnd(34)} ${window.__stat(t0, t0 + 1200)} side=${(side?.src || "").split("/").pop()} frame=${(fr?.src || "").split("/").pop()}`);
  }
  post(`END ${out.join("\n")}`);
})();
