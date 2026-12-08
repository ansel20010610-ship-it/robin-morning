// 二、5 查錯（12-08 社長：「現在點向右滑 會有字飄在白色正方形上」「版畫冊 已經右滑但還沒點進去」「不是白布 在畫冊下緣 很明顯」）：
// 版畫室畫架站，畫冊下緣的黃銅牌（rooms/kupferstich.js 的 .pl-kupferstich-plate）被版畫冊頁注入的同名樣式（prints.js）蓋成一塊白方塊、
// 字浮在上面。這支停在畫架站截一張、門檻→畫架轉身 30／50／70% 各截一張（holdTurn），記銅牌的盒子與底色，斷言銅牌是 520×108、透明底。
// go=ks_brass&h=prints&dir=<截圖夾>&tag=<檔名前綴>[&prints=0]　每一步一行 LOG，最後 END ks_brass 對 N 紅 M。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  const want = q.get("prints");
  const read = JSON.parse(localStorage.getItem("rm.read") || "[]"), arch = read.filter((k) => k.endsWith("/architecture")).sort();
  if (want !== null && arch.length > Number(want)) { // 0 張／1 張：只留最新的幾篇建築（harness 的 localStorage 不留）
    const keep = new Set(arch.slice(arch.length - Number(want)));
    localStorage.setItem("rm.read", JSON.stringify(read.filter((k) => !k.endsWith("/architecture") || keep.has(k)))); location.reload(); return;
  }
  let good = 0, bad = 0;
  const ok = (name, cond, more = "") => { if (cond) good++; else bad++; post(`LOG 步 ${name} ${cond ? "對" : "紅"} ${more}`); return cond; };
  const at = () => document.querySelector(".pl")?.dataset.at;
  for (let n = 0; n < 60 && at() !== "kupferstich.easel"; n++) await sleep(200);
  await sleep(800); await document.fonts.ready;
  // 銅牌：盒子要是 rooms/kupferstich.css 的 520×108、透明底（被 prints.js 的 -plate 蓋到時是 252×312、底色 rgba(232,222,196,.45)）
  const brass = (sel) => { const p = document.querySelector(sel); if (!p) return null; const c = getComputedStyle(p); return { w: c.width, h: c.height, left: c.left, top: c.top, bg: c.backgroundColor, sh: c.boxShadow !== "none", txt: p.textContent }; };
  const fine = (b) => b && b.w === "520px" && b.h === "108px" && b.left === "0px" && b.top === "0px" && /rgba\(0, 0, 0, 0\)|transparent/.test(b.bg) && !b.sh;
  const s0 = brass(".pl-st .pl-kupferstich-plate");
  ok("畫架站 銅牌樣式", fine(s0), `prints=${want ?? "all"} at=${at()} ${JSON.stringify(s0)}`);
  const zh = document.querySelector(".pl-st .pl-kupferstich-plate b.pl-kupferstich-zh");
  if (zh) { const c = getComputedStyle(zh); ok("畫架站 「還沒有版畫」字", c.position === "static" && c.top === "auto", `position=${c.position} top=${c.top} font=${c.fontSize}`); }
  if (dir) await grab(`${dir}/${tag}station.png`);
  const E = await import("../../assets/enfilade.js");
  for (const u of [0.3, 0.5, 0.7]) {
    const r = await E.holdTurn(u, "kupferstich.axis", "kupferstich.easel");
    await sleep(300);
    const b = brass(".pl-walk .pl-kupferstich-plate");
    ok(`轉身 ${Math.round(u * 100)}% 銅牌樣式`, r?.how === "gl" ? fine(b) : true, `how=${r?.how} ${JSON.stringify(b)}`);
    if (dir) await grab(`${dir}/${tag}turn${Math.round(u * 100)}.png`);
  }
  E.holdEnd();
  post(`END ks_brass 對 ${good} 紅 ${bad}`);
})();
