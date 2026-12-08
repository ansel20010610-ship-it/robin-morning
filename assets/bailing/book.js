// 百靈誌「三隻生靈的圖鑑頁」（#/bailing/book，可帶 /<id>；編輯部自訂，2026-12-08）。
// 字全部在執行時讀 species.json（種類表），這裡不抄字；生靈的圖一律經 art.js 讀（還沒有圖的種借甲畫法 molch2，交代好的替身）。
// 版面：正面＝試玩頁那張圖鑑紙（圖、名字、這一隻的身長脾氣、郵戳、蠟印、出沒、進化）；往下捲是同一張紙的背面
// （同一張 paper.svg 拿掉橢圓框與兩條分隔線：出處、球探報告、蹤跡）。左右滑或點兩邊的銅鈕換一隻。
// 只有這個檔、book.css、sw.js 的 SHELL 與 app.js route() 的一行屬於這頁；class 前綴 bl-bk-（try.css 若還留在頁面上，
// 它沒有範圍的規則也碰不到這裡）。動畫只動 transform 與 opacity；prefers-reduced-motion 時直接切換。
// 離開這頁（app.js 的 cleanup）時拆掉所有監聽、計時器、動畫與 blob 網址。
import { defsSvg, sealSvg, laurelSvg, postmarkSvg, closeSvg, twToday, WOOD, VIEWS, UNDER } from "./try.js";
import { artInfo, artEl, artSrcs, decodeUrls, decodeEl, SHINY } from "./art.js";

const ORDER = ["molch2", "fuenfton1", "schwan"]; // 編輯部自訂的挑法：欄位形狀各不同
const SIL = { molch3: "kupfer/molch3" }; // 下一階剪影已經畫好、但還沒有 manifest 的（art.js 讀不到，照舊直接指檔）；其餘問 art.js
// 中文：棲地與時辰照《百靈誌_系統設計_v0》第 3 節；天氣、季節、月相、郵戳天氣是編輯部自訂（species.json 沒寫中文）
const HAB = { eaves: "窗簷", edge: "溫室林緣", terrace: "露台" };
const SLOT = { dawn: "晨", day: "晝", dusk: "暮", night: "夜" };
const WEA = { clear: "晴天", cloudy: "陰天", fog: "霧天", rain: "雨天", storm: "雷雨天" };
const SEA = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const MOON = { full: "滿月前後", new: "新月前後", crescent: "彎月的時候" };
const RAR = { common: "常見", uncommon: "少見", rare: "稀有", legendary: "傳說", amber: "琥珀" };
const PM_WEA = { clear: "晴", cloudy: "陰", fog: "霧", rain: "微雨", storm: "雷雨" }; // 試玩頁的雨天寫「微雨」

const W0 = 402; // 社長的 iPhone 寬
const SW = 372; // 紙寬（跟試玩頁的圖鑑頁一樣）
const GAP = 10; // 正面與背面兩張紙之間
const RM = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const f1 = (v) => Math.round(v * 10) / 10;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// 段落最後四個字綁在一起：末行不會只剩一兩個字（WebKit 的 text-wrap: pretty 會把整段排短、兩端對齊後字被拉開，所以不用它）
const tail = (s) => { const a = [...String(s ?? "")]; return a.length <= 6 ? esc(a.join("")) : `${esc(a.slice(0, -4).join(""))}<span class="bl-bk-nb">${esc(a.slice(-4).join(""))}</span>`; };
const url = (p) => new URL(p, import.meta.url).href;
const join = (a, last) => (a.length < 2 ? a[0] || "" : `${a.slice(0, -1).join("、")}${last}${a[a.length - 1]}`);

