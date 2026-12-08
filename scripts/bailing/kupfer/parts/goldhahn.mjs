// 金雞 goldhahn 專屬模組（三、9 樣張 R8「金箔薄片羽」，丟棄分支 r9r8，編輯部自訂 12-08）。
// 整隻的羽都是「一片片打薄的金片」：體羽、頸羽（蓑羽）、鞍羽、收攏的翅、尾羽與鐮羽，外加王冠雞冠、肉垂、金桿與桿頂金球。
// 三個候選只差「金片怎麼刻」（style），外形、片數、位置三個一樣：
//   甲 鍛片：不刻羽枝，片根一道壓暗（被前一片壓住的影）＋片面一道斜向拋光亮帶，像錘打磨亮的金屬鱗片。
//   乙 鏨金羽：照羽毛刻細密羽枝＋羽軸，羽軸旁一道亮線、片尖壓暗，像金匠鏨出來的金羽。
//   丙 薄箔透光：片很薄、紙底淡掉（clear），重疊處透出下一片而變深；片緣一圈透光亮邊、幾道錘皺細線、一兩點閃光。
// 正式稿（三、9 畫師波，ar9）用 style 丙（社長 12-08 20:3x 挑）；甲、乙留著對照。
// 原稿：{ "use":"goldhahn", "style":"甲"|"乙"|"丙", crownH?, crownW?, crownSil?（冠與肉垂進剪影）, wingPivotS?, wingPivotTh?, crownN?, crownS?, wattleS?, wattleTh?, wattleLen?, tailRoot?, wingDown?, breastTurn?, poleR?, orb?, disc?, poleBottom?, baseDX? }。調色盤要有 plate／plateA／plateW／plateT／plateH／plateDeep／plateHi／plateHiA／thinA／spark／crown／crownA／pole／poleA。
import { surfFrame, rot, screenPt, SHAPES } from './feather.mjs';

const SH = {
  ...SHAPES,
  hackle: [[0, 0.5], [0.12, 0.9], [0.32, 1], [0.6, 0.82], [0.86, 0.42], [1, 0]],
  scale: [[0, 0.5], [0.18, 0.88], [0.48, 1], [0.76, 0.93], [0.92, 0.62], [1, 0]],
  sickle: [[0, 0.5], [0.1, 0.86], [0.3, 1], [0.72, 0.92], [0.92, 0.55], [1, 0]],
  spike: [[0, 1], [0.45, 0.62], [0.8, 0.26], [1, 0]],
};

// 每個候選的刻法（只回給 ctx.flat 的額外欄位；外形、位置不變）
function treat(style, part) {
  if (style === '甲') return {
    barbs: { side: 'none' }, rachis: 0, wet: 0.75,
    marks: [
      { fill: 'plateDeep', alpha: 'deepA', s: [0, part === 'long' ? 0.1 : 0.28], v: [-1, 1], soft: 2 },
      { fill: 'plateHi', over: true, alpha: 'plateHiA', s: [0.28, 0.9], v: [0.18, 0.62], soft: 1.1 },
    ],
  };
  if (style === '乙') return {
    barbs: { step: part === 'small' ? 3.1 : 2.65, angle: 28, W: 0.62 }, rachis: 0.85, wet: 0.35,
    marks: [
      { fill: 'plateDeep', s: [part === 'long' ? 0.88 : 0.74, 1], v: [-1, 1], soft: 1.4 },
      { fill: 'plateHi', over: true, alpha: 'plateHiA', s: [0.06, 0.82], v: [-0.2, 0.2], soft: 0.8 },
    ],
  };
  if (style === '丙') return {
    barbs: { side: 'none' }, rachis: 0, wet: 0.55, clear: 0.72, alpha: 'thinA',
    marks: [
      { fill: 'plateHi', over: true, alpha: 'plateHiA', s: [0.18, 1], v: [0.74, 1] },
      { fill: 'plateHi', over: true, alpha: 'plateHiA', s: [0.45, 1], v: [-1, -0.84] },
    ],
    veins: { n: part === 'small' ? 2 : 4, root: [0.03, 0], to: [0.5, 1], bend: 0.12, fork: 0, W: 0.34, reach: 0.8 },
    dots: { n: part === 'small' ? 0 : 1, seed: 7, s: [0.35, 0.85], v: [0.1, 0.7], r: [0.6, 1.2], fill: 'spark' },
  };
  throw new Error(`goldhahn：style 要是 甲／乙／丙（現在是 ${style}）`);
}

