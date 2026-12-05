// 長廊畫廊（派工 04）截圖：白天、夜晚的 galerie.wall0，門檻，走進來中途（音樂廳門檻 → 畫廊門檻走到一半），
// 側移前後（wall0 → wall1），點畫前／後（wall0 → #/museum/<date>）。?dir=<資料夾>
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  // a swipe on the palace (galerie.js listens for touchstart/touchend on .pl): the finger to the left walks on along the wall
  const swipe = (dx) => { const el = document.querySelector(".pl"), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.45;
    const ev = (type, cx) => { const e = new Event(type, { bubbles: true }); const t = [{ clientX: cx, clientY: y }]; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : t }); Object.defineProperty(e, "changedTouches", { value: t }); el.dispatchEvent(e); };
    ev("touchstart", x + dx / 2); setTimeout(() => ev("touchend", x - dx / 2), 120); };
  const key = (k) => swipe(k === "ArrowRight" ? 160 : -160);
  const at = () => document.querySelector(".pl")?.dataset.at;
  const ef = await import("../../assets/enfilade.js");
  const light = async (m) => { window.__efMinutes = m; document.dispatchEvent(new Event("visibilitychange")); await sleep(2200); };
  await light(12 * 60);
  location.hash = "#/records"; await sleep(4200);
  post(`LOG at=${at()}`);
  location.hash = "#/museum"; await sleep(4200);
  post(`LOG wall at=${at()} works=${document.querySelectorAll(".pl-st .pl-galerie-p").length}`);
  await sleep(1500);
  await grab(`${dir}/1_白天_wall0.png`);
  await grab(`${dir}/5_點畫前.png`);
  key("ArrowRight"); await sleep(1800);
  await grab(`${dir}/6_側移後_wall1.png`);
  key("ArrowLeft"); await sleep(1200);
  await light(19 * 60 + 30);
  await grab(`${dir}/2_夜晚_wall0.png`);
  await light(12 * 60);
  const a = document.querySelector(".pl-galerie-tap a");
  a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); await sleep(2600);
  post(`LOG after tap ${location.hash}`);
  await grab(`${dir}/5_點畫後_單件頁.png`);
  history.back(); await sleep(2600);
  history.back(); await sleep(4200); // out to the music room's threshold: the step into the gallery held half way, and at its end
  post(`LOG back at=${at()}`);
  await ef.holdAt(0.5, "musikzimmer.axis", "galerie.axis"); await sleep(900);
  await grab(`${dir}/3_走進來中途_正午.png`);
  await ef.holdAt(1.0, "musikzimmer.axis", "galerie.axis"); await sleep(900);
  await grab(`${dir}/4_畫廊門檻_正午.png`);
  post(`END shots done`);
})();
