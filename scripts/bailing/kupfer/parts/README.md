# 部位模組（parts/）給畫師看

> **凍結（12-08，三、9）**：三、9 共用部位做完（astra＋aula 用的）。ear、star、box 與核心 square／grainBlot／單元 grain:false 一樣只給參數，不改程式；build.mjs 要改先回報主線（由主線問窗 5，一處改）。這兩族 40 種的起手見 `接力單_附件/三9_1208/共用部位/參數表.md`，變體圖在同夾；本檔最後「F」。
> **凍結（12-08，三、8）**：三、8 共用部位做完（lumina＋flora 用的）。tuft、plant、bloom、branch、dome、scale、larva、elytra、insectwing、glow、lumen.mjs，與 pattern 的 eyes／grains、核心的 res／marks 花紋／hatch／clear／shadowTint／lumen／grains 一樣只給參數，不改程式。這兩族 40 種的起手參數見 `接力單_附件/三8_1208/共用部位/參數表.md`；變體圖在同夾。
> **凍結（12-08）**：三、7 共用部位做完。build.mjs、beak、feather、wing、pattern、fin、appendage、glass、frog 只給參數，不改程式。要改先在接力單提。
> 參數全表在本檔最後「參數表」。40 種各從哪組參數起手，見 `接力單_附件/三7_1208/共用部位/參數表.md`。
> 看圖用 `look.mjs`，見「一鍵看圖」。
> **三、8 補件（12-08 20:xx，工作樹 ar8fix）**：larva 胸足／趾鉤／頭殼／流金、pattern grains 的 fill／op、limbs before／after 跟著搬層＋認模組單元、regal 補異色標記；卡上補了 eye.far、th／sweep 方向、goldBody、leaf、tube 實測。都是有寫才開，已畫的逐位不變。紀錄 `接力單_附件/三8_1208/共用部位/補件_2000/紀錄.md`。
> **三、8 核心（12-08）加了四個開關**，都是有寫才開、沒寫逐位不變：`caps`（直立管端面）、扁片 `marks`／`dots`（片上花紋）、limbs 的 `before`／`after`（腿的次序）、調色盤 `inkLine`（刻線墨色）。對照表 `接力單_附件/三8_1208/核心/缺口表_三8.md`。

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
  - `th`：截面角度範圍。0＝背中線，π＝腹中線，預設兩側對稱（用 |th|）。`"signed": true` 照正負算，負＝近側（**頭朝左**的身體；頭朝右時反過來，負＝遠側。見下面「th 與 sweep 的方向」）。
  - `s`：沿這根管的位置（0 吻端～1 尾尖），沒寫＝整根。
  - `soft`：交界的柔度（畫面 px，預設 5）。
  - `round: true`：在 `th`×`s` 那個範圍裡畫成橢圓（一塊斑）。
  - `units`：套到哪些單元，預設＝主幹的單元（tail／body／head）。部位模組的單元自己帶 `zones:[…]`，`s` 照它自己那根管。
- 後寫的區蓋前面的。
- `fill`／`alpha` 是調色盤的鍵，`shinies`、`forms` 照樣換得了。`alpha` 沒寫就用單元本身的不透明度。
- 側上方看下去，腹面大多在陰影裡、看不太到。要顯眼的分界放在背上或上半側。

### th 與 sweep 的方向（三、8 補件，照 build.mjs 的管框架實算）

- 主幹每一點的截面框：T＝中軸往 s 增加的方向（吻端→尾端）；Lat＝`norm(Z×T)`（水平、跟中軸垂直）；th 0＝`T×Lat`＝**世界的「上」投到截面上**（截面上最朝天的那邊）；th 正＝Lat 那側。
- 橫放：頭朝左（s 往右增）→ th 0 朝天、th 正＝遠側、負＝近側；頭朝右 → th 正＝近側、負＝遠側。
- 斜放（頭高尾低或反過來）：th 0 仍是「截面上最朝天」那邊，跟著中軸傾斜，不是畫面上方。
- 直立（s 0 在頂、往下長，像 moos1、waldkauz）：頂端**往後仰**（遠處）→ th 0 朝看的人（略朝上）、th 正＝畫面右；頂端往前傾 → th 0 朝遠處。
- **離垂直 11.5° 以內**（中軸水平分量 < 0.2）框會換算法：th 0 改朝遠處（+y）、th 正改朝畫面左。直立的身體至少往後仰 12°（README C 寫 10～20°，取 12 以上），不然朝鏡頭的臉、苔、眼位會整個翻到背面。
- tuft `sweep:[a,b,c]`＝a·T＋b·Lat＋c·(th 0)：直立往後仰的身上 a 正＝往下（負＝往上立）、b 正＝畫面右、c 正＝朝看的人；橫放頭朝左 a 正＝往尾、b 正＝往遠側、c 正＝朝天。（tuft 檔頭寫的「往近側」只對頭朝右的身體。）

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
- **片上的花紋（三、8 新）**：`marks`、`dots` 寫在 `ctx.flat({…})` 裡，只進彩稿（銅版、速寫照舊只有羽枝）。示範 `_demo_marks.mjs`。
  ```js
  marks: [                                   // 後寫的蓋前面；眼紋＝幾個 round 由大到小疊
    { fill: 'band', s: [0.3, 0.42], v: [-1, 1] },                    // 橫帶（整片寬）
    { fill: 'ring0', round: true, s: [0.55, 0.85], v: [-0.2, 0.75] }, // 一圈
    { fill: 'moon', over: true, round: true, s: [0.86, 0.95], v: [-0.6, -0.1] }, // 淺色斑
  ],
  dots: { n: 40, seed: 3, s: [0.1, 0.9], v: [-0.9, -0.2], r: [0.5, 1.4], fill: 'star' },  // 撒點（畫面 px 半徑）
  ```
  - `s`：沿羽軸（0 根～1 尖）；`v`：橫過片面，+1 左緣（w 的第二欄）、0 羽軸、−1 右緣，都是那個 s 的半寬的比例。
  - `round`：在 s×v 範圍畫橢圓；`over:true`：畫在明暗上面、不相乘（深色翅上的淺色紋）；預設相乘（深色紋）；`soft`：邊緣模糊（px，0＝銳利）。
  - `alpha`、`onlyIn` 都可以寫；顏色是調色盤的鍵，異色、形態照換。
  - 膜翅要透明：扁片寫 `inner:true`（不墊紙底，前後翅重疊、翅下的身體都透上來；要投影、剪影另寫 `shadow:true`、`silhouette:true`）。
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

