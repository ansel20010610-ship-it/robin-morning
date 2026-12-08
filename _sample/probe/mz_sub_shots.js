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
    await shot(`${dir}/${tag}${p}.png`);
    post(`LOG shot ${tag}${p} ${location.hash}`);
  }
  post("END shots");
})();
