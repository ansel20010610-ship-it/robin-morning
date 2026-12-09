// 百靈誌 火漆信（宮殿接力單三、13，2026-12-10，編輯部自訂；v0 第 11 節：多的蛋或異色封進火漆信，傳連結給認識的人，
// 對方敲碎火漆收下，永遠記著是誰送的。不用帳號、沒有廣場、沒有排行榜）。
//   openPostSheet({ onChange })  寄信那一頁（圖鑑「溫室」紙上的火漆鈕打開）：挑一顆蛋或一隻不是代表的異色、寫自己的名字、封上火漆
//                                （society.playSealPost 演封信），再「傳給朋友」（iPhone 的分享）或「複製連結」。寄出過的信列在下面，可以再傳一次。
//                                寄出去的那一顆／那一隻就不在自己的存檔了（G.seal）；onChange() 讓溫室紙的苔巢跟著換。
//   mountLetter(id)              #/bailing/letter/<id>：朋友點連結進來。信封滑進來、「X 寄來的」、點火漆敲開（G.openLetter，一封只拆一次）、
//                                牠升起來；點一下就翻到圖鑑那一頁（蛋＝目錄的溫室紙）。回 cleanup。
// 規則、網路都在 game.js（G.seal／peekLetter／openLetter）；這裡只畫。class 前綴 bl-pt-。
import * as G from "./game.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const url = (p) => new URL(p, import.meta.url).href;
const FROM_KEY = "rm.bailing.from"; // 上次寫的寄件人名字（下次預先填好）
const SHINY_ZH = { moon: "月光白", gold: "金箔", blue: "青花" };
const SWATCH = { moon: "#EEF0F4", gold: "#D9A93C", blue: "#2F5597" };
const ERR = { name: "寫上你的名字，對方才知道是誰送的", gone: "這一顆／這一隻已經不在了", busy: "今天寄的信太多了，明天再寄", net: "連不上，等一下再試一次" };
const twDay = (iso) => { const t = Date.parse(iso); if (!Number.isFinite(t)) return ""; const d = new Date(t + 8 * 3600e3); return `${d.getUTCMonth() + 1}／${d.getUTCDate()}`; }; // 台灣日期
// 收到蛋：開圖鑑、翻到溫室紙（苔巢在那一張；book.js 認 nest）
function toNest() { location.hash = "#/bailing/book/nest"; }
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 私密模式 */ } } };

function css() {
  let l = document.querySelector("link[data-bl-post]");
  if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.blPost = ""; l.href = url("./letter.css"); document.head.append(l); }
  if (l.sheet) return Promise.resolve();
  return new Promise((res) => { l.addEventListener("load", res, { once: true }); l.addEventListener("error", res, { once: true }); setTimeout(res, 2500); });
}
const society = () => import("./society.js");

// 小火漆（22×22，鈕上用）
export const waxDot = `<svg class="bl-pt-dot" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11.4" cy="11.8" r="9" fill="#1c0204" opacity=".4"/><circle cx="11" cy="11" r="9" fill="#8a101a"/><circle cx="11" cy="11" r="6.4" fill="#6e0b14" stroke="#c0273a" stroke-width=".6"/><path d="M7.6 12.4C8.6 10 11.4 8.6 14 9.6L12.6 10.8L14.4 12C12.4 13.6 9.4 13.8 7.6 12.4Z" fill="#b4313b"/><path d="M5.4 8C6.6 6 8.6 4.8 10.8 4.8" fill="none" stroke="#ffc2b8" stroke-width=".9" stroke-linecap="round" opacity=".55"/></svg>`;

