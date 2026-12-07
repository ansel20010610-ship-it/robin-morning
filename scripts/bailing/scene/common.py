# 百靈誌場景與圖鑑頁：兩種畫法共用的小工具（編輯部自訂）
# 數字格式、雜訊、雕版線（兩端收尖的填色長條）、點刻、SVG 外殼。
import math
import random


def fmt(v):
    v = round(v, 1)
    if v == int(v):
        return str(int(v))
    s = f"{v:.1f}"
    if s.startswith('0.'):
        s = s[1:]
    elif s.startswith('-0.'):
        s = '-' + s[2:]
    return s


def J(*vals):
    out = []
    for v in vals:
        s = fmt(v)
        if out and not s.startswith('-'):
            out.append(' ')
        out.append(s)
    return ''.join(out)


def R(v):
    return round(v, 1)


class Noise:
    """平滑的值雜訊，回傳 0..1。"""

    def __init__(self, seed):
        r = random.Random(seed)
        p = list(range(256))
        r.shuffle(p)
        self.p = p + p
        self.g = [r.random() for _ in range(256)]

    def _h(self, xi, yi):
        return self.g[self.p[(self.p[xi & 255] + yi) & 255]]

    def v(self, x, y):
        xi, yi = math.floor(x), math.floor(y)
        xf, yf = x - xi, y - yi
        u = xf * xf * (3 - 2 * xf)
        w = yf * yf * (3 - 2 * yf)
        a = self._h(xi, yi)
        b = self._h(xi + 1, yi)
        c = self._h(xi, yi + 1)
        d = self._h(xi + 1, yi + 1)
        return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * w

    def fbm(self, x, y, octaves=4):
        s, amp, tot, f = 0.0, 1.0, 0.0, 1.0
        for _ in range(octaves):
            s += self.v(x * f, y * f) * amp
            tot += amp
            amp *= 0.5
            f *= 2.03
        return s / tot


def smooth(e0, e1, x):
    if e1 == e0:
        return 0.0 if x < e0 else 1.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


class Ink:
    """把很多條雕版線收進同一個 <path d>。"""

    def __init__(self):
        self.parts = []

    def __bool__(self):
        return bool(self.parts)

    def lens(self, x0, y0, x1, y1, t):
        """兩端收尖、中段粗 t 的一刀。"""
        x0, y0, x1, y1 = R(x0), R(y0), R(x1), R(y1)
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy)
        if L < 0.3 or t <= 0.05:
            return
        nx, ny = -dy / L * t, dx / L * t
        mx, my = dx / 2, dy / 2
        c1x, c1y = R(mx + nx), R(my + ny)
        c2x, c2y = R(mx - nx - dx), R(my - ny - dy)
        self.parts.append('M' + J(x0, y0) + 'q' + J(c1x, c1y, dx, dy) + 'q' + J(c2x, c2y, -dx, -dy) + 'z')

    def ribbon(self, pts, ws, close_taper=True):
        """沿著 pts 走、每點寬 ws 的一條漲縮線（填色多邊形）。"""
        n = len(pts)
        if n < 2:
            return
        left, right = [], []
        for i in range(n):
            if i == 0:
                dx, dy = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
            elif i == n - 1:
                dx, dy = pts[-1][0] - pts[-2][0], pts[-1][1] - pts[-2][1]
            else:
                dx, dy = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
            L = math.hypot(dx, dy) or 1.0
            nx, ny = -dy / L, dx / L
            h = ws[i] / 2
            left.append((R(pts[i][0] + nx * h), R(pts[i][1] + ny * h)))
            right.append((R(pts[i][0] - nx * h), R(pts[i][1] - ny * h)))
        ring = left + right[::-1]
        out = ['M' + J(*ring[0]) + 'l']
        px, py = ring[0]
        segs = []
        for (x, y) in ring[1:]:
            dx, dy = R(x - px), R(y - py)
            if dx == 0 and dy == 0:
                continue
            segs.append(J(dx, dy))
            px, py = x, y
        out.append(' '.join(segs).replace(' -', '-'))
        out.append('z')
        self.parts.append(''.join(out))

    def poly(self, pts):
        pts = [(R(x), R(y)) for x, y in pts]
        out = ['M' + J(*pts[0]) + 'l']
        px, py = pts[0]
        segs = []
        for (x, y) in pts[1:]:
            segs.append(J(R(x - px), R(y - py)))
            px, py = x, y
        out.append(' '.join(segs).replace(' -', '-'))
        out.append('z')
        self.parts.append(''.join(out))

    def raw(self, d):
        self.parts.append(d)

    def d(self):
        return ''.join(self.parts)


