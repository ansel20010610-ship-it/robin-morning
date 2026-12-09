// 三、17 許願池天空：從溫室（舞廳門檻）真的走進花園門檻，走的路上一路截圖（harness 的 GRAB），每張記下相機位置與天空那一層的不透明度。
// go=garten_sky_walk&slot=<dusk|night>&dir=<截圖夾，絕對路徑>
// 每張印一行：SKY <slot> <序> y<相機往前的公尺> w<天空那一層的 opacity> t<走了幾 ms> png <檔>
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const slot = q.get("slot") || "dusk", dir = q.get("dir");
  const ef = await import("../../assets/enfilade.js"), Wt = await import("../../assets/wetter.js");
  const at = () => document.querySelector(".pl")?.dataset.at;
  const hm = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const { rise, set } = Wt.sunTimes();
  let S = hm(set); if (!(hm(rise) + 240 < S)) S = 1040;
  window.__efMinutes = slot === "night" ? S + 90 : S + 30; // 傍晚＝日落後 30 分（dusk 那一刻）；夜晚＝日落後 90 分
  const settle = async (to, maxMs = 60000) => { const t = performance.now(); while (performance.now() - t < maxMs) { await sleep(100); if (at() === to && !document.querySelector(".pl.moving, .pl-walk")) break; } await sleep(1500); return at() === to; };
  if (!at()) { location.hash = "#/saved"; for (let n = 0; n < 30 && !at(); n++) await sleep(300); }
  await sleep(1500);
  document.dispatchEvent(new Event("visibilitychange"));
  ef.walkTo("ballsaal.axis");
  if (!(await settle("ballsaal.axis"))) { post(`END 沒走到 ballsaal.axis（停在 ${at()}）`); return; }
  document.dispatchEvent(new Event("visibilitychange")); await sleep(800);
  const sky = () => document.querySelector(".pl-sky .pl-garten-sky");
  const row = async (i, t0) => {
    const p = ef.glInfo().pose, file = `${dir}/${slot}_${String(i).padStart(2, "0")}.png`;
    const y = p ? p[1] : NaN, w = Number(sky()?.style.opacity || 0), t = Math.round(performance.now() - t0);
    await grab(file);
    post(`LOG SKY ${slot} ${i} y${y.toFixed(2)} w${w.toFixed(3)} t${t} png ${file}`);
  };
  let i = 0; const t0 = performance.now();
  await row(i++, t0);
  ef.walkTo("garten.axis");
  while (document.querySelector(".pl.moving, .pl-walk") || at() !== "garten.axis" || i < 2) { await row(i++, t0); if (i > 240) break; }
  await settle("garten.axis", 8000);
  await row(i++, t0);
  // 再站一下：下一次 paint（換時段那條路）之後天空還在、沒跳
  document.dispatchEvent(new Event("visibilitychange")); await sleep(900);
  await row(i++, t0);
  post("END done");
})();