// ——— 寄信那一頁 ———
let sheetOpen = false;
export async function openPostSheet({ onChange } = {}) {
  if (sheetOpen) return;
  sheetOpen = true;
  await Promise.all([G.ready(), css()]).catch(() => {});
  const root = document.createElement("div");
  root.className = "bl-pt";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "火漆信");
  const offs = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); };
  let pick = null, busy = false, done = null;
  const close = () => { offs.forEach((f) => f()); root.remove(); sheetOpen = false; };

  function draw() {
    const sa = G.sealables(), sent = G.sent().slice(0, 5);
    const opts = [];
    if (sa.eggs) opts.push({ key: "egg", html: `<span class="bl-pt-egg" aria-hidden="true"></span><b>一顆蛋</b><i>苔巢裡最新的那一顆</i>` });
    for (const x of sa.shiny) opts.push({ key: x.uid, html: `<span class="bl-pt-sw" style="background:${SWATCH[x.shiny] || "#ccc"}" aria-hidden="true"></span><b>${esc(x.name || x.zh)}</b><i>${esc(x.name ? `${x.zh}・${SHINY_ZH[x.shiny] || ""}` : SHINY_ZH[x.shiny] || "")}</i>` });
    if (!opts.some((o) => o.key === pick)) pick = opts.length ? opts[0].key : null;
    const from = ls.get(FROM_KEY) || "";
    root.innerHTML = `<div class="bl-pt-dim"></div><div class="bl-pt-card">
<button type="button" class="bl-pt-x" aria-label="關閉">×</button>
<div class="bl-pt-head">${waxDot}<h2>火漆信</h2><p>Siegelbrief</p></div>
${done ? `<div class="bl-pt-done"><p class="bl-pt-lead">封好了</p>
<div class="bl-pt-row"><button type="button" class="bl-pt-btn is-main" data-share="${esc(done.id)}">傳給朋友</button><button type="button" class="bl-pt-btn" data-copy="${esc(done.id)}">複製連結</button></div>
<p class="bl-pt-url">${esc(done.url)}</p><button type="button" class="bl-pt-link" data-again>再寄一封</button></div>`
  : opts.length ? `<p class="bl-pt-lead">封進信裡的</p><div class="bl-pt-opts" role="radiogroup">${opts.map((o) => `<button type="button" role="radio" class="bl-pt-opt${o.key === pick ? " is-on" : ""}" aria-checked="${o.key === pick}" data-pick="${esc(o.key)}">${o.html}</button>`).join("")}</div>
<label class="bl-pt-from"><span>寄件人</span><input type="text" maxlength="${G.LETTER_FROM_MAX}" autocomplete="nickname" enterkeyhint="done" placeholder="你的名字" value="${esc(from)}"></label>
<p class="bl-pt-err" aria-live="polite"></p>
<button type="button" class="bl-pt-btn is-main bl-pt-seal"${busy ? " disabled" : ""}>封上火漆</button>`
  : `<p class="bl-pt-lead">苔巢裡還沒有蛋，也沒有多的異色。</p>`}
${sent.length ? `<div class="bl-pt-sent"><h3>寄出的信</h3>${sent.map((x) => `<div class="bl-pt-si"><span>${esc(x.k === "egg" ? "一顆蛋" : x.it.name || (G.species(x.it.id) || {}).zh || "")}</span><em>${esc(twDay(x.at))}</em><button type="button" class="bl-pt-link" data-share="${esc(x.id)}">再傳一次</button></div>`).join("")}</div>` : ""}
</div>`;
  }
  async function share(id) {
    const u = G.letterUrl(id), from = ls.get(FROM_KEY) || "";
    const data = { title: "百靈誌火漆信", text: from ? `${from}寄給你一封百靈誌的火漆信` : "一封百靈誌的火漆信", url: u };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    copy(id);
  }
  async function copy(id) {
    const u = G.letterUrl(id);
    let okk = false;
    try { await navigator.clipboard.writeText(u); okk = true; } catch { okk = false; }
    const b = root.querySelector(`[data-copy="${id}"]`) || root.querySelector(`[data-share="${id}"]`);
    if (b) { const t = b.textContent; b.textContent = okk ? "已複製" : "長按上面的連結複製"; setTimeout(() => { if (b.isConnected) b.textContent = t; }, 1800); }
  }
  async function seal() {
    if (busy || !pick) return;
    const inp = root.querySelector(".bl-pt-from input"), err = root.querySelector(".bl-pt-err");
    const name = (inp && inp.value || "").trim();
    if (!name) { err.textContent = ERR.name; inp && inp.focus(); return; }
    ls.set(FROM_KEY, name);
    const sa = G.sealables(), item = pick === "egg" ? { k: "egg", from: name } : (() => { const x = sa.shiny.find((y) => y.uid === pick); return x ? { k: "shiny", id: x.id, shiny: x.shiny, name: x.name, from: name, form: null } : null; })();
    if (!item) { err.textContent = ERR.gone; draw(); return; }
    busy = true;
    const btn = root.querySelector(".bl-pt-seal"); if (btn) { btn.disabled = true; btn.textContent = "封信中…"; }
    const r = await G.seal(item.k, item.k === "egg" ? null : pick, name);
    busy = false;
    if (r.error) { draw(); const e2 = root.querySelector(".bl-pt-err"); if (e2) e2.textContent = ERR[r.error] || ERR.net; return; }
    try { onChange && onChange(); } catch { /* ignore */ }
    root.style.visibility = "hidden";
    try { const so = await society(); await so.playSealPost(item); } catch { /* 畫面出錯也照樣給連結 */ }
    root.style.visibility = "";
    done = r;
    draw();
  }
  on(root, "click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest(".bl-pt-x") || t.classList.contains("bl-pt-dim")) { close(); return; }
    const pb = t.closest("[data-pick]"); if (pb) { pick = pb.dataset.pick; root.querySelectorAll(".bl-pt-opt").forEach((b) => { const on2 = b.dataset.pick === pick; b.classList.toggle("is-on", on2); b.setAttribute("aria-checked", String(on2)); }); return; }
    if (t.closest(".bl-pt-seal")) { seal(); return; }
    const sh = t.closest("[data-share]"); if (sh) { share(sh.dataset.share); return; }
    const cp = t.closest("[data-copy]"); if (cp) { copy(cp.dataset.copy); return; }
    if (t.closest("[data-again]")) { done = null; draw(); }
  });
  on(root, "keydown", (e) => { if (e.key === "Escape") close(); else if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); e.target.blur(); } });
  const stop = (e) => e.stopPropagation(); // 下拉更新不要從這裡開始
  on(root, "touchstart", stop, { passive: true });
  on(root, "touchmove", stop, { passive: true });
  on(window, "hashchange", () => { if (!String(location.hash).startsWith("#/bailing")) close(); });
  draw();
  document.body.append(root);
}

