// lacewing（三、8 libelle 線專屬，編輯部自訂 12-08）：蜻蜓的四片膜翅（平攤）、水蠆臉下的下唇面罩。
// 翅＝扁片（ctx.flat，inner 透明；社長挑 R5 乙「玻璃器版畫」）；翅軸貼著前緣（前緣半寬很小），所以：
//   核心 veins 從翅根放射，一半貼前緣往翅尖收（前緣脈）、一半散到後緣（縱脈）；羽枝只畫後緣那側＝橫脈（梯子一樣的細格）。
//   翅痣＝前緣近翅尖一小塊深色（marks c/r）；彩光＝幾塊放射漸層 over（不相乘、低不透明）；琥珀的氣泡＝小圓 over＋一圈墨線＋一點反光。
// 原稿：{ "use":"lacewing",
//   "what":"wings"（預設）| "mask",
//   wings：{ "fore":{ at:0.2, ang:6, len:400, th:0.5, w:[[s, 前緣寬, 後緣寬]…], dihedral? } 或 false, "hind":{ 同上 } 或 false,
//            "sides":"both"|"near"|"far", "scale":1, "dihedral":3, "fill":"membrane", "alpha":"membraneA",
//            "cross":{ step:3.6, angle:80, W:2.0 }（橫脈＝羽枝；核心照明暗把 W 縮到 0.25～1 倍，亮的膜上 W 小於約 1.5 會整條不畫）, "rachis":0.9（前緣脈粗）, "res":30,
//            "veins":{ n:12, bend:0.12, fork:0.8, forkEvery:3, W:0.5, root:[0.02,0], to:[0.3,1] } 或 false（可給陣列＝多組）,
//            "stigma":{ s:0.86, len:0.06, w:5, fill:"stigma", alpha:"stigmaA" } 或 false,
//            "base":{ r:0.16, fill:"wingBase", a:0.6 } 或 false（翅根一抹色，放射漸層相乘）,
//            "irid":[{ s:0.55, o:-0.45（後緣寬的比例，負＝往後緣）, r:[0.28, 0.5]（沿翅長、橫過翅寬的比例）, fill:"irid1", a:0.35 }…] 或 false（彩光，over）,
//            "bubbles":{ n:5, r:[2,5]（世界單位）, s:[0.15,0.9], seed:1, fill:"bubble", alpha:"bubbleA", ring:0.55, glint:"sheen" } 或 false（琥珀裡的氣泡）,
//            "layer":"wing", "farLayer"?, "before"/"after"? }
//   eyes：{ "at":0.035, "th":0.8（兩側對稱）, "r":22, "sink":0.45（埋進頭裡幾成）, "fill":"compound", "alpha"?:"compoundA", "facets"?:{ n:70, r:[0.5,0.9] }（墨點小眼面）, "far"?:"before"（th 正那顆畫在頭後面：側看時遠側眼）, "layer":"head" }
//          ＝一對大複眼（玻璃般的圓球，有排線與高光；不是脊椎動物的眼，沒有虹膜、瞳孔、眼瞼）。原稿就不寫核心 eye。
//   mask：{ "at":0.04, "back":0.2（摺回到主幹哪裡）, "drop":6（往下離腹面多少）, "fwd":0.02（往前伸出吻端多少，L 的比例）, "w":12, "h":2.6,
//           "fill":"mask", "alpha"?, "layer"?:"body", "after"? }＝扁寬的一片管，從吻端下方往後摺到前腳之間（水蠆的下唇）。
const { PI, sin, cos, max, min } = Math; // eslint-disable-line

const SHAPES = {
  fore: { at: 0.2, ang: 6, len: 400, th: 0.5, w: [[0, 3, 6], [0.06, 4, 22], [0.2, 5, 42], [0.45, 6, 54], [0.7, 6, 55], [0.86, 5, 47], [0.95, 4, 30], [0.99, 2, 10], [1, 0, 0]] },
  hind: { at: 0.27, ang: -10, len: 380, th: 0.55, w: [[0, 3, 8], [0.05, 5, 44], [0.14, 6, 84], [0.26, 6, 88], [0.45, 6, 74], [0.7, 6, 60], [0.86, 5, 46], [0.95, 4, 27], [0.99, 2, 9], [1, 0, 0]] },
};