## 一鍵看圖 `look.mjs`

```
~/.bun/bin/bun scripts/bailing/kupfer/look.mjs <id 或 原稿.json> --out <暫存夾> [--frag moon|gold|blue|form-<鍵>] [--page engraving|sketch|silhouette|lids] [--no-build] [--name 檔名開頭]
```

- 會產生一次，再用 Chrome headless 截三張原尺寸 PNG（不拼成一張），約 6 秒：
  - `<名>_整隻.png`：1200×900，典藏的疊層。
  - `<名>_頭部2x.png`：以近側眼為中心放大 2 倍。
  - `<名>_402寬.png`：402×874，iPhone 的實際寬。
- 一律 `--out` 到暫存夾，不寫進工作樹。
- `--no-build` 只重截。
- `--page lids` 看閉眼。
- 不是 WebKit：手機上的樣子還是要等 WebKit 那一關。

## 參數表

模組的細節以各檔檔頭為準。這裡給畫師查參數名、預設值與寫法，不必讀 build.mjs。
沒寫的參數一律等於「以前的樣子」：nacht2、frosch2、molch2、molch3 重產逐位不變。

### A. 原稿（build.mjs）欄位速查

| 欄位 | 寫法／預設 | 說明 |
|---|---|---|
| `id` | 字串 | 沒寫就用檔名 |
| `extends` | `"nacht2"` | 物件逐鍵合併；**陣列（limbs、radius、parts、zones…）整串換掉**，要整串重寫 |
| `spine` | `[[X, Y, z]…]` | 中軸。畫面座標（1200×900，適配畫框前）＋離地高 z |
| `radius` | `[[s, 半寬, 半高]…]` | 沿中軸 s（0 吻端～1 尾尖）的截面；兩端寫 0 收尖 |
| `belly` | 1 | 腹側半高倍數（>1 腹鼓） |
| `view` | `{ elev, light:[x,y,z], fit:[x0,y0,x1,y1] }` | 俯角（度）、光向、適配畫框 |
| `tone` | `{ skin, stripe, amb, spec, hl0, hl1 }` | 明度；**stripe 比 skin 小＝花紋刻深**（pattern 的 dark 也照它） |
| `palette` | `{ 鍵: 色 }` | 色與不透明度（`xxxA`）。模組用到的鍵都要有 |
| `seams` | `{ neck, tail, under, over }` | 切成 head／body／tail 三個單元；沒寫＝一個 body |
| `layers`／`stack`／`follow`／`pivots` | 預設 shadow／tail／body／head／eyes／lids | 鳥要 `wing`、`branch` 層就自己寫全 |
| `limbs` | `[{ name, side, at, root, joints, prof, toes? }]` | 核心四肢（管）。蛙類用 frog 模組 |
| `eye` | `{ s, theta, r, protrude, up, dome, pupil?, ring? }` | 沒寫＝無眼 |
| `eye.far` | 不寫／`"hide"`／`"clip"` | **新**。不寫＝兩眼都畫在最上面（**正面朝人的臉要兩眼都看得到就是不寫**）；hide＝不畫 th 正那隻（「遠側」＝th 正，見「th 與 sweep 的方向」）；clip＝那隻只留**伸出頭外形**的部分（蛙蟾頭頂的眼丘，閉眼也跟著閉）——兩眼都在臉正面時那隻整顆在外形裡，會整顆不見（moos 畫師 m1a／m1b 踩過） |
| `eye.glow` | `{ fill:"eyeGlow", r:2.4, alpha:0.7 }` | **新**。燈一樣的眼（柔光暈），調色盤要有 eyeGlow |
| `eye.ring` | `{ w, fill:"eyeRing", alpha? }` | 眼圈 |
| `wet` | 1；數字或 `{ "*":…, 單元名／kind:… }` | 濕亮（0 啞光） |
| `stipple` | 1；數字或 `{ "*":…, "main":…, 單元名:… }` | **新**。點刻多寡（只調皮膚，花紋裡的不動）；光滑皮膚 0.3～0.5 |
| `zones` | `[{ fill, alpha?, th, s?, soft:5, round?, signed?, units?, onlyIn?, tone? }]` | 底色分區。**新** `tone`：1.15＝淺一點（排線疏、點刻少），0.85＝深 |
| `stripes` | 蠑螈的赤紋 | 沒寫、調色盤也沒有 stripe 鍵＝不出赤紋層（**新**：不用再寫空的 stripe 鍵） |
| `mouth`、`gular`、`nostril`、`parotoid`、`costal`、`warts`、`pores`、`tailRings`、`crown` | 照 molch2／molch3 | 兩棲專用的細節，有寫才畫 |
| `gilt`、`shinies`、`forms` | 照 nacht2 | 描金漸層、異色（#moon／#gold／#blue）、形態（#form-鍵）。#gold 的 `body:"url(#goldBody)"` 要原稿**自己帶** `goldBody` 色標表（照 nacht2 抄），沒帶就停下 |
| 調色盤 `leaf`、`gild`、`glow`、`hammer` | 旗標 | **保留鍵**（核心當開關讀，值會被轉成是／否）：`leaf`＝金箔異色的箔縫、`gild`＝描金、`glow`＝熔金、`hammer`＝錘紋。**葉子的顏色別叫 leaf**（寫成 `leafC`、`foliage`…），不然顏色沒了、還開了箔縫 |
| `layers`／`follow`（沒有 seams 時） | 要自己寫 | 沒有 seams＝主幹一整個單元在 body 層，預設的 layers 裡 tail／head 兩層是空的、眼睛預設跟 head 動：**要寫** `"layers":["shadow","body","eyes","lids"]`、`"follow":{"eyes":"body","lids":"body"}`（mondspinner1、moos1 照這樣） |
| `parts` | `[{ use, …, onlyIn?, wet?, shadow?, silhouette?, stipple?, inner? }]` | 掛模組；這幾個共用開關寫在那一項＝整個模組都照它 |
| `caps` | 不寫／`true` | **三、8 新**。直立管的端面：整圈看得到的截面不取輪廓點，端頭沿外形補齊（不再裂成 V）；平切的端面畫成橢圓。整隻的管（主幹、四肢、模組的管）都開；模組的管也可以自己寫 `new ctx.Tube({…, cap:true})`。見下面「直立的身體」 |
| `limbs[].before`／`after` | 單元名 | **三、8 新**。這條腿（連趾）搬到那個單元前／後畫，**也搬進那個單元的層**（補件 12-08：有 seams 時腹在 tail 層、腿在 body 層，只換次序蓋不過層的疊放）。六足有 seams 時，遠側腿寫 `"before":"tail"`＝畫在腹後面（代價：跟著 tail 層的樞軸動）。也可以寫部位模組的單元名（`elytra`、`larvaHead`…）：甲蟲近側腿寫 `"after":"elytra"` 壓在殼緣上。圖 `補件_2000/六足seams_變體.png` |
| `palette.inkLine` | 色 | **三、8 新**。刻線墨色（排線、外框、眼、投影線），`shinies`／`forms` 可以各自改（例：#blue 給深鈷）。不叫 `ink`：elster、戴勝的調色盤已經有 `ink`（黑羽）。regal 只認預設墨色，寫了 inkLine 的那套金線套不上 |

