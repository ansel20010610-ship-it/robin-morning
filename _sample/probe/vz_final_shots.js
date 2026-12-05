// 前廳正式版（前廳視窗 11-30）：交件截圖。第一眼正午／黃昏／夜晚、近看平面圖正午／夜晚、走進書房中途；
// 另拍：熱區描邊（第一眼、近看）、信插 0～5 篇、鐘 10:08。?dir=輸出夾 &n=收進來幾篇（預設 2）
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js");
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  const setSaved = (n) => localStorage.setItem("rm.saved", JSON.stringify(n ? keys.slice(-n) : []));
  const at = async (min, hash) => { window.__efMinutes = min; location.hash = "#/archive"; await sleep(700); location.hash = hash; await sleep(2600); };
  const hotCss = document.createElement("style");
  hotCss.textContent = ".pl-vorzimmer-hot i{outline:2px solid rgba(40,255,90,.9);background:rgba(40,255,90,.18)}.pl-door{outline:2px solid rgba(255,60,60,.9);background:rgba(255,60,60,.15)}";
  const n = Number(q.get("n") || 2);
  setSaved(n);
  await at(720, "#/saved"); await grab(`${dir}/1_第一眼_正午.png`);
  location.hash = "#/saved/plan"; await sleep(2600); await grab(`${dir}/4_近看平面圖_正午.png`);
  document.head.append(hotCss); await sleep(300); await grab(`${dir}/熱區_近看.png`); hotCss.remove();
  await at(17 * 60 + 45, "#/saved"); await grab(`${dir}/2_第一眼_黃昏.png`);
  await at(23 * 60, "#/saved"); await grab(`${dir}/3_第一眼_夜晚.png`);
  location.hash = "#/saved/plan"; await sleep(2600); await grab(`${dir}/5_近看平面圖_夜晚.png`);
  await at(720, "#/saved"); await ef.holdAt(0.45); await sleep(500); await grab(`${dir}/6_走進書房_中途.png`);
  await at(720, "#/saved"); document.head.append(hotCss); await sleep(300); await grab(`${dir}/熱區_第一眼.png`); hotCss.remove();
  for (const k of [0, 1, 3, 5]) { setSaved(k); await at(720, "#/saved"); await grab(`${dir}/信插_${k}篇_正午.png`); }
  setSaved(n); await at(10 * 60 + 8, "#/saved"); await grab(`${dir}/鐘_10點08分.png`);
  const info = { saved: document.querySelectorAll(".pl-vorzimmer-rack").length, hands: document.querySelectorAll(".pl-vorzimmer-hand").length, hot: document.querySelectorAll(".pl-vorzimmer-hot a").length, css: Boolean([...document.styleSheets].find((s) => (s.href || "").includes("rooms/vorzimmer.css"))) };
  post(`END shots ${JSON.stringify(info)}`);
})();
