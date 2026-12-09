// 二、5 前廳信插 #/saved/list 互動探針（施工 C）：PointerEvent，斷言網址與捲動位置真的換了／留著。
// go=lt_tap&n=<收進來的篇數>
// 走法：#/saved → #/saved/list（照真的路：返回才回得到前廳）。
//  n 捲得動（30、100）：① 捲到中間，點一張剪報（pointerdown/up＋click）→ 進文章 → history.back() → 回信插，scrollTop 一樣、那張縮圖有 src
//   ② 在捲動區往上拖（PointerEvent）→ 不返回（上下滑歸捲動）③ 捲到 1500 按返回鍵 → #/saved；100 ms 內 body 底下 leave 層裡的內捲還在 1500
//  n 捲不動（0、1）：④ 往上拖 120 px → 返回 #/saved（subview 往上滑退回）
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  document.startViewTransition = null;
  const until = async (f, max = 8000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(30); } return false; };
  const idx = await fetch("content/index.json").then((r) => r.json());
  const keys = []; for (const i of idx.issues) for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`);
  const n = Number(q.get("n") || 30), want = JSON.stringify(keys.slice(0, n));
  if (localStorage.getItem("rm.saved") !== want) { localStorage.setItem("rm.saved", want); location.reload(); return; }
  const ok = (c, msg) => post(`LOG ${c ? "對" : "紅"} n${n} ${msg}`);
  const sc = () => document.querySelector(".pl-vorzimmer-lt-scroll"), root = () => document.querySelector(".pl-vorzimmer-lt");
  const ptr = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0, buttons: type === "pointerup" ? 0 : 1 }));
  const drag = async (el, x, y0, y1) => { ptr(el, "pointerdown", x, y0); for (let k = 1; k <= 8; k++) { await sleep(16); ptr(el, "pointermove", x, y0 + ((y1 - y0) * k) / 8); } ptr(el, "pointerup", x, y1); await sleep(60); };
  const open = async () => { location.hash = "#/saved"; await sleep(2500); location.hash = "#/saved/list"; await until(() => root()); await sleep(1500); };
  await open();
  const can = sc().scrollHeight > sc().clientHeight + 1;
  ok(root().classList.contains("pl-vorzimmer-lt-can") === can, `捲得動=${can}，root 的 -can class=${root().classList.contains("pl-vorzimmer-lt-can")}，touch-action=${getComputedStyle(sc()).touchAction}`);
  ok(document.querySelectorAll("#main [href^='#/a/']").length === n, `剪報張數 ${document.querySelectorAll("#main [href^='#/a/']").length}`);
  if (can) {
    // ①
    sc().scrollTop = Math.min(2000, sc().scrollHeight - sc().clientHeight); await sleep(500);
    const t0 = sc().scrollTop, v = sc().getBoundingClientRect();
    const mid = [...document.querySelectorAll(".pl-vorzimmer-lt-clip")].filter((e) => { const r = e.getBoundingClientRect(); return r.top > v.top + 40 && r.bottom < v.bottom - 120; });
    const a = mid.find((e) => e.querySelector("img")) || mid[0]; // 有縮圖的那張優先（看退回時它有沒有 src）
    const href = a.getAttribute("href"), r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 50;
    const hit = document.elementFromPoint(x, y);
    ptr(hit, "pointerdown", x, y); await sleep(40); ptr(hit, "pointerup", x, y); hit.click();
    ok(await until(() => location.hash === href, 4000), `點剪報 → ${location.hash}（要 ${href}）`);
    await sleep(1500); history.back();
    await until(() => location.hash === "#/saved/list" && root(), 5000); await sleep(300);
    const t1 = sc()?.scrollTop;
    ok(Math.abs(t1 - t0) <= 2, `文章返回：scrollTop ${t0} → ${t1}`);
    const im = document.querySelector(`.pl-vorzimmer-lt-clip[href="${href}"] img`);
    ok(!im || Boolean(im.getAttribute("src")), `那張的縮圖 ${im ? (im.getAttribute("src") ? "有 src" : "沒 src") : "（沒有縮圖）"}`);
    await sleep(800);
    const lazy = [...document.querySelectorAll(".pl-vorzimmer-lt-th img")].filter((i) => !i.getAttribute("src")).length;
    post(`LOG n${n} 還沒補 src 的縮圖 ${lazy} 張（捲近才補）`);
    // ②
    const t2 = sc().scrollTop, vv = sc().getBoundingClientRect();
    await drag(sc(), vv.left + vv.width / 2, vv.top + 500, vv.top + 300);
    await sleep(400);
    ok(location.hash === "#/saved/list", `捲動區往上拖 200 px：網址 ${location.hash}（不返回）scrollTop ${t2}→${sc().scrollTop}（合成事件不會真的捲）`);
    // ③
    sc().scrollTop = 1500; await sleep(300);
    const back = document.querySelector("[data-sv-back]"); back.click();
    await sleep(60);
    const lay = document.querySelector("body > .pl-sv-leave .pl-vorzimmer-lt-scroll");
    ok(location.hash === "#/saved", `返回鍵 → ${location.hash}`);
    ok(!lay || Math.abs(lay.scrollTop - 1500) <= 2, `回房間那一層裡的內捲 ${lay ? lay.scrollTop : "（沒有 leave 層）"}（要 1500）`);
  } else {
    // ④
    const v = root().getBoundingClientRect(), el = document.elementFromPoint(v.left + v.width / 2, v.top + 400) || root();
    await drag(el, v.left + v.width / 2, v.top + 450, v.top + 300);
    ok(await until(() => location.hash === "#/saved", 3000), `往上拖 150 px（捲不動）→ ${location.hash}（要 #/saved）`);
  }
  post("END tap");
})();
