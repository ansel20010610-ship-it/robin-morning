// 畫燈樣張（scratch）：第一眼正午、第一眼夜晚、近看平面圖夜晚。收進來的設成 9 篇（信插用正式圖本身，不疊補圖）。?dir= &L=
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), L = q.get("L");
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-9)));
  const at = async (min, hash) => { window.__efMinutes = min; location.hash = "#/archive"; await sleep(700); location.hash = hash; await sleep(2600); };
  await at(720, "#/saved"); await grab(`${dir}/${L}_1_第一眼_正午.png`);
  await at(23 * 60, "#/saved"); await grab(`${dir}/${L}_2_第一眼_夜晚.png`);
  location.hash = "#/saved/plan"; await sleep(2800); await grab(`${dir}/${L}_3_近看_夜晚.png`);
  await at(720, "#/saved"); location.hash = "#/saved/plan"; await sleep(2800); await grab(`${dir}/${L}_4_近看_正午.png`);
  post(`END lamp shots ${L} rack=${document.querySelectorAll(".pl-vorzimmer-rack").length}`);
})();
