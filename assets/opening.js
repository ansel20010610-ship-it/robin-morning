// 每日開局 (the owner 2026-12-05/06: besides 每日一課, one opening a day — a small card, and three pages behind it: 走法, 想法, 陷阱).
// The openings are in assets/openings-data.js (one file, ~270 KB: fetched only when a card or the pages need it, as lessons-NN.js are; the file says
// what each field is). scripts/check_openings.js replays every line with the phone's own rules. The boards are drawn as on the game table (games.js).
// 照自己的進度: the first day the card is drawn is opening 1; once its pages have been opened (any of the three), the next lessonDay (07:30, as
// 每日一課) brings the next opening; not opened, it stays. After the last it starts again at 1 (第二輪 on the card).
// Kept on the phone (rm.games.openings): { c: openings moved on so far (only grows; opening = c mod N + 1, round = c div N + 1), seen: day its pages were opened }.
// The card sits on the front page under 歷史上的今天 and opens #/opening (the owner's pick 2026-12-06: 丙).
// rm.games.openings.cards keeps the card's few fields for today's and the next opening, so the front page draws the card at once, without the big
// file. They are kept with the version they were taken from (VER, this file's ?v=, which scripts/version_shell.py sets from every shell file, the
// openings among them): from another version they count as not kept, so a corrected opening never shows its old words on the card.
import { store } from "./util.js";
import { LESSON_ENGINE as E, lessonDay } from "./games.js";

const OKEY = "games.openings", CKEY = "games.openings.cards";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ROUND = "一二三四五六七八九十";
const VER = new URL(import.meta.url).searchParams.get("v") || "dev";

// ——— the file ———
let BOOK = null, ASK = null, fails = 0; // a browser keeps a failed module fetch for that URL: a new try asks with ?r=
export function loadOpenings() {
  if (BOOK) return Promise.resolve(BOOK);
  if (!ASK) {
    // next to this file and with its ?v= (scripts/version_shell.py), so a deploy that changes the openings is fetched anew
    const u = new URL("./openings-data.js", import.meta.url);
    u.search = new URL(import.meta.url).search; if (fails) u.searchParams.set("r", fails);
    ASK = import(u.href).then((m) => {
      if (!Array.isArray(m.default) || !m.default.length) throw new Error("openings-data: no list");
      BOOK = [...m.default].sort((a, b) => a.n - b.n); return BOOK;
    });
    ASK.catch(() => { ASK = null; fails++; });
  }
  return ASK;
}

// ——— where you are ———
function record() {
  const r = store.get(OKEY, null), st = { c: Number.isInteger(r?.c) && r.c >= 0 ? r.c : 0, seen: isDay(r?.seen) ? r.seen : null };
  if (st.seen && st.seen < lessonDay()) { st.c++; st.seen = null; } // opened on an earlier day: the next one
  if (!r || r.c !== st.c || r.seen !== st.seen) store.set(OKEY, st);
  return st;
}
// The pages of opening c were shown: it counts only while c is still today's (a page left open past 07:30 does not open the next one).
function markSeen(c) { if (lessonDay() < OPEN_DAY) return; const st = record(); if (st.c === c && !st.seen) store.set(OKEY, { c, seen: lessonDay() }); }

// ——— the card ———
const snap = (o) => ({ n: o.n, zh: o.zh, eco: o.eco, side: o.side, line: o.card.line, rep: o.card.replies, mv: o.main.moves.slice(0, o.card.at).map((m) => m[0]), san: o.main.moves[o.card.at - 1][1] });
function cardOf(c) { // the card for opening c: from the file when it is in (keeping today's and the next one's fields), else from those kept
  if (BOOK) {
    const N = BOOK.length, o = BOOK[c % N], next = BOOK[(c + 1) % N], kept = store.get(CKEY, null), want = { v: VER, N, list: { [o.n]: snap(o), [next.n]: snap(next) } };
    if (JSON.stringify(kept) !== JSON.stringify(want)) store.set(CKEY, want);
    return { ...want.list[o.n], round: Math.floor(c / N) + 1 };
  }
  const k = store.get(CKEY, null), N = k?.N, s = k?.v === VER && Number.isInteger(N) && N > 0 ? k.list?.[(c % N) + 1] : null; // kept from another version: none
  return s && Array.isArray(s.mv) ? { ...s, round: Math.floor(c / N) + 1 } : null;
}
function walk(line, k = line.length, P = E.fromFen(START)) { // from the start (or P), the first k moves of line; the last one is marked on the board
  let last = null;
  for (const it of line.slice(0, k)) { const u = Array.isArray(it) ? it[0] : it, m = E.legal(P).find((x) => E.uci(x) === u); last = m; P = E.play(P, m); }
  return { P, last };
}
const board = (side, line, k, label, P0) => { const { P, last } = walk(line, k, P0); return E.drawBoard(P, last, -1, side === "b", label); };
const num = (i, san, base = 0) => { const j = i + base; return `${Math.floor(j / 2) + 1}${j % 2 ? "…" : "."}${san}`; };
function cardHtml(s) {
  const round = s.round > 1 ? `・第${ROUND[s.round - 1] || s.round}輪` : "";
  const inner = `<div class="lbl"><b>今日開局</b><span class="de">Eröffnung</span><span class="note">${esc(s.eco)}${round}</span></div>
    <div class="op-row"><div class="op-mini">${board(s.side, s.mv, s.mv.length, `${esc(s.zh)}，走到 ${num(s.mv.length - 1, s.san)} 的棋盤`)}</div>
      <div class="op-words"><h3>${esc(s.zh)}</h3><p class="op-line">${esc(s.line)}</p><p class="op-rep"><span>${s.side === "b" ? "白棋" : "黑棋"}常見回應</span>${esc(s.rep)}</p></div></div>`;
  return `<a class="op-card" href="#/opening" aria-label="今日開局：${esc(s.zh)}">${inner}<span class="op-more">點開看三頁：走法・想法・陷阱 →</span></a>`;
}

