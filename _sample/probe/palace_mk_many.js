// 錢幣陳列室（派工 07）WebKit 量測：放滿（63 枚、五個加上去的盒子，2031-12-31）的展櫃（12-01 複核後補量）。
// app 的 medals() 只算得出真的出過刊的月份，所以這一支照 palace_mk_shots.js ?states=1 的做法：假的 today（Date.now）與月份，
// 照 drawEnfilade 的樣子在書信小間門檻畫宮殿（不寫進 localStorage），再用引擎自己的 walk('#/medals') 走進來、轉到展櫃；
// 停著、換時段（盒子與章的圖跟著換）；然後把時間還原，點展櫃開原本那頁（#/medals/box，真的資料）、返回（app 冷畫 #/medals，真的資料兩枚）。
// 每一段記 rAF 的每秒格數與最大停頓（pl_probe.js 的 __stat）。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js");
  const out = [], hid = [];
  document.addEventListener("visibilitychange", () => hid.push(`${document.visibilityState}@${Math.round(performance.now())}`));
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(36)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const click = (el) => { if (!el) post("LOG MISSING element"); el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); };
  const at = () => document.querySelector(".pl")?.dataset.at;
  const real = Date.now, main = document.querySelector("#main");
  const months = (a, b) => { const r = []; let [y, m] = a.split("-").map(Number); const [y1, m1] = b.split("-").map(Number); while (y < y1 || (y === y1 && m <= m1)) { r.push({ month: `${y}-${String(m).padStart(2, "0")}`, days: 30 }); m++; if (m > 12) { m = 1; y++; } } return r; };
  const earned = months("2026-10", "2031-12");
  Date.now = () => Date.parse("2031-12-31T04:00:00Z"); // 12:00 in Taiwan
  const drawers = [["stamps", "郵票冊", 5, "張"], ["marks", "劃線本", 5, "處劃線"], ["world", "你讀過的世界", 5, "國"], ["museum", "美術館", 5, "件"], ["poems", "詩箋", 5, "張"],
    ["prints", "版畫冊", 5, "張"], ["medals", "紀念章", earned.length, "枚"], ["records", "唱片櫃", 5, "張"], ["shelf", "我的書架", 5, "冊"], ["list", "收進來的", 5, "篇"]];
  const d = { drawers, medals: { earned, first: "2026-10-11" }, books: [], reading: null, records: [], bird: false, at: "schreibkabinett.axis", enter: false };
  history.replaceState(null, "", "#/medals"); // the address the case has (no hashchange: app.js does not redraw)
  main.innerHTML = `<div class="sammlung"><h1 class="sc-sr">收藏</h1>${ef.enfiladeHtml(d)}</div>`;
  ef.wireEnfilade(main.querySelector(".pl"), d);
  await sleep(6000);
  post(`LOG start at=${at()} medals=${earned.length}`);
  await run("walk in (63) → case", () => { post(`LOG walk ${ef.walk("#/medals")}`); }, 5000);
  const taps = () => [...document.querySelectorAll(".pl-muenzkabinett-tap a")];
  const plate = () => document.querySelector(".pl-st .pl-muenzkabinett-plate")?.textContent;
  post(`LOG case at=${at()} medals=${document.querySelectorAll(".pl-st .pl-muenzkabinett-m").length} boxes=${document.querySelectorAll(".pl-st .pl-muenzkabinett-box").length} imgs=${document.querySelectorAll(".pl-st .pl-muenzkabinett-case img").length} plate=${plate()} taps=${taps().map((a) => a.getAttribute("href") + " " + a.getAttribute("aria-label")).join(",")}`);
  if (dir) await grab(`${dir}/many_1_case.png`);
  { const t0 = performance.now(); await sleep(2200); out.push(`${"idle at the case (2 s)".padEnd(36)} ${window.__stat(t0, t0 + 2000)}`); }
  for (const m of [19 * 60 + 30, 12 * 60]) {
    window.__efMinutes = m;
    const t0 = performance.now(); document.dispatchEvent(new Event("visibilitychange")); await sleep(1400);
    out.push(`${("repaint at " + m + " min").padEnd(36)} ${window.__stat(t0, t0 + 1200)}`);
    const k = (sel) => [...new Set([...document.querySelectorAll(sel)].map((i) => i.src.split("/").slice(-1)[0].split(/[.-]/)[0]))].join("/");
    post(`LOG repaint ${m}: station=${k(".pl-st .pl-im")} pieces=${k(".pl-st .pl-muenzkabinett-case img")} brass-l=${document.querySelector(".pl-st .pl-muenzkabinett-plate")?.style.getPropertyValue("--l")}`);
    if (dir && m !== 720) await grab(`${dir}/many_2_night.png`);
  }
  await sleep(800);
  Date.now = real; // the page opened is the real one
  await run("tap the case (63) → 紀念章 page", () => click(taps()[0]), 2400);
  post(`LOG after tap: ${location.hash} scene=${Boolean(document.querySelector(".medals-scene"))} boxes=${document.querySelectorAll(".md-box").length} got=${document.querySelectorAll(".md-cell.got").length} pl=${Boolean(document.querySelector(".pl"))}`);
  await run("back → case (cold, real data)", () => history.back(), 2200);
  post(`LOG back at=${at()} hash=${location.hash} medals=${document.querySelectorAll(".pl-st .pl-muenzkabinett-m").length}`);
  if (hid.length) post(`LOG visibility ${hid.join(" ")}`);
  post(`END ${out.join("\n")}`);
})();
