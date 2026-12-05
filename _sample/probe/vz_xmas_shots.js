// 前廳的聖誕樹（變體 weihnacht，12-24..01-06）截圖。量測頁覆寫日期：Date.now 往後撥到那一天（app 的 twNow 跟著走）。
// 拍：12-25 第一眼正午、黃昏、夜晚；12-23 夜晚（降臨環點四支）、12-24 夜晚（聖誕樹＋平安夜的降臨環）；另拍 12-25 熱區描邊。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir");
  const real = Date.now.bind(Date);
  const setDay = (d) => { const off = Date.parse(`${d}T12:00:00+08:00`) - real(); Date.now = () => real() + off; };
  const keys = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k < "2026-11-29");
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(-2)));
  const at = async (day, min) => { setDay(day); window.__efMinutes = min; location.hash = "#/archive"; await sleep(700); location.hash = "#/saved"; await sleep(2800); };
  const info = [];
  const note = (tag) => info.push(`${tag}: img=${document.querySelector(".pl-st > .pl-im")?.getAttribute("src")} flames=${document.querySelectorAll(".pl-flame").length} rack=${[...document.querySelectorAll(".pl-vorzimmer-rack")].map((i) => i.getAttribute("src").split("/").pop()).join(",")}`);
  await at("2026-12-25", 720); note("12-25 正午"); await grab(`${dir}/聖誕_1_第一眼_正午.png`);
  await at("2026-12-25", 17 * 60 + 45); note("12-25 黃昏"); await grab(`${dir}/聖誕_2_第一眼_黃昏.png`);
  await at("2026-12-25", 23 * 60); note("12-25 夜晚"); await grab(`${dir}/聖誕_3_第一眼_夜晚.png`);
  await at("2026-12-23", 23 * 60); note("12-23 夜晚"); await grab(`${dir}/對照_12-23_夜晚.png`);
  await at("2026-12-24", 23 * 60); note("12-24 夜晚"); await grab(`${dir}/對照_12-24_夜晚.png`);
  await at("2026-12-25", 720);
  const hot = document.createElement("style"); hot.textContent = ".pl-vorzimmer-hot i{outline:2px solid rgba(40,255,90,.9);background:rgba(40,255,90,.18)}.pl-door{outline:2px solid rgba(255,60,60,.9);background:rgba(255,60,60,.15)}";
  document.head.append(hot); await sleep(300); await grab(`${dir}/聖誕_熱區_第一眼.png`); hot.remove();
  Date.now = real;
  post(`END xmas shots\n${info.join("\n")}`);
})();