單元（模組回的）可以多寫的新欄位：
- `inner:true`：身體裡的東西。不墊紙底、不擋身體排線、預設不投影不進剪影。
- `layer:"eyes"`／`"lids"`：畫在眼睛上面。lids 層的不進銅版、速寫、剪影、投影。
- `stipple`：數字。
- 模組登記線法：`ctx.kind(名, 設定, { shared:true })` 可以多個模組共用同一個名字。
- 外物的線法寫 `hammer:false`，#gold 時不被錘成金屬。

### B. 模組

**beak**（喙）`{ "use":"beak", at:0.02, len:80, width:12, depth:14, gape:7, pitch:-4, drop, hook:0.05, lower, fill:"beak", alpha:"beakA", pale?, mouth?, layer:"head", after:"head" }`
- `shape`：`cone`（預設）／`needle`／`wide`／`hook`（hook 預設 0.3）／`slender`（curve 預設 16）。
- `curve`：度。
- `flange`：`{ fill, w, alpha? }`，嘴角嫩黃。
- `tip`：`{ fill, s:0.7, soft? }`，喙尖換色。
- `oneEye` 只留給 nacht2；新原稿用 `eye.far:"hide"`。
- 圖：`beak_變體.png`。

**feather**（羽）
- `what:"tail"`：`at:0.93, up:0.25, n:6, len:300, w:16, droop:0, spread:16, roll:40, round:0.1, bend:0.012, fill:"tailF", alpha:"tailFA", fringe?, barbs?, rachis:1.5, coverts?, under?`
  - **新** `fork`：0～2，叉尾。
  - **新** `tips`：`{ fill, len:0.18 }`，尾端換色。
  - **新** `spots`：`{ at:0.85, r:7, fill, core?:{ r, fill } }`，圓點與眼斑。
