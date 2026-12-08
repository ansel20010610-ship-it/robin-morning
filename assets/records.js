// 唱片櫃 (the owner's pick, 2026-11-19: the record crate, and a record tapped opens on the turntable): every 古典音樂
// piece read is a record. Its sleeve is the article's picture with the work in gilt — as the canon list names it
// (index.json `work`, scripts/build_index.py music_works) or else the headline. #/records is the crate on a sideboard
// in the panelled room (one full-bleed scene, the owner's 「對，照這樣改」 of 2026-11-19), the front record pulled up
// with its disc half out; #/records/<date> puts that record on a turntable, and a tap on the disc spins it and plays the
// recording through Spotify (app.js viewRecord), or without Spotify the article's melody (index.json `motif`) as a music box. Wood is the bookcase's photograph (assets/shelf/, CC0).
// Under the sideboard's plate two drawers (the owner's pick of 2026-11-19, samples in 流程盤點/修改包/收藏品_黑膠/樣張_總覽與隨機):
// 全部唱片 opens #/records/all, every record spread out on the desk; 隨機一張 riffles the crate and leaves one record in
// front. Neither puts a record on the turntable: a record tapped on the desk comes back to the front of the crate.
// In 收藏's room the same cabinet has a horn gramophone on it in the crate's place, the crate's front record on its
// platter (the owner, 2026-11-23: 「收藏裡唱片我想要是唱片機的模樣」; phono.js, phonoCabinetHtml below); tapped, it
// opens this page as it was (the owner, 2026-11-23: 「唱片點進去是要和原本的一樣」).
import { esc, toast } from "./util.js";
import { calm } from "./motion.js";
import { mountSub } from "./palace/subview.js"; // 宮殿穿堂 二、2：三個子畫面（檔尾）
import { CB_DEFS, lyre, finial, pull, keyhole, capital, base, apron, legs } from "./cabinet.js";
import { phonoSvg } from "./phono.js";
import { parseMotif, audioCtx } from "./nest.js";
import { pluck, reverb } from "./jupiter.js";

// 「比才《卡門》」 → composer 比才, work 《卡門》; a name without 《〈 stays whole.
export function workName(a) {
  const w = String(a.work || "").trim();
  if (!w) return { by: "", work: String(a.title || "") };
  const i = w.search(/[《〈]/);
  return i > 0 ? { by: w.slice(0, i), work: w.slice(i) } : { by: "", work: w };
}
// The sleeve's one line: the piece itself — 〈結婚進行曲〉 out of 《仲夏夜之夢》〈結婚進行曲〉, else the 《work》, else all.
const piece = (n) => (n.work.match(/〈[^〉]+〉/) || n.work.match(/《[^》]+》/) || [n.work])[0];
const pic = (a) => a.hero?.thumb || a.hero?.src || "";

const bare = (s) => String(s).replace(/^[《〈]|[》〉]$/g, "");
const len = (v) => (typeof v === "number" ? `${v}px` : v); // a size in px, or a CSS length (the crate's sleeves follow the screen)
const ROMAN = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((s, [v, x]) => { while (n >= v) { s += x; n -= v; } return s; }, "");

// The sleeve (the owner, 2026-11-19: 不要有一塊突兀字卡): the picture to its edges, the piece in gilt at its foot and
// the composer in small gilt under it — no cream band.
export function sleeveHtml(r, size, extra = "") {
  const n = workName(r.a), src = pic(r.a), w = len(size);
  return `<span class="slv" style="--w:${w};width:${w};height:${w};${extra}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '<i class="noimg"></i>'}
    <span class="sv-name"><b class="sh-foil">${esc(bare(piece(n)))}</b>${n.by ? `<span>${esc(n.by)}</span>` : ""}</span></span>`;
}
export function discHtml(r, size, extra = "") {
  const n = workName(r.a), d = len(size);
  return `<span class="rec" style="--d:${d};width:${d};height:${d};${extra}"><span class="lab"><u>ROTKEHLCHEN</u><b>${esc(bare(piece(n)))}</b><i>${esc(n.by)}</i></span></span>`;
}

// #/records: the crate on the sideboard. The front record (the newest first) is pulled up with its disc half out; a
// tap on it puts it on the turntable, a swipe (or the ‹ › on the sideboard) flips through the crate. The count is cut
// in the sideboard's brass in Roman figures.
let frontDate = ""; // the record left in front, so the way back from the turntable finds the crate as it was left
export const toFront = (date) => { frontDate = date; }; // 新藏品入館: the record just come in goes in front
// 二、2：箱子最前面那一張（唱片箱頁畫在最前面的同一筆）；app.js 算好傳給宮殿（d.recordsFront），房間不 import 這個模組
export const frontRecord = (list) => (Array.isArray(list) && list.length ? list[Math.max(0, list.findIndex((r) => r.date === frontDate))] : null);
const SLEEVE = "min(292px, calc(100vw - 110px))";
function stackHtml(list, i, dir = "") {
  const top = list[i], back = list.slice(i + 1, i + 6).reverse();
  const k0 = 5 - back.length; // the furthest back stands lowest and darkest
  return back.map((r, j) => { const k = k0 + j; return `<span class="cr-slot" aria-hidden="true" style="z-index:${k + 1};--k:${k};filter:brightness(${(0.5 + k * 0.07).toFixed(2)})">${sleeveHtml(r, SLEEVE)}</span>`; }).join("")
    + `<a class="cr-top${dir ? ` in-${dir}` : ""}" href="#/records/${esc(top.date)}" aria-label="${esc(workName(top.a).work)}，第 ${i + 1} 張，共 ${list.length} 張，放上唱盤">${discHtml(top, "calc(var(--s) * .856)", "")}${sleeveHtml(top, SLEEVE, "transform:rotate(-2.5deg)")}</a>`;
}
export function crateHtml(list) {
  const i = Math.max(0, list.findIndex((r) => r.date === frontDate));
  return cabinetHtml(list, i, `<div class="crate"><i class="cr-back"></i><div class="cr-stack">${list.length ? stackHtml(list, i) : ""}</div><i class="cr-side l">${finial()}</i><i class="cr-side r">${finial()}</i><div class="cr-front"><b class="cb-field"></b>${lyre()}</div></div>`);
}
// 收藏's room (salon.js crateCopy, which makes its links plain): the same cabinet with the gramophone on it in the
// crate's place, the crate's front record on its platter, its label as the turntable's has it — the piece, the composer.
export function phonoCabinetHtml(list) {
  const i = Math.max(0, list.findIndex((r) => r.date === frontDate)), r = list[i], n = r && workName(r.a);
  return cabinetHtml(list, i, r ? `<a class="ph" href="#/records/${esc(r.date)}" aria-label="${esc(n.work)}，第 ${i + 1} 張，共 ${list.length} 張，放上唱盤">${phonoSvg({ name: bare(piece(n)), by: n.by })}</a>` : `<div class="ph">${phonoSvg(null)}</div>`);
}
// the cabinet with `top` standing on it: the room above its top, the brass with the count between the ‹ ›, the drawers
function cabinetHtml(list, i, top) {
  return `${CB_DEFS}<div class="cr-room" aria-label="唱片櫃，${list.length} 張">
      ${top}</div>
    <i class="cr-sb-top"></i>
    <div class="cr-sb"><b class="cb-col l">${capital()}${base()}</b><b class="cb-col r">${capital()}${base()}</b>${list.length > 1 ? `<button type="button" class="cr-flip sh-foil" data-flip="-1" aria-label="較新的一張"${i ? "" : " disabled"}>‹</button>` : ""}
      <span class="sc-brass cr-plate"><span class="sc-cut">Schallplatten</span><span class="sc-cut n">${list.length ? ROMAN(list.length) : "—"}</span></span>
      ${list.length > 1 ? `<button type="button" class="cr-flip sh-foil" data-flip="1" aria-label="較舊的一張"${i < list.length - 1 ? "" : " disabled"}>›</button>` : ""}
      ${list.length > 1 ? `<div class="cr-drawers"><a class="cr-drawer" href="#/records/all">${pull()}<span class="sc-brass"><span class="sc-cut">全部唱片</span></span><i>${keyhole()}</i>${pull()}</a><button type="button" class="cr-drawer" data-rand>${pull()}<span class="sc-brass"><span class="sc-cut">隨機一張</span></span><i>${keyhole()}</i>${pull()}</button></div>` : ""}<b class="cb-apron">${apron()}</b>${legs(30, "l")}${legs(30, "r")}</div>`;
}
// #/records/all: every record spread out on the desk under the lamp, two by two, each a little askew (the same tilt every
// time: it follows the date). The one above lies over the top of the one below, so no name is covered. A tap brings that
// record to the front of the crate.
const askew = (s) => { const h = [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7); return { rot: ((h % 9) - 4) * .8, dx: ((h >> 4) % 13) - 6 }; };
export function spreadHtml(list) {
  return `<div class="ov-spread">${list.map((r, k) => { const { rot, dx } = askew(r.date);
    return `<a class="ov-it" href="#/records" data-front="${esc(r.date)}" aria-label="${esc(workName(r.a).work)}，放到唱片箱最前面" style="transform:translateX(${dx}px) rotate(${rot.toFixed(1)}deg);z-index:${list.length - k}">${sleeveHtml(r, "calc((min(100vw, 520px) - 54px) / 2)")}</a>`; }).join("")}</div>`;
}
// Back the way it came (a step back in history, not a new entry), so the crate's back arrow then leads out of 唱片櫃.
export function wireSpread(scene, inApp) {
  scene?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-front]"); if (!a) return;
    frontDate = a.dataset.front;
    if (inApp()) { e.preventDefault(); history.back(); }
  });
}
// Flipping through the crate: a swipe left brings the next older record to the front, right the newer; the buttons too.
export function wireCrate(scene, list) {
  if (!scene || list.length < 2) return;
  let i = Math.max(0, list.findIndex((r) => r.date === frontDate));
  const stack = scene.querySelector(".cr-stack"), prev = scene.querySelector('[data-flip="-1"]'), next = scene.querySelector('[data-flip="1"]');
  const show = (j, dir) => {
    i = j; frontDate = list[i].date;
    stack.innerHTML = stackHtml(list, i, dir > 0 ? "l" : "r");
    prev.disabled = i === 0; next.disabled = i === list.length - 1;
  };
  let riffling = false;
  const go = (step) => {
    const j = Math.min(list.length - 1, Math.max(0, i + step));
    if (j !== i && !riffling) show(j, step);
  };
  // 隨機一張: up to six records riffle past and the drawn one (never the one already in front) stays there.
  scene.querySelector("[data-rand]")?.addEventListener("click", () => {
    if (riffling) return;
    let j; do j = Math.floor(Math.random() * list.length); while (j === i);
    const from = i, dir = j > from ? 1 : -1, steps = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(6, Math.abs(j - from));
    let n = 0; riffling = true;
    const tick = () => { if (!stack.isConnected) { riffling = false; return; } n++; show(n < steps ? from + Math.round(((j - from) * n) / steps) : j, dir); if (n < steps) setTimeout(tick, 110); else riffling = false; };
    tick();
  });
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  const room = scene.querySelector(".cr-room");
  let x0 = 0, y0 = 0, t0 = 0, swiped = false;
  room.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); swiped = false; }, { passive: true });
  room.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (x0 > 24 && Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - t0 < 900) { swiped = true; go(dx < 0 ? 1 : -1); }
  }, { passive: true });
  room.addEventListener("click", (e) => { if (swiped || riffling) { e.preventDefault(); swiped = false; } }, true); // a swipe that ended on the front sleeve is not a tap on it, nor a tap while the crate riffles
}

