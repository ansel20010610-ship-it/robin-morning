// 百靈誌 問博物學家（宮殿接力單 三、13；社長 12-10「不算，要做」，樣張挑「ㄧ 甲 子」）：圖鑑某一種的頁面點「問博士」，
// 打一個問題，維也納百靈博物學會的阿姆澤爾博士寫一段短信回答（scripts/nest-worker.js POST /{code}/bl-ask；Claude、社長的
// Console 額度；跟「問這篇」共用每天 40 題）。做法照「問這篇」（app.js askBox）：三顆現成問題只填字、手機留每一種最近 5 則、
// 「清除問答」按兩次才清；伺服器不留問題。
//   openAsk(sp, where)：sp＝species.json 的那一筆、where＝頁面上「出沒」那一行（book.js whereText；伺服器不再自己翻代碼）。
//   驗收台：window.__blAsk = async (id, q) => ({ status, json }) 就不連網（預覽站沒有這條路由，社長按 Deploy 才有）。
import { esc, store, toast, paragraphs, within } from "../util.js";

const PICKS = ["牠吃什麼？", "牠為什麼叫這個名字？", "去哪裡比較容易遇到牠？"];
const KEEP = 5, KEEP_SP = 40; // 每一種最近 5 則、最多記 40 種
const url = (p) => new URL(p, import.meta.url).href;
let apiP = null;
let opening = null, closeCur = null; // 三、16 複核：等 CSS 那一下也算開著（第一次開連點不疊兩層）；圖鑑退場時 closeAsk() 一起關

function css() {
  let l = document.querySelector("link[data-bl-ask]");
  if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.blAsk = ""; l.href = url("./ask.css"); document.head.append(l); }
  if (l.sheet) return Promise.resolve();
  return new Promise((res) => { l.addEventListener("load", res, { once: true }); l.addEventListener("error", res, { once: true }); setTimeout(res, 2500); });
}
function api() {
  if (!apiP) apiP = fetch(new URL("../../content/config.json", import.meta.url).href, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
    .then((c) => (c && c.nest && typeof c.nest.api === "string" ? c.nest.api.replace(/\/+$/, "") : null)).catch(() => null);
  return apiP.then((a) => { if (!a) apiP = null; return a; });
}
async function send(id, q, where) {
  if (typeof window.__blAsk === "function") { try { return await window.__blAsk(id, q); } catch { return null; } }
  const n = store.get("nest"), base = await api();
  if (!n || typeof n.code !== "string" || !n.me || !base) return { status: 503, json: {} };
  try {
    const r = await fetch(`${base}/${encodeURIComponent(n.code)}/bl-ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member: n.me, id, q, where }), ...within(60000) });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  } catch { return null; }
}
const errText = (r) => !r ? "沒寄到，問題還留著" : r.status === 429 ? "今天已經問了四十題（跟「問這篇」合計）"
  : r.status === 403 ? (r.json?.error === "not in this yard" ? "這支手機還沒跟院子對上，先打開一次後院再問；問題還留著" : "這個後院不能問")
  : r.json?.error === "out of credit" ? "這個月的額度用完了" : r.json?.error === "busy" ? "博士現在忙，過一分鐘再試；問題還留著"
  : r.status === 503 ? "還沒接好，過一陣子再試" : "沒寄到，問題還留著";

const qaHtml = (x) => `<div class="bl-ak-qa"><p class="bl-ak-q">${esc(x.q)}</p><div class="bl-ak-a">${paragraphs(x.a)}<p class="bl-ak-sig">—— A. Amsel</p></div></div>`;

export function closeAsk() { opening = null; if (closeCur) closeCur(); }

export async function openAsk(sp, where = "") {
  if (!sp || !sp.id || opening || document.querySelector(".bl-ak")) return;
  const me = opening = {};
  await css();
  if (opening !== me) return; // 等 CSS 的時候圖鑑關掉了
  opening = null;
  const all = store.get("bl.ask", {}), mine = Array.isArray(all[sp.id]) ? all[sp.id] : [];
  const el = document.createElement("div");
  el.className = "bl-ak";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "請教阿姆澤爾博士");
  el.innerHTML = `<div class="bl-ak-dim"></div><div class="bl-ak-card">
<button type="button" class="bl-ak-x" aria-label="關閉">×</button>
<div class="bl-ak-head"><h2>請教阿姆澤爾博士</h2><p>Dr. Anton Amsel · 維也納百靈博物學會</p><p class="bl-ak-about">關於<b>${esc(sp.zh)}</b></p></div>
<div class="bl-ak-list">${mine.map(qaHtml).join("")}</div>
<div class="bl-ak-pick">${PICKS.map((q) => `<button type="button">${esc(q)}</button>`).join("")}</div>
<textarea maxlength="300" rows="2" placeholder="例如：牠會不會怕冷？"></textarea>
<div class="bl-ak-btns"><button type="button" class="bl-ak-send">寄出問題</button><span class="bl-ak-wait" hidden>博士正在回信……</span><button type="button" class="bl-ak-clear"${mine.length ? "" : " hidden"}>清除問答</button></div>
<p class="bl-ak-note">即時回答，未經編輯部查核。</p>
</div>`;
  document.body.append(el);
  const ta = el.querySelector("textarea"), btn = el.querySelector(".bl-ak-send"), wait = el.querySelector(".bl-ak-wait");
  const list = el.querySelector(".bl-ak-list"), clear = el.querySelector(".bl-ak-clear");
  const close = () => { el.remove(); document.removeEventListener("keydown", onKey); if (closeCur === close) closeCur = null; };
  closeCur = close;
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  el.querySelector(".bl-ak-x").addEventListener("click", close);
  el.querySelector(".bl-ak-dim").addEventListener("click", close);
  el.querySelectorAll(".bl-ak-pick button").forEach((b) => b.addEventListener("click", () => { ta.value = b.textContent; ta.setSelectionRange(ta.value.length, ta.value.length); }));
  if (mine.length) requestAnimationFrame(() => { list.lastElementChild?.scrollIntoView({ block: "nearest" }); });
  let unsure;
  clear.addEventListener("click", () => {
    if (!clear.dataset.sure) {
      clear.dataset.sure = "1"; clear.textContent = "確定清除？再按一次";
      unsure = setTimeout(() => { delete clear.dataset.sure; clear.textContent = "清除問答"; }, 3000);
      return;
    }
    clearTimeout(unsure); delete clear.dataset.sure; clear.textContent = "清除問答";
    const cur = store.get("bl.ask", {}); delete cur[sp.id]; store.set("bl.ask", cur);
    list.innerHTML = ""; clear.hidden = true; toast("這一種的問答清掉了");
  });
  btn.addEventListener("click", async () => {
    const q = ta.value.trim();
    if (!q) { toast("先寫一個問題"); return; }
    btn.disabled = true; wait.hidden = false;
    const r = await send(sp.id, q, String(where || ""));
    if (!r || r.status !== 200 || !r.json?.a) toast(errText(r));
    else {
      const x = { q, a: String(r.json.a) }, cur = store.get("bl.ask", {});
      cur[sp.id] = [...(Array.isArray(cur[sp.id]) ? cur[sp.id] : []), x].slice(-KEEP);
      const ks = Object.keys(cur); if (ks.length > KEEP_SP) delete cur[ks[0]];
      store.set("bl.ask", cur);
      list.insertAdjacentHTML("beforeend", qaHtml(x)); ta.value = ""; clear.hidden = false;
      list.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    if (el.isConnected) { btn.disabled = false; wait.hidden = true; }
  });
}
