// 半閉的眼瞼（三、9 星二 eule 線專屬，編輯部自訂 12-08）：eule2 下弦形態「眼睛半閉」。
// 核心的眼只有睜／閉（lids 層）兩種，沒有半閉；形態又只能換顏色與小東西 → 每隻眼上蓋一片扁片（上半圓），寫 onlyIn 只在那個形態出現。
// 原稿：{ "use":"eule_lid", "cover":0.55（蓋到眼的幾成，從上往下）, "grow":1.08（比眼大一點）, "fills":["faceL","faceR"]（近側／遠側那隻的色鍵）,
//          "lift":1.5（離眼面多高，世界單位）, "onlyIn":["form-waning"] }
// 眼的位置照原稿 eye（s、theta、r）；兩隻都蓋（eye.far 沒寫＝兩眼都畫）。畫在 eyes 層、眼的上面。
export default function euleLid(ctx, spec) {
  const { m, R, add, mul, norm, cross, sub, dot, flat } = ctx, t = m.main, E = R.eye;
  const cover = spec.cover ?? 0.55, grow = spec.grow ?? 1.08, fills = spec.fills || ['faceL', 'faceR'], units = [];
  const u = E.s * t.L, r = E.r * grow;
  [-1, 1].forEach((sg, k) => {
    const th = sg * E.theta, P = t.S(u, th), N = t.Ng(u, th);
    // 片面的「上」＝主幹往頭頂（s 變小）的方向投到眼面上
    const T = t.fr(u).T, up = norm(sub(mul(T, -1), mul(N, dot(mul(T, -1), N)))), side = norm(cross(N, up));
    const C = add(P, mul(N, (spec.lift ?? 1.5) + r * 0.35));
    const y0 = r * (1 - 2 * cover); // 眼瞼下緣離中心多高（正＝中心以上）
    const n = 12, w = [];
    for (let i = 0; i <= n; i++) {
      const q = i / n, x = -r + 2 * r * q, top = Math.sqrt(Math.max(0, r * r - x * x));
      w.push([q, Math.max(0, top - y0), 0.0001]);
    }
    const base = add(C, mul(up, y0));
    units.push(flat({ name: `eyeLid${k}`, kind: 'flat', layer: 'eyes', pts: [add(base, mul(side, -r)), base, add(base, mul(side, r))],
      w, normal: N, barbs: { side: 'none' }, rachis: 0, fill: fills[k], res: 14, shadow: false, silhouette: false }));
  });
  return { units };
}
