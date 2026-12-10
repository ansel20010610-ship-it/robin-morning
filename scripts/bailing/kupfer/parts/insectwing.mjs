// insectwing（三、8 共用部位，編輯部自訂 12-08；社長 12-08 挑 R6 丙「扁片翅＋漸層眼紋、翅脈、鱗粉點」）：蛾蝶的鱗翅、膜翅、翅芽。
// 一片翅＝一片扁片（ctx.flat）；鱗翅底下多墊一片深色翅緣。翅面上的東西全走核心扁片的 marks／dots／veins（見 build.mjs flatMarks）：
//   眼紋＝放射漸層＋墨線圈（knock：羽枝不畫過眼紋）、翅根暗暈＝放射漸層相乘、翅脈＝從翅根放射的彎線（隔條分叉）、鱗粉＝墨點（彩稿、銅版都有）。
// 原稿：{ "use":"insectwing",
//   "mode":"lepi"（鱗翅，預設）| "membrane"（膜翅：透明 inner、密翅脈、沒有翅緣與鱗粉）,
//   "pose":"spread"（攤開，預設）| "roof"（收成屋脊：前翅往後蓋在背上，後翅藏在下面）| "pad"（翅芽：小、貼身）,
//   "fore": { at:0.2, ang:24, len:380, w:[[s, 前緣寬, 後緣寬]…], th:0.55, dihedral?, eye?, bars?, marks?, dots? } 或 false,
//   "hind": { 同上 } 或 false,       ang＝度：0 正往外、正＝往前、−90 正往後；th＝翅根在主幹截面上的角（0 背中線）；dihedral＝翅尖往上抬幾度（負＝往下，屋脊）
//   "sides":"both" | "near" | "far",  "scale":1（整組翅大小）, "dihedral":6,
//   "fill":"wing", "alpha":"wingA", "margin":{ fill:"margin", alpha:"marginA", lead:0.9, trail:0.86 } 或 false（翅緣：底下那片深色露出來的寬）,
//   "barbs":{ step:4.2, angle:34, W:0.6 }, "rachis":0.6, "res":30,
//   "eye":{ s:0.78, off:-20, r:52, stops:[[offset, 鍵, 不透明?]…], rings:[比例…], ringW:0.8, glint:{ fill:"eyeG", r:0.07, at:[0.06,0.07] } }（寫在 fore／hind 裡，或 false）,
//   "velvet":{ fill:"velvet", r:0.62, a:0.95 } 或 false（翅根暗暈）,
//   "veins":{ n, bend:0.3, fork:0.72, forkEvery:2, W:1.05 } 或 false,
//   "dust":{ n:220, r:[1.1,2.6], bias:0.35 } 或 false（鱗粉；402 寬要 r ≥ 1.1 才看得到點）,
//   "layer":"wing", "farLayer"?:同 layer（遠側翅的層，可給身體後面的層）, "before"/"after"? }
// 預設的翅形是孔雀蛺蝶（R6 樣張）。異色、形態照調色盤換；眼紋色標的鍵（eyeK、eyeB、eyeY…）都要在調色盤。
const { PI, sin, cos, max, min } = Math;

const SHAPES = {
  spread: {
    fore: { at: 0.2, ang: 24, len: 380, th: 0.55, w: [[0, 8, 12], [0.1, 18, 48], [0.3, 26, 98], [0.5, 30, 132], [0.7, 31, 148], [0.85, 27, 138], [0.93, 19, 100], [0.98, 8, 42], [1, 0, 0]] },
    hind: { at: 0.3, ang: -42, len: 270, th: 0.6, w: [[0, 8, 8], [0.12, 40, 30], [0.35, 80, 62], [0.6, 96, 74], [0.8, 90, 62], [0.92, 62, 36], [1, 0, 0]] },
  },
  roof: { // 收成屋脊：前翅從肩往後蓋到腹端，翅面往外往下斜；後翅只露出前翅下緣一點
    fore: { at: 0.16, ang: -80, len: 300, th: 0.25, dihedral: -70, w: [[0, 6, 6], [0.15, 30, 26], [0.5, 50, 44], [0.85, 54, 40], [0.96, 36, 18], [1, 0, 0]] },
    hind: { at: 0.2, ang: -74, len: 250, th: 0.45, dihedral: -62, w: [[0, 6, 6], [0.2, 34, 24], [0.6, 46, 32], [0.9, 34, 18], [1, 0, 0]] },
  },
  pad: { // 翅芽（水蠆、幼蟲）：短、貼在背上往後
    fore: { at: 0.3, ang: -70, len: 60, th: 0.5, dihedral: -20, w: [[0, 6, 6], [0.4, 12, 12], [0.85, 10, 9], [1, 0, 0]] },
    hind: { at: 0.36, ang: -60, len: 54, th: 0.62, dihedral: -20, w: [[0, 6, 6], [0.4, 12, 11], [0.85, 9, 8], [1, 0, 0]] },
  },
};
const EYE_STOPS = [[0, 'eyeK'], [0.17, 'eyeK'], [0.24, 'eyeB2'], [0.46, 'eyeB'], [0.53, 'eyeK'], [0.67, 'eyeK'], [0.72, 'eyeY'], [0.85, 'eyeY2'], [0.89, 'eyeH', 0.85], [1, 'eyeH', 0]];

