// mandible（三、8 光二 hirschkaefer 專屬，編輯部自訂 12-08）：鍬形蟲頭前一對像鹿角的大顎。
// 一支大顎＝一根從頭前緣長出、先往外張再往內彎的漸細管（主幹），上面可以長：
//   叉＝尖端前一段分出一根往上翹的短枝（尖端分岔）；大齒＝內側一兩根往內伸的粗齒；齒列＝內側一排小齒（宮廷將軍的金齒）。
// 原稿：{ "use":"mandible", "at":0.015（長在主幹哪裡，s）, "th":1.15（根在截面哪個角，兩側對稱）, "side":"both"|"near"|"far",
//   "len":180（世界單位，沿彎的長度）, "r":9（根部半徑）, "tip":0.12（尖端剩多粗，比例）, "flat":0.8（上下比左右扁多少）,
//   "spread":38（根部往外張的角，度）, "curl":80（從根到尖往內彎掉多少度）, "lift":20（往上抬的角，度）, "rise":10（尖端再往上翹多少度）,
//   "fork"?:{ "at":0.82, "len":0.2（比 len）, "up":55（往上翹，度）, "in":10（往內，度）, "r":0.55（比那點的粗） },
//   "teeth"?:[[q, 長比, 粗比, 往前偏（度，預設 25）]…]（內側大齒）,
//   "row"?:{ "from":0.3, "to":0.78, "n":7, "len":9, "r":2.6, "fill":"tooth", "alpha"?, "gilt"?:false, "lean":35（往尖端倒，度） }（內側齒列）,
//   "fill":"mandible", "alpha":"mandibleA", "toothFill"?（大齒與叉的顏色，預設同 fill）, "wet":0.9, "gilt"?:false（大顎描金）,
//   "layer":"body"（要在原稿 layers 裡）, "before":"body"（遠側那支畫在哪個單元前）, "after":"body"（近側那支畫在哪個單元後）, "name":"mand" }
// 大小：一支大顎（主幹＋叉＋一顆大齒）約 25～35 KB；齒列一顆約 2～3 KB。
export default function mandible(ctx, sp) {
  const { m, Tube, add, sub, mul, norm, cross, mix, swell } = ctx;
  const { PI, sin, cos, max } = Math, D = PI / 180;
  const t = m.main, L = m.L, nm = sp.name || 'mand', layer = sp.layer || 'body', units = [];
  const sides = sp.side === 'near' ? [-1] : sp.side === 'far' ? [1] : [1, -1];
  const pass = (o) => { for (const k of ['onlyIn', 'shadow', 'silhouette', 'wet']) if (sp[k] !== undefined) o[k] = sp[k]; return o; };
  const place = (sd) => (sd > 0 ? { before: sp.before || 'body' } : { after: sp.after || 'body' });
  const hard = { ring: { h: 2.6, W: 1.15, g: (s) => swell(s.D, 0.12, 0.88) }, long: { h: 3.4, W: 0.95, c: 0.12, g: (s) => swell(s.D, 0.35, 0.93, 1) } };
  ctx.kind('mandible', { hatch: hard, outw: [0.6, 2.4], stipple: 2.6, blur: 1.0, glow: false, gilt: !!sp.gilt, fill: 'mandible', alpha: 'mandibleA', wet: sp.wet ?? 0.9, hammer: true }, { shared: true });
  const Rw = sp.row;
  if (Rw) ctx.kind('mandTooth', { hatch: { ring: { h: 2.2, W: 0.9, g: (s) => swell(s.D, 0.2, 0.9) } }, outw: [0.45, 1.4], stipple: 3, blur: 0.6, glow: !!Rw.gilt, gilt: !!Rw.gilt, fill: Rw.fill || 'tooth', alpha: Rw.alpha || 'toothA', wet: 1, hammer: true }, { shared: true });

  const len = sp.len ?? 180, r0 = sp.r ?? 9, rt = r0 * (sp.tip ?? 0.12), fl = sp.flat ?? 0.8;
  const N = 16;
  const cone = (P, dir, l, r, name, kind, fill, alpha, sd, extra = {}) => { // 一根漸細的尖（齒、叉）；根埋進主幹一點
    const pts = [sub(P, mul(dir, r * 0.6)), add(P, mul(dir, l * 0.45)), add(P, mul(dir, l))];
    const tb = new Tube({ name, pts, prof: [[0, r, r * fl], [0.5, r * 0.6, r * 0.6 * fl], [0.9, r * 0.15, r * 0.15], [1, 0, 0]], frame: 'pt', step: 0.5 });
    return pass({ name, layer, kind, t: tb, ...place(sd), fill, alpha, rampIn: 1, rampOut: 1, ...extra });
  };
  for (const sd of sides) {
    const u = (sp.at ?? 0.015) * L, f = t.fr(u);
    const T2 = norm([f.T[0], f.T[1], 0]), fwd = mul(T2, -1), lat = mul(norm(cross([0, 0, 1], T2)), sd), up = [0, 0, 1];
    const P0 = t.S(u, sd * (sp.th ?? 1.15));
    // 沿長度：水平角 φ（往外為正）從 spread 彎到 spread−curl；俯仰角從 lift 漸到 lift+rise
    const sp0 = (sp.spread ?? 38) * D, cu = (sp.curl ?? 80) * D, li = (sp.lift ?? 20) * D, ri = (sp.rise ?? 10) * D;
    const pts = [sub(P0, mul(fwd, r0 * 0.5))], dirs = [], ins = [];
    let p = P0; const ds = len / N;
    for (let i = 0; i <= N; i++) {
      const q = i / N, ph = sp0 - cu * q ** 1.15, pi = li + ri * q * q;
      const h = add(mul(fwd, cos(ph)), mul(lat, sin(ph))), dir = norm(add(mul(h, cos(pi)), mul(up, sin(pi))));
      const inn = norm(sub(mul(fwd, sin(ph)), mul(lat, cos(ph)))); // 水平、指向內側（兩支之間）
      dirs.push(dir); ins.push(inn);
      if (i > 0) { p = add(p, mul(dir, ds)); pts.push(p); } else pts.push(p);
    }
    const prof = [[0, r0 * 1.05, r0 * 1.05 * fl], [0.08, r0, r0 * fl], [0.45, r0 * 0.78, r0 * 0.78 * fl], [0.8, r0 * 0.5, r0 * 0.5 * fl], [0.96, rt * 1.6, rt * 1.6 * fl], [1, 0, 0]];
    const tb = new Tube({ name: `${nm}${sd > 0 ? 'F' : 'N'}`, pts, prof, frame: 'pt', step: 0.6 });
    const fill = sp.fill || 'mandible', alpha = sp.alpha || 'mandibleA', tf = sp.toothFill || fill;
    const at = (q) => { const k = Math.min(N - 1, Math.floor(q * N)), w = q * N - k; return { P: add(mul(pts[k + 1], 1 - w), mul(pts[Math.min(N + 1, k + 2)], w)), dir: dirs[k], inn: ins[k] }; };
    const rAt = (q) => r0 * (q < 0.45 ? mix(1, 0.78, q / 0.45) : q < 0.8 ? mix(0.78, 0.5, (q - 0.45) / 0.35) : mix(0.5, (rt * 1.6) / r0, (q - 0.8) / 0.16));
    const main = pass({ name: tb.name, layer, kind: 'mandible', t: tb, ...place(sd), fill, alpha, rampIn: 2, rampOut: 2 });
    const extra = [];
    for (const [q, lr, rr, lean = 25] of sp.teeth || []) { // 內側大齒
      const A = at(q), dir = norm(add(mul(A.inn, cos(lean * D)), mul(A.dir, sin(lean * D))));
      extra.push(cone(A.P, norm(add(dir, mul(up, 0.15))), len * lr, rAt(q) * rr, `${nm}${sd > 0 ? 'F' : 'N'}T${q}`, 'mandible', tf, alpha, sd));
    }
    const Fk = sp.fork;
    if (Fk) { // 尖端分岔：往上翹的短枝
      const q = Fk.at ?? 0.82, A = at(q), a = (Fk.up ?? 55) * D, b = (Fk.in ?? 10) * D;
      const dir = norm(add(add(mul(A.dir, cos(a)), mul(up, sin(a))), mul(A.inn, sin(b))));
      extra.push(cone(A.P, dir, len * (Fk.len ?? 0.2), rAt(q) * (Fk.r ?? 0.55), `${nm}${sd > 0 ? 'F' : 'N'}K`, 'mandible', tf, alpha, sd));
    }
    if (Rw) { // 內側齒列
      const n = Rw.n ?? 7, lean = (Rw.lean ?? 35) * D;
      for (let i = 0; i < n; i++) {
        const q = mix(Rw.from ?? 0.3, Rw.to ?? 0.78, n > 1 ? i / (n - 1) : 0.5), A = at(q), rr = rAt(q);
        const P = add(A.P, mul(A.inn, rr * 0.55)), dir = norm(add(mul(A.inn, cos(lean)), mul(A.dir, sin(lean))));
        extra.push(cone(P, norm(add(dir, mul(up, 0.2))), Rw.len ?? 9, Rw.r ?? 2.6, `${nm}${sd > 0 ? 'F' : 'N'}R${i}`, 'mandTooth', Rw.fill || 'tooth', Rw.alpha || 'toothA', sd, { shadow: false }));
      }
    }
    // 齒與叉先畫、主幹後畫：齒根被主幹蓋住，看起來是從大顎上長出來的
    units.push(...extra, main);
  }
  return { units };
}
