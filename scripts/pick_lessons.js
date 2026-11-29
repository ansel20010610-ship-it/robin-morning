// Picks every 每日一課 position from the Lichess puzzle database (database.lichess.org, CC0) by the plan in scripts/lesson_plan.js: per lesson
// its own position (lessons 1–3 keep theirs), two practice puzzles and four for review — seven different real games, none used twice in the year.
// Every one is replayed with the phone's own engine (assets/games.js). A Lichess puzzle starts one move early: FEN is the position before the other
// side's move, Moves[0] is that move, then the solution; the position written here is the one after Moves[0], with its en-passant square.
// Run: bun scripts/pick_lessons.js <lichess_db_puzzle.csv.zst> <out.json> — prints the lessons that came up short.
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
import { readFileSync, writeFileSync } from "node:fs";
const { LESSON_ENGINE: E } = await import("../assets/games.js");
const { PLAN, RAMP, STAGE_OF } = await import("./lesson_plan.js");

const [file, out] = process.argv.slice(2);
const SQ = (s) => "abcdefgh"[s & 7] + (8 - (s >> 3)), unSq = (u) => (8 - Number(u[1])) * 8 + u.charCodeAt(0) - 97;
const mates = (P) => E.legal(P).filter((m) => { const n = E.play(P, m); return E.inCheck(n) && !E.legal(n).length; });
// Who attacks what, by the board alone (for the fork, double-check and discovered-check tests).
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, side = (p) => (p === "." ? null : p === p.toUpperCase() ? "w" : "b");
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function attacksFrom(b, s) {
  const p = b[s], t = p.toLowerCase(), f = s & 7, r = s >> 3, out = [], on = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
  if (t === "p") { const d = side(p) === "w" ? -1 : 1; for (const dx of [-1, 1]) if (on(f + dx, r + d)) out.push((r + d) * 8 + f + dx); }
  else if (t === "n" || t === "k") for (const [dx, dy] of t === "n" ? KN : KG) { if (on(f + dx, r + dy)) out.push((r + dy) * 8 + f + dx); }
  else for (const [dx, dy] of t === "r" ? KG.slice(0, 4) : t === "b" ? KG.slice(4) : KG) for (let k = 1; on(f + dx * k, r + dy * k); k++) { const q = (r + dy * k) * 8 + f + dx * k; out.push(q); if (b[q] !== ".") break; }
  return out;
}
const attackers = (b, sq, by) => b.map((p, s) => (side(p) === by && attacksFrom(b, s).includes(sq) ? s : -1)).filter((s) => s >= 0);
// After the move that lands a man on `to`: does it hit two targets — the king, a man worth more, or a man worth 3+ that nobody guards?
function forks(b, to) {
  const me = side(b[to]), foe = me === "w" ? "b" : "w", t = b[to].toLowerCase();
  const hits = attacksFrom(b, to).filter((q) => side(b[q]) === foe && (b[q].toLowerCase() === "k" || VAL[b[q].toLowerCase()] > VAL[t] || (VAL[b[q].toLowerCase()] >= 3 && !attackers(b, q, foe).length)));
  return hits.length >= 2;
}

// ——— the plan, read ———
const stageIdx = {}; PLAN.forEach((_, i) => { const s = STAGE_OF(i + 1); (stageIdx[s] ??= []).push(i + 1); });
const LESSONS = PLAN.map(([title, spec, note], i) => {
  const n = i + 1, stage = STAGE_OF(n), w = { n, title, note, spec, stage, all: [], none: [], piece: null, mate1: null, last: null, first: null, cnt: null, pc: null, flags: [], keep: false, motif: null };
  for (const t of spec.split(" ")) {
    if (t.startsWith("!")) w.none.push(t.slice(1));
    else if (t.startsWith("@")) w.piece = t.slice(1);
    else if (t.startsWith("#")) { w.mate1 = t.slice(1); w.all.push("mateIn1"); }
    else if (t.startsWith("$")) w.last = t.slice(1);
    else if (["+chk", "+cap", "+quiet", "-chk", "-cap"].includes(t)) w.first = [...(w.first || []), t];
    else if (/^n(=|<=|>=)\d+$/.test(t)) { const [, op, v] = t.match(/^n(=|<=|>=)(\d+)$/); w.cnt = [op, Number(v)]; }
    else if (/^pc<=\d+$/.test(t)) w.pc = Number(t.slice(4));
    else if (/^r=\d+-\d+$/.test(t)) { const [a, b] = t.slice(2).split("-").map(Number); w.band = [a, b]; }
    else if (t.startsWith("m=")) w.motif = t.slice(2);
    else if (t === "own=keep") w.keep = true;
    else if (["promo", "ep", "castle"].includes(t)) w.flags.push(t);
    else w.all.push(t);
  }
  // a lesson on an idea other than mate shows that idea winning, not a mate (the mates have lessons of their own)
  const mateIdea = w.mate1 || w.last || w.all.some((t) => t === "mate" || t.startsWith("mateIn") || t.endsWith("Mate"));
  if (!mateIdea && !w.none.includes("mate")) w.none.push("mate");
  // likewise a puzzle where the best you can do is hold (defensiveMove, equality) belongs only to the lessons on defence
  if (!w.all.includes("defensiveMove")) w.none.push("defensiveMove");
  w.none.push("equality");
  if (!w.band) { const [lo, hi] = RAMP[stage], ns = stageIdx[stage], k = ns.indexOf(n), tgt = lo + (hi - lo) * (k / Math.max(1, ns.length - 1)); w.band = [Math.round(tgt - 175), Math.round(tgt + 175)]; }
  w.target = (w.band[0] + w.band[1]) / 2;
  return w;
});

