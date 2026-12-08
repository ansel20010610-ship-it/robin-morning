// 版畫冊 (the owner's pick, 2026-11-19: the leather portfolio of scene 5): every 建築 piece read is an etching — the
// article's picture bitten into cotton paper (sepia ink, cross-hatching, the plate mark pressed round it), the building's
// name under it (from the article's topic_key, as a printer would set it) with the headline in small type, the number
// and the day pencilled in the margins, and between them the city and the years the building went up (藏品標出處). #/prints is a blue leather portfolio open on the desk with the newest print on
// top under a half-lifted tissue; a swipe or the ‹ › on the desk turns to the next print, a tap on the print opens the
// article; a tap on the brass plate lays every print out on the desk (a tap on one brings it back on top), the brass die
// draws one at random. Leather and wood are the bookcase's photographs (assets/shelf/, Poly Haven, CC0).
import { esc } from "./util.js";
import { calm } from "./motion.js";
import { mountSub } from "./palace/subview.js"; // 宮殿穿堂 二、5：版畫冊子畫面（檔尾）

const ROMAN = (n) => [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");
const MONTH = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
// architecture:pantheon-rome → Pantheon Rome
export const buildingName = (a) => String(a.topic_key || "").replace(/^architecture:/, "").split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
// The Chinese name set above the Latin one (the owner, 2026-11-22: 「我的版畫冊想要加上中文建築名」, layout 甲): the
// article's name_zh (SCHEMA.md); a print without one keeps only its Latin name, as before.
const nameZh = (a) => (typeof a.name_zh === "string" ? a.name_zh.trim() : "");
const nameHtml = (a, cls) => { const zh = nameZh(a); return `<span class="${cls}${zh ? " zh" : ""}">${zh ? `<span class="pr-zh">${esc(zh)}</span><span class="pr-en">${esc(buildingName(a))}</span>` : esc(buildingName(a))}</span>`; };
const label = (a) => [nameZh(a), buildingName(a)].filter(Boolean).join(" ") || a.title;
// 藏品標出處 (the owner's pick of the samples, 2026-11-25): pencilled in the margin between the number and the day, the
// city in its own language and the years the building went up (index.json `built`, from the article's 資料表 —
// build_index.py provenance; 「約」 written c.). A print with neither keeps its margin as before.
const CITY = {
  "architecture:chartres-cathedral": "Chartres", "architecture:sydney-opera-house": "Sydney", "architecture:borobudur": "Magelang",
  "architecture:cologne-cathedral": "Köln", "architecture:pantheon-rome": "Roma", "architecture:alhambra": "Granada",
  "architecture:lalibela-rock-hewn-churches": "Lalibela",
};
const whereLine = (a) => [CITY[a.topic_key], typeof a.built === "string" ? a.built.replace(/^約\s*/, "c. ") : ""].filter(Boolean).join(", ");
const dateLine = (d) => { const [y, m, dd] = d.split("-").map(Number); return `${dd}. ${MONTH[m - 1]}. ${ROMAN(y).toUpperCase()}`; };
let topDate = null; // the print left on top, kept while the reader opens its article and comes back
export const toTop = (date) => { topDate = date; }; // 新藏品入館: the print just come in is the one on top
// The way in is every print laid out on the desk (the owner, 2026-11-19: 入口是很多的那個); a print picked from it opens
// the portfolio at that print, and the reader coming back from its article finds the portfolio again.
let lastMode = "all";
export const resetPrints = () => { lastMode = "all"; };

function printHtml(p, n, total) {
  const src = p.a.hero?.thumb || p.a.hero?.src || "";
  return `<a class="pr-sheet" href="#/a/${esc(p.date)}/architecture" aria-label="${esc(label(p.a))}：${esc(p.a.title)}，第 ${total - n} 張">
      <span class="pr-plate"><span class="pr-etch">${src ? `<img src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer">` : ""}<i></i><i></i></span></span>
      ${nameHtml(p.a, "pr-name")}
      <span class="pr-head">${esc(p.a.title)}</span>
      <span class="pr-pencils"><span class="pr-pencil l">N° ${ROMAN(total - n)}</span>${whereLine(p.a) ? `<span class="pr-pencil c">${esc(whereLine(p.a))}</span>` : ""}<span class="pr-pencil r">${esc(dateLine(p.date))}</span></span>
    </a><i class="pr-tissue" aria-hidden="true"></i>`;
}

export function printsHtml(list) {
  if (!list.length) return "";
  const i = Math.max(0, list.findIndex((p) => p.date === topDate));
  return `<div class="pr-folio"><i class="pr-gilt" aria-hidden="true"></i><i class="pr-tie l" aria-hidden="true"></i><i class="pr-tie r" aria-hidden="true"></i>
      <div class="pr-stack">${list.length > 1 ? '<i class="pr-under" aria-hidden="true"></i>' : ""}<div class="pr-top">${printHtml(list[i], i, list.length)}</div></div></div>
    ${list.length > 1 ? `<div class="pr-nav"><button type="button" class="cr-flip sh-foil" data-flip="-1" aria-label="較新的一張"${i ? "" : " disabled"}>‹</button><button type="button" class="sc-brass sc-plate-btn" data-all aria-label="全部攤開，${list.length} 張"><span class="sc-cut">Radierungen · ${ROMAN(list.length).toUpperCase()}</span></button><button type="button" class="cr-flip sh-foil" data-flip="1" aria-label="較舊的一張"${i < list.length - 1 ? "" : " disabled"}>›</button><button type="button" class="sc-die" data-die aria-label="隨機抽一張"><i></i><i></i><i></i></button></div>
    <div class="pr-all" hidden>${list.map((p, k) => `<button type="button" class="pr-mini${nameZh(p.a) ? " zh" : ""}" data-pick="${k}" aria-label="${esc(label(p.a))}"><span class="pr-mini-e">${p.a.hero?.thumb || p.a.hero?.src ? `<img src="${esc(p.a.hero.thumb || p.a.hero.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</span>${nameHtml(p.a, "pr-mini-n")}</button>`).join("")}
      <div class="pr-all-bar"><button type="button" class="sc-brass sc-plate-btn" data-all aria-label="收回畫夾"><span class="sc-cut">Alle · ${ROMAN(list.length).toUpperCase()}</span></button><button type="button" class="sc-die" data-die aria-label="隨機抽一張"><i></i><i></i><i></i></button></div></div>` : ""}`;
}

export function wirePrints(scene, list) {
  if (!scene || list.length < 2) return;
  let i = Math.max(0, list.findIndex((p) => p.date === topDate));
  const top = scene.querySelector(".pr-top"), prev = scene.querySelector('[data-flip="-1"]'), next = scene.querySelector('[data-flip="1"]');
  const go = (step) => {
    const j = Math.min(list.length - 1, Math.max(0, i + step));
    if (j === i) return;
    i = j; topDate = list[i].date;
    top.innerHTML = printHtml(list[i], i, list.length);
    top.classList.remove("turn-l", "turn-r"); void top.offsetWidth; top.classList.add(step > 0 ? "turn-l" : "turn-r");
    prev.disabled = i === 0; next.disabled = i === list.length - 1;
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  // 全部攤開 and back; a print picked from the desk comes back on top; the die draws any other one
  const all = scene.querySelector(".pr-all"), spread = (on) => { scene.classList.toggle("spread", on); all.hidden = !on; lastMode = on ? "all" : "one"; window.scrollTo(0, 0); };
  if (lastMode === "all") spread(true);
  scene.querySelectorAll("[data-all]").forEach((b) => b.addEventListener("click", () => spread(all.hidden)));
  all.addEventListener("click", (e) => { const b = e.target.closest("[data-pick]"); if (!b) return; const k = Number(b.dataset.pick); spread(false); if (k !== i) go(k - i); });
  scene.querySelectorAll("[data-die]").forEach((b) => b.addEventListener("click", () => {
    let k = Math.floor(Math.random() * (list.length - 1)); if (k >= i) k++;
    b.classList.remove("roll"); void b.offsetWidth; b.classList.add("roll");
    spread(false); go(k - i);
  }));
  const folio = scene.querySelector(".pr-folio");
  let x0 = 0, y0 = 0, t0 = 0, swiped = false;
  folio.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); swiped = false; }, { passive: true });
  folio.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (x0 > 24 && Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - t0 < 900) { swiped = true; go(dx < 0 ? 1 : -1); }
  }, { passive: true });
  folio.addEventListener("click", (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true); // a swipe that ended on the print is not a tap on it
}

