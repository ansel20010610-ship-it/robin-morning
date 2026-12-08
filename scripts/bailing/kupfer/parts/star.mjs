// 星（parts/star.mjs，三、9 共用部位 12-08，編輯部自訂）：主幹表面的星點、亮星、星座連線、星屑。
// 點都借核心的 grains（pattern 10 補件那條：自己顏色、畫在排線上面、裁在外形裡、只進彩稿），所以**只畫在主幹上**（耳、tuft、模組的管上沒有）。
// 一項裡四樣可以只寫一兩樣；s＝主幹 0 吻端～1 尾尖，th＝截面角（**帶號**，見 README「th 與 sweep 的方向」）。r 都是畫面 px 半徑。
//   { "use":"star",
//     "field": { "n":40, "s":[0.2,0.9], "th":[-2.4,2.4], "r":[0.8,2.6], "mix":[0.6,0.3,0.1], "seed":1, "fill":"star", "op":1 },
//         星點，大小不一：r 範圍切三段，各段的顆數照 mix（小的多、大的少）。可寫陣列放好幾群。
//     "dust":  { "n":300, "s":[…], "th":[…], "r":[0.35,0.75], "seed":2, "fill":"star", "op":0.55 },
//         星屑：一大群極細的淡點（sternschlange1 的「糖粉」）。可寫陣列。
//     "bright": { "pts":[[s, th, r]…], "fill":"star", "op":1, "spark":{ "len":4, "w":0.55, "fill"?, "alpha"? } 或 false, "halo":false 或 { "r":16, … } },
//         亮星：定點的大點；spark＝十字芒（兩片細扁片，臂長＝r×len，畫面 px 約略；fill 預設跟點同色、alpha 預設 starA），
//         halo＝暈光（包 glow 的 point，其餘欄位照 glow／lumen：fill:"lumen"、core:"lumenCore"、halo、bloom）——原稿 layers 要有 "halo"、"bloom"，follow 要寫。
//     "lines": { "pts":[[[s,th],[s,th],…], …], "gap":3, "r":0.7, "ends":1.5, "fill":"star", "op":0.8 } }
//         星座連線：每一串是一條折線，折點之間一排密點（gap＝點距，世界單位≈畫面 px）；ends＝折點上放的星半徑（0＝不放）。
// 四樣都可以多寫 "ring":{ "fill":"edge", "op":0.5, "w":0.6 }：每顆底下墊一顆大 w px 的墨點（同位置），淺色底（沙金、白毛、金箔）上的星才讀得出來；點數加倍。
// 調色盤要有 fill 的鍵（預設 star）；spark 另要 starA（不透明度）。異色、形態照換顏色。
// 大小（推算，沒逐項量）：一群（field 的一段、dust）約 0.1 KB＋每點 30 bytes；**定點的每一顆（亮星、連線的每個點）各是一群，約 0.15 KB**；十字芒每顆約 2 KB；暈光每顆 2～6 KB（glow 檔頭）。實測只有 fuchs1：尾尖 field 80＋bright 2（芒＋ring）比原本 grains 版多約 10 KB。
// 次序：點畫在主幹單元裡（排線上面）；十字芒畫在那個單元之後（有 seams 時照 s 落在 head／body／tail）。
import glow from './glow.mjs';

