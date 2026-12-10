// 鏡廳孔雀的拖尾（三、9 spiegelpfau 專屬；從 R8 鏡面樣張丙 r9r8m 30cc1ce 搬來，鏡改用核心單元 grain:false，編輯部自訂 12-08）。
// 從尾根拖出幾排長飾羽（長的在下、短的在上，像鱗片一排壓一排），每根羽尖一面「鑲金框的小圓鏡」。
// 鏡＝兩片圓扁片：先一片稍大的金框（frame），再一片鏡面（glass）；鏡面上的反光全寫在原稿 mirror.marks，
// 三個候選只差這一段（片的軸向 mirror.axis 決定 marks 的 s 走哪個方向：斜光用斜軸、天地兩色用直軸）。
//   { "use":"spiegelpfau_train", "at":0.96, "rows":[{ "n":7, "len":600, "a":[4,24], "w":10 }…],
//     "eye":{ "s":0.86, "r":20, "frame":5 }, "mirror":{ "axis":40, "fill":"glass", "marks":[…] }, "frameMarks":[…] }
// 鏡（框＋鏡面）跟飾羽同層，線法 kind mirror 寫 grain:false（核心三、9）＝鏡不上紙紋、照樣被後畫的飾羽壓住。
//   mirrorLayer（樣張的繞法：另放一層＋clear）留著給對照，正式原稿不寫。
// a＝飾羽在畫面裡往下斜幾度（0＝水平往後）；羽片法向朝看的人（側看也看得到鏡面）。
import { vane, kinds } from './feather.mjs';

const PROF = [[0, 0.12], [0.35, 0.18], [0.62, 0.42], [0.76, 0.9], [0.86, 1], [0.95, 0.72], [1, 0]];

export default function train(ctx, sp) {
  kinds(ctx);
  const { m, add, mul, norm, cross, flat, hash } = ctx;
  ctx.kind('mirror', { flat: true, outw: [0.35, 0.8], glow: false, gilt: false, fill: 'glass', alpha: 'glassA', wet: 0, hammer: false, grain: false });
  const t = m.main, u = (sp.at ?? 0.96) * t.L, f = t.fr(u);
  const root0 = add(f.C, mul(f.Up, f.b * (sp.up ?? 0.2)));
  const se = ctx.V[2], ce = -ctx.V[1];
  const V = [0, -ce, se];                            // 朝看的人
  const R = [1, 0, 0], Up = norm(cross(V, R));       // 畫面右、畫面上（都在朝看的人的那個平面裡）
  const dirAt = (deg) => { const a = deg * Math.PI / 180; return norm(add(mul(R, Math.cos(a)), mul(Up, -Math.sin(a)))); };
  const E = { s: 0.86, r: 20, frame: 5, ...(sp.eye || {}) }, M = sp.mirror || {};
  const units = [];
  const disc = (name, C, r, axisDeg, o) => { // 圓扁片：軸向 axisDeg（畫面裡從右往下量的角度），s＝0 那端在 -軸
    const ax = dirAt(axisDeg), w = [];
    for (let k = 0; k <= 40; k++) { const s = (1 - Math.cos(Math.PI * k / 40)) / 2, h = Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)) * r; w.push([s, h, h]); }
    const lay = sp.mirrorLayer ? { layer: sp.mirrorLayer } : { layer: sp.layer || 'tail', before: sp.before || 'tail' };
    return flat({ name, ...lay, normal: V,
      pts: [add(C, mul(ax, -r)), C, add(C, mul(ax, r))], w, barbs: { side: 'none' }, rachis: 0, res: 40, shadow: false, ...o });
  };
  const rows = sp.rows || [];
  let id = 0;
  for (const [ri, row] of rows.entries()) {
    const n = row.n, [a0, a1] = row.a;
    for (let i = 0; i < n; i++, id++) {
      const q = n === 1 ? 0.5 : i / (n - 1);
      const ang = a0 + (a1 - a0) * q + (hash(id, 3, 7) - 0.5) * 2;
      const dir = dirAt(ang), len = row.len * (0.94 + 0.1 * hash(id, 5, 1));
      const root = add(root0, add(mul(Up, (0.5 - q) * (row.spread ?? 24)), mul(V, -ri * 2 - q)));
      const nrm = norm(add(V, mul(Up, 0.12 * (q - 0.5))));
      units.push(...vane(ctx, {
        name: `trn${id}`, layer: sp.layer || 'tail', before: sp.before || 'tail', root, dir, normal: nrm, len,
        w: row.w ?? E.r * 1.25, shape: PROF, asym: 0.5, bend: (q - 0.5) * 0.03,
        barbs: { step: sp.barbStep ?? 4.2, angle: 26, W: 0.8 }, rachis: 1.1, fill: sp.fill || 'train', alpha: sp.alpha || 'trainA',
        shadow: true,
      }));
      if (row.eye === false) continue;
      const k = row.er ?? 1, sc = (x) => (x.r == null ? { ...x } : { ...x, r: x.r * k, ...(x.c ? { c: [x.c[0], x.c[1] * k] } : {}) }); // er＝這排的鏡大小（倍數）
      const C = add(add(root, mul(dir, len * E.s)), mul(V, 0.5));
      units.push(disc(`trf${id}`, C, (E.r + E.frame) * k, M.axis ?? 0, { kind: 'mirror', fill: sp.frameFill || 'frame', alpha: 'frameA', clear: sp.mirrorLayer ? 0.001 : 0,
        marks: (sp.frameMarks || []).map(sc) }));
      units.push(disc(`trg${id}`, C, E.r * k, M.axis ?? 0, { kind: 'mirror', fill: M.fill || 'glass', alpha: M.alpha || 'glassA', clear: M.clear ?? (sp.mirrorLayer ? 0.001 : 0),
        marks: (M.marks || []).map(sc) }));
    }
  }
  return { units };
}
