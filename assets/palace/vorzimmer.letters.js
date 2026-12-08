// 宮殿穿堂 二、5：前廳的信插（#/saved/list，收進來的文章）近看。施工 C，12-08。
// 社長 11-30「我房間每個點進去的子畫面都要重新設計 也要是流暢查看」；12-08 規格卡：照郵票冊頁那樣畫出來、明暗跟著時段但字一直讀得清
// （共同底子/子畫面規格.md）。樣子是編輯部自訂，跟前廳牆上那一個對得上（共同底子/blender/palace/rooms/vorzimmer.py letter_rack）：
// 紅花緞嵌板（白灰泥、金邊框著）上掛一座櫻桃木信插，弓形頂、鍍金細邊、頂上一顆鍍金小頂飾；前面低低的插袋，上面一排鍍金小欄杆。
// - 收進來的每一篇是一張剪報，插在信插上：剪報的上緣塞在一條鍍金橫桿後面（房間那座的橫桿），一張一條，最後收的在最上面。
//   剪報上印欄名、日期（讀過的旁邊一個紅鉛筆勾）、標題、dek、更正、縮圖（照舊頁的欄位與字）；點一張開文章。
// - 信插最下面是插袋，正面的銅牌刻「收進來的・N 篇」。張數少時整座信插（弓形頂、剪報、插袋）掛在嵌板中間；張數多時插袋黏在畫面下緣
//   （sticky，播放列那條線上面），剪報往上捲時從插袋後面抽上來、往下捲時沉進去，捲到底插袋回到最後一張下面。整座信插上下捲（捲動的那塊自己設 touch-action: pan-y，上下滑歸捲動，
//   不是往上滑返回；捲不動時——0、1 篇——照 subview 往上滑返回）。
// - 0 篇：插袋上插一張空白小卡，寫舊頁那一句與「或者先隨手翻一篇 →」。
// - 點一篇進文章、再退回：回到剛剛捲到的地方（route() 的 places 記的是 window 的捲動，這頁是內捲，所以自己記；只在文章之間走時留著，
//   去別處就清掉——從前廳推近進來照舊在最上面）。回房間（返回鍵、往上滑）時 subview 把整頁搬到 body 底下的那一層，搬了內捲會歸零，
//   在 onLeave 記下、下一個 microtask 補回去（引擎拉回的那幾格看到的是點下去那一刻的樣子）。
// - 縮圖：只有第一屏的先帶 src（subview 的幕等 root 裡帶 src 的圖 decode，最多 600 ms：一百張全帶會每次等滿），其餘到了以後、捲近才補；
//   decode 完才淡入（只動 opacity）。框是固定大小，圖晚到不改高度。
// 全部畫出來（DOM／CSS／SVG），沒有新的圖檔：櫻桃木、白灰泥是 assets/shelf/ 現成的小圖（CC0）。只動 transform 與 opacity；不用 filter、
// blend mode、keydown。class 一律 pl-vorzimmer-lt-，SVG id 一律 vorzimmer-lt-；沒有新的儲存鍵（收藏照舊 rm.saved，讀過照舊 rm.read，由 app.js 算好傳進來）。
// 明暗：mountSub 寫在 root 的 --sv-dark（牆、木頭、插袋暗下來，像只剩檯燈）與 --sv-warm（剪報的紙變暖），字的顏色不變。
// 樣式由這支注入一次（同 shelf.js、records.js），不另開 css 檔。
// 介面：vorzimmerLetters(main, { rows, site }) → cleanup。rows 照 app.js savedRows() 的順序（最後收的在前），每筆
//   { href, col, date, read, title, dek, corr, thumb }（date 是排好的字，corr 是更正那一句或 ""，thumb 是縮圖網址或 ""）。
// 數字（第一屏 6 張、捲近 900 px：LETTERS；插袋 60 px、剪報寬 84～93%、歪 ±0.8°）都是編輯部自訂。
import { esc } from "../util.js";
import { mountSub } from "./subview.js";

