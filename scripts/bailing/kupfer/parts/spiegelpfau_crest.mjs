// 鏡廳孔雀的頭冠「一排細細的燭台」（三、9 spiegelpfau 專屬，編輯部自訂 12-08）。
// 每一枝＝一根描金細燭臂（往上散開、微微外彎）＋臂頂一只小燭盤＋一截白蠟燭（一律直立）＋一朵燭焰。全是扁片（管太貴：一根 13～18 KB）。
//   { "use":"spiegelpfau_crest", "at":0.05, "up":0.8, "n":7, "fan":[-122,-62], "len":[30,40], "span":10,
//     "arm":1.1, "pan":3.2, "candle":[1.5,6], "flame":[2.2,8] }
// fan＝燭臂在畫面裡的角度（度；0＝往右、−90＝往上），由第一枝到最後一枝；len＝[兩側, 中間] 的臂長；
// span＝燭臂根沿頭頂前後排開多寬（世界單位）；arm＝臂半寬；pan＝燭盤半寬；candle＝[半寬, 高]；flame＝[半寬, 高]。
// 顏色鍵：crestArm（臂，可寫 url(#…) 描金）、crestPan、candle、flame、flameCore（焰心，焰上 over 一塊）。
// 燭焰的線法 candleFlame 寫 grain:false（不上紙紋、不墊排線的感覺留給臂）。

export default function crest(ctx, sp) {
  const { m, add, mul, norm, cross, flat } = ctx;
  ctx.kind('candleArm', { flat: true, outw: [0.3, 0.7], glow: false, gilt: false, fill: 'crestArm', wet: 0.6, hammer: false });
  ctx.kind('candleFlame', { flat: true, outw: [0.2, 0.45], glow: false, gilt: false, fill: 'flame', wet: 0, hammer: false, grain: false });
  const t = m.main, u = (sp.at ?? 0.05) * t.L, f = t.fr(u);
  const se = ctx.V[2], ce = -ctx.V[1];
  const V = [0, -ce, se], R = [1, 0, 0], Up = norm(cross(V, R));
  const dirAt = (deg) => { const a = deg * Math.PI / 180; return norm(add(mul(R, Math.cos(a)), mul(Up, -Math.sin(a)))); };
  const top = add(f.C, mul(f.Up, f.b * (sp.up ?? 0.8)));
  const n = sp.n ?? 7, [a0, a1] = sp.fan || [-122, -62], [l0, l1] = sp.len || [30, 40], span = sp.span ?? 10;
  const aw = sp.arm ?? 1.1, pw = sp.pan ?? 3.2, [cw, ch] = sp.candle || [1.5, 6], [fw, fh] = sp.flame || [2.2, 8];
  const lay = { layer: sp.layer || 'head', after: sp.after || 'head' };
  const piece = (o) => flat({ ...lay, normal: V, barbs: { side: 'none' }, rachis: 0, shadow: false, ...o });
  const up = dirAt(-90), units = [];
  // 外側的先畫、中間的後畫（中間那枝壓在最上面）
  const order = [...Array(n).keys()].sort((i, j) => Math.abs(j - (n - 1) / 2) - Math.abs(i - (n - 1) / 2));
  for (const i of order) {
    const q = n === 1 ? 0.5 : i / (n - 1), mid = 1 - Math.abs(q - 0.5) * 2;
    const ang = a0 + (a1 - a0) * q, dir = dirAt(ang), len = l0 + (l1 - l0) * mid;
    const r0 = add(top, mul(R, (q - 0.5) * span));
    const tip = add(r0, mul(dir, len));
    const bow = add(add(r0, mul(dir, len * 0.5)), mul(dirAt(ang + 90), (q - 0.5) * len * (sp.bow ?? 0.12))); // 微微外彎
    units.push(piece({ name: `cnA${i}`, kind: 'candleArm', pts: [r0, bow, tip], w: [[0, aw * 1.3], [0.5, aw], [1, aw * 0.9]], fill: sp.armFill || 'crestArm', alpha: 'crestArmA' }));
    // 燭盤：臂頂一片橫的扁橢圓
    units.push(piece({ name: `cnP${i}`, kind: 'candleArm', pts: [add(tip, mul(R, -pw)), tip, add(tip, mul(R, pw))],
      w: [[0, 0.2], [0.25, 0.9], [0.5, 1.15], [0.75, 0.9], [1, 0.2]], fill: sp.panFill || 'crestPan', alpha: 'crestArmA' }));
    // 蠟燭：直立白蠟
    const c0 = add(tip, mul(up, 0.6)), c1 = add(c0, mul(up, ch));
    units.push(piece({ name: `cnC${i}`, kind: 'candleArm', pts: [c0, add(c0, mul(up, ch / 2)), c1], w: [[0, cw], [1, cw * 0.92]], fill: 'candle', alpha: 'candleA', wet: 0.2 }));
    // 燭焰：淚滴形，焰心 over 一塊
    const g0 = add(c1, mul(up, 0.4));
    units.push(piece({ name: `cnF${i}`, kind: 'candleFlame', pts: [g0, add(g0, mul(up, fh * 0.35)), add(g0, mul(up, fh))],
      w: [[0, fw * 0.45], [0.18, fw * 0.95], [0.35, fw], [0.6, fw * 0.7], [1, 0]], fill: 'flame', alpha: 'flameA',
      marks: [{ fill: 'flameCore', over: true, round: true, s: [0.05, 0.5], v: [-0.55, 0.55], soft: 0.6 }] }));
  }
  return { units };
}
