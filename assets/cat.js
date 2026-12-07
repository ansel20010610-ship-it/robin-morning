// 報上的貓: now and then a cat lies asleep on one of the latest issue's front-page article cards; touched, it stretches,
// walks off to the right and is gone for the day. Chosen 2026-12-07 from the sample sheet (修改包/報上的貓_1207): 甲, the
// copperplate engraving — fine hatching built up into light and shade, an ink outline, whiskers. It is drawn in the
// theme's own --paper and --ink, so at night it is light lines on the dark paper with nothing here knowing the hour.
// Not the yard's neighbour cat (nest.js): another cat, and nothing here is shared with the yard.
//
// When: every few days, at random — a chain of days from EPOCH, each cat day naming the next one two, three or four days
// on by a hash of its own date (about two or three a week, never two days running). The issue's date alone says it, so it
// is the same however often the page is opened that day.
// Where: any article card on the page (the lead, the cards, 副刊, the serial, 遠方有動靜), by a hash of the date and the
// card's link. The pick is kept with the date (rm.cat) once the paper is in, so a card added in the afternoon does not
// move the cat.
// Touched: gone until the next cat day — written at the touch (rm.cat.gone), so a redraw mid-walk (refreshFront) does not
// lay it down again. Under reduced motion it neither stretches nor walks: it fades.
// Layout: the cat lies in a zero-height box set right after its card (.cat-at, style.css): over the card, outside its
// link, drawn in the same pass as the page. No card or box changes size, and the box's clip ends at the screen's edge, so
// walking off never widens the page. Only the cat's body takes a touch; anywhere else on the card opens the article.
import { store } from "./util.js";
import { calm } from "./motion.js";

// ——— when ———
const EPOCH = "2026-12-01"; // the chain's first link, itself a cat day
const DAY = 864e5;
const dayNo = (date) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);
const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
// a string to a fraction in [0, 1): FNV-1a, then murmur3's finaliser to spread it
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function catDay(date) {
  const want = dayNo(date);
  if (!Number.isFinite(want)) return false;
  let n = dayNo(EPOCH);
  while (n < want) n += 2 + Math.floor(hash(`cat|${isoOf(n)}`) * 3);
  return n === want;
}