- `what:"tract"`：體羽覆瓦，`s, th, rows, cols, len, w, lift, fill, alpha, barbs, rachis, layer, after`。
- **新** `what:"crest"`：`at:0.06, th:0, n:7, len:60, w:7, pose:"up"|"back"|"fan"|"plumes", spread, lean, span:0.06, fill:"crest", alpha:"crestA", tips?:{ fill, len:0.2 }, layer:"head", after:"head"`。
- **新** `what:"fluff"`：`s:[0.02,0.9], n:40, len:14, w:6, back:35, edges:"both"|"top"|"bottom", fill:"body", alpha:"bodyA"`，絨毛輪廓。
- 圖：`feather_變體.png`。

**wing**（翅）
- 收攏（預設）：`at:0.34, th:-0.62, len:300, depth:130, droop, tilt:16, wrap:0.4, out:4, before:"head", layer:"wing"`。
  - 各排 `primaries／secondaries／tertials／greater／median／lesser／alula／scapulars`：`{ n, len, w, fill, alpha?, fringe? }`，寫 false 不畫。
  - **新** `primaries.reach`：1，尖長翅寫 1.4～1.5。
  - **新** `primaries.fan`：度，翅尖散開。
  - **新** `primaries.shape`。
- **新** `pose:"spread"`：`len:400, raise:25`（照天算，0 直舉、90 平伸）`, hand:30, arm:0.4, tilt:10, primLen:0.5, secLen:0.3`。
  - `base`：翅膜，預設畫，可寫 false 或 `{ fill, alpha }`。
  - `far`：`{ scale:0.85, fill?, alpha?, layer:"body", before:"body" }`，遠側翅畫在身體後。
  - 各排寫 n、w、fill（預設片數、寬比收攏翅多）。
- **新** `pose:"blur"`：`raise:10, sweep:34, copies:4, alpha:"blurA"`，調色盤 blurA 0.2～0.35。
- 圖：`wing_變體.png`。張開的翅片數多，注意 1600 KB。

**pattern**（花紋）
- `line`、`patches`：照舊，見檔頭。`line.pts` 的 `[s, 中心角, 半寬]`：**中心角與半寬都是弧度**（截面角），不是世界單位。
- **新** `bands`：`{ at:[[s0,s1]…] 或 {from,to,n,width}, th:[0,π], fill?, dark?, soft:3 }`。
- **新** `spots`：`{ pts:[[s,th,r]…] 或 row:{from,to,n,r}, fill?, dark? }`。
- **新** `streaks`：`{ n:30, seed, s, th, len:[0.03,0.08], w:2, dark:0.8 }`，只刻線。
- **新** `rings`：`{ at:[s,th], r:[…大到小], fills:[…], dark, lw:1.4 }`。
- **新** `gradient`：`{ s, th, fills:[…], soft:14, signed }`。
- **新** `scales`：`{ s, th, size:18, depth:2 }`，size 不要小於 15。
- `fill`＝上色，每塊約 5 KB；`dark`＝只刻線，不加大小。dark 的方向照 tone.stripe。
- **淺色斑**（分區、spots、dome 白點都一樣）：分區是乘在紙上的底色，最淺只到紙色，排線照刻，淺斑在灰身上會被排線吃掉。繞法：那塊寫 `tone` 1.6～1.8（排線退掉）；比紙還白的小點用 grains 的 fill（畫在排線上面）。圖 `補件_2000/grains_補件_變體.png`。
- 圖：`pattern_變體.png`。

**fin**（鰭，**新**）共用：`fill:"fin", alpha:"finA", rays:{ step:4, W:0.8, angle? }, wet:0.6, layer／after／before, name`。
- `type:"crest"`：`from:0.6, to:0.95, th:0, height:40`（或 `[[q,高]…]`）`, lean:60, edge:"smooth"|"scallop"|"spiky", teeth:6, depth:0.35, toothLean, curl, seg`。
- `type:"paired"`：`at:0.3, th:2.0, side:"both", len:46, w:20, back:40, down:30`。
- `type:"caudal"`：`len:70, w:46, fork:0, spread:28`。
- 圖：`fin_變體.png`。

**appendage**（附肢，**新**）
- `type:"feeler"`：`at:0.05, th:0.8`（或 `root:[X,Y,z]`）`, side:"both", joints:[[往前,往外,往上]…], r:2.4, tip:0.35, wave:0, waves:2, knob?:{ r, fill:"eyeDot" }, fill:"feeler", wet:0.5`。
- `type:"gill"`：`at, th, n:3, len:42, w:7, spread:60, lift:25, back:35, bend:0.12, step:2.2, rachis:1.6, fill:"gill", wet:0.3`。
- 圖：`appendage_變體.png`。

