// 房名只在門檻顯示（社長 12-06 挑丙）：每一站停好後讀 .pl-name 的 visibility 與 opacity，門檻要看得到、內頁站要藏起來；
// 轉進內頁站 150 ms 時也記一次（正在淡出）。go=name_kind&t=705
(async () => {
  const { post, sleep } = window.__probe;
  const ef = await import("../../assets/enfilade.js");
  const pl = () => document.querySelector(".pl");
  const at = () => pl()?.dataset.at;
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  const until = async (f, max = 20000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const nm = () => { const e = document.querySelector(".pl-name"), cs = e && getComputedStyle(e); return e ? { vis: cs.visibility, op: Number(cs.opacity), kind: pl().dataset.kind, txt: e.textContent.trim() } : null; };
  const out = [];
  const visit = async (to, want) => {
    ef.walkTo(to);
    await sleep(150);
    const mid = nm();
    await until(() => still(to)); await sleep(700);
    const n = nm(), seen = n && n.vis === "visible" && n.op > 0.95, gone = !n || (n.vis === "hidden" && n.op < 0.05);
    const ok = want ? seen : gone;
    out.push(`${ok ? "OK" : "紅"} ${to.padEnd(20)} 要${want ? "看得到" : "藏起來"}：${n ? `${n.vis} 不透明 ${n.op.toFixed(2)} kind=${n.kind} 「${n.txt}」` : "沒有房名"}（走了 150 ms 時 ${mid ? `${mid.vis} ${mid.op.toFixed(2)}` : "-"}）`);
  };
  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; await until(() => at(), 10000); }
  await until(() => still("vorzimmer.axis")); await sleep(800);
  { const n = nm(); out.push(`${n && n.vis === "visible" && n.op > 0.95 ? "OK" : "紅"} vorzimmer.axis（開頭）要看得到：${n ? `${n.vis} ${n.op.toFixed(2)} kind=${n.kind}` : "沒有房名"}`); }
  await visit("vorzimmer.plan", false); await visit("vorzimmer.axis", true);
  for (const [ax, page] of [["bibliothek.axis", "bibliothek.shelf"], ["musikzimmer.axis", "musikzimmer.crate"], ["galerie.axis", "galerie.wall0"], ["kupferstich.axis", "kupferstich.easel"], ["muenzkabinett.axis", "muenzkabinett.case"]]) {
    await visit(ax, true); await visit(page, false); await visit(ax, true);
  }
  post(`END ${out.join("\n")}`);
})();
