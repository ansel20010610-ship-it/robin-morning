// tuft（三、8 共用部位，編輯部自訂 12-08；社長 12-08 挑 R2 丙「細管簇」，從 r8r2 搬 strand 那一種，flat／hair 沒挑不搬）：
// 毛、苔、絲、鬃、纖維、細刺：一簇簇收尖的細管，長在主幹表面一塊範圍上（或原稿給的世界點上），全部倒向同一邊。
// R2 的毛病「最貴（苔 72 根約 671 KB）、近看像一節節小草或小蟲」→ 這版：細管不刻環線（只有淡彩明暗＋一道外框，像一根毛）、
//   預設改成「正對看的人的細長扁片」（毛只有 3～5 px 寬，管的明暗看不出來，檔案約管的三分之一）；端點長長收尖、往一側彎再下垂（毛梢、苔尖），根埋進表面。
// 原稿：{ "use":"tuft",
//   "s":[0.08,0.5], "th":[-0.7,0.7],   長在主幹的哪一塊（s 沿中軸、th 截面角，0＝背中線，負＝近側）
//   "roots"?:[[X,Y,z]…]                不長在主幹：直接給點（跟 spine 同寫法：畫面 X、Y＋離地 z；例：帽緣、枝上）；"up"?:[x,y,z] 那些點的「外」方向（世界，預設朝上）
//   "sweep":[1,0.15,0.35],             倒向：[沿中軸往後, 往 th 正那側, 往 th 0]（主幹框；頭朝左時 th 正＝遠側、直立往後仰時＝畫面右，見 README「th 與 sweep 的方向」）；roots 時是世界方向 [x,y,z]
//   "n":20, "per":3,                   簇數、每簇幾根
//   "len":50, "r":1.8,                 毛長、根部半徑（世界單位）
//   "curl":0.5, "droop":0.14,          彎（0 直～1 很彎，梢往倒向的側邊彎）、梢下垂（0 不垂）
//   "spread":0.7,                      一簇裡散開多寬
//   "fills":["mossDeep","moss","mossLit"]  由暗到亮三色（照朝光挑；alpha 鍵＝色鍵＋A）
//   "body":"flat"（預設：正對看的人的細長扁片）| "tube"（真的管，有管的明暗；粗的鬃、刺才值得）, "res":9, "rachis":0
//   "leafP":0（苔才給 0.3～0.4：簇根一片小葉扁片的機率）, "lines"?:false（true＝細管上刻一兩道長線，粗的鬃才要）,
//   "layer":"body", "after":"body"|"before", "seed":7 }
// 大小（彩稿＋銅版＋速寫＋剪影都算；n×per＝根數）：一根跟長度走。補件 12-08 實測（moos1 含三套異色）：flat len 50 約 2.2 KB、len 60 約 3.2 KB、len 100 約 4.2 KB；
//   tube len 60 約 12.8 KB、len 100 約 18 KB（原寫 6.5 KB 偏低）。苔一撮 120 根 flat 約 280 KB（實測）；獅鬃 150 根 flat 約 500～600 KB（推算）。
export default function tuft(ctx, sp) {
  if (sp.mode && sp.mode !== 'strand') throw new Error(`tuft 只有細管簇（mode 不用寫；社長 12-08 挑丙）。現在寫的是 ${sp.mode}`);
  const { Tube, add, mul, norm, sub, dot, cross, hash, V, flat, swell, LGT } = ctx;
  const fills = sp.fills || ['mossDeep', 'moss', 'mossLit'];
  ctx.kind('tuftStrand', {
    // 不刻環線（R2 一節一節像小蟲就是環線）：W 0＝排線不出；明暗交給淡彩、外形交給外框
    hatch: { ring: { h: 40, W: 0, g: () => 0 }, ...(sp.lines ? { long: { h: 3.2, W: 0.8, c: 0, ds: 3, g: (s) => swell(s.D, 0.45, 0.95) } } : {}) },
    outw: sp.outw || [0.3, 1.1], stipple: 60, seed: 9, blur: 0.6, glow: false, gilt: false, fill: fills[1], alpha: fills[1] + 'A', wet: 0,
  }, { shared: true });
  ctx.kind('tuftHair', { flat: true, outw: sp.outw || [0.3, 1.1], glow: false, gilt: false, fill: fills[1], alpha: fills[1] + 'A', wet: 0 }, { shared: true });
  ctx.kind('tuftLeaf', { flat: true, outw: [0.3, 0.9], glow: false, gilt: false, fill: fills[1], alpha: fills[1] + 'A', wet: 0 }, { shared: true });
  const l0 = sp.len ?? 50, r0 = sp.r ?? 1.8, per = sp.per ?? 3, seed = sp.seed ?? 7, curl = sp.curl ?? 0.5, droop = sp.droop ?? 0.14, spread = sp.spread ?? 0.7;
  const units = [], ord = sp.before ? { before: sp.before } : { after: sp.after || 'body' };
  for (const R0 of rootsOf(ctx, sp)) {
    const { k, P, N, dir } = R0, side = norm(cross(N, dir));
    const lam = dot(N, LGT) + (hash(k, seed, 9) - 0.5) * 0.7, ci = lam < 0.15 ? 0 : lam < 0.6 ? 1 : 2;
    const np = Math.max(1, Math.round(per * (0.7 + 0.6 * hash(k, seed, 3))));
    for (let j = 0; j < np; j++) {
      const a = (np > 1 ? j / (np - 1) - 0.5 : 0) * spread + (hash(k, j, seed + 4) - 0.5) * 0.3;
      const lift = 0.3 + 0.35 * hash(k, j, seed + 5);
      const d = norm(add(add(dir, mul(side, a)), mul(N, lift)));
      const l = l0 * R0.edge * (0.65 + 0.5 * hash(k, j, seed + 6)), r = r0 * (0.8 + 0.4 * hash(k, j, seed + 7));
      const cs = (hash(k, j, seed + 8) > 0.5 ? 1 : -1) * curl * l * 0.18; // 梢往一側彎
      const root = add(P, mul(N, -r * 1.6)); // 根埋進表面
      const pts = [root,
        add(root, add(mul(d, l * 0.33), mul(N, l * 0.05))),
        add(root, add(add(mul(d, l * 0.66), mul(side, cs * 0.5)), mul(N, l * (0.02 - droop * 0.3)))),
        add(root, add(add(mul(d, l), mul(side, cs)), mul(N, -l * droop)))];
      if (sp.body === 'tube') { // 真的管（有管的明暗；每根約 6.5 KB）
        const t = new Tube({ name: `tuft${k}_${j}`, pts, prof: [[0, r, r], [0.3, r * 0.9, r * 0.9], [0.62, r * 0.55, r * 0.55], [0.88, r * 0.18, r * 0.18], [1, 0, 0]], step: sp.step ?? 1.6 });
        units.push({ name: t.name, layer: sp.layer || 'body', kind: 'tuftStrand', t, ...ord, fill: fills[ci], alpha: fills[ci] + 'A', rampIn: 2, rampOut: 6, shadow: false, stipple: 0 });
      } else { // 預設：同一個外形做成正對看的人的細長扁片（毛只有 3～5 px 寬，看不出管的明暗；檔案約管的三分之一）
        const mid = mul(add(pts[0], pts[3]), 0.5), nn = norm(sub(V, mul(d, dot(V, d))));
        units.push(flat({ name: `tuft${k}_${j}`, kind: 'tuftHair', layer: sp.layer || 'body', ...ord, pts, normal: nn, res: sp.res ?? 9,
          w: [[0, r], [0.3, r * 0.9], [0.62, r * 0.55], [0.88, r * 0.18], [1, 0]], barbs: { side: 'none' }, rachis: sp.rachis ?? 0,
          fill: fills[ci], alpha: fills[ci] + 'A', shadow: false }));
      }
    }
    if ((sp.leafP ?? 0) > 0 && hash(k, seed, 12) < sp.leafP) { // 苔的小葉：簇根一片
      const d = norm(add(dir, mul(N, 0.5))), l = l0 * 0.3 * R0.edge, w = 4.5;
      const root = add(P, mul(N, -1)), nn = norm(sub(V, mul(d, dot(V, d))));
      units.push(flat({ name: `tuftLeaf${k}`, kind: 'tuftLeaf', layer: sp.layer || 'body', ...ord,
        pts: [root, add(root, mul(d, l * 0.5)), add(root, mul(d, l))], normal: nn, w: [[0, w * 0.4], [0.4, w], [1, 0]],
        barbs: { step: 3, angle: 30, W: 0.6, side: 'both' }, rachis: 0.6, fill: fills[ci], alpha: fills[ci] + 'A', shadow: false }));
    }
  }
  return { units };
}