// ——— the three pages ———
let S = { c: -1, tab: "1", k: 0, t: 0 }; // the opening shown; tab: which page; k: moves along the main line; t: along the trap
function stepper(o, which) {
  const T = which === "main" ? o.main.moves : o.trap.moves, k = which === "main" ? S.k : S.t, base = which === "main" ? 0 : o.trap.from.length;
  const P0 = which === "main" ? undefined : walk(o.trap.from).P;
  const cur = T[k - 1];
  const say = which === "main" ? mainSay(o, k) : k ? `<p class="op-say${cur[3] === "?" ? " bad" : cur[3] === "!" ? " good" : ""}"><b>${num(k - 1, cur[1], base)}</b>${esc(cur[2])}</p>`
    : `<p class="op-say start">${esc(o.trap.intro)}</p>`;
  return `<div class="gm-bwrap op-bwrap">${board(o.side, T, k, `${esc(o.zh)}，${which === "main" ? "主線" : "陷阱"}第 ${k} 步的棋盤`, P0)}</div>
    <p class="op-count">第 ${k} 步／${T.length}</p>
    <div class="gm-acts op-acts" data-w="${which}"><button type="button" data-s="first"${k ? "" : " disabled"}>⏮</button><button type="button" data-s="prev"${k ? "" : " disabled"}>上一步</button><button type="button" data-s="next"${k < T.length ? "" : " disabled"}>下一步</button></div>${say}`;
}
// 想法也在走法裡（社長 12-07 從三個樣張選定）：第 0 步講第二頁的總覽；本方的步下面標它在做第二頁四件事的哪幾件（main.ideas，1 起算），
// 一件事第一次被標到的那一步，把它的說明整段講一次，之後只出小標。這些都在按鈕下面，按鈕不會因每步長短而移動。
const nIcon = (i) => `<i class="op-n">${i}</i>`;
function mainSay(o, k) {
  if (!k) return `<div class="op-say start"><span class="op-ilead"><b class="op-ih">這個開局想做什麼</b>${esc(o.idea.lead)}</span><span class="op-igo">按「下一步」，從第一步開始走。</span></div>`;
  const P = o.idea.points, tags = Array.isArray(o.main.ideas) ? o.main.ideas : [], cur = o.main.moves[k - 1];
  const mine = (tags[k - 1] || []).filter((i) => P[i - 1]), first = mine.filter((i) => !tags.slice(0, k - 1).some((t) => t?.includes(i)));
  const chips = mine.length ? `<span class="op-why">${mine.map((i) => `<span class="op-tag">${nIcon(i)}${esc(P[i - 1][0])}</span>`).join("")}</span>` : "";
  const card = (i) => `<div class="op-new">${nIcon(i)}<b>${esc(P[i - 1][0])}</b><p>${esc(P[i - 1][1])}</p></div>`;
  // 主線沒有一步在做的那幾件（之後的計畫、提醒、講對方的），在最後一步整段講一次，標題「另外還要記住的」（社長 12-07 選定）
  const left = k === o.main.moves.length ? P.map((_, i) => i + 1).filter((i) => !tags.some((t) => t?.includes(i))) : [];
  return `<div class="op-say${cur[3] === "?" ? " bad" : cur[3] === "!" ? " good" : ""}"><b>${num(k - 1, cur[1])}</b>${esc(cur[2])}${chips}</div>`
    + first.map(card).join("") + (left.length ? `<p class="op-lh">另外還要記住的</p>${left.map(card).join("")}` : "");
}
const other = (o) => (o.side === "b" ? "白棋" : "黑棋");
const pageMain = (o) => `<div class="gm-slip op-slip"><p class="gm-head">第一頁　走法</p><h3 class="op-title">${esc(o.zh)}</h3><p class="op-en">${esc(o.main.name)}</p>
  <div class="op-step">${stepper(o, "main")}</div></div>`;
