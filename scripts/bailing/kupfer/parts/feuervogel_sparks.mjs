// 火鳥身後拖的一串火星（三、7 feuervogel 線專屬的道具，照 perch.mjs 前例自成一層）。
// look：「飛過時身後拖著一串火星」。每顆火星＝一片小扁片（往後拖的淚滴形），底下墊一片大一點、很淡的圓（餘光，沒有外框）。
// 原稿：{ "use":"feuervogel_sparks", "path":[[X,Y,dy]…], "n":22, "r":[2.5,7], "drift":26, "seed":3, "halo":2.4,
//         "fill":"spark", "alpha":"sparkA", "core":"sparkCore", "haloFill":"sparkGlow", "haloAlpha":"sparkGlowA", "layer":"sparks" }
//   path：火星飄的路線，畫面座標（適配畫框之前，跟 spine 同一套）＋往遠處的深度 dy；從靠鳥的那頭寫到遠的那頭。
//   n：幾顆；r：[最小, 最大] 半徑（世界單位），靠鳥的大、遠的小；drift：離路線左右散開多遠（畫面 px）；seed：亂數種子。
//   halo：餘光半徑是火星的幾倍（0＝不墊）；core：火星中心再一小片亮色（不寫＝不畫）。
//   火星不進剪影、不投影、不進適配畫框：要自己畫在畫框裡。線法 hammer:false（#gold 不被錘成金屬）。
import { screenPt } from './feather.mjs';

export default function sparks(ctx, spec) {
  const { add, sub, mul, norm, dot, cross, V, rng, mix, flat } = ctx;
  ctx.kind('spark', { flat: true, outw: [0.25, 0.45], glow: false, gilt: false, fill: 'spark', alpha: 'sparkA', wet: 0, hammer: false });
  ctx.kind('sparkHalo', { flat: true, outw: [0, 0], glow: false, gilt: false, fill: 'sparkGlow', alpha: 'sparkGlowA', wet: 0, hammer: false });
  const layer = spec.layer || 'sparks', n = spec.n ?? 22, [r0, r1] = spec.r || [2.5, 7], drift = spec.drift ?? 26, R = rng(spec.seed ?? 3);
  const P = spec.path.map(([X, Y, dy]) => screenPt(ctx, X, Y, dy || 0));
  const seg = []; let tot = 0;
  for (let i = 1; i < P.length; i++) { const l = Math.hypot(...sub(P[i], P[i - 1])); seg.push(l); tot += l; }
  const at = (q) => { // 沿路線 q（0～1）的點與方向
    let d = q * tot, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const k = Math.min(1, d / seg[i]); return { p: add(P[i], mul(sub(P[i + 1], P[i]), k)), T: norm(sub(P[i + 1], P[i])) };
  };
  const nv = norm(V), units = [], halos = [];
  const pass = { layer, shadow: false, silhouette: false, inner: true };
  for (let i = 0; i < n; i++) {
    const q = Math.min(1, (i + R() * 0.8) / n) ** 1.15, { p, T } = at(q);
    const sd = norm(cross(T, nv));
    const off = (R() - 0.5) * 2 * drift * mix(0.5, 1.2, q), c = add(p, mul(sd, off));
    const r = mix(r1, r0, q) * (0.6 + 0.7 * R()), tail = r * (2.2 + 2.5 * R()); // 往後（遠離鳥）拖一小段
    const dir = norm(add(T, mul(sd, (R() - 0.5) * 0.7)));
    const head = sub(c, mul(dir, r)), tipP = add(c, mul(dir, tail));
    const nn = norm(sub(nv, mul(dir, dot(nv, dir))));
    if ((spec.halo ?? 2.4) > 0 && r > r0 * 1.05) {
      const h = r * (spec.halo ?? 2.4);
      halos.push(flat({ ...pass, name: `sparkHalo${i}`, kind: 'sparkHalo', normal: nn, pts: [sub(c, mul(dir, h)), c, add(c, mul(dir, h * 1.15))],
        w: [[0, 0], [0.1, h * 0.6], [0.3, h * 0.92], [0.5, h], [0.7, h * 0.92], [0.9, h * 0.6], [1, 0]], barbs: { side: 'none' }, rachis: 0,
        fill: spec.haloFill || 'sparkGlow', alpha: spec.haloAlpha || 'sparkGlowA' }));
    }
    const L = Math.hypot(...sub(tipP, head));
    units.push(flat({ ...pass, name: `spark${i}`, kind: 'spark', normal: nn, pts: [head, add(head, mul(dir, L * 0.3)), tipP],
      w: [[0, 0], [0.06, r * 0.75], [0.18, r], [0.32, r * 0.8], [0.6, r * 0.35], [1, 0]], barbs: { side: 'none' }, rachis: 0,
      fill: spec.fill || 'spark', alpha: spec.alpha || 'sparkA' }));
    if (spec.core && r > (r0 + r1) / 2) {
      const cr = r * 0.45;
      units.push(flat({ ...pass, name: `sparkCore${i}`, kind: 'sparkHalo', normal: nn, pts: [sub(c, mul(dir, cr * 1.6)), sub(c, mul(dir, r * 0.2)), add(c, mul(dir, cr * 1.4))],
        w: [[0, 0], [0.2, cr * 0.8], [0.5, cr], [0.8, cr * 0.7], [1, 0]], barbs: { side: 'none' }, rachis: 0, fill: spec.core, alpha: spec.coreAlpha || 'sparkA' }));
    }
  }
  return { units: [...halos, ...units], pivots: { [layer]: P[0] } };
}
