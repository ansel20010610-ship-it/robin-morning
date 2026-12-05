// 書房（派工 02）交件截圖：走進來中途、門檻、書牆、近看；正午與夜晚。?books=0 是社長現在的樣子（沒有讀完的書，只有正在讀的一本）
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  const ef = await import("../../assets/enfilade.js");
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const books = Number(q.get("books") ?? 0);
  const all = [
    { slug: "test-war-and-peace", title: "戰爭與和平", author: "托爾斯泰", original: "", year: 1869, of: 361, start: "2024-01-02", done: "2024-12-27", shown: true },
    { slug: "test-moby-dick", title: "白鯨記", author: "梅爾維爾", original: "", year: 1851, of: 135, start: "2025-01-03", done: "2025-05-20", shown: true },
    { slug: "test-middlemarch", title: "米德鎮的春天", author: "喬治・艾略特", original: "", year: 1872, of: 86, start: "2025-06-01", done: "2025-10-30", shown: true }];
  const want = JSON.stringify(all.slice(0, books)), nm = q.get("slot") || "noon"; // one hour per run (?slot=noon|night, ?t= sets the minute)
  if (localStorage.getItem("rm.serial.shelf") !== want) { localStorage.setItem("rm.serial.shelf", want); location.reload(); return; }
  await sleep(1500);
  {
    if (q.get("walk")) { await ef.holdAt(0.55, "vorzimmer.axis", "bibliothek.axis"); await sleep(900); await grab(`${dir}/${tag}walk_mid_${nm}.png`); await ef.holdAt(1.0, "vorzimmer.axis", "bibliothek.axis"); await sleep(900); await grab(`${dir}/${tag}threshold_${nm}.png`); post("END walk shots"); return; }
    location.hash = "#/shelf"; await sleep(3800);
    await grab(`${dir}/${tag}wall_${nm}.png`);
    click(document.querySelector('.pl-bibliothek-tap a[data-do="close"]')); await sleep(1500);
    await grab(`${dir}/${tag}close_${nm}.png`);
    click(document.querySelector(".pl-back")); await sleep(1200);
  }
  post("END shots");
})();
