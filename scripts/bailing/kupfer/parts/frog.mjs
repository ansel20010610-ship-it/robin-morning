// 蛙（parts/frog.mjs，三、7 frosch2 試畫時寫；之後的蛙共用，改先在接力單提）
// 做三樣：四肢（前肢一段撐地；後肢摺成大腿／小腿／腳三段蹲坐）、吸盤趾、鳴囊。身體本身用原稿的 spine／radius（核心主幹）。
// 原稿寫法：
//   "parts": [{ "use": "frog",
//     "limbs": [{ "name": "armNear", "side": "near", "at": 0.29, "root": [2.05, 0.8], "layer": "body",
//                 "segs": [{ "joints": [[往前, 往外, 往上, 地面高?]…], "r": [起點半徑, 各關節半徑…], "flat": 0.92 }…],
//                 "digits": { "beta": [度…], "len": […], "r": 3.6, "disc": 1.75, "off": 4 } }…],
//     "sac": { "at": 0.13, "r": 24, "h": 40, "long": 1.2, "drop": 10, "k": 0.5, "wrinkles": 7 },
//     "farEye": { "lift": 0.1, "cap": 0.45 },
//     "ao": 0.2, "aoR": 30 }]
// - limbs：每一肢一個起點（主幹 at 的位置、截面角度 root[0]（正數，遠近側自動加號）、徑向比例 root[1]），
//   segs 一段一根管，下一段從上一段的末端接；joints 跟核心 limbs 一樣是相對身體的 [往前, 往外, 往上, 地面高(可省)]。
//   每段兩端自動加圓頭（膝、踵、肘不會掐成香腸結）；第一段預設從冒出身體的地方畫起，寫 "from": "cap" 就整段連圓頭都畫（大腿）。
//   遠側（side:"far"）放在 layer（預設 under）、畫在身體前；近側放在 layer（預設 body）、畫在身體後（寫 under:true 就跟遠側一樣放 under、畫在身體前，肩被身體蓋住）。
//   注意：眼瞼隆起的輪廓用「eyes 跟的那層的第一個單元」當頭（核心 headPoly），所以畫在身體前的肢不要放進身體那層。
// - digits：從最後一段的末端（掌、蹠）在地面上放射，beta＝跟「往前」的夾角（度，正＝往外）；趾尖是圓吸盤（disc＝吸盤半寬是趾半徑的幾倍）。
// - sac：鳴囊，喉下一顆半鼓的囊（at＝主幹 s、r＝左右半寬、long＝前後比左右長幾倍、h＝囊高、drop＝再往下垂多少、k＝上端埋在喉裡多深、tilt＝軸往前斜幾度），
//   在 layer（預設 sac）、畫在身體前（被下巴蓋住上緣）；表面幾道縱向細褶。manifest 的 pivots 多一個 sac（囊的上緣，給鼓動用）。
// - 調色盤要有：body／bodyA（四肢）、toe（趾）、sac／sacA（鳴囊）。
// ---- 三、7 共用部位（12-08）加的參數（沒寫＝跟以前一模一樣，frosch2 逐位不變）----
// - segs[].bulge：[位置 0～1, 鼓多少, 寬?=0.25]（這段管在「位置」附近半徑乘 1＋鼓多少；雨蛙大腿、蟾蜍前臂的肉，不再像一根水管）。可以寫多個：[[0.3,0.35],[0.8,-0.2]]。
// - segs[].prof：[[位置, 倍數]…]（整段半徑再乘一條曲線，例如 [[0,1.15],[0.5,1],[1,0.7]]＝根粗尾細）。寫了 bulge／prof 那段會多切幾站。
// - sac.outw：[細, 粗] 外框（預設 [0.6, 2.8]）；sac.ink：排線粗細倍數（預設 1；0.6＝淡、囊顯得薄而亮）；
//   sac.gleam：0～1，囊的下半朝看的人那面加一長一短兩片亮的反光（鼓起來的薄膜才有；色＝sheen，gleamA＝不透明度的調色盤鍵，預設 sacA）；sac.wet 照舊。
export default function frog(ctx, spec) {
  const { m, R, L, Tube, add, sub, mul, dot, cross, len, norm, mix, clamp, smooth, swell, surfaceLine, P2, K } = ctx;
  const { sin, cos, PI, max, min, exp, abs } = Math;
  const units = [], pivots = {}, bases = [];
  const belly = R.belly ?? 1;

  // 鳴囊的線法：排線細密一點、不熔金不描金；縱向細褶（彩稿、銅版、速寫都畫）
  const SI = spec.sac || {}, inkK = SI.ink ?? 1;
  ctx.kind('sac', {
    hatch: {
      ring: { h: 3.8, W: 1.7 * inkK, g: (s) => swell(s.D, 0.3, 0.92) },
      long: { h: 4.6, W: 1.1 * inkK, c: 0.4, g: (s) => swell(s.D, 0.66, 0.95, 1) },
    },
    outw: SI.outw || [0.6, 2.8], stipple: 3.0, blur: 1.4, glow: false, gilt: false, wet: 0.85,
    fill: 'sac', alpha: 'sacA', details: sacDetails, sketchDetails: true,
  });

  // 點在不在主幹裡（找肢從身體冒出來的地方，腋下那道褶畫在那裡）
  const inside = (P, uh) => {
    let best = null;
    for (let u = max(0, uh - 90); u <= min(L, uh + 90); u += 2) { const d = len(sub(m.main.fr(u).C, P)); if (!best || d < best.d) best = { u, d }; }
    const f = m.main.fr(best.u), q = sub(P, f.C), up = dot(q, f.Up);
    const l = dot(q, f.Lat) / max(1, f.a), v = up / max(1, f.b * (up < 0 ? belly : 1));
    return l * l + v * v < 0.92;
  };

  // 一段管：polyline＋各點半徑 → 兩端加圓頭的管
  // bulge／prof：把這段切細（每段 4 站），半徑乘上鼓起與曲線（沒寫就不動，原樣回傳）
  function shapeSeg(P, r, sg) {
    if (!sg.bulge && !sg.prof) return [P, r];
    const BL = !sg.bulge ? [] : Array.isArray(sg.bulge[0]) ? sg.bulge : [sg.bulge];
    const PF = sg.prof || [[0, 1], [1, 1]];
    const pf = (q) => { let i = 0; while (i < PF.length - 2 && q > PF[i + 1][0]) i++; const a = PF[i], b = PF[i + 1]; return mix(a[1], b[1], clamp((q - a[0]) / ((b[0] - a[0]) || 1))); };
    const P2_ = [], r2 = [], n = P.length - 1, sub_ = 4;
    for (let i = 0; i < n; i++) for (let k = 0; k < sub_; k++) { const f = k / sub_; P2_.push(add(mul(P[i], 1 - f), mul(P[i + 1], f))); r2.push(mix(r[i], r[i + 1], f)); }
    P2_.push(P[n]); r2.push(r[n]);
    const acc = [0]; for (let i = 1; i < P2_.length; i++) acc.push(acc[i - 1] + len(sub(P2_[i], P2_[i - 1])));
    const T = acc[acc.length - 1] || 1;
    return [P2_, r2.map((x, i) => { const q = acc[i] / T; return x * pf(q) * BL.reduce((a, [at, amt, w]) => a * (1 + amt * exp(-(((q - at) / (w ?? 0.25)) ** 2))), 1); })];
  }

  function segTube(name, P, r, flat, capA, capB) {
    const d0 = norm(sub(P[1], P[0])), d1 = norm(sub(P[P.length - 1], P[P.length - 2]));
    const ra = r[0], rb = r[r.length - 1];
    const pts = [], rr = [];
    if (capA) { pts.push(sub(P[0], mul(d0, ra * 0.95)), sub(P[0], mul(d0, ra * 0.5))); rr.push(0, ra * 0.86); }
    P.forEach((p, i) => { pts.push(p); rr.push(r[i]); });
    if (capB) { pts.push(add(P[P.length - 1], mul(d1, rb * 0.5)), add(P[P.length - 1], mul(d1, rb * 0.95))); rr.push(rb * 0.86, 0); }
    else { rr[rr.length - 1] = 0; }
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(sub(pts[i], pts[i - 1])));
    const T = acc[acc.length - 1];
    const prof = acc.map((a, i) => [a / T, rr[i], rr[i] * flat]);
    return new Tube({ name, pts, prof, frame: 'pt', step: 0.7 });
  }

  // 吸盤趾：根→尖，尖端一顆扁圓吸盤
  function digit(name, palm, dir, lat0, D, i) {
    const r = D.r, l = D.len[i], dk = D.disc ?? 1.75, off = D.off ?? 4;
    const side = norm(cross([0, 0, 1], dir)), bend = (D.bend ?? 0.12) * (i % 2 ? 1 : -1);
    const st = add(palm, mul(dir, off)); st[2] = max(st[2], r * 1.05);
    const md = add(add(st, mul(dir, l * 0.5)), mul(side, l * bend * 0.3)); md[2] = r * 1.1 + l * 0.05;
    const en = add(add(st, mul(dir, l)), mul(side, l * bend)); en[2] = r * 0.62;
    const sd = clamp((2 * r * dk * 0.95) / l, 0.16, 0.42); // 吸盤佔趾長多少（要圓）
    const prof = [[0, r, r * 0.82], [max(0.2, 1 - sd - 0.2), r * 0.76, r * 0.62], [1 - sd, r * 0.86, r * 0.6],
      [1 - sd * 0.5, r * dk, r * 0.7], [1 - sd * 0.15, r * dk * 0.84, r * 0.6], [1, 0, 0]];
    return new Tube({ name, pts: [st, md, en], prof, frame: 'pt', step: 0.5 });
  }

  for (const LM of spec.limbs || []) {
    const sd = LM.side === 'near' ? -1 : 1, near = sd < 0;
    const u = LM.at * L, f = m.main.fr(u);
    const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd);
    const base = m.main.S(u, sd * LM.root[0], LM.root[1] ?? 0.8);
    bases.push(base);
    const layer = LM.layer || (near && !LM.under ? 'body' : 'under');
    const place = near && !LM.under ? { after: LM.after || 'body' } : { before: LM.before || 'body' }; // under:true＝近側也畫在身體前（上臂從腹下冒出來，肩被身體輪廓蓋住）
    const ls = LM.scale ?? 1;
    let p = base;
    const segUnits = [];
    LM.segs.forEach((sg, k) => {
      const P = [p];
      for (const j of sg.joints) {
        p = add(p, add(add(mul(fwd, j[0] * ls), mul(lat, j[1] * ls)), [0, 0, (j[2] || 0) * ls]));
        if (j[3] != null) p = [p[0], p[1], j[3] * ls];
        P.push(p);
      }
      const nm = `${LM.name}${k}`;
      const [PP, RR] = shapeSeg(P, sg.r.map((x) => x * ls), sg);
      const t = segTube(nm, PP, RR, sg.flat ?? 0.92, true, true);
      // 第一段：從身體冒出來的地方（腋下、胯下的褶）；身體在那附近暗一點（核心肢的做法）
      // from:"cap"（大腿貼著體側）：沒有「冒出來」那條線，褶畫在圓頭、不加接觸陰影
      const fromExit = k === 0 && LM.from !== 'cap';
      let uExit = 0;
      if (fromExit) { for (let uu = 0; uu < t.L; uu += 1) if (!inside(t.fr(uu).C, u)) { uExit = uu; break; } }
      t.uExit = uExit;
      if (fromExit) t.ao = (uu) => 0.22 * exp(-(((uu - uExit) / 10) ** 2)) * (uu > uExit - 6 ? 1 : 0); // 第一段：預設從冒出身體處畫起；from:"cap"＝整段連圓頭都畫（後腿大腿貼在體側，要整塊看得到）
      segUnits.push({ name: nm, layer, kind: sg.kind || 'leg', t, u0: fromExit ? max(0, uExit - 4) : 0, u1: t.L,
        rampIn: fromExit ? 14 : 4, rampOut: 4, ...(sg.zones ? { zones: sg.zones } : {}) });
    });
    // 趾（吸盤）：從最後一段末端放射，貼地
    const D = LM.digits, digUnits = [];
    if (D) D.beta.forEach((bd, i) => {
      const b = bd * PI / 180, dir = norm(add(mul(fwd, cos(b)), mul(lat, sin(b))));
      const t = digit(`${LM.name}D${i}`, p, dir, lat, { ...D, r: D.r * ls, len: D.len.map((x) => x * ls) }, i);
      digUnits.push({ name: t.name, layer, kind: 'toe', t, rampIn: 4, rampOut: 2 });
    });
    // 畫的次序：趾 → 各段（order 寫在原稿：段的編號，前面的先畫）；預設＝趾先、段照編號
    const order = LM.order || segUnits.map((_, k) => k);
    const seq = [...digUnits, ...order.map((k) => segUnits[k])];
    for (const U of seq) units.push({ ...U, ...place });
  }

  // 遠側眼：核心的眼睛那層蓋在一切之上、不被頭擋，蛙眼大又突，遠側眼會整顆擱在頭頂上（像卡通）。
  // farEye:{…}＝拿掉核心的遠側眼（同 nacht2 的 oneEye），改在原處放一顆眼丘，畫在身體底下（under 層、身體之前），
  // 被頭的輪廓切掉下半，只露出頭頂輪廓上一小截隆起；眼丘上半一小片眼球色（cap）。
  //   farEye: { lift: 眼丘中心沿表面法向往外幾倍半徑（預設 0.1）, r: 半徑（預設＝原稿 eye.r×eye.dome）, cap: 眼球那片佔半徑多少（0＝不畫）, capAt／capUp: 那片放在眼丘的哪裡（沿法向偏上，預設 0.62／0.6）, capFlat: 扁度, capFill: 調色盤鍵（預設 iris1 金褐）, layer: 預設 under }
  const FE = spec.farEye;
  if (FE && R.eye) {
    for (let i = m.eyes.length - 1; i >= 0; i--) if (m.eyes[i].sd > 0) m.eyes.splice(i, 1);
    const uE = R.eye.s * L, thE = R.eye.theta, rr = FE.r ?? R.eye.r * (R.eye.dome ?? 1.1);
    const N = m.main.Ng(uE, thE), C = add(m.main.S(uE, thE), mul(N, rr * (FE.lift ?? 0.1)));
    const sph = (c, r, name, fill, k) => {
      const X = [r, 0, 0];
      const prof = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => { const y = Math.sqrt(max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, y, y * (k ?? 1)]; });
      const t = new Tube({ name, pts: [sub(c, X), c, add(c, X)], prof, frame: 'pt', step: 0.4 });
      return { name, layer: FE.layer || 'under', kind: 'knob', t, before: 'body', fill, rampIn: 2, rampOut: 2, shadow: false };
    };
    units.push(sph(C, rr, 'farEyeMound', 'body'));
    if (FE.cap) { // 眼丘頂上一小片眼球（偏外上方、扁），只在頭頂輪廓上露出一點金褐
      const up = norm(add(N, [0, 0, FE.capUp ?? 0.6]));
      units.push(sph(add(C, mul(up, rr * (FE.capAt ?? 0.62))), rr * FE.cap, 'farEyeCap', FE.capFill || 'iris1', FE.capFlat ?? 0.55));
    }
  }

  // 主幹靠近肢根的地方暗一點（接觸陰影）
  if (bases.length) {
    const ao0 = m.main.ao, A = spec.ao ?? 0.2, AR = spec.aoR ?? 30;
    m.main.ao = (u, th, P) => (ao0 ? ao0(u, th, P) : 0) + bases.reduce((a, b0) => a + A * exp(-((len(sub(P, b0)) / AR) ** 2)), 0);
  }

  // 鳴囊：喉下一顆半鼓的囊。中軸大致直立（往前斜一點）：上端埋在喉裡（被下巴蓋住）、下端的收口朝地（斜上方看不到），
  // 截面排線就成了繞囊一圈圈的橫線，細褶成了從喉往下的縱紋。a＝前後半長、b＝左右半寬
  const S = spec.sac;
  if (S) {
    const uc = S.at * L, R0 = S.r ?? 24, H = S.h ?? R0 * 1.7, drop = S.drop ?? 10, k0 = S.k ?? 0.5, el = S.long ?? 1.2;
    // 中軸不能直上直下：核心的管在軸接近垂直時頂端輪廓裂成 V、底端成梯形（三89 盤點 C1），所以往前斜 tilt 度（預設 28）
    const fT = m.main.fr(uc).T, fw = norm([-fT[0], -fT[1], 0]), tl = (S.tilt ?? 28) * PI / 180, HD = H + drop;
    const top = add(m.main.S(uc, PI, k0), [0, 0, H * 0.25]);
    const dn = add(mul(fw, sin(tl)), [0, 0, -cos(tl)]);
    const pts = [top, add(top, mul(dn, HD * 0.5)), add(top, mul(dn, HD))];
    const prof = [[0, R0 * el * 0.7, R0 * 0.7], [0.3, R0 * el * 0.95, R0 * 0.95], [0.55, R0 * el, R0], [0.8, R0 * el * 0.78, R0 * 0.78], [0.94, R0 * el * 0.42, R0 * 0.42], [1, 0, 0]];
    const t = new Tube({ name: 'sac', pts, prof, frame: 'pt', step: 0.7 });
    t.wrinkles = S.wrinkles ?? 7;
    units.push({ name: 'sac', layer: S.layer || 'sac', kind: 'sac', t, before: 'body', rampIn: 3, rampOut: 3, wet: S.wet });
    pivots.sac = top;
    if (S.gleam) { // 反光：囊的下半（上半埋在喉裡）朝看的人、偏上那面，一長一短兩片亮的細長片（核心扁片，sheen 色）
      ctx.kind('sacGleam', { flat: true, outw: [0.05, 0.12], glow: false, gilt: false, hammer: false, fill: 'sheen', alpha: 'sacA', wet: 0 }, { shared: true });
      const g = S.gleam, um = t.L * 0.62; let thB = 0, best = -9;
      for (let th = -PI; th < PI; th += 0.05) { const N = t.Ng(um, th), sc = dot(N, ctx.V) + 0.3 * N[2]; if (sc > best) { best = sc; thB = th; } }
      const streak = (name, a, b, dth, w) => {
        const pts = [0, 0.5, 1].map((q) => { const u = mix(a, b, q); return add(t.S(u, thB + dth), mul(t.Ng(u, thB + dth), 0.6)); });
        return { ...ctx.flat({ name, kind: 'sacGleam', layer: S.layer || 'sac', after: 'sac', pts, normal: t.Ng(um, thB + dth), w: [[0, 0], [0.3, w], [0.6, w * 0.8], [1, 0]],
          barbs: { side: 'none' }, rachis: 0, fill: 'sheen', ...(S.gleamA ? { alpha: S.gleamA } : {}), shadow: false, silhouette: false }) };
      };
      units.push(streak('sacGleam0', t.L * 0.4, t.L * 0.82, 0, 2.6 * g), streak('sacGleam1', t.L * 0.58, t.L * 0.74, 0.38, 1.5 * g));
    }
  }

  // 鳴囊的細褶：沿囊身縱向幾道，微波；陰面粗、亮面斷
  function sacDetails(U) {
    const t = U.t, strokes = [], dots = [], lifts = [], liftDots = [], gold = [];
    const nW = t.wrinkles || 0;
    for (let i = 0; i < nW; i++) {
      const th0 = -PI * 0.92 + (i + 0.5) * (PI * 1.84) / nW; // 繞一圈分佈，看得到的才畫
      const a = t.L * (0.08 + 0.05 * ((i * 7) % 3)), b = t.L * (0.8 - 0.06 * ((i * 5) % 3));
      strokes.push(...surfaceLine(t, (x) => [x, th0 + 0.06 * sin(x / 9 + i * 1.7)], a, b, 1.2 / K(),
        (x, q) => (0.35 + 1.3 * t.shade(q[0], q[1]).D) * sin(PI * (x - a) / (b - a)) ** 0.7));
      lifts.push(...surfaceLine(t, (x) => [x, th0 - 0.09 + 0.06 * sin(x / 9 + i * 1.7)], a + 4, b - 4, 1.5 / K(),
        (x, q) => 1.1 * (1 - t.shade(q[0], q[1]).D) * sin(PI * (x - a) / (b - a))));
    }
    return { strokes, dots, lifts, liftDots, gold };
  }

  return { units, pivots };
}
