// 夾報: now and then a little thing is tucked into the front page —
// an old tram ticket, a pressed flower, a page of music — between the lead and the second article. A corner of it shows
// above the rule; a tap lifts it to look at, front and back; 放回去 tucks it back deeper, a sliver still showing, there
// for the rest of the day; the next issue (07:30) takes it away. Nothing is kept: no album, no collection.
//
// When: two or three days a week, by the date alone (appears below), the same at every opening; never three days running
// and never more than three days without. Which: the thing that belongs to the day — a feast, the church season the
// masthead names, a word in the day's articles (each thing's own rules in jiabao-data.js) — else any, but not one of the
// last RECENT shown on this phone. The day's thing is fixed at its first drawing (rm.jb), so a late article in the
// afternoon does not swap it.
//
// It lies over the page: drawn in viewFront's first layout (tuckJiabao, right after main.innerHTML), absolutely placed
// with no height, and never inserted or removed later; nothing under it moves (iPhone Safari has no scroll anchoring).
// Its pictures are baked webp files (assets/jb/<key>-f.webp and -b.webp), fetched only on its own day.
// `?jb=<key>` shows that thing today, `?jb=0` none: for checking; neither is remembered.
import { store, esc } from "./util.js";
import { churchSeason, feastOf } from "./feasts.js";
import { JB } from "./jiabao-data.js";

const RECENT = 10; // a thing shown is not shown again for the next ten (about four weeks)
const EPOCH = Date.UTC(2026, 9, 12) / 864e5; // Monday 2026-10-12, week 0 of the schedule
const dayNo = (d) => Date.parse(`${d}T00:00:00Z`) / 864e5;
const dateOf = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
// a number in [0, 1) from a string, the same everywhere and every time
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ——— which things belong to a day ———
// A rule holds when all its fields do: md (MM-DD), feast (feasts.js feastOf key), season (the start of churchSeason,
// as on the masthead), col (a column in the day's issue), words (in a title, dek, topic key or work name of the day's
// articles; `in` narrows them to some columns). Its weight: w, else 5 for a date, 4 for a season, 3 for words, 2 for a column.
const weight = (r) => r.w ?? (r.md || r.feast ? 5 : r.season ? 4 : r.words ? 3 : 2);
const calendarOnly = (r) => Boolean(r.md || r.feast || r.season) && !r.col && !r.words;
function holds(r, date, arts) {
  if (r.md && !r.md.includes(date.slice(5))) return false;
  if (r.feast && !r.feast.includes(feastOf(date)?.key)) return false;
  if (r.season && !r.season.some((s) => churchSeason(date).startsWith(s))) return false;
  if (r.col && !arts.some((a) => r.col.includes(a.c))) return false;
  if (r.words && !arts.some((a) => (!r.in || r.in.includes(a.c)) && r.words.some((w) => a.t.includes(w.toLowerCase())))) return false;
  return true;
}
const score = (o, date, arts) => (o.match || []).reduce((s, r) => (holds(r, date, arts) ? Math.max(s, weight(r)) : s), 0);
// a day with a thing of its own by the calendar (Christmas, Beethoven's birthday…): the schedule prefers it
const specials = new Map();
const special = (date) => {
  if (!specials.has(date)) specials.set(date, JB.some((o) => (o.match || []).some((r) => calendarOnly(r) && weight(r) >= 5 && holds(r, date, []))));
  return specials.get(date);
};

