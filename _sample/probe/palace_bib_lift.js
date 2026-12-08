// 書房：點書那一段拆開量——抽書動畫（點下去 0～520 ms）與書頁本身（520 ms 以後），再比「不經過抽書、直接開書頁」
(async () => {
  const { post, sleep } = window.__probe;
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const all = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: true },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: true },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  const want = JSON.stringify(all);
  if (localStorage.getItem("rm.serial.shelf") !== want) { localStorage.setItem("rm.serial.shelf", want); location.reload(); return; }
  const out = [], seg = (label, t0, a, b) => out.push(`${label.padEnd(36)} ${window.__stat(t0 + a, t0 + b)}`);
  await sleep(1500);
  location.hash = "#/shelf"; await sleep(3400);
  for (let r = 1; r <= 3; r++) {
    click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')); await sleep(1300);
    let t0 = performance.now(); click(document.querySelector('.pl-bibliothek-tap.pl-bibliothek-close a[href="#/shelf/test-war-and-peace"]')); await sleep(2000);
    seg(`#${r} 書背：抽書 0–520 ms`, t0, 0, 520); seg(`#${r} 書背：書頁 520–1900 ms`, t0, 520, 1900);
    history.back(); await sleep(1800);
    click(document.querySelector(".pl-back")); await sleep(1200); // 退回書牆
    t0 = performance.now(); location.hash = "#/shelf/test-war-and-peace"; await sleep(1500); // 不經過抽書，直接開書頁
    seg(`#${r} 直接開書頁 0–1400 ms`, t0, 0, 1400);
    history.back(); await sleep(1800);
  }
  post(`END ${out.join("\n")}`);
})();
