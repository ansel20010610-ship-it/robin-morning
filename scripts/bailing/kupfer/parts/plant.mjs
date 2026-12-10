// plant（三、8 共用部位，編輯部自訂 12-08）：莖、葉、羽狀葉、窄葉、扇葉、嫩芽、鱗莖。flora 13 種與 gluehwurm3 的草莖。
// 莖＝管（線法 stalk：細環線＋長線，啞光，不描金、不錘金）；葉＝扁片（羽軸＝中肋、羽枝＝側脈）；鱗莖、花苞＝圓管。
// 原稿：{ "use":"plant", "layer":"plant"（原稿 layers 要有）, "before"?/"after"?（預設 before 主幹第一段＝植物在身體後；身體上長出來的寫 after）,
//   "stems":[{ pts:[[X,Y,z]…] 或 from:{ at, th, dir:[往前,往外,往上], len }, r:[[s,半徑]…], fill:"stalk", alpha:"stalkA", name? }],
//   "leaves":[{ type:"blade"（預設，寬葉）|"narrow"（窄葉，平行脈）|"pinnate"（羽狀複葉：中軸＋兩排小葉）|"fan"（扇：一把窄葉從一點散開）,
//              pts:[[X,Y,z]×2～4]（根→尖）或 from:{ at, th, dir, len }, w:半寬, normal?:[x,y,z]（預設朝上偏向看的人）,
//              droop?:0（尖端往下垂，世界單位）, step?, angle?, W?, rachis?, fill:"folium", alpha:"foliumA", name?,
//              n?（pinnate 每側小葉數 12／fan 片數 9）, spread?（fan 張開度數 110）, lw?（pinnate 小葉長，預設 len×0.28）,
//              marks?／dots?／veins?（核心扁片花紋，照 ctx.flat） }],
//   "bulbs":[{ at:[X,Y,z], r:14, h?:r, fill:"bulb", alpha:"bulbA", tip?:0（往上收尖多長＝花苞） }],
//   "shadow"?:false, "silhouette"?:false（植物預設不投影、不進剪影、不進適配畫框：寫 true 才算） }
// 座標：pts、bulb at 跟 spine 同寫法（畫面 X、Y＋離地 z）；from＝長在主幹上（at 沿中軸 s、th 截面角、dir 照 appendage 的「往前、往外、往上」）。
// 大小：寬葉一片約 6～8 KB（羽枝多）、窄葉約 4 KB、莖一根約 10～20 KB（照長短）；pinnate 一片＝1＋2n 片扁片，n 12 約 100 KB。
export default function plant(ctx, sp) {
  const { Tube, swell, flat, fromScreen, add, sub, mul, norm, cross, dot, m, V } = ctx;
  const { PI, sin, cos, max } = Math;
  ctx.kind('stalk', {
    hatch: { ring: { h: 3.2, W: 1.3, g: (s) => swell(s.D, 0.26, 0.92) }, long: { h: 4.4, W: 1.0, c: 0.1, g: (s) => swell(s.D, 0.5, 0.95, 1) } },
    outw: [0.6, 2.2], stipple: 3.2, blur: 1.4, glow: false, gilt: false, fill: 'stalk', alpha: 'stalkA', wet: 0.15, hammer: false,
  }, { shared: true });
  ctx.kind('leaf', { flat: true, outw: [0.45, 1.3], glow: false, gilt: false, fill: 'folium', alpha: 'foliumA', wet: 0.1, hammer: false }, { shared: true });
  ctx.kind('bulb', {
    hatch: { ring: { h: 3.6, W: 1.2, g: (s) => swell(s.D, 0.3, 0.92) } },
    outw: [0.6, 2.4], stipple: 3.4, blur: 1.6, glow: false, gilt: false, fill: 'bulb', alpha: 'bulbA', wet: 0.2, hammer: false,
  }, { shared: true });
  const first = ctx.R.seams ? 'tail' : 'body';
  const layer = sp.layer || 'plant', units = [];
  const pass = { layer, shadow: sp.shadow ?? false, silhouette: sp.silhouette ?? false, ...(sp.after ? { after: sp.after } : { before: sp.before ?? first }) };
  // 長在主幹上：at／th → 根、方向（往前＝頭的方向、往外＝離開身體那側、往上＝天）
  const fromMain = (F) => {
    const t = m.main, u = (F.at ?? 0.5) * t.L, f = t.fr(u), th = F.th ?? 0, P = t.S(u, th), N = t.Ng(u, th);
    const out = norm(sub(N, mul(f.T, dot(N, f.T)))), d = F.dir || [0, 1, 0.3];
    const dir = norm(add(add(mul(f.T, -d[0]), mul(out, d[1])), mul([0, 0, 1], d[2])));
    return { root: add(P, mul(N, -1)), dir, len: F.len ?? 60 };
  };
  const ptsOf = (o) => {
    if (o.pts) return o.pts.map(fromScreen);
    const { root, dir, len } = fromMain(o.from || {}), dr = o.droop ?? 0;
    return [root, add(root, add(mul(dir, len * 0.5), [0, 0, -dr * 0.25])), add(root, add(mul(dir, len), [0, 0, -dr]))];
  };
  const faceUp = (pts, nrm) => { // 葉面法向：預設朝上、偏向看的人，跟葉軸垂直
    const T = norm(sub(pts[pts.length - 1], pts[0])); let n = norm(nrm || add([0, 0, 1], mul(V, 0.4)));
    n = norm(sub(n, mul(T, dot(n, T)))); return n;
  };
  const leafFlat = (Lf, name, pts, w, extra = {}) => flat({ ...pass, name, kind: 'leaf', normal: faceUp(pts, Lf.normal), pts,
    w: Lf.prof || [[0, w * 0.08], [0.12, w * 0.55], [0.4, w], [0.7, w * 0.78], [0.9, w * 0.35], [1, 0]],
    barbs: { step: Lf.step ?? 6, angle: Lf.angle ?? 44, W: Lf.W ?? 1.1, side: 'both' }, rachis: Lf.rachis ?? 1.6,
    fill: Lf.fill || 'folium', alpha: Lf.alpha || 'foliumA', ...(Lf.marks ? { marks: Lf.marks } : {}), ...(Lf.dots ? { dots: Lf.dots } : {}), ...(Lf.veins ? { veins: Lf.veins } : {}), ...extra });

  for (const [i, S] of (sp.stems || []).entries()) {
    const pts = ptsOf(S), rp = S.r || [[0, 7], [1, 4]];
    const t = new Tube({ name: S.name || `stem${i}`, pts, frame: 'z', step: 1.2, prof: rp.map(([s, r]) => [s, r, r]), cap: true });
    units.push({ ...pass, name: t.name, kind: 'stalk', t, rampIn: 2, rampOut: 2, fill: S.fill || 'stalk', alpha: S.alpha || 'stalkA' });
  }
  for (const [i, B] of (sp.bulbs || []).entries()) { // 鱗莖、花苞：一顆圓（tip＞0 往上收尖）
    const c = fromScreen(B.at), r = B.r ?? 14, h = B.h ?? r, tip = B.tip ?? 0;
    const pts = [sub(c, [0, 0, h]), c, add(c, [0, 0, h + tip])];
    const prof = [[0, 0, 0], [0.1, r * 0.6, r * 0.6], [0.4, r, r], [0.7, r * 0.8, r * 0.8], [1, 0, 0]];
    const t = new Tube({ name: B.name || `bulb${i}`, pts, frame: 'pt', step: 0.8, prof, cap: true });
    units.push({ ...pass, name: t.name, kind: 'bulb', t, rampIn: 3, rampOut: 3, fill: B.fill || 'bulb', alpha: B.alpha || 'bulbA' });
  }
  for (const [i, Lf] of (sp.leaves || []).entries()) {
    const type = Lf.type || 'blade', nm = Lf.name || `leaf${i}`, pts = ptsOf(Lf), w = Lf.w ?? 30;
    if (type === 'blade') units.push(leafFlat(Lf, nm, pts, w));
    else if (type === 'narrow') units.push(leafFlat({ angle: 7, step: 3.2, W: 0.7, rachis: 0.8, prof: [[0, w * 0.6], [0.15, w], [0.7, w * 0.85], [0.95, w * 0.25], [1, 0]], ...Lf }, nm, pts, w));
    else if (type === 'pinnate' || type === 'fan') {
      const n = Lf.n ?? (type === 'fan' ? 9 : 12), base = pts[0], tipP = pts[pts.length - 1], T = norm(sub(tipP, base)), N0 = faceUp(pts, Lf.normal), S0 = norm(cross(N0, T));
      const len = Math.hypot(...sub(tipP, base));
      if (type === 'pinnate') { // 中軸（細扁片）＋兩排小葉，越往尖越短，往下垂
        units.push(flat({ ...pass, name: nm + 'r', kind: 'leaf', normal: N0, pts, w: [[0, 2.2], [1, 0.6]], barbs: { side: 'none' }, rachis: 1.4, fill: Lf.fill || 'folium', alpha: Lf.alpha || 'foliumA' }));
        const lw = Lf.lw ?? len * 0.28, ww = Lf.w ?? 7, dr = Lf.droop ?? 0.12;
        const acc = [0]; for (let j = 1; j < pts.length; j++) acc.push(acc[j - 1] + Math.hypot(...sub(pts[j], pts[j - 1])));
        const along = (q) => { const x = q * acc[acc.length - 1]; let j = 1; while (j < pts.length - 1 && acc[j] < x) j++; const f = (x - acc[j - 1]) / ((acc[j] - acc[j - 1]) || 1); return { P: add(pts[j - 1], mul(sub(pts[j], pts[j - 1]), f)), T: norm(sub(pts[j], pts[j - 1])) }; };
        for (let k = 0; k < n; k++) for (const sg of [-1, 1]) {
          const q = 0.12 + 0.84 * k / max(1, n - 1), A = along(q), P = A.P, Tk = A.T, Sk = norm(cross(N0, Tk)), l = lw * (1 - 0.6 * q) * (0.9 + 0.2 * ((k * 7 + (sg > 0 ? 3 : 0)) % 5) / 5);
          const d = norm(add(add(mul(Sk, sg * cos(0.6)), mul(Tk, sin(0.6))), mul(N0, -dr)));
          const p2 = [P, add(P, add(mul(d, l * 0.5), mul(N0, l * 0.05))), add(P, add(mul(d, l), mul(N0, -l * dr * 0.4)))];
          units.push(leafFlat({ angle: 30, step: 4, W: 0.7, rachis: 0.7, prof: [[0, ww * 0.3], [0.25, ww], [0.7, ww * 0.7], [1, 0]], ...Lf, marks: undefined, dots: undefined, veins: undefined }, `${nm}p${k}${sg > 0 ? 'a' : 'b'}`, p2, ww));
        }
      } else { // 扇：n 片窄葉從 base 散開（摺扇＝每片稍微交錯）
        const spread = (Lf.spread ?? 110) * PI / 180;
        for (let k = 0; k < n; k++) {
          const a = -spread / 2 + spread * k / max(1, n - 1), d = norm(add(mul(T, cos(a)), mul(S0, sin(a))));
          const lift = (k % 2 ? 1 : -1) * (Lf.pleat ?? 3), Nk = norm(add(N0, mul(S0, (k % 2 ? 0.25 : -0.25))));
          const p2 = [base, add(base, add(mul(d, len * 0.5), mul(N0, lift))), add(base, add(mul(d, len), mul(N0, lift - (Lf.droop ?? 0))))];
          units.push(flat({ ...pass, name: `${nm}f${k}`, kind: 'leaf', normal: Nk, pts: p2, w: [[0, 1.5], [0.3, w * 0.7], [0.85, w], [1, w * 0.4]],
            barbs: { step: 3.4, angle: 6, W: 0.7, side: 'both' }, rachis: 1.0, fill: Lf.fill || 'folium', alpha: Lf.alpha || 'foliumA' }));
        }
      }
    } else throw new Error(`plant 的葉 type 要是 blade／narrow／pinnate／fan（現在是 ${type}）`);
  }
  return { units };
}
