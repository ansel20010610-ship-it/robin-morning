// 長廊畫廊（派工 04）邊界檢查（瀏覽器裡直接跑 overlay()，不量格數）：0／1／8／29／30／45 件時每站畫了幾格，
// 最大那一格遇到極端長寬比（3.0、2.0、1.02、1.0、0.5、0.3、沒有圖）時用哪一種框、畫占框心多少、有沒有襯紙；
// 最大那一格的畫心面積是不是比任何其他格都大（照 galerie.hang.js 的畫心尺寸）。結果用 END 回傳。
(async () => {
  const { post } = window.__probe || { post: (m) => console.log(m) };
  const G = await import("../../assets/rooms/galerie.js"), P = await import("../../assets/palace/suite.js"), H = await import("../../assets/palace/galerie.hang.js");
  const ratios = [1.232, 1.478, 0.631, 0.806, 1.313, 0.888, 0.667, 0.869];
  const mk = (n, fr = (i) => ratios[i % ratios.length]) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(2026, 10, 26) - i * 3.5 * 864e5).toISOString().slice(0, 10); const r = fr(i);
    return { date: d, a: { title: "t" + i, topic_key: "artwork:x-y" + i, column: "artwork", hero: r ? { width: 1000 * r, height: 1000, thumb: `assets/robin.svg` } : {} } }; });
  const drawers = (n) => [["museum", "美術館", n, n ? "件" : "還沒有作品"]];
  const c = (sid) => ({ mix: { a: "noon", b: "afternoon", t: 0.3 }, quadMatrix: () => "matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)", bbox: null, lit: () => 1, W: 804, H: 1748, st: P.ST[sid] });
  const SIDS = ["galerie.axis", "galerie.wall0", "galerie.wall1", "galerie.wall2", "galerie.wall3"];
  const out = [];
  for (const n of [0, 1, 8, 29, 30, 45, 88]) {
    const list = mk(n), d = { drawers: drawers(n), museum: list, fresh: {}, seen: {} };
    const row = SIDS.map((s) => `${s.slice(8)}:${(G.overlay(s, d, c(s)).match(/class="pl-galerie-w"/g) || []).length}`).join(" ");
    const seen = new Set(); for (const s of SIDS) for (const m of G.overlay(s, d, c(s)).matchAll(/data-i="(\d+)"/g)) seen.add(+m[1]);
    const missing = list.slice(0, H.CAP).map((_, i) => i).filter((i) => !seen.has(i));
    out.push(`n=${n} ${row} | never drawn: ${missing.join(",") || "none"}`);
  }
  for (const r of [3.0, 2.0, 1.02, 1.0, 0.5, 0.3, 0]) {
    const d = { drawers: drawers(8), museum: mk(8, (i) => (i === 0 ? r : ratios[i])), fresh: {}, seen: {} };
    const div = document.createElement("div"); div.innerHTML = G.overlay("galerie.wall0", d, c("galerie.wall0"));
    const w = div.querySelector('.pl-galerie-w[data-i="0"]'), p = w?.querySelector(".pl-galerie-p"), sp = p?.querySelector("span");
    const bw = parseFloat(p?.style.width), bh = parseFloat(p?.style.height), iw = parseFloat(sp?.style.width), ih = parseFloat(sp?.style.height);
    out.push(`lead ratio ${r}: frame ${w?.dataset.k || "-"} ${p ? `picture ${(100 * iw * ih / (bw * bh)).toFixed(0)}% of the sight${p.querySelector(".pl-galerie-mount") ? ", on an ivory mount" : ""}` : "no picture (no hero): the frame alone"}`);
  }
  const area = (i, k) => H.CELLS[i].s[k][0] * H.CELLS[i].s[k][1];
  const lead = Math.min(...Object.keys(H.ASPECT).map((k) => area(0, k))), other = Math.max(...H.CELLS.slice(1).flatMap((x) => Object.keys(H.ASPECT).map((k) => area(x.i, k))));
  out.push(`lead sight area min ${lead.toFixed(2)} m² vs any other max ${other.toFixed(2)} m²`);
  post(`END ${out.join("\n")}`);
})();
