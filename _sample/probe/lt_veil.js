// 二、5 前廳信插 #/saved/list：頁面接不接得住引擎推近時放的幕（施工 C）。A 的推近還沒併，這裡自己在 body 底下放一張假的 .pl-sv-veil。
// go=lt_veil&n=<篇數>
// 斷言：幕被 subview 標 taken、約 1 秒內拿掉；拿掉以後 root.dataset.arrived＝"1"；幕還在的時候帶 src 的縮圖 ≤ 6 張（不讓幕等一百張圖）；記到幕拿掉花多久。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  document.startViewTransition = null;
  const idx = await fetch("content/index.json").then((r) => r.json());
  const keys = []; for (const i of idx.issues) for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`);
  const n = Number(q.get("n") || 100), want = JSON.stringify(keys.slice(0, n));
  if (localStorage.getItem("rm.saved") !== want) { localStorage.setItem("rm.saved", want); location.reload(); return; }
  const ok = (c, msg) => post(`LOG ${c ? "對" : "紅"} n${n} ${msg}`);
  location.hash = "#/saved"; await sleep(2500);
  const veil = document.createElement("div");
  veil.className = "pl-sv-veil"; veil.style.cssText = "position:fixed;inset:0;z-index:40;background:#3a160c;pointer-events:none";
  document.body.append(veil);
  const t0 = performance.now();
  location.hash = "#/saved/list";
  let taken = false, maxSrc = 0, gone = 0;
  while (performance.now() - t0 < 3000) {
    if (veil.getAttribute("data-sv") === "taken") taken = true;
    if (veil.isConnected) maxSrc = Math.max(maxSrc, document.querySelectorAll(".pl-vorzimmer-lt-th img[src]").length);
    else { gone = performance.now() - t0; break; }
    await sleep(10);
  }
  await sleep(100);
  const root = document.querySelector(".pl-vorzimmer-lt");
  ok(taken, `幕被 subview 標 taken：${taken}`);
  ok(gone > 0 && gone < 1200, `幕拿掉：${gone ? gone.toFixed(0) + " ms" : "3 秒內沒拿掉"}`);
  ok(root?.dataset.arrived === "1", `到了（onArrive）：root data-arrived=${root?.dataset.arrived}`);
  ok(maxSrc <= 6, `幕還在時帶 src 的縮圖最多 ${maxSrc} 張（≤ 6）`);
  if (veil.isConnected) veil.remove();
  post("END veil");
})();
