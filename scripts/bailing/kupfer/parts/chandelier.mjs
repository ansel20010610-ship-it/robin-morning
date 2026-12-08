// chandelier（三、9 kerze 線專屬，編輯部自訂 12-08）：kerze2 枝形燭台蝶的翅＝一盞水晶吊燈。
// 幾何全由原稿（gen_kerze2.py）算好，座標一律「畫面座標＋離地」[X,Y,z]（跟 spine 同寫法，ctx.fromScreen 換成世界），模組只建管與扁片：
//   membranes：翅膜＝扁片 { pts:[根,中,尖], w:[[s,左,右]…], normal:[世界], marks?, barbs?, name? }（fill wing／wingA）
//   arms：鍍金彎臂＝管 { pts:[…], r:[根半徑, 尖半徑], name? }（fill arm／armA，kind chArm）
//   candles：小燭＝一根直立管（底下一圈燭盤＋燭身）＋一朵焰（扁片，朝看的人）{ at:[X,Y,z], h:18, r:3.4, cup:7.5, flame:24, fw:7 }
//            燭盤底色用分區換 arm；焰 fill flame／flameA，焰心 grad core、焰尖 tipR
//   drops：玻璃墜子＝一根往下垂的管（上段一串小珠、下段淚滴）{ at:[X,Y,z], len:56, r:7, beads:3 }（fill crystal／crystalA，kind chDrop，不上紙紋）
//   lights：光源（交給核心 lumen）[{ at:[X,Y,z], r }]（fill lumen、core lumenCore）
//   layer:"wing", before:"body"（整組在身體後面；翅的平面朝看的人）
// 畫的次序：翅膜 → 彎臂 → 墜子 → 燭 → 焰（同一側照原稿次序；遠側那組放前面）。
export default function chandelier(ctx, sp) {
  const { Tube, fromScreen, add, sub, mul, norm, dot, flat, V, swell } = ctx;
  const layer = sp.layer || 'wing', ord = sp.after ? { after: sp.after } : { before: sp.before || 'body' };
  ctx.kind('chArm', {
    hatch: { ring: { h: 2.8, W: 1.2, g: (s) => swell(s.D, 0.3, 0.92) }, long: { h: 3.6, W: 0.9, c: 0, g: (s) => swell(s.D, 0.6, 0.96, 1) } },
    outw: [0.5, 1.8], stipple: 0, blur: 0.8, fill: 'arm', alpha: 'armA', wet: 0.85, grain: false,
  }, { shared: true });
  ctx.kind('chCandle', {
    hatch: { ring: { h: 3.4, W: 0.9, g: (s) => swell(s.D, 0.45, 0.95) }, long: false },
    outw: [0.45, 1.4], stipple: 0, blur: 0.8, glow: false, gilt: false, fill: 'wax', alpha: 'waxA', wet: 0.3, hammer: false,
  }, { shared: true });
  ctx.kind('chDrop', {
    hatch: { ring: { h: sp.dropH ?? 2.4, W: 0.7, g: (s) => swell(s.D, sp.dropG ?? 0.2, 0.9) }, long: false },
    outw: [0.4, 1.2], stipple: 0, blur: 0.6, glow: false, gilt: false, fill: 'crystal', alpha: 'crystalA', wet: 1, grain: false, hammer: false,
  }, { shared: true });
  ctx.kind('chSwag', {
    hatch: { ring: { h: sp.swagH ?? 6, W: 0.5, g: (s) => swell(s.D, sp.swagG ?? 0.6, 0.98) }, long: false },
    outw: [0.35, 0.9], stipple: 0, blur: 0.5, glow: false, gilt: false, fill: 'crystal', alpha: 'crystalA', wet: 1, grain: false, hammer: false,
  }, { shared: true });
  ctx.kind('chFlame', { flat: true, outw: [0.3, 0.7], glow: false, gilt: false, fill: 'flame', alpha: 'flameA', wet: 0, hammer: false, grain: false }, { shared: true });
  const units = [], lights = [];
  const P = (q) => fromScreen(q), Zup = [0, 0, 1];
  for (const [i, M] of (sp.membranes || []).entries()) {
    units.push(flat({ name: M.name || `chMem${i}`, pts: M.pts.map(P), w: M.w, normal: M.normal, res: M.res ?? 24,
      barbs: M.barbs || { step: 6, angle: 24, W: 0.35 }, rachis: 0, layer, ...ord, fill: M.fill || 'wing', alpha: M.alpha || 'wingA', wet: 0,
      ...(M.marks ? { marks: M.marks } : {}), ...(M.veins ? { veins: M.veins } : {}), ...(M.inner ? { inner: true, shadow: true, silhouette: true } : {}),
      ...(M.grain === false ? { grain: false } : {}), ...(M.shadow === false ? { shadow: false } : {}) }));
  }
  for (const [i, A] of (sp.arms || []).entries()) {
    const [r0, r1] = A.r || [3.2, 1.8];
    const t = new Tube({ name: A.name || `chArm${i}`, pts: A.pts.map(P), prof: A.prof || [[0, r0, r0], [0.5, (r0 + r1) / 2, (r0 + r1) / 2], [0.97, r1, r1], [1, r1 * 0.6, r1 * 0.6]], step: 0.8, cap: true });
    units.push({ layer, ...ord, name: A.name || `chArm${i}`, kind: 'chArm', t, fill: 'arm', alpha: 'armA' });
  }
  for (const [i, D] of (sp.drops || []).entries()) {
    const top = P(D.at), len = D.len ?? 56, r = D.r ?? 7, nb = D.beads ?? 3, kb = D.chain ?? 0.42;
    const prof = [[0, 0.8, 0.8]];
    for (let b = 0; b < nb; b++) { const s0 = kb * b / nb, s1 = kb * (b + 1) / nb; prof.push([s0 + (s1 - s0) * 0.15, 0.7, 0.7], [s0 + (s1 - s0) * 0.5, r * 0.3, r * 0.3], [s0 + (s1 - s0) * 0.85, 0.7, 0.7]); }
    prof.push([kb + 0.04, r * 0.45, r * 0.45], [kb + (1 - kb) * 0.42, r, r], [kb + (1 - kb) * 0.62, r * 0.98, r * 0.98], [kb + (1 - kb) * 0.86, r * 0.5, r * 0.5], [0.985, r * 0.12, r * 0.12], [1, 0, 0]);
    const t = new Tube({ name: `chDrop${i}`, pts: [top, add(top, [0, 0, -len * 0.5]), add(top, [0, 0, -len])], prof, step: 0.5, sq: D.sq ?? 2, cap: true, roll: 0.4 });
    units.push({ layer, ...ord, name: `chDrop${i}`, kind: 'chDrop', t, fill: 'crystal', alpha: 'crystalA', ...(sp.dropClear ? { clear: sp.dropClear } : {}) });
  }
  for (const [i, Sw] of (sp.swags || []).entries()) { // 垂花串：兩點之間往下垂的一串珠（懸鏈）
    const a = P(Sw.a), b = P(Sw.b), sag = Sw.sag ?? 30, n = 12, pts = [];
    for (let k = 0; k <= n; k++) { const q = k / n; pts.push(add(add(mul(a, 1 - q), mul(b, q)), [0, 0, -sag * 4 * q * (1 - q)])); }
    const r = Sw.r ?? 2.4, nb = Sw.beads ?? 14, prof = [[0, 0.6, 0.6]];
    for (let k = 0; k < nb; k++) { const s0 = k / nb, w = 1 / nb; prof.push([s0 + 0.12 * w, 0.6, 0.6], [s0 + 0.5 * w, r, r], [s0 + 0.88 * w, 0.6, 0.6]); }
    prof.push([1, 0.6, 0.6]);
    if (!nb) prof.splice(0, prof.length, [0, r, r], [1, r, r]);
    const t = new Tube({ name: `chSwag${i}`, pts, prof, step: sp.swagStep ?? 0.5, cap: false });
    units.push({ layer, ...ord, name: `chSwag${i}`, kind: 'chSwag', t, fill: 'crystal', alpha: 'crystalA' });
  }
  const cands = [];
  for (const [i, Cd] of (sp.candles || []).entries()) {
    const base = P(Cd.at), h = Cd.h ?? 18, r = Cd.r ?? 3.4, cup = Cd.cup ?? 7.5;
    const t = new Tube({ name: `chCan${i}`, pts: [add(base, [0, 0, -3]), add(base, [0, 0, h * 0.5]), add(base, [0, 0, h])],
      prof: [[0, cup * 0.45, cup * 0.45], [0.06, cup, cup], [0.14, cup, cup], [0.18, r * 1.1, r * 1.1], [0.24, r, r], [0.95, r, r], [1, r * 0.7, r * 0.7]], step: 0.5, cap: true });
    units.push({ layer, ...ord, name: `chCan${i}`, kind: 'chCandle', t, fill: 'wax', alpha: 'waxA', zones: [{ fill: 'arm', th: [0, 3.1416], s: [0, 0.17], soft: 1 }] });
    const top = add(base, [0, 0, h]), fl = Cd.flame ?? 24, fw = Cd.fw ?? 7;
    const dir = Zup, nn = norm(sub(V, mul(dir, dot(V, dir))));
    cands.push(flat({ name: `chFlm${i}`, kind: 'chFlame', pts: [add(top, [0, 0, 1]), add(top, [0, 0, 1 + fl * 0.5]), add(top, [0, 0, 1 + fl])], normal: nn,
      w: [[0, fw * 0.35], [0.22, fw], [0.45, fw * 0.92], [0.75, fw * 0.45], [1, 0]], barbs: { side: 'none' }, rachis: 0, res: 10, layer, ...ord, fill: 'flame', alpha: 'flameA',
      shadow: false, silhouette: false,
      marks: [{ c: [0.0, 0], r: [fl * 0.22, fw * 0.8], grad: [[0, 'velvet', 0.85], [1, 'velvet', 0]] },
        { c: [0.32, 0], r: [fl * 0.3, fw * 0.62], grad: [[0, 'core', 1], [0.55, 'core', 0.7], [1, 'core', 0]], over: true },
        { c: [0.86, 0], r: [fl * 0.2, fw * 0.6], grad: [[0, 'tipR', 0.6], [1, 'tipR', 0]] }] }));
    if (Cd.light) lights.push({ at: fromScreen(Cd.light.at || [Cd.at[0], Cd.at[1], Cd.at[2] + h + fl * 0.4]), r: Cd.light.r ?? 30 });
  }
  units.push(...cands);
  for (const Lg of sp.lights || []) lights.push({ at: fromScreen(Lg.at), r: Lg.r ?? 40, ...(Lg.bloom !== undefined ? { bloom: Lg.bloom } : {}), ...(Lg.halo !== undefined ? { halo: Lg.halo } : {}) });
  if (lights.length) ctx.R.lumen = [].concat(ctx.R.lumen || [], lights.map((l) => ({ fill: 'lumen', core: 'lumenCore', ...l })));
  return { units };
}