// ——— the drawing (the sample's 甲, as chosen; parts back to front, closed paths, each with a hatch tone) ———
// tone: [from, width, cross] — the hatching starts at `from` of the part's height (0 top, 1 bottom), its lines thicken
// to `width` towards the shadow, and are crossed below `cross`.
const r2 = (n) => Math.round(n * 100) / 100;
// a cat's head seen from the front: rounded crown, a ruff at the cheeks, a soft chin
function headD(cx, cy, rx, ry) {
  const P = (u, v) => `${r2(cx + rx * u)},${r2(cy + ry * v)}`;
  return `M${P(-.96, .05)} C${P(-1.02, -.7)} ${P(-.5, -1)} ${P(0, -1)} C${P(.5, -1)} ${P(1.02, -.7)} ${P(.96, .05)} C${P(1.1, .3)} ${P(1.02, .55)} ${P(.82, .62)} C${P(.6, .95)} ${P(.25, 1)} ${P(0, 1)} C${P(-.25, 1)} ${P(-.6, .95)} ${P(-.82, .62)} C${P(-1.02, .55)} ${P(-1.1, .3)} ${P(-.96, .05)} Z`;
}
function earsD(cx, cy, rx, ry) {
  const P = (u, v) => `${r2(cx + rx * u)},${r2(cy + ry * v)}`;
  return [`M${P(-.92, -.3)} Q${P(-.98, -1.05)} ${P(-.68, -1.62)} Q${P(-.34, -1.34)} ${P(-.06, -.94)} Z`, `M${P(.92, -.3)} Q${P(.98, -1.05)} ${P(.68, -1.62)} Q${P(.34, -1.34)} ${P(.06, -.94)} Z`];
}
function face(cx, cy, rx, ry, open) {
  const P = (u, v) => `${r2(cx + rx * u)},${r2(cy + ry * v)}`;
  return {
    eyes: open ? { open: [[r2(cx - rx * .4), r2(cy + ry * .02)], [r2(cx + rx * .4), r2(cy + ry * .02)]], r: rx * .19 }
      : { shut: [`M${P(-.64, .04)} Q${P(-.42, .17)} ${P(-.16, .13)}`, `M${P(.64, .04)} Q${P(.42, .17)} ${P(.16, .13)}`] },
    nose: `M${P(-.1, .36)} L${P(.1, .36)} L${P(0, .48)} Z`,
    mouth: `M${P(0, .48)} L${P(0, .56)} M${P(-.17, .62)} Q${P(-.07, .66)} ${P(0, .56)} Q${P(.07, .66)} ${P(.17, .62)}`,
    whiskers: [`M${P(-.3, .5)} L${P(-1.38, .36)}`, `M${P(-.3, .58)} L${P(-1.32, .68)}`, `M${P(.3, .5)} L${P(1.38, .36)}`, `M${P(.3, .58)} L${P(1.32, .68)}`],
  };
}
// a head side on, facing right (local units round its middle), moved, turned (degrees, + = nose down) and scaled
const PROFILE = {
  head: "M-11,-3.5 C-9,-7.5 -5,-8.9 -1,-8.9 C4,-8.9 7.6,-6.5 9.6,-2.5 C10.8,-.9 12.2,.1 12.4,1.7 C12.6,3.1 11.6,3.9 10.4,4.1 C9,5.5 7.4,6.9 5,7.9 C2,9.1 -2,9.7 -6,9.1 C-9.5,8.5 -12,5.5 -12.4,1.9 C-12.6,-.1 -12,-1.9 -11,-3.5 Z",
  farEar: "M.2,-7.8 Q2.4,-12.4 4.4,-15.6 Q6,-11.8 7,-6.4 Z",
  nearEar: "M-8.4,-5.8 Q-6.8,-11.4 -5.2,-15.2 Q-2.2,-11.8 .4,-8.4 Z",
  nose: "M11.3,.5 L12.7,1.1 L11.6,2.3 Z",
  mouth: "M10.4,4.1 Q8.6,4.9 7,4.5",
  shut: "M2.2,-1.4 Q4.4,-.4 6.6,-1.6",
  whiskers: ["M8.6,3 L21,1.2", "M8.6,4 L20.6,5.4", "M8.2,3.6 L18.6,8.4"],
  eye: [4.5, -1.8],
};
function tf(d, cx, cy, rot = 0, k = 1) {
  const a = rot * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  return d.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/g, (_, x, y) => { x = +x * k; y = +y * k; return `${r2(cx + x * c - y * sn)},${r2(cy + x * sn + y * c)}`; });
}
function cat(o) {
  if (o.profile) {
    const [cx, cy, rot = 0, k = 1] = o.profile, T = (d) => tf(d, cx, cy, rot, k), [ex, ey] = T(`${PROFILE.eye[0]},${PROFILE.eye[1]}`).split(",").map(Number);
    const parts = [...o.back, { d: T(PROFILE.farEar), tone: [.2, .7, 1] }, { d: T(PROFILE.nearEar), tone: [.3, .6, 1] }, { d: T(PROFILE.head), tone: [.5, .55, 1], head: true }, ...(o.front || [])];
    return { ...o, parts, eyes: o.open ? { open: [[ex, ey]], r: 2 * k, rot: rot - 12 } : { shut: [T(PROFILE.shut)] }, nose: T(PROFILE.nose), mouth: T(PROFILE.mouth), whiskers: PROFILE.whiskers.map(T) };
  }
  const [cx, cy, rx, ry] = o.head, [eL, eR] = earsD(cx, cy, rx, ry);
  const parts = [...o.back, { d: eL, tone: [.3, .6, 1] }, { d: eR, tone: [.3, .6, 1] }, { d: headD(cx, cy, rx, ry), tone: [.52, .5, 1], head: true }, ...(o.front || [])];
  return { ...o, parts, ...face(cx, cy, rx, ry, o.open) };
}
// `boxes`: each part's bounding box [x, y, width, height] in the order of `parts`, as WebKit's getBBox gives it (measured
// once from the sample, so the hatching lies exactly as on the sheet that was chosen). A changed path needs its box again.
const POSE = {
  // curled up, the chin on the tail, facing out
  sleep: cat({
    w: 110, h: 52, floor: 51.5, head: [88.5, 39.5, 12.5, 10.5],
    back: [
      { d: "M14,51.5 C5,49 5,34 18,26 C30,18.5 52,17 66,22 C76,25.5 82,33 83,42 L83,51.5 Z", tone: [.24, .72, .62] },
      { d: "M102.5,49.8 A5.5,1.9 0 1 1 91.5,49.8 A5.5,1.9 0 1 1 102.5,49.8 Z", tone: [.4, .45, 1] },
    ],
    front: [{ d: "M12.5,43 C11,49.5 18,51.5 30,51.5 L82,51.5 C87,51.5 91,50.8 93,49.4 C94,48.6 93.4,47.2 92,47.4 C88,48 84,48.2 80,48.2 L32,48 C22,47.9 17,46 16,40.5 Z", tone: [0, .55, 1] }],
    inner: ["M24,49 C20,40 25,31 36,30 C45,29 51,34 52,41"],
  }),
  // the long stretch: forelegs out along the rule, the rump up
  stretch: cat({
    w: 146, h: 60, floor: 59.5, profile: [112.5, 47.6, 16],
    back: [
      { d: "M24,18 C17,15 13,10 12.5,4 C12.3,1.8 14.8,1.2 15.6,3.4 C16.6,8.4 20.5,12 27,14 Z", tone: [.1, .6, 1] },
      { d: "M30,26 C27.5,37 25,48 23.5,56 C23,58.5 24.3,59.5 26.6,59.5 L32,59.5 C32.6,58 31.6,57 30.2,56.8 C32,48 35,38 38,30 Z", tone: [0, .8, .3] },
      { d: "M90,46 C102,51 114,54 126,55.4 C130.5,55.9 131.8,58.6 128.5,59 L106,59 C98,57.6 92,55.6 86,52.6 Z", tone: [0, .8, .3] },
      { d: "M25,28 C26,40 29,50 30.6,56.4 C31,58.8 32.8,59.5 35.2,59.5 L41.5,59.5 C42,58 40.8,57 39.3,56.8 C38.5,48 38.5,38 40,30 Z", tone: [.2, .6, .8] },
      { d: "M17,21 C18,12 30,9 40,14 C52,21 70,31 87,36 C95,38.5 99,46 95,52 C91,57 82,56 72,52.5 C60,48.4 50,43 42,41 C34,39.4 27,37.5 22,33 C18.5,29.5 16.6,25.5 17,21 Z", tone: [.3, .72, .66] },
    ],
    front: [{ d: "M88,50 C102,56.2 118,57.8 134,57.9 C139,58 140,59.5 136.5,59.6 L104,59.6 C96,59.2 89,58 83,55.6 Z", tone: [.2, .55, 1] }],
    inner: ["M40,31 C42,24 38,18 31,18", "M88,40 C84,45 84,51 87,55"],
  }),
  // walking off, the tail up
  walk: cat({
    w: 128, h: 64, floor: 63.6, profile: [101, 19.8, 0], open: true,
    // the legs: [part, hip x, hip y, paw ahead (+) or behind (−) the hip as drawn, the other leg of its pair]
    gait: [[1, 40.2, 37.5, 5, 3], [2, 84.2, 38, -4.5, 4], [3, 32, 37.5, -7.7, 1], [4, 91, 36.5, 6, 2]],
    back: [
      { d: "M23,29 C13,26.5 8,18 9,8 C9.3,4.6 12.5,3.5 14.4,5.8 C14.2,7.5 12.9,8 12.9,10 C13.4,17 18,22.5 26,25 Z", tone: [.1, .6, 1] },
      { d: "M35,38 C35.4,45 36.6,50 39.6,53.6 C40.8,55.4 41,58.4 41.4,61 C41.6,62.8 42.8,63.4 45,63.4 L50.2,63.4 C50.8,62 49.8,61 48.2,60.8 C47.6,58 47.2,55 46.6,52.6 C45.4,47.6 45,43 45.4,37 Z", tone: [0, .8, .3] },
      { d: "M80,38 C79.2,46 77.6,53.5 76.2,60 C75.7,62.6 77.2,63.4 79.6,63.4 L84.4,63.4 C85,62 84,61 82.6,60.8 C84.4,53.5 86.4,46 88.4,38 Z", tone: [0, .8, .3] },
      { d: "M27,36 C27,44 25.5,50 22.8,53.6 C21.6,55.6 21.4,58.6 20.4,61 C19.8,62.8 20.6,63.6 22.6,63.6 L28,63.6 C28.6,62.2 27.6,61.2 26,61 C26.6,58.6 27.4,56 28.8,54 C32.4,49 35.6,44.6 37,39 Z", tone: [.2, .6, .8] },
      { d: "M86,37 C88.6,45.6 91,53.6 93,60.2 C93.6,62.6 95.2,63.6 97.8,63.6 L103,63.6 C103.6,62 102.6,61 101,60.8 C99,53 97.6,45 96,36 Z", tone: [.2, .6, .8] },
      { d: "M20,31 C19.5,22.5 26,18.2 36,18.6 C46,19 52,21.8 60,22 C68,22.2 76,19.4 84,19.8 C94,20.4 99.5,28 97.5,36 C96,42.5 90,46.6 82,47 C74,47.4 67,44.6 59,43.2 C51,42.2 45,44 38.5,45.4 C28,47.6 20.5,41.5 20,31 Z", tone: [.34, .72, .7] },
    ],
    inner: ["M28,44 C26,35 31,28 40,28.5", "M86,43 C83,37 85,30 91,28"],
  }),
};
const BOXES = {
  sleep: [[7.6814374923706055, 19.086286544799805, 75.31856536865234, 32.41371154785156], [91.5, 47.89999771118164, 11, 3.799999237060547], [76.87499237060547, 22.489999771118164, 10.875007629394531, 13.85999870300293], [89.25, 22.489999771118164, 10.874992370605469, 13.85999870300293], [75.61937713623047, 29, 25.761253356933594, 21], [12.298996925354004, 40.5, 81.19757080078125, 11]],
  stretch: [[12.488655090332031, 2.019688367843628, 14.511344909667969, 15.980311393737793], [23.393583297729492, 26, 14.606416702270508, 33.5], [86, 46, 44.34611511230469, 13], [25, 28, 16.61520767211914, 31.5], [16.947357177734375, 11.591330528259277, 79.62186431884766, 43.848915100097656], [114.83999633789062, 33.81999969482422, 6.4253997802734375, 9.560001373291016], [106.0199966430664, 31.559999465942383, 9.180000305175781, 8.149999618530273], [99.93095397949219, 38.17988586425781, 24.056129455566406, 18.483135223388672], [83, 50, 55.57206726074219, 9.599998474121094]],
  walk: [[8.874415397644043, 4.586590766906738, 17.12558364868164, 24.413410186767578], [35, 37, 15.375999450683594, 26.400001525878906], [76.1039810180664, 38, 12.2960205078125, 25.400001525878906], [20.205127716064453, 36, 16.794872283935547, 27.599998474121094], [86, 36, 17.176002502441406, 27.599998474121094], [19.973052978515625, 18.574430465698242, 77.93435668945312, 28.464277267456055], [101.19999694824219, 4.199999809265137, 6.8000030517578125, 9.199999809265137], [92.5999984741211, 4.599999904632568, 8.800003051757812, 9.399999618530273], [88.56168365478516, 10.899999618530273, 24.863929748535156, 18.235383987426758]],
};