// ——— which days ———
// Week by week from EPOCH: two or three days (45 % three), never three in a row, at most three days without one (the
// last of a week on Thursday or later, so the next week can keep to it), days with a thing of their own first (one
// may turn a week of two into three), a pair of days running seldom; the rest by the hash. Each week follows from the one before, so it is worked out from
// EPOCH up (a few hundred small steps at most, once per session).
const weeks = []; // [{ days: [day numbers], run: days running at its end }]
function week(w) {
  for (let i = weeks.length; i <= w; i++) {
    const prev = weeks[i - 1], last = prev ? prev.days[prev.days.length - 1] : null, run0 = prev ? prev.run : 0;
    const base = EPOCH + i * 7, n = hash(`jb-n-${i}`) < 0.45 ? 3 : 2;
    let best = null, bestScore = -Infinity, loose = null;
    const pick = (s) => {
      const a = s.map((x) => base + x);
      let run = last != null && a[0] - last === 1 ? run0 + 1 : 1, ok = s[s.length - 1] >= 3 && (last == null || a[0] - last <= 4) && run <= 2, ones = run > 1 ? 1 : 0;
      for (let j = 1; j < a.length; j++) {
        const g = a[j] - a[j - 1];
        if (g > 4) ok = false;
        if (g === 1) { run += 1; ones += 1; if (run > 2) ok = false; } else run = 1;
      }
      const sc = a.filter((d) => special(dateOf(d))).length * 10 - (s.length !== n ? 4 : 0) - ones * 3 + hash(`jb-s-${i}-${s.join("")}`) * 5;
      if (!loose) loose = { days: a, run };
      if (ok && sc > bestScore) { best = { days: a, run }; bestScore = sc; }
    };
    for (let x = 0; x < 7; x++) for (let y = x + 1; y < 7; y++) { // the week's own count, or the other one if that takes in a day of its own
      pick([x, y]);
      for (let z = y + 1; z < 7; z++) pick([x, y, z]);
    }
    weeks.push(best || loose);
  }
  return weeks[w];
}
export function appears(date) {
  const d = dayNo(date);
  if (!(d >= EPOCH)) return false;
  return week(Math.floor((d - EPOCH) / 7)).days.includes(d);
}

// ——— which thing ———
const words = (issue) => (issue.articles || []).map((a) => ({ c: a.column, t: [a.title, a.dek, a.topic_key, a.name_zh].filter(Boolean).join(" ").toLowerCase() }));
// one that belongs to the day, the strongest first; else any not shown lately, but not one kept for its own days only
// (only: the Advent sheet, Stille Nacht, the New Year card). One whose own day (a feast, a season) comes within the
// next five weeks is left out either way, even when a word of the day matches it: it waits for its day, or it would
// still count as shown lately then. Ties go by the hash of the day.
export function choose(date, arts, recent = []) {
  const own = (o, d) => (o.match || []).some((r) => calendarOnly(r) && holds(r, d, []));
  const waits = (o) => !own(o, date) && [...Array(35)].some((_, i) => own(o, dateOf(dayNo(date) + i + 1)));
  const fresh = JB.filter((o) => !recent.includes(o.k) && !waits(o)), pool = fresh.length ? fresh : JB;
  const scored = pool.map((o) => [score(o, date, arts), o]), top = Math.max(...scored.map((x) => x[0]));
  let cands = scored.filter((x) => x[0] === top).map((x) => x[1]);
  if (top === 0) {
    const soon = (o) => (o.match || []).some((r) => calendarOnly(r) && [...Array(35)].some((_, i) => holds(r, dateOf(dayNo(date) + i + 1), [])));
    const free = cands.filter((o) => !o.only && !soon(o));
    if (free.length) cands = free;
  }
  return cands.sort((a, b) => hash(date + a.k) - hash(date + b.k))[0];
}
const kept = () => { const s = store.get("jb", {}); return { picks: Array.isArray(s.picks) ? s.picks : [], back: s.back || "" }; };
// the day's thing on this phone, fixed at its first drawing; null on a day without one
export function thingOf(issue, { remember = true } = {}) {
  const q = new URLSearchParams(location.search).get("jb");
  if (q === "0") return null;
  if (q) return JB.find((o) => o.k === q) || null;
  if (!issue?.date || !appears(issue.date)) return null;
  const s = kept(), had = s.picks.find((p) => p[0] === issue.date), old = had && JB.find((o) => o.k === had[1]);
  if (old) return old;
  const recent = s.picks.filter((p) => p[0] < issue.date).slice(-RECENT).map((p) => p[1]);
  const o = choose(issue.date, words(issue), recent);
  if (o && remember) store.set("jb", { ...s, picks: [...s.picks.filter((p) => p[0] !== issue.date), [issue.date, o.k]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-40) });
  return o;
}

