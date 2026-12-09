// 二、2 音樂廳：引擎共同鏡頭（enterSub）點唱片箱、點留聲機的推近與拉回（底稿：sub21eng 的 sub_enter.js，sim=0 那條：舊頁原樣，
// 沒有 .pl-sv-root，幕由引擎逾時拿掉；施工 B 的新三頁到了以後主線整合時再量一次）。用真的 PointerEvent＋click 點。
// ?go=mz_sub_enter&slot=<標籤>&t=<台北分鐘>[&n=2][&dir=<截圖夾>][&pu=0,0.2,0.5,0.8,1][&records=0][&vt=0]
// dir：先跑停格輪（不記格數：截圖會停 rAF）——站圖、唱片箱與留聲機各自推近停在 pu 那幾格（holdPush），斷言 how＝gl、人在唱片角。
// n：量幾輪（0＝只停格）。每輪：點唱片箱→#/records/crate（等幕拿掉）→瀏覽器返回→唱片角（引擎拉回）；點留聲機→#/records/<那張>→返回。
// records=0：把讀過的古典音樂拿掉（空的唱片角：白布、只有唱片箱可點）。
// 每段一行（verify_room.py 第 8 項的格式）：
//   HH:MM:SS–HH:MM:SS <標籤>  [標記] start +Nms move nX fpsY maxGapZ slowW | all …  #/a→#/b  （沒做到：…）  到達 N ms
// 斷言一行「斷言 OK｜紅 …」。停頓（>40 ms）與前面的事件另一行（LOG）。
// （二、2 整合 加）path=a,b,c,d：新三頁接上以後的整條路（PointerEvent 真點，每段斷言網址真的換、幕被頁面接走、該拿掉的層都拿掉）：
//   a 點唱片箱→推近→唱片箱頁到了→手指翻兩張→返回鍵→拉回（斷言留聲機與標籤＝翻到的那張）
//   b 點留聲機→推近→唱盤頁→瀏覽器返回→拉回
//   c 點唱片箱→唱片箱頁點最前面那張→唱盤頁（頁面自己的轉場）→返回鍵（回唱片箱頁）→返回鍵（拉回房間）
//   d 點唱片箱→全部唱片→點一張→回唱片箱、那張在最前面→返回鍵（拉回房間；斷言留聲機＝那張）
// front=1：新到那一次房間與唱片箱頁是不是同一張（唱片箱頁翻到別張、把最新那張設成沒看過、重畫房間，比房間的留聲機與唱片箱頁最前面）。
// 播放列開著一律不量（社長 12-08）：每段量之前斷言 html 沒有 dock-on。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?", N = Math.max(0, Number(q.get("n") ?? 2)), dir = q.get("dir") || "";
  if (q.get("vt") === "0") document.startViewTransition = undefined;
  const want0 = q.get("records") === "0";
  { const read = JSON.parse(localStorage.getItem("rm.read") || "[]"), hasMusic = read.some((k) => k.endsWith("/music"));
    if (want0 && hasMusic) { localStorage.setItem("rm.read", JSON.stringify(read.filter((k) => !k.endsWith("/music")))); location.reload(); return; } }
  const ef = await import("../../assets/enfilade.js"), SUITE = await import("../../assets/palace/suite.js");
  const CRATE = "musikzimmer.crate", HOME = "#/records";
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [], log = (s) => post("LOG " + s);
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const veil = () => document.querySelector("body > .pl-sv-veil"), leave = () => document.querySelector("body > .pl-sv-leave");
  let veilTook = 0; // 幕被子畫面接走（subview.js 標 data-sv="taken"）的時刻；引擎逾時自己拿掉不標
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains("pl-sv-veil")) new MutationObserver(() => { if (n.getAttribute("data-sv") === "taken" && !veilTook) { veilTook = performance.now(); ev("veil taken"); } }).observe(n, { attributes: true, attributeFilter: ["data-sv"] }); }).observe(document.body, { childList: true });
  const moving = () => Boolean(document.querySelector(".pl.moving"));
  const still = (id) => at() === id && !moving() && !veil() && !leave();
  const scene = () => `at ${at()} 網址 ${location.hash} .pl「${pl()?.className || "無"}」幕 ${veil() ? "有" : "無"} leave ${leave() ? "有" : "無"}`;
  let fails = 0;
  const ok = (cond, what) => { const l = `斷言 ${cond ? "OK" : "紅"} ${what}${cond ? "" : `｜${scene()}`}`; if (!cond) fails++; out.push(l); log(l); return cond; };

  // ——— 每格時間與事件（停頓定位）———
  const FR = []; { const tk = (t) => { FR.push(t); requestAnimationFrame(tk); }; requestAnimationFrame(tk); }
  const EV = [], ev = (n) => EV.push([performance.now(), n]);
  addEventListener("hashchange", () => ev(`hash ${location.hash.slice(0, 28)}`), true);
  new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList) ev(`+${n.className.split(" ")[0]}`); for (const n of m.removedNodes) if (n.classList) ev(`-${n.className.split(" ")[0]}`); } }).observe(document.body, { childList: true });
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList) ev(`main:${n.className.split(" ")[0] || n.tagName}`); }).observe(document.getElementById("main"), { childList: true });
  if (document.startViewTransition) { const vt0 = document.startViewTransition.bind(document); document.startViewTransition = (f) => { ev("VT"); return vt0(f); }; }
  const gaps = (t0, t1, info) => {
    const xs = [...EV.filter(([t]) => t >= t0 - 5 && t <= t1)];
    if (info?.t0) xs.push([info.t0, "first"]); if (info?.t1) xs.push([info.t1, "landed"]);
    xs.sort((a, b) => a[0] - b[0]);
    const fs = FR.filter((t) => t >= t0 && t <= t1), g = [];
    for (let k = 1; k < fs.length; k++) if (fs[k] - fs[k - 1] > 40) { const before = xs.filter(([t]) => t <= fs[k]).slice(-3).map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(","); g.push(`${(fs[k - 1] - t0).toFixed(0)}→${(fs[k] - t0).toFixed(0)}(${(fs[k] - fs[k - 1]).toFixed(0)}) 前：${before}`); }
    return `停頓 ${g.join("｜") || "無"}｜事件 ${xs.map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(" ")}`;
  };

  // ——— 手指 ———
  const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const tap = async (el) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    pe(el, "pointerdown", x, y); await sleep(70); pe(el, "pointerup", x, y);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };

  // ——— 量一段 ———
  const run = async (label, fn, pair, done, { tail = 900, max = 9000, dirn = "in" } = {}) => {
    if (document.documentElement.classList.contains("dock-on")) ok(false, `${label}：播放列開著（不量）`);
    veilTook = 0;
    const c0 = clock(), t0 = performance.now(), info0 = ef.subInfo()[dirn];
    await fn();
    const okd = await until(done, max);
    const t1 = performance.now();
    await sleep(tail);
    const t2 = performance.now();
    await sleep(250);
    const inf = ef.subInfo()[dirn], fresh = inf && inf !== info0, how = fresh ? inf.how : "none", st = fresh && inf.t0 ? `+${(inf.t0 - t0).toFixed(0)}ms` : "+0ms";
    out.push(`${c0}–${clock()} ${label.padEnd(26)} [${how}] start ${st} move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t2 + 200)}  ${pair}${okd ? "" : `  （沒做到：${scene()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`);
    log(`${label} ${gaps(t0, t2 + 200, fresh ? inf : null)}${fresh && inf.keys != null ? `｜路上的關鍵格 ${inf.keys} 張` : ""}`);
    run.took = veilTook ? veilTook - t0 : 0; run.ms = t1 - t0;
    await sleep(400);
    return okd;
  };
  const taps = () => [...document.querySelectorAll(".pl-musikzimmer-tap a")];
  const crateA = () => document.querySelector('.pl-musikzimmer-tap a[href="#/records/crate"]');
  const phonoA = () => document.querySelector('.pl-musikzimmer-tap a[href^="#/records/2"]');
  const slotA = () => document.querySelector('.pl-musikzimmer-cr .pl-musikzimmer-slot:not([aria-hidden="true"])');
  const frontK = () => Number(slotA()?.dataset.k);
  const crateUp = () => location.hash === "#/records/crate" && Boolean(document.querySelector("#main .pl-musikzimmer-cr"));
  const backBtn = () => document.querySelector("#main .pl-musikzimmer-sv [data-sv-back]");
  const pe2 = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 11, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const drag = async (x0, y0, x1, y1, ms = 300, steps = 16) => { // mz_sub_flow.js 那一支
    const el = document.elementFromPoint(x0, y0) || document.body;
    pe2(el, "pointerdown", x0, y0);
    for (let k = 1; k <= steps; k++) { await sleep(ms / steps); pe2(el, "pointermove", x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps); }
    pe2(el, "pointerup", x1, y1);
  };
  const clean = () => !veil() && !leave() && !document.querySelector(".pl-walk") && !moving();
  const outDone = () => location.hash === HOME && still(CRATE) && Boolean(crateA());
  const labelW = () => document.querySelector(".pl-st .pl-musikzimmer-label .pl-musikzimmer-w")?.textContent || "";
  const toCorner = async () => {
    if (location.hash !== HOME) location.hash = HOME;
    const r = await until(() => still(CRATE) && crateA(), 30000);
    await sleep(1500);
    return r;
  };

  // ——— unveil=1：白布滑落那一次（有唱片、上次看到是空的）：從門檻轉進唱片角。先停在轉身 50%（holdTurn）截圖、看兩塊有沒有
  // 跟著圖走（各自帶 data-d），再真的轉進去：到站時兩塊在 .pl-st 底下、白布有動畫，約 3 秒後兩塊都拿掉、unveiled＝1 ———
  if (q.get("unveil") === "1") {
    const K1 = "rm.palace.musikzimmer.sawEmpty", K2 = "rm.palace.musikzimmer.unveiled";
    const pieces = (sel) => [...document.querySelectorAll(`${sel} .pl-musikzimmer-sheet, ${sel} .pl-musikzimmer-bare`)];
    await sleep(1500);
    location.hash = "#/saved/musikzimmer";
    if (!(await until(() => still("musikzimmer.axis"), 30000))) { post(`END mz_sub_enter unveil：沒走到門檻（${scene()}）`); return; }
    localStorage.setItem(K1, "1"); localStorage.removeItem(K2);
    await sleep(2000);
    for (const u of [0.3, 0.5, 0.8]) {
      const r = await ef.holdTurn(u, "musikzimmer.axis", CRATE); await sleep(400);
      const ps = pieces(".pl-walk");
      if (dir) await grab(`${dir}/${slotLabel}_unveil_turn_u${String(Math.round(u * 100)).padStart(3, "0")}.png`);
      ok(r.how === "gl" && ps.length === 2, `轉身 ${u}：how ${r.how}、帶著的白布塊 ${ps.length}（要 2）、data-d ${ps.map((e) => e.dataset.d).join("／")}`);
      log(`unveil holdTurn ${u} ${r.how} pieces ${ps.map((e) => `${e.className}@${e.dataset.d}`).join(",")} wrappers ${ps.map((e) => e.closest(".pl-ovd") ? "pl-ovd" : "無").join(",")}`);
    }
    ef.holdEnd(); await sleep(400);
    localStorage.setItem(K1, "1"); localStorage.removeItem(K2);
    const t0 = performance.now(); location.hash = HOME;
    const arrived = await until(() => at() === CRATE && pieces(".pl-st").length === 2, 8000);
    const anim = arrived && (await until(() => pieces(".pl-st").some((e) => e.className.includes("sheet") && e.getAnimations().length), 2000)); // (房間的 wire 在到站 settle 時才接手)
    ok(arrived && anim, `轉到唱片角：.pl-st 底下兩塊都在 ${pieces(".pl-st").length}、白布在動 ${anim}（${(performance.now() - t0).toFixed(0)} ms）`);
    const where = () => pieces("").map((e) => `${e.className.replace("pl-musikzimmer-", "")}∈${[...new Set([e.closest(".pl-st") ? "pl-st" : "", e.closest(".pl-walk") ? "pl-walk" : "", e.closest(".pl-sv-veil") ? "veil" : ""])].filter(Boolean).join("/") || e.parentElement?.className}${e.getAnimations().length ? "（在動）" : ""}`).join(", ");
    for (let k = 0; k < 6; k++) { log(`unveil 到站後 ${k * 150} ms：.pl-st ${document.querySelectorAll(".pl-st").length} 個、.pl-walk ${document.querySelectorAll(".pl-walk").length} 個｜${where()}｜unveiled ${localStorage.getItem(K2)}｜moving ${moving()}`); await sleep(150); }
    if (dir && arrived) { await sleep(100); await grab(`${dir}/${slotLabel}_unveil_slide_mid.png`); }
    await sleep(3200);
    log(`unveil 滑完：${where()}`);
    ok(pieces(".pl-st").length === 0 && pieces("").length === 0 && localStorage.getItem(K2) != null, `滑完：兩塊都拿掉（剩 ${pieces("").length}）、unveiled＝${localStorage.getItem(K2)}`);
    if (dir) await grab(`${dir}/${slotLabel}_unveil_after.png`);
    post(`END ${out.join("\n")}\n斷言紅 ${fails} 條`);
    return;
  }

  // ——— 先到唱片角 ———
  await sleep(1500);
  if (!(await toCorner())) { post(`END mz_sub_enter：沒走到 ${CRATE}（${scene()}）`); return; }
  await sleep(1500);
  const label = document.querySelector(".pl-st .pl-musikzimmer-label");
  log(`mz_sub_enter slot ${slotLabel} t ${q.get("t")} n ${N} records ${want0 ? 0 : "all"} vt ${Boolean(document.startViewTransition)}｜gl ${JSON.stringify(ef.glInfo().gpu)}｜taps ${taps().map((a) => `${a.getAttribute("href")}「${a.getAttribute("aria-label")}」`).join("、")}｜標籤 ${label ? label.textContent.replace(/\s+/g, " ").trim() : "無"}｜站圖 ${(document.querySelector(".pl-st .pl-im")?.src || "").split("/").slice(-2).join("/")}`);
  ok(Boolean(crateA()), "唱片角有唱片箱的熱區");
  if (!want0) {
    ok(Boolean(phonoA()), "有唱片：留聲機有熱區");
    ok(Boolean(label), "有唱片：唱盤上有金字標籤");
    const name = phonoA()?.getAttribute("aria-label")?.match(/《(.+)》/)?.[1] || "", gilt = label?.querySelector(".pl-musikzimmer-w")?.textContent || "";
    ok(Boolean(gilt) && name.includes(gilt), `留聲機要放的《${name}》含標籤上的曲名「${gilt}」`);
  } else ok(!phonoA() && !label, "沒有唱片：留聲機沒有熱區、沒有標籤");
  const items = (SUITE.ST[CRATE].items || []).filter((x) => x.id === "musikzimmer.crate" || (!want0 && x.id === "musikzimmer.phono"));

  // ——— front=1：新到那一次，房間（d.recordsFront）與唱片箱頁最前面是不是同一張 ———
  if (q.get("front") === "1") {
    const P0 = phonoA()?.getAttribute("href");
    location.hash = "#/records/crate";
    await until(() => crateUp() && slotA() && !veil(), 6000); await sleep(1500);
    const k0 = frontK(); await drag(330, 290, 70, 296); await until(() => frontK() === k0 + 1, 3000); await sleep(800);
    const F1 = slotA()?.getAttribute("href");
    ok(F1 && F1 !== P0, `唱片箱頁翻到第 ${frontK() + 1} 張（${F1}；原本留聲機 ${P0}）`);
    const s0 = JSON.parse(localStorage.getItem("rm.salon.seen") || "{}"), newest = [...(s0.records || [])].sort().reverse()[0];
    s0.records = (s0.records || []).filter((x) => x !== newest); localStorage.setItem("rm.salon.seen", JSON.stringify(s0));
    location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(1500);
    location.hash = HOME; await until(() => still(CRATE) && phonoA(), 20000); await sleep(1500);
    const P2 = phonoA()?.getAttribute("href"), L2 = labelW();
    location.hash = "#/records/crate";
    await until(() => crateUp() && slotA() && !veil(), 6000); await sleep(2200);
    const F2 = slotA()?.getAttribute("href"), F2n = slotA()?.getAttribute("aria-label") || "";
    log(`front 新到 ${newest}｜翻到 ${F1}｜重畫後留聲機 ${P2}（標籤「${L2}」）｜唱片箱頁最前面 ${F2}「${F2n.slice(0, 30)}」`);
    ok(P2 === F2, `新到 ${newest}：房間留聲機（${P2}）＝唱片箱頁最前面（${F2}）`);
    ok(Boolean(L2) && F2n.includes(L2), `新到：唱盤標籤「${L2}」是唱片箱頁最前面那張（${F2n.slice(0, 30)}）`);
    ok(F2 === `#/records/${newest}`, `新到的那張（${newest}）在唱片箱頁最前面（${F2}）`);
    post(`END ${out.join("\n")}\n斷言紅 ${fails} 條`);
    return;
  }

  // ——— path=a,b,c,d：二、2 整合，新三頁接上以後的整條路 ———
  const PATH = (q.get("path") || "").split(",").filter(Boolean);
  if (PATH.length) {
    const tidy = (what) => ok(clean(), `${what}：幕、leave 層、.pl-walk、.pl.moving 都拿掉了`);
    const CALM = q.get("calm") === "1", HOW = CALM ? "cut" : "gl"; // 減少動態：引擎直接換網址（cut），沒有幕、沒有 leave 層
    const tookOk = (what) => CALM ? ok(!run.took && !veil(), `${what}：減少動態，沒有幕（到達 ${run.ms.toFixed(0)} ms）`) : ok(run.took > 0 && run.ms < 2300, `${what}：幕被子畫面接走（${run.took ? `+${run.took.toFixed(0)} ms` : "沒有"}），到達 ${run.ms.toFixed(0)} ms（引擎逾時 2500）`);
    const backHome = async (label, pair, how = "btn") => {
      const r = await run(label, () => (how === "btn" ? tap(backBtn()) : history.back()), pair, outDone, { dirn: "out", tail: 1100 });
      const inf = ef.subInfo().out;
      ok(r && (CALM || inf?.how === HOW), `${label}：${CALM ? "減少動態，直接回站（引擎不拉）" : `拉回 how ${inf?.how}（要 ${HOW}）`}、回到 ${location.hash} ${at()}`);
      await sleep(300); tidy(label);
      return r;
    };
    const enterCrate = async (label) => {
      const r = await run(label, () => tap(crateA()), `${HOME}→#/records/crate`, () => crateUp() && slotA() && !veil());
      ok(r && ef.subInfo().in?.how === HOW, `${label}：推近 how ${ef.subInfo().in?.how}（要 ${HOW}）`); tookOk(label); tidy(label);
      await sleep(900);
      return r;
    };
    for (let i = 1; i <= Math.max(1, N); i++) {
      const tg = ` ${i}`;
      for (const P of PATH) {
        if (!(await until(() => still(CRATE) && crateA(), 15000))) { ok(false, `第 ${i} 輪 ${P} 開頭不在唱片角`); break; }
        await sleep(1500);
        if (P === "a") {
          if (!(await enterCrate(`a enter crate${tg}`))) continue;
          const kA = frontK();
          for (const n of [1, 2]) { const k0 = frontK(); await run(`a flip fwd ${n}${tg}`, () => drag(330, 290, 70, 296), "#/records/crate→#/records/crate", () => frontK() === k0 + 1 && location.hash === "#/records/crate", { tail: 500 }); }
          const F = slotA()?.getAttribute("href"), Fn = slotA()?.getAttribute("aria-label") || "";
          ok(frontK() === kA + 2, `a 翻了兩張：最前面第 ${kA + 1} 張→第 ${frontK() + 1} 張 ${F}`);
          await sleep(600);
          await backHome(`a back crate${tg}`, `#/records/crate→${HOME}`, "btn");
          ok(phonoA()?.getAttribute("href") === F, `a 返回後留聲機（${phonoA()?.getAttribute("href")}）＝翻到的那張（${F}）`);
          ok(Boolean(labelW()) && Fn.includes(labelW()), `a 返回後唱盤標籤「${labelW()}」是翻到的那張（${Fn.slice(0, 30)}）`);
        } else if (P === "b") {
          const ph = phonoA(); if (!ph) { ok(false, "b 留聲機沒有熱區"); continue; }
          const h = ph.getAttribute("href");
          const r = await run(`b enter phono${tg}`, () => tap(ph), `${HOME}→${h}`, () => location.hash === h && !veil() && document.querySelector("#main .pl-musikzimmer-dk"));
          ok(r && ef.subInfo().in?.how === HOW, `b 推近 how ${ef.subInfo().in?.how}（要 ${HOW}）`); tookOk(`b enter phono${tg}`); tidy("b 到唱盤頁");
          await sleep(900);
          await backHome(`b back phono${tg}`, `${h}→${HOME}`, "browser");
        } else if (P === "c") {
          if (!(await enterCrate(`c enter crate${tg}`))) continue;
          const fr = slotA(), href = fr.getAttribute("href");
          const deckUp = () => location.hash === href && document.querySelector("#main .pl-musikzimmer-dk [data-records-disc]");
          await run(`c to deck${tg}`, () => tap(fr), `#/records/crate→${href}`, deckUp, { tail: 1100 });
          tidy("c 唱盤頁");
          await sleep(600);
          await run(`c deck back${tg}`, () => tap(backBtn()), `${href}→#/records/crate`, () => crateUp() && slotA()?.getAttribute("href") === href, { tail: 900 });
          ok(location.hash === "#/records/crate" && at() === undefined, `c 唱盤返回回到唱片箱頁（${location.hash}），不是房間`); tidy("c 回唱片箱頁");
          await sleep(600);
          await backHome(`c back crate${tg}`, `#/records/crate→${HOME}`, "btn");
        } else if (P === "d") {
          if (!(await enterCrate(`d enter crate${tg}`))) continue;
          await run(`d to desk${tg}`, () => tap(document.querySelector("[data-records-all]")), "#/records/crate→#/records/all", () => location.hash === "#/records/all" && document.querySelector("#main .pl-musikzimmer-al"), { tail: 700 });
          await sleep(800);
          const its = document.querySelectorAll("#main .pl-musikzimmer-al-it"), pick = its[Math.min(4 + i, its.length - 1)], pd = pick?.dataset.front;
          await run(`d desk pick${tg}`, () => tap(pick), "#/records/all→#/records/crate", () => crateUp() && slotA()?.getAttribute("href") === `#/records/${pd}`, { tail: 1000 });
          ok(slotA()?.getAttribute("href") === `#/records/${pd}`, `d 回唱片箱頁、點的那張（${pd}）在最前面（${slotA()?.getAttribute("href")}）`); tidy("d 回唱片箱頁");
          await sleep(600);
          await backHome(`d back crate${tg}`, `#/records/crate→${HOME}`, "btn");
          ok(phonoA()?.getAttribute("href") === `#/records/${pd}`, `d 返回後留聲機（${phonoA()?.getAttribute("href")}）＝點的那張（${pd}）`);
        }
        await sleep(1200);
      }
    }
    post(`END ${out.join("\n")}\n斷言紅 ${fails} 條`);
    return;
  }

  // ——— 停格輪：推近停在 pu 那幾格 ———
  if (dir) {
    await grab(`${dir}/${slotLabel}_station.png`);
    const PU = (q.get("pu") || "0,0.2,0.5,0.8,1").split(",").map(Number).filter((x) => x >= 0 && x <= 1);
    for (const it of items) {
      const nm = it.id.split(".")[1];
      for (const u of PU) {
        const r = await ef.holdPush(u, it.id, CRATE); await sleep(400);
        await grab(`${dir}/${slotLabel}_${nm}_push_u${String(Math.round(u * 100)).padStart(3, "0")}.png`);
        ok(r.how === "gl" && at() === CRATE, `停格 ${nm} ${u}：how ${r.how}（要 gl）、在 ${at()}`);
        log(`holdPush ${nm} ${u} ${r.how} quad ${JSON.stringify(it.quad)} d ${it.d} pose ${r.pose?.map((v) => v.toFixed(3)).join(",")} plan s ${r.plan?.s.toFixed(2)} to ${r.plan?.to.map((v) => v.toFixed(0)).join(",")} keys ${(r.keys || []).length} ${JSON.stringify(r.keys || [])} w ${JSON.stringify(r.w || [])}`);
      }
      ef.holdEnd(); await sleep(600);
    }
    location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(1200);
    if (!(await toCorner())) { post(`END ${out.join("\n")}\nmz_sub_enter：停格以後沒走回唱片角（${scene()}）`); return; }
  }

  // ——— 量 ———
  for (let i = 1; i <= N; i++) {
    const tg = N === 1 ? "" : ` ${i}`;
    if (!(await until(() => still(CRATE) && crateA(), 15000))) { ok(false, `第 ${i} 輪開頭不在唱片角`); break; }
    await sleep(1500);
    // ① 唱片箱
    await run(`enter crate${tg}`, () => tap(crateA()), `${HOME}→#/records/crate`, () => location.hash === "#/records/crate" && !veil());
    if (i === 1) ok(Boolean(document.querySelector("#main .pl-musikzimmer-cr")), `唱片箱頁畫出來了（${location.hash}）`);
    const front = slotA()?.getAttribute("href") || "";
    await sleep(900);
    await run(`back crate${tg}`, () => history.back(), `#/records/crate→${HOME}`, outDone, { dirn: "out" });
    if (i === 1 && !want0 && front) ok(phonoA()?.getAttribute("href") === front, `留聲機的網址（${phonoA()?.getAttribute("href")}）＝唱片箱頁最前面那張（${front}）`);
    await sleep(1200);
    // ② 留聲機
    if (want0) continue;
    const ph = phonoA(); if (!ph) { ok(false, "留聲機沒有熱區"); break; }
    const h = ph.getAttribute("href");
    await run(`enter phono${tg}`, () => tap(ph), `${HOME}→${h}`, () => location.hash === h && !veil());
    if (i === 1) ok(Boolean(document.querySelector("#main .pl-musikzimmer-dk")), `唱盤頁畫出來了（${location.hash}）`);
    await sleep(900);
    await run(`back phono${tg}`, () => history.back(), `${h}→${HOME}`, outDone, { dirn: "out" });
    await sleep(1200);
  }
  post(`END ${out.join("\n")}\n斷言紅 ${fails} 條`);
})();
