// Checks every 每日一課 lesson (assets/lessons-NN.js; assets/lessons.js says how many are written and which carry a motif) with the phone's own
// engine: lessons 1…WRITTEN, each in its own file; two practice, four review and two to four 段考 (exam) puzzles; every puzzle's id used once, across
// all of them; the words there; each position legal for the side to move; the answer
// works on the board (a mate is there; a line plays through, and ends in mate when its goal says 將死); HINT matches the lessons with a motif, and each
// motif is spotted in its lesson's own position (how many of the practice and review puzzles it spots is printed, not judged). That a line's moves
// are the only good ones is not checked here: that comes from the Lichess puzzle database. Run: bun scripts/check_lessons.js
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
import { readdirSync } from "node:fs";
const { TOTAL, WRITTEN, HINT, chunkOf } = await import("../assets/lessons.js");
const { LESSON_ENGINE: E } = await import("../assets/games.js");

let bad = 0;
const fail = (where, why) => { bad++; console.log(`${where}：${why}`); };
const two = (c) => String(c).padStart(2, "0");
const dir = new URL("../assets/", import.meta.url);
const files = readdirSync(dir).map((f) => /^lessons-(\d\d)\.js$/.exec(f)).filter(Boolean).map((x) => Number(x[1])).sort((a, b) => a - b);
const lessons = [];
for (const c of files) {
  const list = (await import(new URL(`lessons-${two(c)}.js`, dir).href)).default;
  if (!Array.isArray(list)) { fail(`lessons-${two(c)}.js`, "沒有 export default 的陣列"); continue; }
  for (const k of list) {
    if (!Number.isInteger(k?.n)) { fail(`lessons-${two(c)}.js`, "有一課沒有課號"); continue; }
    if (chunkOf(k.n) !== c) fail(`第 ${k.n} 課`, `放在 lessons-${two(c)}.js，應該在 lessons-${two(chunkOf(k.n))}.js`);
    lessons.push(k);
  }
}
lessons.sort((a, b) => a.n - b.n);

// numbered 1…WRITTEN, once each
if (!Number.isInteger(WRITTEN) || WRITTEN < 0 || WRITTEN > TOTAL) fail("lessons.js", `WRITTEN ${WRITTEN} 不在 0…${TOTAL}`);
const count = new Map(); for (const k of lessons) count.set(k.n, (count.get(k.n) || 0) + 1);
for (let n = 1; n <= WRITTEN; n++) if (!count.has(n)) fail(`第 ${n} 課`, "缺課（WRITTEN 說已經寫好）");
for (const [n, c] of count) { if (c > 1) fail(`第 ${n} 課`, `課號重複 ${c} 次`); if (n < 1 || n > WRITTEN) fail(`第 ${n} 課`, `課號不在 1…WRITTEN（${WRITTEN}）`); }

const mates = (P) => E.legal(P).filter((m) => { const n = E.play(P, m); return E.inCheck(n) && !E.legal(n).length; });
const ids = new Map(); // id → where it was first seen
let puzzles = 0;
function puzzle(q, where, own) { // the position, or null when it cannot be used
  puzzles++;
  if (q.id !== undefined || !own) {
    if (typeof q.id !== "string" || !q.id) fail(where, "缺 id");
    else if (ids.has(q.id)) fail(where, `id ${q.id} 和${ids.get(q.id)}重複`);
    else ids.set(q.id, where);
  }
  if (own && !q.goal) fail(where, "缺 goal");
  const parts = typeof q.fen === "string" ? q.fen.split(" ") : [];
  if (parts.length < 4 || !"wb".includes(parts[1]) || !/^([a-h][36]|-)$/.test(parts[3])) { fail(where, "fen 讀不了"); return null; }
  const P = E.fromFen(q.fen);
  if (P.b.length !== 64) { fail(where, "fen 讀不了"); return null; }
  if (P.b.filter((p) => p === "K").length !== 1 || P.b.filter((p) => p === "k").length !== 1) { fail(where, "王的數目不對"); return null; }
  if (E.inCheck({ ...P, turn: P.turn === "w" ? "b" : "w" })) fail(where, "不該走的一方正被將軍");
  if ((q.mate !== undefined) === (q.line !== undefined)) { fail(where, "mate 和 line 要有、而且只有一個"); return null; }
  if (q.mate !== undefined) {
    if (q.mate !== 1) fail(where, "mate 只能是 1（手機只判一步將死）");
    else if (!mates(P).length) fail(where, "沒有一步將死");
    return P;
  }
  // the phone plays the other side's replies from the line, so it ends on a move of yours: an odd number of moves
  if (!Array.isArray(q.line) || q.line.length % 2 !== 1) { fail(where, "line 要是單數步（最後一步是你走）"); return null; }
  let Q = P;
  for (const [j, u] of q.line.entries()) {
    const m = E.legal(Q).find((x) => E.uci(x) === u);
    if (!m) { fail(where, `第 ${j + 1} 步 ${u} 不合法`); return null; }
    Q = E.play(Q, m);
  }
  if (/將死/.test(q.goal || "") && !(E.inCheck(Q) && !E.legal(Q).length)) fail(where, "goal 說將死，line 走完卻沒有將死");
  return P;
}

