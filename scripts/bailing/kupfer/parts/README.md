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

## 五個常用的開關（夜鶯、青瓷雨蛙會用到）

下面五項都寫在原稿裡（部位模組的單元也可以自己帶），沒寫就跟以前一樣。

### 1. 濕亮程度 `wet`

- 0＝啞光（羽毛、絨毛），1＝濕亮（蠑螈，預設），中間照比例。
- 影響兩件事：
  - 排線在高光處斷不斷。
  - 天空反光、提白、高光點、熔金、描金有多濃（0＝都不畫）。
- 眼睛永遠是濕的，不受影響。
- 寫法：
  - 整隻：`"wet": 0.1`。
  - 分開給：`"wet": { "*": 0.1, "head": 0.3, "leg": 0.5 }`，鍵是單元名或 kind，`*` 是其他。
  - 部位模組：單元寫 `wet`，或 `ctx.kind(…, { wet: 0 })`；原稿 `parts` 那一項寫 `"wet": 0` 就整個模組都照它。
- 先找到的算：單元 → 原稿的單元名 → 原稿的 kind → kind 登記的 → 原稿的 `*` 或數字 → 1。

### 2. 底色分區 `zones`

- 一個單元裡分兩到三塊底色，例如背／腹／喉，或背上一道深色眼後線。
- 只換底色，不改排線。
- 寫法：
  ```json
  "zones": [
    { "fill": "belly", "alpha": "bellyA", "th": [1.35, 3.1416], "soft": 8 },
    { "fill": "eyeline", "th": [0.42, 0.82], "s": [0, 0.17], "soft": 3 }
  ]
  ```
- 欄位：
  - `th`：截面角度範圍。0＝背中線，π＝腹中線，預設兩側對稱（用 |th|）。`"signed": true` 照正負算，負＝近側。
  - `s`：沿這根管的位置（0 吻端～1 尾尖），沒寫＝整根。
  - `soft`：交界的柔度（畫面 px，預設 5）。
  - `round: true`：在 `th`×`s` 那個範圍裡畫成橢圓（一塊斑）。
  - `units`：套到哪些單元，預設＝主幹的單元（tail／body／head）。部位模組的單元自己帶 `zones:[…]`，`s` 照它自己那根管。
- 後寫的區蓋前面的。
- `fill`／`alpha` 是調色盤的鍵，`shinies`、`forms` 照樣換得了。`alpha` 沒寫就用單元本身的不透明度。
- 側上方看下去，腹面大多在陰影裡、看不太到。要顯眼的分界放在背上或上半側。

### 3. 眼圈 `eye.ring`

- 眼睛開口外一圈淡色環（夜鶯「外圈一道淡白」）。
- 寫法：`"eye": { …, "ring": { "w": 3.4, "fill": "eyeRing", "alpha": "eyeRingA" } }`
  - `w`：寬，世界單位，跟 `eye.r` 同一種單位。
  - `fill`：調色盤的鍵，預設 `eyeRing`。
  - `alpha`：可省。
- 閉眼（lids）時眼圈畫在眼瞼底下。
- 銅版：眼圈那圈不刻線，外緣一道細線。速寫：多一圈淡線。

### 4. 只在某些片段出現 `onlyIn`

- 寫在任何單元、分區、眼圈上：`"onlyIn": ["form-grey"]`、`["gold"]`、`["moon", "blue"]`。
- `"default"`＝不帶 # 的原色。
- 預設藏起來，網址帶那個片段才顯示。
- 部位模組：單元寫 `onlyIn`，或原稿 `parts` 那一項寫，整個模組都照它。
- 例子：青瓷雨蛙灰衣背上幾塊暗斑：
  ```json
  { "fill": "patch", "round": true, "signed": true, "th": [-0.35, 0.35], "s": [0.3, 0.36], "soft": 3, "onlyIn": ["form-grey"] }
  ```
- 銅版、速寫、剪影、投影只有一張（＝原色），只畫原色看得到的。
- 適配畫框與 manifest 的 `bbox` 連 onlyIn 的東西也算，各片段擺的位置才一樣。
- 片段名寫錯會直接停下，並列出這份原稿有哪些片段。

### 5. 扁片 `ctx.flat`（羽片、鰭這種薄東西）

- 用管拼薄東西很貴：示範鰭一片多 98 KB。扁片不是管，只有：
  - 一個外形、一個明暗；
  - 一條羽軸，加一排斜向尖端的羽枝直線（依明暗分三種粗細）；
  - 一道細外框。
- 彩稿、四套顏色與形態、銅版、速寫、剪影、投影、遮擋都有。
- 在模組裡：
  ```js
  units.push(ctx.flat({
    pts: [根, 中, 尖],                      // 3D 點（世界座標），根→尖
    w: [[0, 3, 2], [0.3, 11, 8], [1, 0, 0]], // [s, 左半寬, 右半寬?]（世界單位）
    normal: [0, 0, 1],                       // 片面的法向（預設朝上＝平躺）
    barbs: { step: 2.6, angle: 38, W: 1, side: 'both' },  // 羽枝間距（畫面 px）、跟羽軸夾角、最粗、哪一側有（'left'／'right'／'none'）
    rachis: 1.4,                             // 羽軸根部粗（畫面 px），0＝不畫
    layer: 'tail', after: 'tail', fill: 'vane', alpha: 'vaneA',
    // 也可以寫 wet、onlyIn、shadow:false、silhouette:false、name
  }));
  ```
- 畫的次序就是陣列次序：要「前一片壓住後一片」，就把後面那片先放進陣列。示範：`_demo_flat.mjs`。
- 每片多多少：同一份原稿 0／1／10／20 片，全部輸出加起來相減。
  - 中片：長 70、半寬 11，畫面約 91×29 px。
    - 每片 raw 約 6.0 KB（gzip 約 1.5 KB）。
    - 寫 `shadow:false` 約 5.2 KB（gzip 約 1.2 KB）。
  - 小片：長 35、半寬 6，畫面約 46×16 px。每片 raw 約 4.0 KB（gzip 約 0.85 KB）。
  - 錢花在哪：
    - 主要是羽枝（彩稿、銅版各一份）。
    - 再來是遮擋用的外形（銅版、速寫各一份）。
    - 小片可以把 `barbs.step` 放大。
  - 對照：molch2 一隻 1.35 MB。
