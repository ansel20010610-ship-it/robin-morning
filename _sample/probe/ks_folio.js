// 二、5 版畫冊（#/prints/folio，prints.js printsFolioView）：用真的 PointerEvent 走一遍、截圖、斷言（施工 B 12-08）。
// room_walk.js 的「翻看」送合成 touch，聽 PointerEvent 的頁掀不動（踩過的坑）；這支自己送 PointerEvent，並斷言 data-at／data-mode／網址真的換了。
// go=ks_folio&dir=<截圖夾>&tag=<檔名前綴>&t=<台北分鐘>[&only=real,many,n0,n1,fresh][&shots=0]
// 每一步一行「LOG 步 名稱 對／紅 …」，最後一行「END ks_folio 對 N 紅 M」。截圖 <dir>/<tag><名>.png（402×874）。
// 資料：real＝app 自己的 prints()（pl_probe 種的 rm.read，真的 8 篇以內）；many＝真的那幾篇輪著配 36 個假日期（直接叫 printsFolioView，
// 只看樣子與翻頁，不寫 localStorage）；n0＝空的；n1＝一張；fresh＝8 張、新到第 0 張、身上蓋一層假幕（.pl-sv-veil），看「到了」在幕拿掉之後。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search), dir = q.get("dir"), tag = q.get("tag") || "";
  // ext=1：沒有 harness 時（headless Chromium 等外面的驅動）：要截圖就把路徑放在 window.__wantShot，等外面截好叫 window.__shot()
  const shot = q.get("ext") === "1" ? (path) => new Promise((r) => { window.__shot = () => { window.__wantShot = ""; r(); }; window.__wantShot = path; }) : window.__probe.shot;
  const only = (q.get("only") || "real,many,n0,n1,fresh").split(","), doShots = q.get("shots") !== "0";
  const KS = "pl-kupferstich";
  const P = await import("../../assets/prints.js");
  let good = 0, bad = 0;
  const ok = (name, cond, more = "") => { if (cond) good++; else bad++; post(`LOG 步 ${name} ${cond ? "對" : "紅"} ${more}`); return cond; };
  const until = async (f, max = 8000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(20); } return false; };
  const root = () => document.querySelector(`.${KS}-sv`);
  const st = () => { const r = root(); return r ? `mode=${r.dataset.mode} at=${r.dataset.at} hash=${location.hash}` : `沒有版畫冊 hash=${location.hash}`; };
  const etched = () => { const r = root(); return r ? `etch ${r.querySelectorAll(`.${KS}-etch canvas.${KS}-in`).length} raw ${r.querySelectorAll(`.${KS}-etch.raw`).length} 等 ${r.querySelectorAll(`.${KS}-etch img`).length}` : ""; };
  const settle = async (ms = 700) => { await sleep(ms); await until(() => { const r = root(); return !r || ![...r.querySelectorAll(`.${KS}-etch img`)].some((i) => i.getAttribute("src") && !i.complete); }, 6000); await sleep(250); };
  const snap = async (name) => { if (!doShots || !dir) return; await document.fonts.ready; await shot(`${dir}/${tag}${name}.png`); post(`LOG shot ${tag}${name} ${st()} ${etched()}`); };
  // 手指：PointerEvent 從手指下的元素冒泡（mountSub 聽 root）
  const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 21, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch" }));
  const press = (x, y) => { const el = document.elementFromPoint(x, y) || document.body; pe(el, "pointerdown", x, y); return el; };
  const moveTo = async (el, x0, y0, x1, y1, ms = 260, steps = 14) => { for (let k = 1; k <= steps; k++) { await sleep(ms / steps); pe(el, "pointermove", x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps); } };
  const drag = async (x0, y0, x1, y1, ms, steps) => { const el = press(x0, y0); await moveTo(el, x0, y0, x1, y1, ms, steps); pe(el, "pointerup", x1, y1); };
  const tap = async (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 60);
    const t = document.elementFromPoint(x, y) || el;
    pe(t, "pointerdown", x, y); await sleep(60); pe(t, "pointerup", x, y);
    t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
    return true;
  };
  const fps = (t0) => window.__stat(t0, performance.now());
  // 可點的東西與重要的字：下緣在 y 702 以上；左下返回鍵 x 4～48 不放可點的東西、返回鍵正中點下去是它自己（攤開的小張是捲動的內容、捲動中會經過線下與返回鍵底下，不算；捲到底時最後一排要在線以上）；名字有沒有被截（scrollWidth > clientWidth）
  const sc0 = (r) => { const s = r.querySelector(`.${KS}-scroll`); return !!s && s.scrollTop + s.clientHeight >= s.scrollHeight - 2; }; // 攤開捲到底了
  const geo = (name) => {
    const line = 702; // 子畫面規格：可點的東西與重要的字在 CSS y 702 以上（402×874）
    const r = root(); if (!r) return;
    const hit = [...r.querySelectorAll(`button, a.${KS}-sh, .${KS}-brass`)].filter((e) => getComputedStyle(e).visibility !== "hidden" && !e.closest(`.${KS}-off`) && !e.closest("[inert]"));
    const rows = hit.map((e) => { const b = e.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return null; const nm = (e.className.baseVal ?? e.className).toString().replace(/pl-kupferstich-/g, "").split(" ")[0]; const vis = e.matches(`.${KS}-mi`) ? b.top < line - 20 : true; const end = e.matches(`.${KS}-mi`) && Number(e.dataset.k) >= r.querySelectorAll(`.${KS}-mi`).length - 2 && sc0(r); const bad = vis && (!e.matches(`.${KS}-mi`) || end) && (Math.min(b.bottom, innerHeight) > line + .5 || (b.left < 48 && b.bottom > innerHeight - 140)); return `${bad ? "紅" : "對"} ${nm} y${b.top.toFixed(0)}–${b.bottom.toFixed(0)} x${b.left.toFixed(0)}–${b.right.toFixed(0)}`; }).filter(Boolean);
    const bk = document.querySelector("[data-sv-back]"), bb = bk?.getBoundingClientRect(), top0 = bb && document.elementFromPoint(bb.left + bb.width / 2, bb.top + bb.height / 2);
    if (bb && !(top0 && bk.contains(top0))) rows.push(`紅 返回鍵被蓋住（最上面是 ${top0?.className || top0?.tagName}）`);
    const cut = [...r.querySelectorAll(`.${KS}-nzh, .${KS}-en, .${KS}-brass b, .${KS}-pn .c`)].filter((e) => !e.closest(`.${KS}-off`) && e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => `「${e.textContent}」${e.scrollWidth}>${e.clientWidth}`);
    ok(`geo ${name}`, !rows.some((x) => x.startsWith("紅")), `線 ${line.toFixed(0)}｜${rows.slice(0, 14).join("｜")}${cut.length ? `｜被截的字 ${cut.join("、")}` : "｜沒有被截的字"}`);
  };
  const W = innerWidth, Hh = innerHeight;
  const mid = () => { const s = root()?.querySelector(`.${KS}-sh[aria-hidden="false"]`); const b = s?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + b.height * .45 } : { x: W / 2, y: Hh * .4 }; };
  const fakeList = (base, n) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2027, 0, 31) - i * 864e5 * 3).toISOString().slice(0, 10), a: base[i % base.length].a }));
  const mount = (list, extra = {}) => { const main = document.querySelector("#main"); return P.printsFolioView(main, { list, back: "#/prints", site: "知更鳥", ...extra }); };
  post(`LOG ks_folio t=${q.get("t")} 視窗 ${W}×${Hh} dpr ${devicePixelRatio} only=${only.join(",")}`);

  // ——— real：app 自己的路由 ———
  if (only.includes("real") || only.includes("many") || only.includes("fresh")) {
    P.resetPrints(); // 從宮殿進來＝全部攤開（app.js：cameFrom 是宮殿站時 resetPrints）
    location.hash = "#/archive"; await sleep(500);
    location.hash = "#/prints"; await sleep(1800); // 畫架站（kupferstich.easel）
    location.hash = "#/prints/folio"; await settle(1200);
    const n = root()?.querySelectorAll(`.${KS}-mi`).length || 0;
    ok("real 入口是全部攤開", root()?.dataset.mode === "all", `${st()} 小張 ${n}`);
  }
  if (only.includes("real")) {
    await snap("real_all"); geo("real_all");
    // 點第 3 張（index 2）→ 皮革夾、最上面是它
    const m2 = root().querySelector(`.${KS}-mi[data-k="2"]`);
    let t0 = performance.now(); await tap(m2); await until(() => root()?.dataset.mode === "one" && root()?.dataset.at === "2"); await sleep(500);
    ok("real 點一張進皮革夾", root()?.dataset.mode === "one" && root()?.dataset.at === "2", `${st()}｜${fps(t0)}`);
    await settle(300); await snap("real_one"); geo("real_one");
    // 手指往左拖一半停住（截「翻到一半」），放開＝下一張
    let c = mid(); let el = press(c.x + 110, c.y); await moveTo(el, c.x + 110, c.y, c.x - 60, c.y, 220, 10); await sleep(250);
    await snap("real_mid_fwd");
    t0 = performance.now(); await moveTo(el, c.x - 60, c.y, c.x - 90, c.y, 40, 2); pe(el, "pointerup", c.x - 90, c.y);
    await until(() => root()?.dataset.at === "3"); await sleep(500);
    ok("real 往左拖＝下一張", root()?.dataset.at === "3", `${st()}｜${fps(t0)}`);
    // 往右拖一小段（不到三分之一、慢）放開＝彈回
    c = mid(); t0 = performance.now(); await drag(c.x - 100, c.y, c.x - 40, c.y, 500, 14); await sleep(600);
    ok("real 拖一點點放開＝彈回", root()?.dataset.at === "3", `${st()}｜${fps(t0)}`);
    // 往右拖過三分之一：上一張放回來；停在一半截圖
    c = mid(); el = press(c.x - 120, c.y); await moveTo(el, c.x - 120, c.y, c.x + 60, c.y, 220, 10); await sleep(250);
    await snap("real_mid_back");
    t0 = performance.now(); await moveTo(el, c.x + 60, c.y, c.x + 90, c.y, 40, 2); pe(el, "pointerup", c.x + 90, c.y);
    await until(() => root()?.dataset.at === "2"); await sleep(500);
    ok("real 往右拖＝上一張", root()?.dataset.at === "2", `${st()}｜${fps(t0)}`);
    // › 與 ‹
    t0 = performance.now(); await tap(root().querySelector('[data-sv-turn="1"]')); await until(() => root()?.dataset.at === "3"); await sleep(500);
    ok("real › 下一張", root()?.dataset.at === "3", `${st()}｜${fps(t0)}`);
    await tap(root().querySelector('[data-sv-turn="-1"]')); await until(() => root()?.dataset.at === "2"); await sleep(500);
    ok("real ‹ 上一張", root()?.dataset.at === "2", st());
    // 骰子
    const before = root().dataset.at; t0 = performance.now();
    await tap(root().querySelector(`.${KS}-one [data-ks-die]`)); await until(() => root()?.dataset.at !== before, 3000); await sleep(900);
    ok("real 骰子換一張", root()?.dataset.at !== before && root()?.dataset.mode === "one", `${before}→${st()}｜${fps(t0)}`);
    // 銅牌：全部攤開，再從攤開的銅牌收回
    const at1 = root().dataset.at;
    t0 = performance.now(); await tap(root().querySelector(`.${KS}-one [data-ks-all]`)); await until(() => root()?.dataset.mode === "all"); await sleep(600);
    ok("real 銅牌＝全部攤開", root()?.dataset.mode === "all", `${st()}｜${fps(t0)}`);
    await tap(root().querySelector(`.${KS}-all [data-ks-all]`)); await until(() => root()?.dataset.mode === "one"); await sleep(600);
    ok("real 攤開的銅牌＝收回、同一張", root()?.dataset.mode === "one" && root()?.dataset.at === at1, st());
    // 攤開裡的骰子
    await tap(root().querySelector(`.${KS}-one [data-ks-all]`)); await until(() => root()?.dataset.mode === "all"); await sleep(600);
    await tap(root().querySelector(`.${KS}-all [data-ks-die]`)); await until(() => root()?.dataset.mode === "one"); await sleep(700);
    ok("real 攤開裡的骰子＝抽一張進夾", root()?.dataset.mode === "one" && root()?.dataset.at !== at1, `${at1}→${st()}`);
    // 點版畫開文章，返回停在同一張、還在夾裡
    const at2 = root().dataset.at, href = root().querySelector(`.${KS}-sh[aria-hidden="false"]`)?.getAttribute("href");
    await tap(root().querySelector(`.${KS}-sh[aria-hidden="false"]`)); await until(() => location.hash.startsWith("#/a/"), 4000); await sleep(1200);
    ok("real 點版畫開文章", location.hash === href, `${location.hash} 要 ${href}`);
    history.back(); await until(() => root() && location.hash === "#/prints/folio", 5000); await settle(600);
    ok("real 文章返回停在同一張、還在夾裡", root()?.dataset.at === at2 && root()?.dataset.mode === "one", `${st()} 要 at=${at2}`);
    await snap("real_back_from_article");
    // 往上滑＝返回（回到畫架站 #/prints）
    t0 = performance.now(); await drag(W / 2, Hh * .55, W / 2 + 6, Hh * .55 - 160, 260, 12);
    await until(() => location.hash === "#/prints", 4000); await sleep(1500);
    ok("real 往上滑＝返回畫架站", location.hash === "#/prints", `${location.hash}｜leave 層 ${document.querySelectorAll("body > .pl-sv-leave").length}｜${fps(t0)}`);
    // 從畫架站再進來＝全部攤開（app.js resetPrints）
    location.hash = "#/prints/folio"; await settle(900);
    ok("real 從畫架站再進來＝全部攤開", root()?.dataset.mode === "all", st());
    // 攤開時橫滑不翻（頁碼不變），之後收回還是原來那張
    const at3 = root().dataset.at;
    await drag(W * .8, Hh * .35, W * .2, Hh * .36, 220, 10); await sleep(600);
    await tap(root().querySelector(`.${KS}-all [data-ks-all]`)); await until(() => root()?.dataset.mode === "one"); await sleep(600);
    ok("real 攤開時橫滑不換張", root()?.dataset.at === at3, `${st()} 要 at=${at3}`);
    // 返回鍵
    await tap(root().querySelector("[data-sv-back]")); await until(() => location.hash === "#/prints", 4000); await sleep(1200);
    ok("real 返回鍵＝畫架站", location.hash === "#/prints", location.hash);
  }

  // 下面幾種直接叫 printsFolioView（app 的資料只有真的幾篇）
  let list8 = []; // 從 app 的資料重建 list（同 app.js prints()）：讀過的建築
  if (only.some((x) => ["many", "n1", "fresh"].includes(x))) {
    const idx = await fetch("content/index.json").then((r) => r.json()), read = new Set(JSON.parse(localStorage.getItem("rm.read") || "[]"));
    list8 = idx.issues.flatMap((i) => (i.articles || []).filter((a) => a.column === "architecture" && read.has(`${i.date}/architecture`)).map((a) => ({ date: i.date, a }))).sort((x, y) => y.date.localeCompare(x.date));
    post(`LOG 真的建築 ${list8.length} 篇 ${list8.map((x) => x.a.name_zh || x.a.topic_key).join("、")}`);
  }
  location.hash = "#/archive"; await sleep(600);

  if (only.includes("many") && list8.length) {
    const many = fakeList(list8, 36);
    P.resetPrints(); P.toTop(many[0].date); mount(many); await settle(1500);
    ok("many 36 張入口是全部攤開", root()?.dataset.mode === "all" && root().querySelectorAll(`.${KS}-mi`).length === 36, st());
    await snap("many_all_top"); geo("many_all_top");
    const sc = root().querySelector(`.${KS}-scroll`);
    let t0 = performance.now();
    for (let y = 0; y <= sc.scrollHeight; y += 60) { sc.scrollTop = y; await sleep(16); }
    ok("many 捲到底", sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2, `scroll ${sc.scrollTop}/${sc.scrollHeight}｜${fps(t0)}`);
    await settle(900); await snap("many_all_end"); geo("many_all_end");
    t0 = performance.now(); await tap(root().querySelector(`.${KS}-mi[data-k="33"]`)); await until(() => root()?.dataset.mode === "one"); await sleep(600);
    ok("many 點第 34 張進夾", root()?.dataset.at === "33", `${st()}｜${fps(t0)}`);
    await settle(400); await snap("many_one"); geo("many_one");
    const c = mid(); const el = press(c.x + 110, c.y); await moveTo(el, c.x + 110, c.y, c.x - 50, c.y, 220, 10); await sleep(250);
    await snap("many_mid"); pe(el, "pointerup", c.x - 80, c.y); await until(() => root()?.dataset.at === "34"); await sleep(500);
    ok("many 往左拖＝下一張", root()?.dataset.at === "34", st());
    // 最後一張再往左：拉不動、彈回
    await tap(root().querySelector('[data-sv-turn="1"]')); await sleep(600);
    const c2 = mid(); await drag(c2.x + 100, c2.y, c2.x - 120, c2.y, 260, 12); await sleep(700);
    ok("many 最後一張往左拉不動", root()?.dataset.at === "35", st());
    // 收回攤開：那張縮回它的位置（看得見）
    await tap(root().querySelector(`.${KS}-one [data-ks-all]`)); await until(() => root()?.dataset.mode === "all"); await sleep(700);
    const mb = root().querySelector(`.${KS}-mi[data-k="35"]`)?.getBoundingClientRect();
    ok("many 收回攤開時那張在眼前", root()?.dataset.mode === "all" && mb && mb.top >= 0 && mb.bottom <= Hh, `${st()} y${mb?.top.toFixed(0)}–${mb?.bottom.toFixed(0)}`);
    await snap("many_all_back");
    location.hash = "#/archive"; await sleep(600);
  }
  if (only.includes("n0")) {
    mount([]); await settle(900);
    ok("n0 空的冊子", root()?.dataset.mode === "one" && /讀完一篇建築，\s*就會收進一張版畫。/.test(root()?.querySelector(`.${KS}-empty`)?.textContent || "") && /還沒有版畫/.test(root()?.textContent || ""), st());
    await snap("n0"); geo("n0");
    await drag(W * .8, Hh * .4, W * .2, Hh * .41, 220, 10); await sleep(500);
    ok("n0 橫滑沒事", root()?.dataset.mode === "one", st());
    location.hash = "#/archive"; await sleep(600);
  }
  if (only.includes("n1") && list8.length) {
    P.resetPrints(); mount(list8.slice(0, 1)); await settle(1200);
    ok("n1 一張：直接在夾裡、沒有翻與骰子", root()?.dataset.mode === "one" && !root().querySelector("[data-ks-die]") && !root().querySelector("[data-sv-turn]"), st());
    await snap("n1"); geo("n1");
    await drag(W * .8, Hh * .35, W * .2, Hh * .36, 220, 10); await sleep(500);
    ok("n1 橫滑沒事", root()?.dataset.at === "0", st());
    location.hash = "#/archive"; await sleep(600);
  }
  if (only.includes("fresh") && list8.length) {
    // 假幕：引擎推近時放在 body 底下最上層的那一層
    const veil = document.createElement("div"); veil.className = "pl-sv-veil"; veil.style.cssText = "position:fixed;inset:0;z-index:40;background:#1a2436;opacity:1"; document.body.append(veil);
    let veilGone = 0, seenAt = 0; const mo = new MutationObserver(() => { if (!veil.isConnected && !veilGone) veilGone = performance.now(); }); mo.observe(document.body, { childList: true });
    P.resetPrints(); P.toTop(list8[0].date);
    const t0 = performance.now(); let veilAtSeen = null; mount(list8, { fresh: list8[0].date, seen: () => { seenAt = performance.now(); veilAtSeen = veil.isConnected; } });
    await sleep(120); if (doShots && dir) await shot(`${dir}/${tag}fresh_veil.png`);
    await until(() => seenAt > 0, 3000); await sleep(200); await snap("fresh_drop"); await sleep(900);
    mo.disconnect();
    ok("fresh 幕先拿掉，到了才記看過、才落下", seenAt > 0 && veilAtSeen === false, `幕拿掉 +${(veilGone - t0).toFixed(0)} ms，記看過 +${(seenAt - t0).toFixed(0)} ms（記的那一刻幕還在：${veilAtSeen}）｜${fps(t0)}`);
    await snap("fresh_after");
    location.hash = "#/archive"; await sleep(600);
  }
  post(`END ks_folio 對 ${good} 紅 ${bad}`);
})();
