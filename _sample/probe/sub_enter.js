// 二、1 書房子畫面：引擎的推近／拉回接真的三頁（shelf.js 的書、卷末書籤、劃線本，mountSub 由頁面自己掛），用真的 PointerEvent 走。
// （12-08 二、1 整合改：原本的 sim 模擬掛 mountSub 拿掉；兩支併進 sub21 以後整條走一遍。）
// ?go=sub_enter&slot=<標籤>&t=<台北分鐘>&flow=<段>[&n=1][&dir=<截圖夾>][&vt=0][&calm=1]
// flow（逗號隔開，照順序走）：
//   a 書牆→近看→點一本讀完的書（沒開過）→推近→幕拿掉以後才開始儀式→左右滑換本（再連滑兩下）→返回鍵→仍是近看、縮回的是現在這一本
//   b 近看→點讀中那本（卷末書籤）→往上滑返回
//   c 書牆點劃線本（照深度推近）→翻一葉→點一句進文章→文章的返回→回到劃線本（看落在哪一葉）→返回鍵→書牆
//   d 在書頁、劃線本各按一次分頁列的「收藏」→從書牆快走回前廳
//   e 冷開（網址本身就是 #/shelf/<slug>，h 參數同一個）→返回；冷開→換本→返回；從連載點進書→返回連載（換本後再返回也一次）
//   f 推近途中按收藏（劃線本、書）、推近途中按瀏覽器返回（劃線本、書）、幕剛上來就按收藏
//   g 減少動態（要帶 calm=1：pl_probe.js 在 app.js 之前把 matchMedia 的 reduce 改成 true；CSS 的 @media 不跟）：a、c 各走一次
//   m 量測（照舊的段：enter marks／back marks／enter book／flip book／back book，n 輪；給量測那位）
// 每一條斷言一行「斷言 OK｜紅 <段> <內容>」（LOG 與 END 都有）；格數行照 verify_room 第 8 項的格式，跟斷言分開：
//   HH:MM:SS–HH:MM:SS <標籤>  [標記] start +Nms move nX fpsY maxGapZ slowW | all …  #/a→#/b  到達 N ms
// 停頓（>40 ms 的那一格）與前面的事件另一行（LOG）：換網址、幕／leave 層上下、main 換子、.pl-sv-root 掛上、startViewTransition、儀式開始。
// dir：截圖（GRAB，會停 rAF：只在量完一段以後截）放這裡，檔名 <slot>_<段>_<n>.png；亮度由 sub_enter_run.py 算。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?", N = Math.max(1, Number(q.get("n") || 1)), dir = q.get("dir") || "";
  const FLOW = sessionStorage.getItem("e2") === "1" ? ["e2", "e3"] : (q.get("flow") || "a,b,c,d").split(",").filter(Boolean); // e 冷開的第二次載入：接著走 e2、e3
  if (q.get("vt") === "0") document.startViewTransition = undefined;
  // 三本讀完的書：第一、二本還沒開過（儀式），第三本開過
  const BOOKS = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: false },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: false },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  const seedShelf = () => localStorage.setItem("rm.serial.shelf", JSON.stringify(BOOKS));
  // 劃線：從 content/index.json 真有的文章抓句子（十二篇、每篇兩三句，翻得到三葉以上）
  if (!localStorage.getItem("rm.serial.shelf") || !localStorage.getItem("rm.marks")) {
    seedShelf();
    const idx = await fetch("content/index.json").then((r) => r.json()), keys = [];
    for (const i of idx.issues) { if (i.date > "2026-11-29") continue; for (const a of i.articles || []) if (!a.serial && keys.length < 12 && !keys.some((k) => k.startsWith(i.date))) keys.push(`${i.date}/${a.column}`); }
    const marks = []; let t = Date.parse("2026-11-01T00:00:00Z");
    for (const k of keys) {
      const a = await fetch(`content/issues/${k}.json`).then((r) => r.json()).catch(() => null);
      const ss = (a?.body || []).filter((x) => x?.type === "p").map((x) => String(x.text || "").replace(/\*\*/g, "")).join("").split(/(?<=。)/).filter((s) => s.length > 14 && s.length < 90).slice(0, 3);
      for (const s of ss) marks.push({ id: Math.random().toString(36).slice(2, 10), key: k, text: s, ctx: "", at: new Date((t += 36e5)).toISOString() });
    }
    localStorage.setItem("rm.marks", JSON.stringify(marks));
    location.reload(); return;
  }

  const ef = await import("../../assets/enfilade.js");
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [], log = (s) => post("LOG " + s);
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const veil = () => document.querySelector("body > .pl-sv-veil"), leave = () => document.querySelector("body > .pl-sv-leave"), svRoot = () => document.querySelector("#main .pl-sv-root");
  const moving = () => Boolean(document.querySelector(".pl.moving"));
  const still = (id) => at() === id && !moving() && !veil() && !leave();
  const scene = () => `at ${at()} 網址 ${location.hash} .pl「${pl()?.className || "無"}」幕 ${veil() ? "有" : "無"} leave ${leave() ? "有" : "無"} .pl-sv-root ${svRoot()?.className.split(" ")[0] || "無"}`;
  let fails = 0;
  const ok = (sec, cond, what) => { const l = `斷言 ${cond ? "OK" : "紅"} ${sec} ${what}${cond ? "" : `｜${scene()}`}`; if (!cond) fails++; out.push(l); log(l); return cond; };

  // ——— 事件（停頓定位與儀式時序）———
  window.__efT = q.get("tm") === "1" ? [] : null; window.__resT = q.get("tm") === "1"; try { performance.setResourceTimingBufferSize(5000); } catch { /* none */ }
  const FR = []; { const tk = (t) => { FR.push(t); requestAnimationFrame(tk); }; requestAnimationFrame(tk); }
  const EV = [], ev = (n) => EV.push([performance.now(), n]);
  addEventListener("hashchange", () => ev(`hash ${location.hash.slice(0, 28)}`), true);
  new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList) ev(`+${n.className.split(" ")[0]}`); for (const n of m.removedNodes) if (n.classList) ev(`-${n.className.split(" ")[0]}`); } }).observe(document.body, { childList: true });
  const MAIN = document.getElementById("main");
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList) ev(`main:${n.className.split(" ")[0] || n.tagName}`); }).observe(MAIN, { childList: true });
  let cerT = 0, cerSlug = "";
  new MutationObserver((ms) => {
    for (const m of ms) {
      const el = m.target;
      if (el.classList?.contains("pl-sv-root") && !String(m.oldValue || "").includes("pl-sv-root")) ev("sv-root");
      if (el.classList?.contains("pl-bibliothek-first") && !String(m.oldValue || "").includes("pl-bibliothek-first")) { cerT = performance.now(); cerSlug = el.closest(".pl-bibliothek-slot")?.getAttribute("aria-label") || ""; ev("儀式"); }
    }
  }).observe(MAIN, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  if (document.startViewTransition) { const vt0 = document.startViewTransition.bind(document); document.startViewTransition = (f) => { ev("VT"); return vt0(f); }; }
  let veilGoneT = 0;
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.removedNodes) if (n.classList?.contains("pl-sv-veil")) veilGoneT = performance.now(); }).observe(document.body, { childList: true });
  const gaps = (t0, t1, info) => {
    const xs = [...EV.filter(([t]) => t >= t0 - 5 && t <= t1), ...(window.__efT || []).filter(([t]) => t >= t0 - 5 && t <= t1)];
    if (window.__resT) for (const r of performance.getEntriesByType("resource")) { if (r.startTime >= t0 - 5 && r.startTime <= t1) { const n = r.name.replace(/^https?:\/\/[^/]+\//, "").slice(-38); xs.push([r.startTime, `res>${n}`]); xs.push([r.responseEnd, `res<${n}`]); } }
    if (info?.t0) xs.push([info.t0, "first"]); if (info?.t1) xs.push([info.t1, "landed"]);
    xs.sort((a, b) => a[0] - b[0]);
    const fs = FR.filter((t) => t >= t0 && t <= t1), g = [];
    for (let k = 1; k < fs.length; k++) if (fs[k] - fs[k - 1] > 40) { const before = xs.filter(([t]) => t <= fs[k]).slice(-3).map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(","); g.push(`${(fs[k - 1] - t0).toFixed(0)}→${(fs[k] - t0).toFixed(0)}(${(fs[k] - fs[k - 1]).toFixed(0)}) 前：${before}`); }
    return `停頓 ${g.join("｜") || "無"}｜事件 ${xs.map(([t, n]) => `${n}@${(t - t0).toFixed(0)}`).join(" ")}`;
  };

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
  const swipeX = async (left = true) => { const r = svRoot().getBoundingClientRect(), y = r.top + r.height * 0.45; return left ? drag(r.left + r.width * 0.8, y, r.left + r.width * 0.15, y + 6, 240, 12) : drag(r.left + r.width * 0.2, y, r.left + r.width * 0.85, y + 6, 240, 12); };
  const swipeUp = async () => { const r = svRoot().getBoundingClientRect(); return drag(r.left + r.width / 2, r.top + r.height * 0.62, r.left + r.width / 2 + 4, r.top + r.height * 0.62 - 200); };
  const backBtn = async () => tap(svRoot().querySelector("[data-sv-back]"));
  const navSaved = () => document.querySelector('#nav a[href="#/saved"]')?.click(); // app.js 的 #nav 聽 click（efRushHome），<a> 自己換網址

  // ——— 量一段（格數行）———
  const run = async (label, fn, pair, done, { tail = 900, max = 9000, dirn = "in" } = {}) => {
    const c0 = clock(), t0 = performance.now(), info0 = ef.subInfo()[dirn];
    await fn();
    const okd = await until(done, max);
    const t1 = performance.now();
    await sleep(tail);
    const t2 = performance.now();
    await sleep(250);
    const inf = ef.subInfo()[dirn], fresh = inf && inf !== info0, how = fresh ? inf.how : "none", st = fresh && inf.t0 ? `+${(inf.t0 - t0).toFixed(0)}ms` : "+0ms";
    out.push(`${c0}–${clock()} ${label.padEnd(26)} [${how}] start ${st} move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t2 + 200)}  ${pair}${okd ? "" : `  （沒做到：${scene()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`);
    log(`${label} ${gaps(t0, t2 + 200, inf)}${fresh && inf.keys != null ? `｜路上的關鍵格 ${inf.keys} 張` : ""}`);
    await sleep(300);
    return okd;
  };
  const shot = async (name) => { if (dir) { const hid = document.hidden, vis = document.visibilityState; await grab(`${dir}/${slotLabel}_${name}.png`); log(`截圖 ${slotLabel}_${name}.png｜hidden ${hid} ${vis}｜${scene()}`); } };
  const inDone = (h) => () => location.hash === h && !veil() && Boolean(svRoot());
  const outDone = () => location.hash === "#/shelf" && still("bibliothek.shelf");
  const toWall = async () => {
    if (location.hash !== "#/shelf") location.hash = "#/shelf";
    const r = await until(() => still("bibliothek.shelf") && document.querySelector('.pl-bibliothek-tap a[data-do="marks"]'), 30000);
    await sleep(1500);
    return r;
  };
  const closeOpen = () => { const z = document.querySelector(".pl-bibliothek-zoom"); return Boolean(z) && getComputedStyle(z).opacity === "1" && !z.style.transform && Boolean(document.querySelector(".pl-bibliothek-tap.close:not([hidden])")); };
  const near = async () => {
    const c = document.querySelector('.pl-bibliothek-tap a[data-do="close"]'); if (!c) return false;
    await tap(c); const r = await until(() => !moving() && closeOpen(), 5000); await sleep(1200);
    const f = [...document.querySelectorAll(".pl-bibliothek-tap.close a[href]")].find((a) => /正在讀/.test(a.getAttribute("aria-label") || ""));
    if (f) { readingSlug = f.getAttribute("href").slice(8); readingTitle = (f.getAttribute("aria-label") || "").match(/《(.+?)》/)?.[1] || ""; }
    return r;
  };
  const far = async () => { document.querySelector(".pl-bibliothek-away")?.click(); await until(() => !moving() && !document.querySelector(".pl-bibliothek-tap.close:not([hidden])"), 4000); await sleep(1000); };
  const spine = (slug) => document.querySelector(`.pl-bibliothek-tap.close a[href="#/shelf/${slug}"]`);
  // 書頁：現在畫面上那一本（沒 inert 的 slot）的書名，對照網址
  const shownBook = () => { const s = [...(svRoot()?.querySelectorAll(".pl-bibliothek-slot") || [])].find((x) => !x.inert); return s?.getAttribute("aria-label")?.match(/《(.+?)》/)?.[1] || ""; };
  let readingTitle = "", readingSlug = "";
  const titleOf = (slug) => BOOKS.find((b) => b.slug === slug)?.title || (slug && slug === readingSlug ? readingTitle : `?${slug}`);
  const bookHash = () => location.hash.match(/^#\/shelf\/([\w-]+)$/)?.[1] || "";
  // 拉回的第一格：近看那一層被擺在停下那一格（translate(tx, ty) scale(s)），畫面中央（W/2, hv·0.45）對到的點落在哪一本的熱區裡
  let pullFirst = null;
  new MutationObserver((ms) => { for (const m of ms) { const el = m.target; if (el.classList?.contains("pl-bibliothek-zoom") && el.style.transform && !pullFirst) pullFirst = el.style.transform; } }).observe(MAIN, { subtree: true, attributes: true, attributeFilter: ["style"] });
  const pulledBook = () => {
    const m = String(pullFirst || "").match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/);
    const root = pl(); if (!m || !root) return "";
    const k = root.clientWidth / 804, hv = root.clientHeight / k, cx = (402 - Number(m[1])) / Number(m[3]), cy = (hv * 0.45 - Number(m[2])) / Number(m[3]);
    for (const a of document.querySelectorAll(".pl-bibliothek-tap.close a[href]")) {
      const s = a.style, x = (parseFloat(s.left) / 100) * 804, y = (parseFloat(s.top) / 100) * 1748, w = (parseFloat(s.width) / 100) * 804, h = (parseFloat(s.height) / 100) * 1748;
      if (cx >= x && cx <= x + w && cy >= y && cy <= y + h) return a.getAttribute("href").slice(8);
    }
    return `（中心 ${cx.toFixed(0)},${cy.toFixed(0)} 不在任何一本上）`;
  };

  // ——— 開始 ———
  await sleep(1200);
  const COLD = FLOW.includes("e") && /^#\/shelf\/[\w-]+$/.test(location.hash);
  log(`sub_enter slot ${slotLabel} t ${q.get("t")} flow ${FLOW.join(",")} n ${N} vt ${Boolean(document.startViewTransition)} calm ${matchMedia("(prefers-reduced-motion: reduce)").matches}｜gl ${JSON.stringify(ef.glInfo().gpu).slice(0, 80)}｜nav ${typeof navigation} 起點 ${location.hash} history ${history.length}`);

  for (const sec of FLOW) {
    // ═══ e：冷開（只在網址一開始就是書頁時）═══
    if (sec === "e") {
      if (COLD) {
        const slug = bookHash();
        ok("e", await until(() => svRoot() && !veil(), 8000), `冷開 ${location.hash} 書頁掛上（.pl-sv-root）`);
        await sleep(1500);
        ok("e", shownBook() === titleOf(slug), `冷開畫面上是《${shownBook()}》＝網址那本《${titleOf(slug)}》`);
        await run("back book cold", backBtn, `#/shelf/${slug}→#/shelf`, () => location.hash === "#/shelf" && still("bibliothek.shelf"), { dirn: "out" });
        ok("e", location.hash === "#/shelf" && still("bibliothek.shelf") && !svRoot(), "冷開書頁按返回：回到書牆站、沒有幕／leave 層、不在移動中");
        // 冷開→換本→返回是另一次啟動（--flow e2,e3 --cold <第二、三本>）：在這裡 reload 的話歷史裡已經多一筆 #/shelf，不是真的冷開
      }
      continue;
    }
    if (sec === "e2") { // 冷開（第二次載入）→換本→返回
      sessionStorage.removeItem("e2");
      const slug = bookHash(), prev = BOOKS[BOOKS.findIndex((b) => b.slug === slug) - 1];
      ok("e2", await until(() => svRoot() && !veil(), 8000), `冷開（第二次載入）${location.hash} 書頁掛上`);
      await sleep(1500);
      const hl = history.length;
      log(`e2 冷開：navigation index ${globalThis.navigation?.currentEntry?.index}、history ${history.length}`);
      await swipeX(false); // 往右＝前一本
      await until(() => bookHash() && bookHash() !== slug && svRoot(), 4000); await sleep(1200);
      ok("e2", Boolean(prev) && bookHash() === prev.slug && shownBook() === prev.title && history.length === hl, `冷開後往右換本：網址 ${location.hash}、畫面《${shownBook()}》、歷史 ${hl}→${history.length}`);
      const h0 = location.hash;
      await backBtn();
      const back = await until(() => location.hash !== h0 && !leave() && (location.hash !== "#/shelf" || still("bibliothek.shelf")), 6000);
      ok("e2", back && location.hash === "#/shelf" && still("bibliothek.shelf"), `冷開＋換本後按返回：網址 ${location.hash}（要回書牆 #/shelf，不是退出 app 或停在原地）`);
      await sleep(1000);
      continue;
    }
    if (sec === "e3") { // 從連載點進書再返回：回連載（app.js wireBack 的行為）；換本後返回也一樣
      for (const flip of [false, true]) {
        location.hash = "#/serial";
        await until(() => location.hash === "#/serial" && MAIN.querySelector(".wrap, section, article") && !pl(), 8000); await sleep(1500);
        const a = document.createElement("a"); a.href = `#/shelf/${BOOKS[2].slug}`; a.textContent = "翻開這本書 →（探針放的，代替讀完最後一回才有的「全書完」連結）"; MAIN.prepend(a);
        await tap(a);
        ok("e3", await until(() => svRoot() && bookHash() === BOOKS[2].slug && !veil(), 8000), `連載→書 ${location.hash}`);
        await sleep(1500);
        if (flip) { await swipeX(false); await until(() => bookHash() === BOOKS[1].slug && svRoot(), 4000); await sleep(1200); }
        await backBtn();
        const r = await until(() => location.hash === "#/serial" && !svRoot() && !leave(), 6000);
        await sleep(800);
        ok("e3", r && !pl() && !veil(), `連載→書${flip ? "→換本" : ""}→返回：網址 ${location.hash}（要回 #/serial）、沒有宮殿、沒有幕／leave 層`);
      }
      continue;
    }

    if (!(await toWall())) { ok(sec, false, "沒走到書牆站"); break; }

    // ═══ a：書牆→近看→點一本讀完的書→推近→儀式在到了之後→換本→返回 ═══
    if (sec === "a" || sec === "g") {
      const G = sec === "g";
      seedShelf(); // 第一、二本回到沒開過
      location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(800); // 宮殿重畫（書架資料重讀）
      if (!(await toWall())) { ok(sec, false, "沒走回書牆站"); break; }
      ok(sec, await near(), "書牆點書架：近看打開");
      const b0 = BOOKS[0], hl = history.length;
      cerT = 0; veilGoneT = 0;
      await run(`enter book${G ? " calm" : ""}`, () => tap(spine(b0.slug)), `#/shelf→#/shelf/${b0.slug}`, inDone(`#/shelf/${b0.slug}`));
      ok(sec, location.hash === `#/shelf/${b0.slug}` && svRoot()?.classList.contains("pl-bibliothek-sv") && !veil() && !leave() && !pl(), `點《${b0.title}》：網址、書頁 root（pl-bibliothek-sv）掛上、幕拿掉、宮殿不在 [${ef.subInfo().in?.how}]`);
      ok(sec, shownBook() === b0.title, `書頁畫面上是《${shownBook()}》`);
      await until(() => cerT, 3000);
      if (G) ok(sec, JSON.parse(localStorage.getItem("rm.serial.shelf"))[0].shown === true, "減少動態：沒有儀式動畫，直接收上（shown）");
      else ok(sec, cerT > 0 && veilGoneT > 0 && cerT >= veilGoneT, `儀式在幕拿掉之後才開始（幕拿掉 ${veilGoneT ? (veilGoneT % 1e5).toFixed(0) : "沒有"}、儀式 ${cerT ? (cerT % 1e5).toFixed(0) : "沒有"}）`);
      await sleep(G ? 600 : 3400);
      ok(sec, JSON.parse(localStorage.getItem("rm.serial.shelf"))[0].shown === true, "儀式走完：第一本記成開過（shown）");
      await shot(`${sec}_book0`);
      // 換本：往左＝下一本（還沒開過，也要有儀式）
      cerT = 0;
      await run(`flip book${G ? " calm" : ""}`, () => swipeX(true), `#/shelf/${b0.slug}→#/shelf/${BOOKS[1].slug}`, () => bookHash() === BOOKS[1].slug && svRoot() && shownBook() === BOOKS[1].title, { tail: 900 });
      ok(sec, bookHash() === BOOKS[1].slug && shownBook() === BOOKS[1].title && history.length === hl + 1, `往左換本：網址 ${location.hash}、畫面《${shownBook()}》、歷史 ${hl}→${history.length}（點書那一下 +1，換本不加）`);
      if (!G) ok(sec, await until(() => cerT, 2500), "換過去那本（沒開過）也有儀式");
      await sleep(G ? 500 : 3400);
      await shot(`${sec}_book1`);
      // 連滑兩下，間隔約 150 ms
      await swipeX(true); await sleep(150); await swipeX(true);
      await sleep(2500);
      const hb = bookHash();
      ok(sec, Boolean(hb) && shownBook() === titleOf(hb) && svRoot() && history.length === hl + 1, `連滑兩下（間隔 150 ms）：停在 ${location.hash}、畫面《${shownBook()}》對得上網址、歷史 ${history.length}`);
      const flipOk = await (async () => { const h0 = location.hash; await swipeX(false); await until(() => location.hash !== h0, 3000); await sleep(1200); return location.hash !== h0 && shownBook() === titleOf(bookHash()); })();
      ok(sec, flipOk, `連滑以後還翻得動（往右一本）：${location.hash}《${shownBook()}》`);
      await shot(`${sec}_book2`);
      const cur = bookHash();
      pullFirst = null;
      await run(`back book${G ? " calm" : ""}`, backBtn, `#/shelf/${cur}→#/shelf`, outDone, { dirn: "out" });
      ok(sec, location.hash === "#/shelf" && still("bibliothek.shelf") && !svRoot(), "返回鍵：回到書牆站、沒有幕／leave 層、不在移動中");
      ok(sec, closeOpen(), "書架仍是近看");
      if (G) ok(sec, ef.subInfo().out?.how === "cut" || !pullFirst, `減少動態：不拉回（${ef.subInfo().out?.how}）`);
      else ok(sec, ef.subInfo().out?.how === "zoom" && pulledBook() === cur, `縮回的是現在這一本：拉回 ${ef.subInfo().out?.how}，第一格中心落在 ${pulledBook()}，現在這本 ${cur}`);
      await far();
      if (!G) continue;
    }

    // ═══ b：讀中那本（卷末書籤）═══
    if (sec === "b") {
      ok("b", await near(), "近看打開");
      const face = [...document.querySelectorAll(".pl-bibliothek-tap.close a[href]")].find((a) => /正在讀/.test(a.getAttribute("aria-label") || ""));
      if (!ok("b", Boolean(face), "近看裡有讀中那本（封面朝外、aria 寫正在讀）")) { await far(); continue; }
      const slug = face.getAttribute("href").slice(8);
      await run("enter reading", () => tap(face), `#/shelf→#/shelf/${slug}`, inDone(`#/shelf/${slug}`));
      ok("b", Boolean(svRoot()?.querySelector(".pl-bibliothek-rd")) && shownBook() === readingTitle, `讀中那本：攤開的書（.pl-bibliothek-rd）、畫面《${shownBook()}》`);
      ok("b", await until(() => svRoot()?.querySelector(".pl-bibliothek-rd-flow[data-in]"), 6000), "那一回的正文抓進來了");
      ok("b", Boolean(svRoot()?.querySelector(".pl-bibliothek-fan")), `卷末書籤 ${svRoot()?.querySelectorAll(".pl-bibliothek-mk").length} 條`);
      await shot("b_reading");
      pullFirst = null;
      await run("back reading", swipeUp, `#/shelf/${slug}→#/shelf`, outDone, { dirn: "out" });
      ok("b", location.hash === "#/shelf" && still("bibliothek.shelf") && closeOpen(), "往上滑返回：書牆站、仍是近看、沒有幕／leave 層");
      ok("b", pulledBook() === slug, `縮回的是讀中那本（第一格中心落在 ${pulledBook()}）`);
      await far();
      continue;
    }

    // ═══ c：劃線本 ═══
    if (sec === "c" || sec === "g") {
      const G = sec === "g";
      const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
      await run(`enter marks${G ? " calm" : ""}`, () => tap(mk), "#/shelf→#/marks", inDone("#/marks"));
      ok(sec, location.hash === "#/marks" && svRoot()?.classList.contains("pl-bibliothek-nb") && !veil() && !pl(), `點劃線本：網址、劃線本 root 掛上、幕拿掉 [${ef.subInfo().in?.how}]`);
      const live = () => svRoot()?.querySelector("[data-live]")?.textContent || "";
      const toc = svRoot()?.querySelector(".pl-bibliothek-nb-row b")?.textContent || "";
      ok(sec, Boolean(toc) && !/^\d{4}-\d{2}-\d{2}\//.test(toc), `目錄第一列是題目「${toc}」不是原始 key；${live()}`);
      await run(`flip marks${G ? " calm" : ""}`, () => swipeX(true), "#/marks→#/marks", () => /^第 2 頁/.test(live()), { tail: 700 });
      ok(sec, /^第 2 頁/.test(live()) && location.hash === "#/marks", `翻一葉：${live()}`);
      await sleep(600);
      await swipeX(true); await until(() => /^第 3 頁/.test(live()), 3000); await sleep(800);
      const leafAt = live();
      const line = [...svRoot().querySelectorAll(".pl-bibliothek-lf:not([inert]) [data-mark]")][0];
      if (!ok(sec, Boolean(line), `${leafAt} 上有句子可點`)) continue;
      const key = line.getAttribute("href").slice(4);
      await tap(line);
      ok(sec, await until(() => location.hash === `#/a/${key}` && MAIN.querySelector("article, .article, [data-back]") && !svRoot(), 8000), `點一句進文章 ${location.hash}`);
      await sleep(1500);
      MAIN.querySelector("[data-back]")?.click();
      ok(sec, await until(() => location.hash === "#/marks" && svRoot(), 6000), `文章按返回：回到劃線本 ${location.hash}`);
      await sleep(1200);
      ok(sec, live() === leafAt, `回到劃線本落在「${live()}」（點進去前在「${leafAt}」）`);
      await shot(`${sec}_marks_back`);
      await run(`back marks${G ? " calm" : ""}`, backBtn, "#/marks→#/shelf", outDone, { dirn: "out" });
      ok(sec, location.hash === "#/shelf" && still("bibliothek.shelf") && !svRoot(), `劃線本按返回：書牆站、沒有幕／leave 層 [${ef.subInfo().out?.how}]`);
      continue;
    }

    // ═══ d：在書頁、劃線本按收藏 ═══
    if (sec === "d") {
      for (const which of ["book", "marks"]) {
        if (!(await toWall())) break;
        if (which === "book") { await near(); await tap(spine(BOOKS[2].slug)); await until(inDone(`#/shelf/${BOOKS[2].slug}`), 6000); }
        else { await tap(document.querySelector('.pl-bibliothek-tap a[data-do="marks"]')); await until(inDone("#/marks"), 6000); }
        await sleep(1200);
        const from = location.hash, path = [];
        const mo = new MutationObserver((ms) => { for (const m of ms) if (m.type === "attributes" && m.target.classList?.contains("pl")) { if (m.oldValue && path.at(-1) !== m.oldValue) path.push(m.oldValue); const a = m.target.dataset.at; if (a && path.at(-1) !== a) path.push(a); } });
        mo.observe(MAIN, { subtree: true, attributes: true, attributeFilter: ["data-at"], attributeOldValue: true });
        await run(`rush home from ${which}`, navSaved, `${from}→#/saved`, () => location.hash === "#/saved" && still("vorzimmer.axis"), { tail: 600, max: 12000 });
        mo.disconnect();
        ok("d", location.hash === "#/saved" && still("vorzimmer.axis") && path[0] === "bibliothek.shelf" && !svRoot(), `在${which === "book" ? "書頁" : "劃線本"}按收藏：經過 ${path.join(">")}，從書牆起、回到前廳、沒有幕／leave 層`);
      }
      continue;
    }

    // ═══ f：推近途中按收藏、按瀏覽器返回 ═══
    if (sec === "f") {
      const cases = [["marks", "saved", 200], ["book", "saved", 200], ["marks", "back", 200], ["book", "back", 200], ["book", "saved", "veil"], ["marks", "saved", "veil"]];
      for (const [which, how, when] of cases) {
        if (!(await toWall())) break;
        if (which === "book") await near();
        const before = location.hash; // 返回會退到的那一筆：走到書牆以前的
        const el = which === "book" ? spine(BOOKS[2].slug) : document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
        await tap(el);
        if (when === "veil") await until(() => veil(), 3000); else await sleep(when);
        if (how === "saved") navSaved(); else history.back();
        await sleep(400);
        const r = await until(() => !moving() && !veil() && !leave() && (ef.station(location.hash) ? at() === ef.station(location.hash) : Boolean(svRoot())), 12000);
        await sleep(1500);
        const tag = `${which === "book" ? "書" : "劃線本"}推近${when === "veil" ? "、幕剛上來" : ` ${when} ms`}按${how === "saved" ? "收藏" : "瀏覽器返回"}`;
        const settled = !moving() && !veil() && !leave();
        if (how === "saved") ok("f", r && settled && location.hash === "#/saved" && at() === "vorzimmer.axis" && !svRoot(), `${tag}：停在前廳 #/saved、沒有幕／leave 層、不在 .moving`);
        else ok("f", r && settled && (ef.station(location.hash) ? at() === ef.station(location.hash) : Boolean(svRoot())), `${tag}：網址 ${location.hash}（${before} 以前那一筆）、畫面對得上網址、沒有幕／leave 層、不在 .moving`);
        if (location.hash !== "#/shelf") { location.hash = "#/shelf"; }
      }
      continue;
    }

    // ═══ m：量測（給量測那位）═══
    if (sec === "m") {
      if (q.get("warm") === "img") { await Promise.all(["assets/shelf/leather.jpg", "assets/shelf/gen_grain.png", "assets/shelf/gen_wood.png"].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); })); log("warm img"); } // TEMP
      if (q.get("warm") === "font") { log(`fonts ${document.fonts.status} ${document.fonts.size}`); const t = BOOKS.map((b) => b.title + b.author).join("") + "第回讀畢於年月日早晨知更鳥晨間記事藏書接著讀"; await Promise.all(['700 20px "Noto Serif TC"', '400 20px "Noto Serif TC"', '600 20px "Noto Serif TC"', '500 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"'].map((f) => document.fonts.load(f, t + "Ex Libris MMXXV").catch(() => {}))); log(`warm font ${document.fonts.status}`); }
      if (q.get("warm") === "dom") { const sh = await import("../../assets/shelf.js"); const box = document.createElement("div"); box.style.cssText = "position:fixed;left:0;top:0;width:402px;height:702px;z-index:-1"; document.body.append(box); const row = sh.shelf().map((e, k) => ({ kind: "book", e, no: k + 1 })); const stop = sh.shelfBookView(box, { row, slug: BOOKS[2].slug, text: null }); for (let k = 0; k < 4; k++) await new Promise((r) => requestAnimationFrame(r)); stop(); box.remove(); log("warm dom"); }
      for (let i = 1; i <= N; i++) {
        seedShelf();
        const mk = document.querySelector('.pl-bibliothek-tap a[data-do="marks"]');
        await run(`enter marks ${i}`, () => tap(mk), "#/shelf→#/marks", inDone("#/marks"));
        await sleep(900);
        await run(`back marks ${i}`, backBtn, "#/marks→#/shelf", outDone, { dirn: "out" });
        await sleep(1200);
        await near();
        await run(`enter book ${i}`, () => tap(spine(BOOKS[2].slug)), `#/shelf→#/shelf/${BOOKS[2].slug}`, inDone(`#/shelf/${BOOKS[2].slug}`));
        await sleep(1500);
        await run(`flip book ${i}`, () => swipeX(false), `#/shelf/${BOOKS[2].slug}→#/shelf/${BOOKS[1].slug}`, () => bookHash() === BOOKS[1].slug && svRoot(), { tail: 900 });
        await sleep(3500);
        await run(`back book ${i}`, backBtn, `#/shelf/${BOOKS[1].slug}→#/shelf`, outDone, { dirn: "out" });
        await far();
        await toWall();
      }
      continue;
    }
  }
  post(`END ${out.join("\n")}\n斷言紅 ${fails} 條`);
})();
