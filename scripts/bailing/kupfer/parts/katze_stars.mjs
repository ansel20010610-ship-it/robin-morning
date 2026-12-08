// 新月黑貓專屬（parts/katze_stars.mjs，三、9 星一，編輯部自訂 12-08）：look「星點藏在黑毛底下，只有側光照到才看得見」。
// 在主幹表面撒候選點，逐點算朝光程度 lam＝dot(法線, 光)：lam 低於 lit[0] 的不畫；以上依 lam 分幾檔不透明度（越正對側光越亮），
// 畫法整個交給共用 star 的 bright（spark:false＝單點；少數最亮的可留十字芒）。所以星只在受光的那一帶，背光面一顆也沒有。
//   { "use":"katze_stars", "n":400, "s":[0.05,0.98], "th":[-2.6,2.6], "r":[0.6,2.0], "lit":[0.55,0.95], "levels":[0.25,0.5,0.8,1],
//     "seed":5, "fill":"star", "spark":{ "n":3, "r":2.6, "len":3.2, "w":0.55 } }
// 只畫在主幹上（star 的限制）。點數＝實際畫出的顆數（候選的三到五成），每顆約 0.15 KB。
import star from './star.mjs';

export default function katzeStars(ctx, sp) {
  const { m, dot, rng, V, LGT } = ctx;
  const t = m.main, L = t.L;
  const R = rng ? rng(sp.seed ?? 5) : mulberry(sp.seed ?? 5);
  const n = sp.n ?? 400, [s0, s1] = sp.s || [0.05, 0.98], [a0, a1] = sp.th || [-2.6, 2.6];
  const [r0, r1] = sp.r || [0.6, 2.0], [l0, l1] = sp.lit || [0.55, 0.95], lv = sp.levels || [0.25, 0.5, 0.8, 1];
  const skip = sp.skip || []; // [[s0,s1],…] 不放的段（眼、耳根）
  const B = lv.map(() => []), top = [];
  for (let i = 0; i < n; i++) {
    const s = s0 + (s1 - s0) * R(), th = a0 + (a1 - a0) * R(), rr = R();
    if (skip.some(([p, q]) => s >= p && s <= q)) continue;
    const N = t.Ng(Math.min(L, Math.max(0, s * L)), th);
    if (dot(N, V) < 0.15) continue;           // 轉到背面、看不到
    const lam = dot(N, LGT);
    if (lam < l0) continue;                    // 背光：藏在黑毛底下
    const q = Math.min(1, (lam - l0) / (l1 - l0));
    const k = Math.min(lv.length - 1, Math.floor(q * lv.length));
    const r = r0 + (r1 - r0) * rr * rr * (0.5 + 0.5 * q); // 小的多；越亮的地方越可能大
    B[k].push([+s.toFixed(4), +th.toFixed(3), +r.toFixed(2)]);
    top.push([lam, s, th]);
  }
  const units = [];
  const push = (o) => { const r = star(ctx, o); if (r && r.units) units.push(...r.units); };
  lv.forEach((op, k) => { if (B[k].length) push({ name: `katzeStar${k}`, bright: { pts: B[k], fill: sp.fill || 'star', op, spark: false, ring: sp.ring } }); });
  if (sp.spark && sp.spark.n) {
    top.sort((a, b) => b[0] - a[0]);
    const pick = [];
    for (const p of top) { if (pick.every((q) => Math.abs(q[1] - p[1]) > 0.08)) pick.push(p); if (pick.length >= sp.spark.n) break; }
    push({ name: 'katzeSpark', bright: { pts: pick.map(([, s, th]) => [+s.toFixed(4), +th.toFixed(3), sp.spark.r ?? 2.6]), fill: sp.fill || 'star', op: 1,
      spark: { len: sp.spark.len ?? 3.2, w: sp.spark.w ?? 0.55 }, ring: sp.ring } });
  }
  return { units };
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