// ═══════ 宮殿穿堂 二、5：版畫室的子畫面（#/prints/folio 版畫冊）═══════
// 社長 11-30「我房間每個點進去的子畫面都要重新設計 也要是流暢查看」；12-08 規格卡：照郵票冊頁那樣畫出來、明暗跟著時段但字一直讀得清
// （共同底子/子畫面規格.md）。樣子是編輯部自訂，跟版畫室裡那幾樣東西對得上：畫架上的藍皮革冊（燙金雙線、兩側酒紅綁帶、黃銅牌）、
// 北窗的漫射光（白天只有冷白的天光，沒有太陽）；夜裡畫架頂上的黃銅畫燈照下來一圈暖光，四周暗下去。
// - 冊子打開就是整頁：藍皮革裡襯、燙金雙線、兩側酒紅綁帶。
// - 全部攤開（入口；社長 11-19「入口是很多的那個」）：每一張版畫是一小張棉紙，兩欄攤在皮革上、每張歪一點（跟日期走，每次一樣），上下捲；
//   最上面是黃銅牌「Alle」（點了收回畫夾）與骰子。點一張＝那張從攤開的位置放大、移到皮革夾正中（夾裡的第一張就是它），其餘的淡掉。
// - 皮革夾（一張一張）：正中一張棉紙版畫，壓痕版框、半掀的薄棉紙；底下那張露一點邊。手指往左拖＝最上面這張跟著手指被拿開、底下那張
//   升上來（下一張、較舊）；往右拖＝上一張從左邊被放回來（mountSub 的 pages：手指跟著走，過三分之一或甩一下就翻）。下方一排：‹ 黃銅牌 › 骰子；
//   銅牌「Radierungen ／ 張數」點了＝全部攤開（那張縮回它在攤開裡的位置），骰子＝隨機一張（中間快翻幾張）。點版畫＝開文章；
//   從文章回來停在同一張、還在夾裡（topDate、lastMode 照舊）。
// - 蝕刻：舊頁靠 CSS filter 與 mix-blend-mode 把文章的圖變成 sepia 蝕刻，這兩樣現在都不能用（規格），改成載入時在 canvas 上算一次：
//   灰階、拉開明暗、交叉線（暗處才刻）、四周淡進紙色、印成 sepia 油墨（圖要 CORS：維基的縮圖有 access-control-allow-origin *，sw.js 也用
//   cors 取）。讀不到像素（圖站不給 CORS）就退回原圖加一層半透明紙色（不刻線），根元素標 data-etch="raw"。圖進視野才載、同時最多三張、
//   畫進 canvas 後把 <img> 拿掉；夾裡只留前一張、這張、後兩張。
// - 新到（freshIn("prints")，app.js 已 toTop）：「到了」之後那張放上去一次（攤開裡在它自己的位置上輕輕落下；在夾裡從上面落到最上面），
//   開始落下時記下看過（saw，rm.salon.seen 形狀不變）。
// - 0 張：打開的冊子裡一張空白棉紙，壓痕版框裡印「讀完一篇建築，就會收進一張版畫。」，銅牌「還沒有版畫」（同房間的銅牌）。1 張：夾裡那一張，沒有翻、骰子與攤開。
// 全部畫出來（DOM／CSS／canvas），沒有新的圖檔：皮革是 assets/shelf/leather.jpg（CC0）疊藍；版畫的圖是文章自己的圖。只動 transform 與
// opacity；不用 filter、blend mode、keydown（舊頁的 .pr-*、.sc-die 帶 filter，不借）。class 一律 pl-kupferstich-。
// 明暗：mountSub 寫在 root 的 --sv-dark（四周暗下來，只壓皮革、不壓紙）與 --sv-warm（畫燈的暖光、紙面變暖），字的顏色不變。樣式由這支注入一次。
// 頁面與 app.js 的介面：printsFolioView(main, {…}) → cleanup；app.js 不再叫 wireBack（返回鍵只帶 data-sv-back）。
// 時間數字（380、300、95、260、650、800）與版面數字都是編輯部自訂。
const KS = "pl-kupferstich";
const KS_BACK = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="rgba(6,10,20,.55)" stroke-width="3.6"/><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6"/></svg>`;
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const pic = (a) => a.hero?.thumb || a.hero?.src || "";
// 版面（設計寬 390，照 root 縮放）
const SX = 42, SY = 46, SW = 306, SH = 490;             // 夾裡那張棉紙
const H1 = 640, E1 = 604;                              // 皮革夾的舞台高、最下面要點的東西的下緣（下方那排）
const MW = 168, MH = 252, MX = [16, 206], MY = 96, ROWH = 270; // 攤開的小張
const PAPER = [238, 229, 207], INK = [44, 28, 15];      // 蝕刻：紙與 sepia 油墨（canvas 算的）

