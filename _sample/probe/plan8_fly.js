// 一、8：近看平面圖點房間——直接換場、房名飛下來（enfilade.js flyCut）。真點平面圖的熱區（<i>.click()，走 rooms/vorzimmer.js 的點擊與網址），
// 不叫 walkTo。go=plan8_fly&t=<台北分鐘>&slot=<noon|night>&mode=<measure|checks|shots>[&n=2][&dock=1][&dir=<截圖夾>]
//   measure  每段一行（verify_room.py 第 8 項的格式，行尾「#/網址→#/網址」；標記 [cut]＝換場＋飛字、[cut-fade]＝只淡出沒飛字，
//            都不是深度重投影；有走路畫面就照 room_walk.js 標 [gl]／[2d]）：平面圖→錢幣陳列室、返回；平面圖→書房、返回；平面圖→前廳；
//            最後從單張郵票 #/stamp/<日期> 點下方導覽列「收藏」快走回前廳。每段落地後查：站、網址、房名、只剩一張站圖、複本拿掉了。
//   checks   行為：換的當中按返回、按收藏；點平面圖上的前廳；前廳門檻點平面圖（要轉身走）；平面圖的返回箭頭（要轉身走）；減少動態；
//            走開以後再返回（要走路）；平面圖上的連結。
//   shots    平面圖→錢幣陳列室，飛字停在 30%、60%、90%、99.9%（落地前一格）各截一張（GRAB），再截落地；dock=1 時蓋假播放列。
// 「start」＝點下去到飛字（或淡出）真的開始動（圖解好）；move＝開始動到落地；all＝點下去到落地後 1 秒。
(async () => {
  const { post, sleep, grab } = window.__probe, q = new URLSearchParams(location.search);
  const mode = q.get("mode") || "measure", slot = q.get("slot") || "?", N = Math.max(1, Number(q.get("n") || 2)), dock = q.get("dock") === "1", dir = q.get("dir") || "";
  const ef = await import("../../assets/enfilade.js"), P = await import("../../assets/palace/suite.js");
  const pl = () => document.querySelector(".pl");
  const at = () => pl()?.dataset.at;
  const clock = () => new Date(Date.now() + 288e5).toISOString().slice(11, 19);
  const out = [], chk = [];
  const until = async (f, max = 15000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(16); } return false; };
  const sts = () => document.querySelectorAll(".pl-box > .pl-st");
  const quiet = () => !document.querySelector(".pl.moving, .pl-walk, .pl-fly") && sts().length === 1;
  const still = (id) => at() === id && quiet();
  const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  const ADDR = (id) => (id === P.ORDER[0] ? "#/saved" : id === "vorzimmer.plan" ? "#/saved/plan" : `#/saved/${P.ST[id].room}`);
  if (dock) { // 驗收台的假播放列（照 預覽站/preview_bar.js 的做法，不載它）：同位置的假條、--dock-h、html.dock-on
    const root = document.documentElement, fake = document.createElement("div");
    fake.setAttribute("style", "position:fixed;left:0;right:0;z-index:29;bottom:calc(var(--nav-h,58px) + env(safe-area-inset-bottom,0px));height:80px;display:flex;align-items:center;justify-content:center;background:#241d17;color:#e8dcc4;font:12px/1.2 system-ui,sans-serif;border-top:1px solid rgba(255,255,255,.14);pointer-events:none");
    fake.textContent = "假播放列 80 px"; document.body.appendChild(fake);
    root.style.setProperty("--dock-h", "80px"); root.classList.add("dock-on");
  }
  post(`LOG plan8_fly mode ${mode} slot ${slot} t ${q.get("t")} n ${N} dock ${dock ? 1 : 0}｜gl ${JSON.stringify(ef.glInfo().gpu)}`);

  // ——— 到平面圖（不計入）———
  const toPlan = async () => {
    if (still("vorzimmer.plan")) return true;
    if (location.hash !== "#/saved") { location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(600); }
    location.hash = "#/saved/plan"; const ok = await until(() => still("vorzimmer.plan") && document.querySelector(".pl-vorzimmer-hot a"), 20000);
    await sleep(1300); return ok;
  };
  const link = (href) => document.querySelector(`.pl-vorzimmer-hot a[href="${href}"]`);
  const tapLink = (href) => { const a = link(href); if (!a) return false; (a.querySelector("i") || a).click(); return true; };
  const navSaved = () => document.querySelector('#nav a[href="#/saved"]').click();

  // ——— 量一段 ———
  const seg = async (label, fire, pair, target, { rest = 1300, max = 20000 } = {}) => {
    const c0 = clock(), t0 = performance.now(), st = { fly: 0, run: 0, end: 0, walk: [], fade: 0, ats: [at()], sid: null };
    const id = setInterval(() => {
      const now = performance.now() - t0, fl = document.querySelector(".pl-fly"), w = document.querySelector(".pl-walk");
      if (fl && !st.fly) st.fly = now;
      if (sts().length > 1 && !st.fade) st.fade = now;
      if (!st.run && [...document.querySelectorAll(".pl-fly b > span, .pl-box > .pl-st")].some((e) => e.getAnimations().some((a) => a.playState === "running"))) st.run = now;
      if (w) { const k = w.classList.contains("pl-glw") ? "gl" : "2d"; if (!st.run) st.run = now; if (st.walk[st.walk.length - 1] !== k) st.walk.push(k); }
      if (at() && st.ats[st.ats.length - 1] !== at()) st.ats.push(at());
      if (!st.sid && document.querySelector(".pl-box > .pl-st")) st.sid = document.querySelector(".pl-box > .pl-st").dataset.id; // 宮殿一畫出來的那張站圖（data-at 在同一段程式裡就換成目的地了）
      if ((st.fly || st.fade || st.walk.length || st.ats.length > 1) && !st.end && at() === target && quiet()) st.end = now; // （減少動態：沒有畫面在動，站一換、靜下來就算到）
    }, 4);
    fire();
    await until(() => st.end > 0, max);
    const tEnd = st.end || performance.now() - t0;
    await sleep(rest); clearInterval(id);
    const tag = st.walk.length ? st.walk.join(">") : st.fly ? "cut" : st.fade ? "cut-fade" : "none";
    const mv = window.__stat(t0 + (st.run || 0), t0 + tEnd), all = window.__stat(t0, t0 + tEnd + 1000);
    out.push(`${c0}–${clock()} ${label.padEnd(30)} [${tag}] start +${(st.run || 0).toFixed(0)}ms move ${mv} | all ${all}  ${pair}${st.end ? "" : `  （沒到 ${target}，停在 ${at()}）`}`);
    return st;
  };
  // 落地以後查：站、網址、房名（看得到、字對）、只剩一張站圖、複本拿掉、熱區回來
  const verify = (tag, target) => {
    const nm = pl()?.querySelector(".pl-name"), cs = nm && getComputedStyle(nm), room = P.ST[target]?.room, N2 = P.NAMES[room] || ["", ""];
    const bad = [];
    if (at() !== target) bad.push(`站 ${at()}`);
    if (location.hash !== ADDR(target)) bad.push(`網址 ${location.hash}`);
    if (sts().length !== 1 || sts()[0].dataset.id !== target) bad.push(`站圖 ${[...sts()].map((s) => s.dataset.id).join(",")}`);
    if (document.querySelector(".pl-fly")) bad.push("複本還在");
    if (nm?.dataset.room !== room) bad.push(`房名 data-room ${nm?.dataset.room}`);
    const want = P.ST[target]?.kind === "axis" && !dock;
    const shown = cs && cs.visibility === "visible" && Number(cs.opacity) > 0.99;
    if (want !== Boolean(shown)) bad.push(`房名${want ? "沒" : "還"}顯示（visibility ${cs?.visibility} opacity ${cs?.opacity} 行內 ${nm?.style.cssText || "-"}）`);
    if (want && nm.textContent.replace(/\s/g, "") !== (N2[0] + N2[1]).replace(/\s/g, "")) bad.push(`房名字 ${nm.textContent}`);
    if (target === "vorzimmer.plan" ? !document.querySelector(".pl-vorzimmer-hot a") : !(pl().querySelector(".pl-hot a") || !(P.ST[target].hot || []).length)) bad.push("熱區沒回來");
    chk.push(`# 檢查 ${tag}：${bad.length ? "紅 " + bad.join("；") : "綠"}`);
  };
  // 交棒對位：照引擎的做法做一份複本，量 span 的左緣與真的房名每個字的左緣（Range）、德文那一行的框
  const handoff = (tag) => {
    const nm = pl().querySelector(".pl-name"), b = nm.querySelector("b"), tn = b.firstChild, chars = [...b.textContent];
    if (!tn) return;
    const real = chars.map((c, j) => { const r = document.createRange(); r.setStart(tn, j); r.setEnd(tn, j + 1); return r.getBoundingClientRect(); });
    const cl = document.createElement("div"); cl.className = "pl-name pl-fly"; cl.innerHTML = `<b>${chars.map((c) => `<span>${c}</span>`).join("")}</b><i>${nm.querySelector("i").textContent}</i>`; pl().append(cl);
    const fk = [...cl.querySelectorAll("b > span")].map((s) => s.getBoundingClientRect()), i1 = nm.querySelector("i").getBoundingClientRect(), i2 = cl.querySelector("i").getBoundingClientRect();
    cl.remove();
    const dx = Math.max(...real.map((r, j) => Math.abs(r.left - fk[j].left))), dc = Math.max(...real.map((r, j) => Math.abs((r.top + r.bottom) / 2 - (fk[j].top + fk[j].bottom) / 2)));
    chk.push(`# 交棒對位 ${tag}：中文每字左緣差最多 ${dx.toFixed(2)} px、上下中心差最多 ${dc.toFixed(2)} px；德文框差 ${Math.abs(i1.left - i2.left).toFixed(2)}/${Math.abs(i1.top - i2.top).toFixed(2)} px（真的 b 高 ${real[0].height.toFixed(1)}、複本 span 高 ${fk[0].height.toFixed(1)}）`);
  };

  await sleep(1200);
  if (!(await toPlan())) { post(`END plan8_fly：到不了平面圖（在 ${at()}，網址 ${location.hash}；moving ${Boolean(document.querySelector(".pl.moving"))} 走 ${document.querySelectorAll(".pl-walk").length} 飛 ${document.querySelectorAll(".pl-fly").length} 站圖 ${[...sts()].map((x) => x.dataset.id).join(",")} 熱區 ${document.querySelectorAll(".pl-vorzimmer-hot a").length}）`); return; }
  chk.push(`# 平面圖的連結：${[...document.querySelectorAll(".pl-vorzimmer-hot a")].map((a) => `${a.getAttribute("href")}（${a.getAttribute("aria-label")}）`).join("、")}`);

  if (mode === "measure") {
    for (let i = 1; i <= N; i++) {
      for (const id of ["muenzkabinett.axis", "bibliothek.axis"]) {
        const room = P.ST[id].room;
        await toPlan();
        await seg(`plan tap ${room} ${i}`, () => tapLink(ADDR(id)), `#/saved/plan→${ADDR(id)}`, id);
        verify(`點 ${room} ${i}`, id); if (i === 1 && !dock) handoff(room);
        await sleep(400);
        await seg(`back to plan ${room} ${i}`, () => history.back(), `${ADDR(id)}→#/saved/plan`, "vorzimmer.plan");
        verify(`返回 ${room} ${i}`, "vorzimmer.plan");
      }
      await toPlan();
      await seg(`plan tap vorzimmer ${i}`, () => tapLink("#/saved"), "#/saved/plan→#/saved", "vorzimmer.axis");
      verify(`點 前廳 ${i}`, "vorzimmer.axis");
    }
    // 單張郵票按收藏：先畫在郵票冊站（muenzkabinett.album），再快走回前廳
    const dates = JSON.parse(localStorage.getItem("rm.digest.done") || "[]").sort();
    for (let i = 1; i <= N; i++) {
      const date = dates[dates.length - i];
      location.hash = `#/stamp/${date}`;
      await until(() => document.querySelector(".pl-muenzkabinett-stp") && !pl(), 10000); await sleep(1800);
      const s = await seg(`stamp home ${i}`, navSaved, `#/stamp/${date}→#/saved`, "vorzimmer.axis", { max: 25000 });
      chk.push(`# 檢查 stamp home ${i}：宮殿畫出來的第一張站圖 ${s.sid || "?"}，data-at 經過 ${s.ats.filter(Boolean).join(" → ")}；${s.walk.length ? "有走（" + s.walk.join(">") + "）" : "沒走"}`);
    }
  } else if (mode === "checks") {
    const log = (s) => chk.push(`# ${s}`);
    // 1. 換的當中按返回：落地，再倒回平面圖
    await toPlan();
    let s = await seg("tap muenz + back @250ms", () => { tapLink("#/saved/muenzkabinett"); setTimeout(() => history.back(), 250); }, "#/saved/plan→#/saved/muenzkabinett→#/saved/plan", "vorzimmer.plan", { max: 15000 });
    log(`換的當中按返回：經過 ${s.ats.join(" → ")}；${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}`); verify("換的當中按返回", "vorzimmer.plan");
    // 2. 換的當中按收藏：落地，再快走回前廳
    await toPlan();
    s = await seg("tap biblio + 收藏 @250ms", () => { tapLink("#/saved/bibliothek"); setTimeout(navSaved, 250); }, "#/saved/plan→#/saved/bibliothek→#/saved", "vorzimmer.axis", { max: 15000 });
    log(`換的當中按收藏：經過 ${s.ats.join(" → ")}；${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}`); verify("換的當中按收藏", "vorzimmer.axis");
    // 3. 點平面圖上的前廳：換場＋飛字；再在前廳門檻點平面圖：照舊轉身走（不倒著飛）
    await toPlan();
    s = await seg("tap 前廳 on plan", () => tapLink("#/saved"), "#/saved/plan→#/saved", "vorzimmer.axis");
    log(`點平面圖上的前廳：${s.fly ? "飛字" : "沒飛字"}、${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}`); verify("點前廳", "vorzimmer.axis");
    await sleep(800);
    const pa = document.querySelector('.pl-vorzimmer-hot a[href="#/saved/plan"]');
    s = await seg("axis tap plan (turn)", () => (pa?.querySelector("i") || pa)?.click(), "#/saved→#/saved/plan", "vorzimmer.plan");
    log(`前廳門檻點平面圖：${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}、${s.fly ? "飛字（錯）" : "沒飛字"}`);
    // 4. 平面圖的返回箭頭：照舊轉身走回門檻
    await sleep(800);
    s = await seg("plan back arrow (turn)", () => pl().querySelector(".pl-back").click(), "#/saved/plan→#/saved", "vorzimmer.axis");
    log(`平面圖返回箭頭：${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}、${s.fly ? "飛字（錯）" : "沒飛字"}`);
    // 5. 走開以後再返回平面圖：照舊走路
    await toPlan();
    await seg("plan tap muenz", () => tapLink("#/saved/muenzkabinett"), "#/saved/plan→#/saved/muenzkabinett", "muenzkabinett.axis");
    await sleep(600);
    location.hash = "#/medals"; await until(() => still("muenzkabinett.case"), 15000); await sleep(800);
    history.back(); await until(() => still("muenzkabinett.axis"), 15000); await sleep(800);
    s = await seg("moved, then back to plan", () => history.back(), "#/saved/muenzkabinett→#/saved/plan", "vorzimmer.plan", { max: 25000 });
    log(`走開以後返回平面圖：${s.walk.length ? "走路 " + s.walk.join(">") : "沒走路"}、${s.fly ? "飛字（錯）" : "沒飛字"}`); verify("走開以後返回", "vorzimmer.plan");
    // 6. 減少動態：直接換，不飛字、不淡出
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (m) => (/reduced-motion/.test(m) ? { matches: true, media: m, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(m));
    await toPlan();
    s = await seg("calm tap galerie", () => tapLink("#/saved/galerie"), "#/saved/plan→#/saved/galerie", "galerie.axis", { max: 4000 });
    log(`減少動態點長廊畫廊：${s.fly ? "飛字（錯）" : "沒飛字"}、${s.fade ? "淡出（錯）" : "沒淡出"}、${s.walk.length ? "走路（錯）" : "沒走路"}、到 ${at()}`); verify("減少動態", "galerie.axis");
    window.matchMedia = mm;
    // 7. 兩行德文（版畫室）：起飛的字框
    await toPlan();
    s = await seg("plan tap kupferstich", () => tapLink("#/saved/kupferstich"), "#/saved/plan→#/saved/kupferstich", "kupferstich.axis");
    verify("點 版畫室", "kupferstich.axis");
  } else if (mode === "align") { // 起飛那一格對不對得上刻字：停在 0、拿掉淡入（字全不透明）、平面圖不淡，截圖；每一間蓋好的都來一次
    const spanAnims = () => [...document.querySelectorAll(".pl-fly b > span")].flatMap((e) => e.getAnimations());
    for (const id of P.ORDER) {
      const room = P.ST[id].room;
      await toPlan();
      tapLink(ADDR(id));
      await until(() => spanAnims().some((a) => a.playState === "running"), 5000);
      const A = [...spanAnims(), ...[...document.querySelectorAll(".pl-fly i, .pl-box > .pl-st")].flatMap((e) => e.getAnimations())];
      A.forEach((a) => { a.pause(); a.currentTime = 0; });
      A.filter((a) => a.effect.getKeyframes().some((k) => "opacity" in k) && a.effect.target.tagName === "SPAN").forEach((a) => a.cancel());
      await raf2(); await sleep(60);
      await grab(`${dir}/align_${room}.png`);
      A.forEach((a) => { if (a.playState === "paused") a.play(); });
      await until(() => still(id), 8000); await sleep(400);
      history.back(); await until(() => still("vorzimmer.plan"), 8000); await sleep(400);
    }
    chk.push(`# align：${P.ORDER.length} 間，截圖 ${dir}/align_<房>.png`);
  } else if (mode === "diag") { // 落地以後那一秒的長格在哪：每格時間戳，列出 > 40 ms 的格與它離落地多久；跟一般走路到站比
    const frames = [], tick = (t) => { frames.push(t); if (frames.length < 20000) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const watch = async (label, fire, target) => {
      const t0 = performance.now(); let land = 0;
      chk.push(`# diag ${label} 點之前：at ${at()} hash ${location.hash} 熱區 ${[...document.querySelectorAll(".pl-vorzimmer-hot a")].map((x) => x.getAttribute("href")).join(",")}`);
      fire();
      await until(() => { if (!land && at() === target && quiet()) land = performance.now(); return land > 0; }, 20000);
      await sleep(1500);
      const fs = frames.filter((t) => t >= t0 && t <= land + 1500), g = [];
      for (let k = 1; k < fs.length; k++) if (fs[k] - fs[k - 1] > 40) g.push(`${(fs[k - 1] - land).toFixed(0)}ms 起停 ${(fs[k] - fs[k - 1]).toFixed(0)}ms`);
      const state = () => `at ${at()} hash ${location.hash} 站圖 ${[...sts()].map((x) => x.dataset.id).join(",")} walk ${document.querySelectorAll(".pl-walk").length} fly ${document.querySelectorAll(".pl-fly").length} moving ${Boolean(document.querySelector(".pl.moving"))} anims ${[...document.querySelectorAll(".pl-fly b > span, .pl-box > .pl-st")].flatMap((e) => e.getAnimations()).map((a) => a.playState).join(",") || "-"}`;
      chk.push(`# diag ${label}：${land ? `點到落地 ${(land - t0).toFixed(0)} ms` : `沒落地（${state()}）`}；長格（相對落地）：${g.join("、") || "無"}`);
    };
    location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(2500);
    await watch("一般走路 前廳→書房（冷）", () => ef.walkTo("bibliothek.axis"), "bibliothek.axis");
    await sleep(500); await watch("一般走路 書房→前廳", () => ef.walkTo("vorzimmer.axis"), "vorzimmer.axis");
    await toPlan(); await sleep(2500);
    await watch("平面圖點書房", () => tapLink("#/saved/bibliothek"), "bibliothek.axis");
    await sleep(500); await watch("返回平面圖", () => history.back(), "vorzimmer.plan");
    await sleep(2500); await watch("平面圖點書房（第二次）", () => tapLink("#/saved/bibliothek"), "bibliothek.axis");
  } else if (mode === "diag2") { // 換的當中按收藏（書房第一次到）：長格離「點下去」「書房落地」各多久——分得出是換場本身、落地後的預載、還是快走
    const frames = [], tick = (t) => { frames.push(t); if (frames.length < 20000) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const via = q.get("via") === "walk"; // via=walk：對照組——前廳門檻照舊走路進書房（網址換成 #/saved/bibliothek），走的當中按收藏
    if (via) { location.hash = "#/saved"; await until(() => still("vorzimmer.axis"), 20000); await sleep(2500); } else { await toPlan(); await sleep(2500); }
    const t0 = performance.now(), ev = []; let tb = 0, tw = 0, tv = 0, last = "", seen = 0;
    const id = setInterval(() => {
      const n = performance.now(), s = `${at()} ${location.hash} st${sts().length}${document.querySelector(".pl-fly") ? " 飛" : ""}${document.querySelector(".pl-walk") ? " 走" : ""}${document.querySelector(".pl.moving") ? " moving" : ""}`;
      if (s !== last) { ev.push(`${(n - t0).toFixed(0)}:${s}`); last = s; }
      const fl = document.querySelector(".pl-fly"); if (fl) seen = 1; if (seen && !fl && !tb) tb = n; if (!tw && at() === "vorzimmer.axis" && document.querySelector(".pl-walk")) tw = n; if (tw && !tv && still("vorzimmer.axis")) tv = n;
    }, 4);
    const ok = via ? ((location.hash = "#/saved/bibliothek"), true) : tapLink("#/saved/bibliothek"); setTimeout(navSaved, 250);
    await until(() => tv > 0, 20000); await sleep(1500); clearInterval(id);
    const fs = frames.filter((t) => t >= t0), g = [], r = (x) => (x ? (x - t0).toFixed(0) : "-");
    for (let k = 1; k < fs.length; k++) if (fs[k] - fs[k - 1] > 40) g.push(`點後 ${(fs[k - 1] - t0).toFixed(0)} ms 起停 ${(fs[k] - fs[k - 1]).toFixed(0)} ms`);
    chk.push(`# diag2 ${via ? "走路進書房的當中按收藏（對照）" : "換的當中按收藏"}（點到熱區 ${ok}）：飛字交棒 ${r(tb)} ms、快走開始 ${r(tw)} ms、回到前廳 ${r(tv)} ms；點後畫了 ${fs.length} 格、最後一格在點後 ${fs.length ? (fs[fs.length - 1] - t0).toFixed(0) : "-"} ms；動畫 ${[...document.querySelectorAll(".pl-fly b > span, .pl-box > .pl-st")].flatMap((e) => e.getAnimations()).map((x) => `${x.playState}@${Math.round(x.currentTime || 0)}`).join(",") || "-"}；長格：${g.join("、") || "無"}`);
    chk.push(`# diag2 經過（ms:站 網址 站圖數 狀態）：${ev.join(" ｜ ")}`);
  } else if (mode === "shots") {
    const pre = `${dir}/${slot}${dock ? "_dock" : ""}`;
    await grab(`${pre}_0_plan.png`);
    const anims = () => [...document.querySelectorAll(".pl-fly b > span, .pl-fly i, .pl-box > .pl-st")].flatMap((e) => e.getAnimations());
    tapLink("#/saved/muenzkabinett");
    const t0 = performance.now();
    await until(() => anims().some((a) => a.playState === "running"), 5000);
    const t1 = performance.now();
    const A = anims(), total = Math.max(...A.map((a) => a.effect.getComputedTiming().endTime));
    A.forEach((a) => a.pause());
    for (const [p, nm] of [[0.3, "1_30"], [0.6, "2_60"], [0.9, "3_90"], [(total - 1) / total, "4_999"]]) {
      A.forEach((a) => { a.currentTime = p * total; });
      await raf2(); await sleep(60);
      await grab(`${pre}_${nm}.png`);
    }
    A.forEach((a) => a.play());
    await until(() => still("muenzkabinett.axis"), 8000); await raf2(); await sleep(60);
    await grab(`${pre}_5_landed.png`);
    chk.push(`# shots ${pre}：點下去到開始動 ${(t1 - t0).toFixed(0)} ms；整段 ${total.toFixed(0)} ms；30/60/90/99.9% 各一張＋落地`);
    verify("截圖後落地", "muenzkabinett.axis");
  }
  post(`END ${[...out, ...chk].join("\n")}`);
})();
