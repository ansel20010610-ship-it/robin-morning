// Builds the 每日一課 chunk files (assets/lessons-01.js … lessons-37.js, ten lessons each) from the picked positions (scripts/pick_lessons.js),
// the exam-only puzzles (four per lesson, 段考 only), the written words (one JSON per lesson: { n, say: { text, hint, tip, done } }) and lessons 1–3 as written on 2026-11-28 (kept as they are).
// Only lessons 1..W go in, W = the first lesson with no words, minus one: the phone opens lessons in order, so a gap would stop it there anyway.
// Prints WRITTEN and the HINT list for assets/lessons.js.
// Run: bun scripts/build_lessons.js <picks.json> <texts dir> <kept lessons 1–3 (JSON)> <out assets dir>
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const { PLAN } = await import("./lesson_plan.js");
const [picksFile, textsDir, keptFile, outDir] = process.argv.slice(2);
const picks = JSON.parse(readFileSync(picksFile, "utf8")), kept = JSON.parse(readFileSync(keptFile, "utf8"));
const pad = (n, k = 3) => String(n).padStart(k, "0");
const q = (p) => ({ id: p.id, fen: p.fen, ...(p.mate ? { mate: 1 } : { line: p.line }), goal: p.goal });
const words = (n) => { const f = `${textsDir}/${pad(n)}.json`; return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).say : null; };
const lessons = [];
for (const L of picks) {
  const k = kept.find((x) => x.n === L.n);
  if (k) { lessons.push({ ...k, exam: (L.exam || []).map(q) }); continue; }
  const say = words(L.n); if (!say) break;
  const motif = (PLAN[L.n - 1][1].match(/(?:^| )m=(\w+)/) || [])[1];
  lessons.push({ n: L.n, title: L.title, ...(motif ? { motif } : {}), id: L.own.id, fen: L.own.fen, ...(L.own.mate ? { mate: 1 } : { line: L.own.line }), goal: L.own.goal,
    practice: L.practice.map(q), review: L.review.map(q), exam: (L.exam || []).map(q), say });
}
const W = lessons.length;
for (let c = 1; (c - 1) * 10 < W; c++) {
  const part = lessons.filter((x) => x.n > (c - 1) * 10 && x.n <= c * 10);
  const body = part.map((x) => `  ${JSON.stringify(x)},`).join("\n");
  writeFileSync(`${outDir}/lessons-${pad(c, 2)}.js`, `// 每日一課 第 ${(c - 1) * 10 + 1}–${Math.min(c * 10, 365)} 課（scripts/build_lessons.js 產生：局面取自 Lichess 公開題庫 CC0，經 scripts/pick_lessons.js 以手機的棋規重下；課文見 assets/lessons.js 的說明）。\nexport default [\n${body}\n];\n`);
}
const hint = lessons.filter((x) => x.motif).map((x) => [x.n, x.title, x.motif]);
console.log(JSON.stringify({ WRITTEN: W, HINT: hint }));
