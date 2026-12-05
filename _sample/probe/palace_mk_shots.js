// 錢幣陳列室（派工 07）交件截圖（WebKit 或瀏覽器面板，402×874，dpr 2）。?t= 設時刻（720 正午、1170 夜晚），?tag= 檔名前綴。
// 平常（?walk 沒給）：從書信小間門檻點門 6 走進來、轉到展櫃（真的資料：十月、十一月兩枚），點展櫃推近中途（0.25 秒）、點下去開的原本那頁。
// ?walk=1：書信小間門檻 → 錢幣陳列室門檻走到一半的一格、門檻。
// ?states=1：照 drawEnfilade 的樣子直接畫展櫃那一站，換紀念章的資料（假的 today 與月份）：0 枚（白布）、1 枚、2 枚、
//   2027-01-01（多一個 2027 年的空盒）、跨三年很多枚、放滿（2031-12-31）。只是看樣子的資料，不寫進 localStorage。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  const ef = await import("../../assets/enfilade.js");
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const done = JSON.parse(localStorage.getItem("rm.digest.done") || "[]");
  if (!done.includes("2026-11-30")) { localStorage.setItem("rm.digest.done", JSON.stringify([...done, "2026-11-30"])); location.reload(); return; }
  await sleep(1200);
  if (q.get("states")) {
    const real = Date.now, main = document.querySelector("#main");
    const months = (a, b) => { const out = []; let [y, m] = a.split("-").map(Number); const [y1, m1] = b.split("-").map(Number); while (y < y1 || (y === y1 && m <= m1)) { out.push({ month: `${y}-${String(m).padStart(2, "0")}`, days: 30 }); m++; if (m > 12) { m = 1; y++; } } return out; };
    const cases = [["0", [], "2026-11-30"], ["1", months("2026-10", "2026-10"), "2026-11-30"], ["2", months("2026-10", "2026-11"), "2026-11-30"],
      ["2027-01-01", months("2026-10", "2026-12"), "2027-01-01"], ["many", months("2026-10", "2028-05"), "2028-06-15"], ["full", months("2026-10", "2031-12"), "2031-12-31"]];
    for (const [name, earned, today] of cases) {
      Date.now = () => Date.parse(`${today}T04:00:00Z`); // 12:00 in Taiwan
      const drawers = [["stamps", "郵票冊", 5, "張"], ["marks", "劃線本", 5, "處劃線"], ["world", "你讀過的世界", 5, "國"], ["museum", "美術館", 5, "件"], ["poems", "詩箋", 5, "張"],
        ["prints", "版畫冊", 5, "張"], ["medals", "紀念章", earned.length, earned.length ? "枚" : "還沒有紀念章"], ["records", "唱片櫃", 5, "張"], ["shelf", "我的書架", 5, "冊"], ["list", "收進來的", 5, "篇"]];
      const d = { drawers, medals: { earned, first: "2026-10-11" }, books: [], reading: null, records: [], bird: false, at: "muenzkabinett.case", enter: false };
      main.innerHTML = `<div class="sammlung"><h1 class="sc-sr">收藏</h1>${ef.enfiladeHtml(d)}</div>`;
      ef.wireEnfilade(main.querySelector(".pl"), d);
      await sleep(1800);
      post(`LOG state ${name}: today=${today} medals=${[...document.querySelectorAll(".pl-st .pl-muenzkabinett-m")].map((e) => e.dataset.m).join(",") || "-"} boxes=${document.querySelectorAll(".pl-st .pl-muenzkabinett-box").length} plate=${document.querySelector(".pl-st .pl-muenzkabinett-plate")?.textContent} variant=${(document.querySelector(".pl-st .pl-im")?.src || "").split("/").slice(-2, -1)[0]}`);
      await grab(`${dir}/${tag}state_${name}.png`);
    }
    Date.now = real;
    post("END states"); return;
  }
  location.hash = "#/poems"; await sleep(9000);
  if (q.get("walk")) {
    await ef.holdAt(0.5, "schreibkabinett.axis", "muenzkabinett.axis"); await sleep(1200); await grab(`${dir}/${tag}walk_mid.png`);
    await ef.holdAt(1.0, "schreibkabinett.axis", "muenzkabinett.axis"); await sleep(1200); await grab(`${dir}/${tag}threshold.png`);
    post("END walk shots"); return;
  }
  click(document.querySelector('.pl-hot a[href="#/medals"]')); await sleep(5600);
  await grab(`${dir}/${tag}case.png`);
  const a = document.querySelector(".pl-muenzkabinett-tap a");
  if (a) {
    const anims = () => document.getAnimations().filter((x) => /pl-st/.test(String(x.effect?.target?.className || "")));
    click(a); await sleep(60);
    for (const x of anims()) { x.pause(); x.currentTime = 250; }   // the step toward the case, held at 0.25 s
    await sleep(80); await grab(`${dir}/${tag}tap_mid.png`);
    for (const x of anims()) x.play();
    await sleep(2600); await grab(`${dir}/${tag}page.png`);
    post(`LOG page ${location.hash} boxes=${document.querySelectorAll(".md-box").length} got=${document.querySelectorAll(".md-cell.got").length}`);
  }
  post("END shots");
})();
