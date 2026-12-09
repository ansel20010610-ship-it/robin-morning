// 二、5 順手員：子畫面「進去等多久再退」對拉回走 gl 還是 2d 的影響（診斷，不是正式量測）。
// go=sv_back_wait&cases=letters,folio,crate&waits=400,1500,3000,6000&reps=2&by=button
// 每一次：到站、站定 settle 毫秒 → 點那樣東西（引擎 enterSub 推近）→ 子畫面到了以後等 wait 毫秒 → 按左下返回鍵（by=history：history.back()）
// → 等 subInfo().out 的 t1。印 in／out 的 how、keys、按返回到拉回第一格的毫秒（first）。另印 rAF 一秒幾格（確認畫面真的在跑）。
(async () => {
  const { post, sleep } = window.__probe, q = new URLSearchParams(location.search);
  document.startViewTransition = null;
  const until = async (f, max = 8000) => { const t = performance.now(); while (performance.now() - t < max) { if (f()) return true; await sleep(20); } return false; };
  const idx = await fetch("content/index.json").then((r) => r.json());
  const keys = []; for (const i of idx.issues) for (const a of i.articles || []) keys.push(`${i.date}/${a.column}`);
  const want = JSON.stringify(keys.slice(0, Number(q.get("n") || 3)));
  if (localStorage.getItem("rm.saved") !== want) { localStorage.setItem("rm.saved", want); location.reload(); return; }
  const ef = await import("../../assets/enfilade.js");
  const C = {
    letters: { st: "#/saved", page: "#/saved/list", tap: () => document.querySelector('.pl-hot a[href="#/saved/list"]') },
    folio: { st: "#/prints", page: "#/prints/folio", tap: () => document.querySelector(".pl-kupferstich-tap a") },
    crate: { st: "#/records", page: "#/records/crate", tap: () => document.querySelector('.pl a[href="#/records/crate"]') },
  };
  const fps = async () => { let n = 0; const t0 = performance.now(); await new Promise((res) => { const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); return n; };
  post(`LOG rAF ${await fps()} 格／秒`);
  const settle = Number(q.get("settle") || 3000), by = q.get("by") || "button", reps = Number(q.get("reps") || 2);
  for (const name of (q.get("cases") || "letters,folio,crate").split(",")) {
    const c = C[name];
    for (let r = 0; r < reps; r++) for (const wait of (q.get("waits") || "400,1500,3000,6000").split(",").map(Number)) {
      if (location.hash !== c.st) location.hash = c.st;
      await until(() => location.hash === c.st && document.querySelector(".pl") && !document.querySelector(".pl.moving"), 10000);
      await sleep(settle);
      const a = c.tap();
      if (!a) { post(`LOG 紅 ${name} 找不到點的地方`); continue; }
      a.click();
      if (!(await until(() => location.hash.startsWith(c.page), 6000))) { post(`LOG 紅 ${name} 沒進到 ${c.page}（${location.hash}）`); continue; }
      const i = ef.subInfo().in;
      await sleep(wait);
      const tb = performance.now();
      if (by === "history") history.back(); else { const b = document.querySelector("[data-sv-back]"); if (!b) { post(`LOG 紅 ${name} 沒有返回鍵`); continue; } b.click(); }
      await until(() => { const o = ef.subInfo().out; return o && o.t0 >= tb - 5 && o.t1; }, 8000);
      const o = ef.subInfo().out;
      post(`LOG ${name} wait ${wait} ${by}｜in ${i?.how} keys ${i?.keys ?? "-"} ${Math.round((i?.t1 || 0) - (i?.t0 || 0))} ms｜out ${o?.how} keys ${o?.keys ?? "-"} first ${Math.round((o?.t0 || 0) - tb)} ms 全程 ${Math.round((o?.t1 || 0) - (o?.t0 || 0))} ms｜${location.hash}`);
    }
  }
  post(`LOG rAF ${await fps()} 格／秒`);
  post("END sv_back_wait");
})();