// 樣式注入整份文件（app.js 一開就載 prints.js）：class 不能跟版畫室房間的撞（rooms/kupferstich.* 用 -plate、-zh、-sheet、-bare、-tap）。
// 12-08 撞過：這裡的 -plate（版框壓痕）、-zh 蓋到畫架下的黃銅牌，銅牌變一塊白方塊、字浮在上面 → 改名 -pmark、-nzh。
const KS_STYLE = `
.${KS}-sv { position: relative; overflow: hidden; outline: none; contain: strict; isolation: isolate; color: #2e2214; background: #22314c;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); }
@supports (height: 100svh) { .${KS}-sv { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.${KS}-sv), html:has(.${KS}-sv) body { background: #141d2e; }
.${KS}-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.${KS}-back { z-index: 20; color: #e2bd68; }
/* 藍皮革裡襯、北窗天光、夜裡四周暗、畫燈暖光、燙金雙線、酒紅綁帶 */
.${KS}-leather, .${KS}-north, .${KS}-dim, .${KS}-lamp { position: absolute; inset: 0; pointer-events: none; }
.${KS}-leather { z-index: 0; background: radial-gradient(130% 70% at 50% 45%, rgba(0, 0, 0, 0) 55%, rgba(8, 12, 22, .35)), linear-gradient(rgba(40, 60, 81, .84), rgba(34, 52, 72, .86)), url(assets/shelf/leather.jpg) 0 0 / 260px auto, #2c3e55; }
.${KS}-north { z-index: 1; opacity: calc(1 - var(--sv-dark, 0)); background: linear-gradient(168deg, rgba(226, 236, 248, .16), rgba(226, 236, 248, .04) 38%, rgba(226, 236, 248, 0) 60%); }
.${KS}-dim { z-index: 2; opacity: var(--sv-dark, 0); background: radial-gradient(78% 52% at 50% 36%, rgba(5, 7, 12, .1) 20%, rgba(5, 7, 12, .62) 72%, rgba(3, 4, 8, .86)); }
.${KS}-lamp { z-index: 3; opacity: var(--sv-warm, 0); background: radial-gradient(64% 40% at 50% 0, rgba(255, 196, 118, .34), rgba(255, 170, 90, .1) 62%, rgba(255, 170, 90, 0) 82%); }
.${KS}-rule { position: absolute; inset: 9px; z-index: 4; border: 1px solid rgba(218, 176, 86, .62); pointer-events: none; }
.${KS}-rule::after { content: ""; position: absolute; inset: 3px; border: 1px solid rgba(218, 176, 86, .3); }
.${KS}-tie { position: absolute; top: 46%; z-index: 4; width: 30px; height: 11px; pointer-events: none; background: linear-gradient(#a23a4a, #6a1a2a 60%, #50121e); box-shadow: 0 2px 3px rgba(0, 0, 0, .45); }
.${KS}-tie.l { left: -2px; transform: rotate(-3deg); }
.${KS}-tie.r { right: -2px; transform: rotate(4deg); }
.${KS}-tie i { position: absolute; top: 7px; width: 22px; height: 9px; background: linear-gradient(#8e2e3e, #561422); clip-path: polygon(0 0, 100% 0, 78% 50%, 100% 100%, 0 100%); }
.${KS}-tie.l i { left: 14px; transform: rotate(16deg); } .${KS}-tie.r i { right: 14px; transform: rotate(-16deg) scaleX(-1); }
.${KS}-layer { position: absolute; inset: 0; }
.${KS}-layer.${KS}-all { z-index: 5; } .${KS}-layer.${KS}-one { z-index: 6; }
.${KS}-layer.${KS}-off { visibility: hidden; }
.${KS}-stage { position: absolute; left: 0; top: 0; width: 390px; transform-origin: 0 0; }
/* 黃銅牌、骰子 */
.${KS}-brass { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; box-sizing: border-box; margin: 0; padding: 0 10px; border: 0; border-radius: 2px; font: inherit; color: #4a3008; background: var(--sc-brass-bg);
  box-shadow: inset 0 1px 1px rgba(255, 235, 190, .5), inset 0 -1px 1px rgba(60, 35, 5, .5), 0 1px 0 rgba(255, 230, 170, .25), 0 2px 4px rgba(4, 6, 12, .6); text-shadow: 0 1px 0 rgba(255, 240, 200, .5), 0 -.5px 0 rgba(60, 35, 5, .4); -webkit-tap-highlight-color: transparent; }
button.${KS}-brass { cursor: pointer; -webkit-appearance: none; appearance: none; }
.${KS}-brass::before, .${KS}-brass::after { content: ""; position: absolute; top: 50%; width: 5px; height: 5px; margin-top: -2.5px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fbe7a6, #8a6220 70%); box-shadow: 0 0 0 .5px rgba(60, 35, 5, .6); }
.${KS}-brass::before { left: 6px; } .${KS}-brass::after { right: 6px; }
.${KS}-brass > * { display: block; white-space: nowrap; }
.${KS}-cut { font: 600 9px/1 var(--sc-caps); letter-spacing: .32em; padding-left: .32em; }
.${KS}-brass b { font: 600 17px/1 var(--sc-caps); letter-spacing: .14em; padding-left: .14em; }
.${KS}-brass b.zh { font: 700 13px/1 var(--serif); letter-spacing: .24em; padding-left: .24em; }
.${KS}-die { position: absolute; width: 32px; height: 32px; margin: 0; padding: 0; border: 0; border-radius: 6px; cursor: pointer; -webkit-appearance: none; appearance: none; -webkit-tap-highlight-color: transparent;
  background: radial-gradient(circle at 30% 25%, #fffdf6, #efe6d0 60%, #d6c8a6); box-shadow: inset 0 -2px 2px rgba(120, 95, 60, .35), inset 0 1px 1px rgba(255, 255, 255, .8), 0 2px 4px rgba(4, 6, 12, .6); transform: rotate(-12deg); }
.${KS}-die i { position: absolute; width: 5px; height: 5px; border-radius: 50%; background: #3a2414; box-shadow: inset 0 1px 1px rgba(0, 0, 0, .6); }
.${KS}-die i:nth-child(1) { left: 6px; top: 6px; } .${KS}-die i:nth-child(2) { left: 13.5px; top: 13.5px; } .${KS}-die i:nth-child(3) { right: 6px; bottom: 6px; }
.${KS}-flip { position: absolute; width: 44px; height: 44px; margin: 0; padding: 0; border: 0; background: none; color: #e0b862; font: 600 40px/40px var(--latin); text-shadow: 0 1px 0 rgba(0, 0, 0, .6), 0 -1px 0 rgba(255, 230, 170, .25); cursor: pointer; -webkit-tap-highlight-color: transparent; }
.${KS}-flip:disabled { opacity: .3; }
/* 棉紙版畫（夾裡那張與攤開的小張同一套，小張另設尺寸） */
.${KS}-sh, .${KS}-mi { position: absolute; left: 0; top: 0; display: block; box-sizing: border-box; transform-origin: 0 0; color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent;
  background: radial-gradient(120% 90% at 30% 15%, #fbf7ec, #f2ead6 60%, #e7dcc2); box-shadow: inset 0 0 0 1px rgba(150, 120, 80, .14), 0 1px 1px rgba(0, 0, 0, .35), 0 14px 26px -10px rgba(0, 0, 0, .65); }
.${KS}-sh { width: ${SW}px; height: ${SH}px; will-change: transform; }
.${KS}-mi { width: ${MW}px; height: ${MH}px; margin: 0; padding: 0; border: 0; font: inherit; text-align: center; cursor: pointer; -webkit-appearance: none; appearance: none; box-shadow: inset 0 0 0 1px rgba(150, 120, 80, .14), 0 1px 1px rgba(0, 0, 0, .35), 0 10px 18px -8px rgba(0, 0, 0, .7); }
.${KS}-pmark { position: absolute; left: 27px; top: 24px; width: 252px; height: 312px; z-index: 1; background: rgba(232, 222, 196, .45);
  box-shadow: inset 1px 1px 0 rgba(255, 255, 255, .9), inset -1px -1px 0 rgba(120, 95, 60, .32), 0 0 0 1px rgba(150, 120, 80, .16), 1px 1px 2px rgba(120, 95, 60, .22); }
.${KS}-etch { position: absolute; left: 6px; top: 6px; width: 240px; height: 300px; overflow: hidden; background: rgb(${PAPER}); }
.${KS}-etch canvas, .${KS}-etch img { position: absolute; left: 0; top: 0; display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .4s ease-out; }
.${KS}-etch .${KS}-in { opacity: 1; }
.${KS}-etch.raw::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgba(238, 229, 207, .42), rgba(238, 229, 207, .42)), repeating-linear-gradient(118deg, rgba(70, 45, 20, .14) 0 .7px, rgba(0, 0, 0, 0) .7px 2.8px); box-shadow: inset 0 0 14px 5px rgb(${PAPER}); }
.${KS}-warm { position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: calc(var(--sv-warm, 0) * .9); background: linear-gradient(rgba(255, 196, 120, .17), rgba(255, 170, 90, .13)); }
.${KS}-nzh, .${KS}-en, .${KS}-hd, .${KS}-pn { position: absolute; z-index: 3; left: 14px; right: 14px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${KS}-nzh { top: 350px; font: 600 19px/1.3 var(--serif); letter-spacing: .32em; padding-left: .32em; color: #2e2214; }
.${KS}-en { top: 378px; font: italic 500 14px/1.25 var(--latin); letter-spacing: .08em; color: #5a4630; }
.${KS}-en.solo { top: 356px; font-size: 19px; color: #3a2a18; }
.${KS}-hd { top: 404px; left: 30px; right: 30px; white-space: normal; font: 500 12px/1.6 var(--serif); letter-spacing: .12em; color: #4a3420; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-wrap: balance; }
.${KS}-pn { top: auto; bottom: 18px; left: 24px; right: 24px; display: flex; align-items: baseline; font: italic 500 12px/1 var(--latin); letter-spacing: .05em; color: rgba(70, 62, 55, .8); }
.${KS}-pn span { flex: 1 1 0; white-space: nowrap; } .${KS}-pn .r { text-align: right; } .${KS}-pn .l { text-align: left; }
.${KS}-pn .c { flex: 0 1 auto; margin: 0 12px; overflow: hidden; text-overflow: ellipsis; }
.${KS}-tissue { position: absolute; left: 0; right: 0; top: 0; height: 58%; z-index: 4; pointer-events: none; background: linear-gradient(160deg, rgba(255, 255, 255, .42), rgba(250, 246, 236, .18)); clip-path: polygon(0 0, 100% 0, 100% 26%, 0 100%); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .6); }
.${KS}-shade { position: absolute; inset: 0; z-index: 5; pointer-events: none; background: #0c1424; opacity: 0; }
.${KS}-mi .${KS}-pmark { left: 11px; top: 11px; width: 146px; height: 181px; }
.${KS}-mi .${KS}-etch { left: 3px; top: 3px; width: 140px; height: 175px; }
.${KS}-mi .${KS}-nzh { top: 201px; left: 6px; right: 6px; font-size: 13.5px; letter-spacing: .14em; padding-left: .14em; }
.${KS}-mi .${KS}-en { top: 222px; left: 6px; right: 6px; font-size: 11px; letter-spacing: .04em; }
.${KS}-mi .${KS}-en.solo { top: 210px; font-size: 13px; }
.${KS}-blank .${KS}-pmark { background: rgba(232, 222, 196, .3); }
.${KS}-empty { position: absolute; left: 0; right: 0; top: 118px; z-index: 3; margin: 0; text-align: center; font: 600 15px/1.9 var(--serif); letter-spacing: .1em; color: #3a2a18; }
/* 攤開：上下捲 */
.${KS}-scroll { position: absolute; inset: 0; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: pan-y; }
.${KS}-size { position: relative; width: 100%; overflow: hidden; }
`;
if (typeof document !== "undefined" && !document.querySelector(`style[data-${KS}-folio]`)) {
  const s = document.createElement("style"); s.setAttribute(`data-${KS}-folio`, ""); s.textContent = KS_STYLE; document.head.append(s);
}

