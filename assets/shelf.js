// 書架 (the owner's pick, 2026-11-18: the bound book on a shelf, with the bookplate inside its cover): a serial read to
// its last installment becomes a wine-red bound volume on 我的書架 (#/shelf, a corner of 收藏); opened (#/shelf/<slug>) the cover
// swings back on a marbled endpaper with the bookplate pasted in and a wax seal pressed on its corner. The first opening
// is the ceremony (the plate is pressed in, the seal comes down, gold leaf falls); every later one just opens the book.
// The record keeps everything the plate needs (title, author, dates), so the shelf outlives the next book's serial.json.
// It lives on this phone only (localStorage), like the stamps and the read set.
import { esc, store, ROBIN_PATHS, toast } from "./util.js";
import { calm, rain } from "./motion.js";
import { removeMark } from "./marks.js";
import { mountSub } from "./palace/subview.js";

const KEY = "serial.shelf";
export const shelf = () => { const s = store.get(KEY, []); return Array.isArray(s) ? s.filter((e) => e && typeof e.slug === "string" && typeof e.done === "string") : []; };
export const shelved = (slug) => shelf().find((e) => e.slug === slug) || null;
// Put the book on the shelf the day it is finished (once; the day never moves afterwards). The 藏書票 of 2026-11-06 kept
// only the day under serial.finished — a phone that has one carries it over.
export function shelve(b, date) {
  const slug = b.slug || "book", have = shelved(slug);
  if (have) return have;
  const old = (store.get("serial.finished", {}) || {})[slug];
  const e = { slug, title: String(b.title || ""), author: String(b.author || ""), original: String(b.original || ""), year: Number(b.year) || null,
    of: Number(b.of) || 0, start: String(b.start || ""), done: typeof old === "string" ? old : date, shown: false };
  store.set(KEY, [...shelf(), e]);
  return e;
}
export const markShown = (slug) => store.set(KEY, shelf().map((e) => (e.slug === slug ? { ...e, shown: true } : e)));

// ——— numbers and dates set in Chinese figures for the plate (二〇二七年十月二十一日・三百五十一回) ———
const D = "〇一二三四五六七八九";
const zh = (n) => { // 1–9999 in words
  n = Math.floor(n);
  if (n <= 0) return "〇";
  const u = ["", "十", "百", "千"], s = String(n).split("").map(Number), L = s.length;
  let out = "", zero = false;
  s.forEach((d, i) => { const p = L - 1 - i; if (!d) { zero = out !== ""; return; } if (zero) out += "〇"; zero = false; out += (d === 1 && p === 1 && i === 0 ? "" : D[d]) + u[p]; });
  return out.replace(/〇/g, "零");
};
const dateZh = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${String(y).split("").map((c) => D[c]).join("")}年${zh(m)}月${zh(d)}日`; };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
const roman = (n) => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, "");
const volZh = (i) => `第${zh(i)}冊`;

// The SVG pieces both scenes share: the gold, the brushed brass of the case's plates, the leather's sheen, the robin in
// its colours (the masthead's drawing), the paper's emboss, the engraving's wobble, the wax and the marbling.
const DEFS = `<svg class="shelf-defs" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5418"/><stop offset=".22" stop-color="#e9c66c"/><stop offset=".36" stop-color="#fff3c4"/><stop offset=".5" stop-color="#b98a33"/><stop offset=".7" stop-color="#f3d98a"/><stop offset="1" stop-color="#6e4c16"/></linearGradient>
  <linearGradient id="sgv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0bf"/><stop offset=".3" stop-color="#d29f2e"/><stop offset=".55" stop-color="#8a6220"/><stop offset=".8" stop-color="#f6d06a"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
  <linearGradient id="sg-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d78e"/><stop offset=".35" stop-color="#b8893a"/><stop offset=".55" stop-color="#e9c66c"/><stop offset=".8" stop-color="#8a6220"/><stop offset="1" stop-color="#c99a3c"/></linearGradient>
  <filter id="s-brass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".002 .8" numOctaves="2" seed="4" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 .98  0 0 0 0 .84  0 0 0 0 .52  .9 0 0 0 -.25" result="streak"/><feComposite in="streak" in2="SourceGraphic" operator="atop" result="br"/><feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="e"/><feSpecularLighting in="e" surfaceScale="3" specularConstant="1" specularExponent="26" lighting-color="#fff6d8" result="sp"><feDistantLight azimuth="235" elevation="40"/></feSpecularLighting><feComposite in="sp" in2="SourceAlpha" operator="in" result="sp2"/><feComposite in="br" in2="sp2" operator="arithmetic" k1="0" k2="1" k3=".7" k4="0"/></filter>
  <radialGradient id="s-lsheen" cx=".32" cy=".25" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  <filter id="s-emboss" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation=".6" result="b"/><feSpecularLighting in="b" surfaceScale="2.2" specularConstant=".9" specularExponent="18" lighting-color="#fff6d8" result="s"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".9" k4="0"/></filter>
  <filter id="s-ink"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="1.6"/></filter>
  <filter id="s-wax" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="10"/></filter>
  <filter id="s-waxlight" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/><feSpecularLighting in="b" surfaceScale="4" specularConstant=".75" specularExponent="22" lighting-color="#ffd8d8" result="s"><feDistantLight azimuth="235" elevation="38"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".8" k4="0"/></filter>
  <filter id="s-marble" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .011" numOctaves="3" seed="11" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="160" xChannelSelector="R" yChannelSelector="G" result="d1"/><feTurbulence type="fractalNoise" baseFrequency=".03 .05" numOctaves="2" seed="3" result="t2"/><feDisplacementMap in="d1" in2="t2" scale="26" xChannelSelector="G" yChannelSelector="R"/></filter>
  <symbol id="s-robin" viewBox="6 16 54 38">${ROBIN_PATHS.replace(/class="e-ink"/g, 'fill="var(--rb-ink,#2b1d12)"').replace(/class="e-robin"/g, 'fill="var(--rb-breast,#a84e26)"').replace(/class="e-gold"/g, 'fill="var(--rb-beak,#b48a3c)"').replace(/class="e-paper"/g, 'fill="var(--rb-eye,#f1e7d1)"').replace(/class="e-wing"/g, 'fill="none" stroke="var(--rb-wing,#5b4628)"').replace(/class="e-legs"/g, 'fill="none" stroke="var(--rb-wing,#5b4628)"')}</symbol>
</defs></svg>`;

// The corner ornaments of the plate and the cover: a lozenge with two scrolls and two rules running out of it.
// `g`: the gold the scrolls and rules are drawn in (二、1's pages pass their own gradient, or a shadow colour for the emboss under it).
const corner = (x, y, r, s, g = "url(#sg)") => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0 L4 -4 L8 0 L4 4Z"/><path d="M8 0 C16 0 20 -6 15 -9 C11 -11 9 -6 13 -5" fill="none" stroke="${g}" stroke-width="1"/><path d="M0 8 C0 16 6 20 9 15 C11 11 6 9 5 13" fill="none" stroke="${g}" stroke-width="1"/><path d="M10 4 L26 4 M4 10 L4 26" stroke="${g}" stroke-width=".7"/><circle cx="29" cy="4" r="1.3"/><circle cx="4" cy="29" r="1.3"/></g>`;
const corners = (w, h, s, g) => corner(4 + 8 * s, 4 + 8 * s, 0, s, g) + corner(w - 4 - 8 * s, 4 + 8 * s, 90, s, g) + corner(w - 4 - 8 * s, h - 4 - 8 * s, 180, s, g) + corner(4 + 8 * s, h - 4 - 8 * s, 270, s, g);

// The cover of the bound book: tooled frame, the robin in a rayed medallion, title, author, the years it was read.
function coverSvg(e) {
  const rays = Array.from({ length: 48 }, (_, i) => { const a = (i * Math.PI) / 24; return `<line x1="${(Math.cos(a) * 30).toFixed(1)}" y1="${(Math.sin(a) * 30).toFixed(1)}" x2="${(Math.cos(a) * 36).toFixed(1)}" y2="${(Math.sin(a) * 36).toFixed(1)}"/>`; }).join("");
  const y1 = Number(String(e.done || e.start || "").slice(0, 4)), y0 = Number(String(e.start || "").slice(0, 4)) || y1;
  const fs = e.title.length > 8 ? Math.max(12, Math.floor(150 / e.title.length)) : 17;
  return `<svg viewBox="0 0 206 328" aria-hidden="true">
    <image href="assets/shelf/leather.jpg" width="330" height="330" x="-60" y="0" preserveAspectRatio="xMidYMid slice"/><rect width="206" height="328" fill="#c23a5c" style="mix-blend-mode:multiply"/><rect width="206" height="328" fill="#3a0a14" opacity=".28"/><rect width="206" height="328" fill="url(#s-lsheen)"/>
    <rect x="10" y="10" width="186" height="308" fill="none" stroke="url(#sg)" stroke-width="1.6" filter="url(#s-emboss)"/>
    <rect x="16" y="16" width="174" height="296" fill="none" stroke="url(#sg)" stroke-width=".6"/>
    <g fill="url(#sg)">${corners(206, 328, 0.9)}</g>
    <g transform="translate(103 140)" filter="url(#s-emboss)"><circle r="44" fill="none" stroke="url(#sg)" stroke-width="2"/><circle r="39" fill="none" stroke="url(#sg)" stroke-width=".6"/><g stroke="url(#sg)" stroke-width=".6">${rays}</g>
      <use href="#s-robin" x="-28" y="-18" width="56" height="35" style="--rb-ink:url(#sgv);--rb-breast:#f6d06a;--rb-beak:#fff0bf;--rb-eye:#5c1d2c;--rb-wing:#7a5418"/></g>
    <text x="103" y="232" text-anchor="middle" font-family="Noto Serif TC,Songti TC,serif" font-weight="700" font-size="${fs}" letter-spacing="3" fill="url(#sgv)" filter="url(#s-emboss)">${esc(e.title)}</text>
    <text x="103" y="254" text-anchor="middle" font-family="Noto Serif TC,Songti TC,serif" font-size="10" letter-spacing="2" fill="url(#sgv)">${esc(e.author)}</text>
    <text x="103" y="292" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-size="9" letter-spacing="3" fill="url(#sgv)">${y0 && y0 !== y1 ? `${roman(y0)} · ${roman(y1)}` : roman(y1)}</text>
  </svg>`;
}

