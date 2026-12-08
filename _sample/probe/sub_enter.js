// 二、1 共同鏡頭：書房的進出（點劃線本＝站上點、近看裡點一本書＝近看裡點、書頁左右翻、返回拉回、在劃線本按收藏），用真的 PointerEvent 走。
// ?go=sub_enter&slot=<標籤>&t=<台北分鐘>[&n=2][&dir=<截圖夾>][&sim=0][&vt=0][&pu=0,0.2,…][&cold=1]
// sim（預設 1）：劃線本、書頁還是舊頁（另一位施工員正在改成 mountSub），探針替它們掛 subview.js 的 mountSub（模擬接法）：
//   root＝main 裡那一頁的外框（.wrap.marks／.sc-page）、back "#/shelf"；書頁 pages＝書架上的書（同 app.js 的 shelf()），settle 用 location.replace
//   換成 #/shelf/<相鄰那本>（不加歷史，派工說的做法）。app.js 是換頁時才叫上一頁的 cleanup；這裡由 hashchange 的捕獲聽者先叫（at-target 時捕獲的
//   先跑；探針開頭驗一次，沒有就在 LOG 寫出來）。行尾標「（模擬子畫面）」。sim=0：舊頁原樣，沒有 .pl-sv-root，幕由引擎逾時拿掉。
// vt=0：關掉 document.startViewTransition（預設開著，跟手機一樣）。
// dir：截圖（GRAB）放這裡。有 dir 時先跑一輪「截圖輪」（第 0 輪，不記格數：截圖會停 rAF）：站圖本身、推近停在 0／20／50／80／100%（holdPush；
//   0% 要跟站圖一樣）、推近半路、幕上那一格（暫停模擬掛頁，幕還沒被接走時截）、近看放大的半路、拉回的半路。之後 n 輪才記格數、不截圖。
// 另外一段「推近中按收藏」：點劃線本 200 ms 後點分頁列的收藏，要停在前廳、網址 #/saved、沒有幕、沒有 .moving（排隊的出口）。
// 每段一行（verify_room.py 第 8 項的格式）：
//   HH:MM:SS–HH:MM:SS <標籤>  [標記] start +Nms move nX fpsY maxGapZ slowW | all nX fpsY maxGapZ slowW  #/a→#/b  （沒做到：…）
//   標記照 enfilade.js subInfo() 實際走的：gl＝照深度推近／拉回；2d＝放大站圖；zoom＝近看那一層放大（2D，不是 gl）；none＝只淡掉；cut＝直接換。
//   start＝點下去到第一格；move＝點下去到定下來（進：網址換了、.pl-sv-root 掛上、幕拿掉；出：網址回到 #/shelf、leave 層拿掉、.moving 拿掉）；all＝再多 tail。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?", N = Math.max(1, Number(q.get("n") || 2)), SIM = q.get("sim") !== "0", dir = q.get("dir") || "";
  if (q.get("vt") === "0") document.startViewTransition = undefined;
  const books = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: true },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: true },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  const want = JSON.stringify(books), ONLY = q.get("only") || "";
  // 停頓在哪：每格時間（自己記，不靠 __stat）＋事件（換網址、幕／leave 層上下、.pl-sv-root 掛上、subInfo 的第一格與到了）
  const FR = []; { const tk = (t) => { FR.push(t); requestAnimationFrame(tk); }; requestAnimationFrame(tk); }
  const EV = [], ev = (n) => EV.push([performance.now(), n]);
  addEventListener("hashchange", () => ev(`hash ${location.hash.slice(0, 28)}`), true);
  new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList) ev(`+${n.className.split(" ")[0]}`); for (const n of m.removedNodes) if (n.classList) ev(`-${n.className.split(" ")[0]}`); } }).observe(document.body, { childList: true });
  const gaps = (t0, t1, info) => {
    const xs = [...EV.filter(([t]) => t >= t0 - 5 && t <= t1)];
    if (info?.t0) xs.push([info.t0, "first"]); if (info?.t1) xs.push([info.t1, "landed"]);
    xs.sort((a, b) => a[0] - b[0]);
    const fs = FR.filter((t) => t >= t0 && t <= t1), g = [];
    for (let k = 1; k < fs.length; k++) if (fs[k] - fs[k - 1] > 40) { const before = xs.filter(([t]) => t <= fs[k]).slice(-2).map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(","); g.push(`${(fs[k - 1] - t0).toFixed(0)}→${(fs[k] - t0).toFixed(0)}(${(fs[k] - fs[k - 1]).toFixed(0)}) 前：${before}`); }
    return `停頓 ${g.join("｜") || "無"}｜事件 ${xs.map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(" ")}`;
  };
  if (localStorage.getItem("rm.serial.shelf") !== want) { localStorage.setItem("rm.serial.shelf", want); location.reload(); return; }
  const ef = await import("../../assets/enfilade.js"), sv = await import("../../assets/palace/subview.js"), SUITE = await import("../../assets/palace/suite.js");
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [], log = (s) => post("LOG " + s);
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const veil = () => document.querySelector("body > .pl-sv-veil"), leave = () => document.querySelector("body > .pl-sv-leave"), svRoot = () => document.querySelector(".pl-sv-root");
  const still = (id) => at() === id && !document.querySelector(".pl.moving") && !veil() && !leave();
  const scene = () => `at ${at()} 網址 ${location.hash} .pl「${pl()?.className}」幕 ${veil() ? "有" : "無"} leave ${leave() ? "有" : "無"} .pl-sv-root ${svRoot() ? "有" : "無"}`;

  // ——— 手指：PointerEvent（subview.js 聽 root 的 pointer 事件；房間的 <a> 聽 click）———
  const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const tap = async (el) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    pe(el, "pointerdown", x, y); await sleep(70); pe(el, "pointerup", x, y);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };
  const drag = async (x0, y0, x1, y1, ms = 260, steps = 14) => {
    const el = document.elementFromPoint(x0, y0) || document.body;
    pe(el, "pointerdown", x0, y0);
    for (let k = 1; k <= steps; k++) { await sleep(ms / steps); pe(el, "pointermove", x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps); }
    pe(el, "pointerup", x1, y1);
    return el;
  };

  // ——— 模擬子畫面（sim）———
  let svStop = null, svFor = "", holdMount = false;
  { const et = new EventTarget(), order = []; et.addEventListener("x", () => order.push("bubble")); et.addEventListener("x", () => order.push("capture"), true); et.dispatchEvent(new Event("x")); log(`at-target 捕獲先跑：${order[0] === "capture"}（${order.join(",")}）`); }
  if (SIM) {
    addEventListener("hashchange", () => { if (svStop) { const s = svStop; svStop = null; svFor = ""; s(); } }, true);
    const mountFor = (h) => {
      const m = h.match(/^#\/shelf\/([\w-]+)$/), isMarks = h === "#/marks";
      if (!m && !isMarks) return;
      const root = document.querySelector(isMarks ? "#main .wrap.marks" : "#main .sc-page");
      if (!root || root.classList.contains("pl-sv-root")) return;
      let opts = { back: "#/shelf" };
      if (m) {
        const list = JSON.parse(localStorage.getItem("rm.serial.shelf") || "[]"), i = list.findIndex((e) => e.slug === m[1]);
        opts.pages = { n: list.length, at: Math.max(0, i), drag() {}, settle(k, d) { if (d) location.replace(`#/shelf/${list[k].slug}`); return Promise.resolve(); } };
      }
      svStop = sv.mountSub(root, opts); svFor = h;
    };
    const tick = () => { const h = location.hash; if (!holdMount && (h !== svFor || !svStop)) mountFor(h); };
    setInterval(tick, 30);
  }

  // ——— 量一段 ———
  const run = async (label, fn, pair, done, { tail = 900, max = 9000, dirn = "in", rec = true } = {}) => {
    const c0 = clock(), t0 = performance.now(), info0 = ef.subInfo()[dirn];
    await fn();
    const ok = await until(done, max);
    const t1 = performance.now();
    await sleep(tail);
    const t2 = performance.now();
    await sleep(250);
    const inf = ef.subInfo()[dirn], fresh = inf && inf !== info0, how = fresh ? inf.how : "none", st = fresh && inf.t0 ? `+${(inf.t0 - t0).toFixed(0)}ms` : "+0ms";
    const line = `${c0}–${clock()} ${label.padEnd(26)} [${how}] start ${st} move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t2 + 200)}  ${pair} ${SIM ? " （模擬子畫面）" : ""}${ok ? "" : `  （沒做到：${scene()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`;
    if (rec) out.push(line); else log(`截圖輪 ${line}`);
    log(`${label} ${gaps(t0, t2 + 200, inf)}${fresh && inf.keys != null ? `｜路上的關鍵格 ${inf.keys} 張` : ""}`);
    await sleep(400);
    return ok;
  };
  const inDone = (h) => () => location.hash === h && !veil() && (!SIM || Boolean(svRoot()));
  const outDone = () => location.hash === "#/shelf" && still("bibliothek.shelf");

  // ——— 先到書牆站 ———
  await sleep(1500);
  if (location.hash !== "#/shelf") location.hash = "#/shelf";
  if (!(await until(() => still("bibliothek.shelf"), 30000))) { post(`END sub_enter：沒走到 bibliothek.shelf（${scene()}）`); return; }
  await sleep(2500);
  log(`sub_enter slot ${slotLabel} t ${q.get("t")} n ${N} sim ${SIM} vt ${Boolean(document.startViewTransition)}｜gl ${JSON.stringify(ef.glInfo().gpu)}｜reduce=${matchMedia("(prefers-reduced-motion: reduce)").matches}｜nav ${typeof navigation}`);

  // 停格：推近停在 20／50／80／100%（截圖看有沒有破相），再回站上
  if (dir) {
    await grab(`${dir}/${slotLabel}_station.png`);
    // pu＝停哪幾格（時間的比例，逗號隔開）；預設 0／20／50／80／100%。有路上的關鍵格（push.bibliothek.marks.*）時另加 42／57／70%＝位置約 38／60／78%，落在兩張關鍵格中間
    const PU = (q.get("pu") || "0,0.2,0.5,0.8,1").split(",").map(Number).filter((x) => x >= 0 && x <= 1);
    for (const u of PU) { const r = await ef.holdPush(u); await sleep(300); await grab(`${dir}/${slotLabel}_push_u${String(Math.round(u * 100)).padStart(3, "0")}.png`); log(`holdPush ${u} ${r.how} item quad ${JSON.stringify((SUITE.ST["bibliothek.shelf"].items || []).find((x) => x.id === "bibliothek.marks")?.quad || null)} pose ${r.pose?.map((v) => v.toFixed(3)).join(",")} plan s ${r.plan?.s.toFixed(2)} to ${r.plan?.to.map((v) => v.toFixed(0)).join(",")} keys ${(r.keys || []).length} w ${JSON.stringify(r.w || [])}`); }
    ef.holdEnd(); await sleep(600);
  }

  for (let i = dir ? 0 : 1; i <= N; i++) {
    const shots = i === 0, tg = shots ? " shots" : N === 1 ? "" : ` ${i}`, rec = !shots;
    if (!(await until(() => still("bibliothek.shelf"), 15000))) { out.push(`紅 第 ${i} 輪開頭不在書牆站（${scene()}）`); break; }
    await sleep(1500);
    // ① 站上點：劃線本
    const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
    if (!mk) { out.push("紅 書牆站上找不到劃線本的熱區"); break; }
    // ② 返回：在子畫面往上滑（subview.js goBack：站內走過 → history.back()）
    const back = async (label, from) => run(label, async () => {
      if (SIM && svRoot()) { const r = svRoot().getBoundingClientRect(); await drag(r.left + r.width / 2, r.top + r.height * 0.62, r.left + r.width / 2 + 4, r.top + r.height * 0.62 - 200); }
      else history.back();
      if (shots) { await sleep(SIM ? 380 : 300); await grab(`${dir}/${slotLabel}_${label.replace(/\s+(shots|\d+)$/, "").replace(/\s/g, "_")}_mid.png`); }
    }, `${from}→#/shelf`, outDone, { tail: 900, dirn: "out", rec });
    let grabbed = false;
    if (ONLY !== "book") {
    await run(`enter marks${tg}`, async () => {
      if (shots) holdMount = true;
      await tap(mk);
      if (shots) {
        await sleep(330); await grab(`${dir}/${slotLabel}_enter_marks_mid.png`); grabbed = true;
        if (await until(() => veil(), 4000)) await grab(`${dir}/${slotLabel}_enter_marks_veil.png`); else log("截圖輪：幕沒出現");
        holdMount = false;
      }
    }, "#/shelf→#/marks", inDone("#/marks"), { tail: 900, rec });
    await sleep(900);
    await back(`back marks${tg}`, "#/marks");
    await sleep(1200);
    }
    // ③ 近看（房間自己的放大），再點一本書（近看裡點）
    const close = document.querySelector('.pl-bibliothek-tap a[data-do="close"]');
    if (!close) { out.push("紅 書牆站上找不到書架的熱區"); break; }
    await tap(close);
    if (!(await until(() => !pl()?.classList.contains("moving") && document.querySelector(".pl-bibliothek-tap.close:not([hidden])"), 5000))) { out.push(`紅 近看沒開（${scene()}）`); break; }
    await sleep(1200);
    const spine = document.querySelector(`.pl-bibliothek-tap.close a[href="#/shelf/${books[0].slug}"]`);
    if (!spine) { out.push("紅 近看裡找不到第一本書"); break; }
    await run(`enter book${tg}`, async () => { await tap(spine); if (shots) { await sleep(300); await grab(`${dir}/${slotLabel}_enter_book_mid.png`); } }, `#/shelf→#/shelf/${books[0].slug}`, inDone(`#/shelf/${books[0].slug}`), { tail: 900, rec });
    await sleep(1500);
    // ④ 書頁左右翻（往左拖＝下一本；location.replace，不加歷史）
    let cur = books[0].slug;
    if (SIM && svRoot()) {
      const hl = history.length, r = svRoot().getBoundingClientRect(), next = books[1].slug;
      const c0 = clock(), t0 = performance.now();
      await drag(r.left + r.width * 0.8, r.top + r.height * 0.45, r.left + r.width * 0.15, r.top + r.height * 0.45 + 6, 240, 12);
      const ok = await until(() => location.hash === `#/shelf/${next}` && svRoot() && svFor === location.hash, 5000), t1 = performance.now();
      await sleep(900); const t2 = performance.now(); await sleep(250);
      (rec ? out : { push: (l) => log(`截圖輪 ${l}`) }).push(`${c0}–${clock()} ${`flip book${tg}`.padEnd(26)} [none] start +0ms move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t2 + 200)}  #/shelf/${cur}→#/shelf/${next} （模擬子畫面；舊書頁，翻頁的畫面另一位在做，這行只驗網址與歷史）${ok && history.length === hl ? "" : `  （沒做到：歷史 ${hl}→${history.length}｜${scene()}）`}`);
      if (ok) cur = next;
      await sleep(1200);
    }
    // ⑤ 返回：拉回的是現在這一本（近看還在）
    await back(`back book${tg}`, `#/shelf/${cur}`);
    const closeOk = Boolean(document.querySelector(".pl-bibliothek-zoom")) && getComputedStyle(document.querySelector(".pl-bibliothek-zoom")).opacity === "1" && !document.querySelector(".pl-bibliothek-zoom").style.transform;
    if (!closeOk) out.push(`紅 第 ${i} 輪返回書架後不是近看（${scene()}）`);
    await sleep(1000);
    // ⑥ 退回書牆
    document.querySelector(".pl-bibliothek-away")?.click();
    await until(() => !pl()?.classList.contains("moving") && !document.querySelector(".pl-bibliothek-tap.close:not([hidden])"), 4000);
    await sleep(1200);
  }

  // ⑥a 一到書牆就點（cold=1；二、1 關鍵格）：先回前廳（書牆那幾副 GPU 上的圖被收掉），再走回書牆，站定的那一刻（still）就點劃線本——
  // 路上的關鍵格那一副（pushk）還在備的時候：看第一格多慢、用了幾張（停頓那一行的「路上的關鍵格 N 張」；0＝只用站圖）
  if (q.get("cold") === "1") {
    for (let k = 1; k <= N; k++) {
      location.hash = "#/saved";
      await until(() => still("vorzimmer.axis"), 20000); await sleep(2500);
      location.hash = "#/shelf";
      if (!(await until(() => still("bibliothek.shelf") && document.querySelector('.pl-bibliothek-tap a[data-do="marks"]'), 20000))) { out.push(`紅 cold 第 ${k} 次沒走到書牆（${scene()}）`); break; }
      const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
      await run(`enter marks cold ${k}`, async () => { await tap(mk); }, "#/shelf→#/marks", inDone("#/marks"), { tail: 900 });
      await sleep(900);
      await run(`back marks cold ${k}`, async () => { if (SIM && svRoot()) { const r = svRoot().getBoundingClientRect(); await drag(r.left + r.width / 2, r.top + r.height * 0.62, r.left + r.width / 2 + 4, r.top + r.height * 0.62 - 200); } else history.back(); }, "#/marks→#/shelf", outDone, { tail: 900, dirn: "out" });
      await sleep(1200);
    }
  }

  // ⑥b 推近中按收藏（排隊的出口）：點劃線本 200 ms 後點分頁列的收藏 → 不進子畫面、快走回前廳
  if (!ONLY) {
    await until(() => still("bibliothek.shelf"), 8000);
    await sleep(1500);
    const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]'), nav = document.querySelector('#nav a[href="#/saved"]');
    const c0 = clock(), t0 = performance.now();
    await tap(mk); await sleep(130); nav?.click();
    const ok = await until(() => location.hash === "#/saved" && still("vorzimmer.axis"), 12000), t1 = performance.now();
    await sleep(800);
    const inf = ef.subInfo().in;
    out.push(`${c0}–${clock()} ${"queued saved during push".padEnd(26)} [walk] start +0ms move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t1 + 600)}  #/shelf→#/saved  推近 ${inf?.how || "?"}${ok && !veil() ? "" : `  （沒做到：${scene()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`);
    location.hash = "#/shelf";
    await until(() => still("bibliothek.shelf"), 20000);
    await sleep(1500);
  }

  // ⑦ 在劃線本按下方的「收藏」：快走回前廳，起點是書牆（stationAt 由錨點的 route 反查）
  // （宮殿先畫在書牆站、go() 同一個 task 裡就把 data-at 改成前廳：看 data-at 的 oldValue 才看得到起點）
  if (!ONLY) {
    await until(() => still("bibliothek.shelf"), 8000);
    await sleep(1200);
    const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
    await tap(mk);
    await until(inDone("#/marks"), 6000);
    await sleep(1200);
    const firstAt = [];
    const mo = new MutationObserver((ms) => { for (const m of ms) if (m.type === "attributes" && m.target.classList?.contains("pl")) { if (m.oldValue && firstAt.at(-1) !== m.oldValue) firstAt.push(m.oldValue); const a = m.target.dataset.at; if (a && firstAt.at(-1) !== a) firstAt.push(a); } });
    mo.observe(document.getElementById("main"), { subtree: true, attributes: true, attributeFilter: ["data-at"], attributeOldValue: true });
    const nav = document.querySelector('#nav a[href="#/saved"]');
    const c0 = clock(), t0 = performance.now();
    nav?.click(); // app.js 的 #nav 聽 click（efRushHome），<a> 自己換網址
    const ok = await until(() => location.hash === "#/saved" && still("vorzimmer.axis"), 12000), t1 = performance.now();
    mo.disconnect();
    await sleep(600);
    out.push(`${c0}–${clock()} ${"rush home from marks".padEnd(26)} [walk] start +0ms move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t1 + 600)}  #/marks→#/saved  經過的站 ${firstAt.join(">")}${ok && firstAt[0] === "bibliothek.shelf" ? "" : `  （沒做到：起點不是書牆或沒回到前廳｜${scene()}）`}`);
  }
  post(`END ${out.join("\n")}`);
})();