// 安全區（上方狀態列）：探一次
let ksTop = -1;
const topInset = (root) => {
  if (ksTop >= 0) return ksTop;
  const pr = document.createElement("i");
  pr.style.cssText = "position:absolute;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none";
  root.append(pr); ksTop = pr.offsetHeight; pr.remove();
  return ksTop;
};
// 皮革夾的舞台：照 root 縮放（同 records.js layStage：照「播放列 130 px 也蓋不到 E」排，跟播放列開關無關）
function layOne(root, stage) {
  const html = document.documentElement, dock = html.classList.contains("dock-on") ? parseFloat(getComputedStyle(html).getPropertyValue("--dock-h")) || 0 : 0;
  const w = root.clientWidth || 402, full = (root.clientHeight || 700) + dock, top = topInset(root);
  const s = Math.max(.5, Math.min((w - 8) / 390, (full - top - 130) / E1, (full - top) / H1, 1.25));
  const L = (w - 390 * s) / 2, T = top + Math.max(0, Math.min((full - top - H1 * s) / 2, full - 130 - top - E1 * s));
  stage.style.transform = `translate(${n1(L)}px,${n1(T)}px) scale(${s.toFixed(4)})`;
  return { s, L, T, w };
}
// 攤開的每一張歪一點、偏一點（跟日期走）
const askew = (s) => { const h = [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7); return { r: ((h % 9) - 4) * .7, dx: ((h >> 4) % 11) - 5 }; };
const miniAt = (list, k) => { const col = k % 2, a = askew(list[k].date); return { x: MX[col] + a.dx, y: MY + (k >> 1) * ROWH + (col ? 18 : 0), r: a.r }; };
// 名字照長度縮字（中文名一格約 1+字距；拉丁名一字約 .48em＋字距）
const fitZh = (s, maxW, base, sp) => Math.max(10, Math.min(base, Math.floor(maxW / Math.max(1, [...s].length * (1 + sp)))));
const fitEn = (s, maxW, base, sp) => Math.max(8, Math.min(base, Math.floor(maxW / Math.max(1, [...s].length * (.48 + sp)))));
function namesHtml(a, mini) {
  const zh = nameZh(a), en = buildingName(a), wide = mini ? MW - 14 : SW - 34;
  if (zh) return `<b class="${KS}-nzh" style="font-size:${fitZh(zh, wide, mini ? 13.5 : 19, mini ? .14 : .32)}px">${esc(zh)}</b>${en ? `<span class="${KS}-en" style="font-size:${fitEn(en, wide, mini ? 11 : 14, mini ? .04 : .08)}px">${esc(en)}</span>` : ""}`;
  const t = en || a.title || "";
  return t ? `<span class="${KS}-en solo" style="font-size:${fitEn(t, wide, mini ? 13 : 19, .08)}px">${esc(t)}</span>` : "";
}