export default function goldhahn(ctx, sp) {
  const { m, Tube, add, sub, mul, norm, cross, dot, hash, flat } = ctx;
  const style = sp.style;
  ctx.kind('gflake', { flat: true, outw: [0.45, 1.1], glow: false, gilt: false, fill: 'plate', alpha: 'plateA', wet: 0 });
  ctx.kind('gpole', {
    hatch: {
      ring: { h: 3.2, W: 1.3, g: (s) => ctx.swell(s.D, 0.3, 0.92) },
      long: { h: 4.2, W: 1.0, c: 0.05, g: (s) => ctx.swell(s.D, 0.55, 0.95, 1) },
    },
    outw: [0.6, 2.2], stipple: 1.2, blur: 1.2, glow: false, gilt: false, fill: 'pole', alpha: 'poleA', wet: 0.8, hammer: false,
  });
  const units = [];
  let nid = 0;
  // 一片金片：root、dir（羽軸方向）、normal（片面朝外）、len、w、shape、fill、layer、after/before、bend、part
  const piece = (o) => {
    const dir = norm(o.dir), N = norm(o.normal), side = norm(cross(N, dir)), bend = o.bend || 0;
    const P = (s) => add(add(o.root, mul(dir, o.len * s)), mul(side, bend * o.len * s * s));
    const prof = SH[o.shape || 'scale'];
    const T = treat(style, o.part || (o.len < 30 ? 'small' : 'big'));
    const u = {
      name: (o.name || 'gf') + (nid++), kind: 'gflake', layer: o.layer, normal: N,
      pts: [P(0), P(0.5), P(1)], w: prof.map(([s, h]) => [s, h * o.w, h * o.w]),
      fill: o.fill || 'plate', shadow: false, silhouette: o.silhouette ?? false, ...T,
      alpha: T.alpha || o.alpha || 'plateA',
    };
    if (o.after) u.after = o.after; if (o.before) u.before = o.before;
    units.push(flat(u));
  };
  const H = (c, r, k) => hash(c, r, k) - 0.5;

  // ---------------------------------------------------------------- 金桿、桿頂金球與小圓台（在最底下；不進剪影、不進畫框）
  // 核心的腳趾一律落在 z≈0 的平面：所以圓台頂面就是 z=0，桿往 z 負的地方伸下去。
  {
    const feet = m.limbs.map((l) => l.leg.C[l.leg.n - 1]);
    const top = feet.length ? mul(feet.reduce((a, q) => add(a, q), [0, 0, 0]), 1 / feet.length) : m.main.C[0];
    const cx = top[0] + (sp.baseDX ?? 0), cy = top[1];
    const disc = (nm, z0, z1, r0, r1, fill) => units.push({ name: nm, layer: 'branch', kind: 'gpole', fill, alpha: 'poleA', silhouette: false, shadow: false, before: 'tail', rampIn: 2, rampOut: 2,
      t: new Tube({ name: nm, pts: [[cx, cy, z0], [cx, cy + 0.01, (z0 + z1) / 2], [cx, cy + 0.02, z1]], frame: 'z', step: 0.6, cap: true, prof: [[0, r0, r0], [0.5, (r0 + r1) / 2, (r0 + r1) / 2], [1, r1, r1]] }) });
    const pr = sp.poleR ?? 4.4, RB = sp.orb ?? 13, D = sp.disc ?? 36;
    const zOrb = -9 - 4 - RB;
    // 桿：從畫框下緣以外一路上到金球底
    disc('gpole', sp.poleBottom ?? -620, zOrb - RB * 0.7, pr * 1.1, pr, 'pole');
    // 金球
    const orbPts = [], orbProf = [];
    for (let i = 0; i <= 8; i++) orbPts.push([cx, cy + 0.01 * i, zOrb - RB * Math.cos(Math.PI * i / 8)]);
    for (let i = 0; i <= 10; i++) { const r = RB * Math.sin(Math.PI * i / 10); orbProf.push([i / 10, r, r]); }
    units.push({ name: 'gorb', layer: 'branch', kind: 'gpole', fill: 'orb', alpha: 'poleA', silhouette: false, shadow: false, before: 'tail', rampIn: 2, rampOut: 2,
      t: new Tube({ name: 'gorb', pts: orbPts, frame: 'z', step: 0.6, cap: true, prof: orbProf }) });
    disc('gneck', zOrb + RB * 0.8, -9, pr * 1.2, pr * 1.6, 'pole');
    disc('gdisc', -9, 0, D * 0.82, D, 'orb');
  }

  // ---------------------------------------------------------------- 尾：直尾羽、小鐮羽、大鐮羽（畫面座標排；遠的先畫）
  {
    const [X0, Y0] = sp.tailRoot || [668, 262];
    const S = (X, Y, dy) => screenPt(ctx, X, Y, dy);
    const nrm = (dy) => norm([0.05, -1, 0.25 + dy * 0.002]);
    // 直尾羽：根在尾根，往右上扇開
    const NT = 6;
    for (let i = 0; i < NT; i++) {
      const a = (62 - i * 8) * Math.PI / 180, l = 160 - i * 8, dy = 26 - i * 9;
      const root = S(X0 - 6 + i * 2, Y0 + 4, dy), tip = S(X0 - 6 + i * 2 + Math.cos(a) * l, Y0 + 4 - Math.sin(a) * l, dy);
      piece({ name: 'rect', layer: 'tail', after: 'tail', root, dir: sub(tip, root), normal: nrm(dy), len: l, w: 10, shape: 'flight', fill: 'plateT', bend: 0.04, part: 'long' });
    }
    // 鐮羽：從尾根拱起再垂下（根→中→尖三點），大的兩根最後畫
    const sick = [
      // [根X, 根Y, 中X, 中Y, 尖X, 尖Y, 寬, dy]
      [678, 248, 776, 158, 846, 262, 6, 30], [682, 246, 798, 138, 882, 250, 6, 18], [686, 244, 822, 122, 916, 232, 6.5, 6],
      [680, 242, 792, 94, 886, 194, 8, -4], [676, 240, 776, 58, 908, 130, 9.5, -14], [672, 238, 756, 32, 886, 72, 10.5, -24],
    ];
    for (const [rx, ry, mx, my, tx, ty, w, dy] of sick) {
      const p0 = S(rx, ry, dy), p1 = S(mx, my, dy), p2 = S(tx, ty, dy);
      const T0 = treat(style, 'long');
      const lenA = Math.hypot(mx - rx, my - ry) + Math.hypot(tx - mx, ty - my);
      units.push(flat({
        name: 'sickle' + (nid++), kind: 'gflake', layer: 'tail', after: 'tail', normal: nrm(dy),
        pts: [p0, p1, p2], w: SH.sickle.map(([s, h]) => [s, h * w, h * w]),
        fill: 'plateT', shadow: false, silhouette: true, ...T0, alpha: T0.alpha || 'plateA',
        ...(T0.barbs && T0.barbs.step ? { barbs: { ...T0.barbs, step: T0.barbs.step * (lenA > 200 ? 1.15 : 1) } } : {}),
      }));
    }
  }

  // ---------------------------------------------------------------- 體羽（胸、脅、背）：沿主幹表面覆瓦
  const tract = (o) => {
    const cells = [];
    for (let c = 0; c < o.cols; c++) for (let r = 0; r < o.rows; r++) {
      const s = o.s[0] + (o.s[1] - o.s[0]) * ((c + (r % 2 ? 0.5 : 0) + H(c, r, 41) * 0.3) / o.cols);
      const th = o.th[0] + (o.th[1] - o.th[0]) * ((r + 0.5 + H(c, r, 43) * 0.3) / o.rows);
      if (s > o.s[1] || s < o.s[0]) continue;
      if (o.skip && o.skip(s, th)) continue;
      cells.push({ s, th, c, r });
    }
    cells.sort((a, b) => b.s - a.s || Math.abs(b.th) - Math.abs(a.th));
    for (const k of cells) {
      const F = surfFrame(ctx, k.s, k.th);
      const lift = (o.lift ?? 8) + H(k.c, k.r, 47) * 6;
      const dir = norm(add(mul(F.T, Math.cos(lift * Math.PI / 180)), mul(F.N, Math.sin(lift * Math.PI / 180))));
      const dr = rot(ctx, dir, F.N, (o.turn ?? 0) + H(k.c, k.r, 49) * 12);
      piece({ name: o.name, layer: o.layer, after: o.after, root: add(F.P, mul(F.N, o.out ?? 0.8)), dir: dr, normal: rot(ctx, F.N, F.Sd, -lift * 0.6),
        len: o.len * (0.85 + 0.3 * hash(k.c, k.r, 51)), w: o.w, shape: o.shape, fill: o.fill, part: o.part });
    }
  };
  // 胸腹與脅（翅蓋住的那塊不鋪）
  tract({ name: 'breast', layer: 'body', after: 'body', s: [0.26, 0.9], th: [-2.35, 0.5], rows: 8, cols: 13, len: 46, w: 17, lift: 1.5, out: 0.5, turn: sp.breastTurn ?? 0, shape: 'contour', fill: 'plate',
    skip: (s, th) => s > 0.47 && s < 0.84 && th > -1.55 && th < -0.4 });

  // ---------------------------------------------------------------- 收攏的翅（近側）
  {
    const row = (o) => {
      for (let i = o.n - 1; i >= 0; i--) {
        const q = o.n > 1 ? i / (o.n - 1) : 0.5;
        const s = o.s[0] + (o.s[1] - o.s[0]) * q, th = o.th[0] + (o.th[1] - o.th[0]) * q;
        const F = surfFrame(ctx, s, th);
        const dir = rot(ctx, F.T, F.N, (o.down ?? 0) + (o.fan ?? 0) * (q - 0.5) + H(i, o.n, 53) * 3);
        piece({ name: o.name, layer: 'wing', root: add(F.P, mul(F.N, o.out)), dir, normal: F.N, len: o.len * (o.lk ? 1 + o.lk * (q - 0.5) : 1),
          w: o.w, shape: o.shape, fill: 'plateW', bend: o.bend ?? 0.02, part: o.len < 30 ? 'small' : 'big' });
      }
    };
    const WD = sp.wingDown ?? 14; // 翅羽往腹側斜多少度（正負號試出來）
    row({ name: 'prim', n: 6, s: [0.6, 0.66], th: [-1.5, -1.36], len: 125, w: 13, shape: 'flight', down: WD * 0.6, fan: -4, out: 4 });
    row({ name: 'sec', n: 7, s: [0.47, 0.6], th: [-1.6, -1.4], len: 100, w: 17, shape: 'flight', down: WD * 1.2, fan: -6, out: 7 });
    row({ name: 'gcov', n: 8, s: [0.45, 0.62], th: [-1.3, -1.1], len: 50, w: 15, shape: 'covert', down: WD, fan: -4, out: 9 });
    row({ name: 'mcov', n: 7, s: [0.43, 0.58], th: [-1.0, -0.82], len: 36, w: 13, shape: 'scale', down: WD * 0.8, fan: -4, out: 7 });
    row({ name: 'lcov', n: 7, s: [0.41, 0.55], th: [-0.74, -0.52], len: 28, w: 11, shape: 'scale', down: WD * 0.5, out: 6 });
  }

  // ---------------------------------------------------------------- 鞍羽（腰上長而尖，蓋住翅尖）與頸羽（蓑羽，從後腦披到肩）
  tract({ name: 'saddle', layer: 'wing', s: [0.66, 0.9], th: [-1.05, 0.35], rows: 4, cols: 6, len: 66, w: 7, shape: 'hackle', fill: 'plateH', lift: 2, turn: 8, out: 8, part: 'long' });
  tract({ name: 'hackle', layer: 'head', after: 'head', s: [0.1, 0.36], th: [-2.7, 0.45], rows: 8, cols: 7, len: 58, w: 7.5, shape: 'hackle', fill: 'plateH', lift: 3, out: 1.2, part: 'long' });

  // ---------------------------------------------------------------- 王冠雞冠（頭頂一圈尖）與肉垂
  {
    const n = sp.crownN ?? 5, [c0, c1] = sp.crownS || [0.012, 0.075];
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1), s = c0 + (c1 - c0) * q;
      const F = surfFrame(ctx, s, 0);
      const up = norm(add([0, 0, 1], mul(F.T, 0.05 + 0.12 * (q - 0.5))));
      const h = (sp.crownH ?? 26) * (1 - 0.35 * Math.abs(q - 0.4) * 2);
      piece({ name: 'crown', layer: 'head', after: 'head', root: add(F.P, mul(F.N, -3)), dir: up, normal: norm([0, -1, 0.1]), len: h, w: sp.crownW ?? 6, shape: 'spike', fill: 'crown', part: 'small', silhouette: sp.crownSil ?? false });
    }
    // 冠圈：一條橫帶
    const Fa = surfFrame(ctx, c0 - 0.004, 0), Fb = surfFrame(ctx, c1 + 0.006, 0);
    const T0 = treat(style, 'small');
    units.push(flat({ name: 'crownBand', kind: 'gflake', layer: 'head', after: 'head', normal: norm([0, -1, 0.15]),
      pts: [add(Fa.P, mul(Fa.N, 2)), add(surfFrame(ctx, (c0 + c1) / 2, 0).P, mul(Fa.N, 3)), add(Fb.P, mul(Fb.N, 2))],
      w: [[0, 3.6, 3.6], [1, 3.6, 3.6]], fill: 'crown', shadow: false, silhouette: false, ...T0, alpha: T0.alpha || 'crownA',
      veins: undefined, dots: undefined, marks: T0.marks.filter((k) => !k.over) }));
    // 肉垂：喙下一片垂著的
    const Fw = surfFrame(ctx, sp.wattleS ?? 0.03, sp.wattleTh ?? 2.7);
    piece({ name: 'wattle', layer: 'head', after: 'head', root: Fw.P, dir: norm([0.25, -0.12, -1]), normal: norm([0, -1, 0]), len: sp.wattleLen ?? 22, w: 8, shape: 'lens', fill: 'crown', part: 'small', silhouette: sp.crownSil ?? false });
  }
  // 翅的樞軸（翅根，世界座標）：翅層跟著這點動
  const Fp = surfFrame(ctx, sp.wingPivotS ?? 0.45, sp.wingPivotTh ?? -0.95);
  return { units, pivots: { wing: add(Fp.P, mul(Fp.N, 6)) } };
}