// The engraving's hatching for one part: bowed parallel lines, their weight growing towards the shadow (light from the
// upper left), crossed in the deepest part. Laid out on the part's box, clipped to the part.
const f1 = r2;
function hatch(tone, [x, y, w, h], head) {
  const [from, wmax, cross] = tone, step = 1.45, out = [];
  const tilt = head ? -.06 : -.1, bow = Math.min(h * .2, 5);
  for (let yy = y - w * .2; yy < y + h + w * .2; yy += step) {
    const mid = yy + w * tilt * .5, rel = (mid - y) / h;
    if (rel < from) continue;
    const t = Math.min(1, (rel - from) / Math.max(.001, 1 - from)), sw = .16 + (wmax - .16) * Math.pow(t, .8);
    out.push(`<path d="M${f1(x - 2)},${f1(yy)} Q${f1(x + w / 2)},${f1(yy + w * tilt * .5 - bow)} ${f1(x + w + 2)},${f1(yy + w * tilt)}" stroke-width="${f1(sw)}"/>`);
  }
  if (cross < 1) for (let xx = x - h; xx < x + w + h; xx += step * 1.25) {
    out.push(`<path d="M${f1(xx)},${f1(y + h * cross)} L${f1(xx + h * .7)},${f1(y + h + 1)}" stroke-width=".32"/>`);
  }
  return out.join("");
}
function eyesHtml(p) {
  if (p.eyes.shut) return p.eyes.shut.map((e) => `<path class="c-eye" d="${e}"/>`).join("");
  const r = p.eyes.r, rot = p.eyes.rot || 0;
  return p.eyes.open.map(([x, y]) => `<g transform="rotate(${rot} ${x} ${y})"><ellipse class="c-iris" cx="${x}" cy="${y}" rx="${r2(r)}" ry="${r2(r * .74)}"/><ellipse class="c-slit" cx="${x}" cy="${y}" rx="${r2(r * .3)}" ry="${r2(r * .66)}"/><circle class="c-hi" cx="${r2(x + r * .32)}" cy="${r2(y - r * .28)}" r="${r2(r * .2)}"/></g>`).join("");
}
// Walking, the legs take four steps in turn (style.css .c-step), the diagonal pairs alternating: the stride as drawn; the
// legs passing under the body, those coming forward lifted a little; the stride the other way, each leg at its pair's hip
// (the near leg ahead where the far one was); passing again. Each step's leg is the drawn one moved along under the body
// and sheared about its hip, hatching and all, so the paws stay on the rule. STEP: [share of the way to the pair's hip;
// lean of a leg behind as drawn, of a leg ahead (px; null: the drawn lean turned the other way); lift behind, ahead].
const STEP = [null, [.5, 1.5, -1, 1.5, 0], [1, null, null, 0, 0], [.5, -1, 1.5, 0, 1.5]];
function legStep(p, s, [, hx, hy, o, mate]) {
  if (!s) return "";
  const [h, lb, la, ub, ua] = STEP[s], back = o < 0, lean = (back ? lb : la) ?? -.85 * o;
  const dx = h * (p.gait.find((g) => g[0] === mate)[1] - hx), k = Math.round((lean - o) / (p.floor - hy) * 1e4) / 1e4;
  return ` transform="matrix(1 0 ${k} 1 ${r2(dx - k * hy)} ${-(back ? ub : ua)})"`;
}
// One pose's drawing, made once. Its clip ids are the pose's own: one cat at a time is on the page, and its two drawings
// at a change of pose are two different poses.
const drawn = {};
function svg(pose) {
  if (drawn[pose]) return drawn[pose];
  const p = POSE[pose], id = `rmcat-${pose}`, gait = p.gait || [];
  const part = (q, i, cid = `${id}-${i}`) => `<g class="c-part"><path class="c-fill" d="${q.d}"/><clipPath id="${cid}"><path d="${q.d}"/></clipPath><g class="c-hatch" clip-path="url(#${cid})">${hatch(q.tone, BOXES[pose][i], q.head)}</g><path class="c-line" d="${q.d}"/></g>`;
  const steps = () => STEP.map((_, s) => `<g class="c-step s${s}">${gait.map((g) => `<g${legStep(p, s, g)}>${part(p.parts[g[0]], g[0], s ? `${id}-${g[0]}-${s}` : undefined)}</g>`).join("")}</g>`).join("");
  const body = p.parts.map((q, i) => (!gait.some((g) => g[0] === i) ? part(q, i) : i === gait[0][0] ? steps() : "")).join("")
    + p.inner.map((d) => `<path class="c-inner" d="${d}"/>`).join("")
    + eyesHtml(p) + `<path class="c-nose" d="${p.nose}"/><path class="c-mouth" d="${p.mouth}"/>` + p.whiskers.map((d) => `<path class="c-wh" d="${d}"/>`).join("");
  return (drawn[pose] = `<svg viewBox="0 0 ${p.w} ${p.h}" width="${p.w}" height="${p.h}" aria-hidden="true">${body}</svg>`);
}

