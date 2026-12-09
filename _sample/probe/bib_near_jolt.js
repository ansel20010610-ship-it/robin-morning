// 二、1 書房近看晃：量「書牆點書架 → 房間自己的近看放大」（bibliothek.js near(true)）中途會不會晃。只量，不改引擎。
// ?go=bib_near_jolt&slot=<標籤>&t=<台北分鐘>&flow=<a|b|c|d1|d2>[&n=3][&shots=1][&dir=<截圖夾>]&h=<起點，a/b/d2 用 saved/bibliothek，c 用 shelf>
//  a  門檻→轉身到書牆，轉完 350～600 ms 內點書架（每輪 350／450／600 輪流）
//  b  同 a，轉完等 6 秒再點
//  c  冷開 #/shelf，等 6 秒再點（網址一開始就是 #/shelf；一次載入一輪，n 輪靠外面重跑）
//  d1 近看→退回（.pl-bibliothek-away）→等 1 秒→再近看（量第二次）
//  d2 書牆→轉回門檻→再轉回書牆→350～600 ms 內點
// 每輪：從點下去起 1100 ms，每個 rAF 記 時間／間隔／.pl-st 放大倍數／近看層不透明度／root.moving／GPU views；
// 另記 resource 新抓的 push/depth 檔、longtask（WebKit 沒有就寫不支援）。shots=1：每一種 9 個時間點各走一輪，
// 到時間就把所有動畫 pause（記 currentTime）再 GRAB，檔名 <slot>_<flow>_<ms>.png。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slot = q.get("slot") || "?", flow = q.get("flow") || "a", N = Math.max(1, Number(q.get("n") || 3)), dir = q.get("dir") || "", shots = q.get("shots") === "1";
  const BOOKS = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: false },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: false },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  if (!localStorage.getItem("rm.serial.shelf") || !localStorage.getItem("rm.marks")) {
    localStorage.setItem("rm.serial.shelf", JSON.stringify(BOOKS));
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
  const moving = () => Boolean(document.querySelector(".pl.moving"));
  const veil = () => document.querySelector("body > .pl-sv-veil"), leave = () => document.querySelector("body > .pl-sv-leave");
  const still = (id) => at() === id && !moving() && !veil() && !leave();
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const out = [], line = (s) => { out.push(s); post("LOG " + s); };
  window.__efMinutes = Number(q.get("t") || 720); document.dispatchEvent(new Event("visibilitychange"));

  // 長任務、新抓的資源
  const LT = []; let ltOK = false;
  try { if ((PerformanceObserver.supportedEntryTypes || []).includes("longtask")) { new PerformanceObserver((l) => { for (const e of l.getEntries()) LT.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: false }); ltOK = true; } } catch {}
  line(`longtask ${ltOK ? "支援" : "不支援（WebKit）"}｜VT ${Boolean(document.startViewTransition)}｜起點 ${location.hash}｜at ${at()}`);
  const stNow = () => { const s = [...document.querySelectorAll(".pl .pl-st")]; return s.find((x) => x.dataset.id === at()) || s[0] || null; };
  const scaleOf = (el) => { try { const m = new DOMMatrix(getComputedStyle(el).transform); return m.a; } catch { return NaN; } };
  const views = () => { try { return ef.glInfo().gpu.views ?? -1; } catch { return -1; } };
  const resNew = (t0) => performance.getEntriesByType("resource").filter((e) => e.startTime >= t0).map((e) => e.name.replace(/^.*\/assets\//, "").slice(0, 60));

  const tap = async (el) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 })); };
  const closeA = () => document.querySelector('.pl-bibliothek-tap a[data-do="close"]');
  const nearOpen = () => { const z = document.querySelector(".pl-bibliothek-zoom"); return Boolean(z) && getComputedStyle(z).opacity === "1" && !z.style.transform && Boolean(document.querySelector(".pl-bibliothek-tap.pl-bibliothek-close:not([hidden])")); };
  const far = async () => { document.querySelector(".pl-bibliothek-away")?.click(); await until(() => !moving() && !document.querySelector(".pl-bibliothek-tap.pl-bibliothek-close:not([hidden])"), 4000); await sleep(800); };
  const toShelfWait = async (hash) => { location.hash = hash; return until(() => still(hash === "#/shelf" ? "bibliothek.shelf" : "bibliothek.axis") && (hash !== "#/shelf" || closeA()), 15000); };

  // 一輪：點下去，錄 1100 ms 的每個 rAF
  const measure = async (label, waitMs) => {
    const a = closeA(); if (!a) { line(`${label} 沒有近看的點（${at()}）`); return null; }
    const FR = [], v0 = views(), t0 = performance.now(), ltN = LT.length, k0 = ef.glInfo().gpu.keys?.length ?? -1;
    let run = true;
    const tick = () => { if (!run) return; const t = performance.now(), s = stNow(), z = document.querySelector(".pl-bibliothek-zoom"); const r = s?.getBoundingClientRect();
      FR.push({ t: t - t0, s: s ? scaleOf(s) : NaN, op: z ? Number(getComputedStyle(z).opacity) : -1, mv: moving() ? 1 : 0, v: views(), l: r ? r.left : NaN, tp: r ? r.top : NaN, w: r ? r.width : NaN }); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    await tap(a);
    await sleep(1100); run = false; await sleep(40);
    const res = resNew(t0), lts = LT.slice(ltN).map(([s, d]) => `${(s - t0).toFixed(0)}+${d.toFixed(0)}`);
    let maxGap = 0, gaps50 = 0, back = 0, backAt = "", sMax = 1; const gl = [];
    for (let i = 1; i < FR.length; i++) { const g = FR[i].t - FR[i - 1].t; if (g > maxGap) maxGap = g; if (g > 50) { gaps50++; gl.push(`${FR[i - 1].t.toFixed(0)}→${FR[i].t.toFixed(0)}(${g.toFixed(0)})`); }
      if (FR[i].s < FR[i - 1].s - 1e-4) { back++; backAt += `${FR[i].t.toFixed(0)}:${FR[i - 1].s.toFixed(4)}→${FR[i].s.toFixed(4)} `; } sMax = Math.max(sMax, FR[i].s); }
    // 位置倒退（left/top 一格比前一格往回超過 0.6 px，而 scale 沒有倒退）
    let rb = 0; for (let i = 1; i < FR.length; i++) if (FR[i].s >= FR[i - 1].s - 1e-4 && (FR[i].l > FR[i - 1].l + 0.6 || FR[i].tp > FR[i - 1].tp + 0.6)) rb++;
    const first = FR.findIndex((f) => f.mv === 1), mvEnd = FR.length - 1 - [...FR].reverse().findIndex((f) => f.mv === 1);
    const vs = [...new Set(FR.map((f) => f.v))].join(",");
    line(`## ${label}${FR.length < 55 ? "【無效：rAF 被停，格數不足】" : ""}｜可見 ${document.visibilityState}｜等 ${waitMs} ms 後點｜格 ${FR.length}｜maxGap ${maxGap.toFixed(1)} ms｜>50ms ${gaps50} ${gl.join(" ")}｜scale 終 ${FR.at(-1)?.s.toFixed(3)} 最大 ${sMax.toFixed(3)} 倒退 ${back} ${backAt}｜位置往回 ${rb} 格｜moving 起 ${first >= 0 ? FR[first].t.toFixed(0) : "沒有"} 止 ${first >= 0 ? FR[mvEnd].t.toFixed(0) : "-"} ms｜GPU views ${vs}（前 ${v0}、keys ${k0}→${ef.glInfo().gpu.keys?.length ?? -1}）｜新抓 ${res.length} 個 ${res.slice(0, 6).join(" , ")}｜longtask ${ltOK ? (lts.join(" ") || "無") : "不支援"}`);
    line(`   逐格 t:scale:op:moving ${FR.map((f) => `${f.t.toFixed(0)}:${f.s.toFixed(3)}:${f.op.toFixed(2)}:${f.mv}`).join(" ")}`);
    return { maxGap, gaps50, back, rb };
  };

  // 停格：點下去後 ms 到就 pause 所有動畫、記 currentTime、GRAB，然後把這輪收掉
  const TS = [0, 120, 240, 360, 450, 500, 560, 620, 720];
  const grabAt = async (label, ms) => {
    const a = closeA(); if (!a) return;
    const t0 = performance.now(); await tap(a);
    const w = ms - (performance.now() - t0); if (w > 0) await sleep(w);
    const anims = document.getAnimations(), tt = performance.now() - t0, s = stNow(), z = document.querySelector(".pl-bibliothek-zoom");
    anims.forEach((x) => { try { x.pause(); } catch {} });
    const info = `${label} @${ms}（實際 ${tt.toFixed(0)} ms）scale ${s ? scaleOf(s).toFixed(4) : "?"} op ${z ? getComputedStyle(z).opacity : "?"} anims ${anims.map((x) => `${Math.round(x.currentTime)}`).join("/")}`;
    await grab(`${dir}/${slot}_${label}_${String(ms).padStart(3, "0")}.png`);
    line("GRAB " + info);
    anims.forEach((x) => { try { x.cancel(); } catch {} });
    await sleep(900);
  };

  const prep = {
    // 回到「站定、ready() 備完」的書牆
    async wall() { if (at() !== "bibliothek.shelf" || moving()) await toShelfWait("#/shelf"); if (zoomedNow()) await far(); await sleep(6000); },
  };
  const zoomedNow = () => Boolean(document.querySelector(".pl-bibliothek-tap.pl-bibliothek-close:not([hidden])"));
  // 轉身一輪（從門檻）：回到門檻、等 6 秒備完，再轉到書牆；回傳「轉完」那一刻
  const turnRound = async (extra) => {
    if (zoomedNow()) { await far(); }
    if (at() !== "bibliothek.axis") { await toShelfWait("#/saved/bibliothek"); }
    await sleep(6000);
    if (extra === "d2") { await toShelfWait("#/shelf"); await sleep(1500); await toShelfWait("#/saved/bibliothek"); await sleep(1500); }
    location.hash = "#/shelf";
    await until(() => still("bibliothek.shelf") && closeA(), 15000);
  };
  const DELAYS = [450, 350, 600, 400, 520, 580, 380, 500, 560, 360];

  line(`# bib_near_jolt｜flow ${flow}｜n ${N}｜shots ${shots}｜slot ${slot} t ${window.__efMinutes}`);
  await sleep(1500);
  if (flow === "c") {
    if (!(await until(() => still("bibliothek.shelf") && closeA(), 20000))) line(`c 冷開沒到書牆 at ${at()} ${location.hash}`);
    await sleep(6000);
    if (!shots) await measure("c 冷開等6秒", 6000);
    else { for (const ms of TS) { await prep.wall(); await grabAt("c", ms); } }
  } else if (!shots) {
    for (let i = 0; i < N; i++) {
      if (flow === "a" || flow === "d2") {
        await turnRound(flow);
        const d = DELAYS[i % DELAYS.length]; await sleep(d);
        await measure(`${flow} 第${i + 1}輪${flow === "d2" ? "（書牆→門檻→書牆）" : "（門檻→書牆）"}`, d);
      } else if (flow === "b") {
        await turnRound("b"); await sleep(6000);
        await measure(`b 第${i + 1}輪`, 6000);
      } else if (flow === "d1") {
        await prep.wall(); await measure(`d1 第${i + 1}輪 第一次近看`, 6000);
        await far(); await sleep(1000);
        await measure(`d1 第${i + 1}輪 退回後再近看`, 1000);
      }
    }
  } else {
    for (const ms of TS) {
      if (flow === "a" || flow === "d2") { await turnRound(flow); await sleep(450); await grabAt(flow, ms); }
      else if (flow === "b") { await turnRound("b"); await sleep(6000); await grabAt("b", ms); }
      else if (flow === "d1") { await prep.wall(); await tap(closeA()); await sleep(1600); await far(); await sleep(1000); await grabAt("d1", ms); }
    }
  }
  post(`END ${out.join("\n")}`);
})();
