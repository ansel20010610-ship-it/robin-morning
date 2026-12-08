// 碟心（zucker 線專屬，三、9 器一 zucker2 米朗琪咖啡靈；編輯部自訂 12-08）：
// 杯碟用 dome（軸朝下、prof 從 0.6 起＝頂端平切）畫碟緣，但近乎水平、正對看的人的那片頂面，核心的 caps 不取輪廓點，填色是空的（看得到紙色與底下的投影）。
// 這一檔在那個洞上蓋一片圓形扁片（核心 ctx.flat，淡彩、外框照核心），外框剛好是碟心那一圈。
// 原稿：{ "use":"zucker_saucer", "at":[X,Y,z]（圓心，畫面座標＋離地，跟 dome 的 at 同寫法）, "r":106（半徑，世界單位）, "lean":14（往遠處仰，跟 dome 同）,
//   "fill":"cap", "alpha":"capA", "layer":"saucer", "after"?, "outw":[0.5,1.6], "res":28 }
export default function zucker_saucer(ctx, sp) {
  const { add, mul, norm, fromScreen, flat } = ctx;
  const lean = (sp.lean ?? 14) * Math.PI / 180;
  const N = norm([0, Math.sin(lean), Math.cos(lean)]), e1 = [1, 0, 0];
  const C = fromScreen(sp.at), R = sp.r ?? 106, nm = sp.name || 'saucerWell';
  ctx.kind('saucerWell', { flat: true, outw: sp.outw || [0.5, 1.6], glow: false, gilt: false, hammer: true }, { shared: true });
  const w = [];
  for (let i = 0; i <= 16; i++) { const s = i / 16, h = R * Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)); w.push([s, Math.max(0.2, h)]); }
  const U = flat({
    name: nm, kind: 'saucerWell', layer: sp.layer || 'saucer', ...(sp.after ? { after: sp.after } : {}),
    pts: [add(C, mul(e1, -R)), C, add(C, mul(e1, R))], w, normal: N, res: sp.res ?? 28,
    barbs: { side: 'none' }, rachis: 0, fill: sp.fill || 'cap', alpha: sp.alpha || 'capA', shadow: false, silhouette: false,
  });
  return { units: [U] };
}
