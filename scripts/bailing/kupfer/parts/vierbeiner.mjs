// vierbeiner（三、9 四足獸做法修正，編輯部自訂 12-08；fuchs1 驗證）：四足獸的肌肉塊——肩臂、後腿上半（大腿＋小腿肉）。
// 為什麼要：核心 limbs 是一根細管，從身體下緣出來處有一圈平切的頂（caps 開著是圓盤），看起來像「管插進身體」；
//   腿頂沒有肩、沒有大腿，肘、膝也出不來。這裡在腿頂蓋一塊兩頭尖的肌肉（銅版畫上大腿、肩臂那一塊），
//   上端埋進身體；肩臂下端收在肘（肘尖就是這塊的下端），後腿那塊走 臀→膝（往前）→跗（往後），核心的腿從跗以下接出來。
//   起手值與畫法：接力單_附件/三9_1208/共用部位/參數表.md「四足獸」、原稿 gen：接力單_附件/三9_1208/四足獸/原稿/gen_fuchs1.py。
// 外框只畫「露出身體外形」的那段（不然整塊像貼上去的火腿）；身體裡面只留一道 crease（大腿前緣、肩後緣那道肉線），兩頭漸細。
// 原稿：{ "use":"vierbeiner", "masses":[{
//   "name":"hindLegNear",             單元名（after／before 指位置用）
//   "pts":[[x,y,z]…],               世界座標：x＝畫面 X、y＝深度（主幹在 y＝0 的平面，近側＝負、遠側＝正）、z＝離地高
//                                    （gen 的 spine 用畫面 Y＝900 − z·cos俯角，也就是主幹在 y 0）
//   "prof":[[q,半寬,半高]…],         沿這塊（0 上端～1 下端）的截面；兩端寫 0＝兩頭尖（不會有平切的頂）
//   "after":"hindNear" | "before":"body",  畫的次序（近側的寫 after 那條腿＝蓋住腿頂；遠側的寫 before body，外框不用裁）
//   "crease":"A"|"B"|false,         身體裡面留哪一邊當肉線（A／B 哪邊是前緣看圖定）；false＝身體裡面不畫線
//   "creaseQ":[0.25,1],             肉線留這塊的哪一段（q）；"ramp":20 肉線兩頭漸細的長度（畫面 px）
//   "clip":true,                    外框照主幹外形裁（before body 的寫 false 也行，反正被蓋住）
//   "layer":"body", "kind":"vbMass" }] }
// 線法 vbMass＝核心 main 的排線（跟身體同一套），細節線不畫。
// 大小：一塊約 40 KB（含三套異色、銅版、速寫、剪影；fuchs1 v4 四塊實測 +162 KB）。
export default function (ctx, sp) {
  const { Tube, HATCH, m } = ctx;
  ctx.kind('vbMass', { hatch: HATCH.main, outw: [0.9, 4.2], stipple: 3.5, seed: 211, leaf: true }, { shared: true });
  const units = [];
  let bodyPoly = null;
  const inside = (p) => {
    if (!bodyPoly) bodyPoly = ctx.tubePoly(m.main, 0, m.main.L);
    let c = false;
    for (let i = 0, j = bodyPoly.length - 1; i < bodyPoly.length; j = i++) {
      const a = bodyPoly[i], b = bodyPoly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  (sp.masses || []).forEach((M, i) => {
    const name = M.name || `vbMass${i}`;
    const t = new Tube({ name, pts: M.pts, prof: M.prof, frame: 'pt', step: M.step ?? 1 });
    const ord = M.before ? { before: M.before } : { after: M.after || 'body' };
    const ramp = M.ramp ?? 20, clip = M.clip ?? !M.before, crease = M.crease ?? false, [cq0, cq1] = M.creaseQ || [0.25, 1];
    // 外框：A、B 兩邊各自切段。露在身體外面的全留（接到身體外形處只收細一點點）；身體裡面只留 crease 那邊 q 範圍的肉線（兩頭漸細 ramp）
    // 段數要等相機定了才知道：先放 A、B 各 4 條，pts() 時才切、順便設這條的 rampIn／rampOut（核心先呼叫 pts() 才讀 ramp）
    const cache = {};
    const segsOf = (side) => {
      const P = ctx.contourSide(t, 0, t.L, side);
      const why = P.map((q) => (!clip || !inside(q.p)) ? 'out' : (crease === side && q.u >= cq0 * t.L && q.u <= cq1 * t.L) ? 'crease' : null);
      const segs = []; let cur = null;
      P.forEach((q, k) => {
        if (why[k]) { if (!cur) { cur = { pts: [], rin: k > 0 && why[k] === 'crease' ? ramp : 3 }; segs.push(cur); } cur.pts.push(q); cur.last = why[k]; cur.k = k; }
        else if (cur) { cur.rout = cur.last === 'crease' ? ramp : 3; cur = null; }
      });
      if (cur) cur.rout = 3;
      return segs.filter((g) => g.pts.length > 1);
    };
    const outline = [];
    for (const side of ['A', 'B']) for (let k = 0; k < 4; k++) {
      const o = { rampIn: 3, rampOut: 3 };
      o.pts = () => { if (!cache[side]) cache[side] = segsOf(side); const g = cache[side][k]; if (!g) return []; o.rampIn = g.rin; o.rampOut = g.rout; return g.pts; };
      outline.push(o);
    }
    units.push({ name, layer: M.layer || 'body', kind: M.kind || 'vbMass', t, ...ord,
      ...(M.fill ? { fill: M.fill, alpha: M.alpha } : {}), ...(M.zones ? { zones: M.zones } : {}), outline });
  });
  return { units };
}
