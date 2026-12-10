// koenigin_vine（三、8 koenigin_nacht 專屬，編輯部自訂 12-08）：細莖螺旋纏著主幹往上爬（攀緣仙人掌「細長莖纏成修長的身形」）。
// 一根螺旋管照「在主幹前面／後面」切成幾段：後面那幾段畫在主幹（body 單元）前，前面那幾段畫在主幹後，纏的感覺才對。
// 原稿：{ "use":"koenigin_vine", "from":0.15, "to":0.98（主幹的 s 範圍，0 頂～1 底）, "turns":1.6（繞幾圈）, "phase":0（起點截面角）,
//   "lift":0.6（離主幹表面多遠，倍數×r）, "r":[4,7]（起點、終點半徑，世界單位）, "n":48（取樣點）,
//   "fill":"vine", "alpha":"vineA", "kind"?:"main", "layer":"body", "name"? }
export default function koeniginVine(ctx, sp) {
  const { Tube, add, mul, dot, mix, m, V } = ctx;
  const { PI } = Math;
  const t = m.main, L = t.L, s0 = sp.from ?? 0.15, s1 = sp.to ?? 0.98, turns = sp.turns ?? 1.6, ph = sp.phase ?? 0;
  const [r0, r1] = Array.isArray(sp.r) ? sp.r : [sp.r ?? 5, sp.r ?? 5], lift = sp.lift ?? 0.6, n = sp.n ?? 48, nm = sp.name || 'vine';
  const layer = sp.layer || 'body', kind = sp.kind || 'main', units = [];
  const pts = [], front = [], rad = [];
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1), u = mix(s0, s1, q) * L, th = ph + 2 * PI * turns * q, r = mix(r0, r1, q);
    const N = t.Ng(u, th);
    pts.push(add(t.S(u, th), mul(N, r * lift)));
    front.push(dot(N, V) > -0.05); rad.push(r);
  }
  // 切段：同一側連成一段；段與段之間多重疊一個點，接縫才不會露白
  let a = 0, k = 0;
  while (a < n - 1) {
    let b = a + 1;
    while (b < n - 1 && front[b] === front[a]) b++;
    const i0 = Math.max(0, a - 1), i1 = Math.min(n - 1, b + 1), P = pts.slice(i0, i1 + 1);
    if (P.length >= 3) {
      const prof = P.map((_, j) => { const q = j / (P.length - 1), r = rad[i0 + j]; const e = (i0 === 0 && j === 0) || (i1 === n - 1 && j === P.length - 1) ? 0.35 : 1; return [q, r * e, r * e]; });
      const tb = new Tube({ name: `${nm}${k}`, pts: P, prof, frame: 'pt', step: 1.2, cap: true });
      units.push({ name: tb.name, layer, kind, t: tb, ...(front[a] ? { after: 'body' } : { before: 'body' }), fill: sp.fill || 'vine', alpha: sp.alpha || 'vineA', rampIn: 2, rampOut: 2 });
      k++;
    }
    a = b;
  }
  return { units };
}
