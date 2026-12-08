// 透明身體裡看得見的東西（共用，三、7 共用部位 12-08 寫；寫完凍結，之後只給參數）：腸（捲一圈圈的細管）、氣泡、草屑。
// 全部是核心的 inner 單元：不墊紙底（身體的淡彩與排線透上來）、不擋身體的排線、不投影、不進剪影。
// 身體本身的「透明」用原稿調：調色盤 bodyA 低一點（0.4～0.55）、"stipple" 低、分區 tone 高（排線疏）、wet 高（亮）。
//   { "use":"glass",
//     "gut":     { "at":0.45, "th":2.2, "k":0.45, "turns":2.5, "r":22, "w":3.2, "fill":"gut", "alpha":"gutA" },
//     "bubbles": { "n":9, "seed":3, "s":[0.25,0.8], "th":[-1.2,1.2], "k":[0.2,0.75], "r":[2,6], "fill":"bubble", "alpha":"bubbleA" },
//     "bits":    { "n":2, "seed":5, "s":[0.3,0.7], "th":[-0.8,0.8], "k":0.5, "len":[18,30], "w":1.2, "fill":"straw", "alpha":"strawA" },
//     "layer":"body", "after":"body" }
// - 位置都寫在主幹上：at／s＝沿身 s，th＝截面角度（帶號：負＝近側、0 背、±π 腹），k＝在半徑裡多深（0 中軸～1 表面；要看得到就放近側、k 大一點）。
// - gut：一條細管在一個面上捲 turns 圈（面朝看的人），r＝外圈半徑、w＝管粗；蝌蚪「肚皮透明，看得見捲成一圈的腸子」。
// - bubbles：小圓片，邊一道細線、受光那側一點亮；r＝半徑範圍（世界單位）。bits：細長的草屑（一根細線段）。
// - 調色盤要有用到的那幾鍵（gut／gutA、bubble／bubbleA、straw／strawA；名字可改）。layer／after 預設 body／body（沒有 seams 的主幹單元就叫 body）。
export default function glass(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, mix, rng, swell, flat, V } = ctx;
  const { PI, sin, cos } = Math;
  const t = m.main, L = m.L, units = [];
  const layer = spec.layer || 'body', after = spec.after || 'body';
  const pass = (o) => { if (spec.onlyIn) o.onlyIn = spec.onlyIn; return o; };
  const inside = (s, th, k) => { const u = s * L; return t.S(u, th, k); };

  if (spec.gut) {
    const G = spec.gut;
    ctx.kind('innerTube', {
      hatch: { ring: { h: 3.2, W: 0.9, g: (s) => swell(s.D, 0.35, 0.95) } },
      outw: [0.35, 1.1], stipple: 4, blur: 1, glow: false, gilt: false, fill: 'gut', alpha: 'gutA', wet: 0.4,
    }, { shared: true });
    const C = inside(G.at ?? 0.45, G.th ?? -2.2, G.k ?? 0.45);
    // 捲的面：朝看的人（V），兩個面內軸
    const a1 = norm(cross(V, [0, 0, 1])), a2 = norm(cross(V, a1));
    const turns = G.turns ?? 2.5, R0 = G.r ?? 22, N = Math.ceil(turns * 18), pts = [];
    for (let i = 0; i <= N; i++) { const q = i / N, ang = q * turns * 2 * PI, rr = R0 * (0.25 + 0.75 * q); pts.push(add(C, add(mul(a1, rr * cos(ang)), mul(a2, rr * sin(ang) * 0.8)))); }
    const w = G.w ?? 3.2;
    const tb = new Tube({ name: 'gut', pts, prof: [[0, 0, 0], [0.03, w, w], [0.97, w, w], [1, 0, 0]], frame: 'pt', step: 0.8 });
    units.push(pass({ name: 'gut', layer, after, kind: 'innerTube', t: tb, inner: true, fill: G.fill || 'gut', alpha: G.alpha || 'gutA', rampIn: 2, rampOut: 2 }));
  }

  const round = [[0, 0], [0.08, 0.55], [0.25, 0.88], [0.5, 1], [0.75, 0.88], [0.92, 0.55], [1, 0]];
  if (spec.bubbles) {
    const B = spec.bubbles, r = rng(B.seed ?? 3), [s0, s1] = B.s || [0.25, 0.8], [t0, t1] = B.th || [-1.2, 1.2];
    const [k0, k1] = Array.isArray(B.k) ? B.k : [B.k ?? 0.6, B.k ?? 0.6], [r0, r1] = B.r || [2, 6];
    ctx.kind('bubble', { flat: true, outw: [0.35, 0.7], glow: false, gilt: false, fill: 'bubble', alpha: 'bubbleA', wet: 1 }, { shared: true });
    const a1 = norm(cross(V, [0, 0, 1])), up = norm(cross(V, a1)); // 圓片正對看的人
    for (let i = 0; i < (B.n ?? 9); i++) {
      const c = inside(mix(s0, s1, r()), mix(t0, t1, r()), mix(k0, k1, r())), rr = mix(r0, r1, r() ** 1.5);
      const pts = [add(c, mul(a1, -rr)), c, add(c, mul(a1, rr))];
      units.push(pass(flat({ name: `bubble${i}`, kind: 'bubble', layer, after, pts, normal: V, w: round.map(([s, h]) => [s, h * rr]),
        barbs: { side: 'none' }, rachis: 0, fill: B.fill || 'bubble', alpha: B.alpha || 'bubbleA', inner: true, step: 0.5 })));
      // 受光那側一點亮（小小的提白片）
      const hc = add(add(c, mul(a1, -rr * 0.35)), mul(up, rr * 0.35)), hr = rr * 0.28;
      units.push(pass(flat({ name: `bubble${i}h`, kind: 'bubble', layer, after, pts: [add(hc, mul(a1, -hr)), hc, add(hc, mul(a1, hr))], normal: V,
        w: round.map(([s, h]) => [s, h * hr]), barbs: { side: 'none' }, rachis: 0, fill: 'sheen', alpha: B.hiA || 'bubbleA', inner: true, step: 0.4 })));
    }
  }

  if (spec.bits) {
    const S = spec.bits, r = rng(S.seed ?? 5), [s0, s1] = S.s || [0.3, 0.7], [t0, t1] = S.th || [-0.8, 0.8], [l0, l1] = S.len || [18, 30];
    ctx.kind('straw', { flat: true, outw: [0.3, 0.6], glow: false, gilt: false, fill: 'straw', alpha: 'strawA', wet: 0.2 }, { shared: true });
    for (let i = 0; i < (S.n ?? 2); i++) {
      const c = inside(mix(s0, s1, r()), mix(t0, t1, r()), S.k ?? 0.5), ang = r() * PI, l = mix(l0, l1, r());
      const a1 = norm(cross(V, [0, 0, 1])), a2 = norm(cross(V, a1)), d = add(mul(a1, cos(ang)), mul(a2, sin(ang)));
      const pts = [add(c, mul(d, -l / 2)), add(add(c, mul(norm(cross(V, d)), l * 0.06)), [0, 0, 0]), add(c, mul(d, l / 2))];
      units.push(pass(flat({ name: `bit${i}`, kind: 'straw', layer, after, pts, normal: V, w: [[0, 0], [0.1, S.w ?? 1.2], [0.9, (S.w ?? 1.2) * 0.8], [1, 0]],
        barbs: { side: 'none' }, rachis: 0.7, fill: S.fill || 'straw', alpha: S.alpha || 'strawA', inner: true, step: 0.6 })));
    }
  }
  void sub;
  return { units };
}