// ——— 朋友點連結進來 ———
export function mountLetter(id, main) {
  let dead = false;
  const wrap = document.createElement("section");
  wrap.className = "bl-pt-page";
  wrap.setAttribute("aria-label", "火漆信");
  (main || document.body).append(wrap);
  const say = (msg) => { if (dead) return; wrap.innerHTML = `<div class="bl-pt-card is-page"><div class="bl-pt-head">${waxDot}<h2>火漆信</h2><p>Siegelbrief</p></div><p class="bl-pt-lead">${esc(msg)}</p><a class="bl-pt-btn is-main" href="#/bailing">去觀測鏡</a></div>`; };
  (async () => {
    await Promise.all([G.ready(), css()]).catch(() => {});
    if (dead) return;
    const L = await G.peekLetter(String(id || "").toUpperCase());
    if (dead) return;
    if (L.error) { say(L.error === "net" ? "連不上，等一下再點一次連結。" : "找不到這封信（可能已經過了一年）。"); return; }
    if (L.opened) { if (L.got) { if (L.k === "shiny" && L.it) location.hash = `#/bailing/book/${L.it.id}`; else toNest(); return; } say(`這封${L.from}寄的信已經被拆開收下了。`); return; }
    const so = await society();
    const r = await so.playOpenPost(L, () => G.openLetter(String(id).toUpperCase()));
    if (dead) return;
    if (r && !r.error) { if (r.k === "shiny" && r.indiv) location.hash = `#/bailing/book/${r.indiv.id}`; else toNest(); }
    else if (r && r.error === "closed") location.hash = "#/bailing";
    else say(r && r.error === "opened" ? "這封信已經被拆開收下了。" : "拆不開，等一下再點一次連結。");
  })().catch(() => say("拆不開，等一下再點一次連結。"));
  return () => { dead = true; wrap.remove(); };
}