**glass**（透明身體裡的東西，**新**，全部是 inner 單元）
- `gut`：`{ at:0.45, th:-2.2, k:0.45, turns:2.5, r:22, w:3.2, fill:"gut" }`。
- `bubbles`：`{ n:9, seed:3, s:[0.25,0.8], th:[-1.2,1.2], k, r:[2,6], fill:"bubble" }`。
- `bits`：`{ n:2, seed:5, len:[18,30], w:1.2, fill:"straw" }`。
- 身體本身的透明用原稿調：bodyA 0.4～0.55、`stipple` 低、`wet` 高。
- 圖：`glass_變體.png`。

**frog**（蛙）`limbs`、`digits`、`farEye`、`ao`、`sac` 照舊，見檔頭。
- **新** `segs[].bulge`：`[位置, 鼓多少, 寬:0.25]`，可多個。
- **新** `segs[].prof`：`[[位置, 倍數]…]`。
- **新** `sac.outw`：預設 `[0.6, 2.8]`。
- **新** `sac.ink`：預設 1。
- **新** `sac.gleam`：0～1，另可給 gleamA。
- 圖：`frog_變體.png`。

**perch**（棲枝）照舊，見檔頭。

### C. 直立的身體（三、8 實測，flora 的莖、小人形、樹幹、菌、鈴花）

- 實測（`接力單_附件/三8_1208/核心/_試稿/c1/`）：直立的管，**頂端往遠處仰**最乾淨（俯角 16 時 20～90° 都好、48 時 76° 內好）；**往畫面旁邊斜**在俯角 48 時 40～90° 頂端有缺口；**往看的人斜**裂成大 V。
- 所以：
  1. 原稿寫 `"caps": true`（一定要）。
  2. 主幹頂端往後仰 10～20°（離水平 70～80°，像 qualle1／3、waldkauz），俯角 16～24，最高 32。
  3. 端頭別正對看的人（大圓頭正對時排線在 ±π 有一道淡縫）。
  4. 世界垂直的軸怎麼寫：`spine` 的 Y 是畫面座標，要 `Y = Y0 − z·cos(俯角)` 才是直的；往後仰就讓 Y 再隨 z 少一點（世界 y 變大＝往遠處）。
- 菌帽這種「傘緣突然收進去」的形：一根管從帽頂到柄底也畫得出（radius 先大後小），俯角 ≤ 24、往後仰就乾淨；俯角高又往旁邊斜，傘緣下會缺兩個小角。
- 傘、鐘、鈴、杯當**另一個部位**（不是主幹）：模組自己造 `new ctx.Tube({…, cap:true})`。bell.mjs 綁在主幹上（傘＝主幹），不能拿來掛在莖上。
- 朝前的臉（兩眼都在正面）：照 waldkauz——主幹直立往後仰、背中線（th 0）朝鏡頭、`eye.theta` 小。
- 幼蟲一節一節：radius 每節寫兩點（細、粗），外形與明暗都出節；`tailRings` 太淡（蠑螈尾環用的）。

### D. 三、8 加的核心開關（12-08；都是有寫才開，沒寫逐位不變）

| 欄位 | 寫法／預設 | 說明 |
|---|---|---|
| 扁片 `res` | 數字；預設 `max(6, min(20, 長/4))` | 扁片沿羽軸取幾段。花瓣 14、花盤 24、小片 8～12 |
| 扁片 `marks[]` | `{ s:[s0,s1], v:[-1,1], fill, soft, round? }`（三、8 核心已有） | 片上一塊換色 |
| 　`c`＋`r` | `c:[s, o]`、`r:數字或[沿羽軸, 橫]`（世界單位） | 世界大小的圓／橢圓，跟片寬無關（眼紋、翅根暗暈、籽） |
| 　`grad` | `[[offset, 鍵, 不透明?]…]` | 放射漸層（round 或 c 的 mark） |
| 　`rings`／`ringW` | `[1, 0.7, 0.4]`／0.8 | 墨線同心圈（彩稿、銅版都有） |
| 　`knock`／`knockR` | `true`／半徑倍數 | 這塊裡面的羽枝、翅脈挖掉（眼紋上不畫脈） |
| 　`over` | `true` | 疊在片的排線上面（光尾） |
| 扁片 `dots` | `{ n, r:[r0,r1], bias?:0（往根部密）, ink?:false }` | ink＝墨點（彩稿、銅版都有：鱗粉）；不畫在 knock 裡 |
| 扁片 `veins` | `{ n, root:[s,v], to:[s0,s1], bend:0.3, fork:0.72, forkEvery?, W:1.05, reach? }` | 彎翅脈（二次曲線），到 fork 處分叉，遇 knock 斷開 |
| `hatch` | `{ "<單元名或 kind>": { ring?:{ h, W, d:[d0,d1], gam, rim:[r0,r1], rimW }, long?: false\|{…}, diag?: … } }` | 覆寫那一種線法的排線。rim＝邊密中空（玻璃器版畫）；false＝那層不畫 |
| `clear` | `{ "<單元名、kind 或 *>": 0～1 }`，單元也可自帶 | 紙底淡掉多少（1＝透明殼）。clear 的單元不擋先畫的、銅版不塗白、不上紙紋 |
| `shadowTint` | `{ fill, alpha:0.24, lines:0.75, lineFill? }` | 投影換色（琥珀、玻璃投淡金影）；只改彩稿投影層 |
| `lumen` | 一個或一串光源，見 `lumen.mjs` 檔頭 | 向量暈光（社長挑甲）。layers 與 stack 要有 `halo`、`bloom`，follow 寫跟哪層動 |
| `grains`（pattern 加進來） | 見 pattern 10 | 主幹貼面顆粒：墨點或提白點 |