// ——— the file: many zstd frames with skippable frames between them, walked by hand ———
function* lines(path) {
  const buf = readFileSync(path), dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let at = 0, rest = "";
  while (at + 8 <= buf.length) {
    const magic = dv.getUint32(at, true);
    if ((magic & 0xfffffff0) === 0x184d2a50) { at += 8 + dv.getUint32(at + 4, true); continue; }
    if (magic !== 0xfd2fb528) throw new Error(`not zstd at ${at}`);
    const d = buf[at + 4], fcs = d >> 6, single = (d >> 5) & 1, sum = (d >> 2) & 1, dict = d & 3;
    let p = at + 5 + (single ? 0 : 1) + [0, 1, 2, 4][dict] + [single ? 1 : 0, 2, 4, 8][fcs];
    for (;;) { const h = buf[p] | (buf[p + 1] << 8) | (buf[p + 2] << 16), size = h >>> 3, type = (h >> 1) & 3; p += 3 + (type === 1 ? 1 : size); if (h & 1) break; }
    p += sum ? 4 : 0;
    const text = rest + new TextDecoder().decode(Bun.zstdDecompressSync(buf.subarray(at, p))), parts = text.split("\n");
    rest = parts.pop(); yield* parts; at = p;
  }
  if (rest) yield rest;
}
const fenOf = (P) => {
  const rows = []; for (let y = 0; y < 8; y++) { let s = "", e = 0; for (let x = 0; x < 8; x++) { const p = P.b[y * 8 + x]; if (p === ".") e++; else { if (e) s += e; e = 0; s += p; } } if (e) s += e; rows.push(s); }
  return `${rows.join("/")} ${P.turn} ${P.castle || "-"} ${P.ep >= 0 ? SQ(P.ep) : "-"} 0 1`;
};
// A row read once into what the plan asks about; null when this engine cannot play it (an under-promotion, a move it does not know).
function read(fen, moves) {
  const mv = moves.split(" "); let P = E.fromFen(fen);
  // fromFen leaves the en-passant square out: the first move is played from the FEN as given, so a double step sets it for the solver.
  const first = E.legal(P).find((x) => E.uci(x) === mv[0].slice(0, 4)); if (!first || (mv[0].length > 4 && mv[0][4] !== "q")) return null;
  P = E.play(P, first);
  const start = P, sol = [], info = { promo: false, ep: false, castle: false, dbl: false, disc: false, forkBy: null };
  let Q = P, lastMover = null, firstMove = null;
  for (const [j, u] of mv.slice(1).entries()) {
    if (u.length > 4 && u[4] !== "q") return null;
    const m = E.legal(Q).find((x) => E.uci(x) === u.slice(0, 4)); if (!m) return null;
    const t = Q.b[m[0]].toLowerCase();
    if (j % 2 === 0) {
      lastMover = t; const N = E.play(Q, m), kq = N.b.indexOf(N.turn === "w" ? "K" : "k"), checkers = attackers(N.b, kq, Q.turn);
      if (!j) firstMove = { t, cap: Q.b[m[1]] !== "." || (t === "p" && m[1] === Q.ep), chk: E.inCheck(N) };
      if (checkers.length >= 2) info.dbl = true;
      if (checkers.some((c) => c !== m[1])) info.disc = true;
      if (forks(N.b, m[1])) (info.forkBy ??= []).push({ j, t, to: m[1] });
      if (j >= 2) { const prev = (info.forkBy || []).find((x) => x.j === j - 2); if (prev && m[0] === prev.to && Q.b[m[1]] !== ".") prev.cashed = true; }
    }
    if (t === "p" && (m[1] < 8 || m[1] > 55)) info.promo = true;
    if (t === "p" && m[1] === Q.ep && Q.b[m[1]] === ".") info.ep = true;
    if (t === "k" && Math.abs(m[1] - m[0]) === 2) info.castle = true;
    sol.push(u.slice(0, 4)); Q = E.play(Q, m);
  }
  const endMate = E.inCheck(Q) && !E.legal(Q).length;
  return { P: start, sol, n: Math.ceil(sol.length / 2), firstMove, lastMover, endMate, pieces: start.b.filter((p) => p !== ".").length, ...info };
}
function fits(w, r, th) {
  if (!w.all.every((t) => th.includes(t)) || w.none.some((t) => th.includes(t))) return false;
  if (w.all.includes("fork")) { // the fork itself, made by the man the lesson names (or any), and cashed in when the line goes on
    const fk = (r.forkBy || []).filter((x) => (!w.piece || w.piece.includes(x.t)) && (x.cashed || x.j + 2 >= r.sol.length));
    if (!fk.length) return false;
  } else if (w.piece && !w.piece.includes(r.firstMove.t)) return false;
  if (w.all.includes("doubleCheck") && !r.dbl) return false;
  if (w.all.includes("discoveredCheck") && !r.disc) return false;
  if (w.first) for (const f of w.first) {
    const { chk, cap } = r.firstMove;
    if ((f === "+chk" && !chk) || (f === "-chk" && chk) || (f === "+cap" && !cap) || (f === "-cap" && cap) || (f === "+quiet" && (chk || cap))) return false;
  }
  if (w.cnt) { const [op, v] = w.cnt; if ((op === "=" && r.n !== v) || (op === "<=" && r.n > v) || (op === ">=" && r.n < v)) return false; }
  if (w.pc && r.pieces > w.pc) return false;
  if (w.flags.includes("promo") && !r.promo) return false;
  if (w.flags.includes("ep") && !r.ep) return false;
  if (w.flags.includes("castle") && !r.castle) return false;
  if (w.last && !(r.endMate && w.last.includes(r.lastMover))) return false;
  if (w.mate1) { const ms = mates(r.P); if (!ms.length || !ms.every((m) => r.P.b[m[0]].toLowerCase() === w.mate1)) return false; }
  return true;
}