// 根：主幹範圍裡用抖動格子撒（列×行≈n），或原稿給的世界點；遠的先畫
function rootsOf(ctx, sp) {
  const { m, hash, add, mul, norm, dot, V } = ctx, n = sp.n ?? 20, seed = sp.seed ?? 7, sw = sp.sweep || [1, 0.15, 0.35], out = [];
  if (sp.roots) {
    const up = norm(sp.up || [0, 0, 1]), dir = norm(sw);
    sp.roots.forEach((X, k) => { const P = ctx.fromScreen(X); out.push({ k, P, N: up, dir, edge: 1, depth: dot(P, V) }); }); // roots 跟 spine 同寫法：[畫面 X, 畫面 Y, 離地 z]
    return out.sort((a, b) => a.depth - b.depth);
  }
  const t = m.main, L = t.L, [s0, s1] = sp.s || [0.08, 0.5], [a0, a1] = sp.th || [-0.7, 0.7];
  const cols = Math.max(2, Math.round(Math.sqrt(n * (s1 - s0) * 6 / Math.max(0.2, a1 - a0)))), rows = Math.max(2, Math.ceil(n / cols));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = r * cols + c; if (out.length >= n) break;
    const q = (c + 0.5 + (hash(k, seed, 1) - 0.5) * 0.8) / cols, p = (r + 0.5 + (hash(k, seed, 2) - 0.5) * 0.8) / rows;
    const u = (s0 + (s1 - s0) * q) * L, th = a0 + (a1 - a0) * p, f = t.fr(u), P = t.S(u, th), N = t.Ng(u, th);
    const edge = Math.min(1, 4 * q * (1 - q) * 1.3) * Math.min(1, 4 * p * (1 - p) * 1.4); // 範圍邊上的短一點
    const dir = norm(add(add(mul(f.T, sw[0]), mul(f.Lat, sw[1])), mul(f.Up, sw[2])));
    out.push({ k, P, N, dir, edge: 0.55 + 0.45 * edge, depth: dot(P, V) });
  }
  return out.sort((a, b) => a.depth - b.depth);
}