- regal 丙＋lumen：halo 層四套光色一樣時，build 不寫異色標記；regal 注入流金規則時會補上 `<g id="moon"/>`…（補件 12-08）。光的異色照原稿 shinies 的 `lumen`／`lumenCore`，沒寫沿用原色。
- 線法的 `stipple` 是**點距**（越小越密、檔案越大）：館內 3～3.6。寫 0.6 一隻會到 10 MB（三、8 踩過）。
- 鈍頭正對看的人（水滴前端、蛹頭）出黑刺：原稿寫 `"caps": true`，不用改核心。

### E. 三、8 加的模組（12-08）

細節以各檔檔頭為準；這裡是一行速查。變體圖都在 `接力單_附件/三8_1208/共用部位/`，試稿在同夾 `_試稿/<模組>/`。

| 模組 | 做什麼 | 主要參數 | 大小（實測，除非寫推算） |
|---|---|---|---|
| `tuft` | 毛、苔、垂絲、鬃（社長挑丙 strand） | `s, th, roots?, up, sweep, n, per, len, r, curl, droop, spread, fills, leafP, body:"flat"\|"tube"` | 一根的錢**跟長度走**（補件 12-08 實測，moos1 含三套異色、無小葉，136 根相減）：flat len 60 約 3.2 KB、len 100 約 4.2 KB（len 50 的苔約 2.2 KB）；**tube len 60 約 12.8 KB、len 100 約 18 KB**（原寫 6.5 KB 偏低；r 1.8 對 0.95 只差 2%）。moos1 改 tube、根數照 R2 丙（22×3＋小葉）：len 100 1,772 KB、len 60 1,605 KB，**都超 1600**（flat 定稿 1,424 KB）。獅鬃 150 根 flat 約 500～600 KB（推算）。毛長在身體正面看不太出來，長在外形邊上才讀得到。並排圖 `補件_2000/tuft_tube_並排402.png` |
| `plant` | 莖、寬葉、窄葉、羽狀葉、扇葉、鱗莖、花苞 | `stems[], leaves[{type}], bulbs[]`；`pts` 或 `from` | 莖＋寬葉×2 +127 KB；羽狀＋扇＋窄葉×2＋花苞 +445 KB |
| `bloom` | 花瓣圈、花盤＋籽螺旋、萼片、雄蕊 | `items[{ at, face, petals, disc, sepals, stamens }]` | 三朵 +406 KB；向日葵約 250 KB |
| `branch` | 鹿角、樹枝、根鬚，末端小葉／芽 | `root\|on, dir, len, r, depth, fork, angle, shrink, thin, bend, droop, twist, side, max, tips` | 一根管約 8～15 KB |
| `dome` | 菌帽、鈴花、杯、半球殼，帶柄、白點、色帶 | `items[{ at\|on, axis, lean, shape, h, r, flare, stem, spots, bands }]` | 六個殼含柄約 +210 KB |
| `scale` | 松果鱗、栗刺、樺皮、音梳 | `shape, s, th, rows, per, len?, w?, lift, jitter, taper, rimFill` | 松果 41 片 +103 KB、栗刺 81 根 +92 KB、音梳 8 片 +26 KB |
| `larva` | 節溝、頭殼、背甲板、腹足、尾角（身體仍是主幹）；補件：胸足、趾鉤、硬頭殼、流金 | `segs, head{shell, ocelli, mouth}, plates{mode}, legs, prolegs{hooks}, horn, gildFlow` | 節溝 0 KB；毛蟲整隻 300 KB、螢幼 370 KB；頭殼＋大顎＋胸足 3＋腹足 5（趾鉤）約 +42 KB（mondspinner1 實測）。**開描金要寫 `gildFlow:true`**，不然每節鼓起的亮處各冒一塊橘金斑。胸足用 `legs`，別掛兩次 larva（單元名撞、節溝畫兩次）。起手 `lv_a.json` 的調色盤寫的是 `skin`，**沒作用**（身體色鍵是 `body`）。圖 `補件_2000/larva_補件_變體.png` |
| `elytra` | 翅鞘殼：縫、縱溝、刻點、殼緣、放射金紋、圓斑 | `s, grow, lift, tip, shoulder, suture, grooves, pits, rim, rays, spots, gilt` | 整隻含身體 540 KB 起；放射紋一道約 50 KB |
| `insectwing` | 蛾蝶翅（lepi）、膜翅（membrane），攤開／屋脊／翅芽（社長挑丙） | `mode, pose, fore{at, ang, len, w, th, eye, bars}, hind, sides, scale, dihedral, margin, velvet, veins, dust` | 孔雀蛺蝶 431 KB、屋脊 440 KB、膜翅 325 KB、翅芽 312 KB（整隻） |
| `glow` | 發光節、圓光、光尾、星塵（包 lumen，社長挑甲） | `type: segment\|point\|trail\|dust` | 一個光源 2～6 KB；光尾約 6 KB |
| `pattern` 9 `eyes` | 主幹上幾枚同心眼紋＋亮點 | `[{ at, r, fills, dark, glint }]` | 一圈一塊分區約 5 KB |
| `pattern` 10 `grains` | 主幹貼面顆粒（砂糖、粗皮、銀點） | `{ n, s, th, r, seed, light?, fill?, op? }` | 一點約 30 bytes。`light` 點顏色固定 sheen、不透明度 0.7×wet、半徑最大 1.3：wet 低就看不到。**銀白細點寫 `fill`／`op`**（補件）：自己顏色、不綁 wet、半徑照 r、畫在排線上面、裁在外形裡（不溢出），例 `{ n:900, r:[0.7,1.3], fill:"sheen", op:0.85 }` |