const pageIdea = (o) => `<div class="gm-slip op-slip"><p class="gm-head">第二頁　這個開局想做什麼</p><h3 class="op-title">${esc(o.zh)}</h3>
  <p class="op-lead">${esc(o.idea.lead)}</p>
  ${o.idea.points.map(([h, t], i) => `<div class="op-pt"><b><i>${i + 1}</i>${esc(h)}</b><p>${esc(t)}</p></div>`).join("")}
  <p class="op-sub">${other(o)}的兩種主要回應</p>
  ${o.idea.replies.map((r) => `<div class="op-reply"><div class="op-rb">${board(o.side, r.at, r.at.length, `${esc(r.name)}的棋盤`)}</div><b>${esc(r.name)}</b><p>${esc(r.text)}</p></div>`).join("")}</div>`;
const pageTrap = (o) => `<div class="gm-slip op-slip"><p class="gm-head">第三頁　常見陷阱</p><h3 class="op-title">${esc(o.trap.zh)}</h3><p class="op-en">${esc(o.trap.name)}</p>
  <div class="op-step">${stepper(o, "trap")}</div>
  ${S.t === o.trap.moves.length ? `<div class="op-lesson"><b>記住這一課</b>${o.trap.lesson.map((t) => `<p>${esc(t)}</p>`).join("")}</div>` : ""}</div>`;
function bookHtml(c) {
  const o = BOOK[c % BOOK.length];
  if (S.c !== c) S = { c, tab: "1", k: 0, t: 0 };
  const tabs = [["1", "走法"], ["2", "想法"], ["3", "陷阱"]];
  return `<nav class="op-tabs" role="tablist">${tabs.map(([k, n]) => `<button type="button" role="tab" data-pg="${k}" aria-selected="${S.tab === k}">${n}</button>`).join("")}</nav>
    <div class="op-book" data-tab="${S.tab}">
      <section class="op-sec" data-sec="1">${pageMain(o)}</section>
      <section class="op-sec" data-sec="2">${pageIdea(o)}</section>
      <section class="op-sec" data-sec="3">${pageTrap(o)}</section>
      <div class="gm-acts op-pager"><button type="button" data-go="${Number(S.tab) - 1}"${S.tab === "1" ? " disabled" : ""}>← 上一頁</button><button type="button" data-go="${Number(S.tab) + 1}"${S.tab === "3" ? " disabled" : ""}>下一頁 →</button></div>
    </div>`;
}
// A tap in the pages: true when it changed something (then the pages are drawn again); "top" when it turned a page; "step" when it moved along a line.
function bookTap(ev) {
  const o = BOOK && S.c >= 0 ? BOOK[S.c % BOOK.length] : null; if (!o) return false;
  const pg = ev.target.closest("[data-pg]"), go = ev.target.closest("[data-go]"), s = ev.target.closest("[data-s]");
  if (pg) { S.tab = pg.dataset.pg; return true; }
  if (go && !go.disabled) { S.tab = go.dataset.go; return "top"; }
  if (!s || s.disabled) return false;
  const w = s.closest("[data-w]").dataset.w, n = w === "main" ? o.main.moves.length : o.trap.moves.length, key = w === "main" ? "k" : "t";
  S[key] = s.dataset.s === "first" ? 0 : s.dataset.s === "prev" ? Math.max(0, S[key] - 1) : Math.min(n, S[key] + 1);
  return "step";
}
const word = (w) => `<div class="gm-slip op-wait"><p class="gm-head">今日開局</p><p>${w}</p></div>`;