// ——— on the page ———
const pic = (o, f) => `assets/jb/${o.k}-${f}.webp?v=${o.v}`;
let io = null, lifted = null, today = null; // today: { o, date, remember }
const boxOf = () => document.querySelector("#main .jb-a");
// After main.innerHTML of the latest issue's front page: the day's thing goes in after the lead, out of the flow.
export function tuckJiabao(main, issue, { preview = false } = {}) {
  io?.disconnect(); io = null; today = null;
  // the lead first: a morning with only the serial in (no lead yet) draws nothing and fixes nothing, so the day's
  // thing is chosen once the day's paper is in
  const lead = main.querySelector(":scope > .wrap > .lead");
  const o = lead && thingOf(issue, { remember: !preview });
  if (!o) return;
  today = { o, date: issue.date, remember: !preview && !new URLSearchParams(location.search).get("jb") };
  const back = today.remember && kept().back === issue.date;
  const p = o.peek || {}, W = p.w || 150, R = (p.r ?? -14) * Math.PI / 180, H = W * o.h / o.w;
  // how high its top corner stands over its foot once turned (turned about 70% along the foot): it is set that much
  // lower, so every thing, flat or tall, shows the same small corner
  // (up: a thing whose top is not a corner — the round record — stands that much higher, or only a sliver of it would show)
  const rise = Math.max(...[-0.7 * W, 0.3 * W].map((dx) => H * Math.cos(R) - dx * Math.sin(R))) - (p.up || 0);
  lead.insertAdjacentHTML("afterend", `<div class="jb-a${back ? " after" : " hid"}${lifted ? " away" : ""}" style="position:absolute;height:0"><div class="clip">
    <button type="button" class="jb-piece" aria-label="夾在報紙裡的${esc(o.zh)}，點一下拿起來看" style="--pw:${W}px;--pr:${p.r ?? -14}deg;--pa:${p.ra ?? -10}deg;--rise:${rise.toFixed(1)}px">
    <img class="jb-img" src="${pic(o, "f")}" alt="" width="${o.w}" height="${o.h}" decoding="async"></button></div><i class="slit" aria-hidden="true"></i></div>`);
  const box = lead.nextElementSibling;
  box.querySelector("img").addEventListener("error", () => { box.hidden = true; }, { once: true }); // offline and not kept: nothing rather than a broken corner
  box.querySelector(".jb-piece").addEventListener("click", () => lift(box));
  fit(box);
  // it slides out of the gap the first time the gap comes into view (at once, without the slide, when motion is reduced)
  if (!back && "IntersectionObserver" in window) {
    io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect(); io = null;
      fit(box); // again, with the fonts in
      setTimeout(() => box.classList.remove("hid"), 350);
      new Image().src = pic(o, "b"); // the back is fetched now, so the turn does not wait for it
    }, { threshold: 1 });
    io.observe(box.querySelector(".clip"));
  } else if (!back) box.classList.remove("hid");
}

// The strip above the rule the corner may use (--room): it never reaches the summary's last line, nor the
// 「全文約 N 分鐘」 line when that line's words run under the corner. Only read, never moving anything; measured in the
// lead's own box (offsets), so the front page's entrance animations, which move the cards about, do not fool it.
function fit(box) {
  // the lead by name, not as the box's neighbour: 報上的貓 (cat.js) puts its own box right after the card it sleeps on
  const lead = box.parentElement?.querySelector(":scope > .lead"), meta = lead?.querySelector(":scope > .meta-s"), clip = box.querySelector(".clip");
  if (!meta || meta.offsetParent !== lead) return;
  const prev = meta.previousElementSibling;
  let top = prev ? prev.offsetTop + prev.offsetHeight : lead.offsetHeight - 64;
  const words = document.createRange(); words.selectNodeContents(meta);
  const w = words.getBoundingClientRect(), m = meta.getBoundingClientRect(), k = m.width ? meta.offsetWidth / m.width : 1;
  const right = meta.offsetLeft + (w.right - m.left) * k, corner = box.offsetLeft - lead.offsetLeft + clip.offsetLeft + clip.offsetWidth - 30 - box.querySelector(".jb-piece").offsetWidth - 10;
  if (w.width && right > corner) top = Math.max(top, meta.offsetTop + meta.offsetHeight);
  box.style.setProperty("--room", `${Math.round(Math.max(16, Math.min(64, lead.offsetHeight - top - 3)))}px`);
}