`glass`、`appendage` 照借（三、7 的），三、8 沒改。`scarab`、`mandible`、`lacewing` 是專屬，留給那幾條線的畫師。

變體圖都在 `接力單_附件/三7_1208/共用部位/`，試稿原稿在同夾 `_試稿/<模組>/`，可以 extends 拿去改。

### F. 三、9 加的（12-08；都是有寫才開，沒寫逐位不變）

紀錄 `接力單_附件/三9_1208/共用部位/紀錄.md`，缺口表 `缺口表_三9.md`，變體圖 `ear_變體.png`、`star_變體.png`、`box_變體.png`（同夾），試稿 `_試稿/<模組>/`。

**核心三件**（build.mjs，提交 `55dd735`）

| 欄位 | 寫法／預設 | 說明 |
|---|---|---|
| `square` | `{ "p":12, "roll":32 }`（roll 是度） | 主幹方截面：p＝超橢圓指數（2＝橢圓、7～12＝圓角方塊）；roll＝截面繞中軸轉（30 上下＝看得到正面＋一個側面＋頂）。模組的管寫 `new ctx.Tube({…, sq:p, roll:弧度})`。直立方塊照 C 寫 `caps:true`。梯形＝radius 表上下不等寬（主幹）或 box 的 `w`／`d` 寫 [底, 頂] |
| `grainBlot` | 數字，沒寫＝1 | 紙紋大斑的濃淡倍數。白、淺色身體（方糖、獨角獸、霜狼、羽毛筆、雪梟）上大斑像髒，寫 0.25；0＝不要 |
| 單元 `grain:false` | 單元或 kind 寫 | 那個單元不上紙紋（鏡面、金屬件、玻璃）。照畫的次序：後畫、有紙紋的單元照樣有。R8 鏡丙原本靠另放一層＋`clear:0.001` 繞，之後可以直接寫在鏡的單元上（未在鏡上試） |
| `view.light` | `[x, y, z]`；預設 `[-0.5, 0.45, 0.75]` | **卡上原本缺**（對過 build.mjs：看的方向 `V=[0,−cos 俯角, sin 俯角]` 朝看的人）：x 正＝畫面右，**y 正＝遠側**（離看的人遠），z 正＝上。預設光從遠側來（給俯角 48 看背的蠑螈）；**側面看的四足獸寫 `[-0.55, -0.4, 0.73]`**（R4 實測：預設光下黑貓整面背光成剪影） |

**模組**

| 模組 | 做什麼 | 主要參數 | 大小 |
|---|---|---|---|
| `ear` | 四足獸的耳（扁錐管，前後寬、左右薄；R4 katze_ear 搬來） | `side:"near"\|"far", at, th, h, w, t, lean:[前, 外], sink:6～10, tip:0.16（尖）～0.45（圓）, behind, zones, bead{ r, fill, drop }` | 一隻約 12～18 KB（推算） |
| `star` | 主幹表面的星點三段大小、星屑、星座連線、亮星（十字芒＋可選暈光） | `field{ n, s, th, r, mix }`、`dust{ n, r }`、`lines{ pts:[[[s,th]…]…], gap:3, r:0.7, ends }`、`bright{ pts:[[s,th,r]…], spark, halo }`；四樣都可寫 `ring{ fill:"edge", op:0.5, w:0.6 }` 墨圈墊底 | 推算：一群約 0.1 KB＋每點 30 B；定點的每顆（亮星、連線每點）約 0.15 KB；十字芒每顆約 2 KB；暈光 2～6 KB。實測：fuchs1 尾尖換成 star（field 80＋bright 2＋ring）約 +10 KB |
| `box` | 硬面方塊／梯形（另造一塊，或 `main:true` 只給方截面主幹撒晶面） | `at\|on{ s, th, sink:0～2 }, axis, h, w, d（[底, 頂]＝梯形）, p, roll, round, kind:"box", hammer, facets{ n, top, size, tilt, seed, outw }` | 晶面每片約 1.3 KB（實測：R3 丙 440 片 +557 KB；片多了 402 寬也看不出，只是變胖）；另造一塊方管沒單獨量 |

