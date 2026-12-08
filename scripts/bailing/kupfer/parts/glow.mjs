// glow（三、8 共用部位，編輯部自訂 12-08；社長 12-08 挑 R1 甲「向量暈光」）：發光節、圓光、光尾、星塵。
// 暈光本身由核心 lumen.mjs 畫（halo 墊在身體下、bloom 疊在最上、外框留著）；這個模組只是把光源算好加進原稿的 lumen 那一串，
// 光尾另外做幾片無外框的扁片（淡淡一條＋一串由亮到淡的放射漸層）。原稿 layers 要有 "halo"、"bloom"（stack 也要），follow 寫跟哪層動。
// 原稿：{ "use":"glow", "type":"segment" | "point" | "trail" | "dust",
//   segment：{ s:[0.6,1] }＝主幹那一段發光（發光節的底色用原稿 zones 上 lamp 色）；
//   point：  { at:[X,Y,z]（畫面座標＋離地，跟 spine 同寫法）或 on:{ s, th, lift? }（主幹表面）, r:20 }＝圓光（燈、圓盤、鈴心、尾端兩點）；
//   trail：  { from:1（主幹 s，預設尾尖）, dir?:[x,y,z]（世界，預設沿尾巴往後）, len:220, w:18, n:5 }＝拖長的光尾；
//   dust：   { on 或 at, r:20, n:24, spread:3 }＝落下的星塵（向量小光點）；
//   halo?／bloom?（照 lumen：{ inner, outer, alphaB, ratioB, across }／{ r, alpha, across, outlineMin }，false＝不要那層）,
//   fill:"lumen", core:"lumenCore"（調色盤鍵；光尾另要 lumenA＝那條淡光的不透明度，0.1～0.25）, layer?（光尾的層，預設 body）, name? }
// 同一隻可以掛好幾個（gluehwurm1 尾端兩點＝兩個 point）。檔案：每個光源 halo＋bloom 約 2～6 KB；光尾約 6 KB；星塵每點約 0.1 KB。
export default function glow(ctx, sp) {
  const { m, fromScreen, add, sub, mul, norm, flat, V, dot } = ctx;
  const type = sp.type || 'segment', src = { fill: sp.fill || 'lumen', core: sp.core || 'lumenCore' };
  for (const k of ['halo', 'bloom']) if (sp[k] !== undefined) src[k] = sp[k];
  const pointOf = () => {
    if (sp.at) return fromScreen(sp.at);
    const o = sp.on || { s: 1 }, t = m.main, u = Math.min(t.L, Math.max(0, (o.s ?? 1) * t.L)), th = o.th ?? 0;
    return add(t.S(u, th), mul(t.Ng(u, th), o.lift ?? 0));
  };
  const units = [], list = [];
  if (type === 'segment') list.push({ ...src, s: sp.s || [0.6, 1] });
  else if (type === 'point') list.push({ ...src, at: pointOf(), r: sp.r ?? 20 });
  else if (type === 'dust') list.push({ ...src, at: pointOf(), r: sp.r ?? 20, halo: sp.halo ?? false, bloom: sp.bloom ?? { r: 1, alpha: 0.5 }, sparks: { n: sp.n ?? 24, spread: sp.spread ?? 3, r: sp.dotR || [0.8, 2.2], seed: sp.seed ?? 3 } });
  else if (type === 'trail') {
    const t = m.main, u = Math.min(t.L, (sp.from ?? 1) * t.L), f = t.fr(Math.min(u, t.L - 1e-3)), P0 = t.fr(u).C;
    const dir = norm(sp.dir || f.T), len = sp.len ?? 220, w = sp.w ?? 18, n = sp.n ?? 5;
    const pts = [P0, add(P0, mul(dir, len * 0.5)), add(P0, mul(dir, len))], nv = norm(add(V, ctx.LGT)), nn = norm(sub(nv, mul(dir, dot(nv, dir)))); // 片面朝看的人又朝光：不出灰的陰影層
    ctx.kind('glowTrail', { flat: true, outw: [0, 0], glow: false, gilt: false, fill: src.fill, alpha: 'lumenA', wet: 0, hammer: false }, { shared: true });
    const marks = [];
    for (let i = 0; i < n; i++) { const q = i / Math.max(1, n - 1), a = +(0.85 * (1 - q) ** 1.4).toFixed(2); if (a < 0.05) continue;
      marks.push({ c: [q * 0.85, 0], r: [len * (0.16 + 0.06 * q), w * (1.1 - 0.5 * q)], grad: [[0, src.core, a], [0.5, src.fill, +(a * 0.5).toFixed(2)], [1, src.fill, 0]], over: true }); }
    units.push(flat({ name: sp.name || 'glowTrail', kind: 'glowTrail', layer: sp.layer || 'body', ...(sp.before ? { before: sp.before } : { after: sp.after || (ctx.R.seams ? 'tail' : 'body') }),
      pts, normal: nn, w: [[0, w * 0.8], [0.15, w], [0.6, w * 0.55], [1, 0]], barbs: { side: 'none' }, rachis: 0, inner: true, shadow: false, silhouette: false, marks }));
    list.push({ ...src, at: P0, r: sp.r ?? w * 1.2 });
  } else throw new Error(`glow 的 type 要是 segment／point／trail／dust（現在是 ${type}）`);
  ctx.R.lumen = [].concat(ctx.R.lumen || [], list); // 交給核心 lumen.mjs（寫檔時才畫）
  return { units };
}
