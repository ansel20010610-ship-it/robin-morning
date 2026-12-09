// 二、2 頁面自己的轉場，中途截圖：唱片箱→唱盤（抽出、落下）、唱盤→唱片箱、唱片箱→全部唱片→挑一張回來。截的時間是大約的（截圖本身要時間）。
// go=mz_sub_mid&dir=<資料夾>&t=<台北分鐘>
(async () => {
  const { post, sleep, shot } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const MZ = "pl-musikzimmer";
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  location.hash = "#/records/crate"; await sleep(2500);
  const fr = document.querySelector(`.${MZ}-slot:not([aria-hidden="true"])`);
  click(fr); await sleep(140); await shot(`${dir}/mid_crate_deck_1.png`);
  await until(() => document.querySelector(`.${MZ}-dk`), 3000); await sleep(90); await shot(`${dir}/mid_crate_deck_2.png`);
  await sleep(200); await shot(`${dir}/mid_crate_deck_3.png`);
  await sleep(1200);
  click(document.querySelector(`.${MZ}-dk [data-sv-back]`)); await until(() => document.querySelector(`.${MZ}-cr`), 3000); await sleep(120); await shot(`${dir}/mid_deck_crate.png`);
  await sleep(1200);
  click(document.querySelector("[data-records-all]")); await sleep(120); await shot(`${dir}/mid_crate_all_1.png`);
  await until(() => document.querySelector(`.${MZ}-al`), 3000); await sleep(100); await shot(`${dir}/mid_crate_all_2.png`);
  await sleep(1200);
  click(document.querySelectorAll(`.${MZ}-al-it`)[3]); await until(() => document.querySelector(`.${MZ}-cr`), 3000); await sleep(200); await shot(`${dir}/mid_all_crate.png`);
  post("END mid shots");
})();
