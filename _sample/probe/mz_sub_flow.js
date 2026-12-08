// 二、2 音樂廳三個子畫面：用真的事件走一遍、量每秒格數與最大停頓（PointerEvent 翻唱片，並斷言最前面那張、網址真的換了：
// room_walk.js 的合成 touch 量到的是沒動的頁，見 踩過的坑）。從房間推近進來那一段（引擎）不在這裡量（施工 A 與整合）。
// go=mz_sub_flow&slot=<noon|night>&t=<台北分鐘>[&recs=N][&fresh=1][&unit=1]
// 每段一行（verify_room.py 第 8 項的格式，行尾「#/網址→#/網址」）；沒做到就在行尾寫「（沒做到…）」，數字照印但不算數。
//   flip fwd／flip back／flip ›／random   #/records/crate→#/records/crate   手指由右往左、由左往右（pointerdown／move×16／up）、按 ›、按「隨機一張」
//   to desk      #/records/crate→#/records/all     點抽屜「全部唱片」
//   desk scroll  #/records/all→#/records/all       書桌上下捲（每格捲 6 px，1.2 秒）
//   desk pick    #/records/all→#/records/crate     點桌上第 5 張：斷言回到唱片箱頁、那張在最前面
//   to deck      #/records/crate→#/records/<日期>   點最前面那張：唱片從箱子抽出、落到唱盤上（頁面自己的轉場）
//   play         #/records/<日期>→#/records/<日期>   點唱片：沒登入走音樂盒／空轉，斷言 click 回來的當下 .playing 已經在（同步）
//   deck back    #/records/<日期>→#/records/crate   按返回鍵：斷言回唱片箱頁（不是房間）、唱片箱頁的最前面是那張
//   crate back   #/records/crate→#/records          往上滑：斷言回到房間站 musikzimmer.crate（引擎拉回）
//   phono back   #/records/<日期>→#/records         從房間直接換到唱盤（同留聲機，但不是推近）再按返回：斷言回房間站
// unit=1 另外直接掛唱盤頁（假的依賴）：登入了、錄音還沒找到 → 吐司「唱片還在找錄音，請再點一次」；找到了 → play 在 click 裡同步叫。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?";
  const MZ = "pl-musikzimmer";
  const at = () => document.querySelector(".pl")?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [];
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  // 唱片張數、新到
  if (q.get("recs") !== null) {
    const want = Number(q.get("recs")), all = JSON.parse(localStorage.getItem("rm.read") || "[]");
    const music = all.filter((k) => k.endsWith("/music")).sort().reverse(), keep = new Set(music.slice(0, want));
    const next = all.filter((k) => !k.endsWith("/music") || keep.has(k));
    if (next.length !== all.length) { localStorage.setItem("rm.read", JSON.stringify(next)); localStorage.removeItem("rm.salon.seen"); location.reload(); return; }
  }
  const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 11, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const drag = async (x0, y0, x1, y1, ms = 300, steps = 16) => {
    const el = document.elementFromPoint(x0, y0) || document.body;
    pe(el, "pointerdown", x0, y0);
    for (let k = 1; k <= steps; k++) { await sleep(ms / steps); pe(el, "pointermove", x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps); }
    pe(el, "pointerup", x1, y1);
  };
  const tap = async (el) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    pe(el, "pointerdown", x, y); await sleep(70); pe(el, "pointerup", x, y);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };
  const front = () => document.querySelector(`.${MZ}-slot:not([aria-hidden="true"])`);
  const frontK = () => Number(front()?.dataset.k);
  const crateUp = () => location.hash === "#/records/crate" && Boolean(front() || document.querySelector(`.${MZ}-cr`));
  const leaveLeft = () => document.querySelectorAll("body > .pl-sv-leave").length;
  const run = async (label, fn, pair, done, { tail = 900, max = 8000 } = {}) => {
    const c0 = clock(), t0 = performance.now();
    await fn();
    const ok = await until(done, max);
    const t1 = performance.now();
    await sleep(tail);
    const t2 = performance.now();
    await sleep(250);
    out.push(`${c0}–${clock()} ${label.padEnd(28)} [none] start +0ms move ${window.__stat(t0, t2)} | all ${window.__stat(t0, t2 + 200)}  ${pair}${ok ? "" : `  （沒做到：${pair}，停在 ${location.hash}，最前面 ${frontK()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`);
    post(`LOG ${out.at(-1)}`);
    await sleep(400);
    return ok;
  };
  const ok = (cond, msg) => { out.push(`${cond ? "對" : "紅"} ${msg}`); post(`LOG ${out.at(-1)}`); };
  post(`LOG mz_sub_flow slot ${slotLabel} t ${q.get("t")} recs ${q.get("recs") ?? "全部"}`);
  await sleep(1200);

  // ——— 先到房間的唱片箱站，再換到唱片箱頁（直接換網址：不是推近，推近那段不在這裡量）———
  location.hash = "#/records";
  if (!(await until(() => still("musikzimmer.crate"), 25000))) { post(`END mz_sub_flow：沒走到 musikzimmer.crate（在 ${at()}，網址 ${location.hash}）`); return; }
  await sleep(2000);
  if (q.get("fresh") === "1") { // 新到：把最新那張從「看過」拿掉
    const s = JSON.parse(localStorage.getItem("rm.salon.seen") || "{}"), recs = s.records || [];
    const newest = [...recs].sort().reverse()[0];
    s.records = recs.filter((d) => d !== newest); localStorage.setItem("rm.salon.seen", JSON.stringify(s));
    location.hash = "#/records/crate";
    await until(crateUp, 5000); await sleep(1600);
    const s2 = JSON.parse(localStorage.getItem("rm.salon.seen") || "{}");
    ok((s2.records || []).includes(newest) && Object.keys(s2).length >= 1, `新到 ${newest}：唱片箱頁到了以後記成看過（rm.salon.seen.records 有它），最前面是第 ${frontK()} 張`);
    post(`END ${out.join("\n")}`); return;
  }
  const t0 = performance.now(); location.hash = "#/records/crate";
  ok(await until(crateUp, 5000), `唱片箱頁掛上（直接換網址，不是推近；${(performance.now() - t0).toFixed(0)} ms）`);
  await sleep(1500);
  const N = document.querySelectorAll(`.${MZ}-slot`).length ? Number(front().getAttribute("aria-label").match(/共 (\d+) 張/)[1]) : 0;
  const k0 = frontK();
  ok(true, `唱片 ${N} 張，最前面第 ${k0 + 1} 張；‹ › ${document.querySelectorAll(`.${MZ}-flip`).length} 個、抽屜 ${document.querySelectorAll(`.${MZ}-drawer`).length} 個`);
  if (N > 1) {
    await run("flip fwd", () => drag(330, 290, 70, 296), "#/records/crate→#/records/crate", () => frontK() === k0 + 1 && location.hash === "#/records/crate", { tail: 500 });
    await run("flip back", () => drag(70, 290, 330, 296), "#/records/crate→#/records/crate", () => frontK() === k0 && location.hash === "#/records/crate", { tail: 500 });
    const nx = document.querySelector(`.${MZ}-flip.r`);
    await run("flip ›", () => tap(nx), "#/records/crate→#/records/crate", () => frontK() === k0 + 1, { tail: 500 });
    const kb = frontK();
    await run("random", () => tap(document.querySelector("[data-records-rand]")), "#/records/crate→#/records/crate", () => frontK() !== kb && !document.querySelector(`.${MZ}-slot[style*="opacity: 0."]`), { tail: 700, max: 3000 });
    await sleep(500);
    await run("to desk", () => tap(document.querySelector("[data-records-all]")), "#/records/crate→#/records/all", () => location.hash === "#/records/all" && document.querySelector(`.${MZ}-al`), { tail: 700 });
    await sleep(800);
    const sc = document.querySelector(`.${MZ}-al-scroll`);
    await run("desk scroll", async () => { const tS = performance.now(); while (performance.now() - tS < 1200) { sc.scrollTop += 6; await new Promise((r) => requestAnimationFrame(r)); } }, "#/records/all→#/records/all", () => sc.scrollTop > 300, { tail: 300 });
    sc.scrollTop = 0; await sleep(500);
    const pick = document.querySelectorAll(`.${MZ}-al-it`)[Math.min(4, N - 1)], pd = pick.dataset.front;
    await run("desk pick", () => tap(pick), "#/records/all→#/records/crate", () => crateUp() && front()?.getAttribute("href") === `#/records/${pd}`, { tail: 900 });
    await sleep(600);
    ok(leaveLeft() === 0, `回唱片箱頁以後沒有留下的 leave 層（${leaveLeft()}）`);
  }
  if (N) {
    const fr = front(), href = fr.getAttribute("href"), date = href.split("/").pop();
    const deckUp = () => location.hash === href && document.querySelector(`.${MZ}-dk [data-records-disc]`);
    await run("to deck", () => tap(fr), `#/records/crate→${href}`, deckUp, { tail: 1100 });
    await sleep(500);
    const dk = document.querySelector(`.${MZ}-dk`), disc = dk?.querySelector("[data-records-disc]");
    let sync = "沒點到";
    if (disc) { disc.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); sync = dk.classList.contains("playing") ? "click 回來時 .playing 已在（同步）" : `click 回來時沒有 .playing（吐司：${document.querySelector("#toast")?.textContent || "無"}）`; }
    ok(dk?.classList.contains("playing"), `點唱片（沒登入：${/motif/.test("") ? "" : "音樂盒或空轉"}）：${sync}`);
    await run("play (spin)", () => sleep(10), `${href}→${href}`, () => true, { tail: 1500 });
    await run("deck back", () => tap(dk.querySelector("[data-sv-back]")), `${href}→#/records/crate`, () => crateUp() && front()?.getAttribute("href") === href, { tail: 900 });
    await sleep(800);
    ok(leaveLeft() === 0, `唱盤→唱片箱以後沒有留下的 leave 層（${leaveLeft()}）`);
    await run("crate back", () => drag(201, 520, 205, 330, 260, 12), "#/records/crate→#/records", () => still("musikzimmer.crate") && location.hash === "#/records", { tail: 1200 });
    await sleep(1500);
    ok(leaveLeft() === 0, `回房間以後 leave 層被拿掉（${leaveLeft()}）`);
    location.hash = href;
    await until(deckUp, 5000); await sleep(1500);
    await run("phono back", () => tap(document.querySelector(`.${MZ}-dk [data-sv-back]`)), `${href}→#/records`, () => still("musikzimmer.crate") && location.hash === "#/records", { tail: 1200 });
    await sleep(1200);
  }
  // ——— 假的依賴直接掛唱盤頁：登入了的兩條路 ———
  if (q.get("unit") === "1" && N) {
    const rec = await import("../../assets/records.js");
    const date = document.querySelector(`.pl-musikzimmer-tap a[href^="#/records/2"]`)?.getAttribute("href")?.split("/").pop() || "2026-11-29";
    const idx = await fetch("content/index.json").then((r) => r.json()), iss = idx.issues.find((i) => i.date === date), a = iss.articles.find((x) => x.column === "music");
    location.hash = `#/records/${date}`; await sleep(1500);
    const main = document.querySelector("#main");
    let played = null;
    rec.recordsDeckView(main, { r: { date, a }, date, linked: true, article: () => new Promise(() => {}), resolve: null, play: () => { played = "x"; }, site: "t" });
    const b1 = main.querySelector("[data-records-disc]");
    b1.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    await sleep(60);
    ok(/唱片還在找錄音，請再點一次/.test(document.querySelector("#toast")?.textContent || ""), `登入了、錄音還沒找到：吐司「${document.querySelector("#toast")?.textContent || ""}」`);
    rec.recordsDeckView(main, { r: { date, a }, date, linked: true, article: () => Promise.resolve({ body: [{ type: "music", composer: "測試（Test）", work: "測試", spotify: "x", movements: [] }] }), resolve: () => Promise.resolve({ tracks: ["t1", "t2"] }), play: (t, n, all) => { played = `${t}｜${n}｜${all.length}`; }, site: "t" });
    await sleep(300);
    let during = null;
    const b2 = main.querySelector("[data-records-disc]");
    b2.addEventListener("click", () => { during = played; }); // 這一個在 records.js 的之後：play 若是同步，這裡就看得到
    b2.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    ok(during && during.startsWith("t1"), `登入了、錄音找到了：play 在同一個 click 裡同步叫（${during}）、唱片轉 ${main.querySelector(`.${MZ}-dk`)?.classList.contains("playing")}`);
    location.hash = "#/records"; await sleep(2500);
  }
  post(`END ${out.join("\n")}`);
})();
