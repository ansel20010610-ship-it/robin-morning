// 版畫室（派工 05）交件截圖（WebKit，402×874，dpr 2）：從畫廊門檻走進來的中途一格、版畫室門檻、畫架、點版畫冊推近中途（0.25 秒）、
// 點下去開的原本那頁。?t= 設時刻（720 正午、1170 夜晚），?prints=0 是空房間（白布、黃銅牌「還沒有版畫」），?tag= 檔名前綴。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  const ef = await import("../../assets/enfilade.js");
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const want = q.get("prints");
  const read = JSON.parse(localStorage.getItem("rm.read") || "[]"), arch = read.filter((k) => k.endsWith("/architecture")).sort();
  if (want !== null && arch.length > Number(want)) {
    const keepK = new Set(arch.slice(arch.length - Number(want)));
    localStorage.setItem("rm.read", JSON.stringify(read.filter((k) => !k.endsWith("/architecture") || keepK.has(k)))); location.reload(); return;
  }
  await sleep(1200);
  location.hash = "#/museum"; await sleep(5400);
  if (q.get("walk")) {
    await ef.holdAt(0.5, "galerie.axis", "kupferstich.axis"); await sleep(1200); await grab(`${dir}/${tag}walk_mid.png`);
    await ef.holdAt(1.0, "galerie.axis", "kupferstich.axis"); await sleep(1200); await grab(`${dir}/${tag}threshold.png`);
    post("END walk shots"); return;
  }
  click(document.querySelector('.pl-hot a[href="#/prints"]')); await sleep(5600);
  await grab(`${dir}/${tag}easel.png`);
  const a = document.querySelector(".pl-kupferstich-tap a");
  if (a) {
    const anims = () => document.getAnimations().filter((x) => /pl-st/.test(String(x.effect?.target?.className || "")));
    click(a); await sleep(60);
    for (const x of anims()) { x.pause(); x.currentTime = 250; }   // the step toward the portfolio, held at 0.25 s
    await sleep(80); await grab(`${dir}/${tag}tap_mid.png`);
    for (const x of anims()) x.play();
    await sleep(2600); await grab(`${dir}/${tag}page.png`);
    post(`LOG page ${location.hash} spread=${Boolean(document.querySelector(".prints-scene.spread"))} minis=${document.querySelectorAll(".pr-mini").length}`);
  }
  post("END shots");
})();