// The bookcase (#/shelf; the owner's pick of 2026-11-18, sample A; built into the panelled wall as one full-bleed scene
// since his 「對，照這樣改」 of 2026-11-19): a walnut-dark case with a moulded crown, fluted pilasters and an engraved brass
// plate, its shelves numbered on small brass labels like a library's. The newest book stands facing out on the top shelf
// by a brass bookend; the ones before it stand spine out beside it, then on the shelves below.
// Wood and leather are photographs (assets/shelf/, Poly Haven, CC0); the brass is CSS (style.css .sc-brass).
const SHELF_NO = ["I", "II", "III", "IV", "V", "VI"];
// `reading` (the owner, 2026-11-19: 正在看的書也要在書架): the serial being read, {slug, title, author, start, n, of} —
// it stands facing out with a wine silk ribbon hanging from it over the shelf's edge (how far the reader is: only in its
// label), and leads to the 連載 tab; every finished book then stands spine out beside it. No book at all: the empty case.
export function shelfHtml(list, reading = null) {
  const last = reading ? { ...reading, done: "" } : list.at(-1), older = (reading ? list : list.slice(0, -1)).slice().reverse(); // the most recent first, next to the one facing out
  // A spine's title stays on one line, set smaller the longer it is (the top shelf's spines are taller than the others').
  const spine = (e, tall) => { const n = [...e.title].length || 1, fs = Math.max(8, Math.min(12, Math.floor((tall ? 112 : 84) / (n * 1.22))));
    return `<a class="sh-spine" href="#/shelf/${esc(e.slug)}" aria-label="《${esc(e.title)}》"><i></i>${tall ? "<i></i>" : ""}<b class="sh-foil" style="font-size:${fs}px">${esc(e.title)}</b>${tall ? "<i></i>" : ""}<i></i></a>`; };
  const shelves = [older.slice(0, 4), older.slice(4, 14), older.slice(14, 24)];
  for (let i = 24; i < older.length; i += 10) shelves.push(older.slice(i, i + 10));
  const face = reading
    ? `<a class="sh-book reading" href="#/shelf/${esc(reading.slug)}" aria-label="《${esc(reading.title)}》，正在讀，讀到第 ${reading.n} 回，共 ${reading.of} 回，${(reading.marks || []).length} 條書籤"><span class="mk-tabs" aria-hidden="true">${(reading.marks || []).slice(-6).map((m, k) => `<i style="--k:${k};--c:${MARK_COLOURS[m.i % MARK_COLOURS.length][0]}"></i>`).join("")}</span><span class="b3">
        <i class="f back"></i><i class="f top"></i><i class="f pages"></i><span class="f cover">${coverSvg(last)}</span></span><i class="sh-ribbon" aria-hidden="true"></i></a>`
    : !last ? "" : `<a class="sh-book${last.shown ? "" : " new"}" href="#/shelf/${esc(last.slug)}" aria-label="《${esc(last.title)}》，${esc(volZh(list.length))}，翻開"><span class="b3">
        <i class="f back"></i><i class="f top"></i><i class="f pages"></i><span class="f cover">${coverSvg(last)}</span></span></a>`;
  const bay = (books, i) => `<div class="bc-bay${i ? "" : " first"}"><i class="bc-shade"></i><i class="bc-light"></i><div class="bc-row">${i ? "" : face}${books.map((e) => spine(e, !i)).join("")}${i || !last ? "" : '<i class="bc-end"></i>'}</div>
      <div class="bc-board"><span class="bc-tag"><i>${SHELF_NO[i] || roman(i + 1)}</i></span></div></div>`;
  return `<section class="bcase" aria-label="我的書架，讀完 ${list.length} 冊${reading ? "，一本正在讀" : ""}">${DEFS}
    <div class="bc-crown"><i class="bc-dent"></i></div><div class="bc-plate sc-brass"><span class="sc-cut ex">Ex Libris</span><span class="sc-cut zh">知更鳥藏書</span></div>
    <i class="bc-pil l"></i><i class="bc-pil r"></i>
    ${shelves.slice(0, Math.max(3, shelves.findLastIndex((s) => s.length) + 1)).map(bay).join("")}
  </section>`;
}

// ——— 卷末書籤 (the owner, 2026-11-19: 夾在書架那本書裡): a silk bookmark for every part of the book read through, gilt
// with the part's name and the day its last installment came out. The book being read opens (#/shelf/<slug>) to the
// two pages it is open at (the latest installment read) with its bookmarks laid fanwise beside it, and 「Weiterlesen」
// leads on to the 連載 tab.
const MARK_COLOURS = [["#23395b", "#2e4870"], ["#6e2536", "#8e2a40"], ["#2d4a35", "#3a5c43"], ["#5a3a1a", "#7a5226"], ["#3a2a52", "#4c3a6a"]];
const MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const markDate = (d) => { const [y, m, dd] = d.split("-").map(Number); return `${dd}. ${MONTHS[m - 1]}.<br>${roman(y)}`; };
export function marksHtml(b, marks) {
  const one = (m, k) => { const [c0, c1] = MARK_COLOURS[m.i % MARK_COLOURS.length];
    return `<div class="mk-mark" style="--k:${k};--n:${Math.min(marks.length, 6)};--c0:${c0};--c1:${c1}"><i class="mk-silk"></i><i class="mk-edge"></i><b class="sh-foil mk-name">${esc(m.part)}</b><span class="mk-date">${markDate(m.date)}</span><i class="mk-cord"></i><i class="mk-tassel"></i></div>`; };
  return `<div class="mk-desk">${DEFS}
      <div class="mk-book" aria-label="《${esc(b.title)}》攤開在讀到的地方"><i class="mk-cover"></i><div class="mk-page l"><p class="mk-text"></p><span class="mk-folio l"></span></div><div class="mk-page r"><p class="mk-text"></p><span class="mk-folio r"></span></div><i class="mk-ribbon"></i></div>
      <div class="mk-fan" aria-label="${marks.length} 條書籤">${marks.slice(-6).map(one).join("")}</div>
      <a class="mk-on sh-foil" href="#/serial">Weiterlesen</a></div>`;
}
// The bookplate: laid paper, gold Ex Libris, the wheat ear of the book's epigraph growing over the robin in an engraved
// oval, the title and the original, the day it was finished and how long it was read; the volume's number at the head.
function plateSvgArt() {
  let hatch = "";
  for (let y = -70; y <= 8; y += 3.2) { const w = 64 * Math.sqrt(Math.max(0, 1 - (y / 72) ** 2)); hatch += `<line x1="${(-w).toFixed(1)}" y1="${y.toFixed(1)}" x2="${w.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }
  let ear = `<path d="M0 52 C-1 20 2 -10 0 -52" stroke="#3a2a16" stroke-width="1.3" fill="none"/><path d="M0 -52 L0 -66" stroke="#3a2a16" stroke-width=".5"/>`;
  for (let i = 0; i < 7; i++) for (const d of [-1, 1]) ear += `<g transform="translate(${d * 1.5} ${-44 + i * 9}) rotate(${d * 28}) scale(${(1 - i * 0.04).toFixed(2)})"><path d="M0 0 C${d * 3} -4 ${d * 3} -12 0 -15 C${-d * 3} -12 ${-d * 3} -4 0 0Z" fill="#b48a3c" stroke="#3a2a16" stroke-width=".55"/><path d="M0 -2 L0 -13 M0 -15 L${d * 2} -27" stroke="#3a2a16" stroke-width=".35"/></g>`;
  for (const d of [-1, 1]) ear += `<path d="M0 30 C${d * 14} 22 ${d * 24} 26 ${d * 34} 16 C${d * 22} 32 ${d * 10} 32 0 30Z" fill="#7d8a4a" stroke="#3a2a16" stroke-width=".5"/>`;
  return `<svg class="pl-art" viewBox="0 0 272 400" aria-hidden="true">
    <rect x="12" y="12" width="248" height="376" fill="none" stroke="url(#sg)" stroke-width="2.2"/>
    <rect x="18" y="18" width="236" height="364" fill="none" stroke="url(#sg)" stroke-width=".7"/>
    <rect x="22.5" y="22.5" width="227" height="355" fill="none" stroke="#8a6a32" stroke-width=".5" stroke-dasharray="1 2.2"/>
    <g fill="url(#sg)">${corners(272, 400, 1)}</g>
    <g transform="translate(136 178)"><ellipse rx="70" ry="78" fill="none" stroke="url(#sg)" stroke-width="1.6"/><ellipse rx="64" ry="72" fill="none" stroke="#7a5a24" stroke-width=".5"/>
      <g stroke="#5b4628" stroke-width=".45" opacity=".55">${hatch}</g><g filter="url(#s-ink)">${ear}</g>
      <g transform="translate(-4 30)" filter="url(#s-ink)"><use href="#s-robin" x="-30" y="-19" width="60" height="38"/></g>
      <path d="M-46 62 Q0 50 46 62" fill="none" stroke="#5b4628" stroke-width=".7"/><path d="M-36 66 Q0 58 36 66" fill="none" stroke="#5b4628" stroke-width=".5"/></g>
  </svg>`;
}
const marble = () => {
  const cols = ["#1b2742", "#23395b", "#c9a75a", "#1b2742", "#6e2536", "#efe3c8", "#23395b", "#4a1420", "#d29f2e", "#1b2742", "#8e2a2e", "#2c3a5c"];
  let r = "";
  for (let y = -120, i = 0; y < 720; i++) { const h = i % 3 === 2 ? 1.6 : 4 + ((i * 37) % 13); r += `<rect x="-120" y="${y}" width="600" height="${h}" fill="${cols[i % cols.length]}"/>`; y += h; }
  return `<svg class="ep-marble" viewBox="0 0 358 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g filter="url(#s-marble)"><rect width="358" height="560" fill="#1b2742"/>${r}</g></svg>`;
};

// The opened book (#/shelf/<slug>): the endpaper with the plate and the seal, under a cover that swings open; it lies
// on the desk (app.js viewShelfBook, one full-bleed scene), its volume number on the plate.
export function bookHtml(e, no) {
  const n = Number(e.of) || 0, span = e.start ? days(e.start, e.done) : 0;
  const tally = [n && `${zh(n)}回`, span > 0 && `${zh(span)}個早晨`].filter(Boolean).join("・");
  return `<div class="opened" aria-label="《${esc(e.title)}》，${esc(volZh(no))}，${esc(e.author)}；藏書票：${esc(dateZh(e.done))}讀畢">${DEFS}
    <div class="endpaper">${marble()}<i class="ep-gutter"></i>
      <div class="plate">${plateSvgArt()}
        <span class="pl-no">N<sup>o</sup> ${String(no).padStart(3, "0")}</span>
        <span class="pl-ex sh-foil">Ex Libris</span>
        <span class="pl-who">知更鳥晨間記事</span>
        <span class="pl-title">${esc(e.title)}</span>
        ${e.original ? `<span class="pl-orig">${esc(e.original)}</span>` : ""}
        <i class="pl-rule"></i>
        <span class="pl-read">讀畢於${esc(dateZh(e.done))}${tally ? `<br>${esc(tally)}` : ""}</span>
      </div>
      <svg class="wax-seal" viewBox="0 0 104 104" aria-hidden="true"><g filter="url(#s-waxlight)"><g filter="url(#s-wax)"><circle cx="52" cy="52" r="44" fill="#7a1f2e"/></g>
        <circle cx="52" cy="52" r="31" fill="#6a1826"/><circle cx="52" cy="52" r="31" fill="none" stroke="#4a0f1a" stroke-width="2"/><circle cx="52" cy="52" r="26" fill="none" stroke="#8e3040" stroke-width=".8"/>
        <use href="#s-robin" x="31" y="39" width="42" height="26" style="--rb-ink:#4c0f1b;--rb-breast:#5a1320;--rb-beak:#4c0f1b;--rb-eye:#8e3040;--rb-wing:#8e3040"/></g>
        <text x="52" y="85" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="7" letter-spacing="1.6" fill="#a74a5a">${roman(Number(e.done.slice(0, 4)))}</text></svg>
    </div>
    <div class="lid"><span class="cover">${coverSvg(e)}</span><i class="lid-in"></i></div>
  </div>`;
}

// Opening the book. The first time: the cover lifts slowly, the plate is pressed in, the seal comes down with a thud
// and gold leaf falls; afterwards the cover just swings open. With reduced motion the book lies open at once.
export function openBook(stage, first) {
  if (!stage) return;
  if (calm()) { stage.classList.add("is-open", "settled"); return; }
  stage.classList.add(first ? "first" : "again");
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add("is-open")));
  if (first) {
    setTimeout(() => { if (stage.isConnected) navigator.vibrate?.([10, 40, 26]); }, 2350);
    setTimeout(() => { if (stage.isConnected) rain(60); }, 2450);
  }
}