// #/records/<date>: the record on the turntable filling the page — platter, record, tonearm, the 33/45 knobs, and the
// brass plate with the composer, the piece and (once the article is in, fillPlate) the original title; the way to the
// article a small gilt link. A record without a canon name shows the 《…》 of its headline, not the headline again.
export function deckHtml(r) {
  const n = workName(r.a), name = bare(piece(n));
  return `<section class="deck-scene sc-scene sc-desk"><i class="sc-lamp"></i>
    <div class="deck">${discHtml(r, "calc(var(--p) * .932)", "left:3.4%;top:3.4%")}<i class="platter"></i>
      <span class="arm" aria-hidden="true"><i class="rod"></i></span><i class="pivot" aria-hidden="true"></i></div>
    <div class="dk-knobs" aria-hidden="true"><span><i></i>33</span><span><i></i>45</span></div>
    <div class="sc-brass dk-plate"><span class="sc-cut dk-by">${esc(n.by)}</span><b class="sc-cut dk-work${[...name].length > 9 ? " long" : ""}">${esc(name)}</b><span class="sc-cut dk-orig"></span></div>
    <a class="dk-read sh-foil" href="#/a/${esc(r.date)}/music">讀這一篇</a></section>`;
}
// The article's music block, once loaded: the composer as the article gives him in the original (舒伯特（Franz Schubert）
// → Franz Schubert) and the work's original title.
export function fillPlate(scene, block) {
  if (!scene?.isConnected || !block) return;
  const latin = String(block.composer || "").match(/（([^）]+)）|\(([^)]+)\)/), by = scene.querySelector(".dk-by"), orig = scene.querySelector(".dk-orig");
  if (latin && by) by.textContent = (latin[1] || latin[2]).trim();
  if (block.work_original && orig) orig.textContent = String(block.work_original);
}

// The music box: the melody once through, plucked, with the 朱彼特 coda's room; the disc turns while it sounds and the
// arm swings onto it. Answers false when there is nothing to play.
let busyUntil = 0;
export const boxBusy = () => performance.now() < busyUntil; // the music box still sounding
export function playRecord(scene, motif) {
  const notes = parseMotif(motif);
  if (!notes || performance.now() < busyUntil) return false;
  const ctx = audioCtx(); if (!ctx) return false;
  ctx.resume?.();
  const beat = .3, out = ctx.createGain(), wet = ctx.createGain();
  out.gain.value = .8; wet.gain.value = .3;
  out.connect(ctx.destination); out.connect(wet).connect(reverb(ctx));
  let t = ctx.currentTime + .35;
  for (const x of notes) { const d = Math.min(1.6, x.b * beat); if (x.f) pluck(ctx, out, x.f * 2, t, d, .5); t += d; } // an octave up, where a music box sings
  const ms = (t - ctx.currentTime) * 1000 + 600;
  busyUntil = performance.now() + ms;
  scene.classList.add("playing");
  setTimeout(() => scene.classList.remove("playing"), ms);
  return true;
}

// ═══════ 宮殿穿堂 二、2：音樂廳的三個子畫面（#/records/crate 唱片箱、#/records/all 全部唱片、#/records/<日期> 唱盤）═══════
// 社長 11-30「我房間每個點進去的子畫面都要重新設計 也要是流暢查看」；12-08 規格卡：照郵票冊頁那樣畫出來、明暗跟著時段但字一直讀得清
// （共同底子/子畫面規格.md）。樣子是編輯部自訂，跟音樂廳裡那幾樣東西對得上：象牙白花緞牆、金色牆線、桃花心木唱片箱與小桌（金色七絃琴
// 鑲在箱面）、奶油色唱片封套（頂上 ROTKEHLCHEN）、金喇叭留聲機、人字拼地板；燭光房間，白天也帶一點燭光。
// - 唱片箱（#/records/crate）：近看小桌上的唱片箱。最前面那張抽高一點、黑膠露出半張；後面的封套只露右緣。左右滑跟著手指翻（翻過去
//   那張從箱子左上抽走、下一張從後面升上來），‹ › 刻在箱面銅牌兩旁；小桌的兩個抽屜是「全部唱片」「隨機一張」（翻一陣留一張在最前面）。
//   點最前面那張＝放上唱盤：黑膠從封套抽出、往上提，四周淡成牆色，唱盤頁接著讓它斜斜落到轉盤上（頁面自己的轉場，只動 transform／opacity）。
//   新到的那張（freshIn）在「到了」之後從上面放進箱子最前面一次，開始落下時記下看過（saw，rm.salon.seen 形狀不變）。
// - 全部唱片（#/records/all）：全部攤在酒紅皮面的書桌上，兩欄、每張歪一點（跟舊頁同一套歪法），上下捲；點一張＝放到箱子最前面、
//   照 history.back 回唱片箱頁（不多疊一筆；冷開才換網址）。
// - 唱盤（#/records/<日期>）：近看留聲機：桃花心木盒、酒紅絨布轉盤、金喇叭從後面升起；盒子正面的銅牌刻作曲家原名、曲名、原標題
//   （讀文章補，同舊 fillPlate）。點唱片：Spotify 整首（spPlay 在這一下 click 裡同步叫）、沒登入或找不到時音樂盒；唱片轉、唱臂擺上去。
//   版面先照 130 px 播放列排：播放列開了只是蓋住下方的櫃門，轉著的唱盤不動不縮。離開這頁不停音樂。
// 全部畫出來（DOM／CSS／SVG），沒有新的圖檔：木紋、皮面、地板是 assets/shelf/ 現成的小圖；封套上的畫是文章自己的圖。只動 transform 與
// opacity；不用 filter、blend mode、keydown（舊頁的 .slv、.cr-slot 帶 filter，不借）。class 一律 pl-musikzimmer-，SVG id 一律 musikzimmer-。
// 明暗：mountSub 寫在 root 的 --sv-dark（四周暗下來）與 --sv-warm（燭光、紙面變暖），字的顏色不變。樣式由這支注入一次（同 shelf.js）。
// 頁面與 app.js 的介面：recordsCrateView／recordsSpreadView／recordsDeckView(main, {…}) → cleanup；app.js 不再叫 wireBack（返回鍵只帶 data-sv-back）。
const MZ = "pl-musikzimmer";
const MZ_BACK = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="rgba(30,12,4,.55)" stroke-width="3.6"/><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6"/></svg>`;
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // ease-in-out (cubic)
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
// 花緞：S 形格線（ogee）與小棕櫚花，同色深淺（象牙白上淡一階）
const DAMASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='56' height='84' viewBox='0 0 56 84'><g fill='none' stroke='#d9cbb0' stroke-width='1.1' opacity='.75'><path d='M0 0C0 20 28 22 28 42S56 64 56 84'/><path d='M56 0C56 20 28 22 28 42S0 64 0 84'/></g><g fill='#ddd0b6' opacity='.7'><path id='p' d='M0 30C3 35 4 38 0 46C-4 38-3 35 0 30ZM0 44C5 41 9 43 8 48C6 46 3 45 0 46C-3 45-6 46-8 48C-9 43-5 41 0 44Z'/><use href='%23p' x='56'/><use href='%23p' x='28' y='-42'/><use href='%23p' x='28' y='42'/></g><g fill='none' stroke='%23f6efe0' stroke-width='.6' opacity='.8'><path d='M0 1C0 20 28 23 28 43S56 65 56 85'/></g></svg>`).replace(/%2523/g, "%23")}")`;
const LYRE_DEFS = `<linearGradient id="musikzimmer-lyre" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="70"><stop offset="0" stop-color="#fbeab0"/><stop offset=".3" stop-color="#d9ae58"/><stop offset=".62" stop-color="#9c6b24"/><stop offset="1" stop-color="#e6c26c"/></linearGradient>`;
const LYRE = `<svg class="${MZ}-lyre" viewBox="0 0 60 72" aria-hidden="true"><g fill="none" stroke="url(#musikzimmer-lyre)" stroke-linecap="round"><path stroke-width="2.6" d="M24 63C12 59 7 47 12 35C16 26 15 16 9 11C13 7.5 19 11.5 20 19"/><path stroke-width="2.6" d="M36 63C48 59 53 47 48 35C44 26 45 16 51 11C47 7.5 41 11.5 40 19"/><path stroke-width="2.2" d="M14.5 17.5Q30 8.5 45.5 17.5"/><path stroke-width=".8" d="M25 15.6V60M28 14.3V60M31 14V60M34 14.3V60M37 15.6V60"/><path stroke-width="2.2" d="M22 60.5H38"/></g><path fill="url(#musikzimmer-lyre)" d="M21 63H39L35.5 69H24.5Z"/><circle cx="9" cy="11" r="2.2" fill="url(#musikzimmer-lyre)"/><circle cx="51" cy="11" r="2.2" fill="url(#musikzimmer-lyre)"/><circle cx="30" cy="38" r="1.6" fill="url(#musikzimmer-lyre)"/></svg>`;
const MZ_DEFS = `<svg class="${MZ}-defs" width="0" height="0" aria-hidden="true"><defs>${LYRE_DEFS}</defs></svg>`;
const GOLD = "linear-gradient(180deg, #fff0b6 0%, #e3bb62 24%, #a5742a 52%, #e7c46c 76%, #8a5a1c 100%)";
const WOOD = "url(assets/shelf/gen_wood.png) 0 0 / 300px auto"; // 桃花心木（assets/shelf/，CC0）