export default function insectwing(ctx, sp) {
  const { m, add, sub, mul, dot, norm, cross, mix, flat } = ctx;
  const mode = sp.mode || 'lepi', pose = sp.pose || 'spread', base = SHAPES[pose];
  if (!base) throw new Error(`insectwing 的 pose 要是 spread／roof／pad（現在是 ${pose}）`);
  const mem = mode === 'membrane', sc = sp.scale ?? 1, t = m.main, L = m.L, units = [];
  const layer = sp.layer || 'wing', farLayer = sp.farLayer || layer;
  const Wf = (tab, s, k) => { let i = 0; while (i < tab.length - 2 && s > tab[i + 1][0]) i++; const a = tab[i], b = tab[i + 1], q = (s - a[0]) / ((b[0] - a[0]) || 1); return mix(a[k], b[k], min(1, max(0, q))); };

  // 一片翅的框：在主幹 at 那圈的背側 th 處長出；ang／dihedral 在「往外 out、往前 fb、往上 up」這組軸裡算（R6 的 pfau_wing 同一套）
  const frameOf = (W, sx) => {
    const u = W.at * L, f = t.fr(u), th = (W.th ?? 0.55) * (sx > 0 ? -1 : 1); // sx +1＝近側（th 負）
    const root = t.S(u, th), out = mul(f.Lat, sx), fb = mul(f.T, -1), up = f.Up;
    const a = W.ang * PI / 180, dh = (W.dihedral ?? sp.dihedral ?? (pose === 'spread' ? 6 : -40)) * PI / 180;
    const T = norm(add(add(mul(out, cos(a) * cos(dh)), mul(fb, sin(a))), mul(up, cos(a) * sin(dh))));
    let N = norm(add(mul(out, -sin(dh)), mul(up, cos(dh)))); N = norm(sub(N, mul(T, dot(N, T))));
    let lead = norm(cross(N, T)); const want = add(mul(out, -sin(a)), mul(fb, cos(a))); if (dot(lead, want) < 0) lead = mul(lead, -1);
    const lwIsLead = dot(cross(N, T), lead) > 0; // ctx.flat 的左寬（w 第二欄）＝cross(N,T) 那側
    const P = (s, o, lift = 0) => add(add(add(root, mul(T, s * W.len)), mul(lead, o)), mul(N, lift));
    const wtab = (tab) => tab.map((r) => lwIsLead ? [r[0], r[1], r[2]] : [r[0], r[2], r[1]]);
    const vOf = (o) => (lwIsLead ? 1 : -1) * o; // 「往前緣 o」換成 marks 的 c 第二欄（往左緣）
    return { root, T, N, lead, P, wtab, vOf };
  };

  const sides = sp.sides === 'near' ? [1] : sp.sides === 'far' ? [-1] : [-1, 1]; // 遠側先畫
  const keys = [['hind', sp.hind], ['fore', sp.fore]];
  for (const sx of sides) for (const [key, user] of keys) {
    if (user === false) continue;
    const W0 = { ...base[key], ...(user || {}) }, W = { ...W0, len: W0.len * sc, w: W0.w.map((r) => [r[0], r[1] * sc, r[2] * sc]) };
    const F = frameOf(W, sx), nm = `iw${key}${sx > 0 ? 'N' : 'F'}`, lay = sx > 0 ? layer : farLayer, ord = {};
    // 次序（銅版、速寫照單元次序畫，不看層）：遠側翅、攤開的翅在身體後；屋脊、翅芽的近側翅在身體前。原稿寫 before／after 就照原稿
    const first = ctx.R.seams ? 'tail' : 'body', last = ctx.R.seams ? 'head' : 'body';
    if (sp.before) ord.before = sp.before; else if (sp.after) ord.after = sp.after;
    else if (sx < 0 || pose === 'spread') ord.before = first; else ord.after = last;
    const B = sp.barbs || (mem ? { step: 5, angle: 60, W: 0.35 } : { step: 4.2, angle: 34, W: 0.6 });
    const res = sp.res ?? 30;
    // 翅緣（鱗翅）：整片深色墊底；翅面內縮一圈
    const M = mem ? false : sp.margin === false ? false : { fill: 'margin', alpha: 'marginA', lead: 0.9, trail: 0.86, ...(sp.margin || {}) };
    if (M) units.push(flat({ name: nm + 'M', pts: [0, 0.5, 1].map((s) => F.P(s, 0)), w: F.wtab(W.w), normal: F.N, barbs: sp.marginBarbs || { step: 3, angle: 50, W: 0.9 }, rachis: 0, res, layer: lay, fill: M.fill, alpha: M.alpha, wet: 0, ...ord }));
    const inner = M ? W.w.map((r) => [r[0], max(0, r[1] * M.lead - 2), max(0, r[2] * M.trail - 3)]) : W.w;
    const tipS = M ? 0.93 : 1, hw = (s, k) => Wf(inner, s, k) * (k === 1 ? 1 : 1);
    // 翅面上的東西（核心 marks／dots／veins；全部 s 沿翅軸、c 用世界單位）
    const marks = [], dots = [];
    const V = sp.velvet === false || mem ? null : { fill: 'velvet', r: 0.62, a: 0.95, ...(sp.velvet || {}) };
    if (V) marks.push({ c: [0, 0], r: W.len * V.r, grad: [[0, V.fill, V.a], [0.45, V.fill, +(V.a * 0.52).toFixed(2)], [1, V.fill, 0]] });
    const E = W.eye === undefined ? (mem || pose !== 'spread' ? null : DEFAULT_EYE[key]) : W.eye;
    if (E) {
      const R0 = (E.r ?? 50) * sc * 1.14, sE = E.s / tipS;
      marks.push({ c: [sE, F.vOf((E.off ?? 0) * sc)], r: R0, grad: E.stops || sp.eyeStops || EYE_STOPS, rings: E.rings || [0.2, 0.495, 0.695, 0.87], ringW: E.ringW ?? 0.8, knock: E.knock ?? true, knockR: 0.9 });
      const g = E.glint === false ? null : { fill: 'eyeG', r: 0.07, at: [0.06, 0.07], ...(E.glint || {}) };
      if (g) marks.push({ c: [sE + g.at[0] * R0 / (W.len * tipS), F.vOf((E.off ?? 0) * sc + g.at[1] * R0)], r: R0 * g.r, fill: g.fill, over: true, alpha: g.alpha });
    }
    for (const [i, s] of (W.bars || []).entries()) { // 前緣的深色斑：從前緣往內一小塊
      const o = Wf(inner, s, 1) - 14 * sc; marks.push({ c: [s / tipS, F.vOf(o)], r: [8 * sc, (16 + 4 * (i % 2)) * sc], fill: W.barFill || 'eyeK', alpha: 'eyeA' });
    }
    for (const mk of W.marks || []) marks.push(mk);
    const Dd = sp.dust === false || mem ? null : { n: 220, r: [1.1, 2.6], bias: 0.35, ...(sp.dust || {}) };
    if (Dd) dots.push({ n: Math.round(Dd.n * (key === 'hind' ? 0.8 : 1)), seed: (key === 'fore' ? 3 : 7) + (sx > 0 ? 0 : 11), r: Dd.r, bias: Dd.bias, s: [0.02, 0.97], v: [-0.95, 0.95], ink: true });
    for (const d of W.dots || []) dots.push(d);
    const Vn = sp.veins === false ? null : { n: mem ? 12 : key === 'fore' ? 10 : 8, bend: 0.3, fork: 0.72, forkEvery: 2, W: mem ? 0.55 : 1.05, root: [0.03, 0], to: [mem ? 0.2 : 0.3, 1], ...(sp.veins || {}) };
    const piece = { name: nm, pts: [0, tipS / 2, tipS].map((s) => F.P(s, 0, 0.3)), w: F.wtab(inner.map((r) => [r[0], r[1], r[2]])), normal: F.N,
      barbs: B, res, rachis: sp.rachis ?? (mem ? 0.5 : 0.6), layer: lay, fill: sp.fill || (mem ? 'membrane' : 'wing'), alpha: sp.alpha || (mem ? 'membraneA' : 'wingA'),
      wet: mem ? 0.6 : 0, ...ord, ...(M ? { shadow: false, silhouette: false } : {}), ...(mem ? { inner: true, shadow: true, silhouette: true } : {}) };
    if (marks.length) piece.marks = marks;
    if (dots.length) piece.dots = dots;
    if (Vn) piece.veins = Vn;
    units.push(flat(piece));
  }
  return { units };
}
const DEFAULT_EYE = { fore: { s: 0.74, off: -34, r: 50 }, hind: { s: 0.6, off: 10, r: 50 } };