// ——— one pass: up to CAP candidates per lesson, a strict tier and a looser one for the rare ideas ———
const CAP = 160, found = LESSONS.map(() => ({ strict: [], loose: [] }));
const BY = {}; for (const w of LESSONS) { if (!w.all.length) throw new Error(`第 ${w.n} 課沒有主題`); (BY[w.all[0]] ??= []).push(w); } // a row is tried only on the lessons whose first theme it has
let rows = 0, replayed = 0;
const t0 = Date.now();
for (const line of lines(file)) {
  if (!rows++) continue; // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
  const [id, fen, moves, rating, dev, pop, plays, themes, url] = line.split(",");
  const r = Number(rating), dv = Number(dev), pp = Number(pop), pl = Number(plays);
  if (dv > 100 || pp < 70 || pl < 150) continue;
  const strict = dv <= 90 && pp >= 85 && pl >= 600, tier = strict ? "strict" : "loose";
  const th = themes.split(" ");
  let R; // read lazily, once
  for (const w of th.flatMap((t) => BY[t] || [])) {
    const f = found[w.n - 1];
    if (r < w.band[0] || r > w.band[1] || f[tier].length >= CAP || (f.strict.length >= CAP && tier === "loose")) continue;
    if (!w.all.every((t) => th.includes(t)) || w.none.some((t) => th.includes(t))) continue;
    if (R === undefined) { try { R = read(fen, moves); } catch { R = null; } replayed++; }
    if (!R || !fits(w, R, th)) continue;
    f[tier].push({ id, rating: r, pop: pp, plays: pl, themes: th, url, fen: fenOf(R.P), sol: R.sol, n: R.n, endMate: R.endMate, pieces: R.pieces, mate1: th.includes("mateIn1") });
  }
}
console.error(`讀了 ${rows} 行，重下了 ${replayed} 題，${((Date.now() - t0) / 1000).toFixed(1)} 秒`);