// 出沒條件寫成一句話
function whereText(sp, D) {
  if (sp.window) { const w = D.windows?.[sp.window]; return w?.zh ? `${w.zh}。` : ""; } // 傳說：windows 表的那個窗口
  const w = sp.where;
  if (!w) return "";
  const we = w.weather || [];
  const wea = ["clear", "cloudy", "rain"].every((k) => we.includes(k)) ? "不論晴雨" : join(we.map((k) => WEA[k]).filter(Boolean), "或");
  const slots = (w.slot || []).map((k) => SLOT[k]).filter(Boolean);
  const when = slots.length >= 4 ? "任何時辰" : slots.join("、");
  const star = sp.star && D.stars?.[sp.star]?.zh;
  const sky = [star ? `${star}升到頭頂時` : "", MOON[sp.moon] ? `只在${MOON[sp.moon]}` : ""].filter(Boolean).join("，");
  const hab = join((w.habitat || []).map((k) => HAB[k]).filter(Boolean), "或");
  const sea = (w.season || []).map((k) => SEA[k]).filter(Boolean);
  return `${wea}的${when}${sky ? `，${sky}` : ""}，在${hab}；${sea.length >= 4 ? "一年四季都有" : `${sea.join("、")}才有`}。`;
}

// 潛力星：五顆，0.5 一級
function starsSvg(p, id) {
  const s = 13, g = 3, n = 5, w = n * s + (n - 1) * g, v = Math.max(0, Math.min(5, Number(p) || 0));
  const fill = Math.floor(v) * (s + g) + (v % 1 ? s / 2 : 0);
  const star = (cx) => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.22 : s * 0.5; d += `${i ? "L" : "M"}${f1(cx + r * Math.cos(a))} ${f1(s / 2 + 0.6 + r * Math.sin(a))}`; } return `<path d="${d}Z"/>`; };
  let all = ""; for (let i = 0; i < n; i++) all += star(s / 2 + i * (s + g));
  return `<svg class="bl-bk-stars" viewBox="0 0 ${w} ${s}" width="${w}" height="${s}" role="img" aria-label="${v} 顆星，滿分 5 顆"><defs><clipPath id="bl-bk-sc-${id}"><rect width="${f1(fill)}" height="${s + 2}"/></clipPath></defs><g fill="none" stroke="#a8741f" stroke-width=".8" stroke-linejoin="round">${all}</g><g fill="#b8862e" stroke="#7a4c10" stroke-width=".4" stroke-linejoin="round" clip-path="url(#bl-bk-sc-${id})">${all}</g></svg>`;
}

// 換頁的銅鈕（跟試玩頁的關閉鈕同一種圓銅，刻一個箭頭）
const arrowSvg = (dir) => {
  const d = dir < 0 ? "M19.4 11L13.4 17L19.4 23" : "M14.6 11L20.6 17L14.6 23";
  return `<svg class="bl-bk-arrow-svg" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17.6" cy="18.6" r="15" fill="#120804" opacity=".5"/><circle cx="17" cy="17" r="15" fill="url(#bl-brassA)"/><circle cx="17" cy="17" r="15" fill="none" stroke="url(#bl-bevel)" stroke-width="1.1"/><circle cx="17" cy="17" r="11.2" fill="url(#bl-brassD)" opacity=".55"/><circle cx="17" cy="17" r="11.2" fill="none" stroke="#fff3c8" stroke-opacity=".4" stroke-width=".5"/>`
    + `<path d="${d}" fill="none" stroke="#fff3c8" stroke-opacity=".55" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(.4 .6)"/><path d="${d}" fill="none" stroke="#2a1704" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};

// 背面的紙：同一張 paper.svg，拿掉 manifest 寫的橢圓框（next.frame 一圈）與兩條分隔線（rules）上的線段。
// 判斷照每一段路徑起點（paper.svg 的路徑都用絕對座標 M 開頭）；拿不到原檔就用原本那張。
function stripPaper(svg, pm, { oval, rules }) {
  const fi = pm.frame?.inner, nf = pm.next?.frame, ys = [pm.rules?.underCreature, pm.rules?.underTitle].filter(Number.isFinite);
  if (!Array.isArray(fi) || !nf) return svg;
  const [x0, , x1] = fi;
  return svg.replace(/(<path\b[^>]*?\sd=")([^"]*)"/g, (all, head, d) => {
    const keep = d.split(/(?=M)/).filter((sub) => {
      const m = /^M\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/.exec(sub);
      if (!m) return true;
      const x = Number(m[1]), y = Number(m[2]);
      if (rules && x > x0 + 70 && x < x1 - 70 && ys.some((ry) => Math.abs(y - ry) <= 15)) return false;
      if (oval && x < x1 + 20) { const e = ((x - nf.cx) / nf.rx) ** 2 + ((y - nf.cy) / nf.ry) ** 2; if (e >= 0.6 && e <= 1.5) return false; }
      return true;
    });
    return `${head}${keep.join("")}"`;
  });
}

