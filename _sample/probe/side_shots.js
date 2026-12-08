// 一、8 門檻兩側的直排金字（社長 12-07 20:2x「直排金字選旁邊一條線的」，只做這一種）：07 門檻（兩側）、書房門檻（只有左）、版畫室門檻
// （只有右）正午與夜晚各截一張（GRAB），再一張播放列開著（假條 130 px，照預覽站驗收台的做法：--dock-h＋html.dock-on）。
// 每張都量字的位置與大小（CSS px，402×874）：整塊（字、細金線與它的暗線、小尖）在 .pl 裡、CSS 702 以上，不碰房名、門洞熱區、返回鍵。
// 另查：轉到內頁站、走在路上藏起來，轉回門檻、走進下一間門檻又出來（跟 name_kind.js 同一套）。
// go=side_shots&dir=<存圖的資料夾>&t=705
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js");
  const pl = () => document.querySelector(".pl");
  const at = () => pl()?.dataset.at;
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  const until = async (f, max = 20000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const r0 = (n) => Math.round(n);
  const box = (r) => [r.left, r.top, r.right, r.bottom];
  const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const out = [];
  const log = (s) => { out.push(s); post("LOG " + s); };
  // 假播放列（跟 預覽站/preview_bar.js applyBar 同位置、同變數）
  let fake = null;
  const bar = (h) => {
    if (!fake) { fake = document.createElement("div"); fake.setAttribute("style", "position:fixed;left:0;right:0;z-index:29;bottom:calc(var(--nav-h,58px) + env(safe-area-inset-bottom,0px));display:none;align-items:center;justify-content:center;background:#241d17;color:#e8dcc4;font:12px/1.2 system-ui,sans-serif;border-top:1px solid rgba(255,255,255,.14);pointer-events:none"); document.body.append(fake); }
    fake.style.display = h ? "flex" : "none"; fake.style.height = h + "px"; fake.textContent = h ? `假播放列 ${h} px` : "";
    document.documentElement.style.setProperty("--dock-h", h + "px"); document.documentElement.classList.toggle("dock-on", h > 0);
  };
  const decoded = () => [...document.querySelectorAll(".pl-im")].every((i) => i.complete && i.naturalWidth > 0);
  // 畫在某一站（離開宮殿再回來：引擎照這個時段重畫）
  const draw = async (room, t) => {
    window.__efMinutes = t;
    location.hash = "#/archive"; await sleep(500);
    location.hash = room === "vorzimmer" ? "#/saved" : `#/saved/${room}`;
    await until(() => still(`${room}.axis`)); await until(decoded, 8000); await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  };
  // 字的位置與大小，跟要避開的東西比
  const geo = (tag) => {
    const P = pl(), R = P.getBoundingClientRect(), side = P.querySelector(".pl-side"), cs = getComputedStyle(side);
    const avoid = [];
    P.querySelectorAll(".pl-door").forEach((a) => avoid.push(["門洞熱區 " + (a.getAttribute("aria-label") || ""), box(a.getBoundingClientRect())]));
    const bk = P.querySelector(".pl-back"); if (bk && !bk.hidden) avoid.push(["返回鍵", box(bk.getBoundingClientRect())]);
    P.querySelectorAll(".pl-name > *").forEach((c) => { const r = c.getBoundingClientRect(); if (r.width) avoid.push(["房名", box(r)]); });
    avoid.push(["房名那一條 CSS 762～800", [0, 762, 402, 800]]);
    avoid.push(["CSS 702 以下", [0, 702, 402, 9999]]);
    const lines = [];
    side.querySelectorAll(".pl-sd").forEach((sd) => {
      const b = sd.querySelector("b"), rb = b.getBoundingClientRect(), ri = sd.querySelector("i").getBoundingClientRect(), s = sd.dataset.s, fs = getComputedStyle(b).fontSize;
      // 整塊：字、線（含兩旁各 1 px 的暗線）、線中間朝外的小尖（4 px）
      const u = [Math.min(rb.left, ri.left - 1 - (s === "l" ? 4 : 0)), Math.min(rb.top, ri.top), Math.max(rb.right, ri.right + 1 + (s === "r" ? 4 : 0)), Math.max(rb.bottom, ri.bottom)];
      const hit = avoid.filter(([, a]) => meet(u, a)).map(([n]) => n);
      const inPl = u[0] >= R.left && u[2] <= R.right && u[1] >= R.top && u[3] <= R.bottom, outside = s === "l" ? ri.right <= rb.left : ri.left >= rb.right; // 線要在字靠畫面邊那一側
      lines.push(`${hit.length || !inPl || !outside ? "紅" : "OK"} ${tag} ${s === "l" ? "左" : "右"}「${b.textContent}」字 ${fs}｜整塊 x ${r0(u[0])}～${r0(u[2])}、y ${r0(u[1])}～${r0(u[3])}（${r0(u[2] - u[0])}×${r0(u[3] - u[1])}）｜字 x ${r0(rb.left)}～${r0(rb.right)}、y ${r0(rb.top)}～${r0(rb.bottom)}｜線 x ${r0(ri.left)}、y ${r0(ri.top)}～${r0(ri.bottom)}${outside ? "（在字外側）" : "（沒在字外側）"}｜.pl 高 ${r0(R.height)}${inPl ? "" : "（超出 .pl）"}｜${hit.length ? "碰到 " + hit.join("、") : "沒碰到房名、熱區、返回鍵、702 以下"}｜不透明 ${Number(cs.opacity).toFixed(2)} ${cs.visibility}`);
    });
    if (!lines.length) lines.push(`${tag} 沒有側邊字（這一站兩側都沒有帶 label 的內頁站）`);
    lines.forEach(log);
  };
  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; await until(() => at(), 10000); }
  log(`side_shots 開始｜畫面 ${innerWidth}×${innerHeight}｜--nav-h ${getComputedStyle(document.documentElement).getPropertyValue("--nav-h").trim()}`);
  for (const [t, sl] of [[705, "noon"], [60, "night"]]) {
    for (const room of ["muenzkabinett", "bibliothek", "kupferstich"]) {
      await draw(room, t); await sleep(900);
      geo(`${room}.axis ${sl}`);
      await grab(`${dir}/${room}_${sl}.png`);
    }
  }
  // 其餘兩個有內頁站的門檻：只量位置，不截圖
  for (const room of ["musikzimmer", "galerie", "vorzimmer"]) { await draw(room, 705); await sleep(900); geo(`${room}.axis noon`); }
  // 播放列開著（假條 130 px）
  bar(130);
  await draw("muenzkabinett", 705); await sleep(900);
  geo("muenzkabinett.axis noon 播放列130");
  await grab(`${dir}/muenzkabinett_noon_bar130.png`);
  bar(0);
  // 轉到內頁站、走在路上藏起來；轉回門檻、走進別的門檻又出來
  await draw("muenzkabinett", 705); await sleep(1500);
  const vis = () => { const e = pl().querySelector(".pl-side"), cs = e && getComputedStyle(e); return e ? `${cs.visibility} ${Number(cs.opacity).toFixed(2)} kind=${pl().dataset.kind}${pl().classList.contains("moving") ? " moving" : ""}` : "沒有"; };
  const seen = () => { const e = pl().querySelector(".pl-side"), cs = getComputedStyle(e); return cs.visibility === "visible" && Number(cs.opacity) > 0.95; };
  const gone = () => { const e = pl().querySelector(".pl-side"), cs = getComputedStyle(e); return cs.visibility === "hidden" && Number(cs.opacity) < 0.05; };
  for (const [to, want] of [["muenzkabinett.case", false], ["muenzkabinett.axis", true], ["muenzkabinett.album", false], ["muenzkabinett.axis", true], ["kupferstich.axis", true], ["kupferstich.easel", false], ["kupferstich.axis", true], ["muenzkabinett.axis", true]]) {
    ef.walkTo(to); await sleep(450); const mid = vis(), midGone = gone();
    await until(() => still(to)); await sleep(900);
    const ok = (want ? seen() : gone()) && midGone;
    log(`${ok ? "OK" : "紅"} 走到 ${to.padEnd(20)} 要${want ? "看得到" : "藏起來"}：${vis()}（走了 450 ms 時 ${mid}，要藏起來）｜字「${[...pl().querySelectorAll(".pl-sd b")].map((b) => b.textContent).join("／")}」`);
  }
  post(`END ${out.join("\n")}`);
})();