// ——— choose: in lesson order so the early lessons get the clearest games; nothing twice ———
const ZN = ["", "一", "兩", "三", "四", "五", "六", "七", "八"];
const goalOf = (p) => (p.endMate ? (ZN[p.n] ? `${ZN[p.n]}步將死` : `${p.n} 步將死`)
  : p.themes.includes("defensiveMove") ? (p.n === 1 ? "找出守住的一步" : "找出守住的一招")
  : p.themes.includes("crushing") ? (p.n === 1 ? "找出致勝的一步" : "找出致勝的一招") : (p.n === 1 ? "找出最好的一步" : "找出最好的一招"));
const shape = (p) => ({ id: p.id, rating: p.rating, fen: p.fen, ...(p.mate1 ? { mate: 1 } : { line: p.sol }), goal: goalOf(p), themes: p.themes, url: p.url });
const used = new Set();
// lessons 1–3 keep their 2026-11-28 positions (own=keep): their seven puzzles count as used; read from wherever they live now
const KEEP_N = LESSONS.filter((w) => w.keep).map((w) => w.n);
const KEPT = ((await import("../assets/lessons-01.js").catch(() => null))?.default || (await import("../assets/lessons.js")).LESSONS || []).filter((k) => KEEP_N.includes(k.n));
if (KEPT.length !== KEEP_N.length) throw new Error(`保留的課找到 ${KEPT.length} 課，應該是 ${KEEP_N.length} 課`);
for (const k of KEPT) for (const q of [...(k.practice || []), ...(k.review || [])]) used.add(q.id);
const result = [], short = [];
for (const w of LESSONS) {
  const f = found[w.n - 1], need = w.keep ? 0 : 7;
  const score = (p) => Math.abs(p.rating - w.target) / 100 - Math.log10(p.plays) / 3 - (p.pop - 85) / 30;
  const pool = [...f.strict.sort((a, b) => score(a) - score(b)), ...f.loose.sort((a, b) => score(a) - score(b))].filter((p) => !used.has(p.id));
  const kept = KEPT.find((k) => k.n === w.n);
  let own = null, rest;
  if (w.keep && kept) rest = [];
  else {
    // the lesson's own position: among the dozen that fit best, the one with fewest men (clearest to read) in 入門 and 初級, else the best fit
    const head = pool.slice(0, 12);
    own = w.n <= 120 ? head.slice().sort((a, b) => a.pieces - b.pieces || score(a) - score(b))[0] : head[0];
    if (own) used.add(own.id);
    rest = pool.filter((p) => p !== own).slice(0, 6);
    rest.forEach((p) => used.add(p.id));
    rest.sort((a, b) => a.rating - b.rating); // practice the two easier, review the four after them
  }
  const got = (own ? 1 : 0) + rest.length;
  if (!w.keep && got < need) short.push(`第 ${w.n} 課 ${w.title}（${w.spec}）：只有 ${got} 題，嚴格 ${f.strict.length}、寬鬆 ${f.loose.length}，分數段 ${w.band.join("–")}`);
  result.push({ n: w.n, title: w.title, note: w.note, stage: w.stage, spec: w.spec, motif: w.motif, band: w.band, keep: w.keep,
    own: own ? shape(own) : null, practice: rest.slice(0, 2).map(shape), review: rest.slice(2, 6).map(shape), pool: { strict: f.strict.length, loose: f.loose.length } });
}
// Then, once every lesson has its seven, four more per lesson for its 段考 only (the owner 2026-11-29: 段考另挑題, so 複習 and 段考 never share a
// game): from what is left of the same pool, in lesson order, the easier first. Picked after the seven so the seven stay as they were.
const EXAM = 4, thin = [];
for (const w of LESSONS) {
  const f = found[w.n - 1], score = (p) => Math.abs(p.rating - w.target) / 100 - Math.log10(p.plays) / 3 - (p.pop - 85) / 30;
  const ex = [...f.strict.slice().sort((a, b) => score(a) - score(b)), ...f.loose.slice().sort((a, b) => score(a) - score(b))].filter((p) => !used.has(p.id)).slice(0, EXAM);
  ex.forEach((p) => used.add(p.id)); ex.sort((a, b) => a.rating - b.rating);
  if (ex.length < 2) thin.push(`第 ${w.n} 課 ${w.title}：段考題只有 ${ex.length} 題`);
  result[w.n - 1].exam = ex.map(shape);
}
if (thin.length) console.log(`段考題不夠的課：\n${thin.join("\n")}`);
writeFileSync(out, JSON.stringify(result));
console.log(short.length ? `題目不夠的課（${short.length}）：\n${short.join("\n")}` : "365 課都有 7 題");
