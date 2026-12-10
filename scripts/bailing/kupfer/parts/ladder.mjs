// 小木梯（frosch3 晴雨蛙卜的道具；三、7 鱗一 frosch 線專屬，照 perch.mjs 前例：道具自成一層、不進剪影與適配畫框）。
// 種類表：「常坐在一截小木梯的橫檔上，前腳搭著上一格」。梯身側面斜靠（往畫面左上），橫檔往畫面深處；蛙坐在下一格、前腳搭上一格。
// 原稿：{ "use": "ladder",
//   "rung": [X, z],            // 下一格（蛙坐的那格）中心：世界 x（＝適配前的畫面 X）與離地高 z；深度＝主幹吻端那個平面
//           或 { "from": "legNear", "to": "armNear", "sink"?: 0 }：下一格墊在 from 那肢的腳底、上一格墊在 to 那肢的手底，lean、gap 由這兩點算（寫了就不看 lean／gap）
//   "dy": 0,                   // 整架梯往遠處挪多少（世界）
//   "yaw": 0,                  // 橫檔方向從「往畫面深處」往右轉幾度（斜看才看得出是梯子）；"auto"＝讓 from 與 to 兩肢的末端都落在橫檔上（to 用遠側的手、from 用近側的腳，梯子自然斜）
//   "lean": 60,                // 梯身跟垂直的夾角（度，往畫面左倒）
//   "gap": 265,                // 兩格的間距（沿梯身）
//   "rungs": 2,                // 幾格（從下一格往上數）
//   "w": 95,                   // 兩根梯腳離中線多遠（深度方向，世界）
//   "top": 70,                 // 最上一格以上梯腳再伸多長；梯腳往下一直伸到地面
//   "railR": 7, "rungR": 6,    // 梯腳、橫檔粗（半徑）
//   "layer": "ladder",         // 遠側梯腳＋橫檔所在的層（畫在蛙後面）
//   "nearLayer": "rail",       // 近側梯腳所在的層（畫在蛙前面）；寫 null＝近側梯腳也放 layer
//   "grips": [{ "limb": "armNear", "toes": [16,20,18,14], "r": 3.2, "wrap": 150, "spread": 7, "disc": 1.6 }…] }
//   grips：從 frog 模組那一肢的最後一段末端長出幾根趾，搭在最近的那一格上、往梯頂方向繞過橫檔（frog 的 digits 是貼地的，搭不上橫檔，所以趾由這裡畫）。
//     toes＝各趾長；r＝趾粗；wrap＝繞橫檔幾度；spread＝趾沿橫檔散開的間距（世界）；disc＝趾尖吸盤是趾粗的幾倍；layer：趾的層（預設＝那一肢的層）。
// 正面模式（frosch3 定稿用，12-08 接手改）：{ "use": "ladder", "front": true, "rung": { "from": "legNear", "to": "armNear", "sink"?: 0 }, … }
//   梯子正面朝畫面：兩根梯腳在畫面左右、近直立，橫檔沿畫面水平（世界 x）方向、看得到整條；蛙側身坐在一格橫檔上。
//   下一格高度＝from 那肢末端（腳）底下、上一格＝to 那肢末端（手）底下；梯面深度＝from 那肢末端的深度＋dy。
//   cx：梯子中線離「主幹 x 範圍中點」再挪多少；w：兩根梯腳離中線（下端）；narrow：上端每 100 高往內收多少（梯子上窄下寬）；
//   above：上一格之上再加幾格（照同一間距）；below：下一格之下再加幾格（碰到地面前停）；top：最上一格以上梯腳再伸多長；lean：梯面往深處倒幾度（"auto"＝讓上一格剛好在 to 那肢末端的深度：手腳都落在橫檔上）。
//   全部單元放 layer（預設 ladder，畫在蛙後面）；趾的 grips 照舊，但趾從橫檔頂上往 curl 那側垂下（-1＝朝看的人，預設；1＝往梯後）。
// 調色盤要有 wood／woodA（梯）、toe（趾）。線法 kind 'ladder'：不熔金、不描金、hammer:false（#gold 時梯不被錘成金屬）。
export default function ladder(ctx, spec) {
  const { m, R, L, Tube, add, sub, mul, norm, cross, dot, len, swell, hash, surfaceLine, K } = ctx;
  const { sin, cos, PI, max, min, abs } = Math;
  ctx.kind('ladder', {
    hatch: {
      ring: { h: 3.4, W: 1.4, g: (s) => swell(s.D, 0.24, 0.9) },
      long: { h: 4.4, W: 1.05, c: 0.1, g: (s) => swell(s.D, 0.5, 0.94, 1) },
    },
    outw: [0.7, 2.6], stipple: 2.4, blur: 1.4, glow: false, gilt: false, fill: 'wood', alpha: 'woodA', wet: 0, hammer: false,
    details: grain,
  });
  const layer = spec.layer || 'ladder', nearLayer = spec.nearLayer === undefined ? 'rail' : spec.nearLayer;
  const y0 = m.main.C[0][1] + (spec.dy || 0);
  const rt0 = 3.2, n = spec.rungs ?? 2, w = spec.w ?? 95;
  const top = spec.top ?? 70, rr = spec.railR ?? 7, ru = spec.rungR ?? 6;
  if (spec.front) return front();
  let lean = (spec.lean ?? 60) * PI / 180, gap = spec.gap ?? 265, rx, rz;
  if (Array.isArray(spec.rung)) [rx, rz] = spec.rung;
  else { // { from: 坐的那肢, to: 搭上一格的那肢 }：下一格放在 from 那肢末端底下、上一格放在 to 那肢末端底下，梯身斜度與間距跟著算
    const Rw = ru + rt0 * 0.8 + (spec.rung.sink ?? 0);
    const F = limbEnd(spec.rung.from), H = limbEnd(spec.rung.to);
    rx = F[0]; rz = F[2] - Rw;
    const dx = H[0] - F[0], dz = H[2] - F[2];
    lean = Math.atan2(-dx, dz); gap = Math.hypot(dx, dz);
    var auto = sub(H, F), Fp = [F[0], F[1], F[2] - Rw];
  }
  // yaw：橫檔方向從「往畫面深處」往右轉幾度（斜四分之三看，梯子才看得出兩根梯腳）；梯腳方向跟橫檔垂直
  const yaw = spec.yaw === 'auto' && auto ? Math.atan2(-auto[1], auto[0]) : (spec.yaw === 'auto' ? 0 : spec.yaw ?? 0) * PI / 180, rd = [sin(yaw), cos(yaw), 0];
  let d = [-sin(lean), 0, cos(lean)];
  if (auto) { const q = sub(auto, mul(rd, dot(auto, rd))); gap = len(q); d = norm(q); }
  else d = norm(sub(d, mul(rd, dot(d, rd))));
  const R0 = auto ? add(Fp, mul(rd, (y0 - Fp[1]) / rd[1])) : [rx, y0, rz];
  const below = R0[2] / d[2]; // 下一格到地面沿梯身的長
  const rail = (sy, name, lay, place) => {
    const a = add(add(R0, mul(d, -below)), mul(rd, sy * w)), b = add(add(R0, mul(d, gap * (n - 1) + top)), mul(rd, sy * w));
    const t = new Tube({ name, pts: [a, mul(add(a, b), 0.5), b], frame: 'z', step: 1.2, prof: [[0, rr, rr], [0.98, rr, rr], [1, rr * 0.6, rr * 0.6]] });
    return { name, layer: lay, kind: 'ladder', t, silhouette: false, rampIn: 2, rampOut: 2, ...place };
  };
  const units = [];
  const rungC = [];
  // 遠側梯腳 → 橫檔（由下往上）→ 近側梯腳
  units.push(rail(1, 'railFar', layer, { before: spec.before ?? 'body' }));
  for (let i = 0; i < n; i++) {
    const c = add(R0, mul(d, gap * i)); rungC.push(c);
    const a = add(c, mul(rd, -w)), b = add(c, mul(rd, w));
    const t = new Tube({ name: `rung${i}`, pts: [b, c, a], frame: 'z', step: 1, prof: [[0, ru, ru], [1, ru, ru]] });
    units.push({ name: `rung${i}`, layer, kind: 'ladder', t, silhouette: false, rampIn: 2, rampOut: 2, before: spec.before ?? 'body' });
  }
  units.push(rail(-1, 'railNear', nearLayer || layer, nearLayer ? { after: spec.nearAfter } : { before: spec.before ?? 'body' }));

  grips(units, rungC, rd, d);
  return { units };

  function grips(units, rungC, rd, d) {
  for (const G of spec.grips || []) {
    const LM = findLimb(G.limb);
    const sd = LM.side === 'near' ? -1 : 1, p = limbEnd(G.limb);
    // 最近的一格（看 x-z 平面的距離）
    let c = rungC[0], bd = 1e9;
    for (const cc of rungC) { const pc = sub(p, cc), dd = len(sub(pc, mul(rd, dot(pc, rd)))); if (dd < bd) { bd = dd; c = cc; } }
    const rt = G.r ?? rt0, Rw = ru + rt * 0.8, toes = G.toes || [16, 20, 18, 14], sp = G.spread ?? 7, dk = G.disc ?? 1.6;
    const lay = G.layer || LM.layer || (sd < 0 && !LM.under ? 'body' : 'under');
    // 起始角：橫檔中心指向腳掌（x-z 平面）；往梯頂那側（-x、+z 的 d 方向）繞過去
    const pc = sub(p, c), u0 = norm(sub(pc, mul(rd, dot(pc, rd))));
    const vd = spec.front ? [0, (spec.curl ?? -1), 0] : d; // 正面模式：趾往看的人那側（curl:-1）或梯後（1）垂下
    let v = norm(sub(vd, mul(u0, dot(vd, u0)))); if (len(v) < 1e-6) v = [0, 0, 1];
    toes.forEach((Lt, i) => {
      const k = i - (toes.length - 1) / 2, oy = k * sp + (G.shift || 0);
      const wr = (G.wrap ?? 150) * PI / 180 * (Lt / max(...toes)), pts = [];
      const np = 8;
      for (let q = 0; q < np; q++) {
        const tq = q / (np - 1), ph = wr * tq;
        const off = add(mul(u0, cos(ph)), mul(v, sin(ph)));
        pts.push(add(add(c, mul(rd, dot(sub(p, c), rd) + oy)), mul(off, Rw)));
      }
      pts[0] = add(p, mul(rd, oy * 0.4));
      const sd2 = 0.26;
      const prof = [[0, rt * 1.1, rt * 0.95], [0.4, rt * 0.85, rt * 0.75], [1 - sd2, rt * 0.8, rt * 0.62], [1 - sd2 * 0.5, rt * dk, rt * 0.75], [1 - sd2 * 0.12, rt * dk * 0.84, rt * 0.62], [1, 0, 0]];
      const t = new Tube({ name: `${G.limb}G${i}`, pts, frame: 'pt', step: 0.5, prof });
      units.push({ name: `${G.limb}G${i}`, layer: lay, kind: 'toe', t, fill: G.fill || 'toe', rampIn: 3, rampOut: 2, shadow: true,
        ...(G.before ? { before: G.before } : G.after ? { after: G.after } : {}) });
    });
  }
  }

  // 正面朝畫面的梯子
  function front() {
    const layer = spec.layer || 'ladder';
    const n = 0, w = spec.w ?? 230, top = spec.top ?? 60, rr = spec.railR ?? 7, ru = spec.rungR ?? 6;
    const Rw = ru + rt0 * 0.8 + (spec.rung.sink ?? 0);
    const F = limbEnd(spec.rung.from), Hh = limbEnd(spec.rung.to);
    const z0 = F[2] - Rw, z1 = Hh[2] - Rw, gap = z1 - z0;
    const xs = m.main.C.map((c) => c[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2 + (spec.cx || 0);
    const yP = F[1] + (spec.dy || 0), tl = spec.lean === 'auto' ? (Hh[1] - F[1]) / gap : Math.tan((spec.lean || 0) * PI / 180), nk = (spec.narrow || 0) / 100;
    const rd = [1, 0, 0], d = norm([0, tl, 1]);
    const at = (z) => [cx, yP + (z - z0) * tl, z];               // 中線上高 z 的點
    const hw = (z) => w - nk * z;                                   // 高 z 處的半寬
    const zs = [];
    for (let k = spec.below ?? 0; k >= 1; k--) if (z0 - k * gap > ru * 3) zs.push(z0 - k * gap);
    zs.push(z0, z1);
    for (let k = 1; k <= (spec.above ?? 0); k++) zs.push(z1 + k * gap);
    const zt = zs[zs.length - 1] + top, units = [], rungC = [];
    for (const sx of [-1, 1]) {
      const a = add(at(0), [sx * hw(0), 0, 0]), b = add(at(zt), [sx * hw(zt), 0, 0]);
      const t = new Tube({ name: sx < 0 ? 'railL' : 'railR', pts: [a, mul(add(a, b), 0.5), b], frame: 'z', step: 1.2, prof: [[0, rr, rr], [0.985, rr, rr], [1, rr * 0.6, rr * 0.6]] });
      units.push({ name: t.name, layer, kind: 'ladder', t, silhouette: false, rampIn: 2, rampOut: 2, before: spec.before ?? 'body' });
    }
    zs.forEach((z, i) => {
      const c = at(z), e = hw(z) - rr * 0.4; rungC.push(c);
      const t = new Tube({ name: `rung${i}`, pts: [add(c, [e, 0, 0]), c, add(c, [-e, 0, 0])], frame: 'z', step: 1, prof: [[0, ru, ru], [1, ru, ru]] });
      units.push({ name: `rung${i}`, layer, kind: 'ladder', t, silhouette: false, rampIn: 2, rampOut: 2, before: spec.before ?? 'body' });
    });
    grips(units, rungC, rd, d);
    return { units };
  }

  // 照 frog 模組的算法找那一肢最後一段的末端（frog 凍結，這裡照它的式子重算一次）
  function findLimb(name) {
    const fs = (R.parts || []).find((p) => p.use === 'frog'), LM = fs && fs.limbs.find((l) => l.name === name);
    if (!LM) throw new Error(`ladder：找不到 frog 的肢 ${name}`);
    return LM;
  }
  function limbEnd(name) {
    const LM = findLimb(name), sd = LM.side === 'near' ? -1 : 1, u = LM.at * L, f = m.main.fr(u);
    const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd), ls = LM.scale ?? 1;
    let p = m.main.S(u, sd * LM.root[0], LM.root[1] ?? 0.8);
    for (const sg of LM.segs) for (const j of sg.joints) {
      p = add(p, add(add(mul(fwd, j[0] * ls), mul(lat, j[1] * ls)), [0, 0, (j[2] || 0) * ls]));
      if (j[3] != null) p = [p[0], p[1], j[3] * ls];
    }
    return p;
  }

  // 木紋：沿梯腳、橫檔的縱向細紋，偶爾一個節
  function grain(U) {
    const tt = U.t, strokes = [], dots = [];
    const nn = Math.round(tt.L / 14);
    for (let i = 0; i < nn; i++) {
      const u0 = hash(i, 5, 91) * tt.L, l = 14 + 30 * hash(i, 6, 91), th = -2.2 + 3.4 * hash(i, 7, 91);
      strokes.push(...surfaceLine(tt, (x) => [x, th + 0.05 * Math.sin(x / 6)], u0, min(tt.L, u0 + l), 1.3 / K(), (x) => 0.75 * Math.sin(PI * (x - u0) / l)));
    }
    return { strokes, dots };
  }
}