class Dots:
    """點刻：圓頭 stroke 的零長線段，按粗細分組。"""

    def __init__(self):
        self.groups = {}

    def add(self, x, y, size):
        k = round(size * 2) / 2
        if k <= 0:
            return
        self.groups.setdefault(k, []).append((R(x), R(y)))

    def svg(self, color, opacity=None):
        out = []
        op = f' opacity="{opacity}"' if opacity is not None else ''
        for k in sorted(self.groups):
            pts = self.groups[k]
            d = ''.join('M' + J(x, y) + 'h0' for x, y in pts)
            out.append(f'<path d="{d}" stroke="{color}" stroke-width="{fmt(k)}" stroke-linecap="round" fill="none"{op}/>')
        return ''.join(out)


def ribbon_line(ink, pts, wfun):
    """pts 是一條線上的點；wfun(i, x, y) 回傳寬度，<=0 表示斷開。斷開處自動收尖。"""
    run_p, run_w = [], []

    def flush():
        if len(run_p) >= 2:
            ws = list(run_w)
            ws[0] = min(ws[0], 0.15)
            ws[-1] = min(ws[-1], 0.15)
            ink.ribbon(run_p, ws)
        run_p.clear()
        run_w.clear()

    for i, (x, y) in enumerate(pts):
        w = wfun(i, x, y)
        if w <= 0.08:
            flush()
        else:
            run_p.append((x, y))
            run_w.append(w)
    flush()


def svg_doc(w, h, body, defs=''):
    d = f'<defs>{defs}</defs>' if defs else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'{d}{body}</svg>\n')


def bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        a = (1 - t) ** 3
        b = 3 * (1 - t) ** 2 * t
        c = 3 * (1 - t) * t * t
        d = t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
                    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def pathd(pts, close=True):
    """一般的多邊形路徑（絕對座標）。"""
    s = 'M' + ' '.join(J(x, y) for x, y in pts)
    return s + ('Z' if close else '')


# ---- 掃描線：多邊形與水平線的交段（排線只畫在區域裡，扣掉前面的東西） ----

def scan(poly, y):
    xs = []
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        if (ay <= y < by) or (by <= y < ay):
            xs.append(ax + (y - ay) * (bx - ax) / (by - ay))
    xs.sort()
    return [(xs[i], xs[i + 1]) for i in range(0, len(xs) - 1, 2)]


def iv_union(ivs):
    ivs = sorted(ivs)
    out = []
    for a, b in ivs:
        if out and a <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def iv_sub(ivs, cut):
    out = []
    for a, b in ivs:
        segs = [(a, b)]
        for c, d in cut:
            nxt = []
            for s, e in segs:
                if d <= s or c >= e:
                    nxt.append((s, e))
                else:
                    if c > s:
                        nxt.append((s, c))
                    if d < e:
                        nxt.append((d, e))
            segs = nxt
        out.extend(segs)
    return out


def rot(p, ang, inv=False):
    c, s = math.cos(ang), math.sin(ang)
    x, y = p
    if inv:
        return (x * c - y * s, x * s + y * c)
    return (x * c + y * s, -x * s + y * c)


def hatch(ink, polys, ang, spacing, wfun, exclude=(), step=12.0, wave=None, pad=0.0, phase=0.0):
    """在 polys 的聯集裡（扣掉 exclude）畫方向 ang（弧度，0＝水平）的平行雕版線。
    wfun(x, y) 回傳該點線寬，<=0 斷開。spacing 可以是數字或 f(v)（v＝掃描線位置）。"""
    rp = [[rot(p, ang) for p in poly] for poly in polys]
    rx = [[rot(p, ang) for p in poly] for poly in exclude]
    allv = [p[1] for poly in rp for p in poly]
    if not allv:
        return
    v = min(allv) + (phase % 1.0) * (spacing if not callable(spacing) else spacing(min(allv)))
    vmax = max(allv)
    while v < vmax:
        ivs = iv_union([iv for poly in rp for iv in scan(poly, v)])
        if rx:
            ivs = iv_sub(ivs, iv_union([iv for poly in rx for iv in scan(poly, v)]))
        for a, b in ivs:
            a += pad
            b -= pad
            if b - a < 1.5:
                continue
            n = max(2, int((b - a) / step) + 1)
            pts = []
            for i in range(n + 1):
                u = a + (b - a) * i / n
                off = wave(u, v) if wave else 0.0
                pts.append(rot((u, v + off), ang, inv=True))
            ribbon_line(ink, pts, lambda i, x, y: wfun(x, y))
        v += spacing(v) if callable(spacing) else spacing


def circle_poly(cx, cy, r, n=28, jit=0.0, rnd=None):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r * (1 + (rnd.uniform(-jit, jit) if rnd else 0))
        out.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    return out


def rect_poly(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