// 蝕刻：把圖印成 sepia 蝕刻（灰階、拉開明暗、暗處刻交叉線、四周淡進紙色）。讀不到像素會丟錯（呼叫的人退回原圖）。
function etchOnto(cv, im, dpr) {
  const W = cv.width, H = cv.height, g = cv.getContext("2d", { willReadFrequently: true });
  const iw = im.naturalWidth || W, ih = im.naturalHeight || H, sc = Math.max(W / iw, H / ih), dw = iw * sc, dh = ih * sc;
  g.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
  const d = g.getImageData(0, 0, W, H), px = d.data, n = W * H, lum = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const l = .2126 * px[j] + .7152 * px[j + 1] + .0722 * px[j + 2]; lum[i] = l; hist[l | 0]++; }
  let lo = 0, hi = 255, acc = 0; // 去掉最暗、最亮各 2%，其餘拉滿
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * .02) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * .02) { hi = v; break; } }
  const span = Math.max(24, hi - lo), per = 3.1 * dpr, per2 = 3.9 * dpr, wid = .95 * dpr, edge = 13 * dpr;
  for (let y = 0, i = 0; y < H; y++) {
    const ey = Math.min(y, H - 1 - y);
    for (let x = 0; x < W; x++, i++) {
      let v = Math.min(1, Math.max(0, (lum[i] - lo) / span));
      v = .3 * v + .7 * v * v * (3 - 2 * v); // S 形：中間調拉開（舊頁 contrast(1.7) 的黑，這裡收斂一點）
      if (v < .8 && (x + y * .58) % per < wid) v *= .84;              // 一個方向的線（暗一點的地方才刻）
      if (v < .48 && (x - y * .9 + 1e5) % per2 < wid) v *= .8;          // 最暗處再交叉一次
      const e = Math.min(x, W - 1 - x, ey) / edge;
      if (e < 1) { const k = e * e * (3 - 2 * e); v = 1 - (1 - v) * k; } // 四周淡進紙
      const j = i * 4, u = Math.pow(v, 1.1);
      px[j] = INK[0] + (PAPER[0] - INK[0]) * u; px[j + 1] = INK[1] + (PAPER[1] - INK[1]) * u; px[j + 2] = INK[2] + (PAPER[2] - INK[2]) * u; px[j + 3] = 255;
    }
  }
  g.putImageData(d, 0, 0);
}

