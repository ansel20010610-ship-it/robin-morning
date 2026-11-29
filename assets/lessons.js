// 每日一課 (the owner 2026-11-28 「我想在遊戲桌加入每日西洋棋教學從入門到大師」; his picks the same day: 乙 讀一段＋走一題, 照自己的進度, 一年 365 課 —
// 入門 40、初級 80、中級 100、高級 85、大師 60). Each lesson: a short reading, a position (FEN), and the move(s) to find, judged on the phone by games.js.
// `mate: 1` takes any move that mates; `line` is the moves to find with the other side's replies between them (UCI), and on your move any move that
// mates at once is taken too (Lichess takes another mate as well). scripts/check_lessons.js checks every lesson (legal, the answer works, the words are
// there); that a line's moves are the only good ones it does not check — that comes from the Lichess puzzle database the real games are taken from.
// Written like a teacher talking to you (the owner's pick 2026-11-28: 甲 老師口吻).
// The lessons themselves are in assets/lessons-01.js … lessons-37.js, ten to a file (1–10, 11–20, …, 361–365), each `export default [lesson, …]` with
// n, title, motif?, id? (the lesson's own puzzle, when it is a Lichess one), fen, mate or line, goal, practice: [2], review: [4] (複習舊招),
// exam: [2–4] (段考 only, none of them a practice or a review one — the owner's pick 2026-11-29 「甲 段考另挑題」), say: { text, hint, tip, done }
// (text: paragraphs, the first about the idea, the rest about the lesson's own position — only the first is shown under the other puzzles).
// Half a megabyte in all, so they are not loaded with the app (this file and games.js are): a file is fetched when the sheet first needs one of its
// lessons. Only lessons 1…WRITTEN are opened, so lessons can go out as they are written.
// `motif` names the idea for 對局裡提醒 (games.js MOTIFS); HINT repeats [n, title, motif] for every lesson that has one, so the hint in a game reads no lesson file.
export const STAGES = [["入門", 40], ["初級", 80], ["中級", 100], ["高級", 85], ["大師", 60]];
export const TOTAL = STAGES.reduce((s, [, n]) => s + n, 0);
export const WRITTEN = 365;
export const HINT = [[1, "底線將死", "backrank"], [2, "親吻將死", "kiss"], [3, "馬的雙擊", "forkN"], [5, "后來將死", "mateQ"], [6, "車來將死", "mateR"], [7, "馬來將死", "mateN"], [8, "象來將死", "mateB"], [9, "兵的雙擊", "forkP"], [10, "后的雙擊", "forkQ"], [11, "兵也能將死", "mateP"], [12, "象的雙擊", "forkB"], [13, "車的雙擊", "forkR"], [14, "王也能雙擊", "forkK"], [21, "悶殺：王被自己人堵死", "smother"]];
export function stageOf(n) { let k = n; for (const [name, len] of STAGES) { if (k <= len) return [name, k, len]; k -= len; } return STAGES.at(-1); }
export const chunkOf = (n) => Math.ceil(n / 10);
const SHELF = new Map(); // lesson number → lesson, from the files fetched so far
const ASKED = new Map(); // file number → its fetch; dropped when it fails, so the next open asks again
let fails = 0; // a browser keeps a failed module fetch for that URL: a new try asks with ?r=
export const lessonOf = (n) => SHELF.get(n) || null;
// The files holding lessons ns (those written); resolves once all are in, rejects if one could not be fetched.
export function loadLessons(ns) {
  const files = [...new Set(ns.filter((n) => Number.isInteger(n) && n >= 1 && n <= WRITTEN).map(chunkOf))];
  return Promise.all(files.map((c) => {
    if (!ASKED.has(c)) {
      // next to this file and with its ?v= (scripts/version_shell.py), so a deploy that changes a lesson file is fetched anew
      const u = new URL(`./lessons-${String(c).padStart(2, "0")}.js`, import.meta.url);
      u.search = new URL(import.meta.url).search; if (fails) u.searchParams.set("r", fails);
      const got = import(u.href).then((m) => { if (!Array.isArray(m.default)) throw new Error(`lessons-${c}: no list`); for (const k of m.default) SHELF.set(k.n, k); });
      got.catch(() => { ASKED.delete(c); fails++; });
      ASKED.set(c, got);
    }
    return ASKED.get(c);
  })).then(() => {});
}