export default function star(ctx, sp) {
  const { m, add, mul, sub, norm, dot, V, LGT, flat, R } = ctx;
  const t = m.main, L = t.L, E = 1e-4, G = [];
  const arr = (x) => (x == null || x === false ? [] : Array.isArray(x) ? x : [x]);
  // ring：每顆底下先墊一顆大一圈的墨點（同 seed、同範圍＝同位置），淺色底上（沙金、白毛）星才讀得出來
  const push = (g, ring) => { if (ring) { const w = ring.w ?? 0.6; G.push({ ...g, r: [g.r[0] + w, g.r[1] + w], fill: ring.fill || 'edge', op: ring.op ?? 0.5 }); } G.push(g); };
  const one = (s, th, r, fill, op, ring) => push({ n: 1, s: [s - E, s + E], th: [th - E, th + E], r: [r, r], seed: 1, fill, op }, ring);
  // 星點：三段大小
  arr(sp.field).forEach((F, k) => {
    const [r0, r1] = F.r || [0.8, 2.6], mx = F.mix || [0.6, 0.3, 0.1], n = F.n ?? 40, tot = mx.reduce((a, b) => a + b, 0);
    mx.forEach((w, i) => {
      const ni = Math.round(n * w / tot); if (!ni) return;
      push({ n: ni, s: F.s || [0.2, 0.9], th: F.th || [-2.4, 2.4], r: [r0 + (r1 - r0) * i / 3, r0 + (r1 - r0) * (i + 1) / 3], seed: (F.seed ?? 1) * 7 + i + k * 31, fill: F.fill || 'star', op: F.op ?? 1 }, F.ring);
    });
  });
  // 星屑
  arr(sp.dust).forEach((D) => push({ n: D.n ?? 300, s: D.s || [0.2, 0.9], th: D.th || [-2.4, 2.4], r: D.r || [0.35, 0.75], seed: D.seed ?? 2, fill: D.fill || 'star', op: D.op ?? 0.55 }, D.ring));
  // 星座連線
  for (const Ln of arr(sp.lines)) {
    const gap = Ln.gap ?? 3, r = Ln.r ?? 0.7, rg = Ln.ring, ends = Ln.ends ?? 1.5, fill = Ln.fill || 'star', op = Ln.op ?? 0.8;
    for (const pl of Ln.pts || []) {
      for (let i = 0; i + 1 < pl.length; i++) {
        const [sa, ta] = pl[i], [sb, tb] = pl[i + 1];
        let d = 0, prev = t.S(sa * L, ta); // 量弧長（沿表面取 24 段）
        for (let k = 1; k <= 24; k++) { const q = k / 24, P = t.S((sa + (sb - sa) * q) * L, ta + (tb - ta) * q); d += Math.hypot(...sub(P, prev)); prev = P; }
        const nd = Math.max(1, Math.round(d / gap)), skip = ends > 0 ? Math.ceil((ends + r + 0.6) / Math.max(0.5, d / nd)) : 0;
        for (let k = skip; k <= nd - skip; k++) { const q = k / nd; one(sa + (sb - sa) * q, ta + (tb - ta) * q, r, fill, op, rg); }
      }
      if (ends > 0) for (const [s, th] of pl) one(s, th, ends, fill, op, rg);
    }
  }
  // 亮星
  const units = [];
  for (const B of arr(sp.bright)) {
    const fill = B.fill || 'star', op = B.op ?? 1;
    const host = !R.seams ? 'body' : null;
    for (const [s, th, r = 2.6] of B.pts || []) {
      one(s, th, r, fill, op, B.ring);
      const u = Math.min(L, Math.max(0, s * L)), P = t.S(u, th), N = t.Ng(u, th);
      if (B.spark !== false && dot(N, V) > 0.12) {
        const S = B.spark || {}, a = r * (S.len ?? 4), wc = r * (S.w ?? 0.55), C = add(P, mul(N, 0.8));
        const unit = host || (u < ctx.uN ? 'head' : u > ctx.uT ? 'tail' : 'body');
        ctx.kind('starSpark', { flat: true, outw: [0, 0], glow: false, gilt: false, wet: 0, hammer: false }, { shared: true });
        const nv = norm(add(V, LGT)), hz = norm(ctx.cross([0, 0, 1], V)), vt = norm(ctx.cross(V, hz));
        [hz, vt].forEach((dir, j) => {
          const nn = norm(sub(nv, mul(dir, dot(nv, dir)))); // 片面朝看的人又朝光：不出灰的陰影層（照 glow 的光尾）
          const aj = j ? a : a * 0.85;
          units.push(flat({ name: `${sp.name || 'star'}Spark${units.length}`, kind: 'starSpark', layer: B.layer || unit, after: B.after || unit,
            pts: [add(C, mul(dir, -aj)), C, add(C, mul(dir, aj))], normal: nn, res: 8,
            w: [[0, 0], [0.36, wc * 0.16], [0.5, wc], [0.64, wc * 0.16], [1, 0]], barbs: { side: 'none' }, rachis: 0,
            fill: S.fill || fill, alpha: S.alpha || 'starA', shadow: false, silhouette: false }));
        });
      }
      if (B.halo) {
        if (!(R.layers || []).includes('halo') || !(R.layers || []).includes('bloom')) throw new Error('star 的 bright.halo 要原稿 layers 有 "halo"、"bloom"（follow 也要寫），見 glow.mjs 檔頭');
        const H = B.halo === true ? {} : B.halo;
        glow(ctx, { type: 'point', on: { s, th, lift: 1 }, r: H.r ?? r * 6, ...H });
      }
    }
  }
  R.grains = (R.grains || []).concat(G);
  return { units };
}