// ═══════ 宮殿穿堂 二、1：書房的三個子畫面（#/shelf/<slug> 讀完的書、讀中那本的卷末書籤、#/marks 劃線本）═══════
// 社長 11-30「我房間每個點進去的子畫面都要重新設計 也要是流暢查看」；12-08 規格卡：照郵票冊頁那樣畫出來、明暗跟著時段但字一直讀得清
// （共同底子/子畫面規格.md）。樣子是編輯部自訂，跟書房裡那樣東西對得上：書牆上同一本酒紅皮面燙金、立式寫字台上同一本深綠皮面的劃線本
// （米色紙、紅藍鉛筆線、酒紅緞帶、旁邊一支墨綠鉛筆）。
// - 書（#/shelf/<slug>）：那本書平放在胡桃木桌上，封面翻開到大理石紋襯頁，藏書票與火漆在上面。第一次打開是儀式（封面慢慢掀開、藏書票
//   壓上、火漆落下、金箔落、手機輕震），「到了」（mountSub onArrive，推近的幕拿走）之後才開始；之後只是翻開。左右滑換到書架上相鄰那本
//   （順序跟書架一樣：最舊在左，讀中那本在最右），書在桌上跟著手指滑；換過去用 location.replace，不加歷史。沒開過儀式的那本換過去照樣有儀式。
// - 讀中那本（同一條順序的最右）：攤開在最近讀到的那一回（兩頁正文，從文章抓字，用兩欄排，排得下多少就是多少），每讀完一部一條絲緞書籤
//   從書頂扇開在桌上（燙金部名與日子），「接著讀」通到連載。
// - 劃線本（#/marks）：一次一葉、跟手翻（葉子在書脊上轉，跟郵票冊一樣）。第一葉是書名、總數與最近幾篇的目錄（點一篇翻到那一葉），後面每葉
//   是鉛筆劃過的句子，照文章分組（欄名、日子、題目），最新的文章在前；點一句回到文章那一處（app.js landMark），✕ 按兩次才移除。
// 全部畫出來（DOM／CSS／SVG），沒有新的圖檔：木紋、皮紋、紙紋是 assets/shelf/ 現成的小圖。只動 transform 與 opacity；不用 filter、blend
// mode、keydown（舊的 bookHtml／coverSvg 帶 filter，不借；只借資料、幾何與數字的寫法）。class 一律 pl-bibliothek-，SVG id 一律 bibliothek-sv-。
// 明暗：mountSub 寫在 root 的 --sv-dark（桌面四周那一層暗下來）與 --sv-warm（紙面那一層變暖、檯燈的光圈），字的顏色不變。
// 樣式由這支注入一次（跟 stamps.js 的郵票冊一樣），不另開 css 檔。儲存鍵與形狀不變（serial.shelf 的 shown、rm.marks）。
const B = "pl-bibliothek";
const SV_STYLE = `
.${B}-sv, .${B}-nb { position: relative; overflow: hidden; outline: none; contain: strict; color: #e9d6ad;
  height: calc(100vh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom));
  background: radial-gradient(80% 50% at 50% 42%, rgba(255, 190, 120, .14), rgba(255, 190, 120, 0) 72%), linear-gradient(rgba(16, 6, 2, .34), rgba(12, 4, 1, .66)), url(assets/shelf/gen_wood.png) 0 0 / 380px auto, #2a120a; }
@supports (height: 100svh) { .${B}-sv, .${B}-nb { height: calc(100svh - var(--nav-h) - var(--dock-h) - env(safe-area-inset-bottom)); } }
html:has(.${B}-sv), html:has(.${B}-sv) body, html:has(.${B}-nb), html:has(.${B}-nb) body { background: #1d0c05; }
.${B}-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.${B}-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
/* the hour: the desk round the book darkens (--sv-dark), the lamp's pool and the paper warm (--sv-warm); the letters keep their colour */
.${B}-dim, .${B}-glow { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.${B}-dim { opacity: var(--sv-dark, 0); background: radial-gradient(78% 52% at 50% 46%, rgba(6, 2, 0, 0) 28%, rgba(6, 2, 0, .55) 70%, rgba(4, 1, 0, .82)), rgba(6, 2, 0, .32); }
.${B}-glow { opacity: var(--sv-warm, 0); background: radial-gradient(62% 42% at 46% 40%, rgba(255, 176, 86, .2), rgba(255, 150, 60, .07) 55%, rgba(255, 150, 60, 0) 78%); }
.${B}-warm { position: absolute; inset: 0; pointer-events: none; opacity: var(--sv-warm, 0); background: radial-gradient(120% 90% at 40% 30%, rgba(255, 196, 112, .2), rgba(255, 170, 80, .13)); }
.${B}-back { z-index: 6; }
.${B}-brass { position: absolute; left: 50%; bottom: calc(var(--sv-safe-b, 0px) + 12px); z-index: 5; display: flex; align-items: center; height: 26px; padding: 0 20px; transform: translateX(-50%); border-radius: 2px; white-space: nowrap; background: var(--sc-brass-bg);
  box-shadow: inset 0 1px 1px rgba(255, 235, 190, .45), inset 0 -1px 1px rgba(60, 35, 5, .5), 0 2px 5px rgba(0, 0, 0, .55); }
.${B}-brass::before, .${B}-brass::after { content: ""; position: absolute; top: 50%; width: 5px; height: 5px; margin-top: -2.5px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fbe7a6, #8a6220 70%); box-shadow: 0 0 0 .5px rgba(60, 35, 5, .6); }
.${B}-brass::before { left: 7px; }
.${B}-brass::after { right: 7px; }
.${B}-brass b { font: 600 13px/1 var(--sc-caps); letter-spacing: .16em; color: #4b3410; text-shadow: 0 1px 0 rgba(255, 240, 200, .45); }
.${B}-brass b i { font-style: normal; }
.${B}-brass .${B}-zh { font: 600 12px/1 var(--serif); letter-spacing: .18em; }
.${B}-stage { position: absolute; left: 0; top: 0; z-index: 2; width: calc(var(--u) * 386); height: calc(var(--u) * 640); }
.${B}-slot { position: absolute; inset: 0; will-change: transform; }

/* ——— a finished book, open on the desk ——— */
.${B}-bk { position: absolute; left: calc(var(--u) * 23); top: calc(var(--u) * 84); width: calc(var(--u) * 340); height: calc(var(--u) * 500); perspective: calc(var(--u) * 1500); perspective-origin: 20% 50%; }
.${B}-bk-sh { position: absolute; left: calc(var(--u) * -26); top: calc(var(--u) * -6); right: calc(var(--u) * -40); bottom: calc(var(--u) * -48); pointer-events: none;
  background: radial-gradient(50% 50% at 52% 52%, rgba(0, 0, 0, .62), rgba(0, 0, 0, .4) 58%, rgba(0, 0, 0, 0) 100%); }
.${B}-leather { background: radial-gradient(70% 55% at 35% 28%, rgba(255, 255, 255, .12), rgba(255, 255, 255, 0) 70%), linear-gradient(100deg, rgba(42, 7, 15, .8), rgba(112, 30, 50, .72) 18%, rgba(128, 36, 58, .7) 50%, rgba(94, 24, 42, .74) 86%, rgba(42, 8, 16, .8)), url(assets/shelf/leather.jpg) 0 0 / 220px auto, #5c1d2c; }
.${B}-bk-board { position: absolute; inset: 0; border-radius: calc(var(--u) * 2) calc(var(--u) * 5) calc(var(--u) * 5) calc(var(--u) * 2); box-shadow: inset 0 0 0 1px rgba(20, 0, 6, .5), inset calc(var(--u) * 8) 0 calc(var(--u) * 10) rgba(20, 0, 6, .45); }
.${B}-bk-stack { position: absolute; left: calc(var(--u) * 4); top: calc(var(--u) * 6); width: calc(var(--u) * 330); height: calc(var(--u) * 490); border-radius: 1px calc(var(--u) * 3) calc(var(--u) * 3) 1px;
  background: repeating-linear-gradient(135deg, #efe4cc 0 1px, #d6c4a0 1px 2px), #e9dcc0; box-shadow: 0 1px 2px rgba(40, 10, 0, .5); }
.${B}-ep { position: absolute; left: calc(var(--u) * 2); top: calc(var(--u) * 4); width: calc(var(--u) * 328); height: calc(var(--u) * 488); overflow: hidden; border-radius: 1px; background: #1b2742; box-shadow: 0 1px 1px rgba(30, 10, 0, .55); }
.${B}-marble { position: absolute; inset: 0; width: 100%; height: 100%; }
.${B}-ep-in { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(0, 0, 0, .55), rgba(0, 0, 0, .18) 4%, rgba(0, 0, 0, 0) 9%), radial-gradient(120% 90% at 55% 45%, rgba(0, 0, 0, 0) 60%, rgba(0, 0, 0, .35)); }
.${B}-pl { position: absolute; left: calc(var(--u) * 49); top: calc(var(--u) * 26); width: calc(var(--u) * 230); height: calc(var(--u) * 338); transform: rotate(-1.2deg); text-align: center; color: #2b1d12;
  background: repeating-linear-gradient(0deg, rgba(120, 90, 40, .07) 0 1px, rgba(0, 0, 0, 0) 1px calc(var(--u) * 3)), repeating-linear-gradient(90deg, rgba(120, 90, 40, .08) 0 1px, rgba(0, 0, 0, 0) 1px calc(var(--u) * 34)), linear-gradient(160deg, #f6efdc, #ebdfc2);
  box-shadow: 0 1px 1px rgba(0, 0, 0, .45), 0 calc(var(--u) * 3) calc(var(--u) * 8) rgba(0, 0, 0, .35); }
.${B}-pl > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.${B}-pl > span, .${B}-pl > div { position: absolute; left: 0; right: 0; display: block; }
.${B}-pl-no { top: 6%; font: 600 max(12px, calc(var(--u) * 12))/1 var(--latin); letter-spacing: .12em; color: #7a5a24; }
.${B}-pl-ex { top: 10.4%; font: italic 500 calc(var(--u) * 29)/1.1 var(--latin); letter-spacing: .04em; color: #a8802f;
  background: linear-gradient(115deg, #7a5418, #c99a3c 24%, #e9c66c 40%, #9a7128 58%, #d9b45c 78%, #7a5418); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.${B}-pl-who { top: 20.4%; font: 600 max(12px, calc(var(--u) * 12))/1 var(--serif); letter-spacing: .42em; padding-left: .42em; color: #4a3a22; }
.${B}-pl-low { top: 65.6%; display: flex !important; flex-direction: column; align-items: center; gap: calc(var(--u) * 4); padding: 0 calc(var(--u) * 10); }
.${B}-pl-title { font: 700 var(--fs, 18px)/1.2 var(--serif); letter-spacing: .12em; color: #2b1d12; }
.${B}-pl-orig { font: italic 500 max(12px, calc(var(--u) * 13))/1.1 var(--latin); letter-spacing: .03em; color: #6e5a3a; }
.${B}-pl-rule { width: calc(var(--u) * 72); height: calc(var(--u) * 5); margin: calc(var(--u) * 1) 0; border-top: 1px solid #b08a3e; border-bottom: 1px solid rgba(176, 138, 62, .5); }
.${B}-pl-read { font: 400 max(12px, calc(var(--u) * 12))/1.6 var(--serif); letter-spacing: .03em; white-space: nowrap; color: #4a3a22; }
.${B}-seal, .${B}-seal-sh { position: absolute; right: calc(var(--u) * 24); bottom: calc(var(--u) * 26); width: calc(var(--u) * 94); height: calc(var(--u) * 94); }
.${B}-seal { transform: rotate(14deg); }
.${B}-seal-sh { transform: translate(calc(var(--u) * 4), calc(var(--u) * 7)) scale(1.04); border-radius: 50%; background: radial-gradient(closest-side, rgba(20, 0, 4, .55), rgba(20, 0, 4, .3) 70%, rgba(20, 0, 4, 0)); }
.${B}-lid { position: absolute; inset: 0; z-index: 3; transform-origin: 0 50%; transform-style: preserve-3d; pointer-events: none; }
.${B}-lid > div { position: absolute; inset: 0; border-radius: calc(var(--u) * 2) calc(var(--u) * 5) calc(var(--u) * 5) calc(var(--u) * 2); backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }
.${B}-lid-out { box-shadow: inset calc(var(--u) * 7) 0 calc(var(--u) * 6) rgba(20, 0, 6, .5), inset 0 0 0 1px rgba(20, 0, 6, .55); }
.${B}-lid-out > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.${B}-lid-in { transform: rotateY(180deg); }
.${B}-lid-in::after { content: ""; position: absolute; inset: calc(var(--u) * 11); background: linear-gradient(90deg, #ddcdaa, #efe4cc 30%, #e9dcc0); box-shadow: 0 0 0 1px rgba(201, 167, 90, .7), 0 0 0 calc(var(--u) * 3) rgba(201, 167, 90, 0), 0 0 0 calc(var(--u) * 4) rgba(201, 167, 90, .45); }
.${B}-open .${B}-lid { transform: rotateY(-172deg); opacity: 0; }
.${B}-set .${B}-lid { visibility: hidden; }
.${B}-go .${B}-lid { transition: transform .9s cubic-bezier(.45, 0, .2, 1), opacity .25s .62s; }
.${B}-fresh .${B}-pl { opacity: 0; transform: rotate(-1.2deg) translateY(calc(var(--u) * -14)) scale(1.06); }
.${B}-fresh .${B}-seal, .${B}-fresh .${B}-seal-sh { opacity: 0; }
.${B}-fresh .${B}-seal { transform: rotate(14deg) scale(2.2); }
.${B}-first .${B}-lid { transition: transform 1.6s cubic-bezier(.45, 0, .2, 1) .35s, opacity .4s 1.55s; }
.${B}-first.${B}-open .${B}-pl { opacity: 1; transform: rotate(-1.2deg); transition: opacity .5s 1.55s, transform .55s cubic-bezier(.3, 1.4, .5, 1) 1.55s; }
.${B}-first.${B}-open .${B}-seal { opacity: 1; transform: rotate(14deg) scale(1); transition: opacity .2s 2.25s, transform .32s cubic-bezier(.5, 0, .6, 1.5) 2.25s; }
.${B}-first.${B}-open .${B}-seal-sh { opacity: 1; transition: opacity .25s 2.4s; }

/* ——— the book being read: open at the installment read last, its bookmarks fanned out of its head ——— */
.${B}-rd { position: absolute; left: 0; top: calc(var(--u) * 246); width: calc(var(--u) * 386); height: calc(var(--u) * 346); }
.${B}-rd-sh { position: absolute; left: calc(var(--u) * -16); right: calc(var(--u) * -16); top: calc(var(--u) * 8); bottom: calc(var(--u) * -34); pointer-events: none; background: radial-gradient(50% 50% at 50% 52%, rgba(0, 0, 0, .6), rgba(0, 0, 0, .38) 60%, rgba(0, 0, 0, 0)); }
.${B}-rd-board { position: absolute; inset: 0; border-radius: calc(var(--u) * 4); box-shadow: inset 0 0 0 1px rgba(20, 0, 6, .55); }
.${B}-rd-pg { position: absolute; top: calc(var(--u) * 6); width: calc(var(--u) * 186); height: calc(var(--u) * 334); overflow: hidden; }
.${B}-rd-pg.l { left: calc(var(--u) * 7); border-radius: calc(var(--u) * 3) 0 0 calc(var(--u) * 3); background: linear-gradient(90deg, #e9dec3, #f4ecd8 12%, #f6efdc 70%, #e3d5b4 94%, #c9b78f); }
.${B}-rd-pg.r { left: calc(var(--u) * 193); border-radius: 0 calc(var(--u) * 3) calc(var(--u) * 3) 0; background: linear-gradient(90deg, #c9b78f, #e3d5b4 6%, #f6efdc 30%, #f4ecd8 88%, #e9dec3); }
.${B}-rd-pg::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: url(assets/shelf/gen_grain.png) 0 0 / 150px 150px; opacity: .06; }
.${B}-rd-head { position: absolute; top: calc(var(--u) * 13); font: 500 max(12px, calc(var(--u) * 12))/1 var(--serif); letter-spacing: .14em; color: #8a6c33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: calc(var(--u) * 150); }
.${B}-rd-pg.l .${B}-rd-head { left: calc(var(--u) * 20); }
.${B}-rd-pg.r .${B}-rd-head { right: calc(var(--u) * 20); }
.${B}-rd-fo { position: absolute; bottom: calc(var(--u) * 11); font: 500 max(12px, calc(var(--u) * 12))/1 var(--latin); color: #8a7658; font-variant-numeric: lining-nums; }
.${B}-rd-pg.l .${B}-rd-fo { left: calc(var(--u) * 20); }
.${B}-rd-pg.r .${B}-rd-fo { right: calc(var(--u) * 20); }
.${B}-rd-flow { position: absolute; left: calc(var(--u) * 27); top: calc(var(--u) * 40); width: calc(var(--u) * 332); height: calc(var(--u) * 266); overflow: hidden; column-count: 2; column-gap: calc(var(--u) * 36); column-fill: auto; color: #2b2218;
  font: 400 max(12px, calc(var(--u) * 12.5))/1.72 var(--serif); text-align: justify; }
.${B}-rd-flow p { margin: 0; text-indent: 2em; }
.${B}-rd-flow .${B}-rd-ch { display: block; margin: 0 0 calc(var(--u) * 10); text-align: center; text-indent: 0; }
.${B}-rd-ch span { display: block; font: 600 max(12px, calc(var(--u) * 12))/1.4 var(--serif); letter-spacing: .2em; padding-left: .2em; white-space: nowrap; color: #8a6c33; }
.${B}-rd-ch b { display: block; margin-top: calc(var(--u) * 3); font: 700 max(13px, calc(var(--u) * 15))/1.35 var(--serif); letter-spacing: .08em; color: #2b2218; }
.${B}-rd-gut { position: absolute; left: calc(var(--u) * 178); top: calc(var(--u) * 6); width: calc(var(--u) * 30); height: calc(var(--u) * 334); pointer-events: none;
  background: linear-gradient(90deg, rgba(90, 64, 30, 0), rgba(90, 64, 30, .28) 45%, rgba(40, 24, 8, .5) 50%, rgba(90, 64, 30, .28) 55%, rgba(90, 64, 30, 0)); }
.${B}-rd-rib { position: absolute; left: calc(var(--u) * 188); top: calc(var(--u) * -4); width: calc(var(--u) * 10); height: calc(var(--u) * 380); pointer-events: none; clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 96%, 0 100%);
  background: linear-gradient(90deg, #4a0f1c, #8e2a40 45%, #6e1f30 70%, #4a0f1c); }
.${B}-fan { position: absolute; left: 0; top: 0; width: calc(var(--u) * 386); height: calc(var(--u) * 262); pointer-events: none; }
.${B}-mk { position: absolute; bottom: 0; width: calc(var(--u) * 40); transform-origin: 50% 100%; }
.${B}-mk > i { position: absolute; inset: 0; clip-path: polygon(0 0, 50% calc(var(--u) * 14), 100% 0, 100% 100%, 0 100%); }
.${B}-mk-sh { transform: translate(calc(var(--u) * 3), calc(var(--u) * 4)); background: rgba(10, 3, 0, .45); }
.${B}-mk-silk { background: linear-gradient(90deg, rgba(0, 0, 0, .34), rgba(255, 255, 255, .13) 32%, rgba(0, 0, 0, .06) 58%, rgba(0, 0, 0, .34)), linear-gradient(var(--c1), var(--c0)); }
.${B}-mk-edge { position: absolute; left: calc(var(--u) * 4); right: calc(var(--u) * 4); top: calc(var(--u) * 16); bottom: calc(var(--u) * 6); border-left: 1px solid rgba(233, 198, 108, .55); border-right: 1px solid rgba(233, 198, 108, .55); }
.${B}-mk-txt { position: absolute; left: 0; right: 0; top: calc(var(--u) * 26); bottom: calc(var(--u) * 22); display: flex; justify-content: center; overflow: hidden; }
.${B}-mk-txt span { writing-mode: vertical-rl; text-orientation: upright; font: 700 max(13px, calc(var(--u) * 13))/1 var(--serif); letter-spacing: .2em; color: #ecd08a; text-shadow: 0 1px 0 rgba(0, 0, 0, .45); white-space: nowrap; }
.${B}-mk-txt small { font: 500 max(12px, calc(var(--u) * 12))/1 var(--serif); letter-spacing: .12em; color: #e2c47c; }
.${B}-mk-txt i { font: 400 max(12px, calc(var(--u) * 7))/1 var(--serif); font-style: normal; letter-spacing: 0; margin: calc(var(--u) * 6) 0; color: rgba(233, 198, 108, .7); }
.${B}-mk-txt small b { text-combine-upright: all; -webkit-text-combine: horizontal; font: inherit; }
.${B}-on { position: absolute; left: 50%; top: calc(var(--u) * 602); z-index: 1; display: flex; align-items: baseline; gap: calc(var(--u) * 10); height: calc(var(--u) * 36); padding: 0 calc(var(--u) * 20); transform: translateX(-50%); border-radius: 2px; white-space: nowrap; text-decoration: none; -webkit-tap-highlight-color: transparent;
  align-items: center; box-shadow: inset 0 0 0 1px rgba(222, 186, 104, .6), 0 calc(var(--u) * 3) calc(var(--u) * 6) rgba(0, 0, 0, .5); }
.${B}-on::after { content: ""; position: absolute; left: 0; right: 0; top: -4px; bottom: -4px; }
.${B}-on b { font: 600 max(13px, calc(var(--u) * 14))/1 var(--serif); letter-spacing: .3em; padding-left: .3em; color: #ecd28c; }
.${B}-on i { font: italic 500 max(12px, calc(var(--u) * 13))/1 var(--latin); color: #d4b46a; }

/* ——— 劃線本: the notebook on the standing desk, one leaf at a time ——— */
.${B}-nb-book { position: absolute; left: 0; top: 0; z-index: 2; width: calc(var(--u) * 388); height: calc(var(--u) * 512); }
.${B}-nb-leaves { position: absolute; inset: 0; perspective: calc(var(--u) * 1500); perspective-origin: 50% 50%; }
.${B}-nb-cover { position: absolute; inset: 0; border-radius: calc(var(--u) * 3);
  background: linear-gradient(90deg, rgba(6, 14, 8, .62), rgba(6, 14, 8, .16) calc(var(--u) * 9), rgba(6, 14, 8, 0) calc(var(--u) * 16)), linear-gradient(160deg, rgba(44, 76, 56, .8), rgba(30, 56, 40, .88) 60%, rgba(22, 44, 30, .92)), url(assets/shelf/leather.jpg) 0 0 / 260px auto, #233d2c;
  box-shadow: 0 calc(var(--u) * 14) calc(var(--u) * 30) rgba(0, 0, 0, .6), 0 calc(var(--u) * 3) calc(var(--u) * 6) rgba(0, 0, 0, .45); }
.${B}-nb-cover::after { content: ""; position: absolute; left: calc(var(--u) * 12.6); top: calc(var(--u) * 2.6); right: calc(var(--u) * 2.6); bottom: calc(var(--u) * 2.6); border: 1px solid rgba(222, 186, 104, .45); }
.${B}-nb-block, .${B}-lf { position: absolute; left: calc(var(--u) * 10); top: calc(var(--u) * 6); width: calc(var(--u) * 372); height: calc(var(--u) * 500); }
.${B}-nb-block { background: #ddd1ba; }
.${B}-nb-rib { position: absolute; left: calc(var(--u) * 300); top: calc(var(--u) * 496); width: calc(var(--u) * 11); height: calc(var(--u) * 46); z-index: -1; clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 84%, 0 100%); background: linear-gradient(90deg, #4a0f1c, #8e2a40 45%, #6e1f30 70%, #4a0f1c); }
.${B}-lf { transform-origin: 0 50%; will-change: transform; }
.${B}-paper { position: absolute; inset: 0; color: #2b2218; background: radial-gradient(120% 85% at 60% 28%, rgba(255, 251, 242, .55), rgba(255, 251, 242, 0) 60%), #ece2cc; }
.${B}-paper::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: url(assets/shelf/gen_grain.png) 0 0 / 150px 150px; opacity: .07; }
.${B}-paper::after { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background: linear-gradient(90deg, rgba(74, 50, 22, .34), rgba(74, 50, 22, .1) calc(var(--u) * 7), rgba(74, 50, 22, 0) calc(var(--u) * 24)), radial-gradient(140% 100% at 56% 30%, rgba(120, 84, 40, 0) 58%, rgba(120, 84, 40, .14)); }
.${B}-shade, .${B}-lfdim { position: absolute; inset: 0; z-index: 4; pointer-events: none; opacity: 0; }
.${B}-shade { background: linear-gradient(90deg, rgba(48, 30, 12, .2), rgba(48, 30, 12, .42)); }
.${B}-lfdim { background: linear-gradient(90deg, rgba(26, 14, 4, .62), rgba(26, 14, 4, .24) 45%, rgba(26, 14, 4, 0) 85%); }
.${B}-nb-head { position: absolute; left: calc(var(--u) * 28); right: calc(var(--u) * 20); top: calc(var(--u) * 15); z-index: 1; text-align: center; }
.${B}-nb-foil { display: block; font: 600 max(12px, calc(var(--u) * 12))/1.2 var(--sc-caps); letter-spacing: .4em; padding-left: .4em; color: #8a6c33; }
.${B}-nb-rule { display: block; height: calc(var(--u) * 2.4); margin-top: calc(var(--u) * 6); border-top: 1px solid rgba(140, 108, 56, .55); border-bottom: 1px solid rgba(140, 108, 56, .3); }
.${B}-nb-body { position: absolute; left: calc(var(--u) * 28); width: calc(var(--u) * 324); top: calc(var(--u) * 48); z-index: 1; }
.${B}-nb-folio { position: absolute; left: 0; right: 0; bottom: calc(var(--u) * 11); z-index: 1; text-align: center; font: italic 500 max(12px, calc(var(--u) * 12))/1 var(--latin); letter-spacing: .1em; color: #9a8263; }
.${B}-nb-meas { position: absolute; left: -10000px; top: 0; width: calc(var(--u) * 324); visibility: hidden; pointer-events: none; }
.${B}-nb-h { display: block; padding: calc(var(--u) * 12) 0 calc(var(--u) * 6); }
.${B}-nb-k { display: flex; align-items: baseline; gap: calc(var(--u) * 10); font: 600 max(12px, calc(var(--u) * 12))/1.3 var(--serif); letter-spacing: .14em; color: #8a6c33; }
.${B}-nb-k i { font: italic 500 max(12px, calc(var(--u) * 13))/1 var(--latin); letter-spacing: .04em; color: #9a8263; }
.${B}-nb-t { display: block; margin-top: calc(var(--u) * 4); padding-bottom: calc(var(--u) * 6); border-bottom: 1px solid rgba(140, 108, 56, .32); font: 700 max(14px, calc(var(--u) * 15.5))/1.4 var(--serif); letter-spacing: .04em; color: #2b2218; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.${B}-nb-q { position: relative; display: flex; align-items: flex-start; gap: calc(var(--u) * 4); padding: calc(var(--u) * 9) 0 calc(var(--u) * 5); }
.${B}-nb-tick { flex: none; width: calc(var(--u) * 12); height: calc(var(--u) * 12); margin-top: calc(var(--u) * 6); opacity: .8; }
.${B}-nb-s { flex: 1; min-width: 0; color: #2b2218; text-decoration: none; font: 400 max(13px, calc(var(--u) * 14.5))/1.85 var(--serif); letter-spacing: .02em; -webkit-tap-highlight-color: transparent; }
.${B}-nb-s.${B}-long { font-size: max(12px, calc(var(--u) * 13)); line-height: 1.75; }
.${B}-nb-s span { padding-bottom: 2px; -webkit-box-decoration-break: clone; box-decoration-break: clone; background: var(--pencil) 0 100% / 40px 4px repeat-x; }
.${B}-nb-x { flex: none; width: calc(var(--u) * 38); height: calc(var(--u) * 34); margin: calc(var(--u) * -4) calc(var(--u) * -8) 0 0; padding: 0; border: 0; background: none; color: #a8987a; font: 400 max(12px, calc(var(--u) * 13))/1 var(--serif); -webkit-tap-highlight-color: transparent; }
.${B}-nb-x.${B}-sure { width: auto; padding: 0 calc(var(--u) * 6); color: #9a2f2a; font-weight: 600; letter-spacing: .06em; }
.${B}-nb-ttl { margin: calc(var(--u) * 14) 0 0; text-align: center; font: 600 calc(var(--u) * 30)/1.15 var(--serif); letter-spacing: .34em; padding-left: .34em; color: #2b2218; }
.${B}-nb-de { display: block; margin-top: calc(var(--u) * 4); text-align: center; font: italic 500 max(12px, calc(var(--u) * 14))/1.2 var(--latin); color: #8a6c33; }
.${B}-nb-tally { margin: calc(var(--u) * 14) 0 0; text-align: center; font: 400 max(12px, calc(var(--u) * 13))/1.5 var(--serif); color: #4a3c2a; }
.${B}-nb-tally b { margin: 0 .1em; font: 600 calc(var(--u) * 22)/1 var(--latin); color: #8a6c33; font-variant-numeric: lining-nums tabular-nums; }
.${B}-nb-note { margin: calc(var(--u) * 10) calc(var(--u) * 6) 0; text-align: center; font: 400 max(12px, calc(var(--u) * 12.5))/1.7 var(--serif); color: #5b4c38; }
.${B}-nb-sec { display: flex; align-items: center; justify-content: center; gap: calc(var(--u) * 8); margin: calc(var(--u) * 16) 0 calc(var(--u) * 4); color: #6b573b; }
.${B}-nb-sec::before, .${B}-nb-sec::after { content: ""; flex: 1; border-top: 1px solid rgba(140, 108, 56, .45); }
.${B}-nb-sec span { font: 600 max(12px, calc(var(--u) * 12.5))/1 var(--serif); letter-spacing: .3em; padding-left: .3em; }
.${B}-nb-sec i { font: italic 500 max(12px, calc(var(--u) * 13))/1 var(--latin); color: #8a6c33; }
.${B}-nb-row { display: flex; align-items: baseline; gap: calc(var(--u) * 8); width: 100%; height: calc(var(--u) * 34); margin: 0; padding: 0; border: 0; border-bottom: 1px dotted rgba(140, 108, 56, .45); background: none; text-align: left; color: #2b2218; font: inherit; -webkit-tap-highlight-color: transparent; }
.${B}-nb-row span { flex: none; font: 600 max(12px, calc(var(--u) * 12))/calc(var(--u) * 34) var(--serif); letter-spacing: .08em; color: #8a6c33; }
.${B}-nb-row b { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: 500 max(13px, calc(var(--u) * 14))/calc(var(--u) * 34) var(--serif); }
.${B}-nb-row i { flex: none; font: 500 max(12px, calc(var(--u) * 13))/calc(var(--u) * 34) var(--latin); color: #7a6548; font-variant-numeric: lining-nums tabular-nums; }
.${B}-nb-empty { margin: calc(var(--u) * 30) calc(var(--u) * 10) 0; text-align: center; font: 400 max(13px, calc(var(--u) * 14))/1.9 var(--serif); color: #4a3c2a; }
.${B}-nb-toc { position: absolute; right: 4px; bottom: calc(var(--sv-safe-b, 0px) + 5px); z-index: 6; height: 44px; min-width: 56px; margin: 0; padding: 0 10px 0 calc(10px + .24em); border: 0; background: none; color: #c9a75a; font: 600 13.5px/1 var(--serif); letter-spacing: .24em; -webkit-tap-highlight-color: transparent; }
.${B}-pencil { position: absolute; z-index: 2; left: 50%; width: 176px; height: 12px; margin-left: -96px; transform: rotate(-4deg); pointer-events: none; }
`;
if (typeof document !== "undefined" && !document.querySelector(`style[data-${B}-sub]`)) {
  const s = document.createElement("style"); s.setAttribute(`data-${B}-sub`, ""); s.textContent = SV_STYLE; document.head.append(s);
}

