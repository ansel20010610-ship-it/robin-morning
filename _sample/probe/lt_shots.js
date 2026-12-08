// 二、5 前廳信插 #/saved/list 截圖（舊頁、新頁都能用；施工 C）。
// go=lt_shots&dir=<存圖的資料夾>&tag=<檔名前綴>&t=<台北分鐘>&ns=0,1,30,100&scroll=top,end,corr&dock=<0|80>&geo=1
// 收進來的篇數：rm.saved 換成 index 裡最新的 n 篇（不同就改了重載；pl_probe 把 11-29 以前的都標讀過，之後的是沒讀過）。
// 每個 n 走一次：#/archive → #/saved/list，等圖、字型，捲到頂／底各截一張（新頁捲內捲區塊，舊頁捲 window）。
// geo=1：記可點的東西（剪報、返回鍵、隨手翻）在不在那條線（innerHeight − 分頁列 − 播放列）以上、左緣避開返回鍵。
(async () => {
  const { post, sleep, shot } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  document.startViewTransition = null; // 面板／harness 裡換頁動畫會卡（踩過的坑）
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(30); } return false; };
  const ns = (q.get("ns") || "0,1,30").split(",").map(Number), step = Number(q.get("step") || 0);
  const idx = await fetch("content/index.json").then((r) => r.json());
  const keys = [];
  for (const i of idx.issues) for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`);
  const n = ns[step];
  if (n === undefined) { post("END shots"); return; }
  const want = keys.slice(0, n), have = localStorage.getItem("rm.saved");
  if (have !== JSON.stringify(want)) { localStorage.setItem("rm.saved", JSON.stringify(want)); location.reload(); return; }
  const h = Number(q.get("dock") || 0);
  if (h) {
    const fake = document.createElement("div");
    fake.setAttribute("style", "position:fixed;left:0;right:0;z-index:29;bottom:calc(var(--nav-h,58px) + env(safe-area-inset-bottom,0px));display:flex;align-items:center;justify-content:center;background:#241d17;color:#e8dcc4;font:12px/1.2 system-ui,sans-serif;border-top:1px solid rgba(255,255,255,.14);pointer-events:none");
    fake.style.height = h + "px"; fake.textContent = `假播放列 ${h} px`; document.body.append(fake);
    document.documentElement.style.setProperty("--dock-h", h + "px"); document.documentElement.classList.add("dock-on");
  }
  location.hash = "#/archive"; await sleep(400);
  location.hash = "#/saved/list"; await sleep(900);
  const sc = () => document.querySelector(".pl-vorzimmer-lt-scroll");
  const imgsOk = () => [...document.querySelectorAll("#main img")].every((i) => !i.getAttribute("src") || i.complete);
  await until(imgsOk, 8000); await document.fonts.ready; await sleep(Number(q.get("settle") || 1200));
  for (const where of (q.get("scroll") || "top").split(",")) {
    const el = sc();
    if (where === "corr" && el) { const c = document.querySelector(".pl-vorzimmer-lt-corr"); if (c) el.scrollTop += c.getBoundingClientRect().top - 300; } // 捲到第一張有「更正」的剪報
    else if (where === "end") { if (el) el.scrollTop = el.scrollHeight; else scrollTo(0, document.documentElement.scrollHeight); }
    else if (el) el.scrollTop = 0; else scrollTo(0, 0);
    await sleep(700); await until(imgsOk, 5000); await sleep(400);
    if (q.get("geo") === "1") {
      const cs = getComputedStyle(document.documentElement), line = innerHeight - (parseFloat(cs.getPropertyValue("--nav-h")) || 0) - (h || 0);
      const vis = (r) => r.bottom > 0 && r.top < innerHeight && r.width > 0;
      const rows = [...document.querySelectorAll("#main a[href], #main button, [data-sv-back]")].map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => vis(r)).map(([el, r]) => {
        // 看得到的那一段：被底下插袋蓋住的不算（elementFromPoint 打到的是它自己或它裡面才算點得到）
        const pts = [[r.left + r.width / 2, Math.min(r.bottom - 2, line - 2)], [r.left + r.width / 2, Math.max(r.top + 2, 2)]];
        const hit = pts.some(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e === el || el.contains(e)); });
        const lowest = (() => { for (let y = Math.min(r.bottom - 1, innerHeight - 1); y > r.top; y -= 2) { const e = document.elementFromPoint(r.left + r.width / 2, y); if (e && (e === el || el.contains(e))) return y; } return null; })();
        const back = el.matches("[data-sv-back], [data-back]");
        const bb = document.querySelector("[data-sv-back], [data-back]")?.getBoundingClientRect(); // 返回鍵的實際方框：點得到的那段跟它相交才算擋到
        const onBack = bb && lowest != null && r.left < bb.right && r.right > bb.left && lowest > bb.top && r.top < bb.bottom;
        const bad = !back && hit && lowest != null && (lowest > line + .5 || onBack);
        return `${back ? "返回" : bad ? "紅" : hit ? "對" : "蓋住"} ${(el.getAttribute("href") || el.tagName).slice(0, 24)} y${r.top.toFixed(0)}–${r.bottom.toFixed(0)} 點得到到 y${lowest ?? "-"} x${r.left.toFixed(0)}–${r.right.toFixed(0)}`;
      });
      post(`LOG geo ${tag}n${n}_${where} 視窗 ${innerWidth}×${innerHeight} 線 ${line.toFixed(0)} scrollTop ${el ? el.scrollTop.toFixed(0) + "/" + (el.scrollHeight - el.clientHeight) : scrollY}｜${rows.join("｜")}`);
    }
    await shot(`${dir}/${tag}n${n}_${where}.png`);
    post(`LOG shot ${tag}n${n}_${where} ${location.hash} 篇數 ${document.querySelectorAll("#main [href^='#/a/']").length}`);
  }
  // 下一個 n：換資料重載，從頭跑（step 帶在網址上）
  const u = new URL(location.href); u.searchParams.set("step", String(step + 1));
  if (ns[step + 1] === undefined) { post("END shots"); return; }
  localStorage.setItem("rm.saved", JSON.stringify(keys.slice(0, ns[step + 1])));
  location.replace(u.toString().replace(/#.*$/, "") + "#/saved"); // 網址的 step 換了：整頁重載
})();
