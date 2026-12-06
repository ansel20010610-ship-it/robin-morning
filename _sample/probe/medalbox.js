// 錢幣陳列室子畫面（#/medals/box 紀念章盒）的 WebKit 量測與截圖（pl.html?h=…&go=medalbox）。
// ?mode=measure（預設）：A 照真的走：房間展櫃（#/medals）→ 點展櫃進來 → 點十一月那枚看近 → 往旁邊換到十月 → 點一下退回 → 停著
//   → 換時段 → 返回展櫃 → 往上滑返回 → 從往期再開 #/medals/box；B 假資料（today 2028-06-15，2026-10 起每個月都有）：手指拖著換年份、按鍵換、
//   看近、近看時換下一枚、返回鍵退出近看；C 假資料（today 2029-03-01）：從上層第三盒換到下層第一盒（溶接）。每一段記 rAF 的每秒格數與最大停頓。
// ?mode=shots&dir=…：截圖（真的資料與各種假資料：0、1、2 枚、跨年很多、放滿、2027-01-01、換年份中途、看近、播放列 130 px）。
// ?medals=2（預設）把 11-30 也算讀完（十月、十一月兩枚）；?medals=1 只有十月。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), mode = q.get("mode") || "measure";
  const out = [];
  const run = async (label, fn, wait) => { const t0 = performance.now(); await fn(); await sleep(wait); out.push(`${label.padEnd(44)} ${window.__stat(t0, t0 + wait - 150)}`); };
  const want = q.get("medals") ?? "2";
  const done = JSON.parse(localStorage.getItem("rm.digest.done") || "[]");
  const tgt = want === "2" ? [...new Set([...done, "2026-11-30"])] : done.filter((x) => x !== "2026-11-30");
  if (JSON.stringify(tgt.slice().sort()) !== JSON.stringify(done.slice().sort())) { localStorage.setItem("rm.digest.done", JSON.stringify(tgt)); location.reload(); return; }
  const M = await import(new URL("assets/medals.js", location.href).href); // the app's own copy (same address as app.js's import)
  const main = document.getElementById("main");
  const L = () => M.medalsLive();
  const state = () => { const r = document.querySelector(".pl-muenzkabinett-mdb"), s = L(); return r ? `y=${r.dataset.y} near=${s?.near ? s.near.id : "-"} moving=${s?.moving} cvs=${[...r.querySelectorAll("canvas")].map((c) => `${c.dataset.y}:${c.style.opacity || 1}`).join(",")} cells=${[...r.querySelectorAll(".pl-muenzkabinett-mdb-m")].map((b) => b.dataset.m).join(",")} label="${r.querySelector(".pl-muenzkabinett-mdb-yr")?.getAttribute("aria-label")}" mix=${r.querySelector("canvas")?.dataset.mix}` : `no page (${location.hash}, pl=${Boolean(document.querySelector(".pl"))})`; };
  const months = (from, to, skip = []) => { const a = []; let [y, m] = from.split("-").map(Number); const [Y, Mo] = to.split("-").map(Number);
    while (y < Y || (y === Y && m <= Mo)) { const k = `${y}-${String(m).padStart(2, "0")}`; if (!skip.includes(k)) a.push({ month: k, days: 30 }); m++; if (m > 12) { m = 1; y++; } } return a; };
  const draw = async (earned, today, first = "2026-10-11") => { // as app.js viewMedals draws it, with made-up data
    if (location.hash !== "#/medals/box") { history.replaceState(null, "", "#/medals/box"); }
    main.innerHTML = M.medalsHtml(earned, first, today); M.wireMedals(main.querySelector(".pl-muenzkabinett-mdb"), earned, first, today);
    await L()?.shown; await sleep(300);
  };
  const drag = async (dx, ms = 320, dy = 0) => { // a finger: down, moved along in steps, up
    const r = document.querySelector(".pl-muenzkabinett-mdb"), b = r.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.top + b.height * 0.45, n = Math.max(6, Math.round(ms / 16));
    const ev = (t, x, y) => r.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0, buttons: t === "pointerup" ? 0 : 1 }));
    ev("pointerdown", x0, y0);
    for (let i = 1; i <= n; i++) { await new Promise((res) => requestAnimationFrame(res)); ev("pointermove", x0 + (dx * i) / n, y0 + (dy * i) / n); }
    ev("pointerup", x0 + dx, y0 + dy);
  };
  const tapMedal = (mo) => { const b = document.querySelector(`.pl-muenzkabinett-mdb-m[data-m="${mo}"]`); if (!b) post(`LOG MISSING medal ${mo}`); b?.click(); };
  post(`LOG probe start mode=${mode} medals=${want} t=${window.__efMinutes ?? "now"}`);

  if (mode === "measure") {
    // ——— A: the real way in ———
    location.hash = "#/medals"; await sleep(6500);
    post(`LOG at ${document.querySelector(".pl")?.dataset.at} taps=${[...document.querySelectorAll(".pl-muenzkabinett-tap a")].map((a) => a.getAttribute("href") + " " + a.getAttribute("aria-label")).join(",")}`);
    await run("A enter: tap the case → box (room's step + page)", () => document.querySelector(".pl-muenzkabinett-tap a")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 120, clientY: 300, detail: 1 })), 2600);
    post(`LOG entered: ${state()}`);
    await run("A near: tap November", () => tapMedal(11), 1300);
    post(`LOG near: ${state()}`);
    await run("A near: sideways to October", () => drag(160, 260), 1100);
    post(`LOG step: ${state()}`);
    await run("A near out: a tap", () => document.querySelector(".pl-muenzkabinett-mdb").click(), 1100);
    post(`LOG out: ${state()}`);
    { const t0 = performance.now(); await sleep(2200); out.push(`${"A idle on the box (2 s)".padEnd(44)} ${window.__stat(t0, t0 + 2000)}`); }
    await run("A drag at the end of the case (gives, back)", () => drag(-120, 300), 1100);
    for (const m of [12 * 60, 19 * 60 + 40]) {
      window.__efMinutes = m;
      await run(`A the hour moves on (${m} min)`, () => { document.dispatchEvent(new Event("visibilitychange")); }, 1600);
      post(`LOG hour ${m}: ${state()}`);
    }
    await run("A near again, then the back key (out)", async () => { tapMedal(10); await sleep(900); document.querySelector(".pl-muenzkabinett-mdb [data-back]").click(); }, 1900);
    post(`LOG near+back: ${state()}`);
    await run("A back → the case (room, drawn cold)", () => document.querySelector(".pl-muenzkabinett-mdb [data-back]").click(), 2600);
    post(`LOG back: ${location.hash} at=${document.querySelector(".pl")?.dataset.at}`);
    await run("A swipe up on the box → back", async () => { location.hash = "#/medals/box"; await sleep(1600); await drag(0, 260, -140); }, 3200); // 社長 12-05 退回改往上滑
    post(`LOG swipe-up: ${location.hash} at=${document.querySelector(".pl")?.dataset.at}`);
    location.hash = "#/archive"; await sleep(1500);
    await run("A open #/medals/box from 往期", () => { location.hash = "#/medals/box"; }, 2000);
    post(`LOG opened: ${state()}`);
    // ——— B: three years (made-up data) ———
    await run("B draw: 2028-06-15, 2026-10 … 2028-05", () => draw(months("2026-10", "2028-05", ["2027-04", "2027-09"]), "2028-06-15"), 1200);
    post(`LOG B: ${state()}`);
    await run("B finger drag → 2027", () => drag(200, 300), 1400);
    post(`LOG B drag: ${state()}`);
    await run("B key ← → 2026", () => { document.querySelector(".pl-muenzkabinett-mdb").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); }, 1200);
    post(`LOG B key: ${state()}`);
    await run("B drag short (let go, back)", () => drag(-50, 200), 900);
    await run("B finger fling → 2027", () => drag(-110, 120), 1300);
    post(`LOG B fling: ${state()}`);
    await run("B near: tap March 2027", () => tapMedal(3), 1300);
    await run("B near: sideways to the next", () => drag(-160, 260), 1100);
    post(`LOG B near: ${state()}`);
    await run("B near out: back key", () => document.querySelector(".pl-muenzkabinett-mdb [data-back]").click(), 1100);
    post(`LOG B out: ${state()}`);
    // ——— C: to the other shelf ———
    await run("C draw: 2029-03-01, at 2029", () => draw(months("2026-10", "2029-02"), "2029-03-01"), 1200);
    await run("C drag → 2028 (dissolve to the upper shelf)", () => drag(220, 320), 1500);
    post(`LOG C: ${state()}`);
    await run("C key → 2029 (back down)", () => { document.querySelector(".pl-muenzkabinett-mdb").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); }, 1300);
    post(`LOG C2: ${state()}`);
    post(`END ${out.join("\n")}`);
    return;
  }

  // ——— screenshots ———
  const shot = async (name) => { if (dir) await grab(`${dir}/${name}.png`); post(`LOG shot ${name}: ${state()}`); };
  location.hash = "#/medals/box"; await sleep(2500); await L()?.shown; await sleep(400);
  await shot("01_第一眼");
  tapMedal(11); await sleep(1400); await shot("02_看一枚章");
  document.querySelector(".pl-muenzkabinett-mdb").click(); await sleep(1100);
  window.__efMinutes = 12 * 60; L()?.repaint(); await sleep(1500); await shot("03_第一眼_正午");
  window.__efMinutes = 22 * 60; L()?.repaint(); await sleep(1500); await shot("04_第一眼_夜晚");
  document.documentElement.style.setProperty("--dock-h", "130px"); await sleep(900); await shot("05_播放列130");
  document.documentElement.style.setProperty("--dock-h", "0px"); await sleep(600);
  await draw([], "2026-11-30"); await shot("06_0枚");
  await draw([{ month: "2026-10", days: 21 }], "2026-11-30"); await shot("07_1枚");
  await draw([], "2027-01-01"); await shot("08_2027-01-01");
  await draw(months("2026-10", "2028-05", ["2027-04", "2027-09"]), "2028-06-15"); await shot("09_很多枚_2028");
  { // halfway along to 2027
    const r = document.querySelector(".pl-muenzkabinett-mdb"), b = r.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.top + 300;
    const ev = (t, x) => r.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", isPrimary: true, clientX: x, clientY: y0, button: 0, buttons: 1 }));
    ev("pointerdown", x0); for (let i = 1; i <= 10; i++) { await new Promise((res) => requestAnimationFrame(res)); ev("pointermove", x0 + 13 * i); }
    await sleep(300); await shot("10_換年份中途");
    ev("pointerup", x0 + 130); await sleep(1300);
  }
  await shot("11_很多枚_2027");
  tapMedal(5); await sleep(1400); await shot("12_看一枚章_2027五月"); document.querySelector(".pl-muenzkabinett-mdb").click(); await sleep(1000);
  await draw(months("2026-10", "2031-12"), "2031-12-31"); await shot("13_放滿_2031");
  await draw(months("2026-10", "2029-02"), "2029-03-01");
  { const r = document.querySelector(".pl-muenzkabinett-mdb"), b = r.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.top + 300;
    const ev = (t, x) => r.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 11, pointerType: "touch", isPrimary: true, clientX: x, clientY: y0, button: 0, buttons: 1 }));
    ev("pointerdown", x0); for (let i = 1; i <= 10; i++) { await new Promise((res) => requestAnimationFrame(res)); ev("pointermove", x0 + 13 * i); }
    await sleep(300); await shot("14_換層中途_2029到2028"); ev("pointerup", x0 + 130); await sleep(1500); await shot("15_2028_上層第三盒"); }
  post("END shots done");
})();
