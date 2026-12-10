// bloom（三、8 共用部位，編輯部自訂 12-08）：花頭——花瓣圈（可兩三層）、花盤＋籽螺旋、翻後的萼片、雄蕊；一個項目可放多朵（小花冠）。
// 全部是扁片（ctx.flat）：花瓣＝一片片扁片繞花心排一圈（羽枝＝瓣脈），花盤＝一片圓扁片（籽＝螺旋排的小圓 marks），雄蕊＝細扁片＋花藥小圓片。
// 鈴花、杯狀花用 dome；花在琥珀裡用這裡的花＋原稿 inner／clear（見 README）。
// 原稿：{ "use":"bloom", "items":[{
//     at:[X,Y,z]（花心；畫面座標＋離地，跟 spine 同寫法）, face?:[x,y,z]（花面朝哪，世界；預設朝看的人偏上）, spin?:0（整圈轉幾度）,
//     petals?:{ n:5, len:40, w:16, from?（瓣根離花心多遠，世界單位；有花盤寫盤半徑）, cup:0.25（往花面前翹，0 平、0.5 很翹）, rings:1（幾層，內層小一點、錯開）, shape?:[[s,寬比例]…], fill:"petal", alpha:"petalA",
//               step:4, angle:30, marks?（瓣上花紋，照 ctx.flat：內瓣綠點、瓣基色）},
//     disc?:{ r:20, fill:"disc", alpha:"discA", seeds?:{ n:120, r:1.2, fill:"seed" }（向日葵籽螺旋）, dome?:0（花盤鼓起多高） },
//     sepals?:{ n:5, len:30, w:6, back:0.7（往後翻，0 平～1 貼到花梗）, fill:"sepal", alpha:"sepalA" },
//     stamens?:{ n:18, len:16, r:0.6, anther:2.2, fill:"stamen", alpha:"stamenA", antherFill:"anther" }, name? }],
//   "layer":"body", "before"/"after"?, "inner"?（花封在琥珀裡寫 true）, "shadow"?, "silhouette"? }
// 大小：一片瓣約 4～6 KB；五瓣花＋雄蕊 18 約 60 KB；向日葵（瓣 2×21＋盤＋籽 150）約 250 KB。
export default function bloom(ctx, sp) {
  const { flat, fromScreen, add, sub, mul, norm, cross, dot, V } = ctx;
  const { PI, sin, cos, sqrt, max } = Math;
  ctx.kind('petal', { flat: true, outw: [0.4, 1.2], glow: false, gilt: false, fill: 'petal', alpha: 'petalA', wet: 0.15, hammer: false }, { shared: true });
  const layer = sp.layer || 'body', units = [], ord = sp.before ? { before: sp.before } : sp.after ? { after: sp.after } : {};
  const push = (u) => units.push(flat({ layer, kind: 'petal', ...ord, ...u }));
  for (const [i, B] of (sp.items || [sp]).entries()) {
    const nm = B.name || `bloom${i}`, C0 = fromScreen(B.at || [600, 450, 60]);
    const F = norm(B.face || add(V, [0, 0, 0.6])), A = norm(cross(F, Math.abs(F[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), Bv = norm(cross(F, A)); // 花面框：F 朝外，A、Bv 在花面上
    const spin = (B.spin ?? 0) * PI / 180, dirAt = (a) => add(mul(A, cos(a + spin)), mul(Bv, sin(a + spin)));
    // 從遠到近畫：花面背對看的人那側的東西先
    const S = B.sepals;
    if (S) for (let k = 0; k < (S.n ?? 5); k++) {
      const a = 2 * PI * (k + 0.5) / (S.n ?? 5), d = dirAt(a), back = S.back ?? 0.7, l = S.len ?? 30, w = S.w ?? 6;
      const tip = add(C0, add(mul(d, l * (1 - back * 0.5)), mul(F, -l * back))), mid = add(C0, add(mul(d, l * 0.55), mul(F, -l * back * 0.25)));
      push({ name: `${nm}s${k}`, pts: [C0, mid, tip], normal: norm(add(F, mul(d, -0.3))), w: [[0, w * 0.4], [0.35, w], [0.8, w * 0.6], [1, 0]],
        barbs: { step: 3, angle: 12, W: 0.6, side: 'both' }, rachis: 0.8, fill: S.fill || 'sepal', alpha: S.alpha || 'sepalA' });
    }
    const P = B.petals;
    if (P) {
      const rings = P.rings ?? 1, n = P.n ?? 5, shape = P.shape || [[0, 0.25], [0.3, 0.85], [0.65, 1], [0.9, 0.7], [1, 0]];
      const all = [];
      for (let r = 0; r < rings; r++) for (let k = 0; k < n; k++) {
        const a = 2 * PI * (k + (r % 2) * 0.5) / n, d = dirAt(a), kr = 1 - 0.18 * r, l = (P.len ?? 40) * kr, w = (P.w ?? 16) * kr, cup = (P.cup ?? 0.25) + 0.12 * r;
        const mid = add(C0, add(mul(d, l * 0.5), mul(F, l * cup * 0.35))), tip = add(C0, add(mul(d, l), mul(F, l * cup)));
        const nn = norm(add(F, mul(d, -cup * 0.8)));
        all.push({ depth: dot(add(C0, mul(d, l * 0.5)), V), r, u: { name: `${nm}p${r}_${k}`, pts: [add(C0, mul(d, P.from ?? 0.1 * l)), mid, tip], normal: nn,
          w: shape.map(([s, q]) => [s, w * q]), barbs: { step: P.step ?? 4, angle: P.angle ?? 24, W: P.W ?? 0.55, side: 'both' }, rachis: P.rachis ?? 0.35,
          fill: P.fill || 'petal', alpha: P.alpha || 'petalA', ...(P.marks ? { marks: P.marks } : {}), res: P.res ?? 14 } });
      }
      // 外層先畫；同一層裡離看的人遠的先畫
      all.sort((x, y) => (x.r - y.r) || (x.depth - y.depth)).forEach((x) => push(x.u));
    }
    const D = B.disc;
    if (D) {
      const r = D.r ?? 20, C1 = add(C0, mul(F, D.lift ?? 2)), marks = [];
      if (D.seeds) { const Sd = D.seeds, n = Sd.n ?? 120, ga = PI * (3 - sqrt(5));
        for (let k = 1; k <= n; k++) { const q = sqrt(k / n) * 0.92, a = k * ga, x = q * cos(a), y = q * sin(a); marks.push({ c: [0.5 + x * 0.5, y * r], r: (Sd.r ?? 1.2) * (0.7 + 0.5 * q), fill: Sd.fill || 'seed', ...(Sd.alpha ? { alpha: Sd.alpha } : {}) }); } }
      const prof = []; for (let k = 0; k <= 16; k++) { const s = k / 16; prof.push([s, r * sqrt(max(0, 1 - (2 * s - 1) ** 2))]); }
      push({ name: `${nm}d`, pts: [add(C1, mul(A, -r)), C1, add(C1, mul(A, r))], normal: F, w: prof, barbs: { side: 'none' }, rachis: 0, res: 24,
        fill: D.fill || 'disc', alpha: D.alpha || 'discA', ...(marks.length ? { marks } : {}) });
    }
    const St = B.stamens;
    if (St) for (let k = 0; k < (St.n ?? 18); k++) {
      const a = 2 * PI * k / (St.n ?? 18) + 0.3 * sin(k * 2.3), d = dirAt(a), l = (St.len ?? 16) * (0.8 + 0.3 * ((k * 37) % 7) / 7), sp2 = St.spread ?? 0.45;
      const tip = add(C0, add(mul(d, l * sp2), mul(F, l))), mid = add(C0, add(mul(d, l * sp2 * 0.4), mul(F, l * 0.55)));
      push({ name: `${nm}st${k}`, pts: [C0, mid, tip], normal: norm(cross(d, F)), w: [[0, St.r ?? 0.6], [1, (St.r ?? 0.6) * 0.7]], barbs: { side: 'none' }, rachis: 0.5, fill: St.fill || 'stamen', alpha: St.alpha || 'stamenA' });
      const ar = St.anther ?? 2.2, nA = norm(sub(V, mul(F, 0)));
      push({ name: `${nm}an${k}`, pts: [add(tip, mul(d, -ar)), tip, add(tip, mul(d, ar))], normal: nA, w: [[0, 0], [0.2, ar * 0.7], [0.5, ar * 0.9], [0.8, ar * 0.7], [1, 0]], barbs: { side: 'none' }, rachis: 0, res: 8, fill: St.antherFill || 'anther', alpha: St.alpha || 'stamenA' });
    }
  }
  return { units };
}
