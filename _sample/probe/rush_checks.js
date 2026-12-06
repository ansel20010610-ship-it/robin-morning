// 快速走（eng6）的行為檢查（不是格數量測）：每一種情形一行「OK／紅 情形：到哪、花多久、畫法」。go=rush_checks&t=705[&walk=乙]
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  if (q.get("walk")) try { localStorage.setItem("rm.palace.walk", q.get("walk")); } catch { /* ignore */ }
  const ef = await import("../../assets/enfilade.js");
  const at = () => document.querySelector(".pl")?.dataset.at;
  const still = (id) => at() === id && !document.querySelector(".pl.moving, .pl-walk");
  const until = async (f, max = 20000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const settle = async (id) => { const ok = await until(() => still(id)); await sleep(1500); return ok; };
  const nav = () => document.querySelector('#nav a[href="#/saved"]').click();
  const out = [], errs = [];
  addEventListener("error", (e) => errs.push(e.message));
  addEventListener("unhandledrejection", (e) => errs.push(String(e.reason)));
  // 一趟：觸發後記畫法、到站時間
  const trip = async (fn, target, max = 20000) => {
    const t0 = performance.now(), kinds = [];
    let last = null;
    const id = setInterval(() => { const ws = document.querySelectorAll(".pl-walk"), w = ws[ws.length - 1]; if (w && w !== last) { kinds.push(w.classList.contains("pl-glw") ? "gl" : "2d"); last = w; } }, 4);
    fn();
    await sleep(50);
    const ok = await until(() => still(target), max);
    clearInterval(id);
    return { ok, ms: Math.round(performance.now() - t0), how: kinds.join(">") || "none", hash: location.hash };
  };
  const line = (name, good, r) => out.push(`${good ? "OK" : "紅"} ${name}：${r.ok ? "到了" : "沒到（停在 " + at() + "）"} ${r.ms} ms [${r.how}] ${r.hash}`);

  await sleep(1500);
  if (!at()) { location.hash = "#/saved"; await until(() => at(), 10000); }
  await settle("vorzimmer.axis");
  post(`LOG rush_checks walk ${localStorage.getItem("rm.palace.walk")} t ${q.get("t")}`);

  // a) 已經在前廳門檻：按收藏留在原地（不走、網址不變）
  { const t0 = performance.now(); nav(); await sleep(600); const moved = Boolean(document.querySelector(".pl.moving, .pl-walk")) || at() !== "vorzimmer.axis";
    out.push(`${moved ? "紅" : "OK"} 前廳門檻按收藏：停在 ${at()}，${moved ? "動了" : "沒動"}，網址 ${location.hash}（${Math.round(performance.now() - t0)} ms 內）`); }
  // b) 近看平面圖按收藏：快速轉回門檻
  location.hash = "#/saved/plan"; await settle("vorzimmer.plan");
  { const r = await trip(nav, "vorzimmer.axis"); line("平面圖站按收藏（轉回門檻，平常 850 ms）", r.ok && r.ms < 850, r); await settle("vorzimmer.axis"); }
  // c) 平面圖點書房（新畫法的轉身，關鍵格齊）
  location.hash = "#/saved/plan"; await settle("vorzimmer.plan");
  { const a = document.querySelector('.pl-vorzimmer-hot a[href="#/shelf"]'); const r = await trip(() => a.click(), "bibliothek.shelf"); line("平面圖點書房（平常約 3.5 s）", r.ok && r.ms < 3000, r); await settle("bibliothek.shelf"); }
  // d) 書架站按收藏
  { const r = await trip(nav, "vorzimmer.axis"); line("書架站按收藏（平常約 2.7 s）", r.ok && r.ms < 2400, r); await settle("vorzimmer.axis"); }
  // e) 長廊畫廊門檻（#/saved/galerie，平常的連走過去）按收藏
  location.hash = "#/saved/galerie"; await settle("galerie.axis");
  { const r = await trip(nav, "vorzimmer.axis"); line("長廊畫廊門檻按收藏（平常約 3.1 s，不比平常慢）", r.ok && r.ms < 3400, r); await settle("vorzimmer.axis"); }
  // f) 走到一半按收藏：等這一趟走到，再從那裡快速走回前廳
  location.hash = "#/saved/plan"; await settle("vorzimmer.plan");
  { const a = document.querySelector('.pl-vorzimmer-hot a[href="#/medals"]'); const t0 = performance.now(); a.click(); await sleep(500); nav();
    const ok = await until(() => still("vorzimmer.axis"), 20000), ms = Math.round(performance.now() - t0);
    out.push(`${ok && ms < 9000 ? "OK" : "紅"} 平面圖點錢幣陳列室、半秒後按收藏：${ok ? "回到前廳" : "沒回到（停在 " + at() + "）"} ${ms} ms ${location.hash}`); await settle("vorzimmer.axis"); }
  // g) 不在宮殿裡的收藏頁（還沒蓋的房間，#/poems）按收藏：照舊直接畫前廳
  location.hash = "#/poems"; await sleep(1500);
  { const r = await trip(nav, "vorzimmer.axis"); line("詩箋頁（不在宮殿）按收藏：照舊直接畫前廳", r.ok && r.how === "none", r); await settle("vorzimmer.axis"); }
  // h) 平常往下滑一間（前廳→書房）速度沒動：每公尺 230 ms，5.55 m 約 1.28 s
  { const r = await trip(() => ef.walkTo("bibliothek.axis"), "bibliothek.axis"); line("平常走一間前廳→書房（應約 1.3 s，沒變）", r.ok && r.ms > 1200, r); await settle("bibliothek.axis"); }
  // i) 平常連走（點門洞以外：網址直接到 #/medals，從書房門檻）速度沒動：每公尺 150 ms
  { const r = await trip(() => { location.hash = "#/medals"; }, "muenzkabinett.case"); line("網址直接到 #/medals（平常的連走，應 > 5 s，沒變）", r.ok && r.ms > 5000, r); await settle("muenzkabinett.case"); }
  // 收尾：回前廳（網址直接改，平常的連走）
  location.hash = "#/saved"; await settle("vorzimmer.axis");
  out.push(`${errs.length ? "紅" : "OK"} 錯誤：${errs.length ? errs.join(" | ") : "沒有"}`);
  post(`END ${out.join("\n")}`);
})();