const MZ_STYLE = `
.${MZ}-sv { position: relative; overflow: hidden; outline: none; contain: strict; color: #2b1a10; isolation: isolate;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom));
  background: ${DAMASK} 0 0 / 60px 90px, radial-gradient(90% 60% at 50% 30%, #ebdfcb, #d6c5aa 85%), #dccdb4; }
@supports (height: 100svh) { .${MZ}-sv { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.${MZ}-sv), html:has(.${MZ}-sv) body { background: #24160e; }
#main > .${MZ}-sv.${MZ}-hand { animation: none; } /* 頁面自己的轉場接著上一頁：不要 app 換頁的淡入（第一格就要是轉場的起點）*/
.${MZ}-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.${MZ}-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.${MZ}-stage { position: absolute; left: 0; top: 0; width: 390px; transform-origin: 0 0; }
.${MZ}-back { z-index: 20; color: #e2bd68; }
/* 時段：四周暗下來（--sv-dark）、燭光與紙面變暖（--sv-warm）；字的顏色不變 */
.${MZ}-dim, .${MZ}-glow { position: absolute; inset: 0; z-index: 12; pointer-events: none; }
.${MZ}-dim { opacity: var(--sv-dark, 0); background: radial-gradient(80% 58% at 50% 44%, rgba(14, 6, 2, 0) 30%, rgba(14, 6, 2, .5) 72%, rgba(8, 3, 1, .8)), rgba(20, 9, 3, .3); }
.${MZ}-glow { background: radial-gradient(42% 26% at 6% 10%, rgba(255, 196, 110, .22), rgba(255, 180, 90, 0) 70%), radial-gradient(42% 26% at 94% 10%, rgba(255, 196, 110, .22), rgba(255, 180, 90, 0) 70%); opacity: calc(.35 + var(--sv-warm, 0) * .65); }
.${MZ}-warm { position: absolute; inset: 0; pointer-events: none; opacity: var(--sv-warm, 0); background: radial-gradient(120% 90% at 40% 30%, rgba(255, 190, 100, .18), rgba(255, 160, 70, .12)); }
/* 換頁的那一層（頁面自己的轉場：淡成牆色，夜裡是燭光下的暗）*/
.${MZ}-veil { position: absolute; left: -700px; right: -700px; top: -700px; bottom: -900px; z-index: 9; pointer-events: none; opacity: 0; background: radial-gradient(60% 40% at 50% 35%, #ebdfcb, #d6c5aa); }
.${MZ}-veil::after { content: ""; position: absolute; inset: 0; background: #1c0f07; opacity: calc(var(--sv-dark, 0) * .82); }
/* 金、木、銅 */
.${MZ}-wood { background: linear-gradient(rgba(76, 58, 62, .5), rgba(58, 40, 42, .58)), ${WOOD}, #4a2a22; }
.${MZ}-brass { display: flex; flex-direction: column; align-items: center; justify-content: center; box-sizing: border-box; border-radius: 2px; background: var(--sc-brass-bg);
  box-shadow: inset 0 1px 1px rgba(255, 235, 190, .5), inset 0 -1px 1px rgba(60, 35, 5, .5), 0 1px 0 rgba(255, 230, 170, .25), 0 2px 4px rgba(20, 6, 0, .55); color: #4a3008; text-shadow: 0 1px 0 rgba(255, 240, 200, .5), 0 -.5px 0 rgba(60, 35, 5, .4); }
.${MZ}-brass > * { display: block; white-space: nowrap; }
.${MZ}-cut { font: 600 8px/1.1 var(--sc-caps); letter-spacing: .32em; padding-left: .32em; }
.${MZ}-lyre { display: block; width: 100%; height: 100%; overflow: visible; }

/* ——— 封套（奶油色，頂上 ROTKEHLCHEN，文章的圖嵌在金框橢圓裡，曲名、作曲家印在下面）——— */
.${MZ}-slv { position: absolute; left: 0; top: 0; width: 250px; height: 250px; overflow: hidden; border-radius: 1.5px; color: #2b1a10; text-align: center;
  background: radial-gradient(90% 70% at 30% 20%, #f7f0e0, #ece1c9 70%, #e2d4b6); box-shadow: inset 0 0 0 1px rgba(120, 90, 50, .28), inset 0 0 18px rgba(150, 110, 60, .18), 0 1px 1px rgba(40, 15, 5, .35); }
.${MZ}-slv::before { content: ""; position: absolute; inset: 7px; border: 1px solid rgba(122, 38, 30, .55); box-shadow: inset 0 0 0 2px rgba(247, 240, 224, .9), inset 0 0 0 2.6px rgba(176, 134, 60, .7); pointer-events: none; }
.${MZ}-slv-head { position: absolute; left: 0; right: 0; top: 17px; font: 600 11.5px/1 var(--sc-caps); letter-spacing: .34em; padding-left: .34em; color: #6a1d18; }
.${MZ}-slv-head i { display: block; width: 92px; height: 1px; margin: 5px auto 0; background: linear-gradient(90deg, rgba(176, 134, 60, 0), #b0863c 20%, #b0863c 80%, rgba(176, 134, 60, 0)); }
.${MZ}-slv-win { position: absolute; left: 39px; top: 44px; width: 172px; height: 128px; border-radius: 50%; padding: 3px; box-sizing: border-box; background: ${GOLD};
  box-shadow: 0 0 0 2px #efe5cf, 0 0 0 3.2px rgba(122, 38, 30, .75), 0 2px 5px rgba(60, 30, 10, .3); }
.${MZ}-slv-win img, .${MZ}-slv-win i { position: relative; z-index: 1; display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; background: #e9dcc0; }
.${MZ}-slv-win img { position: relative; z-index: 1; opacity: 0; transition: opacity .45s ease-out; }
.${MZ}-slv-win::before { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: radial-gradient(circle at 50% 40%, #f1e8d4, #d9c9aa); }
.${MZ}-slv-win img.${MZ}-in { opacity: 1; }
.${MZ}-slv-win i { background: radial-gradient(circle at 50% 45%, #9a2a25, #6a1616 70%); padding: 18px 50px; box-sizing: border-box; }
.${MZ}-slv-win::after { content: ""; position: absolute; inset: 3px; z-index: 2; border-radius: 50%; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(80, 50, 10, .45), inset 0 0 12px rgba(60, 35, 10, .25);
  background: linear-gradient(rgba(170, 120, 60, .1), rgba(120, 70, 20, .12)); }
.${MZ}-slv-name { position: absolute; left: 14px; right: 14px; top: 184px; font-family: var(--serif); font-weight: 700; line-height: 1.15; letter-spacing: .1em; padding-left: .1em; white-space: nowrap; color: #2b1a10; }
.${MZ}-slv-by { position: absolute; left: 0; right: 0; top: 212px; font: 600 10.5px/1 var(--serif); letter-spacing: .3em; padding-left: .3em; color: #7a2a22; white-space: nowrap; }
.${MZ}-slv-foot { position: absolute; left: 0; right: 0; bottom: 14px; font: italic 500 9.5px/1 var(--latin); letter-spacing: .12em; color: rgba(110, 70, 30, .7); }
.${MZ}-slv .${MZ}-warm { z-index: 1; }

/* ——— 黑膠（同房間：紅標、金字 ROTKEHLCHEN）——— */
.${MZ}-disc { position: absolute; display: block; width: 240px; height: 240px; border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 0, 0, 0) 0 33.5%, #0b0b0b 34% 35.2%, rgba(0, 0, 0, 0) 35.6%), repeating-radial-gradient(circle, #0c0c0c 0 1.1px, #1c1c1c 1.4px 2px, #0f0f0f 2.3px 2.8px), #111;
  box-shadow: inset 0 0 0 2px #050505, inset 0 0 0 5px #1d1d1d, 0 6px 14px rgba(0, 0, 0, .45); }
.${MZ}-disc-lab { position: absolute; left: 32%; top: 32%; width: 36%; height: 36%; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; overflow: hidden;
  background: radial-gradient(circle, rgba(0, 0, 0, 0) 0 6%, rgba(0, 0, 0, 0) 6.5%), radial-gradient(circle at 40% 35%, #a52a2b, #7c1719 75%); box-shadow: inset 0 0 0 2px #7c1719, inset 0 0 0 3px #d9b45a, inset 0 0 0 4px #7c1719; color: #f2d27a; }
.${MZ}-disc-lab u { position: absolute; top: 15%; text-decoration: none; font: 600 6px/1 var(--latin); letter-spacing: .24em; padding-left: .24em; color: #e2bd62; }
.${MZ}-disc-lab b { margin-top: 18%; max-width: 78%; overflow: hidden; white-space: nowrap; font: 700 10px/1.2 var(--serif); letter-spacing: .06em; }
.${MZ}-disc-lab em { margin-top: 2px; font: italic 500 8px/1 var(--latin); color: #e9c66c; white-space: nowrap; }
.${MZ}-disc-lab::after { content: ""; position: absolute; left: 46.5%; top: 46.5%; width: 7%; height: 7%; border-radius: 50%; background: #c9cbcd; box-shadow: inset 0 1px 1px rgba(255, 255, 255, .6), 0 0 0 1px rgba(0, 0, 0, .5); }

/* ——— 唱片箱頁 ——— */
.${MZ}-cr .${MZ}-stage { height: 740px; }
.${MZ}-rail { position: absolute; left: -500px; width: 1390px; top: 392px; height: 40px; z-index: 0;
  background: linear-gradient(#f6e5ab 0 2px, #c4964a 2px 4px, #6e4a18 4px 5px, rgba(0, 0, 0, 0) 5px 11px, #ecd38c 11px 13px, #a5772c 13px 16px, #5a3c12 16px 17px, rgba(0, 0, 0, 0) 17px 30px, #f1d993 30px 32px, #b3843a 32px 35px, #5a3c12 35px 36px, rgba(0, 0, 0, 0) 36px); }
.${MZ}-wains { position: absolute; left: -500px; width: 1390px; top: 432px; height: 240px; z-index: 0;
  background: linear-gradient(rgba(176, 134, 60, 0) 0 22px, #c9a050 22px 23px, rgba(176, 134, 60, 0) 23px 214px, #c9a050 214px 215px, rgba(0, 0, 0, 0) 215px), linear-gradient(#e2d4bd, #d3c2a6); }
.${MZ}-floor { position: absolute; left: -500px; width: 1390px; top: 668px; height: 600px; z-index: 0;
  background: linear-gradient(#3a1a0c 0 6px, #c9a050 6px 7px, #2a1208 7px 20px, rgba(0, 0, 0, .55) 20px 22px, rgba(0, 0, 0, 0) 60px), linear-gradient(rgba(96, 34, 10, .42), rgba(50, 16, 4, .62)), url(assets/shelf/herringbone_parquet.jpg) 0 0 / 150px auto, #6a3a1a; }
.${MZ}-tb-shadow { position: absolute; left: 6px; width: 378px; top: 600px; height: 90px; z-index: 1; background: radial-gradient(50% 50% at 50% 40%, rgba(30, 10, 2, .35), rgba(30, 10, 2, 0)); }
.${MZ}-tb-leg { position: absolute; top: 600px; width: 16px; height: 170px; z-index: 1; clip-path: polygon(0 0, 100% 0, 75% 100%, 25% 100%); }
.${MZ}-tb-leg::after { content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 3px; background: ${GOLD}; }
.${MZ}-tb-top { position: absolute; left: 16px; width: 358px; top: 516px; height: 19px; z-index: 3; border-radius: 2px; box-shadow: inset 0 1px 0 rgba(255, 210, 160, .35), inset 0 -2px 0 rgba(20, 5, 0, .4), 0 5px 9px rgba(30, 10, 2, .4); }
.${MZ}-tb-top::after { content: ""; position: absolute; left: 2px; right: 2px; bottom: 3px; height: 1.5px; background: ${GOLD}; opacity: .9; }
.${MZ}-tb-apron { position: absolute; left: 28px; width: 334px; top: 535px; height: 70px; z-index: 2; box-shadow: inset 0 2px 4px rgba(10, 2, 0, .45), 0 4px 8px rgba(30, 10, 2, .3); }
.${MZ}-drawer { position: absolute; top: 8px; width: 154px; height: 54px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 6px; padding: 7px 0 0; margin: 0; border: 0; border-radius: 2px; color: inherit; text-decoration: none; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent;
  box-shadow: inset 0 0 0 1px rgba(20, 5, 0, .55), inset 0 0 0 5px rgba(0, 0, 0, 0), inset 0 1px 0 rgba(255, 210, 160, .25), 0 1px 0 rgba(255, 210, 160, .12); }
.${MZ}-drawer::before { content: ""; position: absolute; inset: 5px; border: 1px solid rgba(214, 172, 88, .7); border-radius: 1px; pointer-events: none; }
.${MZ}-drawer.l { left: 6px; } .${MZ}-drawer.r { right: 6px; }
.${MZ}-drawer .${MZ}-brass { width: 92px; height: 22px; }
.${MZ}-drawer .${MZ}-brass span { font: 700 11px/1 var(--serif); letter-spacing: .3em; padding-left: .3em; }
.${MZ}-pull { display: block; width: 26px; height: 12px; border: 2.2px solid #c59a46; border-top: 0; border-radius: 0 0 13px 13px; box-sizing: border-box; box-shadow: 0 1px 1px rgba(0, 0, 0, .5), inset 0 -1px 0 rgba(255, 236, 180, .5); }
.${MZ}-crate { position: absolute; left: 40px; top: 312px; width: 310px; height: 210px; z-index: 1; }
.${MZ}-cr-post { position: absolute; top: 0; width: 10px; height: 210px; box-shadow: inset 0 0 0 1px rgba(20, 5, 0, .5); }
.${MZ}-cr-post.l { left: 0; } .${MZ}-cr-post.r { right: 0; }
.${MZ}-cr-post::before { content: ""; position: absolute; left: -2px; right: -2px; top: -4px; height: 6px; border-radius: 3px 3px 0 0; background: ${GOLD}; }
.${MZ}-cr-in { position: absolute; left: 10px; right: 10px; top: 4px; height: 40px; background: linear-gradient(#1a0803, #2a0e05); }
.${MZ}-stack { position: absolute; left: 0; top: 0; width: 390px; height: 740px; z-index: 2; pointer-events: none; }
.${MZ}-slot { position: absolute; left: 0; top: 0; width: 250px; height: 250px; transform-origin: 0 0; will-change: transform; pointer-events: auto; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.${MZ}-slot .${MZ}-disc { left: 5px; top: -112px; z-index: -1; }
.${MZ}-slot .${MZ}-shade { position: absolute; inset: 0; z-index: 2; background: #1e0c05; opacity: 0; pointer-events: none; border-radius: 1.5px; }
.${MZ}-cr-front { position: absolute; left: 40px; top: 341px; width: 310px; height: 181px; z-index: 3; border-radius: 2px 2px 0 0;
  box-shadow: inset 0 0 0 1px rgba(20, 5, 0, .55), inset 0 3px 0 rgba(255, 205, 150, .18), 0 -1px 0 rgba(255, 220, 170, .2); }
.${MZ}-cr-front::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 9px; background: linear-gradient(rgba(255, 210, 150, .22), rgba(0, 0, 0, .25)); border-bottom: 1px solid rgba(214, 172, 88, .8); }
.${MZ}-cr-front::after { content: ""; position: absolute; left: 14px; right: 14px; top: 20px; bottom: 12px; border: 1px solid rgba(214, 172, 88, .8); border-radius: 2px; box-shadow: 0 0 0 3px rgba(0, 0, 0, 0), 0 0 0 4px rgba(214, 172, 88, .35); pointer-events: none; }
.${MZ}-cr-lyre { position: absolute; left: 127px; top: 34px; width: 56px; height: 66px; }
.${MZ}-cr-plate { position: absolute; left: 95px; top: 114px; width: 120px; height: 40px; gap: 3px; }
.${MZ}-cr-plate b { font: 600 15px/1 var(--sc-caps); letter-spacing: .14em; padding-left: .14em; }
.${MZ}-cr-plate b.zh { font: 700 12px/1 var(--serif); letter-spacing: .22em; padding-left: .22em; }
.${MZ}-flip { position: absolute; top: 112px; width: 44px; height: 44px; margin: 0; padding: 0; border: 0; background: none; color: #e0b862; font: 600 40px/40px var(--latin); text-shadow: 0 1px 0 rgba(0, 0, 0, .6), 0 -1px 0 rgba(255, 230, 170, .25); -webkit-tap-highlight-color: transparent; cursor: pointer; }
.${MZ}-flip.l { left: 40px; } .${MZ}-flip.r { right: 40px; }
.${MZ}-flip:disabled { opacity: .3; }
.${MZ}-empty-card { position: absolute; left: 70px; top: 228px; width: 250px; height: 150px; z-index: 2; box-sizing: border-box; padding: 26px 22px 0; text-align: center; transform: rotate(-1.5deg); transform-origin: 50% 100%;
  background: radial-gradient(90% 70% at 30% 20%, #f7f0e0, #ece1c9 70%, #e2d4b6); box-shadow: inset 0 0 0 1px rgba(120, 90, 50, .28), 0 2px 3px rgba(40, 15, 5, .35); }
.${MZ}-empty-card::before { content: ""; position: absolute; inset: 7px; border: 1px solid rgba(122, 38, 30, .55); pointer-events: none; }
.${MZ}-empty-card b { display: block; font: 600 11.5px/1 var(--sc-caps); letter-spacing: .34em; padding-left: .34em; color: #6a1d18; }
.${MZ}-empty-card p { margin: 16px 0 0; font: 600 15px/1.7 var(--serif); letter-spacing: .08em; color: #2b1a10; }
.${MZ}-fly { position: absolute; left: 0; top: 0; z-index: 10; transform-origin: 120px 120px; will-change: transform; }

/* ——— 全部唱片頁（書桌）——— */
.${MZ}-al-scroll { position: absolute; inset: 0; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: pan-y; z-index: 1; }
.${MZ}-al-size { position: relative; width: 100%; overflow: hidden; }
.${MZ}-al-desk { background: linear-gradient(rgba(50, 14, 6, .3), rgba(30, 8, 3, .45)), ${WOOD}, #4a1a0e; }
.${MZ}-al-desk::before { content: ""; position: absolute; left: -500px; right: -500px; top: -2000px; bottom: -2000px; z-index: -1; background: linear-gradient(rgba(50, 14, 6, .3), rgba(30, 8, 3, .45)), ${WOOD}, #4a1a0e; }
.${MZ}-al-leather { position: absolute; left: 12px; right: 12px; top: 96px; bottom: 26px; border-radius: 3px;
  background: radial-gradient(70% 30% at 50% 0, rgba(255, 190, 120, .16), rgba(255, 190, 120, 0)), linear-gradient(rgba(92, 16, 26, .72), rgba(64, 10, 18, .78)), url(assets/shelf/leather.jpg) 0 0 / 200px auto, #5a1420;
  box-shadow: inset 0 0 0 1px rgba(20, 2, 4, .6), inset 0 2px 8px rgba(10, 0, 2, .5), 0 1px 0 rgba(255, 220, 170, .15); }
.${MZ}-al-leather::before, .${MZ}-al-leather::after { content: ""; position: absolute; border: 1px solid rgba(214, 172, 88, .75); pointer-events: none; }
.${MZ}-al-leather::before { inset: 8px; } .${MZ}-al-leather::after { inset: 12px; border-color: rgba(214, 172, 88, .4); }
.${MZ}-al-head { position: absolute; left: 105px; top: 22px; width: 180px; height: 50px; gap: 5px; }
.${MZ}-al-head b { font: 700 16px/1 var(--serif); letter-spacing: .4em; padding-left: .4em; }
.${MZ}-al-it { position: absolute; display: block; width: 170px; height: 170px; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.${MZ}-al-it > .${MZ}-slv { transform: scale(.68); transform-origin: 0 0; box-shadow: inset 0 0 0 1px rgba(120, 90, 50, .28), inset 0 0 18px rgba(150, 110, 60, .18), 0 2px 2px rgba(20, 4, 2, .45), 0 10px 18px -6px rgba(10, 2, 0, .6); }
.${MZ}-al-empty { position: absolute; left: 50px; top: 150px; width: 290px; height: 160px; transform: rotate(-1.2deg); }
.${MZ}-al .${MZ}-dim, .${MZ}-al .${MZ}-glow { z-index: 5; }
.${MZ}-al .${MZ}-veil { z-index: 6; }
.${MZ}-dk .${MZ}-veil { z-index: 5; }

/* ——— 唱盤頁（近看留聲機）——— */
.${MZ}-dk .${MZ}-stage { height: 760px; }
.${MZ}-dk-cab { position: absolute; left: -500px; width: 1390px; top: 286px; height: 270px; z-index: 0;
  background: linear-gradient(#c9a050 0 1.5px, rgba(40, 12, 4, .55) 1.5px 3px, rgba(0, 0, 0, 0) 3px), radial-gradient(34% 16% at 50% 90%, rgba(20, 5, 0, .55), rgba(20, 5, 0, 0)), linear-gradient(rgba(20, 6, 2, .35), rgba(255, 220, 170, .1) 70%, rgba(255, 220, 170, .16)), linear-gradient(rgba(40, 10, 4, .5), rgba(70, 22, 10, .25)), ${WOOD}, #4a1a0e; box-shadow: inset 0 1px 0 rgba(255, 220, 170, .25), 0 -2px 6px rgba(60, 30, 10, .2); }
.${MZ}-dk-edge { position: absolute; left: -500px; width: 1390px; top: 556px; height: 16px; z-index: 0; background: ${GOLD}; box-shadow: 0 3px 6px rgba(20, 4, 0, .45); }
.${MZ}-dk-doors { position: absolute; left: -500px; width: 1390px; top: 572px; height: 420px; z-index: 0; background: linear-gradient(rgba(10, 2, 0, .5), rgba(30, 8, 3, .2) 30px, rgba(20, 5, 1, .3)), ${WOOD}, #4a1a0e; }
.${MZ}-dk-door { position: absolute; top: 600px; width: 150px; height: 300px; z-index: 0; border: 1px solid rgba(214, 172, 88, .75); border-radius: 2px; box-shadow: 0 0 0 4px rgba(0, 0, 0, 0), 0 0 0 5px rgba(214, 172, 88, .3), inset 0 0 12px rgba(10, 2, 0, .4); }
.${MZ}-dk-door.l { left: 36px; } .${MZ}-dk-door.r { right: 36px; }
.${MZ}-dk-door .${MZ}-lyre { position: absolute; top: 30px; width: 40px; height: 48px; }
.${MZ}-dk-door.l .${MZ}-lyre { right: 10px; } .${MZ}-dk-door.r .${MZ}-lyre { left: 10px; }
.${MZ}-dk-plane { position: absolute; left: 25px; top: 130px; width: 340px; height: 300px; transform-origin: 50% 100%; transform: perspective(1100px) rotateX(42deg); }
.${MZ}-dk-top { z-index: 2; border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(20, 5, 0, .6), inset 0 0 0 9px rgba(0, 0, 0, 0), inset 0 0 30px rgba(10, 2, 0, .35); }
.${MZ}-dk-top::before { content: ""; position: absolute; inset: 9px; border: 1.5px solid rgba(214, 172, 88, .85); border-radius: 2px; pointer-events: none; }
.${MZ}-dk-well { position: absolute; left: 34px; top: 24px; width: 272px; height: 272px; border-radius: 50%; background: radial-gradient(circle, #160603 62%, #2a0d05); box-shadow: inset 0 3px 10px rgba(0, 0, 0, .8), 0 0 0 2px rgba(214, 172, 88, .55); }
.${MZ}-dk-mat { position: absolute; left: 42px; top: 32px; width: 256px; height: 256px; border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 0, 0, 0) 60%, rgba(0, 0, 0, .35)), linear-gradient(rgba(110, 18, 30, .5), rgba(80, 10, 20, .55)), url(assets/shelf/velvet.jpg) 0 0 / 120px auto, #7a1424;
  box-shadow: 0 0 0 3px #b48a3c, 0 0 0 4px #4a2c08, 0 4px 8px rgba(0, 0, 0, .6); }
.${MZ}-dk-spindle { position: absolute; left: 166px; top: 156px; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff, #b9bcc0 50%, #555); }
.${MZ}-dk-corner { position: absolute; width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 38% 34%, #fbe7a6, #b8862f 55%, #6a4512); box-shadow: 0 1px 2px rgba(0, 0, 0, .6); }
.${MZ}-dk-dplane { z-index: 6; pointer-events: none; }
.${MZ}-dk-dplane .${MZ}-disc { left: 50px; top: 40px; }
.${MZ}-dk-sheen { position: absolute; left: 50px; top: 40px; width: 240px; height: 240px; border-radius: 50%; pointer-events: none;
  background: conic-gradient(from 200deg, rgba(255, 255, 255, 0) 0 8%, rgba(255, 245, 225, .16) 13%, rgba(255, 255, 255, 0) 19% 50%, rgba(255, 245, 225, .12) 63%, rgba(255, 255, 255, 0) 69%); }
.${MZ}-dk-sheen::after { content: ""; position: absolute; left: 32%; top: 32%; width: 36%; height: 36%; border-radius: 50%; background: radial-gradient(circle at 40% 30%, rgba(255, 255, 255, .12), rgba(255, 255, 255, 0) 60%); }
.${MZ}-dk-aplane { z-index: 7; pointer-events: none; }
.${MZ}-arm { position: absolute; left: 290px; top: 30px; width: 40px; height: 40px; transform-origin: 20px 20px; transform: rotate(0deg); transition: transform 1.1s cubic-bezier(.3, .7, .2, 1); }
.${MZ}-arm-rod { position: absolute; left: 16px; top: 18px; width: 8px; height: 196px; border-radius: 4px; background: linear-gradient(90deg, #7a5214, #f6e3a0 42%, #c99a3c 60%, #6e4a12); box-shadow: 4px 6px 5px -2px rgba(10, 2, 0, .55); }
.${MZ}-arm-head { position: absolute; left: 9px; top: 204px; width: 22px; height: 32px; border-radius: 3px 3px 6px 6px; background: linear-gradient(90deg, #2a2a2a, #6a6a6a 45%, #1c1c1c); box-shadow: inset 0 0 0 1px rgba(214, 172, 88, .7), 4px 6px 5px -2px rgba(10, 2, 0, .5); }
.${MZ}-arm-cw { position: absolute; left: 8px; top: -26px; width: 24px; height: 26px; border-radius: 4px; background: linear-gradient(90deg, #6e4a12, #f1da95 45%, #a5772c 70%, #5a3c12); }
.${MZ}-arm-boss { position: absolute; left: 0; top: 0; width: 40px; height: 40px; border-radius: 50%; background: radial-gradient(circle at 38% 34%, #fff2c0, #d4a64c 45%, #7a5214 80%); box-shadow: 0 0 0 2px #5a3c12, 0 4px 6px rgba(10, 2, 0, .6); }
.${MZ}-dk.playing .${MZ}-arm { transform: rotate(23deg); }
@keyframes ${MZ}-spin { to { transform: rotate(360deg); } }
.${MZ}-dk.playing .${MZ}-dk-dplane .${MZ}-disc { animation: ${MZ}-spin 1.8s linear infinite; }
.${MZ}-horn { position: absolute; left: 0; top: -70px; width: 390px; height: 350px; z-index: 3; overflow: visible; pointer-events: none; }
.${MZ}-dk-front { position: absolute; left: 25px; top: 430px; width: 340px; height: 96px; z-index: 4; border-radius: 0 0 3px 3px; box-shadow: inset 0 0 0 1px rgba(20, 5, 0, .6), inset 0 2px 0 rgba(255, 210, 150, .22), 0 6px 10px rgba(20, 5, 0, .45); }
.${MZ}-dk-front::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 4px; background: ${GOLD}; opacity: .9; }
.${MZ}-dk-plate { position: absolute; left: 30px; top: 14px; width: 280px; height: 70px; padding: 0 16px; gap: 4px; }
.${MZ}-dk-plate::before, .${MZ}-dk-plate::after { content: ""; position: absolute; top: 50%; width: 5px; height: 5px; margin-top: -2.5px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fbe7a6, #8a6220 70%); box-shadow: 0 0 0 .5px rgba(60, 35, 5, .6); }
.${MZ}-dk-plate::before { left: 7px; } .${MZ}-dk-plate::after { right: 7px; }
.${MZ}-dk-by { font: 600 10px/1.1 var(--sc-caps); letter-spacing: .26em; padding-left: .26em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.${MZ}-dk-work { font: 700 19px/1.15 var(--serif); letter-spacing: .14em; padding-left: .14em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.${MZ}-dk-work.long { font-size: 15px; letter-spacing: .08em; }
.${MZ}-dk-orig { font: italic 500 11px/1.15 var(--latin); letter-spacing: .02em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.${MZ}-dk-orig:empty { display: none; }
.${MZ}-dk-read { position: absolute; left: 140px; top: 548px; width: 110px; height: 30px; z-index: 4; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.${MZ}-dk-read span { font: 700 11.5px/1 var(--serif); letter-spacing: .34em; padding-left: .34em; }
.${MZ}-dk-hit { position: absolute; left: 62px; top: 236px; width: 266px; height: 196px; z-index: 8; margin: 0; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.${MZ}-dk-miss { position: absolute; left: 30px; top: 14px; width: 280px; height: 70px; padding: 0 14px; gap: 6px; }
.${MZ}-dk-miss b { font: 700 14px/1.2 var(--serif); letter-spacing: .1em; white-space: normal; text-align: center; }
.${MZ}-dk-miss a { font: 700 11px/1 var(--serif); letter-spacing: .3em; padding-left: .3em; color: #6a1d18; text-decoration: none; }
`;
if (typeof document !== "undefined" && !document.querySelector(`style[data-${MZ}-sub]`)) {
  const s = document.createElement("style"); s.setAttribute(`data-${MZ}-sub`, ""); s.textContent = MZ_STYLE; document.head.append(s);
}

