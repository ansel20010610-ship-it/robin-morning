// 前廳正式版：信插 0～5 篇（正午、夜晚）各拍一張
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  const setSaved = (n) => localStorage.setItem("rm.saved", JSON.stringify(n ? keys.slice(-n) : []));
  const at = async (min, hash) => { window.__efMinutes = min; location.hash = "#/archive"; await sleep(700); location.hash = hash; await sleep(2400); };
  const got = [];
  for (const min of [720, 23 * 60]) for (const k of [0, 1, 2, 3, 4, 5, 9]) {
    setSaved(k); await at(min, "#/saved"); await grab(`${dir}/rack_${k}_${min}.png`);
    got.push(`${k}:${document.querySelectorAll(".pl-vorzimmer-rack").length}`);
  }
  post(`END rack ${got.join(" ")}`);
})();