// the gold and the robin the pages draw with (one copy per page: the pages either side are in the same root)
const SV_DEFS = `<svg class="${B}-defs" width="0" height="0" aria-hidden="true"><defs>
  <linearGradient id="bibliothek-sv-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5418"/><stop offset=".22" stop-color="#e9c66c"/><stop offset=".36" stop-color="#fff3c4"/><stop offset=".5" stop-color="#b98a33"/><stop offset=".7" stop-color="#f3d98a"/><stop offset="1" stop-color="#6e4c16"/></linearGradient>
  <linearGradient id="bibliothek-sv-gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0bf"/><stop offset=".3" stop-color="#d29f2e"/><stop offset=".55" stop-color="#8a6220"/><stop offset=".8" stop-color="#f6d06a"/><stop offset="1" stop-color="#7a5418"/></linearGradient>
  <radialGradient id="bibliothek-sv-wax" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#b8404f"/><stop offset=".42" stop-color="#8e2434"/><stop offset="1" stop-color="#5e111d"/></radialGradient>
  <linearGradient id="bibliothek-sv-waxin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c0c17"/><stop offset=".55" stop-color="#741b2b"/><stop offset="1" stop-color="#9c3445"/></linearGradient>
  <radialGradient id="bibliothek-sv-waxhi" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd9dc" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9dc" stop-opacity="0"/></radialGradient>
  <symbol id="bibliothek-sv-robin" viewBox="6 16 54 38">${ROBIN_PATHS.replace(/class="e-ink"/g, 'fill="var(--rb-ink,#2b1d12)"').replace(/class="e-robin"/g, 'fill="var(--rb-breast,#a84e26)"').replace(/class="e-gold"/g, 'fill="var(--rb-beak,#b48a3c)"').replace(/class="e-paper"/g, 'fill="var(--rb-eye,#f1e7d1)"').replace(/class="e-wing"/g, 'fill="none" stroke="var(--rb-wing,#5b4628)"').replace(/class="e-legs"/g, 'fill="none" stroke="var(--rb-wing,#5b4628)"')}</symbol>
</defs></svg>`;
const BACK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
const hashOf = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let a = seed || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const n1 = (v) => (Math.round(v * 10) / 10).toString();