// ——— on the page ———
// The article cards of the front page: the lead, the cards under it and under 遠方有動靜, the serial's, and 副刊's.
const CARDS = ":scope > .wrap > a.lead, :scope > .wrap > a.item, :scope > .wrap > .feuilleton > a.item";
const href = (a) => a.getAttribute("href");

// viewFront, the latest issue only, after the page is drawn (the same pass, before the first frame): lay the cat down if
// `date` is a cat day and it has not been sent off yet.
export function napCat(main, date) {
  if (!catDay(date)) return;
  const kept = store.get("cat", null), mine = kept?.d === date ? kept : null;
  if (mine?.gone) return;
  // on a 夾報 day (jiabao.js, drawn just before) the lead's foot is where the thing's corner shows: the cat lies elsewhere
  const tucked = main.querySelector(":scope > .wrap > .jb-a");
  const cards = [...main.querySelectorAll(CARDS)].filter((a) => href(a)?.startsWith("#/a/") && !(tucked && a.matches(".lead")));
  if (!cards.length) return;
  let card = mine && cards.find((a) => href(a) === mine.h);
  if (!card) {
    const score = (a) => hash(`cat|${date}|${href(a)}`);
    card = cards.reduce((b, a) => (score(a) < score(b) ? a : b));
    // kept once the day's paper is in (its lead card), not on a morning with only the serial written ahead
    if (main.querySelector(":scope > .wrap > a.lead")) store.set("cat", { d: date, h: href(card) });
  }
  const at = document.createElement("div");
  at.className = "cat-at";
  at.setAttribute("aria-hidden", "true");
  at.innerHTML = `<div class="cat-clip"><div class="cat pose-sleep">${svg("sleep")}</div></div>`;
  card.after(at);
  at.addEventListener("click", (e) => { if (e.target.closest(".cat")) wake(at, date, href(card)); });
}

// The touch: up into the long stretch, then off to the right and out of the page. Timers, not transitionend: an app sent
// to the background mid-walk may never finish the animation, and the box must still go.
function wake(at, date, h) {
  if (at.dataset.up) return;
  at.dataset.up = "1";
  store.set("cat", { d: date, h, gone: true });
  const clip = at.firstElementChild, later = (ms, f) => setTimeout(() => { if (at.isConnected) f(); }, ms);
  if (calm()) { clip.firstElementChild.classList.add("down"); later(400, () => at.remove()); return; }
  const turn = (was, pose, cls) => { // the next pose comes up over the last one, which fades
    const c = document.createElement("div");
    c.className = `cat pose-${pose} ${cls}`;
    c.innerHTML = svg(pose);
    clip.append(c);
    was.classList.add("down");
    later(350, () => was.remove());
    return c;
  };
  const s = turn(clip.firstElementChild, "stretch", "up");
  later(1200, () => turn(s, "walk", "walking"));
  later(1200 + 1750, () => at.remove());
}