export default function lacewing(ctx, sp) {
  const w = sp.what || 'wings';
  return w === 'mask' ? mask(ctx, sp) : w === 'eyes' ? eyes(ctx, sp) : wings(ctx, sp);
}

function wings(ctx, sp) {
  const { m, add, sub, mul, dot, norm, cross, mix, flat, rng } = ctx;
  const sc = sp.scale ?? 1, t = m.main, L = m.L, units = [];
  const layer = sp.layer || 'wing', farLayer = sp.farLayer || layer;
  const Wf = (tab, s, k) => { let i = 0; while (i < tab.length - 2 && s > tab[i + 1][0]) i++; const a = tab[i], b = tab[i + 1], q = (s - a[0]) / ((b[0] - a[0]) || 1); return mix(a[k], b[k], min(1, max(0, q))); };
  const frameOf = (W, sx) => { // 同 insectwing：翅根在主幹 at 那圈背側 th 處；ang、dihedral 在「往外、往前、往上」裡算
    const u = W.at * L, f = t.fr(u), th = (W.th ?? 0.5) * (sx > 0 ? -1 : 1);
    const root = t.S(u, th), out = mul(f.Lat, sx), fb = mul(f.T, -1), up = f.Up;
    const a = W.ang * PI / 180, dh = (W.dihedral ?? sp.dihedral ?? 3) * PI / 180;
    const T = norm(add(add(mul(out, cos(a) * cos(dh)), mul(fb, sin(a))), mul(up, cos(a) * sin(dh))));
    let N = norm(add(mul(out, -sin(dh)), mul(up, cos(dh)))); N = norm(sub(N, mul(T, dot(N, T))));
    let lead = norm(cross(N, T)); const want = add(mul(out, -sin(a)), mul(fb, cos(a))); if (dot(lead, want) < 0) lead = mul(lead, -1);
    const lwIsLead = dot(cross(N, T), lead) > 0;
    const P = (s, o, lift = 0) => add(add(add(root, mul(T, s * W.len)), mul(lead, o)), mul(N, lift));
    const wtab = (tab) => tab.map((r) => lwIsLead ? [r[0], r[1], r[2]] : [r[0], r[2], r[1]]);
    const vOf = (o) => (lwIsLead ? 1 : -1) * o; // 往前緣 o（世界單位）→ marks 的 c 第二欄
    return { P, wtab, vOf, lwIsLead };
  };
  const sides = sp.sides === 'near' ? [1] : sp.sides === 'far' ? [-1] : [-1, 1]; // 遠側先畫
  const first = ctx.R.seams ? 'tail' : 'body';
  for (const sx of sides) for (const key of ['hind', 'fore']) {
    const user = sp[key]; if (user === false) continue;
    const W0 = { ...SHAPES[key], ...(user || {}) }, W = { ...W0, len: W0.len * sc, w: W0.w.map((r) => [r[0], r[1] * sc, r[2] * sc]) };
    const F = frameOf(W, sx), nm = `lw${key}${sx > 0 ? 'N' : 'F'}`, ord = {};
    if (sp.before) ord.before = sp.before; else if (sp.after) ord.after = sp.after; else ord.before = first;
    const marks = [], dots = [];
    const B = sp.base === false ? null : { r: 0.16, fill: 'wingBase', a: 0.6, ...(sp.base || {}) };
    if (B) marks.push({ c: [0, F.vOf(-Wf(W.w, 0.1, 2) * 0.3)], r: [W.len * B.r, Wf(W.w, 0.1, 2) * 1.2], grad: [[0, B.fill, B.a], [0.5, B.fill, +(B.a * 0.5).toFixed(2)], [1, B.fill, 0]] });
    for (const I of sp.irid === false ? [] : sp.irid || []) {
      const wt = Wf(W.w, I.s, 2), r = I.r || [0.28, 0.5];
      marks.push({ c: [I.s, F.vOf((I.o ?? -0.45) * wt)], r: [W.len * r[0], wt * r[1]], grad: [[0, I.fill, I.a ?? 0.35], [0.6, I.fill, +((I.a ?? 0.35) * 0.4).toFixed(2)], [1, I.fill, 0]], over: true });
    }
    const S = sp.stigma === false ? null : { s: 0.86, len: 0.06, w: 5, fill: 'stigma', alpha: 'stigmaA', ...(sp.stigma || {}) };
    if (S) { const wl = Wf(W.w, S.s, 1); marks.push({ c: [S.s, F.vOf(wl - S.w * sc * 0.9)], r: [W.len * S.len / 2, S.w * sc], fill: S.fill, ...(S.alpha ? { alpha: S.alpha } : {}), over: true, knock: true, rings: [1], ringW: 0.7 }); }
    const Bb = sp.bubbles ? { n: 5, r: [2, 5], s: [0.15, 0.9], seed: 1, fill: 'bubble', alpha: 'bubbleA', ring: 0.55, glint: 'sheen', ...sp.bubbles } : null;
    if (Bb) {
      const R = rng((Bb.seed + (key === 'fore' ? 0 : 17) + (sx > 0 ? 0 : 31)) >>> 0);
      for (let i = 0; i < Bb.n; i++) {
        const s = mix(Bb.s[0], Bb.s[1], R()), wt = Wf(W.w, s, 2), o = -mix(0.15, 0.8, R()) * wt, r = mix(Bb.r[0], Bb.r[1], R() ** 1.5) * sc;
        marks.push({ c: [s, F.vOf(o)], r, fill: Bb.fill, ...(Bb.alpha ? { alpha: Bb.alpha } : {}), over: true, rings: [1], ringW: Bb.ring, knock: true, knockR: 1.05 });
        if (Bb.glint) marks.push({ c: [s, F.vOf(o + r * 0.35)], r: r * 0.3, fill: Bb.glint, alpha: Bb.alpha, over: true });
      }
    }
    const C = { step: 3.6, angle: 80, W: 2.0, ...(sp.cross || {}) };
    const Vd = { n: 14, bend: 0.12, fork: 0.8, forkEvery: 3, W: 0.55, root: [0.02, 0], to: [0.3, 1] };
    const veins = sp.veins === false ? null : [].concat(sp.veins || [{}]).map((v) => ({ ...Vd, ...v }));
    const piece = { name: nm, pts: [0, 0.5, 1].map((s) => F.P(s, 0, 0.3)), w: F.wtab(W.w), normal: F.N,
      barbs: { ...C, side: F.lwIsLead ? 'right' : 'left' }, res: sp.res ?? 30, rachis: sp.rachis ?? 0.9,
      layer: sx > 0 ? layer : farLayer, fill: sp.fill || 'membrane', alpha: sp.alpha || 'membraneA', wet: sp.wet ?? 0.6,
      inner: true, shadow: true, silhouette: true, ...ord };
    if (marks.length) piece.marks = marks;
    if (dots.length) piece.dots = dots;
    if (veins) piece.veins = veins;
    units.push(flat(piece));
  }
  return { units };
}

