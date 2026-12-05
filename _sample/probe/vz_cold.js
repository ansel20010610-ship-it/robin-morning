// 前廳正式版：冷開 #/saved/plan（app.js 畫的是前廳門檻），點平面圖還走得到近看嗎
(async () => {
  const { post, sleep } = window.__probe;
  const a0 = document.querySelector(".pl")?.dataset.at;
  document.querySelector('.pl-vorzimmer-hot a[href="#/saved/plan"] i')?.click();
  await sleep(2600);
  post(`END cold: drawn at ${a0}; after tapping the plan: ${location.hash} at=${document.querySelector(".pl")?.dataset.at} hot=${document.querySelectorAll(".pl-vorzimmer-hot a").length}`);
})();