const L = "pl-vorzimmer-lt";
// 編輯部自訂的數字（verify_room 第 9 項把 assets/palace/vorzimmer.*.js 當索引檔讀：這一塊照 JSON 寫，讀得懂；沒有裁圖、沒有 box）
export const LETTERS = {"first": 6, "near": 900};
const FIRST = LETTERS.first, NEAR = LETTERS.near;
const BACK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="rgba(30,8,4,.6)" stroke-width="3.6"/><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6"/></svg>`;
const GOLD = "linear-gradient(180deg, #fff0b6 0%, #e3bb62 26%, #a5742a 55%, #e7c46c 80%, #8a5a1c 100%)";
const GOLD_H = "linear-gradient(90deg, #8a5a1c, #e7c46c 18%, #fff0b6 34%, #c99a3c 52%, #f3d78e 72%, #a5742a 90%, #7a5418)";
const CHERRY = "linear-gradient(90deg, rgba(40, 10, 4, .55), rgba(120, 44, 24, .16) 12%, rgba(140, 56, 30, .1) 50%, rgba(120, 44, 24, .16) 88%, rgba(40, 10, 4, .55)), url(assets/shelf/cherry_v.jpg) 0 0 / 320px auto, #3a160c";
// 紅花緞：S 形格線（ogee）與小棕櫚花，同色深淺（深酒紅上亮一階、暗一階）
const DAMASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='56' height='84' viewBox='0 0 56 84'><g fill='none' stroke='#93303d' stroke-width='1.1' opacity='.55'><path d='M0 0C0 20 28 22 28 42S56 64 56 84'/><path d='M56 0C56 20 28 22 28 42S0 64 0 84'/></g><g fill='#8c2a37' opacity='.6'><path id='p' d='M0 30C3 35 4 38 0 46C-4 38-3 35 0 30ZM0 44C5 41 9 43 8 48C6 46 3 45 0 46C-3 45-6 46-8 48C-9 43-5 41 0 44Z'/><use href='%23p' x='56'/><use href='%23p' x='28' y='-42'/><use href='%23p' x='28' y='42'/></g><g fill='none' stroke='%23b0505c' stroke-width='.6' opacity='.35'><path d='M0 1C0 20 28 23 28 43S56 65 56 85'/></g></svg>`).replace(/%2523/g, "%23")}")`;
// 讀過：紅鉛筆的勾（劃線本同一支筆）
const TICK = `<svg class="${L}-tick" viewBox="0 0 12 12" role="img" aria-label="讀過"><path d="M1.5 6.8 C3 8 3.8 9.2 4.6 10.4 C6.4 6.6 8.4 3.6 10.8 1.4" fill="none" stroke="#a8342c" stroke-width="1.4" stroke-linecap="round"/></svg>`;
// 弓形頂上的鍍金小頂飾（房間那座是車床旋出來的小瓶形）
const FINIAL = `<svg class="${L}-finial" viewBox="0 0 24 30" aria-hidden="true"><defs><linearGradient id="vorzimmer-lt-gilt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5418"/><stop offset=".35" stop-color="#f3d98a"/><stop offset=".55" stop-color="#fff3c4"/><stop offset=".8" stop-color="#b98a33"/><stop offset="1" stop-color="#6e4c16"/></linearGradient></defs>
  <path d="M12 0.8C13.6 0.8 14.4 2 14.4 3.3C14.4 4.6 13.4 5.4 12.9 6.2C15.8 7.4 18 10.3 18 13.4C18 16.6 15.6 18.8 13.6 19.6L14.4 22.4C17.6 23.2 19.4 24.8 19.4 27.4L19.4 29.2L4.6 29.2L4.6 27.4C4.6 24.8 6.4 23.2 9.6 22.4L10.4 19.6C8.4 18.8 6 16.6 6 13.4C6 10.3 8.2 7.4 11.1 6.2C10.6 5.4 9.6 4.6 9.6 3.3C9.6 2 10.4 0.8 12 0.8Z" fill="url(#vorzimmer-lt-gilt)"/>
  <path d="M6.6 13.2H17.4M9.8 21.2H14.2" stroke="#6e4c16" stroke-width=".7" opacity=".7"/></svg>`;

