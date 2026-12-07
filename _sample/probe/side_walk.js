// 一、8 門檻兩側的直排金字：從版畫室門檻走進 07 門檻（正午），有側邊字跟沒有側邊字比格數與最大停頓（≥ 50 fps、≤ 120 ms）。
// 「沒有」＝同一次跑裡注入 .pl-side{display:none}（其餘一樣）；兩種交替各量 n 次。每次先畫在版畫室門檻、走進 07 再退回來暖好
// （不計），再量那一段。輸出行照 room_walk.js 的格式（[gl]＝深度重投影；move＝走路畫面出現到消失；all＝按下去到走完後 1 秒）。
// go=side_walk&t=705[&n=2]
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search), N = Math.max(1, Number(q.get("n") || 2));
  const ef = await import("../../assets/enfilade.js");
  const at = () => document.querySelector(".pl")?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [];
  const settle = async (to, maxMs = 20000) => {
    const t = performance.now();
    while (performance.now() - t < maxMs) { await sleep(100); if (at() === to && !document.querySelector(".pl.moving, .pl-walk")) break; }
    await sleep(1300);
    return at() === to;
  };
  const run = async (label, fn, pair, station) => {
    const c0 = clock(), t0 = performance.now(), st = { began: 0, ended: 0, kinds: [] };
    const id = setInterval(() => {
      const now = performance.now() - t0, w = document.querySelector(".pl-walk"), k = w ? (w.classList.contains("pl-glw") ? "gl" : "2d") : null;
      if (k && !st.began) st.began = now;
      if (k && st.kinds[st.kinds.length - 1] !== k) st.kinds.push(k);
      if (st.began && !st.ended && !k && !document.querySelector(".pl.moving")) st.ended = now;
    }, 8);
    fn();
    while (performance.now() - t0 < 20000) { await sleep(50); if (st.ended) break; if (!st.began && performance.now() - t0 > 2500 && !document.querySelector(".pl.moving")) break; }
    const tEnd = st.ended || Math.min(performance.now() - t0, 1800);
    await sleep(1300);
    clearInterval(id);
    const tag = st.kinds.length ? st.kinds.join(">") : "none", b = st.began || 0;
    const mv = st.began ? window.__stat(t0 + b, t0 + tEnd) : window.__stat(t0, t0 + tEnd), all = window.__stat(t0, t0 + tEnd + 1000);
    const side = document.querySelector(".pl-side"), cs = side && getComputedStyle(side);
    out.push(`${c0}–${clock()} ${label.padEnd(30)} [${tag}] start +${b.toFixed(0)}ms move ${mv} | all ${all}  ${pair}${at() === station ? "" : "  （沒走到 " + station + "，停在 " + at() + "）"}｜到站後側邊字 ${cs ? `${cs.display} ${cs.visibility} ${Number(cs.opacity).toFixed(2)}「${[...side.querySelectorAll("b")].map((x) => x.textContent).join("／")}」` : "沒有"}`);
  };
  const off = document.createElement("style"); off.textContent = ".pl-side{display:none !important}";
  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; for (let n = 0; n < 30 && !at(); n++) await sleep(300); }
  out.push(`side_walk｜t ${q.get("t")}｜n ${N}｜gl ${JSON.stringify(ef.glInfo().gpu)}`);
  for (let i = 1; i <= N; i++) for (const mode of ["沒有側邊字", "有側邊字"]) {
    if (mode === "沒有側邊字") document.head.append(off); else off.remove();
    location.hash = "#/archive"; await sleep(500);
    location.hash = "#/saved/kupferstich"; await settle("kupferstich.axis");
    ef.walkTo("muenzkabinett.axis"); await settle("muenzkabinett.axis"); // 暖好（不計）
    ef.walkTo("kupferstich.axis"); await settle("kupferstich.axis");
    await run(`step in ${mode} ${i}`, () => ef.walkTo("muenzkabinett.axis"), "kupferstich.axis→muenzkabinett.axis", "muenzkabinett.axis");
  }
  off.remove();
  post(`END ${out.join("\n")}`);
})();