- star 借核心 grains：**點只畫在主幹上**（耳、tuft、模組的管上沒有）；th 帶號（見「th 與 sweep 的方向」）；淺色底上的星要寫 `ring`，不然讀不出來（fuchs1 尾尖實測）。halo 要原稿 layers 有 `halo`、`bloom`，follow 也寫。
- box 的線法 kind 是 `box`，排線要三面三種就寫原稿 `"hatch":{ "box":{…} }`（主幹方塊寫 `main`），R3 丙的值在 box 檔頭。on 掛在主幹上是整塊畫在主幹之後，埋進去的那截看得到，所以 sink 0～2。

**四足獸的頭**（fuchs1 驗證，原稿 `scripts/bailing/kupfer/fuchs1.json`，R4 心得）

- 頭＝一顆球＋一小段吻，**不是蠑螈的楔形**：半徑在離鼻尖約 0.06×L 就長到頭的全高（半寬 32～36），吻端 5 收到 0；狐的吻長一倍、慢慢收尖，改前五點就好。頸縫前半徑略收（29→25）。
- 半徑表用絕對長度想、照 build 印的 L 換算成 s：改中軸長度時頭身比例才不跑。
- 眼：s≈0.05、theta 0.95、r 7.5、protrude 0.25、`far:"hide"`、`pupil:"v"`（貓狐直縫；犬寫 round）；眼離鼻尖約頭長的 40%。
- 光 `view.light [-0.55,-0.4,0.73]`、俯角 20。
- 鼻頭＝s 0～0.01 的深色分區（`units:["head"]`）；喉白＝th 1.9～π 分區 `tone` 1.2；嘴裂＝核心 `mouth`、鼻孔＝`nostril`。
- 耳用 `ear`（近耳 `behind:true`）。腿＝核心 limbs，根內縮 0.2～0.25 倍半寬（不然 `caps:true` 在腿頂畫出圓盤）。
- 蓬尾＝尾段半徑鼓到 29＋`feather fluff`（w 3.2、step 2.2、back 60；w 7 會像葉子／鱗片）。毛向短筆用 `tuft`（**一律 body:"flat"**，窗 5 12-08 定）。
- 還沒有的：鬍鬚（可試 appendage feeler 細管，貴）、身體毛感（現在是光滑管＋邊上的 fluff）、坐姿。

**社長 12-08 挑的四項做法**（原話「丙甲丙丙」）

| 項 | 挑 | 怎麼用 |
|---|---|---|
| 硬物 | 丙 線刻＋晶面 | 主幹 `square`＋`caps:true`＋`grainBlot:0.25`＋`hatch.main` R3 丙值＋`box{ main:true, facets }`；另一塊硬件用 `box`。起手 `接力單_附件/三9_1208/樣張/R3/丙/原稿_丙.json`（把 `zucker_facets` 換成 `{ "use":"box", "main":true, "facets":{ n:320, top:120, size:[3.5,8], tilt:50, seed:3, outw:[0.4,0.7] } }`，跟樣張逐位相同；那份在 `_試稿/box/丙_box.json`） |
| 全黑 | 甲 排線刻黑 | 純參數：`palette` body `#535764`／bodyA 0.9／shade `#22232c`／edge `#15161c`；`tone{ skin:0.62, stripe:0.62, amb:0.08, spec:14, hl0:0.4, hl1:0.75 }`；`wet` 0.2；`stipple` 0.8；側光 `[-0.55,-0.4,0.73]`、俯角 20。起手 `樣張/R4/原稿/cat_甲.json`（耳的 use 換成 `ear`）。毛病：402 寬像深灰的貓，調更深就變剪影 |
| 金片羽 | 丙 薄箔透光 | **專屬，不是共用**：丟棄分支 `工作樹/r9r8` `07bbb63` 的 `parts/goldhahn.mjs`（style 丙：clear 0.72、thinA 0.7、片緣 over 亮邊、veins 錘皺、wet 0.55）。goldhahn 的畫師把它搬進自己的線（紀錄 `樣張/R8/紀錄.md`） |
| 孔雀鏡 | 丙 映天光 | **專屬**：`工作樹/r9r8m` `30cc1ce` 的 `spiegelpfau_train.mjs`＋`樣張/R8鏡/原稿/丙.json`。鏡改寫單元 `grain:false` 應該就不用另放 mirror 層＋clear 繞（**未試**：核心那件在 `_試稿/core/` 只試過測試片；紀錄 `樣張/R8鏡/紀錄.md`） |

