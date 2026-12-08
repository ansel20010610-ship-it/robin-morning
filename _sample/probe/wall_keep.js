// 一、8 複核修正第 2 條：站在長廊北牆 wall0，ready() 把所有 wall: 開頭的沿牆備圖都留著（連前一個時段的）。
// ?go=wall_keep
//  1. 正午（關鍵時刻，混合比 0）走到 wall0，左滑走完 0→1→2→3→2→1→0：沿牆三段正午的圖上 GPU。
//  2. 對照（同一個時段）：document.hidden 假裝成 true（App 在背景），轉回門檻、馬上再轉回 wall0（門檻的 ready 沒跑；到 wall0 時 ready() 只記 held，
//     房間的 alongReady 也不跑）；回前景＋visibilitychange → vis() 叫 ready(wall0)。不滑，等它做完，記 GPU 上的 wall:。
//  3. 跨時段：同 2，但在背景時把宮殿時鐘撥到黃昏（日落前 30 分）；回前景＋visibilitychange → paint 換時段、ready(wall0)。不滑，記 wall:。
// 輸出：LOG K <階段>｜mix <這時的時段>｜wall: <key 們>｜rigs <總數>（各時段幾個）｜gpu views <數>
(async () => {
  const { post, sleep } = window.__probe;
  const ef = await import("../../assets/enfilade.js"), Wt = await import("../../assets/wetter.js");
  const pl = () => document.querySelector(".pl"), at = () => pl()?.dataset.at, sec = () => Number(pl()?.dataset.galerieSec ?? -1);
  const hm = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const { rise, set } = Wt.sunTimes();
  let R = hm(rise), S = hm(set);
  if (!(R + 240 < S)) [R, S] = [370, 1040];
  const NOON = Math.ceil((R + S) / 2), GOLD = S - 30;
  const log = (s) => post("LOG " + s);
  const settle = async (pred, maxMs = 25000) => { const t = performance.now(); while (performance.now() - t < maxMs) { await sleep(100); if (pred() && !document.querySelector(".pl.moving, .pl-walk")) return true; } return false; };
  const swipe = (dx) => { const el = pl(), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
    const ev = (type, cx) => { const e = new Event(type, { bubbles: true }); const t = [{ clientX: cx, clientY: y, identifier: 1 }]; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : t }); Object.defineProperty(e, "changedTouches", { value: t }); el.dispatchEvent(e); };
    ev("touchstart", x - dx / 2); setTimeout(() => ev("touchend", x + dx / 2), 120); };
  const hide = (v) => { if (v) Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); else delete document.hidden; };
  // GPU 上的備圖停下來不再變（ready 的工作做完）：1.5 秒沒變，最多等 20 秒
  const quiet = async () => { let s = "", t = performance.now(), same = performance.now(); while (performance.now() - t < 20000) { await sleep(250); const k = JSON.stringify(ef.glInfo().rigs); if (k !== s) { s = k; same = performance.now(); } else if (performance.now() - same > 1500) return; } };
  const slotOf = (k) => (k.split("|")[1] || "?").split("/")[0];
  const report = (tag) => {
    const g = ef.glInfo(), by = {};
    for (const k of g.rigs) by[slotOf(k)] = (by[slotOf(k)] || 0) + 1;
    log(`K ${tag}｜mix ${window.__efMinutes === GOLD ? "golden" : "noon"}（分鐘 ${window.__efMinutes}）at=${at()} sec=${sec()}｜wall: ${JSON.stringify(g.rigs.filter((k) => k.startsWith("wall:")))}｜rigs ${g.rigs.length} ${JSON.stringify(by)}｜gpu views ${g.gpu?.views}`);
  };
  // 背景裡轉回門檻、馬上轉回 wall0（第二個 walkTo 排在第一個後面，到門檻那一刻接著走：門檻的 ready 不跑）
  const roundTrip = async (tag, minutes) => {
    hide(true);
    ef.walkTo("galerie.axis"); await sleep(30); ef.walkTo("galerie.wall0");
    const ok = await settle(() => at() === "galerie.wall0");
    await sleep(1200); // ready() 在到站 0.3 秒時跑（hidden → 只記 held）、房間的 near 0.4 秒（alongReady：hidden → 不做）
    log(`${tag}：背景裡門檻來回 ${ok ? "回到 wall0" : "沒回到 wall0：" + at()}`);
    report(`${tag} 回前景前`);
    if (minutes != null) window.__efMinutes = minutes;
    hide(false);
    document.dispatchEvent(new Event("visibilitychange")); // vis(): paint()（換時段）＋ held → ready(wall0)
    await sleep(400); await quiet();
    report(`${tag} ready 做完（不滑）`);
  };

  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; for (let n = 0; n < 30 && !at(); n++) await sleep(300); }
  window.__efMinutes = NOON; document.dispatchEvent(new Event("visibilitychange")); await sleep(2000);
  log(`wall_keep｜日出 ${rise} 日落 ${set}｜正午 ${NOON} 黃昏 ${GOLD}`);
  ef.walkTo("galerie.wall0");
  if (!(await settle(() => at() === "galerie.wall0"))) { post(`END K 沒走到 wall0：${at()}`); return; }
  await sleep(3500);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 2], [2, 1], [1, 0]]) {
    swipe(b > a ? -160 : 160);
    const ok = await settle(() => sec() === b, 8000); await sleep(600);
    if (!ok) { log(`沿牆 ${a}→${b} 沒走到（sec=${sec()}）`); break; }
  }
  await quiet();
  report("1 正午 0→3→0 走完");
  await roundTrip("2 同時段對照", null);
  await roundTrip("3 跨到黃昏", GOLD);
  const g = ef.glInfo(), old = g.rigs.filter((k) => k.startsWith("wall:") && k.includes("|noon"));
  post(`END K｜跨時段 ready 後還在 GPU 的正午沿牆備圖 ${old.length} 個${old.length ? "：" + old.join(" ") : ""}`);
})();