export function mountBook(startId) {
  const root = document.createElement("section");
  root.className = "bl-book";
  root.setAttribute("aria-label", "百靈誌");
  root.style.opacity = "0";
  root.innerHTML = `${defsSvg()}
<div class="bl-bk-desk" style="background-image:url('${WOOD}')"></div><div class="bl-bk-lamp"></div>
<div class="bl-bk-view"><div class="bl-bk-track"></div></div>
<button type="button" class="bl-bk-arrow bl-bk-prev" aria-label="上一隻">${arrowSvg(-1)}</button>
<button type="button" class="bl-bk-arrow bl-bk-next" aria-label="下一隻">${arrowSvg(1)}</button>
<div class="bl-bk-top"><button type="button" class="bl-bk-x" aria-label="關閉">${closeSvg}</button></div>`;
  const $ = (s) => root.querySelector(s);
  const view = $(".bl-bk-view"), track = $(".bl-bk-track"), prev = $(".bl-bk-prev"), next = $(".bl-bk-next");

  // 計時器與動畫都登記起來，離開時一次拆光
  let dead = false;
  const timers = new Set(), anims = new Set(), blobs = [];
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms); timers.add(id); return id; };
  const capped = (p, ms) => Promise.race([p, new Promise((res) => later(res, ms))]);
  // 動畫跑完自己把最後一格寫進 style 再拿掉（試玩頁記過：WebKit 的 commitStyles() 有時寫回開始前的值）
  function play(el, kf, opt) {
    if (!el || dead) return Promise.resolve();
    const o = typeof opt === "number" ? { duration: opt } : { ...opt };
    if (RM) { o.duration = 1; o.delay = 0; o.easing = "linear"; }
    o.fill = "forwards";
    let a;
    try { a = el.animate(kf, o); } catch { return Promise.resolve(); }
    anims.add(a);
    const end = kf[kf.length - 1];
    return a.finished.then(() => {
      anims.delete(a); if (dead) return;
      for (const p in end) if (p !== "offset" && p !== "easing") el.style[p] = String(end[p]);
      a.cancel();
    }, () => { anims.delete(a); });
  }

  // ——— 一隻一頁 ———
  let D = null, PM = {}, papers = { front: "", plain: "", noOval: "" }, INFO = {}; // INFO：id → art.js 的圖資訊
  const pages = []; // { sp, info, panel, leaves, view, shinyAt, front }
  let cur = 0, W = W0, k = 1;

  function frontHtml(sp, i) {
    const ps = SW / 1200, pm = PM;
    const R = (r, d) => { const o = r && [r.x, r.y, r.w, r.h].every(Number.isFinite) ? r : d; return { x: o.x * ps, y: o.y * ps, w: o.w * ps, h: o.h * ps }; };
    const box = (r) => `left:${f1(r.x)}px;top:${f1(r.y)}px;width:${f1(r.w)}px;height:${f1(r.h)}px`;
    const rc = R(pm.creature, { x: 150, y: 196, w: 900, h: 675 }), rt = R(pm.title, { x: 190, y: 930, w: 820, h: 250 });
    const rx = R(pm.text, { x: 190, y: 1250, w: 520, h: 380 }), rn = R(pm.next, { x: 776, y: 1300, w: 240, h: 180 });
    const fi = Array.isArray(pm.frame?.inner) ? pm.frame.inner : null, nf = pm.next?.frame, U = UNDER.kupfer;
    const evo = sp.evolve && D.species.some((s) => s.id === sp.evolve.to) ? sp.evolve : null;
    if (fi) rx.h = Math.min(rx.h, (fi[3] - 62) * ps - rx.y); // 下緣停在內框左下角的角花上面（試玩頁同一條）
    if (!evo) rx.w = rt.w; // 沒有下一階：那一格沒有橢圓框，字橫跨整個內框
    const fam = D.families?.[sp.family] || {};
    const temper = sp.tempers?.length ? sp.tempers[Math.floor(Math.random() * sp.tempers.length)] : "";
    const pmW = PM_WEA[(sp.where?.weather || [])[0]] || "晴";
    const pmk = postmarkSvg(twToday()).replaceAll("台中・微雨", `台中・${pmW}`).replaceAll("bl-pmTop", `bl-pmTop-${i}`).replaceAll("bl-pmBot", `bl-pmBot-${i}`);
    const q = evo ? { x: nf && Number.isFinite(nf.cx) ? nf.cx * ps : rn.x + rn.w / 2, y: nf && Number.isFinite(nf.cy + nf.ry) ? (nf.cy + nf.ry) * ps + 5 : rn.y + rn.h + 6 } : null;
    return `<div class="bl-bk-pg">
  <div class="bl-bk-plate" style="${box(rc)}"><img class="bl-bk-pv" data-k="a" alt="${esc(sp.zh)}"><img class="bl-bk-pv" data-k="b" alt=""></div>
  <div class="bl-bk-tabs" role="tablist" style="left:${f1(rc.x)}px;width:${f1(rc.w)}px;top:${f1(rc.y + 8)}px">${VIEWS.map(([v, label]) => `<button type="button" role="tab" class="bl-bk-tab" data-view="${v}">${label}${v === "shiny" ? '<i class="bl-bk-swatch"></i>' : ""}</button>`).join("")}</div>
  <div class="bl-bk-cap" style="left:${f1(rc.x + U.cap)}px;top:${f1(rc.y + rc.h - 42)}px"><p><b>身長</b><span>${esc(sp.length_cm)} cm</span></p><p><b>脾氣</b><span>${esc(temper)}</span></p></div>
  <div class="bl-bk-pm" style="left:${f1(rc.x + rc.w + U.pm[0])}px;top:${f1(rc.y + rc.h + U.pm[1])}px">${pmk}</div>
  <div class="bl-bk-seal" style="left:${f1(rc.x + U.seal - 25)}px;top:${f1(rc.y + rc.h - 16 - 25)}px"><div class="bl-bk-laurel">${laurelSvg()}</div>${sealSvg()}</div>
  <div class="bl-bk-ttl" style="${box(rt)}"><h2 class="bl-bk-zh">${esc(sp.zh)}</h2><p class="bl-bk-de">${esc(sp.de)}</p><p class="bl-bk-la">${esc(sp.latin)}</p><p class="bl-bk-fam"><span>${esc(fam.zh)}</span><span class="bl-bk-dot">·</span><span class="bl-bk-famde">${esc(fam.de)}</span><span class="bl-bk-rar">${esc(RAR[sp.rarity] || "")}</span></p></div>
  <div class="bl-bk-txt${evo ? "" : " is-wide"}" style="${box(rx)}"><p class="bl-bk-row"><b>出沒</b><span>${esc(whereText(sp, D))}</span></p>${evo ? `<p class="bl-bk-row"><b>進化</b><span>要 ${esc(evo.drops)} 滴靈露</span></p>` : ""}</div>
  ${evo ? `<div class="bl-bk-evo" style="${box(rn)}" aria-label="下一階：還沒見過"><img alt="" data-src="${SIL[evo.to] ? url(`./art/${SIL[evo.to]}/silhouette.svg`) : (INFO[evo.to] && artSrcs(INFO[evo.to], { view: "silhouette" })[0]) || ""}"></div><span class="bl-bk-q" aria-hidden="true" style="left:${f1(q.x)}px;top:${f1(q.y)}px">？？？</span>` : ""}
</div>`;
  }
  function backHtml(sp, i) {
    const ps = SW / 1200, fi = Array.isArray(PM.frame?.inner) ? PM.frame.inner : [160, 172, 1040, 1628];
    // 內框往內讓開四角的角花與沿邊的小枝（約 50 單位）
    const x = (fi[0] + 50) * ps, y = (fi[1] + 44) * ps, w = (fi[2] - fi[0] - 100) * ps, h = (fi[3] - fi[1] - 88) * ps;
    const sc = sp.scout || {}, tr = sp.trace || {};
    return `<div class="bl-bk-body" style="left:${f1(x)}px;top:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px"><div class="bl-bk-flow">
  <section class="bl-bk-sec"><h3>出處</h3><p class="bl-bk-p">${tail(sp.source)}</p></section>
  <section class="bl-bk-sec"><h3>球探報告</h3>
    <p class="bl-bk-row"><b>性格</b><span>${esc(sc.temper)}</span></p>
    <p class="bl-bk-row"><b>偏好</b><span>${esc(sc.likes)}</span></p>
    <p class="bl-bk-row bl-bk-pot"><b>潛力</b><span>${starsSvg(sc.potential, i)}</span></p>
    <p class="bl-bk-p">${tail(sc.report)}</p></section>
  <section class="bl-bk-sec"><h3>蹤跡</h3><p class="bl-bk-p"><b class="bl-bk-kind">${esc(tr.kind)}</b>${tail(tr.text)}</p></section>
</div></div>`;
  }
  // 紙的尺寸一開始就寫進 HTML：紙是絕對定位，沒寫的那一刻兩個停點都擠在 0，WebKit 會記成「停在背面」，量好後就捲到背面去
  function dims() {
    W = root.clientWidth || innerWidth;
    k = Math.min(1, (W - 30) / SW);
    return { SH: SW * 1.5, vh: view.clientHeight };
  }
  function build() {
    const { SH, vh } = dims();
    const leaf = (j) => `width:${f1(SW * k)}px;height:${f1(SH * k)}px${j ? `;margin-top:${GAP}px` : ""}`;
    const sheet = `width:${SW}px;height:${SH}px${k < 1 ? `;transform:scale(${k})` : ""}`;
    track.style.width = `${W * pages.length}px`;
    track.innerHTML = pages.map((p, i) => `<div class="bl-bk-panel" data-i="${i}" role="group" aria-label="${esc(p.sp.zh)}" style="width:${W}px">
<div class="bl-bk-leaf" style="${leaf(0)}"><div class="bl-bk-sheet" style="${sheet}"><img class="bl-bk-paper" alt="" data-paper="${p.evo ? "front" : "noOval"}">${frontHtml(p.sp, i)}</div></div>
<div class="bl-bk-leaf" style="${leaf(1)}"><div class="bl-bk-sheet" style="${sheet}"><img class="bl-bk-paper" alt="" data-paper="plain">${backHtml(p.sp, i)}</div></div>
<div class="bl-bk-tail" style="height:${Math.max(0, f1(vh - SH * k))}px"></div></div>`).join("");
    track.querySelectorAll(".bl-bk-panel").forEach((el, i) => { pages[i].panel = el; });
  }

  // ——— 版面：窄一點的手機整張紙等比縮；兩張紙之間、捲到背面時底下的留白 ———
  function fit() {
    const { SH, vh } = dims();
    track.style.width = `${W * pages.length}px`;
    root.querySelectorAll(".bl-bk-panel").forEach((el) => { el.style.width = `${W}px`; });
    root.querySelectorAll(".bl-bk-leaf").forEach((el, j) => { el.style.width = `${f1(SW * k)}px`; el.style.height = `${f1(SH * k)}px`; if (j % 2) el.style.marginTop = `${GAP}px`; });
    root.querySelectorAll(".bl-bk-sheet").forEach((el) => { el.style.transform = k < 1 ? `scale(${k})` : ""; });
    root.querySelectorAll(".bl-bk-tail").forEach((el) => { el.style.height = `${Math.max(0, f1(vh - SH * k))}px`; });
    // 兩邊的銅鈕：圓心對紙的左右邊緣，高度在紙的正中（捲到正面或背面時都一樣）
    const top = view.offsetTop + (SH * k) / 2 - 44, lx = (W - SW * k) / 2;
    prev.style.top = next.style.top = `${f1(top)}px`;
    prev.querySelector("svg").style.left = `${f1(lx - 15)}px`;
    next.querySelector("svg").style.right = `${f1(lx - 15)}px`;
    track.style.transform = `translateX(${-cur * W}px)`;
  }
  // 背面：段落之間的空依字數分（最多 22 px），整塊在框裡上下置中；放不下才換成 12 px 的密排
  function fitBack() {
    root.querySelectorAll(".bl-bk-body").forEach((body) => {
      const flow = body.querySelector(".bl-bk-flow");
      body.classList.remove("is-dense");
      flow.style.setProperty("--g", "0px"); flow.style.paddingTop = "0px";
      let free = body.clientHeight - flow.offsetHeight;
      if (free < 16) { body.classList.add("is-dense"); free = body.clientHeight - flow.offsetHeight; }
      const g = Math.max(6, Math.min(22, free / 4));
      flow.style.setProperty("--g", `${f1(g)}px`);
      flow.style.paddingTop = `${f1(Math.max(0, (free - 2 * g) / 2))}px`;
    });
    // 正面的出沒那一格：句子長到把「進化」擠出格子，行距收一點（字不縮）
    root.querySelectorAll(".bl-bk-txt").forEach((t) => { t.classList.remove("is-dense"); if (t.scrollHeight > t.clientHeight + 0.5) t.classList.add("is-dense"); });
    // 德文名放不下就縮一點（最小 12 px）
    root.querySelectorAll(".bl-bk-ttl").forEach((ttl) => {
      const de = ttl.querySelector(".bl-bk-de"); let f = 13; de.style.fontSize = `${f}px`;
      while (f > 12 && de.offsetWidth > ttl.clientWidth * 0.98 + 0.5) { f -= 0.25; de.style.fontSize = `${f}px`; }
    });
  }

  // ——— 圖：速寫・銅版・典藏・異色（異色點一次換一色），經 art.js（沒有自己圖的種借 molch2）———
  // art.js 說這一種沒有的看法不出那籤；每換一次都拿新元素換掉後面那張（同一個 <img> 只改 # 不會重畫），照舊交叉淡入（只動 opacity）。
  async function showView(p, v, instant) {
    const A = p.info, ok = (k2) => A.views.includes(k2);
    const tabs = p.panel.querySelectorAll(".bl-bk-tab");
    tabs.forEach((t) => { const k2 = t.dataset.view; t.hidden = k2 === "shiny" ? !A.shiny.length : !ok(k2); });
    if (v === "shiny" ? !A.shiny.length : !ok(v)) v = ["engraving", "plate", "sketch"].find(ok) || "plate";
    p.view = v;
    const want = { view: v, alt: p.sp.zh };
    if (v === "shiny") { const k2 = A.shiny[p.shinyAt % A.shiny.length]; want.view = "plate"; want.shiny = k2; p.panel.querySelector(".bl-bk-swatch").style.background = SHINY[k2]; }
    tabs.forEach((t) => { const on = t.dataset.view === v; t.classList.toggle("is-on", on); t.setAttribute("aria-selected", String(on)); });
    const backK = p.front === "a" ? "b" : "a";
    const front = p.panel.querySelector(`.bl-bk-pv[data-k="${p.front}"]`), back = p.panel.querySelector(`.bl-bk-pv[data-k="${backK}"]`);
    const my = p.seq = (p.seq || 0) + 1; // 還在解碼的上一次點擊就作廢
    if (front.dataset.blArt === artSrcs(A, want).join(" ")) return;
    const el = artEl(A, want);
    el.classList.add("bl-bk-pv"); el.dataset.k = instant ? p.front : backK;
    await decodeEl(el);
    if (dead || my !== p.seq) return;
    const still = (e) => { try { e.getAnimations?.().forEach((a) => a.cancel()); } catch { /* ignore */ } };
    if (instant) { still(front); still(back); front.replaceWith(el); el.style.opacity = "1"; back.style.opacity = "0"; return; }
    el.style.opacity = "0";
    back.replaceWith(el);
    front.setAttribute("aria-hidden", "true");
    play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 });
    play(front, [{ opacity: 1 }, { opacity: 0 }], { duration: 360 });
    p.front = backK;
  }

  // ——— 換一隻 ———
  function arrows() {
    prev.classList.toggle("is-off", cur <= 0); next.classList.toggle("is-off", cur >= pages.length - 1);
    prev.tabIndex = cur <= 0 ? -1 : 0; next.tabIndex = cur >= pages.length - 1 ? -1 : 0;
  }
  let moving = false;
  async function go(n, from) {
    n = Math.max(0, Math.min(pages.length - 1, n));
    const to = `translateX(${-n * W}px)`, start = from ?? `translateX(${-cur * W}px)`;
    const changed = n !== cur;
    cur = n; arrows();
    if (changed) { try { history.replaceState(history.state, "", `#/bailing/book/${pages[n].sp.id}`); } catch { /* ignore */ } }
    moving = true; track.classList.add("is-moving");
    await play(track, [{ transform: start }, { transform: to }], { duration: 320, easing: "cubic-bezier(.25,.8,.3,1)" });
    track.style.transform = to;
    track.classList.remove("is-moving"); moving = false;
  }

  // 左右滑：只接橫向的拖（直向交給紙的捲動，panel 是 touch-action: pan-y）
  let drag = null, dragged = false;
  function down(e) {
    if (moving || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false, dx: 0 };
    dragged = false;
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { drag.on = true; dragged = true; track.classList.add("is-moving"); try { view.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      else if (Math.abs(dy) > 10) { drag = null; return; }
      else return;
    }
    const edge = (dx > 0 && cur === 0) || (dx < 0 && cur === pages.length - 1);
    drag.dx = edge ? dx / 3 : dx;
    track.style.transform = `translateX(${f1(-cur * W + drag.dx)}px)`;
  }
  function up(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) return;
    const v = d.dx / Math.max(1, performance.now() - d.t);
    let n = cur;
    if (!cancel && (d.dx < -W * 0.18 || v < -0.45)) n = cur + 1;
    else if (!cancel && (d.dx > W * 0.18 || v > 0.45)) n = cur - 1;
    go(n, `translateX(${f1(-cur * W + d.dx)}px)`);
  }

  // ——— 監聽：全部綁在這頁自己的元素上 ———
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  on(view, "pointerdown", down);
  on(view, "pointermove", move);
  on(view, "pointerup", (e) => up(e, false));
  on(view, "pointercancel", (e) => up(e, true));
  on(root, "click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest(".bl-bk-x")) { location.hash = "#/"; return; }
    if (t.closest(".bl-bk-prev")) { if (!moving) go(cur - 1); return; }
    if (t.closest(".bl-bk-next")) { if (!moving) go(cur + 1); return; }
    if (dragged) { dragged = false; return; }
    const tab = t.closest(".bl-bk-tab"), p = tab && pages[Number(tab.closest(".bl-bk-panel")?.dataset.i)];
    if (p) { if (tab.dataset.view === "shiny" && p.view === "shiny") p.shinyAt++; showView(p, tab.dataset.view, false); }
  });
  // 下拉更新（pull.js 綁在 document）不要從這頁開始
  const stop = (e) => e.stopPropagation();
  on(root, "touchstart", stop, { passive: true });
  on(root, "touchmove", stop, { passive: true });
  on(root, "contextmenu", (e) => e.preventDefault());
  on(window, "resize", () => { if (pages.length) fit(); });

  // ——— 開頁：字、紙、圖都備好、量好才淡入（版面不跳） ———
  document.documentElement.classList.add("bl-bk-on");
  document.body.append(root);
  if (!document.querySelector("link[data-bl-book]")) {
    const link = document.createElement("link"); link.rel = "stylesheet"; link.dataset.blBook = ""; link.href = url("./book.css");
    document.head.append(link);
  }
  const cssReady = () => new Promise((res) => { const l = document.querySelector("link[data-bl-book]"); if (l.sheet) res(); else { l.addEventListener("load", res, { once: true }); l.addEventListener("error", res, { once: true }); later(res, 2500); } });
  const fonts = () => (document.fonts?.load ? Promise.all([
    "600 12px 'Noto Serif TC'", "400 13px 'Noto Serif TC'", "700 22px 'Shippori Mincho B1'", "600 13px 'Cormorant SC'",
    "italic 500 14px 'Cormorant Garamond'", "400 15px 'Old Standard TT'",
  ].map((f) => document.fonts.load(f, "百靈Aa1").catch(() => {}))) : Promise.resolve());
  (async () => {
    let paperText = "";
    try {
      const [sp, pm, txt, infos] = await Promise.all([
        fetch(url("./species.json")).then((r) => (r.ok ? r.json() : Promise.reject(new Error("species.json")))),
        fetch(url("./art/kupfer/page/manifest.json")).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
        fetch(url("./art/kupfer/page/paper.svg")).then((r) => (r.ok ? r.text() : "")).catch(() => ""),
        Promise.all(ORDER.map((id) => artInfo(id))),
        cssReady(),
      ]);
      D = sp; PM = pm; paperText = txt;
      infos.forEach((a) => { INFO[a.id] = a; });
      // 下一階的剪影也問 art.js（SIL 裡的照舊直接指檔）
      const evoIds = [...new Set(ORDER.map((id) => D.species.find((s) => s.id === id)?.evolve?.to).filter((to) => to && !SIL[to] && !INFO[to]))];
      (await Promise.all(evoIds.map((id) => artInfo(id)))).forEach((a) => { INFO[a.id] = a; });
    } catch { /* 讀不到種類表：只留書桌與關閉 */ }
    if (dead) return;
    if (D) {
      papers.front = url("./art/kupfer/page/paper.svg");
      const blob = (o) => { if (!paperText) return papers.front; const u = URL.createObjectURL(new Blob([stripPaper(paperText, PM, o)], { type: "image/svg+xml" })); blobs.push(u); return u; };
      papers.noOval = blob({ oval: true, rules: false });
      papers.plain = blob({ oval: true, rules: true });
      ORDER.forEach((id) => { const sp = D.species.find((s) => s.id === id); if (sp) pages.push({ sp, info: INFO[id], evo: sp.evolve && D.species.some((s) => s.id === sp.evolve.to), view: "engraving", shinyAt: 0, front: "a" }); });
      cur = Math.max(0, ORDER.filter((id) => pages.some((p) => p.sp.id === id)).indexOf(startId));
      build();
      fit();
      arrows();
      // 圖：紙三種、剪影、四籤裡的銅版；一次最多解 4 張（art.js 的隊），最多等 4 秒
      const imgs = [...root.querySelectorAll("img[data-paper], img[data-src]")];
      const srcOf = (im) => (im.dataset.paper ? papers[im.dataset.paper] : im.dataset.src);
      const all = [...imgs.map(srcOf), ...pages.flatMap((p) => artSrcs(p.info, { view: "engraving" }))];
      await Promise.all([capped(decodeUrls(all), 4000), capped(fonts(), 2500)]);
      if (dead) return;
      imgs.forEach((im) => { im.src = srcOf(im); });
      await Promise.all(pages.map((p) => showView(p, "engraving", true)));
      if (dead) return;
      fitBack();
      pages.forEach((p) => { p.panel.scrollTop = 0; }); // 每一隻都從正面開始
    }
    play(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 380 });
  })();

  return function teardown() {
    dead = true; drag = null;
    timers.forEach(clearTimeout); timers.clear();
    anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } }); anims.clear();
    offs.forEach((off) => off()); offs.length = 0;
    blobs.forEach((u) => URL.revokeObjectURL(u)); blobs.length = 0;
    root.remove();
    document.documentElement.classList.remove("bl-bk-on");
  };
}
