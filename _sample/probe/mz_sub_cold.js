// 二、2 冷開三頁再按返回：網址直接開 pl.html?h=records/<頁>&go=mz_sub_cold#/records/<頁>（沒走過，subview 走 location.hash = back）。
// 斷言：全部唱片 → #/records/crate（唱片箱頁）；唱盤 → #/records（房間站）；唱片箱 → #/records（房間站）。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  const want = { "#/records/all": "#/records/crate", "#/records/crate": "#/records" };
  const h0 = location.hash, exp = want[h0] || "#/records";
  const up = Boolean(document.querySelector(".pl-musikzimmer-sv [data-sv-back]"));
  const idx = globalThis.navigation?.currentEntry?.index;
  post(`LOG cold ${h0} 掛上 ${up} navigation.index ${idx} history.length ${history.length}`);
  document.querySelector(".pl-musikzimmer-sv [data-sv-back]")?.click();
  const t = performance.now(); while (performance.now() - t < 6000 && location.hash === h0) await sleep(50);
  await sleep(2500);
  const at = document.querySelector(".pl")?.dataset.at || "";
  const ok = location.hash === exp && (exp !== "#/records" || at.startsWith("musikzimmer"));
  post(`LOG ${ok ? "對" : "紅"} 冷開 ${h0} 按返回 → ${location.hash}（要 ${exp}）${exp === "#/records" ? ` 站 ${at}` : document.querySelector(".pl-musikzimmer-cr") ? " 唱片箱頁掛上" : ""}`);
  post("END cold");
})();
