// 一、7：新郵票冊頁（#/stamps/album）與單張郵票頁（#/stamp/<日期>）的開頁、翻頁、點郵票、返回，用真的事件走（12-07 驗收）。
// room_walk.js 的「翻看」送的是合成 touch 事件，冊頁的掀頁聽的是 pointer 事件，所以它量到的是一張沒動的頁；這支改用 PointerEvent
// 掀頁，並斷言頁真的換了、網址真的換了。沒換就在行尾寫「（沒…）」，數字照印但不能算數。
// go=stamp_tap&slot=<noon|night>&t=<台北分鐘>[&n=2]
// 每段一行（verify_room.py 第 8 項的格式，行尾「#/網址→#/網址」）：
//   open        #/stamps→#/stamps/album        點宮殿郵票冊站上的冊子（.pl-muenzkabinett-tap a 的 click：推近、換頁）
//   flip fwd    #/stamps/album→#/stamps/album  手指由右往左掀一頁（pointerdown／move×16／up），斷言最上面那頁的 data-p 加 1
//   flip back   #/stamps/album→#/stamps/album  由左往右掀回來，斷言回到原頁
//   tap stamp   #/stamps/album→#/stamp/<日期>   真點這一頁一張郵票（pointerdown／up＋click），斷言網址換到那張
//   stamp back  #/stamp/<日期>→#/stamps/album   按單張頁的返回鍵，斷言回到冊頁
//   close       #/stamps/album→#/stamps        手指往上滑（走路規格第二節：往上滑返回），斷言回到郵票冊站
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const slotLabel = q.get("slot") || "?", N = Math.max(1, Number(q.get("n") || 2));
  const ef = await import("../../assets/enfilade.js");
  const ALB = "pl-muenzkabinett-alb";
  const at = () => document.querySelector(".pl")?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [];
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const leafP = () => document.querySelector(`.${ALB}-leaf[aria-hidden="false"]`)?.dataset.p;
  const albumUp = () => location.hash === "#/stamps/album" && leafP() !== undefined;
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  post(`LOG stamp_tap slot ${slotLabel} t ${q.get("t")} n ${N}｜gl ${JSON.stringify(ef.glInfo().gpu)}`);

  // ——— 手指：PointerEvent 從手指下的元素冒泡（冊頁的 root 收 pointerdown／move／up）———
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

  // ——— 量一段：fn 觸發，done() 為真＋再等 tail 毫秒才收；沒做到就在行尾記下 ———
  const run = async (label, fn, pair, done, { tail = 900, max = 8000 } = {}) => {
    const c0 = clock(), t0 = performance.now();
    await fn();
    const ok = await until(done, max);
    const t1 = performance.now();
    await sleep(tail);
    const t2 = performance.now();
    await sleep(250); // all 的窗口多算 200 ms，這 200 ms 的格要先錄到（同 room_walk.js）
    out.push(`${c0}–${clock()} ${label.padEnd(30)} [none] start +0ms move ${window.__stat(t0, t2)} | all ${window.__stat(t0, t2 + 200)}  ${pair}${ok ? "" : "  （沒做到：" + pair + "，停在 " + location.hash + " 頁 " + leafP() + "｜" + scene() + "）"}  到達 ${(t1 - t0).toFixed(0)} ms`);
    await sleep(400);
    return ok;
  };

  // ——— 先到郵票冊站 ———
  await sleep(1500);
  if (location.hash !== "#/stamps") location.hash = "#/stamps";
  const scene = () => { const p = document.querySelector(".pl"), n = performance.now(); return `最近 2 秒 ${window.__stat(n - 2000, n)}｜可見 ${document.visibilityState}｜.pl class「${p?.className}」 .pl-walk ${[...document.querySelectorAll(".pl-walk")].map((w) => `「${w.className}」vis ${getComputedStyle(w).visibility} op ${getComputedStyle(w).opacity}`).join("、") || "無"}`; };
  if (!(await until(() => still("muenzkabinett.album"), 25000))) { post(`END stamp_tap: 沒走到 muenzkabinett.album（在 ${at()}，網址 ${location.hash}）｜${scene()}`); return; }
  await sleep(2500);

  for (let i = 1; i <= N; i++) {
    const tg = N === 1 ? "" : ` ${i}`;
    if (!(await until(() => still("muenzkabinett.album"), 15000))) { out.push(`紅 第 ${i} 輪開頭不在郵票冊站（在 ${at()}，網址 ${location.hash}）`); break; }
    await sleep(1500);
    const a = document.querySelector('.pl-muenzkabinett-tap a[href="#/stamps/album"]');
    if (!a) { out.push(`紅 郵票冊站上找不到冊子的連結（.pl-muenzkabinett-tap a）`); break; }
    await run(`open album${tg}`, () => tap(a), "#/stamps→#/stamps/album", albumUp, { tail: 1200 });
    await sleep(1200); // 冊頁圖解碼、兩旁的頁做好
    const p0 = Number(leafP());
    await run(`flip fwd${tg}`, () => drag(330, 430, 70, 436), "#/stamps/album→#/stamps/album", () => Number(leafP()) === p0 + 1 && !document.querySelector(`.${ALB}-ghost`), { tail: 600 });
    await sleep(600);
    await run(`flip back${tg}`, () => drag(70, 430, 330, 436), "#/stamps/album→#/stamps/album", () => Number(leafP()) === p0, { tail: 600 });
    await sleep(800);
    // 最新那頁（這個月）在探針的假資料裡可能還沒有集到的郵票（pl_probe.js 只標到 11-29）：往前掀到有郵票的那一頁（每掀一頁也記一行）
    const stampHere = () => document.querySelector(`.${ALB}-leaf[aria-hidden="false"] a.stamp[href^="#/stamp/"]`);
    for (let k = 0; k < 6 && !stampHere(); k++) {
      const pk = Number(leafP());
      await run(`flip fwd (找郵票)${tg}`, () => drag(330, 430, 70, 436), "#/stamps/album→#/stamps/album", () => Number(leafP()) === pk + 1 && !document.querySelector(`.${ALB}-ghost`), { tail: 600 });
      await sleep(900);
    }
    const st = stampHere();
    if (!st) { out.push(`紅 掀到第 ${leafP()} 頁還沒有可點的郵票（a.stamp[href^="#/stamp/"]）`); break; }
    const href = st.getAttribute("href");
    await run(`tap stamp${tg}`, () => tap(st), `#/stamps/album→${href}`, () => location.hash === href, { tail: 1300 });
    await sleep(800);
    const bk = document.querySelector('[data-back][href="#/stamps/album"]');
    if (!bk) { out.push(`紅 單張頁沒有返回鍵（[data-back][href="#/stamps/album"]）`); break; }
    await run(`stamp back${tg}`, () => tap(bk), `${href}→#/stamps/album`, () => albumUp(), { tail: 1000 });
    await sleep(800);
    await run(`close album${tg}`, () => drag(201, 560, 205, 380, 260, 12), "#/stamps/album→#/stamps", () => still("muenzkabinett.album") && location.hash === "#/stamps", { tail: 900 });
    await sleep(1000);
  }
  if (at() && at() !== "vorzimmer.axis") { location.hash = "#/saved"; await sleep(1500); }
  post(`END ${out.join("\n")}`);
})();