const STYLE = `
.${L} { position: relative; overflow: hidden; outline: none; contain: strict; isolation: isolate; color: #2b1d12;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom));
  background: ${DAMASK} 0 0 / 56px 84px, radial-gradient(90% 60% at 60% 30%, #7c1c2a, #5a0f1b 90%), #64121f; }
@supports (height: 100svh) { .${L} { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.${L}), html:has(.${L}) body { background: #3a0a12; }
.${L}-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* 捲動的那塊（整座信插與後面的牆一起捲）；捲得動時才把上下滑交給瀏覽器（捲不動時照 subview 往上滑返回）*/
.${L}-scroll { position: absolute; inset: 0; z-index: 1; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: none; }
.${L}-can .${L}-scroll { touch-action: pan-y; }
.${L}-size { position: relative; display: flex; flex-direction: column; justify-content: center; box-sizing: border-box; min-height: 100%;
  padding: calc(env(safe-area-inset-top, 0px) + 26px) 0 30px; background: ${DAMASK} 0 0 / 56px 84px, linear-gradient(#6c1522, #5e101c); }
.${L} { --pocket: 60px; }
/* 時段：牆暗下來（一整層，在信插後面）*/
.${L}-size::before { content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: var(--sv-dark, 0); background: rgba(14, 3, 4, .62); }
/* 嵌板的金邊與外面的白灰泥（兩側，固定）*/
.${L}-frame { position: absolute; top: 0; bottom: 0; z-index: 3; width: 9px; pointer-events: none; background: linear-gradient(90deg, rgba(0, 0, 0, .05), rgba(0, 0, 0, 0) 60%), url(assets/shelf/white_stucco.jpg) 0 0 / 200px auto, #dcd8d2; }
.${L}-fl { left: 0; box-shadow: 1px 0 0 #b98a33, 2px 0 0 #f3d98a, 3px 0 0 #8a6220, 5px 0 4px rgba(20, 0, 4, .45); }
.${L}-fr { right: 0; box-shadow: -1px 0 0 #b98a33, -2px 0 0 #f3d98a, -3px 0 0 #8a6220, -5px 0 4px rgba(20, 0, 4, .45); }
.${L}-frame::after { content: ""; position: absolute; inset: 0; opacity: var(--sv-dark, 0); background: rgba(10, 4, 2, .7); }

/* ——— 信插：弓形頂＋背板（櫻桃木、鍍金細邊）——— */
.${L}-board { position: relative; z-index: 1; display: flex; flex-direction: column; flex: 0 0 auto; width: calc(100% - 44px); max-width: 400px; margin: 0 auto; }
.${L}-crown { position: relative; height: 44px; margin-top: 18px; border-radius: 50% 50% 0 0 / 38px 38px 0 0; background: ${CHERRY};
  box-shadow: inset 0 1px 0 rgba(255, 200, 160, .18), -3px 4px 7px rgba(20, 0, 4, .45); }
.${L}-crown::before { content: ""; position: absolute; left: 7px; right: 7px; top: 7px; bottom: -1px; border: 1.5px solid #d2a64e; border-bottom: 0; border-radius: 50% 50% 0 0 / 32px 32px 0 0; opacity: .9; }
.${L}-finial { position: absolute; left: 50%; top: -27px; width: 22px; height: 28px; margin-left: -11px; }
.${L}-back-board { position: relative; padding: 10px 0 0; background: ${CHERRY}; box-shadow: -3px 6px 9px rgba(20, 0, 4, .5); }
.${L}-back-board::before { content: ""; position: absolute; left: 7px; right: 7px; top: -1px; bottom: 0; border: 1.5px solid #d2a64e; border-top: 0; border-bottom: 0; opacity: .9; pointer-events: none; }
.${L}-back-board::after, .${L}-crown > i { content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: var(--sv-dark, 0); background: rgba(8, 2, 0, .45); border-radius: inherit; }
.${L}-list { position: relative; z-index: 1; margin: 0; padding: 0; list-style: none; }

/* ——— 一張剪報：上緣塞在鍍金橫桿後面 ——— */
.${L}-li { position: relative; padding: 0 0 14px; }
.${L}-rod { position: absolute; left: 4px; right: 4px; top: 7px; z-index: 2; height: 5px; border-radius: 3px; pointer-events: none; background: ${GOLD};
  box-shadow: 0 2px 2px rgba(30, 6, 0, .5), 0 0 0 .5px rgba(80, 50, 10, .5); }
.${L}-rod::before, .${L}-rod::after { content: ""; position: absolute; top: -2.5px; width: 10px; height: 10px; border-radius: 50%; background: radial-gradient(circle at 35% 32%, #fff3c4, #d9ae58 45%, #7a5418 90%); box-shadow: 0 1px 2px rgba(30, 6, 0, .55); }
.${L}-rod::before { left: -3px; } .${L}-rod::after { right: -3px; }
.${L}-clip { position: relative; display: block; isolation: isolate; box-sizing: border-box; width: calc(var(--w) * 1%); margin-left: calc((100% - var(--w) * 1%) / 2 + var(--dx) * 1px);
  padding: 20px 14px 14px 16px; text-decoration: none; color: #2b1d12; transform: rotate(calc(var(--r) * 1deg)); transform-origin: 50% 9px;
  background: repeating-linear-gradient(0deg, rgba(120, 96, 60, .05) 0 1px, rgba(0, 0, 0, 0) 1px 3px), linear-gradient(172deg, #f5eedd, #ece2c9 70%, #e4d7ba);
  box-shadow: inset 0 0 0 .5px rgba(120, 90, 50, .3), inset 0 -10px 14px -12px rgba(120, 84, 40, .35), -2px 3px 3px rgba(20, 2, 4, .38), -4px 9px 12px -6px rgba(20, 2, 4, .45);
  -webkit-tap-highlight-color: transparent; }
.${L}-clip::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: var(--sv-warm, 0); background: radial-gradient(120% 90% at 45% 30%, rgba(255, 196, 112, .26), rgba(255, 170, 80, .18)); }
.${L}-clip:active { transform: rotate(calc(var(--r) * 1deg)) translateY(1px); }
.${L}-m { display: flex; align-items: center; gap: 8px; padding-bottom: 6px; margin-bottom: 8px; border-bottom: 3px double rgba(110, 70, 30, .42);
  font: 500 10.5px/1.4 var(--sans); letter-spacing: .16em; white-space: nowrap; }
.${L}-k { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #7a2a1e; font-weight: 600; }
.${L}-d { flex: 0 0 auto; color: #7a6650; letter-spacing: .1em; font-variant-numeric: lining-nums tabular-nums; }
.${L}-tick { flex: 0 0 auto; width: 13px; height: 13px; margin-left: -2px; }
.${L}-row { display: flex; align-items: flex-start; gap: 12px; }
.${L}-t { flex: 1 1 auto; min-width: 0; }
.${L}-h { display: block; font: 700 17px/1.45 var(--serif); letter-spacing: .02em; color: #1f150d; }
.${L}-read .${L}-h { font-weight: 600; color: #4e3c2a; }
.${L}-dek { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; margin-top: 4px; font: 400 13.5px/1.65 var(--serif); color: #66543f; }
.${L}-corr { display: block; margin-top: 8px; padding: 6px 8px 6px 9px; border-left: 2px solid #a8342c; background: rgba(168, 52, 44, .06); font: 400 12.5px/1.65 var(--sans); color: #4e3c2a; }
.${L}-corr b { margin-right: 6px; font-size: 11px; font-weight: 700; letter-spacing: .12em; color: #a8342c; }
.${L}-th { position: relative; flex: 0 0 auto; width: 74px; height: 74px; overflow: hidden; margin-top: 2px; background: #ddd0b4; box-shadow: inset 0 0 0 1px rgba(90, 60, 30, .3); }
.${L}-th img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .3s ease-out; }
.${L}-th img.${L}-in { opacity: 1; }
.${L}-th::after { content: ""; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(60, 40, 20, .28), inset 0 0 0 3px rgba(245, 238, 221, .5); }

/* ——— 0 篇：一張空白小卡 ——— */
.${L}-card { position: relative; display: block; box-sizing: border-box; width: 82%; margin: 0 auto; padding: 26px 20px 20px; text-align: center; transform: rotate(-.6deg); transform-origin: 50% 9px;
  background: radial-gradient(90% 70% at 30% 20%, #f7f0e0, #ece1c9 70%, #e2d4b6); box-shadow: inset 0 0 0 1px rgba(120, 90, 50, .28), -2px 3px 3px rgba(20, 2, 4, .38), -4px 9px 12px -6px rgba(20, 2, 4, .45); }
.${L}-card::after { content: ""; position: absolute; inset: 6px; border: 1px solid rgba(122, 38, 30, .45); pointer-events: none; }
.${L}-card p { position: relative; z-index: 1; margin: 0; font: 400 14.5px/1.9 var(--serif); letter-spacing: .04em; color: #3a2a1a; }
.${L}-card a { display: inline-block; margin-top: 6px; padding: 6px 4px; color: #7a2a1e; font-weight: 600; text-decoration: none; border-bottom: 1px solid rgba(122, 42, 30, .45); }

/* ——— 插袋：低前板＋上面一排鍍金小欄杆＋銅牌。信插的最下面；張數多時黏在畫面下緣（sticky），剪報從它後面抽上來、沉下去。
   蓋住剪報的那一段點不到剪報（插袋自己收下點擊）——播放列那條線以下沒有點得到的剪報 ——— */
.${L}-pocket { position: sticky; bottom: 0; z-index: 3; flex: 0 0 auto; height: var(--pocket); margin-top: -14px; }
.${L}-gal { position: absolute; left: 6px; right: 6px; top: 0; height: 17px;
  background: repeating-linear-gradient(90deg, rgba(0, 0, 0, 0) 0 9px, #8a6220 9px 9.6px, #f3d98a 9.6px 11px, #b98a33 11px 12.2px, rgba(0, 0, 0, 0) 12.2px 21px); }
.${L}-gal::before { content: ""; position: absolute; left: -2px; right: -2px; top: 0; height: 3.5px; border-radius: 2px; background: ${GOLD}; box-shadow: 0 1px 1px rgba(30, 6, 0, .5); }
.${L}-front { position: absolute; left: 0; right: 0; top: 16px; bottom: 0; border-radius: 2px 2px 0 0; background: ${CHERRY};
  box-shadow: inset 0 2.5px 0 #d2a64e, inset 0 3.5px 0 rgba(255, 230, 170, .35), 0 -2px 5px rgba(20, 2, 0, .45); }
.${L}-front::after { content: ""; position: absolute; inset: 0; opacity: var(--sv-dark, 0); background: rgba(8, 2, 0, .45); border-radius: inherit; }
.${L}-plate { position: absolute; left: 50%; top: 23px; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; box-sizing: border-box; min-width: 150px; height: 31px; padding: 0 16px;
  transform: translateX(-50%); border-radius: 2px; background: var(--sc-brass-bg); color: #4a3008; text-shadow: 0 1px 0 rgba(255, 240, 200, .5), 0 -.5px 0 rgba(60, 35, 5, .4);
  box-shadow: inset 0 1px 1px rgba(255, 235, 190, .5), inset 0 -1px 1px rgba(60, 35, 5, .5), 0 1px 0 rgba(255, 230, 170, .25), 0 2px 4px rgba(20, 6, 0, .55); }
.${L}-plate::before, .${L}-plate::after { content: ""; position: absolute; top: 50%; width: 4px; height: 4px; margin-top: -2px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fbe7a6, #8a6220 70%); box-shadow: 0 0 0 .5px rgba(60, 35, 5, .6); }
.${L}-plate::before { left: 6px; } .${L}-plate::after { right: 6px; }
.${L}-plate i { display: block; font: 600 8px/1 var(--sc-caps); font-style: normal; letter-spacing: .32em; padding-left: .32em; white-space: nowrap; }
.${L}-plate b { display: block; font: 700 12px/1 var(--serif); letter-spacing: .2em; padding-left: .2em; white-space: nowrap; }
.${L}-back { z-index: 6; color: #e8c470; }
/* 兩側的暗（夜裡，只在灰泥那一條與嵌板最外緣，不蓋字）*/
.${L}-vig { position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: var(--sv-dark, 0);
  background: linear-gradient(90deg, rgba(6, 1, 2, .55), rgba(6, 1, 2, 0) 22px, rgba(6, 1, 2, 0) calc(100% - 22px), rgba(6, 1, 2, .55)); }
`;
if (typeof document !== "undefined" && !document.querySelector("style[data-pl-vorzimmer-lt]")) {
  const s = document.createElement("style"); s.setAttribute("data-pl-vorzimmer-lt", ""); s.textContent = STYLE; document.head.append(s);
}

