// 美術館 (the owner's pick, 2026-11-19: 「先Ｂ點進去Ａ」): every 藝術 piece read hangs in a gallery with wine silk walls.
// #/museum is the salon hang — every work on one wall in gilded frames, the newest the largest, under the picture light;
// a tap on a work opens #/museum/<date>: that work alone on the wall under its light, the museum label beside it
// (artist from the picture's credit; the work's Chinese name, then its own from its topic_key, with the year; under a
// short rule its size and where it is, from the article's 資料表 — build_index.py provenance), ‹ › to the next, a tap
// on the painting opens the article. Walls, rail and floor are the bookcase's photographs (assets/shelf/, Poly Haven, CC0).
import { esc } from "./util.js";
import { museumFrame, frameCorners, FRAME_DEFS } from "./salon.js";
import { calm } from "./motion.js";
import { mountSub } from "./palace/subview.js"; // 宮殿穿堂 二、4：單件作品的子畫面（檔尾 museumWorkView）

const SMALL = new Set(["of", "the", "and", "de", "la", "las", "los", "del", "di", "da", "van", "von", "der", "le", "les"]);
// artwork:velazquez-las-meninas → Las Meninas (the first word of the key is the artist)
export const workTitle = (a) => String(a.topic_key || "").replace(/^artwork:[^-]+-?/, "").split("-").filter(Boolean).map((w, i) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(" ");
// The artist: the picture credit's first part, up to 「／」 or 「；」 (「Édouard Manet；數位影像 …」) — unless that names
// the photographer (「… 攝」, also with the source after it: 「Alvesgaspar 攝（Wikimedia Commons）」), then the key's first word.
export const artistOf = (a) => { const c = String(a.hero?.credit || "").split(/[／；;]/)[0].trim(); if (c && !/攝\s*(?:$|[（(，,])/.test(c)) return c; const k = String(a.topic_key || "").match(/^artwork:([^-]+)/); return k ? k[1][0].toUpperCase() + k[1].slice(1) : ""; };
// The Chinese name above the work's own (藏品標出處, the owner's pick of the samples, 2026-11-25): the article's name_zh,
// or for the works hung before 藝術 articles carried one, as each article calls it.
const NAME_ZH = {
  "artwork:velazquez-las-meninas": "侍女", "artwork:michelangelo-david": "大衛", "artwork:vermeer-the-milkmaid": "倒牛奶的女僕",
  "artwork:rodin-the-burghers-of-calais": "加萊義民", "artwork:munch-the-scream": "吶喊", "artwork:bernini-ecstasy-of-saint-teresa": "聖德蘭的狂喜",
  "artwork:manet-olympia": "奧林匹亞",
};
const nameZh = (a) => (typeof a.name_zh === "string" && a.name_zh.trim()) || NAME_ZH[a.topic_key] || "";
const ratio = (a) => (a.hero?.width > 0 && a.hero?.height > 0 ? a.hero.width / a.hero.height : 0.8);
const pic = (a) => a.hero?.thumb || a.hero?.src || "";
const ROMAN = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");

// The frame is the room's own (salon.js museumFrame, the owner 2026-11-23: the same as outside); the picture lies under it
// in the sight, the frame's varnish and shadow over it.
const pc = (v) => `${(v * 100).toFixed(3)}%`;
// the room's sizes: the lead 100 wide on border 9, the others 50 on 5; alone, the same moulding round a larger canvas.
// The size is not put on the frame as a class: `lead` is also the front page's lead card (style.css .lead), whose
// padding, rule and clip would cut off the crest, the scrolls and the shadow that stand out past the frame's box.
const SIZE = { lead: [100, 9], side: [50, 5], one: [150, 9] };
const frame = (w, k) => { const f = museumFrame(ratio(w.a), ...SIZE[k]);
  return `<span class="mu-frame" style="aspect-ratio:${f.w}/${f.h};--r:${(f.w / f.h).toFixed(4)}"><span class="mu-canvas" style="inset:${pc(f.B / f.h)} ${pc(f.B / f.w)}">${pic(w.a) ? `<img src="${esc(pic(w.a))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</span>${f.svg}</span>`; };
// The label: the artist; the Chinese name, the work's own name small under it with the year; under a short rule the
// size (its figures in the Latin type) and where it is — each line only where the article gives it.
const figures = (s) => esc(s).replace(/\d[\d.]*(?:\s*×\s*\d[\d.]*)*/g, (m) => `<span class="n">${m}</span>`);
const label = (w) => { const zh = nameZh(w.a), at = [w.a.size && figures(w.a.size), w.a.held && esc(w.a.held)].filter(Boolean);
  return `<span class="mu-label"><b>${esc(artistOf(w.a))}</b>${zh ? `<span class="zh">${esc(zh)}</span>` : ""}<i>${esc(workTitle(w.a) || w.a.title)}${w.a.hero?.made ? `<span class="yr">${esc(w.a.hero.made)}</span>` : ""}</i>${at.length ? `<span class="rule"></span>${at.map((x) => `<span class="pv">${x}</span>`).join("")}` : ""}</span>`; };

// The wall is hung with the room's red damask (the owner, 2026-11-23: 「跟著換成房間的紅花緞」), at the room's size;
// the frames' and the silk's patterns come with it (salon.js FRAME_DEFS).
export const wallSilk = `${FRAME_DEFS}<svg class="mu-silk" aria-hidden="true"><rect width="100%" height="100%" fill="url(#mf-damask)"/></svg>`;

// The salon wall: the newest in the middle column under the light, the others round it and on down the wall.
export function salonHtml(list) {
  if (!list.length) return "";
  return `<div class="mu-salon"><i class="mu-light" aria-hidden="true"></i>
      ${list.map((w, k) => `<a class="mu-hang${k ? "" : " lead"}" href="#/museum/${esc(w.date)}" aria-label="${esc(artistOf(w.a))}：${esc(workTitle(w.a) || w.a.title)}">${frame(w, k ? "side" : "lead")}</a>`).join("")}</div>
    <div class="mu-foot"><span class="sc-brass mu-plate"><span class="sc-cut">Museum · ${ROMAN(list.length)}</span></span></div>${frameCorners()}`;
}

// One work alone: the light, the frame, the label; ‹ › on the rail to the neighbours (newest first).
export function roomHtml(list, i) {
  const w = list[i];
  const f = frame(w, "one");
  return `<div class="mu-room${w.a.held ? " held" : ""}"><i class="mu-light one" aria-hidden="true"></i>
      <a class="mu-one" href="#/a/${esc(w.date)}/${esc(w.a.column)}" style="${f.match(/--r:[\d.]+/)[0]}" aria-label="${esc(artistOf(w.a))}：${esc(workTitle(w.a) || w.a.title)}，打開這一篇">${f}</a>
      ${label(w)}</div>
    ${list.length > 1 ? `<div class="mu-foot"><a class="cr-flip sh-foil${i ? "" : " off"}" ${i ? `href="#/museum/${esc(list[i - 1].date)}"` : 'aria-disabled="true"'} aria-label="較新的一件">‹</a>
      <span class="mu-count sh-foil">${ROMAN(i + 1)} / ${ROMAN(list.length)}</span>
      <a class="cr-flip sh-foil${i < list.length - 1 ? "" : " off"}" ${i < list.length - 1 ? `href="#/museum/${esc(list[i + 1].date)}"` : 'aria-disabled="true"'} aria-label="較舊的一件">›</a></div>` : ""}${frameCorners()}`;
}

// A swipe on the single work goes to the neighbour (replacing the address, so the way back still leads to the wall).
export function wireRoom(scene, list, i) {
  if (!scene || list.length < 2) return;
  let x0 = 0, y0 = 0, t0 = 0, swiped = false;
  const room = scene.querySelector(".mu-room");
  room.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); swiped = false; }, { passive: true });
  room.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, j = i + (dx < 0 ? 1 : -1);
    if (x0 > 24 && Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - t0 < 900 && j >= 0 && j < list.length) { swiped = true; location.replace(`#/museum/${list[j].date}`); }
  }, { passive: true });
  room.addEventListener("click", (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true);
  scene.querySelectorAll(".mu-foot a[href]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); location.replace(a.getAttribute("href")); }));
}

// ——— 宮殿穿堂 二、4：#/museum/<date> 單件作品，站在畫前（長廊畫廊有這一間時，app.js viewMuseumWork 叫這支；沒有宮殿照舊 roomHtml）———
// 約定：接力單_附件/二4_1208/brief_共同.md、共同底子/子畫面規格.md；進出、翻、返回、明暗交給 palace/subview.js 的 mountSub（讀它的檔頭）。
// 畫出來，沒有新圖檔：整面房間的紅花緞（salon.js FRAME_DEFS 的 #mf-damask，同 wallSilk）、上緣白灰泥簷口與金線、下方護牆板與金色扶手線；
// 每一件一個「開間」：黃銅畫燈（燈罩、立桿）與它照在牆上的光、跟牆上同一種鍍金框（museumFrame，社長 11-23「美術館點進去畫框要和外面一樣」）
// 裡的作品、框下一塊小銅牌（第幾件／共幾件，羅馬數字，照舊；只有一件不掛）與兩邊的 ‹ ›、再下面象牙色博物館標籤（照舊 label 的內容，有才寫）。
// 作品照自己的比例放在框心；比例超出 RF 的（極寬、極高）框夾在 RF，作品放在象牙色襯紙上（同牆上 galerie.css 的 mount）。沒有圖：框心的酒紅絨布照畫。
// 左右滑：整面牆（花緞、開間）跟著手指走，換到相鄰那一件（全部作品，新的在前；手指往左＝較舊的一件），放開換過去用 location.replace（返回照樣回牆）。
// 網址換了 app.js 會再叫一次這支：root 上記著 data-galerie-swap（不放模組變數：宮殿版本化後這支可能載成兩份），同一頁照原樣接著用。
// 接手那一格：推近停下時引擎的幕（body > .pl-sv-veil）裡是放大的那段牆；掛上時量那一幅畫心（.pl-galerie-w[data-date] .pl-galerie-p > span，
// 看得到的那一層），框＋畫那一組第一格擺在那裡（只用 transform），「到了」以後 420 ms 緩回自己的位置，畫燈的光、銅牌、標籤跟著淡進來。
// 明暗：mountSub 的 --sv-dark 調每個開間「四周暗下來」那一層（畫燈照著的那一圈不暗），--sv-warm 調畫燈的光與畫面上的暖色；標籤與銅牌疊在暗層之上，字的顏色不變。
// 版面照 402×874 排：重要的字與可點的在 root（加回播放列的高）下緣往上 BOTTOM 以上（播放列 80 時就是 CSS y 702 那條線，130 也蓋不到）；
// 播放列開關不重排（只蓋住護牆板）。只動 transform 與 opacity；class 一律 pl-galerie-sv-、SVG id 一律 galerie-。時間與尺寸數字都是編輯部自訂。
const GV = "pl-galerie-sv";
const GV_DAMASK = 36;          // #mf-damask 的花紋週期（CSS px，SVG 1:1）：牆跟手走完，位移對它取餘數歸位
const GV_RF = [0.5, 1.85];     // 框的長寬比夾在這裡（牆上三種框 0.68～1.33 再放寬到襯紙的門檻 0.72）；超出的作品放在襯紙上
const GV_BOTTOM = 130;         // 重要的字與可點的：root＋播放列的下緣往上 130 以上
const GV_ORN = [21, 15, 8];    // 框的雕花超出框外（上、下、左右），museumFrame 150 寬的單位
const GV_EASE = 420;           // 接手：「到了」以後緩回自己的位置
const GV_BACK = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="rgba(30,6,4,.6)" stroke-width="3.6"/><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6"/></svg>`;
const GV_LAMP = `<svg class="${GV}-lampsvg" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><defs>
  <linearGradient id="galerie-sv-hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0bf"/><stop offset=".22" stop-color="#e2bb62"/><stop offset=".55" stop-color="#9a6e26"/><stop offset=".8" stop-color="#5e3e10"/><stop offset="1" stop-color="#c99a3c"/></linearGradient>
  <linearGradient id="galerie-sv-stem" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e4c16"/><stop offset=".45" stop-color="#f3d78e"/><stop offset="1" stop-color="#7a5418"/></linearGradient></defs>
  <rect x="58.6" y="10" width="2.8" height="30" fill="url(#galerie-sv-stem)"/><rect x="2" y="2" width="116" height="11" rx="5.5" fill="url(#galerie-sv-hood)"/>
  <rect x="7" y="3.4" width="106" height="1.3" rx=".65" fill="rgba(255,250,225,.75)"/><rect x="4" y="11.4" width="112" height="1.6" rx=".8" fill="rgba(255,236,180,.85)"/></svg>`;
const GV_STYLE = `
.${GV} { position: relative; overflow: hidden; outline: none; contain: strict; isolation: isolate; background: #6e1420; color: #2b2218;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); }
@supports (height: 100svh) { .${GV} { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.${GV}), html:has(.${GV}) body { background: #2a0a10; }
#main > .${GV}.${GV}-hand { animation: none; } /* 從牆上推近進來、或左右換過來：頁面自己接著上一格，不要 app 換頁的淡入（也不能有 4 px 位移）*/
.${GV} img, .${GV} .${GV}-sight .${GV}-pic img { filter: none; } /* style.css 暗色主題的全域 img filter：這裡關掉（子畫面不用 filter）*/
.${GV}-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.${GV}-defs { position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; }
/* 跟手的那一整面：花緞（左右各多一頁）與開間 */
.${GV}-track { position: absolute; left: 0; top: 0; width: 100%; height: 100%; will-change: transform; }
.${GV}-tint { fill: rgb(97, 9, 23); fill-opacity: .6; } /* 花緞壓色：壓到房間牆的顏色（社長 12-08 23:3x 挑甲；色樣 接力單_附件/二4_1208/色樣_花緞_正午.png） */
.${GV}-silk { position: absolute; left: calc(-100% - 36px); top: 0; width: calc(300% + 72px); height: 100%; display: block; pointer-events: none; } /* 左右各多一頁＋一個花紋週期（歸位的位移 0..−36）*/
.${GV}-bay { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
/* 四周暗下來（畫燈照著的那一圈不暗）、畫燈的光 */
.${GV}-dim, .${GV}-glow { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
.${GV}-dim { opacity: var(--sv-dark, 0); }
.${GV}-glow { opacity: calc(.38 + var(--sv-warm, 0) * .62); }
/* 框＋畫＋畫燈那一組（接手那一格只動它的 transform）*/
.${GV}-art { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.${GV}-lamp { position: absolute; display: block; pointer-events: none; }
.${GV}-lampsvg { display: block; width: 100%; height: 100%; overflow: visible; }
.${GV}-work { position: absolute; inset: 0; display: block; text-decoration: none; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; }
.${GV}-work > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.${GV}-sight { position: absolute; display: block; overflow: hidden;
  background: radial-gradient(120% 90% at 40% 30%, rgba(140, 30, 44, .5), rgba(30, 0, 8, 0) 70%), linear-gradient(#5a0a14, #3c0610); }
.${GV}-mount { position: absolute; inset: 0; display: block; background: linear-gradient(#efe6d2, #e3d8bf); box-shadow: inset 4px 6px 9px rgba(40, 24, 8, .32); }
.${GV}-pic { position: absolute; display: block; overflow: hidden; background: #2a0a10; }
.${GV}-mount + .${GV}-pic { box-shadow: 0 0 0 1px rgba(120, 96, 60, .5), -1px -1px 0 1.5px rgba(255, 250, 238, .7), 1px 1px 0 1.5px rgba(150, 128, 92, .55); }
.${GV}-pic img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; -webkit-user-drag: none; }
.${GV}-pic img.${GV}-in { opacity: 1; transition: opacity .28s ease-out; }
.${GV}-pic img.${GV}-in.${GV}-now { transition: none; }
.${GV}-pwarm { position: absolute; inset: 0; pointer-events: none; opacity: var(--sv-warm, 0);
  background: linear-gradient(rgba(255, 200, 120, .13), rgba(255, 170, 90, .05) 55%, rgba(40, 14, 2, .16)); }
.${GV}-sight::after { content: ""; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 5px 7px 10px rgba(20, 6, 0, .42), inset -2px -2px 5px rgba(20, 6, 0, .2); }
/* 框下的小銅牌與 ‹ › */
.${GV}-plq { position: absolute; left: 0; top: 0; display: flex; align-items: center; justify-content: center; height: 44px; }
.${GV}-brass { display: flex; align-items: center; justify-content: center; height: 24px; padding: 0 12px; box-sizing: border-box; border-radius: 2px; white-space: nowrap;
  background: linear-gradient(170deg, #f6e1a0, #d2a656 30%, #f0d48a 52%, #a87a2e 80%, #d9b25e); color: #4a3008;
  box-shadow: inset 0 1px 0 rgba(255, 248, 220, .8), inset 0 -1px 0 rgba(80, 48, 6, .55), 0 1px 0 rgba(255, 220, 170, .18), 0 2px 4px rgba(30, 4, 2, .6);
  font: 600 11px/1 var(--sc-caps); letter-spacing: .2em; text-shadow: 0 1px 0 rgba(255, 244, 205, .6); }
.${GV}-brass b { font: inherit; padding-left: .2em; }
.${GV}-brass i { display: inline-block; width: 3px; height: 3px; margin: 0 6px 0 2px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff2c0, #8a6220 75%); }
.${GV}-brass i:last-of-type { margin: 0 2px 0 6px; }
.${GV}-flip { width: 44px; height: 44px; margin: 0; padding: 0; border: 0; background: none; color: #e7c46c; cursor: pointer; -webkit-tap-highlight-color: transparent;
  font: 500 30px/44px var(--latin); text-shadow: 0 1px 0 rgba(40, 4, 6, .8), 0 -1px 0 rgba(255, 232, 170, .2); }
.${GV}-flip:disabled { opacity: .28; cursor: default; }
/* 象牙色博物館標籤（照舊 label 的內容與字級，字略大一點）*/
.${GV}-label { position: absolute; left: 0; top: 0; box-sizing: border-box; min-width: 160px; padding: 12px 16px 13px; text-align: left;
  background: linear-gradient(#f8f2e4, #ebe1ca); box-shadow: inset 0 0 0 1px rgba(255, 255, 250, .5), 0 1px 1px rgba(30, 6, 4, .45), 0 4px 9px rgba(30, 6, 4, .45); color: #2b2218; }
.${GV}-label > * { position: relative; }
.${GV}-lwarm { position: absolute; inset: 0; pointer-events: none; opacity: var(--sv-warm, 0); background: linear-gradient(rgba(255, 196, 120, .14), rgba(255, 176, 96, .1)); }
.${GV}-label b { display: block; margin-bottom: 6px; font: 600 11.5px/1.3 var(--sc-caps); letter-spacing: .18em; color: #2b2218; }
.${GV}-label .zh { display: block; font: 600 18px/1.3 var(--serif); letter-spacing: .2em; color: #2b2218; }
.${GV}-label i { display: block; margin-top: 2px; font: italic 500 14.5px/1.25 var(--latin); color: #2b2218; }
.${GV}-label .zh + i { font-size: 13px; color: #4a3826; }
.${GV}-label .yr { margin-left: .5em; font: normal 500 11.5px/1 var(--latin); letter-spacing: .06em; color: #5a4630; }
.${GV}-label .rule { display: block; width: 22px; height: 1px; margin: 9px 0 7px; background: rgba(90, 70, 48, .4); }
.${GV}-label .pv { display: block; margin-top: 2px; font: 500 12px/1.5 var(--serif); letter-spacing: .1em; color: #4a3826; }
.${GV}-label .pv .n { font: 500 13px/1 var(--latin); letter-spacing: .02em; font-variant-numeric: lining-nums; }
.${GV}-in-wait { opacity: 0; }
/* 不跟手的：上緣白灰泥簷口與金線、下方金色扶手與護牆板（橫的，牆走它不用動）*/
.${GV}-cornice { position: absolute; left: 0; right: 0; top: 0; pointer-events: none;
  background: linear-gradient(rgba(0, 0, 0, 0) calc(100% - 9px), #f1d993 calc(100% - 9px), #b3843a calc(100% - 6px), #5a3c12 calc(100% - 5px), rgba(30, 4, 6, .5) calc(100% - 4px), rgba(30, 4, 6, 0)),
    linear-gradient(#e9e2d4, #d8cdb9 60%, #c9bba2 calc(100% - 9px)); box-shadow: 0 3px 6px rgba(30, 4, 6, .35); }
.${GV}-dado { position: absolute; left: 0; right: 0; height: 400px; pointer-events: none;
  background: linear-gradient(#f6e5ab 0 2px, #c4964a 2px 5px, #6e4a18 5px 6px, rgba(40, 6, 8, .55) 6px 8px, rgba(40, 6, 8, 0) 14px),
    linear-gradient(rgba(0, 0, 0, 0) 0 30px, rgba(214, 172, 88, .55) 30px 31px, rgba(0, 0, 0, 0) 31px),
    linear-gradient(#741520, #5e0f19 70%, #4a0a12); box-shadow: 0 -2px 5px rgba(30, 4, 6, .35); }
.${GV}-fixdim { position: absolute; left: 0; right: 0; pointer-events: none; opacity: calc(var(--sv-dark, 0) * .78); background: #12040a; }
.${GV}-back { z-index: 20; color: #e2bd68; }
`;
if (typeof document !== "undefined" && !document.querySelector(`style[data-${GV}]`)) {
  const s = document.createElement("style"); s.setAttribute(`data-${GV}`, ""); s.textContent = GV_STYLE; document.head.append(s);
}
const gvN = (v) => (Math.round(v * 10) / 10).toString();
const gvClamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 安全區上緣（狀態列）：探一次
const gvTopInset = (root) => {
  const pr = document.createElement("i");
  pr.style.cssText = "position:absolute;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none";
  root.append(pr); const v = pr.offsetHeight; pr.remove(); return v;
};
// 一件作品的框（150 寬、邊 9，同舊頁 SIZE.one）、框心裡作品的位置（框心的比例；超出 RF 的放在襯紙上，留白同牆上 0.09）
function gvFrame(a) {
  const r = ratio(a), rf = gvClamp(r, GV_RF[0], GV_RF[1]), f = museumFrame(rf, ...SIZE.one), mount = Math.abs(r - rf) > 1e-3;
  let p = [0, 0, 1, 1];
  if (mount) {
    const sw = f.w - 2 * f.B, sh = f.h - 2 * f.B, m = 0.09 * Math.min(sw, sh), bw = sw - 2 * m, bh = sh - 2 * m;
    const [iw, ih] = r > bw / bh ? [bw, bw / r] : [bh * r, bh];
    p = [(sw - iw) / 2 / sw, (sh - ih) / 2 / sh, iw / sw, ih / sh];
  }
  return { ...f, mount, p };
}
function gvBay(w, k, n) {
  const a = w.a, f = gvFrame(a), src = pic(a), zh = nameZh(a), at = [a.size && figures(a.size), a.held && esc(a.held)].filter(Boolean), name = `${artistOf(a)}：${workTitle(a) || a.title}`;
  const label = `<span class="${GV}-label ${GV}-fade"><i class="${GV}-lwarm" aria-hidden="true"></i><b>${esc(artistOf(a))}</b>${zh ? `<span class="zh">${esc(zh)}</span>` : ""}<i>${esc(workTitle(a) || a.title)}${a.hero?.made ? `<span class="yr">${esc(a.hero.made)}</span>` : ""}</i>${at.length ? `<span class="rule"></span>${at.map((x) => `<span class="pv">${x}</span>`).join("")}` : ""}</span>`;
  const plq = n > 1 ? `<span class="${GV}-plq ${GV}-fade"><button type="button" class="${GV}-flip" data-sv-turn="-1" aria-label="較新的一件"${k ? "" : " disabled"}>‹</button><span class="${GV}-brass" aria-hidden="true"><i></i><b>${ROMAN(k + 1)} / ${ROMAN(n)}</b><i></i></span><button type="button" class="${GV}-flip" data-sv-turn="1" aria-label="較舊的一件"${k < n - 1 ? "" : " disabled"}>›</button></span>` : "";
  const pp = f.p.map((v) => pc(v));
  return `<div class="${GV}-bay" data-k="${k}" data-date="${esc(w.date)}"><i class="${GV}-glow" aria-hidden="true"></i><i class="${GV}-dim" aria-hidden="true"></i>
    <div class="${GV}-art"><span class="${GV}-lamp ${GV}-fade">${GV_LAMP}</span>
      <a class="${GV}-work" href="#/a/${esc(w.date)}/${esc(a.column)}" draggable="false" aria-label="${esc(name)}，第 ${k + 1} 件，共 ${n} 件，打開這一篇"><span class="${GV}-sight" style="inset:${pc(f.B / f.h)} ${pc(f.B / f.w)}">${f.mount ? `<span class="${GV}-mount"></span>` : ""}<span class="${GV}-pic" style="left:${pp[0]};top:${pp[1]};width:${pp[2]};height:${pp[3]}">${src ? `<img src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer" draggable="false">` : ""}<i class="${GV}-pwarm"></i></span></span>${f.svg}</a></div>
    ${plq}${label}</div>`;
}

// list：app.js museum()（新的在前）、date：網址上的那一件、site：報名（頁名用）。回傳 cleanup。
export function museumWorkView(main, { list, date, site = "" }) {
  const n = list.length;
  let at = Math.max(0, list.findIndex((w) => w.date === date));
  let root = main.querySelector(`:scope > .${GV}`);
  const swapped = Boolean(root && root.dataset.galerieSwap === date);
  if (swapped) { // 左右換過來：同一頁接著用，換網址那一下多出的一筆歷史保留第一筆從哪裡來（同 shelf.js）
    const prev = root.dataset.galerieEfPrev;
    if (prev && history.state?.efPrev !== prev) { try { history.replaceState({ ...(history.state || {}), efPrev: prev }, ""); } catch { /* ignore */ } }
    delete root.dataset.galerieSwap;
  } else {
    const first = gvFrame(list[at].a); void first; // 框的雕花角（frameCorners）先登記好，下面的 defs 才帶得到
    main.innerHTML = `<div class="${GV}" tabindex="-1" aria-label="美術館${n > 1 ? "，左右滑換一件" : ""}"><h1 class="${GV}-sr">美術館</h1><p class="${GV}-sr" aria-live="polite" data-live></p>
      <div class="${GV}-defs" aria-hidden="true">${FRAME_DEFS}${frameCorners()}</div>
      <div class="${GV}-track"><svg class="${GV}-silk" aria-hidden="true"><rect width="100%" height="100%" fill="url(#mf-damask)"/><rect class="${GV}-tint" width="100%" height="100%"/></svg></div>
      <i class="${GV}-cornice" aria-hidden="true"></i><i class="${GV}-dado" aria-hidden="true"></i><i class="${GV}-fixdim c" aria-hidden="true"></i><i class="${GV}-fixdim d" aria-hidden="true"></i>
      <a class="sc-back ${GV}-back" data-sv-back href="#/museum" aria-label="返回">${GV_BACK}</a></div>`;
    root = main.querySelector(`:scope > .${GV}`);
  }
  const track = root.querySelector(`.${GV}-track`), silk = root.querySelector(`.${GV}-silk`), live = root.querySelector("[data-live]");
  const cornice = root.querySelector(`.${GV}-cornice`), dado = root.querySelector(`.${GV}-dado`), fdC = root.querySelector(`.${GV}-fixdim.c`), fdD = root.querySelector(`.${GV}-fixdim.d`);
  const defs = root.querySelector(`.${GV}-defs`);
  document.title = `${list[at].a.title}｜${site}`;

  // ——— 接手那一格：幕上那一幅的畫心（看得到的那一層；沒有就是 null）———
  let hand = null;
  if (!swapped && !calm()) {
    for (const v of document.querySelectorAll("body > .pl-sv-veil")) {
      for (const el of v.querySelectorAll(`.pl-galerie-w[data-date="${CSS.escape(date)}"] .pl-galerie-p > span`)) {
        const r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== "hidden") { hand = r; break; }
      }
      if (hand) break;
    }
  }
  if (hand || swapped) root.classList.add(`${GV}-hand`);

  // ——— 版面 ———
  let G = { W: 402, H: 782, F: 782, top: 0 }, so = Number(root.dataset.galerieSilk) || 0; // so：花緞歸位後的位移（−週期..0）
  let topI = -1;
  const geom = () => {
    const html = document.documentElement, dock = html.classList.contains("dock-on") ? parseFloat(getComputedStyle(html).getPropertyValue("--dock-h")) || 0 : 0;
    if (topI < 0) topI = gvTopInset(root);
    const W = root.clientWidth || 402, H = root.clientHeight || 782;
    G = { W, H, F: H + dock, top: topI };
  };
  // 一個開間擺好：框的寬由「框＋雕花＋銅牌＋標籤」塞得進 [上緣, F − BOTTOM] 決定；畫心中心盡量在可見高的 45%（引擎推近停下的地方）
  const layBay = (el) => {
    const k = Number(el.dataset.k), f = gvFrame(list[k].a), { W, H, F, top } = G;
    const art = el.querySelector(`.${GV}-art`), lamp = el.querySelector(`.${GV}-lamp`), lab = el.querySelector(`.${GV}-label`), plq = el.querySelector(`.${GV}-plq`);
    lab.style.maxWidth = `${W - 48}px`;
    const lw = lab.offsetWidth, lh = lab.offsetHeight, ph = plq ? 44 : 0;
    const head = Math.max(top, 26) + 12, lampH = 30, low = F - GV_BOTTOM, gap = plq ? 2 : 16, gap2 = plq ? 4 : 0;
    const per = (f.h + GV_ORN[0] + GV_ORN[1]) / 150; // 每 1 px 框寬要的高
    const fw = Math.max(110, Math.min(W - 2 * 40, (low - head - lampH - gap - ph - gap2 - lh) / per)), u = fw / 150, fh = f.h * u;
    const fx = (W - fw) / 2, want = H * 0.45 - (f.B * u + (f.p[1] + f.p[3] / 2) * (fh - 2 * f.B * u)); // 畫心中心在 45%
    const fy = gvClamp(want, head + lampH + GV_ORN[0] * u, Math.max(head + lampH + GV_ORN[0] * u, low - lh - gap2 - ph - gap - GV_ORN[1] * u - fh));
    art.style.cssText = `width:${gvN(fw)}px;height:${gvN(fh)}px;left:${gvN(fx)}px;top:${gvN(fy)}px`;
    const hw = gvClamp(fw * 0.42, 84, 150), hy = -GV_ORN[0] * u * 0.55 - lampH;
    lamp.style.cssText = `left:${gvN((fw - hw) / 2)}px;top:${gvN(hy)}px;width:${gvN(hw)}px;height:${gvN(-hy)}px`;
    let y = fy + fh + GV_ORN[1] * u + gap;
    if (plq) { plq.style.transform = `translate(${gvN((W - plq.offsetWidth) / 2)}px,${gvN(y)}px)`; y += ph + gap2; }
    lab.style.transform = `translate(${gvN(gvClamp(fx + 4, 24, W - 24 - lw))}px,${gvN(y)}px)`;
    // 畫燈照著的那一圈：暗層在那裡是透明的，光在燈罩下往下散
    const cx = W / 2 + 2, cy = fy + fh * 0.42, rx = Math.max(fw * 0.78, 150), ry = Math.max(fh * 0.82, 170);
    el.querySelector(`.${GV}-dim`).style.background = `radial-gradient(${gvN(rx)}px ${gvN(ry)}px at ${gvN(cx)}px ${gvN(cy)}px, rgba(14,3,5,0) 0, rgba(14,3,5,.06) 55%, rgba(14,3,5,.62) 100%), rgba(14,3,5,.2)`;
    el.querySelector(`.${GV}-glow`).style.background = `radial-gradient(${gvN(fw * 0.62)}px ${gvN(fh * 0.7 + 40)}px at ${gvN(cx - 2)}px ${gvN(fy + hy * 0.4)}px, rgba(255,226,168,.3), rgba(255,214,150,.12) 48%, rgba(255,210,140,0) 100%)`;
    el.__pic = { x: fx + f.B * u + f.p[0] * (fw - 2 * f.B * u), y: fy + f.B * u + f.p[1] * (fh - 2 * f.B * u), w: f.p[2] * (fw - 2 * f.B * u), h: f.p[3] * (fh - 2 * f.B * u), fx, fy };
  };
  const layFixed = () => {
    const { W, F, top } = G, ch = Math.max(top, 26) + 9, dy = F - 112;
    cornice.style.height = `${ch}px`; fdC.style.cssText = `top:0;height:${ch}px`;
    dado.style.top = `${dy}px`; fdD.style.cssText = `top:${dy}px;height:400px`;
    void W;
  };

  // ——— 開間：畫面上這一件與前後一件（其他的放掉）———
  const bays = new Map();
  for (const el of root.querySelectorAll(`.${GV}-bay`)) { const k = list.findIndex((w) => w.date === el.dataset.date); if (k < 0 || el.dataset.k !== String(k)) el.remove(); else bays.set(k, el); }
  let W0 = 0;
  const place = (el, k, dx = 0) => { el.style.transform = `translate3d(${gvN((k - at) * G.W + dx)}px,0,0)`; };
  const showImg = (el, now) => {
    for (const im of el.querySelectorAll(`.${GV}-pic img`)) {
      if (im.classList.contains(`${GV}-in`)) continue;
      const on = () => { im.classList.toggle(`${GV}-now`, now); im.classList.add(`${GV}-in`); };
      if (im.complete && im.naturalWidth) on();
      else (im.decode ? im.decode() : Promise.reject()).then(on, () => im.addEventListener("load", on, { once: true }));
      im.addEventListener("error", () => im.remove(), { once: true });
    }
  };
  const make = (k, now = false) => { // now：掛上時畫面上的這一件（圖到了就直接是，不淡入：幕還蓋著，或從文章退回）
    if (k < 0 || k >= n) return null;
    let el = bays.get(k);
    if (el) return el;
    const t = document.createElement("div");
    t.innerHTML = gvBay(list[k], k, n);
    el = t.firstElementChild; el.inert = true; el.setAttribute("aria-hidden", "true");
    track.append(el); bays.set(k, el);
    if (defs && !defs.querySelector("[id^='mf-corner']")) defs.innerHTML = FRAME_DEFS + frameCorners();
    layBay(el); place(el, k); showImg(el, now);
    return el;
  };
  const rest = () => {
    track.style.transform = "";
    silk.style.transform = `translate3d(${gvN(so)}px,0,0)`;
    root.dataset.galerieSilk = gvN(so);
    for (const [k, el] of bays) {
      if (k < at - 1 || k > at + 1) { el.remove(); bays.delete(k); continue; }
      place(el, k);
      const cur = k === at; el.inert = !cur; el.setAttribute("aria-hidden", String(!cur));
    }
    const w = list[at];
    if (live && w) live.textContent = `${artistOf(w.a)}，${nameZh(w.a) || workTitle(w.a) || w.a.title}，第 ${at + 1} 件，共 ${n} 件`;
  };
  const relayout = () => {
    geom();
    if (G.W === W0 && root.dataset.galerieLaid === `${G.W}x${G.F}`) return;
    W0 = G.W; root.dataset.galerieLaid = `${G.W}x${G.F}`;
    layFixed();
    for (const el of bays.values()) layBay(el);
    rest();
  };
  geom(); layFixed();
  const cur = make(at, true);
  for (const el of bays.values()) layBay(el);
  W0 = G.W; root.dataset.galerieLaid = `${G.W}x${G.F}`;
  rest();

  // 接手：框＋畫那一組第一格擺在幕上那一幅的畫心上；燈、銅牌、標籤先藏著，「到了」以後一起緩進來
  let handT = null;
  if (hand && cur.__pic) {
    const R = root.getBoundingClientRect(), P = cur.__pic, s = hand.width / Math.max(1, P.w);
    const tx = hand.left - R.left - P.fx - s * (P.x - P.fx), ty = hand.top - R.top - P.fy - s * (P.y - P.fy);
    handT = `translate(${gvN(tx)}px,${gvN(ty)}px) scale(${s.toFixed(4)})`;
    cur.querySelector(`.${GV}-art`).style.transform = handT;
    root.__galerieHand = { date, t: handT }; // 回牆時用（onLeave）：引擎拉回的那一格，畫心也在這裡
    cur.querySelectorAll(`.${GV}-fade`).forEach((e) => e.classList.add(`${GV}-in-wait`));
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(relayout) : null;
  ro?.observe(root);
  const mo = typeof MutationObserver === "function" ? new MutationObserver(relayout) : null; // 播放列開關：只重算 F（root 變矮，版面照 F 排所以不跳）
  mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  let off = false;
  const settleIn = () => { // 「到了」
    if (off || !handT) return;
    const el = bays.get(at), art = el?.querySelector(`.${GV}-art`), fades = el ? [...el.querySelectorAll(`.${GV}-in-wait`)] : [];
    handT = null;
    if (!art) return;
    const done = () => { if (art.isConnected) { art.style.transform = ""; } fades.forEach((e) => e.classList.remove(`${GV}-in-wait`)); };
    if (calm()) { done(); return; }
    const an = [];
    try { an.push(art.animate([{ transform: art.style.transform }, { transform: "translate(0px,0px) scale(1)" }], { duration: GV_EASE, easing: "cubic-bezier(.3,.6,.2,1)", fill: "forwards" })); } catch { /* none */ }
    art.style.transform = "";
    fades.forEach((e) => { e.classList.remove(`${GV}-in-wait`); try { an.push(e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 160, easing: "ease-out", fill: "backwards" })); } catch { /* none */ } });
    const end = () => an.forEach((x) => x.cancel()); // 動畫沒報完（面板藏著、時鐘停了）也由計時器收尾：直接是到了的樣子
    Promise.all(an.map((x) => x.finished)).then(end, () => {});
    setTimeout(end, GV_EASE + 400);
    if (!an.length) done();
  };

  // ——— 左右滑：整面牆跟著手指 ———
  let dragEl = null;
  const stop = mountSub(root, {
    back: "#/museum",
    pages: {
      get n() { return n; }, at,
      drag(p, to) {
        if (to !== at) { const el = make(to); if (dragEl && dragEl !== el) place(dragEl, Number(dragEl.dataset.k)); dragEl = el; }
        track.style.transform = `translate3d(${gvN(p * G.W)}px,0,0)`;
      },
      settle(i, dir, how) {
        const p = how?.p || 0, ms = how?.ms || 0, W = G.W, from = p * W, to = dir ? -dir * W : 0;
        if (dir && !bays.get(i)) make(i);
        dragEl = null;
        const done = () => {
          if (off) return;
          if (dir) { so = (((so + to) % GV_DAMASK) - GV_DAMASK) % GV_DAMASK; at = i; }
          rest();
          if (!dir) return;
          for (const k of [at - 1, at + 1]) make(k);
          rest();
          document.title = `${list[at].a.title}｜${site}`;
          root.dataset.galerieSwap = list[at].date;
          if (history.state?.efPrev) root.dataset.galerieEfPrev = history.state.efPrev;
          location.replace(`#/museum/${list[at].date}`); // 網址跟著這一件、不多一筆歷史（返回照樣回牆）
        };
        if (!ms || from === to) { track.style.transform = `translate3d(${gvN(to)}px,0,0)`; done(); return Promise.resolve(); }
        let an = null;
        try { an = track.animate([{ transform: `translate3d(${gvN(from)}px,0,0)` }, { transform: `translate3d(${gvN(to)}px,0,0)` }], { duration: ms, easing: "cubic-bezier(.25,.6,.3,1)", fill: "forwards" }); } catch { /* none */ }
        if (!an) { done(); return Promise.resolve(); }
        const nap = new Promise((r) => setTimeout(r, ms + 300)); // 動畫沒報完也收尾（同 enfilade.js play）
        return Promise.race([an.finished.catch(() => {}), nap]).then(() => { track.style.transform = `translate3d(${gvN(to)}px,0,0)`; an.cancel(); done(); });
      },
      prep(i) { const el = make(i); if (el) showImg(el, false); },
    },
    onArrive: settleIn,
    onLeave({ toRoom } = {}) {
      off = true; ro?.disconnect(); mo?.disconnect();
      const el = bays.get(at), art = el?.querySelector(`.${GV}-art`), back = root.__galerieHand;
      if (handT) { if (art) art.style.transform = ""; root.querySelectorAll(`.${GV}-in-wait`).forEach((e) => e.classList.remove(`${GV}-in-wait`)); }
      // 回牆（從牆上推近進來的同一件）：引擎把牆放大到推近停下那一格、再把這一頁淡掉；框＋畫在淡的當中緩回那一格的畫心，燈、銅牌、標籤先淡掉
      if (toRoom && art && back && back.date === list[at].date && !calm()) {
        try {
          art.animate([{ transform: "translate(0px,0px) scale(1)" }, { transform: back.t }], { duration: 240, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
          el.querySelectorAll(`.${GV}-fade`).forEach((e) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "forwards" }));
        } catch { /* none */ }
      }
    },
  });
  return stop;
}