// 頁面之間的接力（頁面自己的轉場）：誰離開、去哪、黑膠在螢幕上的位置。1.5 秒內有效。
let came = null;
const handed = (from, date) => (came && came.from === from && performance.now() - came.t < 1500 && (!date || came.date === date) ? came : null);
// 安全區（上方狀態列）：探一次
let safeTop = -1;
const topInset = (root) => {
  if (safeTop >= 0) return safeTop;
  const pr = document.createElement("i");
  pr.style.cssText = "position:absolute;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none";
  root.append(pr); safeTop = pr.offsetHeight; pr.remove();
  return safeTop;
};
// 版面：舞台（設計寬 390）照 root 縮放。H＝舞台高，E＝最下面一樣要點、要讀的東西的下緣。版面照「播放列 130 px 也蓋不到 E」排，
// 而且跟播放列開關無關（root 會因 --dock-h 變矮；算的時候把它加回去），所以播放列一開只是蓋住下面的裝飾，什麼都不跳。
function layStage(root, stage, H, E) {
  const html = document.documentElement, dockOn = html.classList.contains("dock-on");
  const dock = dockOn ? parseFloat(getComputedStyle(html).getPropertyValue("--dock-h")) || 0 : 0;
  const w = root.clientWidth || 402, full = (root.clientHeight || 700) + dock, top = topInset(root);
  const s = Math.max(.5, Math.min((w - 8) / 390, (full - top - 130) / E, (full - top) / H, 1.25));
  const L = (w - 390 * s) / 2, T = top + Math.max(0, Math.min((full - top - H * s) / 2, full - 130 - top - E * s));
  stage.style.transform = `translate(${n1(L)}px,${n1(T)}px) scale(${s.toFixed(4)})`;
  return { s, L, T, w };
}
const watchImgs = (el) => {
  for (const im of el.querySelectorAll(`.${MZ}-slv-win img`)) {
    if (im.complete && im.naturalWidth) im.classList.add(`${MZ}-in`);
    else { im.addEventListener("load", () => im.classList.add(`${MZ}-in`), { once: true }); im.addEventListener("error", () => { im.remove(); }, { once: true }); }
  }
};
// 封套與黑膠
function mzSleeve(r, no, lazy = false) {
  const n = workName(r.a), src = pic(r.a), name = bare(piece(n)), len = [...name].length;
  const fs = Math.max(11, Math.min(21, Math.floor(214 / Math.max(1, len) / 1.1)));
  return `<span class="${MZ}-slv"><span class="${MZ}-slv-head">Rotkehlchen<i></i></span>
    <span class="${MZ}-slv-win">${src ? `<img src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer"${lazy ? ' loading="lazy"' : ""}>` : `<i>${LYRE}</i>`}</span>
    <b class="${MZ}-slv-name" style="font-size:${fs}px">${esc(name)}</b>${n.by ? `<span class="${MZ}-slv-by">${esc(n.by)}</span>` : ""}
    <span class="${MZ}-slv-foot">Schallplatte Nº ${no}</span><i class="${MZ}-warm"></i></span>`;
}
const mzDisc = (r) => { const n = workName(r.a); return `<i class="${MZ}-disc"><i class="${MZ}-disc-lab"><u>Rotkehlchen</u><b>${esc(bare(piece(n)))}</b><em>${esc(n.by)}</em></i></i>`; };
const animate = (el, frames, o) => { try { return el.animate(frames, o); } catch { return null; } };
const finished = (a) => (a ? a.finished.catch(() => {}) : Promise.resolve());

// ——— #/records/crate：唱片箱 ———
// list（app.js records()，新的在前）、fresh（新到那張的日期或 ""，app.js 已 toFront）、seen（saw：記下看過）、back（房間站，"#/records"）、site
export function recordsCrateView(main, { list, fresh = "", seen = () => {}, back = "#/records", site = "" }) {
  const N = list.length;
  let at = N ? Math.max(0, list.findIndex((r) => r.date === frontDate)) : 0;
  if (N) frontDate = list[at].date;
  const roman = N ? ROMAN(N) : "";
  main.innerHTML = `<div class="${MZ}-sv ${MZ}-cr" tabindex="-1" aria-label="唱片箱${N > 1 ? "，左右滑換一張" : ""}"><h1 class="${MZ}-sr">唱片箱</h1><p class="${MZ}-sr" aria-live="polite" data-live></p>${MZ_DEFS}
    <div class="${MZ}-stage">
      <i class="${MZ}-rail"></i><i class="${MZ}-wains"></i><i class="${MZ}-floor"></i><i class="${MZ}-tb-shadow"></i>
      <i class="${MZ}-tb-leg ${MZ}-wood" style="left:40px"></i><i class="${MZ}-tb-leg ${MZ}-wood" style="left:334px"></i>
      <div class="${MZ}-crate"><i class="${MZ}-cr-in"></i><i class="${MZ}-cr-post l ${MZ}-wood"></i><i class="${MZ}-cr-post r ${MZ}-wood"></i></div>
      <div class="${MZ}-stack"></div>
      ${N ? "" : `<div class="${MZ}-empty-card"><b>Rotkehlchen</b><p>讀完一篇古典音樂，<br>就會收進一張唱片。</p></div>`}
      <div class="${MZ}-cr-front ${MZ}-wood"><span class="${MZ}-cr-lyre">${LYRE}</span>
        <span class="${MZ}-brass ${MZ}-cr-plate">${N ? `<span class="${MZ}-cut">Schallplatten</span><b>${roman}</b>` : `<b class="zh">還沒有唱片</b>`}</span>
        ${N > 1 ? `<button type="button" class="${MZ}-flip l" data-sv-turn="-1" aria-label="較新的一張">‹</button><button type="button" class="${MZ}-flip r" data-sv-turn="1" aria-label="較舊的一張">›</button>` : ""}</div>
      <i class="${MZ}-tb-top ${MZ}-wood"></i>
      <div class="${MZ}-tb-apron ${MZ}-wood">${N > 1 ? `<a class="${MZ}-drawer l ${MZ}-wood" href="#/records/all" data-records-all><span class="${MZ}-brass"><span>全部唱片</span></span><i class="${MZ}-pull"></i></a><button type="button" class="${MZ}-drawer r ${MZ}-wood" data-records-rand><span class="${MZ}-brass"><span>隨機一張</span></span><i class="${MZ}-pull"></i></button>` : ""}</div>
      <i class="${MZ}-veil"></i>
    </div>
    <i class="${MZ}-glow" aria-hidden="true"></i><i class="${MZ}-dim" aria-hidden="true"></i>
    <a class="sc-back ${MZ}-back" data-sv-back href="${esc(back)}" aria-label="返回">${MZ_BACK}</a></div>`;
  const root = main.querySelector(`.${MZ}-cr`), stage = root.querySelector(`.${MZ}-stage`), stack = root.querySelector(`.${MZ}-stack`), veil = root.querySelector(`.${MZ}-veil`);
  const live = root.querySelector("[data-live]"), prevB = root.querySelector(`.${MZ}-flip.l`), nextB = root.querySelector(`.${MZ}-flip.r`);
  let G = layStage(root, stage, 740, 612);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { G = layStage(root, stage, 740, 612); }) : null;
  ro?.observe(root);
  document.title = `唱片箱｜${site}`;
  const slots = new Map(); // k → slot element
  let off = false, p = 0, ovr = null, busy = false;
  const make = (k) => {
    if (k < 0 || k >= N) return null;
    let el = slots.get(k);
    if (el) return el;
    const r = list[k], t = document.createElement("div");
    t.innerHTML = `<a class="${MZ}-slot" href="#/records/${esc(r.date)}" data-k="${k}" aria-label="${esc(workName(r.a).work)}，第 ${k + 1} 張，共 ${N} 張，放上唱盤">${mzDisc(r)}${mzSleeve(r, N - k)}<i class="${MZ}-shade"></i></a>`;
    el = t.firstElementChild; el.inert = true; el.setAttribute("aria-hidden", "true");
    stack.append(el); slots.set(k, el); watchImgs(el);
    return el;
  };
  // c＝這張離「最前面」差幾張（0 最前面，1..5 後面，負的是翻過去、從左上抽走的）
  const poseOf = (c) => {
    if (c < 0) { const e = Math.min(1, -c); return { x: 52 - 330 * e * e, y: 116 - 200 * e + 70 * e * e, r: -1.6 - 12 * e, k: 1, sh: 0, o: clamp(1 - (e - .3) / .6, 0, 1), pk: 1, z: 40 }; }
    const a = Math.min(c, 1), b = Math.max(0, c - 1);
    return { x: 52 + 9 * c, y: 116 + 52 * a + 3 * b, r: -1.6 * (1 - a) + .25 * c, k: 1 - .012 * c, sh: Math.min(.62, .17 * a + .09 * b), o: c > 5 ? clamp(6 - c, 0, 1) : 1, pk: 1 - a, z: 30 - Math.round(c * 4) };
  };
  let lift = null; // 新到（或從全部唱片回來）：那張先提在上面，到了才落下 { y, r }
  const place = (k, el) => {
    let c = k - at + p;
    if (ovr && k === ovr.k) c = ovr.c; else if (ovr && k === ovr.hide) c = 9;
    const q = poseOf(c), up = lift && k === at ? lift : null;
    el.style.transform = `translate(${n1(q.x)}px,${n1(q.y + (up ? up.y : 0))}px) rotate(${n1(q.r + (up ? up.r : 0))}deg) scale(${q.k.toFixed(3)})`;
    el.style.opacity = q.o < 1 ? q.o.toFixed(3) : "";
    el.style.zIndex = String(q.z);
    const sh = el.lastElementChild; if (sh) sh.style.opacity = q.sh ? q.sh.toFixed(3) : "0";
    const d = el.firstElementChild; if (d) d.style.transform = q.pk < 1 ? `translateY(${n1(112 * (1 - q.pk))}px)` : "";
  };
  const poseAll = () => { for (const [k, el] of slots) place(k, el); };
  const rest = () => {
    if (!N) return;
    for (const [k, el] of slots) if (k < at - 1 || k > at + 5) { el.remove(); slots.delete(k); }
    for (let k = at - 1; k <= at + 5; k++) make(k);
    p = 0; ovr = null; poseAll();
    for (const [k, el] of slots) { const cur = k === at; el.inert = !cur; el.setAttribute("aria-hidden", String(!cur)); }
    if (prevB) prevB.disabled = at === 0;
    if (nextB) nextB.disabled = at === N - 1;
    if (live) live.textContent = `${workName(list[at].a).work}，第 ${at + 1} 張，共 ${N} 張`;
  };
  rest();
  // 跑一段：fn(t) 每格叫一次（t 0..1），ms 後收尾；幾段可以同時跑（幕淡掉、唱片落下），離開時全部停
  const anims = new Set();
  const run = (ms, fn) => new Promise((res) => {
    if (!ms) { fn(1); res(); return; }
    const t0 = performance.now(), a = { id: 0 };
    const step = (now) => { if (off) { anims.delete(a); res(); return; } const t = Math.min(1, (now - t0) / ms); fn(t); if (t < 1) a.id = requestAnimationFrame(step); else { anims.delete(a); res(); } };
    a.id = requestAnimationFrame(step); anims.add(a);
  });
  const settleTo = (i, dir, ms) => {
    const p0 = p, p1 = dir > 0 ? -1 : dir < 0 ? 1 : 0;
    return run(ms, (t) => { p = p0 + (p1 - p0) * easeOut(t); poseAll(); }).then(() => {
      if (off) return;
      if (dir) { at = i; frontDate = list[at].date; }
      rest();
    });
  };
  // 隨機一張：最多翻六張過去（中間平均挑幾張），留 j 在最前面
  const riffle = async (j) => {
    const from = at, dir = j > from ? 1 : -1, steps = calm() ? 1 : Math.min(6, Math.abs(j - from));
    for (let n = 1; n <= steps && !off; n++) {
      const b = n < steps ? from + Math.round(((j - from) * n) / steps) : j;
      if (b === at) continue;
      const near = at + dir;
      make(b);
      if (b !== near) { ovr = { k: b, c: dir, hide: near }; }
      const ms = calm() ? 0 : n === steps ? 260 : 95;
      await run(ms, (t) => { const e = n === steps ? easeOut(t) : t; p = -dir * e; if (ovr) ovr.c = dir * (1 - e); poseAll(); });
      if (off) return;
      at = b; frontDate = list[at].date; rest();
    }
  };
  const stop = mountSub(root, {
    back,
    pages: N > 1 ? {
      n: N, at,
      drag(pp) { p = pp; poseAll(); },
      settle(i, dir, how) {
        if (Math.abs(i - at) > 1) return riffle(i);
        return settleTo(i, dir, how?.ms ?? 300);
      },
      prep(i) { make(i); },
    } : null,
    onArrive() {
      if (off) return;
      const fromAll = handed("all"), fromDeck = handed("deck", N ? list[at].date : "");
      came = null;
      if (fresh && !calm()) { seen(); dropIn(900); }
      else if (fresh) seen();
      else if (fromAll && !calm()) { run(320, (t) => { veil.style.opacity = (1 - easeOut(t)).toFixed(3); }).then(() => { veil.style.opacity = ""; }); dropIn(620); }
      else if (fromDeck && !calm()) {
        const sl = slots.get(at), d = sl?.firstElementChild;
        run(460, (t) => { const e = easeOut(t); veil.style.opacity = (1 - e).toFixed(3); if (d) d.style.transform = `translateY(${n1(-90 * (1 - e))}px)`; }).then(() => { veil.style.opacity = ""; if (d) d.style.transform = ""; });
      }
    },
    onLeave() { off = true; for (const a of anims) cancelAnimationFrame(a.id); anims.clear(); ro?.disconnect(); },
  });
  // 新到／從全部唱片回來：那張從上面放進箱子最前面（落下、輕輕擺一下）
  function dropIn(ms) {
    if (!N) return;
    lift = { y: -170, r: -3.5 }; place(at, slots.get(at));
    run(ms, (t) => {
      const e = t < .6 ? easeOut(t / .6) : 1, w = t < .6 ? 0 : Math.sin(((t - .6) / .4) * Math.PI) * (1 - (t - .6) / .4);
      lift = { y: -170 * (1 - e), r: -3.5 * (1 - e) + 1.1 * w };
      const el = slots.get(at); if (el) place(at, el);
    }).then(() => { lift = null; const el = slots.get(at); if (el) place(at, el); });
  }
  // 起手：從全部唱片回來、從唱盤回來，第一格就是轉場的起點（不閃）
  if (N && !calm()) {
    if (fresh || handed("all")) { lift = { y: -170, r: -3.5 }; place(at, slots.get(at)); if (handed("all")) { veil.style.opacity = "1"; root.classList.add(`${MZ}-hand`); } }
    else if (handed("deck", list[at].date)) { veil.style.opacity = "1"; root.classList.add(`${MZ}-hand`); const d = slots.get(at)?.firstElementChild; if (d) d.style.transform = "translateY(-90px)"; }
  }
  // 點：最前面那張＝放上唱盤；抽屜＝全部唱片、隨機一張
  root.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-records-rand]")) {
      e.preventDefault();
      if (N < 2 || busy) return;
      let j; do j = Math.floor(Math.random() * N); while (j === at);
      stop.go(j);
      return;
    }
    const all = t.closest("[data-records-all]");
    if (all) {
      e.preventDefault();
      if (busy) return;
      if (calm()) { location.hash = "#/records/all"; return; }
      busy = true; came = { from: "crate", to: "all", t: performance.now() };
      run(200, (x) => { veil.style.opacity = easeOut(x).toFixed(3); }).then(() => { if (!off) { came.t = performance.now(); location.hash = "#/records/all"; } });
      return;
    }
    const sl = t.closest(`.${MZ}-slot`);
    if (!sl) return;
    e.preventDefault();
    if (busy || Number(sl.dataset.k) !== at || p !== 0) return;
    toDeck(sl);
  });
  // 唱片箱→唱盤：黑膠從封套抽出、往上提，四周淡成牆色；唱盤頁接著讓它落到轉盤上
  function toDeck(sl) {
    const r = list[at], href = `#/records/${r.date}`;
    if (calm() || !sl) { location.hash = href; return; }
    busy = true;
    const d = sl.firstElementChild, q = poseOf(0), rad = (q.r * Math.PI) / 180;
    const cx = q.x + 125 * Math.cos(rad) - 8 * Math.sin(rad), cy = q.y + 125 * Math.sin(rad) + 8 * Math.cos(rad); // 黑膠中心（slot 裡的 125, 8）
    const fly = document.createElement("div");
    fly.className = `${MZ}-fly`; fly.innerHTML = mzDisc(r); fly.firstElementChild.style.cssText = "left:0;top:0";
    fly.style.transform = `translate(${n1(cx - 120)}px,${n1(cy - 120)}px) rotate(${n1(q.r)}deg)`;
    stage.append(fly);
    if (d) d.style.opacity = "0";
    run(300, (t) => {
      const e = ease(t);
      fly.style.transform = `translate(${n1(cx - 120)}px,${n1(cy - 120 - 104 * e)}px) rotate(${n1(q.r * (1 - e))}deg) scale(${(1 + .04 * e).toFixed(3)})`;
      veil.style.opacity = Math.min(1, t * 1.25).toFixed(3);
    }).then(() => {
      if (off) return;
      const b = fly.getBoundingClientRect();
      came = { from: "crate", to: "deck", date: r.date, cx: b.left + b.width / 2, cy: b.top + b.height / 2, d: 240 * 1.04 * G.s, t: performance.now() };
      location.hash = href;
    });
  }
  return stop;
}

