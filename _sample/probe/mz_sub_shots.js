// 二、2 音樂廳三個子畫面的截圖（唱片箱 #/records/crate、全部唱片 #/records/all、唱盤 #/records/<日期>）。
// go=mz_sub_shots&dir=<存圖的資料夾>&tag=<檔名前綴>&t=<台北分鐘>&recs=<留幾張唱片，省略＝全部>&dock=<0|80|130>&pages=crate,all,deck
// 唱片張數：把 rm.read 裡的古典音樂只留最新 recs 篇（不同就改了重載）。dock：假播放列（照 side_shots.js：--dock-h＋html.dock-on）。
(async () => {
  const { post, sleep, shot } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(30); } return false; };
  // 唱片張數
  if (q.get("recs") !== null) {
    const want = Number(q.get("recs")), all = JSON.parse(localStorage.getItem("rm.read") || "[]");
    const music = all.filter((k) => k.endsWith("/music")).sort().reverse(), keep = new Set(music.slice(0, want));
    const next = all.filter((k) => !k.endsWith("/music") || keep.has(k));
    if (next.length !== all.length) { localStorage.setItem("rm.read", JSON.stringify(next)); localStorage.removeItem("rm.salon.seen"); location.reload(); return; }
  }
  const h = Number(q.get("dock") || 0);
  if (h) {
    const fake = document.createElement("div");
    fake.setAttribute("style", "position:fixed;left:0;right:0;z-index:29;bottom:calc(var(--nav-h,58px) + env(safe-area-inset-bottom,0px));display:flex;align-items:center;justify-content:center;background:#241d17;color:#e8dcc4;font:12px/1.2 system-ui,sans-serif;border-top:1px solid rgba(255,255,255,.14);pointer-events:none");
    fake.style.height = h + "px"; fake.textContent = `假播放列 ${h} px`; document.body.append(fake);
    document.documentElement.style.setProperty("--dock-h", h + "px"); document.documentElement.classList.add("dock-on");
  }
  const imgsOk = () => [...document.querySelectorAll("#main img")].every((i) => !i.getAttribute("src") || i.complete);
  const first = JSON.parse(localStorage.getItem("rm.read") || "[]").filter((k) => k.endsWith("/music")).sort().reverse()[0]?.split("/")[0] || "2026-11-29";
  const pages = (q.get("pages") || "crate,all,deck").split(",");
  for (const p of pages) {
    const hash = p === "deck" ? `#/records/${q.get("date") || first}` : `#/records/${p}`;
    location.hash = "#/archive"; await sleep(400);
    location.hash = hash; await sleep(900);
    await until(imgsOk, 8000); await document.fonts.ready; await sleep(Number(q.get("settle") || 1600));
    if (q.get("geo") === "1") { // 可點的東西與重要的字：下緣要在那條線（innerHeight − 分頁列 − 播放列）以上，左緣避開返回鍵 x 4～48
      const cs = getComputedStyle(document.documentElement), line = innerHeight - (parseFloat(cs.getPropertyValue("--nav-h")) || 0) - (h || 0);
      const sel = "[data-records-all],[data-records-rand],.pl-musikzimmer-flip,.pl-musikzimmer-cr-plate,.pl-musikzimmer-slot:not([aria-hidden=true]) .pl-musikzimmer-slv-by,.pl-musikzimmer-dk-plate,.pl-musikzimmer-dk-miss,.pl-musikzimmer-dk-read,[data-records-disc],.pl-musikzimmer-al-head,.pl-musikzimmer-empty-card p,[data-sv-back]";
      const rows = [...document.querySelectorAll(sel)].map((el) => { const r = el.getBoundingClientRect(), nm = (el.className.baseVal ?? el.className).toString().replace(/pl-musikzimmer-/g, "").split(" ")[0] || el.getAttribute("data-sv-back") !== null && "back"; const bad = !el.matches("[data-sv-back]") && (r.bottom > line + .5 || r.left < 48 && r.top + r.height > innerHeight - 140); return `${bad ? "紅" : "對"} ${nm || el.tagName} y${r.top.toFixed(0)}–${r.bottom.toFixed(0)} x${r.left.toFixed(0)}–${r.right.toFixed(0)}`; });
      post(`LOG geo ${tag}${p} 視窗 ${innerWidth}×${innerHeight} 線 ${line.toFixed(0)}｜${rows.join("｜")}`);
    }
    await shot(`${dir}/${tag}${p}.png`);
    post(`LOG shot ${tag}${p} ${location.hash}`);
  }
  post("END shots");
})();
