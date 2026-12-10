// scarab（三、8 skarabaeus 線專屬，編輯部自訂 12-08）：糞金龜／聖甲蟲的四樣東西——球、頭前的鏟（齒冠）、前腳扁寬的鋸齒脛、舉著的發光圓盤。
// 都是有寫才畫；身體仍是原稿的主幹與核心 limbs。
// 原稿：{ "use":"scarab",
//   "ball"?:{ "at":[X,Y,z]（球心，跟 spine 同寫法）, "r":80, "fill":"ball", "alpha":"ballA", "layer":"ball", "before"?, "after"?,
//             "dirt"?:{ "n":260, "r":[0.8,2.2], "seed":5 }（土粒＝墨點；泥球用）, "wet":0.2, "gilt":false, "stipple":3.2 }
//       球＝一根橫放的管（軸跟看的方向垂直，照核心 crown 的做法），自成一層（道具）；回 pivots[layer]＝球心。
//   "clypeus"?:{ "s":0.012（頭端在主幹哪裡）, "th":0.15, "n":6（齒數）, "len":26, "w":8（每齒最寬的半寬）, "spread":62（扇的半角，度）,
//             "raise":10（往上翹，度；齒冠寫 40～70）, "roll":0（繞前後軸往看的人轉，度）, "tip":0.0（齒尖收到多細，0 尖、0.4 鈍）, "fill":"clypeus", "alpha":"clypeusA",
//             "layer":"body", "after"?（預設 body）, "barbs"?（預設不畫羽枝，改刻一排放射細線 step 3）,
//             "plate"?:{ "len":40, "w":1, "at":0.8 }（鏟板：一片扇形板，齒從板緣 at 處長出去、板蓋住齒根；不寫＝齒從頭端放射） }
//       鏟＝n 片從頭端放射的扁片，互相壓住，外緣自然成鋸齒；遠側的先畫。
//   "tibia"?:[{ "leg":"legNear0", "u":[0.45,0.8]（腳那根管的哪一段，0 根～1 腳尖）, "w":[2.5,6]（扁片半寬：根、末端）,
//             "teeth":4, "tooth":6（齒長）, "side":1（齒朝哪邊，-1 反過來）, "fill"?（預設 body）, "alpha"? }]
//       前腳扁寬的脛＝沿那一段貼一片扁片（面朝看的人），外緣一排三角齒；跟著那條腿畫（after 腿名、同一層）。
//   "disc"?:{ "at":[X,Y,z], "r":70, "face"?:[x,y,z]（盤面法向，預設朝看的人）, "fill":"disc", "grad"?:[[0,"discCore"],[0.6,"disc"],[1,"discRim"]],
//             "rings"?:[0.97,0.74,0.42], "rays"?:{ "n":24, "len":[34,20], "w":3.2, "fill":"ray", "alpha":"rayA" }, "alpha":"discA", "layer":"disc", "before"? }
//       圓盤＝一片圓扁片（放射漸層＋墨線同心圈），盤緣一圈長短交錯的光芒（像聖體光座）；光暈另掛 glow point 在同一個 at。
// 大小：球約 40～80 KB（照大小；土粒一點約 30 bytes）；鏟一齒約 3 KB；脛一條約 8 KB；圓盤約 15 KB＋光芒一根約 2 KB。
export default function scarab(ctx, sp) {
  const { m, Tube, fromScreen, add, sub, mul, norm, cross, dot, swell, flat, V } = ctx;
  const { PI, sin, cos, sqrt, max } = Math;
  const units = [], pivots = {};
  const last = ctx.R.seams ? 'head' : 'body';

  // ---- 球
  if (sp.ball) {
    const B = sp.ball, C = fromScreen(B.at), r = B.r ?? 80, layer = B.layer || 'ball';
    ctx.kind('scarabBall', {
      hatch: { ring: { h: 3.0, W: 1.2, g: (s) => swell(s.D, 0.12, 0.9) }, long: { h: 3.8, W: 0.95, c: 0.2, g: (s) => swell(s.D, 0.38, 0.95, 1) } },
      outw: [0.6, 2.4], stipple: B.stipple ?? 3.2, blur: 1.4, glow: false, gilt: !!B.gilt, fill: B.fill || 'ball', alpha: B.alpha || 'ballA', wet: B.wet ?? 0.2, hammer: B.hammer ?? true,
      ...(B.dirt ? { details: () => dirt() } : {}),
    });
    const prof = [0, 0.04, 0.12, 0.22, 0.34, 0.5, 0.66, 0.78, 0.88, 0.96, 1].map((q) => { const y = sqrt(max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, y, y]; });
    const X = [r, 0, 0];
    const t = new Tube({ name: 'scarabBall', pts: [sub(C, X), C, add(C, X)], prof, frame: 'pt', step: 1, cap: true });
    units.push({ name: 'scarabBall', layer, kind: 'scarabBall', t, fill: B.fill || 'ball', alpha: B.alpha || 'ballA', rampIn: 1, rampOut: 1,
      ...(B.before ? { before: B.before } : {}), ...(B.after ? { after: B.after } : {}) });
    pivots[layer] = C;
    function dirt() { // 土粒：球面上看得到的那半邊撒墨點
      const D = B.dirt, rr = ctx.rng(D.seed ?? 5), [r0, r1] = D.r || [0.8, 2.2], dots = [];
      for (let i = 0; i < (D.n ?? 260); i++) { const u = (0.04 + 0.92 * rr()) * t.L, th = (rr() - 0.5) * 2 * PI, a = t.arcAt(u);
        if (!a || !t.inArc(th, a, 0.08)) continue; dots.push({ p: ctx.P2(t.S(u, th)), r: r0 + (r1 - r0) * rr() ** 2 }); }
      return { strokes: [], dots };
    }
  }

  // ---- 頭前的鏟／齒冠
  if (sp.clypeus) {
    const Cl = sp.clypeus, u = (Cl.s ?? 0.012) * m.L, f = m.main.fr(u);
    const fwd = mul(f.T, -1), rl = (Cl.roll ?? 0) * PI / 180; // roll：鏟面繞前後軸往看的人轉（度；側看時鏟才看得見）
    const up = norm(sub(mul(f.Up, cos(rl)), mul(f.Lat, sin(rl)))), lat = norm(add(mul(f.Lat, cos(rl)), mul(f.Up, sin(rl))));
    const root = add(m.main.S(u, Cl.th ?? 0.15), mul(fwd, -(Cl.back ?? 4)));
    const rz = (Cl.raise ?? 10) * PI / 180, dc = norm(add(mul(fwd, cos(rz)), mul(up, sin(rz)))), nrm = norm(sub(mul(up, cos(rz)), mul(fwd, sin(rz))));
    const n = Cl.n ?? 6, sprd = (Cl.spread ?? 62) * PI / 180, L0 = Cl.len ?? 26, W0 = Cl.w ?? 8, tip = Cl.tip ?? 0;
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? 0 : -sprd + 2 * sprd * i / (n - 1), d = norm(add(mul(dc, cos(a)), mul(lat, sin(a))));
      const Li = L0 * (1 - (Cl.taper ?? 0.18) * Math.abs(a) / max(1e-6, sprd));
      list.push({ a, d, Li, i });
    }
    const PL = Cl.plate ? { len: 40, w: 1, ...Cl.plate } : null; // 鏟板：齒長在板緣上，板最後畫、蓋住齒根
    list.sort((p, q) => sin(q.a) - sin(p.a)); // 遠側（lat 正）先畫
    for (const { d, Li, i } of list) {
      const nn = norm(sub(nrm, mul(d, dot(nrm, d))));
      units.push(flat({
        name: `scarabClyp${i}`, layer: Cl.layer || last, after: Cl.after || last, ...(Cl.kind ? { kind: Cl.kind } : {}),
        pts: (() => { const r0 = PL ? add(root, mul(d, PL.len * (PL.at ?? 0.8))) : root; return [r0, add(r0, mul(d, Li * 0.5)), add(r0, mul(d, Li))]; })(),
        w: [[0, W0 * 0.35], [0.35, W0 * 0.85], [0.62, W0], [0.86, W0 * (0.55 + tip * 0.4)], [1, W0 * tip * 0.5]],
        normal: nn, barbs: Cl.barbs || { step: 3, angle: 12, W: 0.6, side: 'both' }, rachis: Cl.rachis ?? 0.7, res: 10,
        fill: Cl.fill || 'clypeus', alpha: Cl.alpha || 'clypeusA', wet: Cl.wet ?? 0.8, shadow: Cl.shadow ?? true,
        ...(Cl.marks ? { marks: Cl.marks } : {}),
      }));
    }
    if (PL) { const Lp = PL.len, Wp = Lp * sin(sprd) * PL.w;
      units.push(flat({
        name: 'scarabClypPlate', layer: Cl.layer || last, after: Cl.after || last, ...(Cl.kind ? { kind: Cl.kind } : {}),
        pts: [root, add(root, mul(dc, Lp * 0.5)), add(root, mul(dc, Lp))],
        w: [[0, Wp * 0.45], [0.25, Wp * 0.8], [0.55, Wp * 0.98], [0.75, Wp * 0.9], [0.9, Wp * 0.66], [1, Wp * 0.2]],
        normal: nrm, barbs: Cl.barbs || { step: 3, angle: 12, W: 0.6, side: 'both' }, rachis: Cl.rachis ?? 0.7, res: 12,
        fill: Cl.fill || 'clypeus', alpha: Cl.alpha || 'clypeusA', wet: Cl.wet ?? 0.8, shadow: Cl.shadow ?? true,
        ...(PL.marks ? { marks: PL.marks } : {}),
      }));
    }
  }

  // ---- 前腳扁寬的鋸齒脛
  for (const [k, Tb] of (sp.tibia || []).entries()) {
    const lm = (m.limbs || []).find((l) => l.LM.name === Tb.leg);
    if (!lm) throw new Error(`scarab tibia 找不到腿「${Tb.leg}」（原稿 limbs 的 name）`);
    const lg = lm.leg, [a0, a1] = Tb.u || [0.45, 0.8], u0 = a0 * lg.L, u1 = a1 * lg.L, um = (u0 + u1) / 2;
    const T = norm(sub(lg.fr(u1).C, lg.fr(u0).C));
    let nrm = norm(sub(V, mul(T, dot(V, T))));
    const out = mul(norm(cross(nrm, T)), Tb.side ?? 1);
    const [w0, w1] = Tb.w || [2.5, 6], sideOut = (Tb.side ?? 1) > 0;
    const pass = { layer: Tb.layer || 'body', after: Tb.leg, fill: Tb.fill || 'body', ...(Tb.alpha ? { alpha: Tb.alpha } : { alpha: 'bodyA' }), wet: Tb.wet ?? 0.7, ...(Tb.kind ? { kind: Tb.kind } : {}) };
    // 扁片：中線偏向齒那側（另一側貼著管）
    const mid = (u) => add(lg.fr(u).C, mul(out, 0));
    const wl = (q) => w0 + (w1 - w0) * q;
    units.push(flat({ ...pass, name: `scarabTib${k}`, normal: nrm,
      pts: [mid(u0), mid(um), mid(u1)],
      w: [[0, sideOut ? wl(0) * 0.6 : wl(0), sideOut ? wl(0) : wl(0) * 0.6], [0.5, sideOut ? wl(0.5) * 0.6 : wl(0.5), sideOut ? wl(0.5) : wl(0.5) * 0.6], [0.92, sideOut ? wl(1) * 0.6 : wl(1), sideOut ? wl(1) : wl(1) * 0.6], [1, wl(1) * 0.3, wl(1) * 0.3]],
      barbs: { side: 'none' }, rachis: 0.6, res: 8 }));
    const nT = Tb.teeth ?? 4, tl = Tb.tooth ?? 6;
    for (let i = 0; i < nT; i++) {
      const q = nT === 1 ? 1 : 0.35 + 0.65 * i / (nT - 1), u = u0 + (u1 - u0) * q, base = add(lg.fr(u).C, mul(out, wl(q) * (Tb.at ?? 0.55)));
      const d = norm(add(out, mul(T, 0.45))), l = tl * (0.7 + 0.3 * q);
      units.push(flat({ ...pass, name: `scarabTibT${k}_${i}`, normal: nrm,
        pts: [base, add(base, mul(d, l * 0.5)), add(base, mul(d, l))], w: [[0, l * 0.42], [0.5, l * 0.24], [1, 0]],
        barbs: { side: 'none' }, rachis: 0, res: 6 }));
    }
  }

  // ---- 發光圓盤
  if (sp.disc) {
    const Dc = sp.disc, C = fromScreen(Dc.at), r = Dc.r ?? 70, layer = Dc.layer || 'disc';
    const nrm = norm(Dc.face || V);
    let ax = cross(nrm, [0, 0, 1]); ax = ax[0] * ax[0] + ax[1] * ax[1] + ax[2] * ax[2] < 1e-4 ? [1, 0, 0] : norm(ax);
    const bx = norm(cross(nrm, ax));
    ctx.kind('scarabDisc', { flat: true, outw: [0.5, 1.8], glow: false, gilt: false, wet: Dc.wet ?? 0.6, hammer: false });
    ctx.kind('scarabRay', { flat: true, outw: [0.35, 1.1], glow: false, gilt: false, wet: 0.4, hammer: false });
    const base = { layer, kind: 'scarabRay', normal: nrm, barbs: { side: 'none' }, rachis: 0, res: 6, shadow: Dc.rayShadow ?? false, ...(Dc.before ? { before: Dc.before } : {}) };
    const Ry = Dc.rays;
    if (Ry) {
      const n = Ry.n ?? 24, [La, Lb] = Ry.len || [34, 20], w = Ry.w ?? 3.2;
      for (let i = 0; i < n; i++) {
        const ang = 2 * PI * i / n + (Ry.rot ?? 0), d = add(mul(ax, cos(ang)), mul(bx, sin(ang))), l = i % 2 ? Lb : La;
        const p0 = add(C, mul(d, r * 0.9));
        units.push(flat({ ...base, name: `scarabRay${i}`, pts: [p0, add(p0, mul(d, l * 0.5)), add(p0, mul(d, l))],
          w: [[0, w * (i % 2 ? 0.8 : 1)], [0.6, w * 0.45], [1, 0]], fill: Ry.fill || 'ray', alpha: Ry.alpha || 'rayA' }));
      }
    }
    const S = [0, 0.03, 0.1, 0.2, 0.32, 0.5, 0.68, 0.8, 0.9, 0.97, 1];
    units.push(flat({ ...base, kind: 'scarabDisc', name: 'scarabDisc', shadow: Dc.shadow ?? true, silhouette: true,
      pts: [sub(C, mul(ax, r)), C, add(C, mul(ax, r))], res: 24,
      w: S.map((q) => [q, r * sqrt(max(0, 1 - (2 * q - 1) ** 2))]),
      fill: Dc.fill || 'disc', alpha: Dc.alpha || 'discA',
      marks: [{ fill: Dc.fill || 'disc', round: true, s: [0, 1], v: [-1, 1], grad: Dc.grad || [[0, 'discCore'], [0.6, 'disc'], [1, 'discRim']],
        rings: Dc.rings || [0.97, 0.74, 0.42], ringW: Dc.ringW ?? 0.8, soft: 0 }],
      ...(Dc.dots ? { dots: Dc.dots } : {}),
    }));
    pivots[layer] = C;
  }
  return { units, pivots };
}