// ——— #/records/all：全部唱片攤在書桌上 ———
// list、routed（app.js：這一頁載入以後換過網址沒有；有才 history.back）、site
export function recordsSpreadView(main, { list, routed = () => 0, site = "" }) {
  const N = list.length, rows = Math.ceil(N / 2), H = N ? 112 + rows * 162 + 70 : 420;
  const items = list.map((r, k) => {
    const { rot, dx } = askew(r.date), col = k % 2, row = Math.floor(k / 2);
    return `<a class="${MZ}-al-it" href="#/records/crate" data-front="${esc(r.date)}" aria-label="${esc(workName(r.a).work)}，放到唱片箱最前面" style="left:${22 + col * 180 + dx}px;top:${108 + row * 162}px;transform:rotate(${rot.toFixed(1)}deg);z-index:${N - k}">${mzSleeve(r, N - k, k > 5)}</a>`;
  }).join("");
  main.innerHTML = `<div class="${MZ}-sv ${MZ}-al" tabindex="-1" aria-label="全部唱片"><h1 class="${MZ}-sr">全部唱片</h1>${MZ_DEFS}
    <div class="${MZ}-al-scroll"><div class="${MZ}-al-size"><div class="${MZ}-stage ${MZ}-al-desk" style="height:${H}px">
      <i class="${MZ}-al-leather"></i>
      <span class="${MZ}-brass ${MZ}-al-head"><span class="${MZ}-cut">Alle Schallplatten${N ? ` · ${ROMAN(N)}` : ""}</span><b>全部唱片</b></span>
      ${N ? items : `<div class="${MZ}-empty-card ${MZ}-al-empty"><b>Rotkehlchen</b><p>讀完一篇古典音樂，<br>就會收進一張唱片。</p></div>`}
    </div></div></div>
    <i class="${MZ}-glow" aria-hidden="true"></i><i class="${MZ}-dim" aria-hidden="true"></i><i class="${MZ}-veil"></i>
    <a class="sc-back ${MZ}-back" data-sv-back href="#/records/crate" aria-label="返回">${MZ_BACK}</a></div>`;
  const root = main.querySelector(`.${MZ}-al`), sc = root.querySelector(`.${MZ}-al-scroll`), size = root.querySelector(`.${MZ}-al-size`), stage = root.querySelector(`.${MZ}-stage`), veil = root.querySelector(`.${MZ}-veil`);
  const lay = () => { const w = sc.clientWidth || 402, s = Math.max(.5, Math.min((w - 8) / 390, 1.25)), h = Math.max(H, Math.ceil((sc.clientHeight || 700) / s)); stage.style.height = `${h}px`; stage.style.transform = `translate(${n1((w - 390 * s) / 2)}px,0) scale(${s.toFixed(4)})`; size.style.height = `${Math.ceil(h * s)}px`; }; // 張數少時書桌也鋪滿整頁
  lay();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(lay) : null;
  ro?.observe(root);
  watchImgs(root);
  document.title = `全部唱片｜${site}`;
  let off = false, busy = false;
  const fromCrate = handed("crate") && !calm();
  if (fromCrate) { veil.style.opacity = "1"; root.classList.add(`${MZ}-hand`); }
  // 捲動的那塊：上下滑歸捲動（不是往上滑返回）；返回鍵照樣能用
  const own = (e) => { if (sc.scrollHeight > sc.clientHeight + 1) e.stopPropagation(); };
  sc.addEventListener("pointerdown", own);
  const stop = mountSub(root, {
    back: "#/records/crate",
    onArrive() {
      if (off || !fromCrate) return;
      came = null;
      const t0 = performance.now(), step = (now) => { if (off) return; const t = Math.min(1, (now - t0) / 300); veil.style.opacity = (1 - easeOut(t)).toFixed(3); if (t < 1) requestAnimationFrame(step); else veil.style.opacity = ""; };
      requestAnimationFrame(step);
    },
    onLeave() { off = true; ro?.disconnect(); sc.removeEventListener("pointerdown", own); },
  });
  root.addEventListener("click", (e) => {
    const a = e.target.closest("[data-front]"); if (!a) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    frontDate = a.dataset.front;
    const go = () => { if (off) return; came = { from: "all", date: frontDate, t: performance.now() }; if (routed()) history.back(); else location.hash = "#/records/crate"; };
    if (calm()) { go(); return; }
    const base = a.style.transform;
    const t0 = performance.now(), step = (now) => {
      if (off) return;
      const t = Math.min(1, (now - t0) / 220), e2 = easeOut(t);
      a.style.transform = `${base} translateY(${n1(-10 * e2)}px) scale(${(1 + .05 * e2).toFixed(3)})`;
      veil.style.opacity = Math.max(0, (t - .25) / .75).toFixed(3);
      if (t < 1) requestAnimationFrame(step); else go();
    };
    a.style.zIndex = "999";
    requestAnimationFrame(step);
  });
  return stop;
}