// The marbled endpaper, as vectors (no filter: the 「Spanish wave」 of a marbler's comb, each book its own, from its slug):
// bands of colour laid top to bottom, every edge pushed sideways by the same few waves that drift as they go down, a fine
// light vein on some edges, a scatter of drops.
function marbleArt(slug) {
  const R = rng(hashOf(slug)), W = 328, H = 488;
  const cols = ["#1b2742", "#23395b", "#1b2742", "#6e2536", "#c9a75a", "#1b2742", "#2c3a5c", "#efe3c8", "#23395b", "#4a1420", "#1b2742", "#d29f2e", "#8e2a2e", "#2c3a5c"];
  const ph = [R() * 6.3, R() * 6.3], l1 = 120 + R() * 50, l2 = 52 + R() * 16;
  const D = (x, y) => 15 * Math.sin((x / l1) * 6.283 + ph[0] + y / 95) + 5.5 * Math.sin((x / l2) * 6.283 + ph[1] + y / 70);
  const edge = (y0) => { let d = `M-12 ${n1(y0 + D(-12, y0))}`; for (let x = -12; x < W + 12; x += 8) { const xm = x + 4, x1 = x + 8; d += `Q${n1(xm)} ${n1(y0 + D(xm, y0))} ${n1(x1)} ${n1(y0 + D(x1, y0))}`; } return d; };
  let bands = "", veins = "", i = 0;
  for (let y = -40; y < H + 30; i++) {
    const thin = i % 5 === 4, h = thin ? 1.4 + R() * 1.2 : 4 + R() * 12, c = thin ? (R() < .5 ? "#efe3c8" : "#d29f2e") : cols[Math.floor(R() * cols.length)];
    const e = edge(y);
    bands += `<path d="${e}L${W + 12} ${H + 70}L-12 ${H + 70}Z" fill="${c}"/>`;
    if (!thin && R() < .28) veins += `<path d="${e}" fill="none" stroke="${R() < .6 ? "#efe3c8" : "#e9c66c"}" stroke-width=".6" opacity=".7"/>`;
    y += h;
  }
  let drops = "";
  for (let k = 0; k < 46; k++) {
    const x = R() * W, y = R() * H, r = 1.2 + R() * 3.4, dx = D(x, y) * .25;
    drops += `<ellipse cx="${n1(x + dx)}" cy="${n1(y)}" rx="${n1(r * 1.5)}" ry="${n1(r)}" fill="${R() < .5 ? "#efe3c8" : "#c9a75a"}" stroke="#1b2742" stroke-width=".5" opacity=".85"/>`;
  }
  return `<svg class="${B}-marble" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${bands}${veins}${drops}</svg>`;
}

