// 書房：近看裡點封面朝外那本（讀中的書）——抽書動畫 0–520 ms 與書籤頁 520–1900 ms 拆開量，各三次；再比直接開書籤頁
(async () => {
  const { post, sleep } = window.__probe;
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  if (localStorage.getItem("rm.serial.shelf") !== "[]") { localStorage.setItem("rm.serial.shelf", "[]"); location.reload(); return; }
  const out = [], seg = (label, t0, a, b) => out.push(`${label.padEnd(30)} ${window.__stat(t0 + a, t0 + b)}`);
  await sleep(1500); location.hash = "#/shelf"; await sleep(3400);
  for (let r = 1; r <= 3; r++) {
    click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')); await sleep(1300);
    let t0 = performance.now(); click(document.querySelector('.pl-bibliothek-tap.pl-bibliothek-close a[aria-label*="正在讀"]')); await sleep(2000);
    seg(`#${r} 封面：抽書 0–520 ms`, t0, 0, 520); seg(`#${r} 封面：書籤頁 520–1900 ms`, t0, 520, 1900);
    history.back(); await sleep(1800); click(document.querySelector(".pl-back")); await sleep(1200);
    t0 = performance.now(); location.hash = "#/shelf/brothers-karamazov"; await sleep(1500); seg(`#${r} 直接開書籤頁 0–1400 ms`, t0, 0, 1400);
    history.back(); await sleep(1800);
  }
  post(`END ${out.join("\n")}`);
})();