// ——— #/records/<日期>：唱盤 ———
// r（這一張，沒有就是 null＝還沒收進來）、date、linked（Spotify 登入了沒）、article(date, col)、resolve、play（spPlay）、canStream、preloadPlayer、site。
// 播放邏輯照舊（app.js 原本的 viewRecord 一字一句搬過來）：spPlay 在點唱片那一下的 click 裡同步叫；找錄音還沒回來說「唱片還在找錄音，請再點一次」；
// 沒登入或找不到：音樂盒（playRecord／boxBusy），不然唱片空轉。離開這頁不停音樂（這裡不碰播放器）。
const HORN = `<svg class="${MZ}-horn" viewBox="0 -70 390 350" aria-hidden="true"><defs>
  <radialGradient id="musikzimmer-bell" cx=".6" cy=".62" r=".62"><stop offset="0" stop-color="#1c0e02"/><stop offset=".16" stop-color="#4a2a0a"/><stop offset=".42" stop-color="#9c6b22"/><stop offset=".72" stop-color="#dcb45e"/><stop offset=".93" stop-color="#f7e3a2"/><stop offset="1" stop-color="#c79a42"/></radialGradient>
  <linearGradient id="musikzimmer-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".4" stop-color="#d6a84e"/><stop offset=".7" stop-color="#8a5a1a"/><stop offset="1" stop-color="#e8c56c"/></linearGradient>
  <linearGradient id="musikzimmer-neck" gradientUnits="userSpaceOnUse" x1="236" y1="140" x2="262" y2="124"><stop offset="0" stop-color="#7a5012"/><stop offset=".45" stop-color="#f6e2a0"/><stop offset=".7" stop-color="#c99a3c"/><stop offset="1" stop-color="#6a4410"/></linearGradient>
  <radialGradient id="musikzimmer-hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe8" stop-opacity=".75"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient></defs>
  <path d="M206 112C250 140 296 182 309 252" fill="none" stroke="url(#musikzimmer-neck)" stroke-width="15" stroke-linecap="round"/>
  <path d="M207 106C252 135 300 178 314 248" fill="none" stroke="#fff4cc" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
  <ellipse cx="309" cy="252" rx="11" ry="6" fill="url(#musikzimmer-rim)"/>
  <g transform="rotate(-14 150 70)"><ellipse cx="150" cy="70" rx="131" ry="108" fill="url(#musikzimmer-rim)"/><ellipse cx="150" cy="70" rx="124" ry="102" fill="url(#musikzimmer-bell)"/><g fill="none" stroke="#5a360a" stroke-opacity=".32" stroke-width="1.3"><path d="M175 95L274.0 70.0"/><path d="M175 95L245.0 135.6"/><path d="M175 95L171.5 170.5"/><path d="M175 95L88.0 158.3"/><path d="M175 95L33.5 104.9"/><path d="M175 95L33.5 35.1"/><path d="M175 95L88.0 -18.3"/><path d="M175 95L171.5 -30.5"/><path d="M175 95L245.0 4.4"/></g><g fill="none" stroke="#fff3cc" stroke-opacity=".18" stroke-width="1" transform="translate(1.6 -1)"><path d="M175 95L274.0 70.0"/><path d="M175 95L245.0 135.6"/><path d="M175 95L171.5 170.5"/><path d="M175 95L88.0 158.3"/><path d="M175 95L33.5 104.9"/><path d="M175 95L33.5 35.1"/><path d="M175 95L88.0 -18.3"/><path d="M175 95L171.5 -30.5"/><path d="M175 95L245.0 4.4"/></g><ellipse cx="150" cy="70" rx="124" ry="102" fill="none" stroke="#5a3a0c" stroke-opacity=".5" stroke-width="1.2"/><path d="M56 40C74 -2 130 -24 186 -20" fill="none" stroke="url(#musikzimmer-hl)" stroke-width="9" stroke-linecap="round"/><ellipse cx="100" cy="40" rx="22" ry="8" transform="rotate(-36 100 40)" fill="url(#musikzimmer-hl)" opacity=".7"/></g></svg>`;
