# 部位模組（parts/）給畫師看

一條進化線的畫師只動兩樣東西：自己的原稿 `scripts/bailing/kupfer/<id>.json`，需要新部位時再加 `parts/<名>.mjs`。`build.mjs` 不用改。

**掛法**：在原稿加 `"parts": [{ "use": "<名>", …參數 }]`，同一個模組可以掛好幾次。進化階用 `extends` 時陣列整個換掉，`parts` 要整串重寫。

**模組長這樣**（範例 `_demo_fin.mjs`，在主幹背上加一片薄鰭）：

```js
export default function (ctx, spec) {           // spec＝原稿 parts 裡那一項
  ctx.kind('fin', { hatch: { ring: {...}, long: {...} }, outw: [0.5, 2.4], glow: false, gilt: false });
  const t = new ctx.Tube({ pts: [...3D 點], prof: [[s, 半寬, 半高], ...], frame: 'z' });
  return { units: [{ layer: 'tail', kind: 'fin', t, after: 'tail', fill: 'fin', alpha: 'finA' }] };
}
```

- **只建 3D 幾何**：函式跑的時候相機還沒定，`ctx.P2`／`ctx.K` 只能在 `details`、`outline`、`silhouette` 這些之後才呼叫的函式裡用。
- **一個單元＝一根管（`ctx.Tube`）的一段**：薄鰭、喙、外鰓、觸手、羽軸都是管（截面可扁到像一片膜）。核心拿它算排線、點刻、外框、淡彩、遮擋、投影、剪影，四套顏色與形態也會自動有。模組不寫 SVG。
- **單元的欄位**：
  - `layer`：要在原稿 `layers` 裡。鳥要 `wing` 層就在原稿寫 `"layers": [...]`，`pivots`、`follow` 也一起寫。
  - `kind`：線法，可以是核心的 `main`／`leg`／`toe`／`knob`，也可以是自己用 `ctx.kind` 登記的。
  - `after`／`before`：畫的次序。核心單元的名字是 `tail`、`body`、`head`、肢名、`<肢名>Toe<i>`；沒寫就放在同一層最後。
  - `fill`／`alpha`：底色用調色盤的哪一鍵（例如 `fin`／`finA`）。原稿 `palette` 要有這兩鍵，`shinies`、`forms` 可以各自改。
  - 不想進投影或剪影：寫 `shadow: false`、`silhouette: false`。
- **ctx 有什麼**：
  - `R`（原稿）、`m`（`m.main` 主幹管、`m.limbs`、`m.eyes`）、`L`、`uN`、`uT`。
  - 向量工具 `add sub mul dot cross norm mix clamp smooth hash noise1 rng`。
  - `Tube`、`swell`、`shadeN`、`surfaceLine`（細節墨線）、`ringHatch`、`longHatch`、`stipple`、`regionPolys`、`HATCH`（核心排線表）。
- **形態**：原稿 `"forms": {"<鍵>": {調色盤改哪些}}`，跟 `shinies` 同寫法，片段是 `#form-<鍵>`。鍵要對得上 `species.json` 的 `forms[].key`。異色與形態同時出現時頁面只帶異色的 #（編輯部自訂）。
- **試跑**：
  ```
  ~/.bun/bin/bun scripts/bailing/kupfer/build.mjs /暫存夾/試稿.json --out /暫存夾/出圖
  ```
  試稿可以 `"extends": "molch2"`，不會寫進工作樹。
- **規矩**：
  - 共用模組（喙、羽、翅、花紋、鰭、附肢）第一次由認領的畫師寫，寫完凍結；別人只用參數，要改先在接力單提。
  - 檔名 `_` 開頭的是範例，不給正式原稿用。