function mask(ctx, sp) {
  const { m, add, mul, Tube, swell } = ctx;
  const t = m.main, L = m.L;
  ctx.kind('lwMask', {
    hatch: { ring: { h: 2.6, W: 1.0, g: (s) => swell(s.D, 0.2, 0.92) } },
    outw: [0.5, 1.8], stipple: 3.2, blur: 0.8, glow: false, gilt: false, fill: 'mask', alpha: 'maskA', wet: 0.4, hammer: false,
  });
  const at = (sp.at ?? 0.04) * L, back = (sp.back ?? 0.2) * L, drop = sp.drop ?? 6, fw = (sp.fwd ?? 0.02) * L;
  const f0 = t.fr(at), lo = (u, d) => add(t.S(u, PI), [0, 0, -d]);
  const pts = [add(lo(at, drop * 0.6), mul(f0.T, -fw)), lo(mix(at, back, 0.35), drop), lo(mix(at, back, 0.7), drop), lo(back, drop * 0.8)];
  const w = sp.w ?? 12, h = sp.h ?? 2.6;
  const tb = new Tube({ name: 'lwMask', pts, prof: [[0, w * 0.75, h], [0.12, w, h], [0.55, w * 0.9, h], [0.9, w * 0.45, h * 0.8], [1, 0.5, 0.5]], frame: 'z', step: 0.8, cap: true });
  return { units: [{ name: 'lwMask', layer: sp.layer || 'body', kind: 'lwMask', t: tb, ...(sp.after ? { after: sp.after } : { after: ctx.R.seams ? 'head' : 'body' }), fill: sp.fill || 'mask', alpha: sp.alpha || 'maskA', shadow: false }] };
}
function eyes(ctx, sp) {
  const { m, add, sub, mul, Tube, swell, rng } = ctx;
  const t = m.main, L = m.L, units = [], u = (sp.at ?? 0.035) * L, r = sp.r ?? 22, sink = sp.sink ?? 0.45;
  const Fa = sp.facets === false ? null : { n: 70, r: [0.5, 0.9], ...(sp.facets || {}) };
  ctx.kind('lwEye', {
    hatch: { ring: { h: 2.4, W: 1.0, g: (s) => swell(s.D, 0.3, 0.95) } },
    outw: [0.6, 2.0], stipple: 3.6, blur: 0.8, glow: false, gilt: false, fill: 'compound', alpha: 'compoundA', wet: 1, hammer: true,
    ...(Fa ? { details: (U) => facets(ctx, U, Fa) } : {}),
  });
  for (const sg of [1, -1]) { // th 正（遠側／畫面一邊）先畫
    const th = sg * (sp.th ?? 0.8), Ng = t.Ng(u, th), c = add(t.S(u, th), mul(Ng, r * (1 - 2 * sink))), X = mul(t.fr(u).Lat, r);
    const kp = [0, 0.03, 0.08, 0.15, 0.24, 0.35, 0.5, 0.65, 0.76, 0.85, 0.92, 0.97, 1].map((q) => { const y = Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)) * r; return [q, max(0.4, y), max(0.4, y)]; });
    const kt = new Tube({ name: `lwEye${sg > 0 ? 'F' : 'N'}`, pts: [sub(c, X), c, add(c, X)], prof: kp, frame: 'pt', step: 0.3, cap: true });
    const last = ctx.R.seams ? 'head' : 'body', ord = sg > 0 && sp.far === 'before' ? { before: last } : { after: last };
    units.push({ name: kt.name, layer: sp.layer || 'head', kind: 'lwEye', t: kt, ...ord, fill: sp.fill || 'compound', alpha: sp.alpha || 'compoundA', shadow: false, rampIn: 2, rampOut: 2 });
  }
  return { units };
}
function facets(ctx, U, Fa) { // 小眼面：看得到的那面撒細墨點（銅版也有）
  const tt = U.t, R = ctx.rng(7 + (U.name.endsWith('F') ? 5 : 0)), dots = [];
  for (let i = 0; i < Fa.n; i++) {
    const q = 0.12 + 0.76 * R(), th = (R() * 2 - 1) * Math.PI, rr = Fa.r[0] + (Fa.r[1] - Fa.r[0]) * R();
    if (ctx.dot(tt.Ng(q * tt.L, th), ctx.V) < 0.2) continue; // 背面的不畫
    dots.push({ p: ctx.P2(tt.S(q * tt.L, th)), r: rr });
  }
  return { dots };
}
const mix = (a, b, q) => a + (b - a) * q;