// The cover (the one on the shelf: wine leather, the tooled frame, the robin in its rayed medallion, title, author, years),
// at the book's own size; the gold drawn twice, a dark copy a hair down and right first, for the tooling's depth.
function coverArt(e) {
  const y1 = Number(String(e.done || e.start || "").slice(0, 4)), y0 = Number(String(e.start || "").slice(0, 4)) || y1;
  const n = [...e.title].length || 1, fs = n > 8 ? Math.max(17, Math.floor(236 / n)) : 26;
  const rays = Array.from({ length: 48 }, (_, i) => { const a = (i * Math.PI) / 24; return `<line x1="${n1(Math.cos(a) * 44)}" y1="${n1(Math.sin(a) * 44)}" x2="${n1(Math.cos(a) * 52)}" y2="${n1(Math.sin(a) * 52)}"/>`; }).join("");
  const art = (g, gv, robin) => `<rect x="14" y="14" width="312" height="472" fill="none" stroke="${g}" stroke-width="2.4"/><rect x="22" y="22" width="296" height="456" fill="none" stroke="${g}" stroke-width=".8"/>
    <g fill="${g}">${corners(340, 500, 1.25, g)}</g>
    <g transform="translate(170 200)"><circle r="64" fill="none" stroke="${g}" stroke-width="2.6"/><circle r="57" fill="none" stroke="${g}" stroke-width=".8"/><g stroke="${g}" stroke-width=".8">${rays}</g>
      <use href="#bibliothek-sv-robin" x="-40" y="-25" width="80" height="50" style="${robin}"/></g>
    <text x="170" y="338" text-anchor="middle" font-family="Noto Serif TC,Songti TC,serif" font-weight="700" font-size="${fs}" letter-spacing="4" fill="${gv}">${esc(e.title)}</text>
    <text x="170" y="370" text-anchor="middle" font-family="Noto Serif TC,Songti TC,serif" font-size="14" letter-spacing="3" fill="${gv}">${esc(e.author)}</text>
    <text x="170" y="446" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-size="14" letter-spacing="4" fill="${gv}">${y0 && y0 !== y1 ? `${roman(y0)} · ${roman(y1)}` : y1 ? roman(y1) : ""}</text>`;
  const dk = "rgba(24,2,8,.62)";
  return `<svg viewBox="0 0 340 500" aria-hidden="true"><g transform="translate(.9 1.3)">${art(dk, dk, `--rb-ink:${dk};--rb-breast:${dk};--rb-beak:${dk};--rb-eye:transparent;--rb-wing:${dk}`)}</g>
    ${art("url(#bibliothek-sv-g)", "url(#bibliothek-sv-gv)", "--rb-ink:url(#bibliothek-sv-gv);--rb-breast:#f6d06a;--rb-beak:#fff0bf;--rb-eye:#5c1d2c;--rb-wing:#7a5418")}</svg>`;
}

// The wax seal, as vectors: an uneven pool of wine wax lit from the upper left, the stamped hollow lit the other way,
// the robin standing up in it.
function sealArt(slug) {
  const R = rng(hashOf(slug) ^ 0x5ea1), p = [R() * 6.3, R() * 6.3, R() * 6.3];
  let d = "";
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2, r = 44 + 2.6 * Math.sin(3 * a + p[0]) + 1.6 * Math.sin(7 * a + p[1]) + .9 * Math.sin(13 * a + p[2]);
    d += `${k ? "L" : "M"}${n1(52 + Math.cos(a) * r)} ${n1(52 + Math.sin(a) * r)}`;
  }
  return `<svg class="${B}-seal" viewBox="0 0 104 104" aria-hidden="true"><path d="${d}Z" fill="url(#bibliothek-sv-wax)"/>
    <path d="${d}Z" fill="none" stroke="#3e0a13" stroke-width="1" opacity=".6"/><path d="${d}Z" fill="none" stroke="#ffc9cf" stroke-width="1.1" opacity=".22" transform="translate(-.7 -.8)"/>
    <circle cx="52" cy="52" r="31" fill="url(#bibliothek-sv-waxin)"/><circle cx="52" cy="52" r="31" fill="none" stroke="#3e0a13" stroke-width="1.6"/>
    <path d="M73.9 30.1 A31 31 0 0 1 30.1 73.9" fill="none" stroke="#d4707e" stroke-width="1" opacity=".55"/><circle cx="52" cy="52" r="26" fill="none" stroke="#a23a4b" stroke-width=".7" opacity=".8"/>
    <use href="#bibliothek-sv-robin" x="32.5" y="39.5" width="42" height="26" style="--rb-ink:#3a0812;--rb-breast:#3a0812;--rb-beak:#3a0812;--rb-eye:transparent;--rb-wing:#3a0812" opacity=".5"/>
    <use href="#bibliothek-sv-robin" x="31" y="38" width="42" height="26" style="--rb-ink:#9c3344;--rb-breast:#a63a4b;--rb-beak:#9c3344;--rb-eye:#5e111d;--rb-wing:#b84a5b"/>
    <ellipse cx="34" cy="28" rx="12" ry="7" fill="url(#bibliothek-sv-waxhi)" transform="rotate(-30 34 28)"/></svg>`;
}

