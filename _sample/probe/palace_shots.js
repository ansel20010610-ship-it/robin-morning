// 宮殿穿堂示範截圖（WebKit，402×874，dpr 2）：前廳白天、夜晚、走到一半、書房門檻
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js");
  const at = async (min, hash) => { window.__efMinutes = min; location.hash = "#/archive"; await sleep(700); location.hash = hash; await sleep(2600); };
  await at(720, "#/saved"); await grab(`${dir}/1_前廳_正午.png`);
  await at(17 * 60 + 45, "#/saved"); await grab(`${dir}/2_前廳_黃昏.png`);
  await at(23 * 60, "#/saved"); await grab(`${dir}/3_前廳_夜晚.png`);
  await at(720, "#/saved"); await ef.holdAt(0.45); await sleep(500); await grab(`${dir}/4_走進書房_中途.png`);
  await at(720, "#/shelf"); await grab(`${dir}/5_書房門檻_正午.png`);
  post("END shots");
})();
