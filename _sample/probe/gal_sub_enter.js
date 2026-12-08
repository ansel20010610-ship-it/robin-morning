// 二、4 長廊畫廊：點牆上一幅 → 引擎近看推近（enterSub 的 [zoom]）→ 單件作品子畫面 #/museum/<日期>（museum.js museumWorkView，左右拖動換件）
// → 返回（左下返回鍵／瀏覽器返回／往上滑）→ 房間擺好那一段牆、引擎縮回來（pullBack）。照 mz_sub_enter.js（音樂廳）的格式；用真的 PointerEvent＋click。
// ?go=gal_sub_enter&slot=<標籤>&t=<台北分鐘>[&n=1][&dir=<截圖夾>]      （一次一輪，輪數由 gal_sub_enter_run.py 重複叫）
// 路線（每輪 a、b、c 各一次）：
//   a 在 wall0 點最大那幅→推近→頁面到了→手指往左拖兩次換兩件（網址各換一次）→返回鍵→拉回（網址回 #/museum；牆那一段＝換到的那件看得到的那一段）
//   b 在 wall0 往左滑沿牆走到 wall2（galerieSec 2）→點那一段上最大的一幅→頁面→瀏覽器返回→拉回（galerieSec 2）
//   c 回 wall0 點第二大的一幅→頁面→往上滑返回→拉回（galerieSec 0）
// 每段一行（verify_room.py 第 8 項的格式）：
//   HH:MM:SS–HH:MM:SS <標籤>  [標記] start +Nms move nX fpsY maxGapZ slowW | all …  #/museum→#/museum/<d>  （沒做到：…）  到達 N ms
// 斷言一行「斷言 N 條：OK M｜紅 K」，紅的另列。停頓（>40 ms）與前面的事件另一行（LOG）。
// dir=<夾>：停格輪（不記格數：截圖會停 rAF）——推近停在 0／50／100%（暫停那一幅 layer 上的 WAAPI 動畫）截圖、頁面掛上第一格、到了以後、拉回 0／50／100%；
//   並量 100% 那一格幕上畫心框與頁面第一格畫心框的四角差。
// 播放列開著一律不量：每段量之前斷言 html 沒有 dock-on。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?", N = Math.max(1, Number(q.get("n") ?? 1)), dir = q.get("dir") || "";
  const ef = await import("../../assets/enfilade.js");
  const ENTRY = "galerie.wall0", HOME = "#/museum", SV = ".pl-galerie-sv", GV = "pl-galerie-sv";
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at, sec = () => Number(pl()?.dataset.galerieSec ?? -1);
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [], bad = [], oks = [], log = (s) => post("LOG " + s);
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const veil = () => document.querySelector("body > .pl-sv-veil"), leave = () => document.querySelector("body > .pl-sv-leave");
  let veilTook = 0; // 幕被子畫面接走（subview.js 標 data-sv="taken"）的時刻；引擎逾時自己拿掉不標
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains("pl-sv-veil")) new MutationObserver(() => { if (n.getAttribute("data-sv") === "taken" && !veilTook) { veilTook = performance.now(); ev("veil taken"); } }).observe(n, { attributes: true, attributeFilter: ["data-sv"] }); }).observe(document.body, { childList: true });
  const moving = () => Boolean(document.querySelector(".pl.moving"));
  const scene = () => `at ${at()} sec ${sec()} 網址 ${location.hash} .pl「${pl()?.className || "無"}」幕 ${veil() ? "有" : "無"} leave ${leave() ? "有" : "無"}`;
  const ok = (cond, what) => { if (cond) oks.push(what); else { const l = `斷言 紅 ${what}｜${scene()}`; bad.push(l); log(l); } return cond; };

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

  // ——— 手指（PointerEvent）———
  const pe = (el, type, x, y, id = 7) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: id, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const tap = async (el) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    pe(el, "pointerdown", x, y); await sleep(70); pe(el, "pointerup", x, y);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };
  const drag = async (x0, y0, x1, y1, ms = 300, steps = 16) => {
    const el = document.elementFromPoint(x0, y0) || document.body;
    pe(el, "pointerdown", x0, y0, 11);
    for (let k = 1; k <= steps; k++) { await sleep(ms / steps); pe(el, "pointermove", x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, 11); }
    pe(el, "pointerup", x1, y1, 11);
  };
  // 沿牆：在宮殿上合成 touchstart／touchend（rooms/galerie.js 聽這兩個；往左滑＝往深處）
  const swipe = (dx) => { const el = pl(), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
    const e2 = (type, cx) => { const e = new Event(type, { bubbles: true }); const t = [{ clientX: cx, clientY: y, identifier: 1 }]; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : t }); Object.defineProperty(e, "changedTouches", { value: t }); el.dispatchEvent(e); };
    e2("touchstart", x - dx / 2); setTimeout(() => e2("touchend", x + dx / 2), 120); };
  const settle = async (pred, maxMs = 25000) => { const t = performance.now(); while (performance.now() - t < maxMs) { await sleep(100); if (pred() && !document.querySelector(".pl.moving, .pl-walk")) return true; } return false; };
  const alongTo = async (to) => { // 不記格數的沿牆走（一、8 已量）
    let g = 0;
    while (sec() !== to && g++ < 4) { swipe(sec() < to ? -160 : 160); const s0 = sec(); await until(() => sec() !== s0 || moving(), 3000); await settle(() => sec() === s0 + (to > s0 ? 1 : -1) || sec() === to, 8000); await sleep(500); }
    await sleep(700);
    return sec() === to;
  };

  // ——— 量一段 ———
  const run = async (label, fn, pairFn, done, { tail = 900, max = 9000, dirn = "in" } = {}) => {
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
    out.push(`${c0}–${clock()} ${label.padEnd(26)} [${how}] start ${st} move ${window.__stat(t0, t1)} | all ${window.__stat(t0, t2 + 200)}  ${pairFn()}${okd ? "" : `  （沒做到：${scene()}）`}  到達 ${(t1 - t0).toFixed(0)} ms`);
    log(`${label} ${gaps(t0, t2 + 200, fresh ? inf : null)}${fresh && inf.keys != null ? `｜路上的關鍵格 ${inf.keys} 張` : ""}`);
    run.took = veilTook ? veilTook - t0 : 0; run.ms = t1 - t0; run.how = how;
    await sleep(400);
    return okd;
  };

  // ——— 房間與頁面 ———
  const taps = () => [...document.querySelectorAll(".pl-galerie-tap a[data-date]")];
  const area = (a) => { const r = a.getBoundingClientRect(); return r.width * r.height; };
  const bySize = () => taps().filter((a) => area(a) > 0).sort((a, b) => area(b) - area(a));
  const page = () => document.querySelector(`#main ${SV}`);
  const curDate = () => page()?.querySelector(`.${GV}-bay:not([inert])`)?.dataset.date || "";
  const pageUp = (d) => location.hash === `#/museum/${d}` && Boolean(page()) && curDate() === d && !veil();
  const backBtn = () => document.querySelector(`#main ${SV} [data-sv-back]`);
  const clean = () => !veil() && !leave() && !document.querySelector(".pl-walk") && !moving();
  const roomUp = (s) => location.hash === HOME && at() === ENTRY && !moving() && !veil() && !leave() && sec() === s && taps().length > 0;
  const tidy = (what) => ok(clean(), `${what}：幕、leave 層、.pl-walk、.pl.moving 都拿掉了`);
  const enter = async (label, a, tg) => { // 點一幅→推近→頁面
    const d = a.dataset.date, s0 = sec();
    const r = await run(`${label}${tg}`, () => tap(a), () => `${HOME}→#/museum/${d}`, () => pageUp(d));
    ok(r, `${label}：到了 #/museum/${d}（${location.hash}）`);
    ok(run.how === "zoom", `${label}：推近 how ${run.how}（要 zoom，sec ${s0}）`);
    ok(run.took > 0 && run.ms < 2300, `${label}：幕被子畫面接走（${run.took ? `+${run.took.toFixed(0)} ms` : "沒有"}），到達 ${run.ms.toFixed(0)} ms（引擎逾時 2500）`);
    ok(Boolean(page()?.classList.contains("pl-sv-root")), `${label}：子畫面 root 掛上（.pl-sv-root）`);
    ok(!veil(), `${label}：幕被拿掉`);
    await sleep(900); tidy(label);
    return r ? d : "";
  };
  const back = async (label, pairFn, how, wantSec, tg) => {
    const r = await run(`${label}${tg}`, () => (how === "btn" ? tap(backBtn()) : how === "up" ? drag(200, 560, 200, 330, 300) : history.back()), pairFn, () => roomUp(wantSec), { dirn: "out", tail: 1100 });
    const inf = ef.subInfo().out;
    ok(r, `${label}：回到 ${location.hash}、sec ${sec()}（要 ${wantSec}）、at ${at()}`);
    ok(sec() === wantSec, `${label}：root.dataset.galerieSec ＝ ${sec()}（要 ${wantSec}）`);
    ok(Boolean(inf) && ["2d", "zoom"].includes(inf.how), `${label}：拉回 how ${inf?.how}（sec 0 的層是 .pl-st＝2d，其他段 .pl-galerie-side＝zoom；none 是沒縮、只淡掉）`);
    ok(!page(), `${label}：頁面 root 拿掉了`);
    await sleep(300); tidy(label);
    return r;
  };

  // ——— 先到 wall0 ———
  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; for (let n = 0; n < 30 && !at(); n++) await sleep(300); }
  await sleep(2000);
  ef.walkTo(ENTRY);
  const arrived = await settle(() => at() === ENTRY, 60000);
  await sleep(3500); // 第一次到：新到的那一件掛上鉤（arrive）
  if (location.hash !== HOME) { location.hash = HOME; await sleep(1500); await settle(() => at() === ENTRY, 15000); await sleep(1500); } // 走路不改網址；真人是從 #/museum 進來的，網址要對，返回才回得到 #/museum
  log(`gal_sub_enter slot ${slotLabel} t ${q.get("t")} n ${N}｜到了 wall0：${arrived} at=${at()} sec=${sec()} 網址 ${location.hash}｜熱區 ${taps().length}｜gl ${JSON.stringify(ef.glInfo().gpu)}｜reduce=${matchMedia("(prefers-reduced-motion: reduce)").matches}`);
  if (!arrived || taps().length < 3) { post(`END gal_sub_enter：沒走到 wall0 或牆上沒作品（${scene()}）`); return; }
  ok(sec() === 0, "一開始在 wall0 sec 0");

  // ——— 停格輪 ———
  if (dir) {
    let HOLDING = false; const st0 = window.setTimeout; // 引擎等動畫的兜底計時（zoomMs+300、pullMs+300）：停格時拉長，不然截圖還沒拍完就被引擎收掉
    window.setTimeout = (f, ms, ...r) => st0(f, HOLDING && (ms === 900 || ms === 950) ? 9000 : ms, ...r);
    const grabAt = async (name) => { await sleep(160); await grab(`${dir}/${slotLabel}_${name}.png`); };
    const pic = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const veilSpan = (d) => { for (const v of document.querySelectorAll("body > .pl-sv-veil")) for (const el of v.querySelectorAll(`.pl-galerie-w[data-date="${CSS.escape(d)}"] .pl-galerie-p > span`)) { const r = el.getBoundingClientRect(); if (r.width > 2 && getComputedStyle(el).visibility !== "hidden") return el; } return null; };
    const pageSpan = () => { const bay = page()?.querySelector(`.${GV}-bay:not([inert])`), P = bay?.__pic, art = bay?.querySelector(`.${GV}-art`); if (!P || !art) return null; const ar = art.getBoundingClientRect(), fw = parseFloat(art.style.width) || ar.width, s = ar.width / fw; return [ar.left + (P.x - P.fx) * s, ar.top + (P.y - P.fy) * s, ar.left + (P.x - P.fx + P.w) * s, ar.top + (P.y - P.fy + P.h) * s]; };
    const hold = (el, dur) => { const a = el.getAnimations().find((x) => x.effect?.getTiming().duration === dur && String(x.effect.getKeyframes()[0]?.transform || "").includes("scale")); return a || null; };
    const nm = (u) => `u${String(Math.round(u * 100)).padStart(3, "0")}`;
    await grab(`${dir}/${slotLabel}_station.png`);
    const a0 = bySize()[0], d = a0.dataset.date;
    for (const u of [0, 0.5, 1]) {
      HOLDING = true;
      const layer = document.querySelector(".pl-st"), a = bySize().find((x) => x.dataset.date === d) || bySize()[0];
      await tap(a);
      const an = hold(layer, 600);
      if (!an) { ok(false, `停格 push ${u}：找不到推近的動畫`); HOLDING = false; break; }
      an.pause(); an.currentTime = u * 600;
      await grabAt(`push_${nm(u)}`);
      const sp = veilSpan(d), vs = pic(layer.querySelector(`.pl-galerie-w[data-date="${CSS.escape(d)}"] .pl-galerie-p > span`));
      log(`holdPush ${u} 畫心框（幕/站上）${vs.map((v) => v.toFixed(1)).join(",")}｜transform ${getComputedStyle(layer).transform}｜hash ${location.hash}`);
      let mount = null;
      if (u === 1) {
        new MutationObserver((ms, mo) => { if (!page()) return; mo.disconnect(); requestAnimationFrame(() => { const vsp = veilSpan(d); mount = { veil: vsp ? pic(vsp) : null, page: pageSpan(), t: performance.now() }; grab(`${dir}/${slotLabel}_page_first.png`); }); }).observe(document.getElementById("main"), { childList: true, subtree: true });
      }
      HOLDING = false;
      an.finish();
      await until(() => pageUp(d), 6000);
      if (u === 1) {
        await sleep(600);
        log(`頁面第一格 畫心（幕上）${mount?.veil?.map((v) => v.toFixed(1)).join(",") || "無"}｜（頁面）${mount?.page?.map((v) => v.toFixed(1)).join(",") || "無"}｜推近 100% 時站上畫心 ${vs.map((v) => v.toFixed(1)).join(",")}`);
        if (mount?.page) { const ref = vs, pg = mount.page; out.push(`畫心框四角差（頁面第一格 − 推近 100% 那一格；px，左上x,左上y,右下x,右下y）：${pg.map((v, i) => (v - ref[i]).toFixed(2)).join(", ")}｜幕上（掛上那一格）− 推近 100%：${mount.veil ? mount.veil.map((v, i) => (v - ref[i]).toFixed(2)).join(", ") : "無幕"}｜頁面 − 幕上：${mount.veil ? pg.map((v, i) => (v - mount.veil[i]).toFixed(2)).join(", ") : "無幕"}`); }
        else out.push("畫心框四角差：沒量到（頁面或幕不在掛上那一格）");
      }
      await until(() => pageUp(d) && !veil(), 6000); await sleep(1500);
      if (u === 1) await grab(`${dir}/${slotLabel}_page_arrived.png`);
      // 拉回：停在 u
      HOLDING = true;
      tap(backBtn());
      const t0 = performance.now(); let pa = null;
      while (performance.now() - t0 < 6000 && !pa) { await sleep(8); for (const e of document.querySelectorAll(".pl-st, .pl-galerie-side")) { pa = hold(e, 650); if (pa) break; } }
      if (!pa) { ok(false, `停格 pull ${u}：找不到拉回的動畫`); HOLDING = false; break; }
      pa.pause(); pa.currentTime = u * 650;
      await grabAt(`pull_${nm(u)}`);
      const tl = pa.effect.target;
      log(`holdPull ${u} layer ${tl.className} transform ${getComputedStyle(tl).transform}｜hash ${location.hash}`);
      HOLDING = false;
      pa.finish();
      await settle(() => roomUp(0), 10000); await sleep(1500);
    }
    window.setTimeout = st0;
    ok(true, "停格輪走完");
    post(`END ${out.join("\n")}\n斷言 ${oks.length + bad.length} 條：OK ${oks.length}｜紅 ${bad.length}${bad.length ? "\n" + bad.join("\n") : ""}`);
    return;
  }

  // ——— 量 ———
  for (let i = 1; i <= N; i++) {
    const tg = N === 1 ? "" : ` ${i}`;
    if (!(await settle(() => roomUp(0), 15000))) { ok(false, `第 ${i} 輪開頭不在 wall0 sec 0`); break; }
    await sleep(1200);
    // a：最大一幅→換兩件→返回鍵
    {
      const a = bySize()[0];
      const d = await enter("a enter", a, tg);
      if (d) {
        const seq = [d];
        for (const n of [1, 2]) {
          const from = seq[seq.length - 1];
          let to = "";
          await run(`a flip fwd ${n}${tg}`, () => drag(330, 440, 70, 446, 300), () => `#/museum/${from}→#/museum/${to || "?"}`, () => { const m = location.hash.match(/^#\/museum\/(\d{4}-\d\d-\d\d)$/); if (m && m[1] !== from && curDate() === m[1]) { to = m[1]; return true; } return false; }, { tail: 600, max: 4000 });
          out[out.length - 1] = out[out.length - 1].replace("→#/museum/?", "→#/museum/" + to);
          ok(Boolean(to) && to !== from, `a 第 ${n} 次拖動：網址 #/museum/${from} → #/museum/${to || "沒換"}`);
          if (to) seq.push(to);
          await sleep(500);
        }
        const last = seq[seq.length - 1];
        ok(seq.length === 3 && new Set(seq).size === 3, `a 換了兩件：${seq.join(" → ")}`);
        const wantSec = (() => { // 牆上哪一段看得到換到的那件：回來以後看熱區（在 back 之後才知道），這裡先給 0，back 完再核
          return 0; })();
        void wantSec;
        // 返回鍵：回到哪一段由房間決定（換到的那件在原本那段看得到就在原段，否則換到它看得到的那段）→ 先不指定，回來後核
        const r = await run(`a back btn${tg}`, () => tap(backBtn()), () => `#/museum/${last}→${HOME}`, () => location.hash === HOME && at() === ENTRY && !moving() && !veil() && !leave() && taps().length > 0, { dirn: "out", tail: 1100 });
        const inf = ef.subInfo().out, hasTap = taps().some((x) => x.dataset.date === last);
        ok(r, `a back btn：回到 ${location.hash}、at ${at()}`);
        ok(sec() === 0 ? true : hasTap, `a back btn：root.dataset.galerieSec ＝ ${sec()}；換到的那件（${last}）${hasTap ? "在這一段熱區裡" : "不在這一段熱區裡（也不是 sec 0）"}`);
        log(`a back：sec ${sec()}｜拉回 how ${inf?.how}｜換到的 ${last} 在熱區 ${hasTap}`);
        ok(!page(), "a back btn：頁面 root 拿掉了"); await sleep(300); tidy("a back btn");
        if (sec() !== 0) await alongTo(0);
      }
    }
    await sleep(1200);
    // b：沿牆到 wall2→點一幅→瀏覽器返回
    {
      const okAlong = await alongTo(2);
      ok(okAlong, `b 沿牆走到 sec 2（${sec()}）`);
      if (okAlong) {
        const a = bySize()[0];
        if (!a) ok(false, "b sec 2 沒有熱區");
        else {
          const d = await enter("b enter", a, tg);
          if (d) await back("b back browser", () => `#/museum/${d}→${HOME}`, "browser", 2, tg);
        }
      }
      if (sec() !== 0) await alongTo(0);
    }
    await sleep(1200);
    // c：第二大一幅→往上滑返回
    {
      const l = bySize(), a = l[1] || l[0];
      const d = await enter("c enter", a, tg);
      if (d) await back("c back swipe", () => `#/museum/${d}→${HOME}`, "up", 0, tg);
    }
    await sleep(1200);
  }
  post(`END ${out.join("\n")}\n斷言 ${oks.length + bad.length} 條：OK ${oks.length}｜紅 ${bad.length}${bad.length ? "\n" + bad.join("\n") : ""}\nOK 的：${oks.join("；")}`);
})();