// 每張剪報自己的寬、偏、歪（照它的網址，張數變了每一張的樣子不跳）
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pose = (key) => { const h = hash(key); return { w: 84 + (h % 10), dx: ((h >>> 4) % 13) - 6, r: (((h >>> 9) % 17) - 8) / 10 }; };

// 點一篇進文章、再退回：回到剛剛捲到的地方。只在文章之間走時留著，去別處就清掉（同 shelf.js 的劃線本）
let ltKeep = null;
if (typeof addEventListener === "function") addEventListener("hashchange", () => { if (ltKeep != null && !/^#\/(a\/|saved\/list\/?$)/.test(location.hash)) ltKeep = null; });

export function vorzimmerLetters(main, { rows = [], site = "" } = {}) {
  const N = rows.length;
  const clip = (r, i) => {
    const p = pose(r.href), src = r.thumb ? esc(r.thumb) : "";
    const th = src ? `<span class="${L}-th"><img ${i < FIRST ? `src="${src}"` : `data-src="${src}"`} alt="" decoding="async" referrerpolicy="no-referrer"></span>` : "";
    const cls = `${L}-clip${r.read ? ` ${L}-read` : ""}`;
    return `<li class="${L}-li"><a class="${cls}" href="${esc(r.href)}" style="--w:${p.w};--dx:${p.dx};--r:${p.r}">`
      + `<span class="${L}-m"><span class="${L}-k">${esc(r.col)}</span><span class="${L}-d">${esc(r.date)}</span>${r.read ? TICK : ""}</span>`
      + `<span class="${L}-row"><span class="${L}-t"><b class="${L}-h">${esc(r.title)}</b>${r.dek ? `<span class="${L}-dek">${esc(r.dek)}</span>` : ""}${r.corr ? `<span class="${L}-corr"><b>更正</b>${esc(r.corr)}</span>` : ""}</span>${th}</span></a><i class="${L}-rod" aria-hidden="true"></i></li>`;
  };
  const empty = `<li class="${L}-li"><div class="${L}-card"><p>還空空的。讀到喜歡的，按右上角的星星收進來。<br><a href="#/random">或者先隨手翻一篇 →</a></p></div><i class="${L}-rod" aria-hidden="true"></i></li>`;
  main.innerHTML = `<div class="${L}" tabindex="-1" aria-label="收進來的${N ? `，${N} 篇` : ""}"><h1 class="${L}-sr">收進來的</h1>
    <div class="${L}-scroll"><div class="${L}-size"><div class="${L}-board"><div class="${L}-crown">${FINIAL}<i></i></div>
      <div class="${L}-back-board"><ol class="${L}-list">${N ? rows.map(clip).join("") : empty}</ol></div>
      <div class="${L}-pocket" aria-hidden="true"><i class="${L}-gal"></i><i class="${L}-front"></i><span class="${L}-plate"><i>Gesammelt</i><b>收進來的${N ? `・${N} 篇` : ""}</b></span></div></div></div></div>
    <i class="${L}-frame ${L}-fl" aria-hidden="true"></i><i class="${L}-frame ${L}-fr" aria-hidden="true"></i>
    <i class="${L}-vig" aria-hidden="true"></i>
    <a class="sc-back ${L}-back" data-sv-back href="#/saved" aria-label="返回">${BACK_ICON}</a></div>`;
  const root = main.querySelector(`.${L}`), sc = root.querySelector(`.${L}-scroll`);
  document.title = `收進來的｜${site}`;

  // ——— 縮圖：decode 完才淡入；沒帶 src 的捲近才補 ———
  const imgs = [...root.querySelectorAll(`.${L}-th img`)];
  const show = (im) => {
    if (im.dataset.lt) return;
    im.dataset.lt = "1";
    const on = () => { if (im.isConnected && im.getAttribute("src")) im.classList.add(`${L}-in`); };
    const go = () => (im.decode ? im.decode() : Promise.resolve()).then(on, () => { if (im.complete && im.naturalWidth) on(); });
    if (im.complete && im.naturalWidth) on(); // 已經在了（從文章退回：換頁的淡入要拍得到它，同 records.js watchImgs）
    else im.addEventListener("load", go, { once: true });
  };
  const fill = (im) => { if (!im.getAttribute("src") && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); } show(im); };
  // 從文章退回：這一屏的圖剛看過、在快取裡，不等淡入（換頁時文章的圖要縮回這一張，拍到的不能是透明的）
  const now = (im) => { fill(im); im.classList.add(`${L}-in`); };
  imgs.filter((im) => im.getAttribute("src")).forEach(show);
  // 這一屏（含上下各 NEAR）裡的：馬上補（退回來停在中間時，那幾張要在換頁的淡入拍到以前就有）
  const fillNear = () => {
    const v = sc.getBoundingClientRect(), top = v.top - NEAR, bot = v.bottom + NEAR;
    for (const im of imgs) { const r = im.getBoundingClientRect(); if (r.top < bot && r.bottom > top) now(im); }
  };
  let io = null;
  const watch = () => {
    if (io || typeof IntersectionObserver !== "function") { if (!io) imgs.forEach(fill); return; }
    io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }, { root: sc, rootMargin: `${NEAR}px 0px` });
    for (const im of imgs) if (!im.getAttribute("src")) io.observe(im);
  };

  // ——— 捲得動嗎：捲得動才把上下滑交給瀏覽器 ———
  const can = () => { const v = sc.scrollHeight > sc.clientHeight + 1; root.classList.toggle(`${L}-can`, v); return v; };
  const own = (e) => { if (can()) e.stopPropagation(); }; // 捲動的那塊：上下滑歸捲動（不是往上滑返回）；返回鍵照樣能用（同 records.js 全部唱片）
  sc.addEventListener("pointerdown", own);
  can();
  if (ltKeep != null) { sc.scrollTop = ltKeep; ltKeep = null; fillNear(); } // 從文章退回來：剛剛捲到的地方
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => can()) : null;
  ro?.observe(sc);
  let off = false;
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if (!off) can(); }, () => {});

  const stop = mountSub(root, {
    back: "#/saved",
    onArrive() { if (off) return; root.dataset.arrived = "1"; watch(); },
    onLeave({ toRoom }) {
      off = true; io?.disconnect(); ro?.disconnect(); sc.removeEventListener("pointerdown", own);
      const t = sc.scrollTop;
      if (/^#\/a\//.test(location.hash)) ltKeep = t;
      // 回房間：subview 把整頁搬到 body 底下那一層，內捲會歸零；搬好以後補回去（引擎拉回時看到的是點下去那一刻的樣子）
      if (toRoom && t) queueMicrotask(() => { sc.scrollTop = t; });
    },
  });
  return stop;
}
