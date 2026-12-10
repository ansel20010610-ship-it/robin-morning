// 正面蹲坐的梟抓枝的大腳爪（三、9 星二 eule 線專屬，編輯部自訂 12-08）。
// 為什麼要包：perch.mjs（凍結）的趾是給側立的鳥：前趾沿著枝往畫面左伸。正面朝人的梟（waldkauz 擺法），趾要從腳往看的人那邊、
//   翻過枝頂、扣住枝的前面，幾根散開成扇；perch 的趾在正面看只剩橫躺的小錐。
// 做法：枝照 perch 畫（toes 不交給它），趾自己造：每根從腳底沿枝頂往前繞（wrap 度），邊繞邊沿枝散開（fan），末段換爪色、收尖往下勾。
// 原稿：{ "use":"eule_talons", …perch 的欄位（pts、r、cut、stub、layer…）,
//   "talons": { "front":[長…]（3 根，世界單位）, "hind":長（往後翻到枝的遠側，0＝不畫）, "r":9（趾粗）, "wrap":125（往前繞多少度）,
//               "fan":0.55（散開：每根末端沿枝偏多少，×長）, "lift":0.12（邊繞邊離枝面，×枝半徑）, "claw":"claw"（爪色鍵）, "clawS":0.72（從哪裡起是爪）,
//               "fill":"toe", "layer":"body" } }
import perch from './perch.mjs';

export default function euleTalons(ctx, spec) {
  const { m, Tube, add, sub, mul, norm, cross, dot, len, V, Z } = ctx;
  const out = perch(ctx, { ...spec, toes: undefined });
  const T = spec.talons;
  if (!T) return out;
  const units = out.units;
  const br = units.find((u) => u.name === 'twig').t;
  for (const l of m.limbs) {
    const foot = l.leg.C[l.leg.C.length - 1];
    let best = 0, bd = 1e9; br.C.forEach((c, i) => { const d = len(sub(c, foot)); if (d < bd) { bd = d; best = i; } });
    const f = br.fr(best * br.du), rb = (f.a + f.b) / 2, Bx = f.T;
    const Ub = norm(sub(Z, mul(Bx, dot(Z, Bx))));
    let Nb = norm(cross(Bx, Ub)); if (dot(Nb, V) < 0) Nb = mul(Nb, -1);
    const side = l.sd < 0 ? 0 : 1, rt = T.r ?? 9, R0 = rb + rt * 0.7;
    const c0 = add(f.C, mul(Bx, dot(sub(foot, f.C), Bx)));
    const clawS = T.clawS ?? 0.72, lift = T.lift ?? 0.12;
    const toe = (name, Lt, k, wrapDeg, lay) => {
      const n = 11, pts = [];
      const ph1 = (wrapDeg * Math.PI) / 180;
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), ph = ph1 * Math.pow(q, 1.1);
        const R = R0 * (1 + lift * Math.sin(Math.PI * q)) + (q > clawS ? -rt * 0.3 * (q - clawS) / (1 - clawS) : 0);
        const off = add(mul(Ub, Math.cos(ph)), mul(Nb, Math.sin(ph)));
        pts.push(add(add(c0, mul(Bx, Lt * k * q)), mul(off, R)));
      }
      pts[0] = foot;
      // 趾長：照弧長把 wrap 換算夠長（Lt 不夠就靠 fan 拉長）
      const tb = new Tube({ name, pts, frame: 'pt', step: 0.5, prof: [[0, rt * 1.15, rt * 1.1], [0.3, rt, rt * 0.95], [0.62, rt * 0.86, rt * 0.8], [clawS, rt * 0.62, rt * 0.6], [0.9, rt * 0.34, rt * 0.32], [1, rt * 0.06, rt * 0.06]] });
      return { name, layer: lay, kind: 'toe', t: tb, rampIn: 3, rampOut: 2, shadow: false, fill: T.fill,
        zones: T.claw ? [{ fill: T.claw, th: [0, Math.PI], s: [clawS, 1], soft: 1.5 }] : undefined };
    };
    const fan = T.fan ?? 0.55, sgn = side ? 1 : -1;
    (T.front || [44, 50, 42]).forEach((Lt, i) => {
      const k = ([-1, 0, 1][i] ?? 0) * fan + sgn * 0.08;
      const R = R0, need = (Lt / R) * (180 / Math.PI); // 這根長度繞得了多少度
      units.push(toe(`talon${side}${i}`, Lt, k, Math.min(T.wrap ?? 125, need), T.layer || 'body'));
    });
    if (T.hind) units.unshift({ ...toe(`talon${side}h`, T.hind, sgn * 0.2, -Math.min(80, (T.hind / R0) * 57.3), spec.layer || 'branch'), before: spec.before ?? 'tail' });
  }
  return { units };
}
