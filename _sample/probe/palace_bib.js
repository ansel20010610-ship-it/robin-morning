// 書房（派工 02）WebKit 量測：前廳 → 書牆（走一間＋轉身）、看近、點書（真的點擊範圍）、退回仍是近看、返回鍵退回書牆、
// 劃線本、走出、再走進、換時段、白布滑落。每一段記 rAF 的每秒格數與最大停頓。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const out = [];
  post("LOG probe start");
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(32)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const at = () => document.querySelector(".pl")?.dataset.at;
  const zoomed = () => /scale\(2\)/.test(document.querySelector(".pl-st")?.style.transform || "");
  const books = Number(q.get("books") ?? 3);
  const all = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: true },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: true },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  // test data in this probe's own non-persistent store, then the app drawn anew with it (a reload: going out to 往期 and
  // back hangs WebKit today, in the clean 共同底子 demo too)
  const want = JSON.stringify(all.slice(0, books));
  if (localStorage.getItem("rm.serial.shelf") !== want) { localStorage.setItem("rm.serial.shelf", want); location.reload(); return; }
  await sleep(1500);
  await run("walk in → book wall (warm)", () => { location.hash = "#/shelf"; }, 3400);
  post(`LOG wall at=${at()} plate="${document.querySelector(".pl-bibliothek-plate")?.textContent}" spines=${document.querySelectorAll(".pl-st .pl-bibliothek-t").length}`);
  if (dir) await grab(`${dir}/1_wall.png`);
  await run("look closer (tap the shelf)", () => click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')), 1300);
  post(`LOG close zoomed=${zoomed()} taps=${[...document.querySelectorAll(".pl-bibliothek-tap.pl-bibliothek-close a")].map((a) => a.getAttribute("href")).join(",")}`);
  if (dir) await grab(`${dir}/2_close.png`);
  // the real hit areas: a quarter in from each side of every spine, and the cover's middle
  const ts = [...document.querySelectorAll(".pl-bibliothek-zoom .pl-bibliothek-t")], hits = [];
  ts.forEach((t, i) => { const r = t.getBoundingClientRect(), y = r.top + r.height / 2;
    for (const fx of [0.25, 0.75]) { const el = document.elementFromPoint(r.left + r.width * fx, y)?.closest("a"); hits.push(`${i}${fx < 0.5 ? "L" : "R"}→${(el?.getAttribute("href") || "none").replace("#/shelf/", "")}`); } });
  const cv = document.querySelector(".pl-bibliothek-zoom .pl-bibliothek-c")?.getBoundingClientRect();
  if (cv) hits.push(`cover→${(document.elementFromPoint(cv.left + cv.width / 2, cv.top + cv.height / 2)?.closest("a")?.getAttribute("href") || "none").replace("#/shelf/", "")}`);
  post(`LOG hits ${hits.join(" ")}`);
  await run("tap the book facing out", () => click(document.querySelector('.pl-bibliothek-tap.pl-bibliothek-close a[aria-label*="正在讀"]')), 1800);
  post(`LOG after tap: ${location.hash}`);
  if (dir) await grab(`${dir}/3_book.png`);
  await run("back: still close (cold)", () => history.back(), 1800);
  post(`LOG back at=${at()} zoomed=${zoomed()}`);
  if (dir) await grab(`${dir}/4_back_close.png`);
  await run("back arrow → the wall", () => click(document.querySelector(".pl-back")), 1200);
  post(`LOG after arrow at=${at()} zoomed=${zoomed()} hash=${location.hash}`);
  await run("look closer again", () => click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')), 1300);
  const sp = document.querySelector('.pl-bibliothek-tap.pl-bibliothek-close a[href^="#/shelf/test-"]');
  await run("tap a spine", () => click(sp), 1800);
  post(`LOG after spine: ${location.hash}`);
  await run("back (close)", () => history.back(), 1800);
  await run("away from the books → wall", () => click(document.querySelector(".pl-bibliothek-away")), 1200);
  post(`LOG away zoomed=${zoomed()}`);
  await run("tap 劃線本", () => click(document.querySelector('.pl-bibliothek-tap a[data-do="marks"]')), 1800);
  post(`LOG after marks: ${location.hash}`);
  await run("back to the wall (cold)", () => history.back(), 1800);
  await run("walk out → 前廳", () => history.back(), 3400);
  post(`LOG out: ${location.hash} at=${at()}`);
  await sleep(600);
  await run("walk in 2", () => { location.hash = "#/shelf"; }, 3400);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the wall (2 s)".padEnd(32)} ${window.__stat(t0, t0 + 2000)}`); }
  // the hour: enfilade.js repaints on visibilitychange; the strips and the close picture must follow the room's pictures
  click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')); await sleep(1300);
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    out.push(`${("repaint at " + m + " min (close)").padEnd(32)} ${window.__stat(t0, t0 + 1200)}`);
    const k = (sel) => [...document.querySelectorAll(sel)].map((i) => i.src.split("/").slice(-1)[0].split(".")[0]).join("/");
    post(`LOG repaint ${m}: station=${k(".pl-st .pl-im")} strip=${k(".pl-st .pl-bibliothek-sp img")} close=${k(".pl-bibliothek-zim")} closestrip=${k(".pl-bibliothek-zoom .pl-bibliothek-sp img")}`);
  }
  if (dir) await grab(`${dir}/5_close_noon.png`);
  click(document.querySelector(".pl-back")); await sleep(1200);
  // the dust sheets slide off (seen empty once, now with a book): leave, set the marks, come back
  localStorage.setItem("rm.palace.bibliothek.sawEmpty", "1"); localStorage.removeItem("rm.palace.bibliothek.unveiled");
  await run("walk out (for the sheets)", () => history.back(), 3400);
  await run("walk in: sheets slide off", () => { location.hash = "#/shelf"; }, 4200);
  await sleep(2000);
  post(`LOG unveiled=${localStorage.getItem("rm.palace.bibliothek.unveiled")}`);
  post(`END ${out.join("\n")}`);
})();