// the bookplate (plateSvgArt, its engraving drawn without the ink filter, in this page's gold and robin) and its words
const plateArt = () => plateSvgArt().replace(/ filter="url\(#s-ink\)"/g, "").replace(/url\(#sg\)/g, "url(#bibliothek-sv-g)").replace(/#s-robin/g, "#bibliothek-sv-robin").replace('class="pl-art"', 'preserveAspectRatio="none"');
function bookSlot(e, no, k) {
  const n = Number(e.of) || 0, span = e.start ? days(e.start, e.done) : 0;
  const tally = [n && `${zh(n)}回`, span > 0 && `${zh(span)}個早晨`].filter(Boolean).join("・");
  const len = [...e.title].length || 1, fs = len > 9 ? Math.max(13, Math.floor(186 / (len * 1.13))) : 18;
  const cls = e.shown ? ` ${B}-open ${B}-set` : ` ${B}-fresh`;
  return `<div class="${B}-slot" data-k="${k}" role="group" aria-roledescription="書" aria-label="《${esc(e.title)}》，${esc(volZh(no))}，${esc(e.author)}；藏書票：${esc(dateZh(e.done))}讀畢${tally ? `，${esc(tally)}` : ""}">
    <div class="${B}-bk${cls}"><i class="${B}-bk-sh" aria-hidden="true"></i><i class="${B}-bk-board ${B}-leather" aria-hidden="true"></i><i class="${B}-bk-stack" aria-hidden="true"></i>
      <div class="${B}-ep" aria-hidden="true">${marbleArt(e.slug)}<i class="${B}-warm"></i><i class="${B}-ep-in"></i>
        <div class="${B}-pl"><i class="${B}-warm"></i>${plateArt()}
          <span class="${B}-pl-no">Nº ${String(no).padStart(3, "0")}</span><span class="${B}-pl-ex">Ex Libris</span><span class="${B}-pl-who">知更鳥晨間記事</span>
          <div class="${B}-pl-low"><span class="${B}-pl-title" style="--fs:max(13px, calc(var(--u) * ${fs}))">${esc(e.title)}</span>${e.original ? `<span class="${B}-pl-orig">${esc(e.original)}</span>` : ""}<i class="${B}-pl-rule"></i>
            <span class="${B}-pl-read">讀畢於${esc(dateZh(e.done))}${tally ? `<br>${esc(tally)}` : ""}</span></div></div>
        <i class="${B}-seal-sh"></i>${sealArt(e.slug)}</div>
      <div class="${B}-lid" aria-hidden="true"><div class="${B}-lid-out ${B}-leather">${coverArt(e)}</div><div class="${B}-lid-in ${B}-leather"></div></div></div></div>`;
}

// the book being read, open at the installment read last; its words come in when the article is in (fillReading)
const mkDate = (d) => { const [, m, dd] = String(d).split("-").map(Number); return m && dd ? `<b>${m}</b>月<b>${dd}</b>日` : ""; };
function readingSlot(r, k) {
  const marks = (r.marks || []).slice(-6), n = marks.length;
  const one = (m, j) => {
    const [c0, c1] = MARK_COLOURS[m.i % MARK_COLOURS.length], off = j - (n - 1) / 2, sp = Math.min(54, 300 / Math.max(1, n));
    const x = 193 + off * sp - 20, len = 222 - Math.abs(off) * 14, rot = off * 4.5;
    return `<div class="${B}-mk" style="left:calc(var(--u) * ${n1(x)});height:calc(var(--u) * ${n1(len)});transform:rotate(${n1(rot)}deg);--c0:${c0};--c1:${c1}" role="img" aria-label="${esc(m.part)}，${esc(m.date)} 讀完">
      <i class="${B}-mk-sh"></i><i class="${B}-mk-silk"></i><span class="${B}-mk-edge"></span><span class="${B}-mk-txt"><span>${esc(m.part)}<i>◆</i><small>${mkDate(m.date)}</small></span></span></div>`;
  };
  return `<div class="${B}-slot" data-k="${k}" role="group" aria-roledescription="書" aria-label="《${esc(r.title)}》，正在讀，讀到第 ${r.n} 回，共 ${r.of} 回，${n} 條書籤">
    <div class="${B}-fan">${marks.map(one).join("")}</div>
    <div class="${B}-rd"><i class="${B}-rd-sh" aria-hidden="true"></i><i class="${B}-rd-board ${B}-leather" aria-hidden="true"></i>
      <div class="${B}-rd-pg l"><i class="${B}-warm"></i><span class="${B}-rd-head">《${esc(r.title)}》</span><span class="${B}-rd-fo">${Math.max(1, r.n) * 2}</span></div>
      <div class="${B}-rd-pg r"><i class="${B}-warm"></i><span class="${B}-rd-head">第 ${Math.max(1, r.n)} 回</span><span class="${B}-rd-fo">${Math.max(1, r.n) * 2 + 1}</span></div>
      <i class="${B}-rd-gut" aria-hidden="true"></i>
      <div class="${B}-rd-flow"><p class="${B}-rd-ch"><span>第${esc(zh(r.n || 1))}回</span></p></div>
      <i class="${B}-rd-rib" aria-hidden="true"></i></div>
    <a class="${B}-on ${B}-leather" href="#/serial"><b>接著讀</b><i>Weiterlesen</i></a></div>`;
}
function fillReading(slot, t) {
  const flow = slot?.querySelector(`.${B}-rd-flow`);
  if (!flow || !t || flow.dataset.in) return;
  flow.dataset.in = "1";
  const title = String(t.title || "").replace(/^第 \d+ 回・/, "");
  flow.innerHTML = `<p class="${B}-rd-ch"><span>第${esc(zh(t.n || 1))}回</span>${title ? `<b>${esc(title)}</b>` : ""}</p>${(t.paras || []).slice(0, 14).map((p) => `<p>${esc(p)}</p>`).join("")}`;
}

// ——— #/shelf/<slug>: the books on his shelf, one at a time on the desk ———
// row (app.js): the shelf in its order, oldest first, the one being read last: [{ kind: "book", e, no } | { kind: "reading", e }]
let shelfLive = null; // the page on screen: its root, row, where it is, and the slug a swipe has just put in the address
export function shelfBookView(main, { row, slug, text }) {
  const tmA = performance.now(); globalThis.__efT?.push([tmA, "book>"]);
  const at = Math.max(0, row.findIndex((x) => x.e.slug === slug));
  let L = shelfLive;
  if (L && L.swap === slug && L.root.isConnected && main.contains(L.root)) { // a swipe put this book in the address: the page stays as it is
    if (history.state?.efPrev !== L.efPrev) { try { history.replaceState({ ...(history.state || {}), efPrev: L.efPrev }, ""); } catch { /* ignore */ } } // the replace made a new entry: keep where the first one came from
    L.swap = null; L.row = row; L.text = text; L.at = at;
  } else {
    main.innerHTML = `<div class="${B}-sv" tabindex="-1" aria-label="我的書架，左右滑換一本"><h1 class="${B}-sr">我的書架</h1><p class="${B}-sr" aria-live="polite" data-live></p>${SV_DEFS}
      <i class="${B}-glow" aria-hidden="true"></i><i class="${B}-dim" aria-hidden="true"></i><div class="${B}-stage"></div>
      <a class="sc-back ${B}-back" data-sv-back href="#/shelf" aria-label="返回">${BACK_ICON}</a><span class="${B}-brass" aria-hidden="true"><b></b></span>
      <button class="${B}-sr" type="button" data-sv-turn="-1">上一本</button><button class="${B}-sr" type="button" data-sv-turn="1">下一本</button></div>`;
    L = shelfLive = { root: main.querySelector(`.${B}-sv`), row, text, at, slots: new Map(), swap: null, efPrev: undefined, cer: 0, timers: [], fresh: true };
  }
  const root = L.root, stage = root.querySelector(`.${B}-stage`), plate = root.querySelector(`.${B}-brass b`), live = root.querySelector("[data-live]");
  let W = root.clientWidth || 402;
  const lay = () => {
    const w = root.clientWidth || 402, h = root.clientHeight || 702;
    const s = Math.max(.55, Math.min((w - 16) / 386, (h - 56) / 640, 1.25));
    stage.style.cssText = `--u:${s.toFixed(4)}px;left:${((w - 386 * s) / 2).toFixed(1)}px;top:${Math.max(0, (h - 56 - 640 * s) / 2).toFixed(1)}px`;
    W = w;
  };
  lay();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(lay) : null;
  ro?.observe(root);
  let readText = null;
  const fetchText = () => { if (!readText && L.text) readText = Promise.resolve(L.text()).catch(() => null); return readText || Promise.resolve(null); };
  const make = (k) => {
    const x = L.row[k];
    if (!x) return null;
    let el = L.slots.get(k);
    if (el) return el;
    const t = document.createElement("div");
    t.innerHTML = x.kind === "reading" ? readingSlot(x.e, k) : bookSlot(x.e, x.no, k);
    el = t.firstElementChild; el.style.transform = `translate3d(${k < L.at ? -W : W}px,0,0)`; el.inert = true; el.setAttribute("aria-hidden", "true");
    stage.append(el); L.slots.set(k, el);
    if (x.kind === "reading") fetchText().then((tx) => fillReading(el, tx));
    return el;
  };
  const place = (el, x) => { if (el) el.style.transform = x ? `translate3d(${n1(x)}px,0,0)${Math.abs(x) < W ? ` rotate(${n1((x / W) * 3)}deg)` : ""}` : ""; };
  // at rest on book L.at: its neighbours kept just off the desk's edges, the others let go
  const rest = () => {
    for (const [k, el] of L.slots) {
      if (k < L.at - 1 || k > L.at + 1) { el.remove(); L.slots.delete(k); continue; }
      place(el, (k - L.at) * W);
      const cur = k === L.at; el.inert = !cur; el.setAttribute("aria-hidden", String(!cur));
    }
    const x = L.row[L.at];
    plate.innerHTML = x?.kind === "reading" ? `Lesezeichen<i> · </i>${x.e.n}<i> / </i>${x.e.of}` : x ? `Ex Libris<i> · </i>${roman(x.no)}` : "";
    if (live && x) live.textContent = x.kind === "reading" ? `《${x.e.title}》，正在讀，第 ${L.at + 1} 本，共 ${L.row.length} 本` : `《${x.e.title}》，第 ${L.at + 1} 本，共 ${L.row.length} 本`;
  };
  // ——— the ceremony (the first opening of a book), or just the cover swinging open ———
  const clearCer = () => { L.cer++; L.timers.forEach(clearTimeout); L.timers = []; };
  const later = (fn, ms) => { const tok = L.cer; L.timers.push(setTimeout(() => { if (tok === L.cer && !off) fn(); }, ms)); };
  const open = () => {
    const x = L.row[L.at], el = L.slots.get(L.at), bk = el?.querySelector(`.${B}-bk`);
    if (!x || x.kind !== "book" || !bk || (bk.classList.contains(`${B}-open`) && !bk.classList.contains(`${B}-fresh`))) return;
    clearCer();
    const first = !x.e.shown;
    if (calm()) { bk.classList.remove(`${B}-fresh`); bk.classList.add(`${B}-open`, `${B}-set`); if (first) { markShown(x.e.slug); x.e.shown = true; toast(`《${x.e.title}》收上書架了`); } return; }
    bk.classList.add(first ? `${B}-first` : `${B}-go`);
    void bk.offsetWidth; // the closed state drawn first, so the transitions run
    bk.classList.add(`${B}-open`);
    if (first) {
      later(() => navigator.vibrate?.([10, 40, 26]), 2350);
      later(() => rain(60), 2450);
      later(() => { markShown(x.e.slug); x.e.shown = true; bk.classList.remove(`${B}-fresh`, `${B}-first`); toast(`《${x.e.title}》收上書架了`); }, 3000); // left before the seal came down: the ceremony waits for next time
    }
    later(() => { bk.classList.remove(`${B}-go`); bk.classList.add(`${B}-set`); }, first ? 3100 : 1000);
  };
  // a book left before its ceremony was through stands closed again, the ceremony still to come
  const reset = (k) => {
    const x = L.row[k], bk = L.slots.get(k)?.querySelector(`.${B}-bk`);
    if (!bk || x?.kind !== "book" || x.e.shown) return;
    bk.classList.remove(`${B}-open`, `${B}-set`, `${B}-first`, `${B}-go`); bk.classList.add(`${B}-fresh`);
  };
  let off = false;
  // 掛上時只做桌上這一本：左右兩本（畫面外）等「到了」以後 mountSub 的 prep 再做，手指先拖的話 drag 當場做（12-08 二、1：三本一起在幕下第一次畫，
  // 第一次推近書頁停 80～100 ms）
  make(L.at);
  rest();
  if (L.fresh) { L.fresh = false; const x = L.row[L.at], bk = L.slots.get(L.at)?.querySelector(`.${B}-bk`); if (x?.kind === "book" && x.e.shown && bk && !calm()) bk.classList.remove(`${B}-open`, `${B}-set`); } // from the room: the cover still shut, it swings open once the page has arrived
  let drag = null; // the book being drawn in by the finger
  const stop = mountSub(root, {
    back: "#/shelf",
    pages: {
      n: L.row.length, at: L.at,
      drag(p, to) {
        const cur = L.slots.get(L.at);
        if (to !== L.at) { const el = make(to); if (drag && drag !== el) place(drag, (Number(drag.dataset.k) - L.at) * W); drag = el; place(el, (p + (to - L.at)) * W); }
        place(cur, p * W);
      },
      settle(i, dir, how) {
        const cur = L.slots.get(L.at), nb = dir ? L.slots.get(i) || make(i) : drag, p = how?.p || 0, ms = how?.ms || 0;
        const moves = [[cur, p * W, dir ? -dir * W : 0]];
        if (nb && nb !== cur) moves.push([nb, (Number(nb.dataset.k) - L.at + p) * W, dir ? 0 : (Number(nb.dataset.k) - L.at) * W]);
        drag = null;
        const done = () => {
          if (off) return;
          if (dir) { reset(L.at); L.at = i; clearCer(); }
          rest();
          if (!dir) return;
          for (const k of [L.at - 1, L.at + 1]) make(k);
          rest();
          L.swap = L.row[L.at].e.slug; L.efPrev = history.state?.efPrev;
          location.replace(`#/shelf/${L.swap}`); // the address follows the book, no new history entry
        };
        if (!ms) { moves.forEach(([el, , b]) => place(el, b)); done(); return Promise.resolve(); }
        const an = moves.map(([el, a, b]) => el.animate([{ transform: `translate3d(${n1(a)}px,0,0) rotate(${n1((a / W) * 3)}deg)` }, { transform: `translate3d(${n1(b)}px,0,0) rotate(${n1((b / W) * 3)}deg)` }], { duration: ms, easing: "cubic-bezier(.25,.6,.3,1)", fill: "forwards" }));
        return Promise.all(an.map((a) => a.finished)).then(() => { moves.forEach(([el, , b]) => place(el, b)); an.forEach((a) => a.cancel()); done(); }, () => {});
      },
      prep(i) { make(i); },
    },
    onArrive: open,
    onLeave() { off = true; clearCer(); ro?.disconnect(); if (!L.swap) reset(L.at); },
  });
  globalThis.__efT?.push([performance.now(), `book:${(performance.now() - tmA).toFixed(0)}`]);
  requestAnimationFrame(() => { const b = performance.now(); globalThis.__efT?.push([b, "bookraf1"]); requestAnimationFrame(() => globalThis.__efT?.push([performance.now(), "bookraf2"])); });
  document.fonts?.addEventListener?.("loadingdone", (e) => globalThis.__efT?.push([performance.now(), `fonts ${e.fontfaces?.length}`]), { once: true });
  return stop;
}

// ——— #/marks: 劃線本, the notebook on the standing desk (the room's: dark green boards, cream leaves, red and blue pencil) ———
// marks() (marks.js allMarks), meta(key) → { col, date, title } (app.js: the article's column, day and title), land(id) (app.js
// landMark: the article opened from a line lands on it). The leaves are made by measuring: as many lines as a leaf holds.
const PENCIL_C = ["#a8342c", "#344e8c"]; // the room's notebook: red and blue pencil
// 點一句進文章、再退回劃線本：回到點下去的那一葉（舊的劃線本頁退回時捲動位置也留著；二、1 整合）。只在文章之間走時留著，去別處就清掉——
// 從書牆推近進來照舊攤在目錄那一葉
let nbKeep = null;
if (typeof addEventListener === "function") addEventListener("hashchange", () => { if (nbKeep != null && !/^#\/(a\/|marks\/?$)/.test(location.hash)) nbKeep = null; });
const pencilLine = (c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='4' viewBox='0 0 40 4'><path d='M0 2.3C4 1.6 7 2.9 11 2.2S17 1.4 21 2.5 28 2.9 32 1.9 37 2 40 2.4' fill='none' stroke='${c}' stroke-width='1.2' stroke-linecap='round' opacity='.85'/></svg>`)}")`;
const tick = (c) => `<svg class="${B}-nb-tick" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6.8 C3 8 3.8 9.2 4.6 10.4 C6.4 6.6 8.4 3.6 10.8 1.4" fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const PENCIL_SVG = `<svg class="${B}-pencil" viewBox="0 0 176 12" aria-hidden="true"><defs><linearGradient id="bibliothek-sv-lac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6b52"/><stop offset=".45" stop-color="#1d3a2a"/><stop offset="1" stop-color="#0f2218"/></linearGradient></defs>
  <path d="M8 9.5 L170 9.5 L172 12 L10 12Z" fill="rgba(0,0,0,.4)"/><path d="M0 5 L22 1 L22 9Z" fill="#d6b48a"/><path d="M0 5 L7 3.7 L7 6.3Z" fill="#2a2a2e"/>
  <rect x="22" y="1" width="140" height="8" fill="url(#bibliothek-sv-lac)"/><rect x="22" y="3.4" width="140" height=".8" fill="rgba(255,255,255,.18)"/><rect x="162" y="1" width="12" height="8" fill="#b8954c"/><rect x="165" y="1" width="1" height="8" fill="#7a5a24"/><rect x="169" y="1" width="1" height="8" fill="#7a5a24"/>
  <path d="M60 5.4h44" stroke="#c9a75a" stroke-width=".9" stroke-dasharray="6 2 1.5 2" opacity=".85"/></svg>`;

export function shelfNotebook(main, { marks, meta, land }) {
  main.innerHTML = `<div class="${B}-nb" tabindex="-1" aria-label="劃線本，左右滑翻頁"><h1 class="${B}-sr">劃線本</h1><p class="${B}-sr" aria-live="polite" data-live></p>
    <i class="${B}-glow" aria-hidden="true"></i><i class="${B}-dim" aria-hidden="true"></i>
    <div class="${B}-nb-book"><i class="${B}-nb-rib" aria-hidden="true"></i><i class="${B}-nb-cover" aria-hidden="true"></i><i class="${B}-nb-block" aria-hidden="true"></i><div class="${B}-nb-leaves"></div><div class="${B}-nb-meas" aria-hidden="true"></div></div>${PENCIL_SVG}
    <a class="sc-back ${B}-back" data-sv-back href="#/shelf" aria-label="返回">${BACK_ICON}</a><span class="${B}-brass" aria-hidden="true"><b></b></span>
    <button class="${B}-nb-toc" type="button">目錄</button>
    <button class="${B}-sr" type="button" data-sv-turn="-1">上一頁</button><button class="${B}-sr" type="button" data-sv-turn="1">下一頁</button></div>`;
  const root = main.querySelector(`.${B}-nb`), book = root.querySelector(`.${B}-nb-book`), box = root.querySelector(`.${B}-nb-leaves`), block = root.querySelector(`.${B}-nb-block`);
  const meas = root.querySelector(`.${B}-nb-meas`), pen = root.querySelector(`.${B}-pencil`), plate = root.querySelector(`.${B}-brass b`), live = root.querySelector("[data-live]"), tocBtn = root.querySelector(`.${B}-nb-toc`);
  const probe = document.createElement("i"); probe.style.cssText = "position:absolute;top:0;height:env(safe-area-inset-top);visibility:hidden";
  root.append(probe); const TOP = Math.max(64, probe.offsetHeight + 6); probe.remove();
  const BAR = 56;
  const S = { at: 0, s: 0, leaves: new Map(), off: false, last: null };
  let D = { pages: [{ kind: "toc", rows: [] }], all: [], groups: [] };
  const layout = () => {
    const w = root.clientWidth || 402, h = root.clientHeight || 702;
    const s = Math.max(.5, Math.min((w - 14) / 388, (h - TOP - BAR - 6) / 512, 1.3));
    const x = (w - 388 * s) / 2, y = TOP + Math.max(0, (h - TOP - BAR - 512 * s) / 2);
    book.style.cssText = `--u:${s.toFixed(4)}px;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px`;
    const py = y + 512 * s + 22;
    pen.style.cssText = py + 14 <= h - BAR ? `top:${py.toFixed(1)}px` : "display:none";
    const was = S.s; S.s = s;
    return Math.abs(was - s) > 1e-4;
  };

  // ——— the leaves, by measuring ———
  const headHtml = (g, more) => `<div class="${B}-nb-h"><span class="${B}-nb-k">${esc(g.m.col)}${g.m.date ? `<i>${esc(g.m.date)}</i>` : ""}${more ? "<i>（續）</i>" : ""}</span><a class="${B}-nb-t" href="#/a/${esc(g.key)}">${esc(g.m.title)}</a></div>`;
  const lineHtml = (g, m, long) => `<div class="${B}-nb-q" style="--pencil:${esc(pencilLine(g.c))}">${tick(g.c)}<a class="${B}-nb-s${long ? ` ${B}-long` : ""}" href="#/a/${esc(g.key)}" data-mark="${esc(m.id)}"><span>${esc(m.text)}</span></a><button class="${B}-nb-x" type="button" data-del="${esc(m.id)}" aria-label="移除劃線">✕</button></div>`;
  const tocTop = (n) => `<h2 class="${B}-nb-ttl">劃線本</h2><i class="${B}-nb-de">Anstreichungen</i>`
    + (n ? `<p class="${B}-nb-tally">讀文章時劃下的句子，<b>${n}</b> 處</p><p class="${B}-nb-note">只存在這支手機；點一句就回到它在文章裡的位置。</p><p class="${B}-nb-sec"><span>目錄</span><i>Inhalt</i></p>`
      : `<p class="${B}-nb-empty">還沒有劃線。讀文章時選一段字，按「劃線」，就會收在這裡。</p>`);
  function paginate() {
    const all = marks(), by = new Map();
    for (const m of all) by.set(m.key, [...(by.get(m.key) || []), m]);
    const lastAt = (ms) => ms[ms.length - 1].at || "";
    const groups = [...by].sort(([, a], [, b]) => lastAt(b).localeCompare(lastAt(a))).map(([key, ms], j) => ({ key, ms, m: meta(key), c: PENCIL_C[j % 2], first: 0 }));
    const u = S.s, cap = 422 * u;
    // every piece's height at this size, measured at once
    meas.innerHTML = `<div>${tocTop(all.length)}</div>` + groups.map((g) => headHtml(g, false) + g.ms.map((m) => lineHtml(g, m, false) + lineHtml(g, m, true)).join("")).join("");
    const els = [...meas.children], H = els.map((el) => el.offsetHeight);
    meas.innerHTML = "";
    const pages = [{ kind: "toc", rows: [] }];
    let k = 1, cur = null, used = 0;
    const fresh = () => { cur = { kind: "marks", html: [] }; pages.push(cur); used = 0; };
    for (const g of groups) {
      const hh = H[k++];
      const lines = g.ms.map((m) => { const a = H[k++], b = H[k++]; return { m, h: a + hh > cap ? b : a, long: a + hh > cap }; });
      if (!cur || used + hh + lines[0].h > cap) fresh();
      g.first = pages.length - 1;
      cur.html.push(headHtml(g, false)); used += hh;
      for (const ln of lines) {
        if (used + ln.h > cap) { fresh(); cur.html.push(headHtml(g, true)); used += hh; }
        cur.html.push(lineHtml(g, ln.m, ln.long)); used += ln.h;
      }
    }
    const rowH = 34 * u, fit = Math.max(0, Math.floor((cap - H[0] - 8 * u) / rowH));
    pages[0].top = tocTop(all.length);
    pages[0].rows = groups.slice(0, fit).map((g) => `<button class="${B}-nb-row" type="button" data-go="${g.first}" aria-label="${esc(g.m.col)}，${esc(g.m.title)}，第 ${g.first + 1} 頁"><span>${esc(g.m.col)}</span><b>${esc(g.m.title)}</b><i>${g.first + 1}</i></button>`);
    D = { pages, all, groups };
  }
  const zOf = (k) => 3 * (5000 - k); // the leaf before lies over this one, this one over the next
  const leafHtml = (k, turned) => {
    const p = D.pages[k], body = p.kind === "toc" ? p.top + p.rows.join("") : p.html.join("");
    return `<section class="${B}-lf" data-p="${k}" aria-label="第 ${k + 1} 頁" style="z-index:${zOf(k)}${turned ? ";transform:rotateY(-90deg);opacity:0" : ""}"><div class="${B}-paper"><i class="${B}-warm"></i>
      <header class="${B}-nb-head"><b class="${B}-nb-foil">Anstreichungen</b><i class="${B}-nb-rule"></i></header><div class="${B}-nb-body">${body}</div><span class="${B}-nb-folio" aria-hidden="true">— ${k + 1} —</span></div>
      <i class="${B}-shade" aria-hidden="true"></i><i class="${B}-lfdim" aria-hidden="true"></i></section>`;
  };
  const setAngle = (el, a) => {
    if (!el) return;
    el.style.transform = a > .01 ? `rotateY(${(-a).toFixed(2)}deg)` : "";
    el.style.opacity = a >= 89.9 ? "0" : "";
    const sh = el.querySelector(`.${B}-shade`); if (sh) sh.style.opacity = a > .01 ? (Math.sin((a * Math.PI) / 180) * .8).toFixed(3) : "0";
  };
  const setDim = (el, v) => { const d = el?.querySelector(`.${B}-lfdim`); if (d) d.style.opacity = v > .001 ? Math.min(1, v).toFixed(3) : "0"; };
  const ensure = (k) => {
    if (k < 0 || k >= D.pages.length) return null;
    let el = S.leaves.get(k);
    if (el) return el;
    const t = document.createElement("div"); t.innerHTML = leafHtml(k, k < S.at); el = t.firstElementChild;
    el.inert = true; el.setAttribute("aria-hidden", "true");
    box.append(el); S.leaves.set(k, el);
    return el;
  };
  const rest = () => {
    for (const [k, el] of S.leaves) {
      if (k < S.at - 1 || k > S.at + 1) { el.remove(); S.leaves.delete(k); continue; }
      setAngle(el, k < S.at ? 90 : 0); setDim(el, 0);
      const cur = k === S.at; el.inert = !cur; el.setAttribute("aria-hidden", String(!cur));
    }
    ensure(S.at);
    const onToc = S.at === 0, n = D.all.length;
    tocBtn.hidden = D.pages.length < 2;
    tocBtn.textContent = onToc ? "最新" : "目錄"; tocBtn.setAttribute("aria-label", onToc ? "翻到最新的劃線" : "翻到目錄");
    plate.innerHTML = n ? `Anstreichungen<i> · </i>${n}` : `<span class="${B}-zh">還沒有劃線</span>`;
    if (live) live.textContent = `第 ${S.at + 1} 頁，共 ${D.pages.length} 頁`;
    const after = D.pages.length - 1 - S.at, m = Math.min(4, Math.ceil(after / 6)); // the leaves still to come, as the edge of the block
    block.style.boxShadow = Array.from({ length: m }, (_, j) => `${j + 1}px ${(j + 1) * .6}px 0 ${j % 2 ? "#e6dbc6" : "#cbbd9f"}`).join(",") || "none";
  };
  // all the leaves drawn again (a line taken away, the size changed): the leaf on screen stays where it is, as far as it still exists
  const redraw = () => {
    paginate();
    for (const el of S.leaves.values()) el.remove();
    S.leaves.clear();
    const want = S.at;
    S.at = Math.min(S.at, D.pages.length - 1);
    for (const k of [S.at - 1, S.at, S.at + 1]) ensure(k);
    rest();
    if (want !== S.at) { const k = S.at; S.at = want; stop.go?.(k); } // the leaf it was on is gone: the one before comes back down
  };

  layout(); paginate();
  if (nbKeep != null) { S.at = Math.max(0, Math.min(nbKeep, D.pages.length - 1)); nbKeep = null; } // back from an article opened from a line: the leaf it was on
  for (const k of [S.at - 1, S.at, S.at + 1]) ensure(k);
  rest();

  // ——— turning (the album's way: a leaf turns on its spine, the one under it lit as it is uncovered) ———
  const ease = "cubic-bezier(.25,.6,.3,1)";
  const turnLeaf = (el, under, a0, a1, ms) => new Promise((res) => {
    if (!el) { res(); return; }
    if (!ms) { setAngle(el, a1); setDim(under, 0); res(); return; }
    el.style.opacity = "";
    const N = 8, kf = [], ks = [], kd = [];
    for (let j = 0; j <= N; j++) { const a = a0 + ((a1 - a0) * j) / N; kf.push({ transform: `rotateY(${(-a).toFixed(2)}deg)`, opacity: a >= 89.9 ? 0 : 1 }); ks.push({ opacity: Math.sin((a * Math.PI) / 180) * .8 }); kd.push({ opacity: 1 - a / 90 }); }
    const o = { duration: ms, easing: ease, fill: "both" }, sh = el.querySelector(`.${B}-shade`), dm = under?.querySelector(`.${B}-lfdim`);
    const an = [el.animate(kf, o), sh?.animate(ks, o), dm?.animate(kd, o)].filter(Boolean);
    Promise.all(an.map((x) => x.finished)).then(() => { setAngle(el, a1); setDim(under, 0); an.forEach((x) => x.cancel()); res(); }, () => res());
  });
  const stop = mountSub(root, {
    back: "#/shelf",
    pages: {
      get n() { return D.pages.length; }, at: S.at,
      drag(p, to) {
        S.last = to;
        if (to > S.at) { const el = S.leaves.get(S.at), a = -p * 90; setAngle(el, a); setDim(ensure(to), 1 - a / 90); }
        else if (to < S.at) { const el = ensure(to), a = 90 * (1 - p); el.style.visibility = ""; setAngle(el, a); setDim(S.leaves.get(S.at), 1 - a / 90); }
        else if (p < 0) setAngle(S.leaves.get(S.at), -p * 90); // the last leaf: lifted a little, it falls back
      },
      settle(i, dir, how) {
        const p = how?.p || 0, ms = how?.ms || 0, to = S.last; S.last = null;
        let job;
        if (dir > 0) job = turnLeaf(S.leaves.get(S.at), ensure(i), -p * 90, 90, ms);
        else if (dir < 0) job = turnLeaf(ensure(i), S.leaves.get(S.at), 90 * (1 - p), 0, ms);
        else if (to != null && to > S.at) job = turnLeaf(S.leaves.get(S.at), S.leaves.get(to), -p * 90, 0, ms);
        else if (to != null && to < S.at) job = turnLeaf(S.leaves.get(to), S.leaves.get(S.at), 90 * (1 - p), 90, ms);
        else job = turnLeaf(S.leaves.get(S.at), null, Math.max(0, -p * 90), 0, ms);
        return job.then(() => { if (S.off) return; if (dir) S.at = i; rest(); });
      },
      prep(i) { ensure(i); },
    },
    onLeave() { S.off = true; ro?.disconnect(); nbKeep = /^#\/a\//.test(location.hash) ? S.at : null; },
  });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (!S.off && layout()) redraw(); }) : null;
  ro?.observe(root);
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if (!S.off) redraw(); }, () => {});
  root.addEventListener("click", (e) => {
    const t = e.target;
    const go = t.closest?.("[data-go]");
    if (go) { e.preventDefault(); stop.go(Number(go.dataset.go)); return; }
    if (t.closest?.(`.${B}-nb-toc`)) { e.preventDefault(); stop.go(stop.at() === 0 ? Math.min(1, D.pages.length - 1) : 0); return; }
    const del = t.closest?.("[data-del]");
    // two presses, as in the article (移除劃線 after a tap on the line): one stray tap must not take a sentence kept on this phone alone
    if (del && !del.dataset.sure) { e.preventDefault(); del.dataset.sure = "1"; del.textContent = "移除？"; del.classList.add(`${B}-sure`); setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.textContent = "✕"; del.classList.remove(`${B}-sure`); } }, 3000); return; }
    if (del) { e.preventDefault(); removeMark(del.dataset.del); redraw(); return; }
    const q = t.closest?.("[data-mark]");
    if (q) land?.(q.dataset.mark);
  });
  return stop;
}
