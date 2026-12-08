// 墨滴小狐走過留下的小墨點（tinte 線專屬，三、9 試金石 12-08；look「走過的地方留下小黑點」，編輯部自訂）。
// 原稿：{ "use":"tinte_drops", "drops":[[X, Y, z, r]…], "h":1.2, "layer":"drops", "fill":"ink", "alpha":"inkA", "wet":1 }
//   drops：每點一個地上的扁圓（畫面座標，跟 spine 同一套，z 寫 0＝貼地）；r＝半徑（世界單位）。
//   一點＝一根很矮的直立短管（frame z、端面 cap），頂面微收像一滴還沒乾的墨；kind 用核心 knob。
//   不進投影、不進剪影（所以也不進適配畫框）：點要自己放在畫框裡。自成一層（預設 drops），原稿 layers 要寫。
export default function tinteDrops(ctx, spec) {
  const { Tube, add, fromScreen } = ctx;
  const h = spec.h ?? 1.2, layer = spec.layer || 'drops', units = [];
  (spec.drops || []).forEach(([X, Y, z, r], i) => {
    const P = fromScreen([X, Y, z || 0]);
    const t = new Tube({ name: 'inkDrop' + i, pts: [P, add(P, [0, 0, h * 0.5]), add(P, [0, 0, h])],
      prof: [[0, r, r], [0.5, r * 0.96, r * 0.96], [1, r * 0.5, r * 0.5]], frame: 'z', step: 0.3, cap: true });
    units.push({ name: 'inkDrop' + i, layer, kind: 'knob', t, fill: spec.fill || 'ink', alpha: spec.alpha || 'inkA',
      rampIn: 1, rampOut: 1, wet: spec.wet ?? 1, shadow: false, silhouette: false });
  });
  return { units };
}