// ——— #/prints/folio：版畫冊 ———
// list（app.js prints()，新的在前）、fresh（新到那張的日期或 ""，app.js 已 toTop）、seen（saw：記下看過）、back（房間站 "#/prints"；沒有宮殿時 "#/saved"）、site
export function printsFolioView(main, { list, fresh = "", seen = () => {}, back = "#/prints", site = "" }) {
  const N = list.length;
  let at = N ? Math.max(0, list.findIndex((p) => p.date === topDate)) : 0;
  if (N) topDate = list[at].date;
  let mode = N > 1 && lastMode === "all" ? "all" : "one";
  const RN = N ? ROMAN(N).toUpperCase() : "";
  const nav = N > 1 ? `<button type="button" class="${KS}-flip" data-sv-turn="-1" aria-label="較新的一張" style="left:34px;top:${E1 - 46}px">‹</button>
      <button type="button" class="${KS}-brass" data-ks-all aria-label="全部攤開，${N} 張" style="left:86px;top:${E1 - 45}px;width:176px;height:42px"><span class="${KS}-cut">Radierungen</span><b>${RN}</b></button>
      <button type="button" class="${KS}-flip" data-sv-turn="1" aria-label="較舊的一張" style="left:268px;top:${E1 - 46}px">›</button>
      <button type="button" class="${KS}-die" data-ks-die aria-label="隨機抽一張" style="left:324px;top:${E1 - 39}px"><i></i><i></i><i></i></button>`
    : `<span class="${KS}-brass" style="left:107px;top:${E1 - 45}px;width:176px;height:42px">${N ? `<span class="${KS}-cut">Radierungen</span><b>${RN}</b>` : `<b class="zh">還沒有版畫</b>`}</span>`;
  const blank = `<div class="${KS}-sh ${KS}-blank" style="transform:translate(${SX}px,${SY}px) rotate(-.6deg)"><span class="${KS}-pmark"></span><i class="${KS}-warm"></i><p class="${KS}-empty">讀完一篇建築，<br>就會收進一張版畫。</p><i class="${KS}-tissue"></i></div>`;
  main.innerHTML = `<div class="${KS}-sv" tabindex="-1" aria-label="版畫冊${N > 1 ? "，左右滑換一張" : ""}" data-mode="${mode}" data-at="${at}"><h1 class="${KS}-sr">版畫冊</h1><p class="${KS}-sr" aria-live="polite" data-live></p>
    <i class="${KS}-leather"></i><i class="${KS}-north"></i><i class="${KS}-dim"></i><i class="${KS}-lamp"></i><i class="${KS}-rule"></i>
    <i class="${KS}-tie l"><i></i></i><i class="${KS}-tie r"><i></i></i>
    <div class="${KS}-layer ${KS}-all${mode === "all" ? "" : ` ${KS}-off`}"></div>
    <div class="${KS}-layer ${KS}-one${mode === "one" ? "" : ` ${KS}-off`}"><div class="${KS}-stage" style="height:${H1}px"><div class="${KS}-stack">${N ? "" : blank}</div><div class="${KS}-ui">${nav}</div></div></div>
    <a class="sc-back ${KS}-back" data-sv-back href="${esc(back)}" aria-label="返回">${KS_BACK}</a></div>`;
  const root = main.querySelector(`.${KS}-sv`), oneL = root.querySelector(`.${KS}-one`), allL = root.querySelector(`.${KS}-all`);
  const stage = oneL.querySelector(`.${KS}-stage`), stack = oneL.querySelector(`.${KS}-stack`), ui = oneL.querySelector(`.${KS}-ui`);
  const live = root.querySelector("[data-live]"), prevB = ui.querySelector('[data-sv-turn="-1"]'), nextB = ui.querySelector('[data-sv-turn="1"]');
  document.title = `版畫冊｜${site}`;
  let off = false, p = 0, ovr = null, busy = false, lift = null, stop = null, silent = false;
  let G = layOne(root, stage), G2 = null, sc = null, size = null, stage2 = null, io = null;
  const minis = [];

  // ——— 圖：進來才載、同時最多三張；畫成蝕刻的 canvas 後把 <img> 拿掉 ———
  const queue = []; let active = 0;
  const want = (etch, src, first = false) => {
    if (!etch || !src || etch.dataset.st) return;
    etch.dataset.st = "q";
    (first ? queue.unshift : queue.push).call(queue, { etch, src });
    pump();
  };
  function pump() {
    while (!off && active < 3 && queue.length) {
      const j = queue.shift();
      if (!j.etch.isConnected) { j.etch.dataset.st = ""; continue; }
      active++;
      load(j).finally(() => { active--; pump(); });
    }
  }
  async function load({ etch, src }) {
    const im = document.createElement("img");
    im.alt = ""; im.hidden = true; im.decoding = "async"; im.crossOrigin = "anonymous"; im.referrerPolicy = "no-referrer";
    etch.append(im); im.src = src; // 放在 root 裡：還沒畫好就離開，mountSub 會放掉它；幕也會等它解好
    try { await im.decode(); } catch { if (!im.complete || !im.naturalWidth) { im.remove(); etch.dataset.st = "bad"; return; } }
    // 算蝕刻要幾十 ms：手指拖著、翻著、攤開↔夾裡飛著的時候先不算，停下來再算（最多等 1.5 秒）
    for (let w = 0; w < 30 && !off && (busy || p !== 0 || lift || anims.size); w++) await new Promise((r) => setTimeout(r, 50));
    if (off || !etch.isConnected) return;
    const mini = Boolean(etch.closest(`.${KS}-mi`)), s = mini ? G2?.s || 1 : G.s, dpr = Math.min(devicePixelRatio || 1, mini ? 2 : 3) * s;
    const cv = document.createElement("canvas");
    cv.width = Math.round(etch.offsetWidth * dpr) || 240; cv.height = Math.round(etch.offsetHeight * dpr) || 300;
    try {
      etchOnto(cv, im, dpr);
      const lo = etch.querySelector("canvas.lo");
      etch.append(cv); im.removeAttribute("src"); im.remove();
      requestAnimationFrame(() => cv.classList.add(`${KS}-in`));
      if (lo) setTimeout(() => { lo.width = 0; lo.height = 0; lo.remove(); }, 500); // 小張借來的那張淡完再拿掉
      etch.dataset.st = "etch";
    } catch { // 讀不到像素：原圖加半透明紙色
      cv.width = 0; cv.height = 0;
      im.hidden = false; etch.classList.add("raw"); root.dataset.etch = "raw";
      requestAnimationFrame(() => im.classList.add(`${KS}-in`));
      etch.dataset.st = "raw";
    }
  }

  // ——— 皮革夾：最上面那張與前後幾張（c＝離「最上面」差幾張：0 最上面，1、2 底下，負的是往左被拿開的）———
  const sheets = new Map();
  const sheetHtml = (k) => { const q = list[k], w = whereLine(q.a);
    return `<a class="${KS}-sh" href="#/a/${esc(q.date)}/architecture" data-k="${k}" aria-label="${esc(label(q.a))}：${esc(q.a.title)}，第 ${N - k} 張">
      <span class="${KS}-pmark"><span class="${KS}-etch"></span></span><i class="${KS}-warm"></i>${namesHtml(q.a, false)}
      <span class="${KS}-hd">${esc(q.a.title)}</span>
      <span class="${KS}-pn"><span class="l">N° ${ROMAN(N - k)}</span>${w ? `<span class="c">${esc(w)}</span>` : ""}<span class="r">${esc(dateLine(q.date))}</span></span>
      <i class="${KS}-tissue"></i><i class="${KS}-shade"></i></a>`; };
  const make = (k) => {
    if (k < 0 || k >= N) return null;
    let el = sheets.get(k);
    if (el) return el;
    const t = document.createElement("div"); t.innerHTML = sheetHtml(k);
    el = t.firstElementChild; el.inert = true; el.setAttribute("aria-hidden", "true");
    stack.append(el); sheets.set(k, el);
    const mc = minis[k]?.querySelector(`canvas.${KS}-in`); // 攤開裡那張已經刻好了：先借它的（放大、略糊），清楚的算好再蓋上去
    if (mc && mc.width) { const c = document.createElement("canvas"); c.width = mc.width; c.height = mc.height; c.getContext("2d").drawImage(mc, 0, 0); c.className = `lo ${KS}-in`; el.querySelector(`.${KS}-etch`).append(c); }
    want(el.querySelector(`.${KS}-etch`), pic(list[k].a), k === at);
    return el;
  };
  const travel = () => (G.w || 402) / G.s;
  const poseOf = (c) => {
    if (c < 0) { const e = Math.min(1, -c); return { x: SX + c * travel() - 70 * e, y: SY - 18 * e, r: -.6 - 6 * e, k: 1 + .015 * e, sh: 0, o: c <= -1 ? 0 : 1, z: 40 }; } // 拿開到底就整張在畫面外（轉了角，下緣會往右多出約 56 px，所以再多推 70）
    const a = Math.min(c, 1), b = Math.max(0, c - 1);
    return { x: SX + 5 * a + 3 * b, y: SY + 6 * a + 3 * b, r: -.6 + 1.8 * a + .5 * b, k: 1, sh: .2 * a + .1 * b, o: c > 2 ? clamp(3 - c, 0, 1) : 1, z: 30 - Math.round(c * 4) };
  };
  const tf = (q) => `translate(${n1(q.x)}px,${n1(q.y)}px) rotate(${(+q.r).toFixed(2)}deg) scale(${(+q.k).toFixed(4)})`;
  const place = (k, el) => {
    let c = k - at + p;
    if (ovr && k === ovr.k) c = ovr.c; else if (ovr && k === ovr.hide) c = 9;
    const q = poseOf(c), up = lift && k === at ? lift : null;
    el.style.transform = tf(up ? { ...q, y: q.y + up.y, r: q.r + up.r } : q);
    el.style.opacity = up && up.o < 1 ? up.o.toFixed(3) : q.o < 1 ? q.o.toFixed(3) : "";
    el.style.zIndex = String(q.z);
    const sh = el.lastElementChild; if (sh) sh.style.opacity = q.sh ? q.sh.toFixed(3) : "0";
  };
  const poseAll = () => { for (const [k, el] of sheets) place(k, el); };
  const rest = () => {
    if (!N) return;
    for (const [k, el] of sheets) if (k < at - 1 || k > at + 2) { el.remove(); sheets.delete(k); }
    for (const k of [at, at + 1, at - 1, at + 2]) make(k);
    p = 0; ovr = null; poseAll();
    for (const [k, el] of sheets) { const cur = k === at; el.inert = !cur; el.setAttribute("aria-hidden", String(!cur)); }
    if (prevB) prevB.disabled = at === 0;
    if (nextB) nextB.disabled = at === N - 1;
    root.dataset.at = String(at);
    if (live) live.textContent = `${label(list[at].a)}，第 ${at + 1} 張，共 ${N} 張`;
  };
  if (mode === "one") rest();

  // 跑一段：fn(t) 每格叫一次（t 0..1），ms 後收尾；離開時全部停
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
      if (dir) { at = i; topDate = list[at].date; }
      rest();
    });
  };
  // 骰子：最多快翻六張過去（中間平均挑幾張），留 j 在最上面
  const riffle = async (j) => {
    const from = at, dir = j > from ? 1 : -1, steps = calm() ? 1 : Math.min(6, Math.abs(j - from));
    for (let s = 1; s <= steps && !off; s++) {
      const b = s < steps ? from + Math.round(((j - from) * s) / steps) : j;
      if (b === at) continue;
      const near = at + dir;
      make(b);
      if (b !== near) ovr = { k: b, c: dir, hide: near };
      const ms = calm() ? 0 : s === steps ? 260 : 95;
      await run(ms, (t) => { const e = s === steps ? easeOut(t) : t; p = -dir * e; if (ovr) ovr.c = dir * (1 - e); poseAll(); });
      if (off) return;
      at = b; topDate = list[at].date; rest();
    }
  };
  // mountSub 的頁碼只有一份：頁面自己換了最上面那張（攤開裡點一張、骰子）就悄悄把它對過去（settle 收到 silent 只換、不動畫）
  const sync = () => { if (!stop || off || stop.at() === at) return; silent = true; try { stop.go(at); } finally { silent = false; } };
  const setMode = (m) => {
    mode = m; lastMode = m; root.dataset.mode = m;
    oneL.classList.toggle(`${KS}-off`, m !== "one"); allL.classList.toggle(`${KS}-off`, m !== "all");
    if (m === "one") rest();
  };

  // ——— 全部攤開：建一次（第一次要看時），之後只藏起來 ———
  function buildAll() {
    if (sc || N < 2) return;
    const rows = Math.ceil(N / 2), H2 = MY + rows * ROWH + 160; // 底下多留 160：捲到底時最後一排（連名字）在 y 702 以上，播放列打開也蓋不到
    allL.innerHTML = `<div class="${KS}-scroll"><div class="${KS}-size"><div class="${KS}-stage" style="height:${H2}px">
      <button type="button" class="${KS}-brass" data-ks-all aria-label="收回畫夾" style="left:107px;top:26px;width:176px;height:42px"><span class="${KS}-cut">Alle</span><b>${RN}</b></button>
      <button type="button" class="${KS}-die" data-ks-die aria-label="隨機抽一張" style="left:300px;top:31px"><i></i><i></i><i></i></button>
      ${list.map((q, k) => { const m = miniAt(list, k); return `<button type="button" class="${KS}-mi" data-k="${k}" aria-label="${esc(label(q.a))}" style="transform:translate(${n1(m.x)}px,${m.y}px) rotate(${m.r.toFixed(2)}deg);z-index:${N - k}"><span class="${KS}-pmark"><span class="${KS}-etch"></span></span><i class="${KS}-warm"></i>${namesHtml(q.a, true)}</button>`; }).join("")}
    </div></div></div>`;
    sc = allL.querySelector(`.${KS}-scroll`); size = allL.querySelector(`.${KS}-size`); stage2 = allL.querySelector(`.${KS}-stage`);
    stage2.dataset.h = String(H2);
    for (const b of allL.querySelectorAll(`.${KS}-mi`)) minis[Number(b.dataset.k)] = b;
    layAll();
    // 捲動的那塊：可以捲時上下滑歸捲動（不是往上滑返回），橫滑也不翻；返回鍵照樣能用
    sc.addEventListener("pointerdown", own);
    io = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const k = Number(e.target.dataset.k); want(e.target.querySelector(`.${KS}-etch`), pic(list[k].a)); io.unobserve(e.target); } }, { root: sc, rootMargin: "500px 0px" }) : null;
    for (const b of minis) { if (io) io.observe(b); else want(b.querySelector(`.${KS}-etch`), pic(list[Number(b.dataset.k)].a)); }
    for (const b of minis.slice(0, 6)) want(b.querySelector(`.${KS}-etch`), pic(list[Number(b.dataset.k)].a)); // 第一眼看得到的幾張現在就載（幕會等它們解好）
  }
  const own = (e) => { if (sc.scrollHeight > sc.clientHeight + 1) e.stopPropagation(); };
  function layAll() {
    if (!sc) return;
    const w = sc.clientWidth || root.clientWidth || 402, s = Math.max(.5, Math.min((w - 8) / 390, 1.25)), top = topInset(root), H2 = Number(stage2.dataset.h);
    const h = Math.max(H2, Math.ceil(((sc.clientHeight || 700) - top) / s)), L = (w - 390 * s) / 2;
    stage2.style.height = `${h}px`; stage2.style.transform = `translate(${n1(L)}px,${top}px) scale(${s.toFixed(4)})`;
    size.style.height = `${Math.ceil(h * s + top)}px`;
    G2 = { s, L, T: top };
  }
  // 攤開裡第 k 張在皮革夾舞台上的位置與大小（兩個舞台都在 root 裡，用 root 的座標換）
  const miniInOne = (k) => { const m = miniAt(list, k); return { x: (G2.L + m.x * G2.s - G.L) / G.s, y: (G2.T + m.y * G2.s - sc.scrollTop - G.T) / G.s, r: m.r, k: (MW * G2.s) / (SW * G.s) }; };
  const showMini = (k) => { // 捲到看得見第 k 張（攤開還藏著、或要它出現在眼前時）
    const m = miniAt(list, k), y = G2.T + m.y * G2.s, hgt = MH * G2.s, vis = sc.clientHeight;
    if (y - sc.scrollTop < 8 || y + hgt - sc.scrollTop > vis - 8) sc.scrollTop = clamp(y - (vis - hgt) / 2, 0, Math.max(0, sc.scrollHeight - vis));
  };
  if (mode === "all") buildAll();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { G = layOne(root, stage); layAll(); if (mode === "one" && N) poseAll(); }) : null;
  ro?.observe(root);

  // 攤開 → 皮革夾：點的那張從攤開的位置放大、移到正中，其餘淡掉
  async function toOne(k, how) {
    if (busy || off || mode !== "all") return;
    busy = true;
    const from = how === "flip" ? miniInOne(k) : null;
    if (k !== at) { at = k; topDate = list[at].date; sync(); }
    setMode("one");
    allL.classList.remove(`${KS}-off`); // 攤開淡出時還看得見
    const el = sheets.get(at), to = poseOf(0), mini = minis[k], others = [...sheets.values()].filter((x) => x !== el);
    if (calm()) { allL.classList.add(`${KS}-off`); busy = false; return; }
    const fade = (o) => { for (const x of others) x.style.opacity = o; ui.style.opacity = o; };
    fade("0");
    el.style.opacity = "0"; if (from) el.style.transform = tf(from); // 第一格就是起點（不先在正中閃一下）
    if (from) {
      await run(380, (t) => {
        const e = ease(t), a = Math.min(1, t / .25);
        el.style.transform = tf({ x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), r: lerp(from.r, to.r, e), k: lerp(from.k, to.k, e) }); el.style.opacity = a.toFixed(3);
        if (mini) mini.style.opacity = (1 - a).toFixed(3);
        allL.style.opacity = (1 - clamp((t - .1) / .6, 0, 1)).toFixed(3);
        fade(clamp((t - .45) / .55, 0, 1).toFixed(3));
      });
    } else { // 骰子：抽出來的那張從上面落進夾裡
      await run(420, (t) => {
        const e = easeOut(t);
        el.style.transform = tf({ ...to, y: to.y - 150 * (1 - e), r: to.r - 3.5 * (1 - e) }); el.style.opacity = Math.min(1, t / .3).toFixed(3);
        allL.style.opacity = (1 - clamp(t / .5, 0, 1)).toFixed(3);
        fade(clamp((t - .4) / .6, 0, 1).toFixed(3));
      });
    }
    if (off) return;
    allL.classList.add(`${KS}-off`); allL.style.opacity = ""; if (mini) mini.style.opacity = "";
    fade(""); poseAll(); busy = false;
  }
  // 皮革夾 → 攤開：這張縮回它在攤開裡的位置
  async function toAll() {
    if (busy || off || mode !== "one" || N < 2) return;
    busy = true;
    buildAll(); layAll();
    showMini(at);
    const el = sheets.get(at), from = poseOf(0), to = miniInOne(at), mini = minis[at], others = [...sheets.values()].filter((x) => x !== el);
    mode = "all"; lastMode = "all"; root.dataset.mode = "all";
    allL.classList.remove(`${KS}-off`);
    if (calm()) { oneL.classList.add(`${KS}-off`); busy = false; return; }
    allL.style.opacity = "0"; if (mini) mini.style.opacity = "0";
    await run(380, (t) => {
      const e = ease(t), a = clamp((t - .7) / .3, 0, 1);
      el.style.transform = tf({ x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), r: lerp(from.r, to.r, e), k: lerp(from.k, to.k, e) }); el.style.opacity = (1 - a).toFixed(3);
      if (mini) mini.style.opacity = a.toFixed(3);
      allL.style.opacity = clamp((t - .15) / .6, 0, 1).toFixed(3);
      const o = (1 - clamp(t / .4, 0, 1)).toFixed(3); for (const x of others) x.style.opacity = o; ui.style.opacity = o;
    });
    if (off) return;
    oneL.classList.add(`${KS}-off`); allL.style.opacity = ""; if (mini) mini.style.opacity = "";
    for (const x of others) x.style.opacity = ""; ui.style.opacity = "";
    poseAll(); busy = false;
  }
  const roll = (b) => { if (!b || calm()) return; try { b.animate([{ transform: "rotate(-372deg) scale(1.2)" }, { transform: "rotate(-12deg)" }], { duration: 480, easing: "cubic-bezier(.3,.7,.3,1)" }); } catch { /* old */ } };

  stop = mountSub(root, {
    back,
    pages: N > 1 ? {
      n: N, at,
      drag(pp) { if (mode !== "one" || busy) return; p = pp; poseAll(); },
      settle(i, dir, how) {
        if (silent) { at = i; topDate = list[at].date; if (mode === "one") rest(); else root.dataset.at = String(at); return; }
        if (mode !== "one" || busy) { setTimeout(sync, 0); return; } // 攤開時橫滑不翻：mountSub 記的頁碼放下來再對回去
        if (Math.abs(i - at) > 1) return riffle(i);
        return settleTo(i, dir, how?.ms ?? 300);
      },
      prep(i) { if (mode === "one") make(i); },
    } : null,
    onArrive() {
      if (off) return;
      const k = fresh ? list.findIndex((q) => q.date === fresh) : -1;
      if (k < 0) return;
      seen(); // 開始放上去的那一刻記下看過（減少動態時直接記）
      if (calm()) return;
      if (mode === "all" && minis[k]) { // 攤開裡：在它自己的位置上輕輕落下
        const b = minis[k], m = miniAt(list, k);
        run(650, (t) => { const e = easeOut(t); b.style.transform = `translate(${n1(m.x)}px,${n1(m.y - 46 * (1 - e))}px) rotate(${(m.r - 2.5 * (1 - e)).toFixed(2)}deg) scale(${(1 + .06 * (1 - e)).toFixed(4)})`; b.style.opacity = Math.min(1, t / .35).toFixed(3); })
          .then(() => { b.style.opacity = ""; });
      } else if (mode === "one" && k === at) { // 夾裡：從上面落到最上面，輕輕擺一下
        run(800, (t) => {
          const e = t < .6 ? easeOut(t / .6) : 1, w = t < .6 ? 0 : Math.sin(((t - .6) / .4) * Math.PI) * (1 - (t - .6) / .4);
          lift = { y: -170 * (1 - e), r: -3.5 * (1 - e) + 1.1 * w, o: Math.min(1, t / .25) };
          const el = sheets.get(at); if (el) place(at, el);
        }).then(() => { lift = null; const el = sheets.get(at); if (el) place(at, el); });
      }
    },
    onLeave() { off = true; for (const a of anims) cancelAnimationFrame(a.id); anims.clear(); queue.length = 0; io?.disconnect(); ro?.disconnect(); sc?.removeEventListener("pointerdown", own); },
  });
  // 新到：第一格就停在「還沒放上去」的樣子（到了才落下；減少動態時就在原地）
  if (fresh && !calm()) {
    const k = list.findIndex((q) => q.date === fresh);
    if (k >= 0 && mode === "all" && minis[k]) { showMini(k); const m = miniAt(list, k); minis[k].style.transform = `translate(${n1(m.x)}px,${n1(m.y - 46)}px) rotate(${(m.r - 2.5).toFixed(2)}deg) scale(1.06)`; minis[k].style.opacity = "0"; }
    else if (k >= 0 && mode === "one" && k === at) { lift = { y: -170, r: -3.5, o: 0 }; const el = sheets.get(at); if (el) place(at, el); }
  }
  // 點：攤開裡的一張＝收進夾裡；銅牌＝攤開／收回；骰子＝隨機一張；夾裡最上面那張＝開文章（照連結走）
  root.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-ks-die]")) {
      e.preventDefault();
      if (N < 2 || busy) return;
      roll(t.closest("[data-ks-die]"));
      let j; do j = Math.floor(Math.random() * N); while (j === at);
      if (mode === "all") toOne(j, "drop"); else stop.go(j);
      return;
    }
    if (t.closest("[data-ks-all]")) { e.preventDefault(); if (mode === "all") toOne(at, "flip"); else toAll(); return; }
    const mi = t.closest(`.${KS}-mi`);
    if (mi) { e.preventDefault(); toOne(Number(mi.dataset.k), "flip"); return; }
    const sh = t.closest(`.${KS}-sh`);
    if (sh && (busy || p !== 0 || lift || Number(sh.dataset.k) !== at)) e.preventDefault();
  });
  return stop;
}