// ——— lifted ———
function lift(box) {
  if (lifted || !today) return;
  // from the corner that shows (the piece cut by the strip), not the whole piece, most of it under the next card
  const { o } = today, pr = box.querySelector(".jb-piece").getBoundingClientRect(), cr = box.querySelector(".clip").getBoundingClientRect();
  const fl = Math.max(pr.left, cr.left), ft = Math.max(pr.top, cr.top);
  const from = { left: fl, top: ft, width: Math.max(1, Math.min(pr.right, cr.right) - fl), height: Math.max(1, Math.min(pr.bottom, cr.bottom) - ft) };
  const nav = document.querySelector(".nav")?.getBoundingClientRect().height || 58, ar = o.w / o.h;
  const w = Math.min(innerWidth * 0.86, 360, (innerHeight - nav) * 0.56 * ar);
  const L = document.createElement("div");
  L.className = "jb-lift"; L.setAttribute("role", "dialog"); L.setAttribute("aria-modal", "true"); L.setAttribute("aria-label", o.zh);
  L.innerHTML = `<div class="veil"></div><figure class="stage"><div class="turn" style="--w:${w.toFixed(1)}px;--ar:${ar.toFixed(4)}">
    <div class="jb-face f"><img class="jb-img" src="${pic(o, "f")}" alt="${esc(o.zh)}，正面" width="${o.w}" height="${o.h}"></div>
    <div class="jb-face b"><img class="jb-img" src="${pic(o, "b")}" alt="${esc(o.zh)}，背面" width="${o.w}" height="${o.h}"></div></div>
    <figcaption><b>${esc(o.zh)}</b><i>${esc([o.de, o.year].filter(Boolean).join(" · "))}</i></figcaption>
    <div class="btns"><button type="button" class="btn" data-flip>翻到背面</button><button type="button" class="btn gold" data-put>放回去</button></div></figure>`;
  document.body.append(L);
  lifted = { L, html: document.documentElement.style.overflow, date: today.date, remember: today.remember };
  document.documentElement.style.overflow = "hidden";
  box.classList.add("away");
  const turn = L.querySelector(".turn"), to = turn.getBoundingClientRect(), backImg = L.querySelector(".jb-face.b img");
  // it grows out of the corner that showed in the paper, the dark comes up behind it
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && to.width) {
    // turned and scaled about the thing's own middle (not the stage's, which takes in the caption and buttons), so its
    // first frame lies right over the corner
    const stage = L.querySelector(".stage"), sr = stage.getBoundingClientRect();
    stage.style.transformOrigin = `${(to.left + to.width / 2 - sr.left).toFixed(1)}px ${(to.top + to.height / 2 - sr.top).toFixed(1)}px`;
    stage.animate([{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width}) rotate(-12deg)`, opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
    L.querySelector(".veil").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
  }
  const ready = backImg.decode ? backImg.decode().catch(() => {}) : Promise.resolve();
  const flip = L.querySelector("[data-flip]");
  flip.onclick = () => ready.then(() => { const on = L.classList.toggle("flipped"); flip.textContent = on ? "翻回正面" : "翻到背面"; });
  L.querySelector("[data-put]").onclick = putBack;
  L.querySelector(".veil").onclick = putBack;
  L.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false }); // the page behind does not scroll under it
  addEventListener("keydown", onKey);
  addEventListener("hashchange", putBack);
  L.querySelector("[data-put]").focus({ preventScroll: true });
}
const onKey = (e) => { if (e.key === "Escape") putBack(); };
// back into the paper, deeper: a sliver still shows, and it can be taken out again until the next issue
export function putBack() {
  if (!lifted) return;
  const { L, html, date, remember } = lifted;
  lifted = null;
  removeEventListener("keydown", onKey); removeEventListener("hashchange", putBack);
  document.documentElement.style.overflow = html;
  const box = today?.date === date ? boxOf() : null; // (a new issue drawn meanwhile has its own thing, or none)
  if (box) { box.classList.remove("away", "hid"); box.classList.add("after"); }
  if (remember) store.set("jb", { ...kept(), back: date });
  const gone = () => { L.remove(); box?.querySelector(".jb-piece")?.focus({ preventScroll: true }); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !L.animate) { gone(); return; }
  L.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished.then(gone, gone);
}
export const liftJiabao = () => { const b = boxOf(); if (b) lift(b); }; // for checking (the harness)