// ——— the front page card (app.js viewFront) and #/opening ———
// The card is drawn with the page, from the kept fields; when none are kept for this version (the very first time, or the first front page after a
// deploy) the file is fetched, into a slot whose height is set from the first paint and kept, so nothing above or below moves (iPhone Safari has
// no scroll anchoring).
const OPEN_DAY = "2026-12-07"; // 社長 12-06：明天第一課（07:30 起才有小卡）
export function frontOpening() {
  if (lessonDay() < OPEN_DAY) return "";
  try { const s = cardOf(record().c); return `<div class="op-slot${s ? "" : " wait"}">${s ? cardHtml(s) : ""}</div>`; } catch { return ""; }
}
export function fillOpening(main) {
  const slot = main.querySelector(".op-slot.wait"); if (!slot) return;
  loadOpenings().then(() => { if (!slot.isConnected) return; const s = cardOf(record().c); if (s) slot.innerHTML = cardHtml(s); }).catch(() => { if (slot.isConnected) slot.innerHTML = `<a class="op-card op-off" href="#/opening"><div class="lbl"><b>今日開局</b><span class="de">Eröffnung</span></div><p class="op-line">開局本要連上網才翻得開，連上網再回來看。</p></a>`; });
}
let PAGE_DAY = "";
// n: an opening picked from the list on the game table (#/opening/<n>, 1..N); none: today's. A picked one counts as opened only when it is today's.
const picked = (n) => (BOOK && Number.isInteger(n) && n >= 1 && n <= BOOK.length ? n - 1 : null);
export function openingPageHtml(n = 0) {
  PAGE_DAY = lessonDay();
  if (!BOOK) return word("翻開開局本……");
  try {
    const defs = `<svg class="gc-defs" width="0" height="0" aria-hidden="true" focusable="false">${E.drawBoard(E.fromFen(START), null, -1, false, "").match(/<defs>[\s\S]*?<\/defs>/)[0]}</svg>`;
    return defs + bookHtml(picked(n) ?? record().c);
  } catch { return word("今日開局暫時打不開"); }
}
export function wireOpening(root, n = 0) {
  if (!root) return;
  const draw = () => { root.innerHTML = openingPageHtml(n); settle(); };
  const settle = () => {
    if (!BOOK) loadOpenings().then(() => { if (root.isConnected) draw(); }, () => { if (root.isConnected) root.innerHTML = word("開局本要連上網才翻得開"); });
    else { const c = record().c, i = picked(n); if (i === null || i === c % BOOK.length) markSeen(c); try { cardOf(c); } catch {} }
  };
  root.addEventListener("click", (ev) => {
    if (PAGE_DAY !== lessonDay()) { root.style.minHeight = ""; draw(); return; } // left open past 07:30: a tap brings today's
    const r = bookTap(ev); if (!r) return;
    // Moving along a line the pages only grow, never shrink: under the buttons a step may have long boxes (走法's 想法), read by scrolling down;
    // a shorter next step would shorten the page, the scroll would be pulled back and the buttons slide from under the finger (iPhone Safari has
    // no scroll anchoring). Turning a page or a tab lets the height go again.
    root.style.minHeight = r === "step" ? `${root.offsetHeight}px` : "";
    draw(); if (r === "top") (root.querySelector(".op-tabs") || root).scrollIntoView({ block: "start" });
  });
  settle();
}

// ——— the list: 遊戲桌's third tab, 開局 (2026-12-07, in the place 明早開獎 and 巴薩 had) ———
// All the openings, one row each with its board where the card's line stops (the owner's pick of three samples, 丙); each row opens its three pages
// (#/opening/<n>); today's is marked, those the daily pace has not reached yet are paler and open all the same. Drawn by app.js into games.js's tab
// (opening.js already takes the engine from games.js, so games.js does not take this). The file is fetched only once the tab is shown.
const listWord = (w) => `<div class="gm-slip op-list op-wait"><p class="gm-head">開局</p><p>${w}</p></div>`;
function rowHtml(o, today, later) {
  const mv = o.main.moves.slice(0, o.card.at).map((m) => m[0]);
  const mini = `<span class="op-lb">${board(o.side, mv, mv.length, `${esc(o.zh)}的棋盤`).replace(/<defs>[\s\S]*?<\/defs>/, "")}</span>`; // the page's one .gc-defs paints the men
  return `<a class="op-li${later ? " later" : ""}${today ? " today" : ""}" href="#/opening/${o.n}" aria-label="${esc(o.zh)}${today ? "（今天）" : ""}">${mini}
    <span class="op-lw"><span class="op-ln"><b class="op-no">${o.n}</b><b class="op-nm">${esc(o.zh)}</b>${today ? `<i class="op-td">今天</i>` : ""}<span class="op-eco">${esc(o.eco)}</span></span>
      <span class="op-lt">${esc(o.card.line)}</span></span></a>`;
}
export function openingListHtml() {
  if (!BOOK) return listWord("翻開開局本……");
  try {
    const N = BOOK.length, c = record().c, reached = c >= N ? N : c + 1, today = c % N;
    return `<div class="gm-slip op-list"><p class="gm-head">開局</p>${BOOK.map((o, i) => rowHtml(o, i === today, i >= reached)).join("")}</div>`;
  } catch { return listWord("開局本暫時打不開"); }
}
export function wireOpeningList(sec) {
  if (!sec) return;
  const scene = sec.closest(".games-scene");
  const fill = () => {
    if (BOOK) return;
    loadOpenings().then(() => { if (sec.isConnected) sec.innerHTML = openingListHtml(); }, () => { if (sec.isConnected) sec.innerHTML = listWord("開局本要連上網才翻得開"); });
  };
  if (store.get("games.tab", "go") === "open") fill();
  scene?.querySelector(".gp-tabs")?.addEventListener("click", (ev) => { if (ev.target.closest('[data-tab="open"]')) fill(); });
}