export function recordsDeckView(main, { r = null, date = "", linked = false, article = null, resolve = null, play = null, canStream = () => false, preloadPlayer = () => Promise.resolve(), site = "" }) {
  const n = r ? workName(r.a) : null, name = n ? bare(piece(n)) : "";
  const plane = (cls, inner) => `<div class="${MZ}-dk-plane ${cls}">${inner}</div>`;
  main.innerHTML = `<div class="${MZ}-sv ${MZ}-dk" tabindex="-1" aria-label="唱盤"><h1 class="${MZ}-sr">${r ? esc(n.work) : "唱盤"}</h1>${MZ_DEFS}
    <div class="${MZ}-stage">
      <i class="${MZ}-dk-cab"></i><i class="${MZ}-dk-doors"></i><i class="${MZ}-dk-edge"></i>
      <span class="${MZ}-dk-door l">${LYRE}</span><span class="${MZ}-dk-door r">${LYRE}</span>
      ${plane(`${MZ}-dk-top ${MZ}-wood`, `<i class="${MZ}-dk-well"></i><i class="${MZ}-dk-mat"></i><i class="${MZ}-dk-spindle"></i><i class="${MZ}-dk-corner" style="left:14px;top:14px"></i><i class="${MZ}-dk-corner" style="right:14px;top:14px"></i><i class="${MZ}-dk-corner" style="left:14px;bottom:14px"></i><i class="${MZ}-dk-corner" style="right:14px;bottom:14px"></i>`)}
      ${HORN}
      <div class="${MZ}-dk-front ${MZ}-wood">${r
        ? `<div class="${MZ}-brass ${MZ}-dk-plate"><span class="${MZ}-dk-by">${esc(n.by)}</span><b class="${MZ}-dk-work${[...name].length > 9 ? " long" : ""}">${esc(name)}</b><span class="${MZ}-dk-orig"></span></div>`
        : `<div class="${MZ}-brass ${MZ}-dk-miss"><b>這一張還沒收進來：讀完那一篇古典音樂，它就會在唱片櫃裡。</b><a href="#/records/crate">回唱片箱</a></div>`}</div>
      <i class="${MZ}-veil"></i>
      ${r ? plane(`${MZ}-dk-dplane`, `${mzDisc(r)}<i class="${MZ}-dk-sheen"></i>`) : ""}
      ${plane(`${MZ}-dk-aplane`, `<span class="${MZ}-arm"><i class="${MZ}-arm-cw"></i><i class="${MZ}-arm-rod"></i><i class="${MZ}-arm-head"></i><i class="${MZ}-arm-boss"></i></span>`)}
      ${r ? `<button type="button" class="${MZ}-dk-hit" data-records-disc aria-label="放《${esc(name)}》"></button><a class="${MZ}-brass ${MZ}-dk-read" href="#/a/${esc(r.date)}/music"><span>讀這一篇</span></a>` : ""}
    </div>
    <i class="${MZ}-glow" aria-hidden="true"></i><i class="${MZ}-dim" aria-hidden="true"></i>
    <a class="sc-back ${MZ}-back" data-sv-back href="#/records" aria-label="返回">${MZ_BACK}</a></div>`;
  const root = main.querySelector(`.${MZ}-dk`), stage = root.querySelector(`.${MZ}-stage`), veil = root.querySelector(`.${MZ}-veil`);
  const dplane = root.querySelector(`.${MZ}-dk-dplane`), aplane = root.querySelector(`.${MZ}-dk-aplane`);
  let G = layStage(root, stage, 760, 600);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { G = layStage(root, stage, 760, 600); }) : null;
  ro?.observe(root);
  document.title = `${r ? n.work : "唱盤"}｜${site}`;
  let off = false;
  // 唱片箱頁點過來：第一格就是黑膠在箱子上方被提起的位置（平的），四周是牆色
  const h = r && !calm() ? handed("crate", r.date) : null;
  const FINAL = "translate(0px,0px) scale(1) perspective(1100px) rotateX(42deg)";
  let startT = "";
  if (h && h.to === "deck" && dplane) {
    const R = root.getBoundingClientRect(), tx = (h.cx - R.left - G.L) / G.s, ty = (h.cy - R.top - G.T) / G.s, k = h.d / G.s / 240;
    startT = `translate(${n1(tx - 195)}px,${n1(ty - (430 - 140 * k))}px) scale(${k.toFixed(4)}) perspective(1100px) rotateX(0deg)`;
    dplane.style.transform = startT; veil.style.opacity = "1"; aplane.style.opacity = "0"; root.classList.add(`${MZ}-hand`);
  }
  const stop = mountSub(root, {
    back: "#/records",
    onArrive() {
      if (off || !startT) return;
      came = null;
      const a = animate(dplane, [{ transform: startT }, { transform: FINAL }], { duration: 620, easing: "cubic-bezier(.3,.6,.2,1)", fill: "forwards" });
      const v = animate(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 440, delay: 140, easing: "ease-out", fill: "forwards" });
      const m = animate(aplane, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 360, easing: "ease-out", fill: "forwards" });
      Promise.all([finished(a), finished(v), finished(m)]).then(() => { if (off) return; dplane.style.transform = ""; veil.style.opacity = ""; aplane.style.opacity = ""; a?.cancel(); v?.cancel(); m?.cancel(); });
    },
    onLeave() { off = true; ro?.disconnect(); if (r && location.hash === "#/records/crate") came = { from: "deck", date: r.date, t: performance.now() }; },
  });
  if (!r) return stop;
  const scene = root; // playRecord／spin 加的 .playing 掛在 root（唱片轉、唱臂擺上去）
  let block = null, found = null, looking = linked;
  if (linked && canStream()) preloadPlayer().catch(() => {});
  // 讀文章：銅牌補作曲家原名、原標題；登入了，找這一篇的錄音
  Promise.resolve(article?.(r.date, "music")).then((a) => {
    block = (a?.body || []).find((x) => x?.type === "music") || null;
    mzFillPlate(scene, block);
    return linked && block?.spotify ? resolve?.(block.spotify, { count: (block.movements || []).length }) : null;
  }).then((s) => { found = s?.tracks?.length ? s : null; }).catch(() => {}).finally(() => { looking = false; });
  const spin = (ms) => { scene.classList.add("playing"); if (ms) setTimeout(() => scene.classList.remove("playing"), ms); };
  root.querySelector("[data-records-disc]")?.addEventListener("click", () => {
    if (found) { // still inside the tap, so the phone lets the player start
      const nm = `${block.composer?.split("（")[0] || ""}・${block.work}`;
      play?.(found.tracks[0], nm, found.tracks);
      spin(0);
      return;
    }
    if (looking) { toast("唱片還在找錄音，請再點一次"); return; } // the answer is not in yet: not the music box in its place
    if (boxBusy()) return; // the music box still sounding: the disc keeps turning as long as it does
    if (linked) toast(r.a.motif ? "Spotify 上找不到這一篇的錄音，先放旋律" : "Spotify 上找不到這一篇的錄音");
    if (r.a.motif && playRecord(scene, r.a.motif)) return;
    spin(4000);
  });
  return stop;
}
// 銅牌：文章裡作曲家的原名（舒伯特（Franz Schubert）→ Franz Schubert）與原標題（同 fillPlate）
function mzFillPlate(scene, block) {
  if (!scene?.isConnected || !block) return;
  const latin = String(block.composer || "").match(/（([^）]+)）|\(([^)]+)\)/), by = scene.querySelector(`.${MZ}-dk-by`), orig = scene.querySelector(`.${MZ}-dk-orig`);
  if (latin && by) by.textContent = (latin[1] || latin[2]).trim();
  if (block.work_original && orig) orig.textContent = String(block.work_original);
}