for (const k of lessons) {
  const at = `第 ${k.n} 課 ${k.title || ""}`.trim(), before = bad;
  if (!k.title) fail(at, "缺 title");
  const T = k.say;
  if (!T || !Array.isArray(T.text) || !T.text.length || T.text.some((t) => !t) || !T.hint || !T.tip || !T.done) fail(at, "課文缺字（say.text／hint／tip／done）");
  const practice = Array.isArray(k.practice) ? k.practice : [], review = Array.isArray(k.review) ? k.review : [], exam = Array.isArray(k.exam) ? k.exam : [];
  if (practice.length !== 2) fail(at, `練習題不是兩題（${practice.length}）`);
  if (review.length !== 4) fail(at, `複習題不是四題（${review.length}）`);
  if (exam.length < 2 || exam.length > 4) fail(at, `段考題不是二到四題（${exam.length}）`);
  const own = puzzle(k, at, true);
  const subs = [...practice.map((q, j) => [q, `${at} 練習 ${j + 1}（${q?.id}）`]), ...review.map((q, j) => [q, `${at} 複習 ${j + 1}（${q?.id}）`]), ...exam.map((q, j) => [q, `${at} 段考 ${j + 1}（${q?.id}）`])];
  const ok = new Map(subs.map(([q, where]) => [q, puzzle(q, where, false)]));
  let words = "";
  if (k.motif !== undefined) {
    const f = E.MOTIFS[k.motif];
    if (!f) fail(at, `motif ${k.motif} 不認得（games.js MOTIFS）`);
    else {
      const spot = (P) => !!P && E.legal(P).some((m) => f(P, m, E.play(P, m)));
      if (own && !spot(own)) fail(at, `motif ${k.motif} 在這一課自己的局面偵測不到`);
      words = `；${k.motif} 練習偵測到 ${practice.filter((q) => spot(ok.get(q))).length}／${practice.length}、複習 ${review.filter((q) => spot(ok.get(q))).length}／${review.length}、段考 ${exam.filter((q) => spot(ok.get(q))).length}／${exam.length}`;
    }
  }
  if (bad === before) console.log(`${at}：${1 + subs.length} 題通過${words}`);
}

// HINT (the hint in a game reads it, not the lesson files): one entry for each lesson with a motif, the same title and motif
const hinted = new Map();
for (const h of HINT) {
  const [n, title, motif] = Array.isArray(h) ? h : [], k = lessons.find((x) => x.n === n);
  if (hinted.has(n)) fail(`HINT 第 ${n} 課`, "出現兩次");
  hinted.set(n, true);
  if (!k) fail(`HINT 第 ${n} 課`, "沒有這一課");
  else if (k.title !== title || k.motif !== motif) fail(`HINT 第 ${n} 課`, `寫的是「${title}」${motif}，課文是「${k.title}」${k.motif ?? "沒有 motif"}`);
}
for (const k of lessons) if (k.motif !== undefined && !hinted.has(k.n)) fail(`第 ${k.n} 課 ${k.title}`, "有 motif，HINT 裡卻沒有");

console.log(bad ? `有 ${bad} 處不對` : `${lessons.length} 課（WRITTEN ${WRITTEN}）、${puzzles} 題都通過，檔案 ${files.map((c) => `lessons-${two(c)}.js`).join(" ")}`);
process.exit(bad ? 1 : 0);
