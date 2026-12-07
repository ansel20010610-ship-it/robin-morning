# 甲 kupfer：手工上色的銅版畫小景（編輯部自訂）
# 底：手工紙 → 透明水彩（積邊、不勻）→ 雕版墨線（填色收尖長條、排線、點刻）→ 白粉提亮 → 紙紋。
import math
import random

from common import (Ink, Dots, Noise, J, fmt, svg_doc, ribbon_line, hatch, circle_poly, rect_poly,
                    smooth, clamp, pathd, bezier, scan)
import layout as L

INK = '#291f17'
PAPER = '#efe2c4'

nz = Noise(31)
nz2 = Noise(77)
nz3 = Noise(5)

# 地衣（避開蠑螈站的地方與苔蘚）
LICHEN = [(1096, 672, 16), (96, 680, 12), (1110, 800, 10), (872, 640, 9), (92, 902, 8)]


# ---------- 共用濾鏡 ----------

def f_paper(fid, w, h, seed=4, alpha=1.0):
    return (f'<filter id="{fid}" x="0" y="0" width="{w}" height="{h}" filterUnits="userSpaceOnUse">'
            f'<feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" seed="{seed}" result="t"/>'
            f'<feColorMatrix in="t" values="0 0 0 0 .3 0 0 0 0 .22 0 0 0 0 .13 {1.25*alpha:.2f} 0 0 0 {-0.6*alpha:.2f}" result="g"/>'
            f'<feTurbulence type="fractalNoise" baseFrequency=".03 .11" numOctaves="2" seed="{seed+3}" result="f"/>'
            f'<feColorMatrix in="f" values="0 0 0 0 .35 0 0 0 0 .27 0 0 0 0 .16 {0.7*alpha:.2f} 0 0 0 {-0.36*alpha:.2f}" result="fb"/>'
            f'<feMerge><feMergeNode in="fb"/><feMergeNode in="g"/></feMerge></filter>')


def f_wash(fid, w, h, seed=9, disp=11, edge=1.55):
    k3 = 1 - edge
    return (f'<filter id="{fid}" x="0" y="0" width="{w}" height="{h}" filterUnits="userSpaceOnUse">'
            f'<feTurbulence type="fractalNoise" baseFrequency=".024" numOctaves="3" seed="{seed}" result="n"/>'
            f'<feDisplacementMap in="SourceGraphic" in2="n" scale="{disp}" xChannelSelector="R" yChannelSelector="G" result="d"/>'
            f'<feGaussianBlur in="d" stdDeviation="4.5" result="b"/>'
            f'<feComposite in="d" in2="b" operator="arithmetic" k2="{edge}" k3="{k3:.2f}" result="e"/>'
            f'<feTurbulence type="fractalNoise" baseFrequency=".011 .016" numOctaves="3" seed="{seed+1}" result="m"/>'
            f'<feColorMatrix in="m" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.5 0 0 0 .05" result="ma"/>'
            f'<feComposite in="e" in2="ma" operator="in"/></filter>')


# ---------- 天空 ----------

def sky_density(x, y):
    t = (y - L.GUTTER_BOT) / (L.SILL_BACK - L.GUTTER_BOT)
    d = 0.5 - 0.42 * t
    c = nz.fbm(x / 340.0, y / 90.0, 2)
    d += (c - 0.5) * 0.5
    # 上面那片雨雲：比較暗，下緣被黃昏從底下照亮
    de = L.deck_edge(x)
    if y < de:
        d += 0.2 + 0.25 * (c - 0.5)
        d -= 0.42 * smooth(de - 26, de, y)
    else:
        d -= 0.12 * (1 - smooth(de, de + 40, y))
    # 中層的長條層雲：橫向拉長的雜訊，逆光，下緣稍暗
    band = nz2.fbm(x / 560.0 + 3.1, y / 30.0, 3)
    zone = smooth(225, 295, y) * (1 - smooth(455, 535, y))
    if band > 0.5:
        d += zone * (band - 0.5) * 2.4
    elif band < 0.4:
        d -= zone * (0.4 - band) * 1.2
    gx, gy = (x - L.GLOW[0]) / 430.0, (y - L.GLOW[1]) / 150.0
    d -= 0.9 * math.exp(-(gx * gx + gy * gy))
    gx2, gy2 = (x - L.GLOW[0]) / 900.0, (y - 545) / 70.0
    d -= 0.3 * math.exp(-(gx2 * gx2 + gy2 * gy2))
    return clamp(d)


def draw_sky(ink):
    y = L.GUTTER_BOT + 5
    k = 0
    while y < L.SILL_BACK:
        pts = []
        x = -12.0
        ph = k * 0.37
        while x <= 1212:
            yy = y + 1.1 * math.sin(x / 210.0 + ph) + (nz2.v(x / 160.0, y / 40.0) - 0.5) * 1.2
            pts.append((x, yy))
            x += 11

        def wf(i, x, yy):
            if yy > L.skyline(x) - 2.5:
                return 0
            d = sky_density(x, yy)
            if d < 0.05:
                return 0
            return 0.22 + 1.85 * d

        ribbon_line(ink, pts, wf)
        # 暗處補一道細線
        pts2 = [(px, py + 3.2) for px, py in pts]

        def wf2(i, x, yy):
            if yy > L.skyline(x) - 2.5:
                return 0
            d = sky_density(x, yy)
            return (d - 0.66) * 2.6 if d > 0.7 else 0

        ribbon_line(ink, pts2, wf2)
        y += 6.4
        k += 1


def draw_gold_sky(gold):
    """描金：光暈裡的細金排線＋從左上斜流進來的一束細金線（社長 12-07「維也納那種流金感」）。"""
    y = L.GUTTER_BOT + 8.2
    k = 0
    while y < L.SILL_BACK:
        pts = []
        x = -12.0
        ph = k * 0.37
        while x <= 1212:
            yy = y + 1.1 * math.sin(x / 210.0 + ph) + (nz2.v(x / 160.0, y / 40.0) - 0.5) * 1.2
            pts.append((x, yy))
            x += 11

        def gw(i, x, yy):
            if yy > L.skyline(x) - 3:
                return 0
            gx, gy = (x - L.GLOW[0]) / 520.0, (yy - L.GLOW[1]) / 190.0
            g = math.exp(-(gx * gx + gy * gy))
            band = nz2.fbm(x / 560.0 + 3.1, yy / 30.0, 3)
            g += 0.5 * max(0.0, band - 0.52) * 4 * smooth(225, 300, yy) * (1 - smooth(440, 520, yy)) * (1 - min(1, abs(x - 600) / 700))
            return 0.25 + 0.9 * g if g > 0.18 else 0

        ribbon_line(gold, pts, gw)
        y += 6.4
        k += 1
    # 斜流進來的光：左上到右下，很細、很疏
    for i in range(26):
        t = i / 25
        x0 = -160 + t * 520
        y0 = L.GUTTER_BOT + 4
        ln = 420 + 260 * math.sin(t * math.pi)
        ang = math.atan2(1.0, 0.78)
        x1 = x0 + math.cos(ang) * ln
        y1 = y0 + math.sin(ang) * ln
        if y1 > L.SILL_BACK - 30:
            s_ = (L.SILL_BACK - 30 - y0) / (y1 - y0)
            x1, y1 = x0 + (x1 - x0) * s_, y0 + (y1 - y0) * s_
        n = 18
        pts = [(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n) for j in range(n + 1)]
        ribbon_line(gold, pts, lambda j, x, y: (0.15 + 0.55 * math.sin(math.pi * j / n)) * (0.6 + 0.4 * nz.v(i * 1.7, j / 3.0))
                    if L.skyline(x) > y + 4 and nz.v(i * 3.1, j / 2.2) > 0.3 else 0)


def draw_veils(ink, rnd):
    """遠方的雨幕：從雲底垂下的斜細線，上下都淡出。"""
    for x0, x1, top, bot in [(560, 760, 365, 560), (1000, 1180, 347, 540), (-20, 170, 327, 500), (330, 470, 214, 318)]:
        x = x0
        while x < x1:
            x += rnd.uniform(3.5, 7)
            y = top + rnd.uniform(-6, 20)
            while y < bot:
                ln = rnd.uniform(26, 70)
                yy = min(y + ln, bot)
                dx = (yy - y) * 0.12
                if yy > L.skyline(x + dx) - 6:
                    break
                fade = smooth(top, top + 70, y) * (1 - smooth(bot - 90, bot, yy))
                fade *= 1 - 0.6 * smooth(x1 - 50, x1, x) - 0.6 * (1 - smooth(x0, x0 + 50, x))
                if fade > 0.08:
                    ink.lens(x + (y - top) * 0.12, y, x + (yy - top) * 0.12, yy, 0.22 + 0.42 * fade)
                y = yy + rnd.uniform(8, 30)


# ---------- 城市 ----------

def bpoly(b):
    return L.building_poly(b, L.SILL_BACK + 4)


def dome_polys():
    d = L.DOME
    cx, top, hw = d['cx'], d['drum_top'], d['drum_w'] / 2
    drum = rect_poly(cx - hw, top, cx + hw, L.SILL_BACK + 4)
    dome = [(cx + hw * math.cos(math.pi + math.pi * i / 24), top - d['dome_h'] * math.sin(math.pi * i / 24))
            for i in range(25)]
    lan = rect_poly(cx - 8, top - d['dome_h'] - d['lantern_h'], cx + 8, top - d['dome_h'] + 6)
    # 鼓座兩側的小塔
    side = [rect_poly(cx - hw - 26, top + 30, cx - hw - 2, L.SILL_BACK + 4),
            rect_poly(cx + hw + 2, top + 30, cx + hw + 26, L.SILL_BACK + 4)]
    return drum, dome, lan, side


def spire_polys():
    s = L.SPIRE
    cx, hw = s['cx'], s['w'] / 2
    body = rect_poly(cx - hw, s['body_top'], cx + hw, L.SILL_BACK + 4)
    belfry = rect_poly(cx - hw * 0.86, s['belfry_top'], cx + hw * 0.86, s['body_top'] + 2)
    spire = [(cx - hw * 0.92, s['belfry_top'] + 1), (cx, s['tip']), (cx + hw * 0.92, s['belfry_top'] + 1)]
    return body, belfry, spire


def tree_polys(rnd):
    polys = []
    for grp in L.TREES:
        for cx, cy, r in grp:
            polys.append(circle_poly(cx, cy, r, 26, 0.08, rnd))
    pops = []
    for cx, top, hw in L.POPLARS:
        pts = []
        for i in range(21):
            t = i / 20
            y = top + (L.SILL_BACK + 4 - top) * t
            w = hw * math.sin(math.pi * min(1, t * 1.6 + 0.05)) ** 0.7
            pts.append((cx - w, y))
        pts2 = [(2 * cx - x, y) for x, y in pts[::-1]]
        pops.append(pts + pts2)
    return polys, pops


def mist(y):
    return 1 - 0.72 * smooth(L.SILL_BACK - 51, L.SILL_BACK, y)


def draw_city(ink, dark, rnd, windows_lit):
    trees, pops = tree_polys(random.Random(8))
    drum, dome, lan, side = dome_polys()
    body, belfry, spire = spire_polys()
    near_polys = [bpoly(b) for b in L.NEAR]
    front_all = near_polys + trees + pops

    # 遠層：屋頂聯集的細水平排線（很淡）
    far = [bpoly(b) for b in L.FAR]
    hatch(ink, far, 0.0, 3.4, lambda x, y: (0.42 + 0.34 * nz.v(x / 40, y / 9)) * mist(y),
          exclude=front_all + [drum, dome, lan, body, belfry, spire] + side, step=14)
    # 遠層屋脊線
    for b in L.FAR:
        rp = L.roof_poly(b)
        pts = []
        for (ax, ay), (bx, by) in zip(rp, rp[1:]):
            for i in range(4):
                t = i / 4
                pts.append((ax + (bx - ax) * t, ay + (by - ay) * t))
        pts.append(rp[-1])
        ribbon_line(ink, pts, lambda i, x, y: 0 if L.skyline(x) < y - 3 else 0.7 * mist(y))
        for cx, cw, chh in b['chim']:
            yb = L._poly_top(rp, cx)
            if L.skyline(cx) < yb - chh - 2:
                continue
            ink.poly(rect_poly(cx - cw / 2, yb - chh, cx + cw / 2, yb + 2))

    # 穹頂（逆光，深一點）
    hatch(ink, [drum] + side, 0.0, 3.0, lambda x, y: 0.85 * mist(y), exclude=front_all, step=12)
    hatch(ink, [dome], 0.0, 2.7, lambda x, y: 0.95, step=10)
    hatch(ink, [dome, drum], math.pi / 2, 4.0,
          lambda x, y: 0.55 * smooth(L.DOME['cx'] - 10, L.DOME['cx'] + 52, x) * mist(y), exclude=front_all, step=10)
    hatch(ink, [lan], 0.0, 2.4, lambda x, y: 1.0, step=8)
    d = L.DOME
    cx, top, hw = d['cx'], d['drum_top'], d['drum_w'] / 2
    for k in range(-3, 4):  # 穹頂肋（經線）
        th = k / 3.5 * (math.pi / 2) * 0.92
        pts = [(cx + hw * math.sin(th) * math.cos(math.pi / 2 * i / 12),
                top - d['dome_h'] * math.sin(math.pi / 2 * i / 12)) for i in range(13)]
        ribbon_line(ink, pts, lambda i, x, y: 0.4 + 0.5 * i / 12)
    # 十字
    ink.poly(rect_poly(cx - 1.2, top - d['dome_h'] - d['lantern_h'] - 16, cx + 1.2, top - d['dome_h'] - d['lantern_h']))
    ink.poly(rect_poly(cx - 5, top - d['dome_h'] - d['lantern_h'] - 11, cx + 5, top - d['dome_h'] - d['lantern_h'] - 9))
    # 鼓座窗
    for k in (-2, -1, 0, 1, 2):
        wx = cx + k * 19
        dark.append(pathd([(wx - 4, top + 34), (wx - 4, top + 18), (wx, top + 13), (wx + 4, top + 18), (wx + 4, top + 34)]))

    # 尖塔
    s = L.SPIRE
    scx, shw = s['cx'], s['w'] / 2
    lite = lambda x: 0.35 + 0.75 * smooth(scx - shw, scx + shw, x)
    hatch(ink, [body], math.pi / 2, 3.2, lambda x, y: (0.45 + 0.7 * lite(x)) * mist(y), exclude=near_polys + pops, step=10)
    hatch(ink, [belfry], 0.0, 3.0, lambda x, y: 0.5 + 0.6 * lite(x), step=10)
    hatch(ink, [spire], 0.0, 2.9, lambda x, y: 0.3 + 0.95 * lite(x), step=8)
    # 尖塔邊上的小鉤飾
    for side_ in (-1, 1):
        for i in range(1, 9):
            t = i / 9.5
            ex = scx + side_ * shw * 0.92 * (1 - t)
            ey = s['belfry_top'] + (s['tip'] - s['belfry_top']) * t
            ink.lens(ex, ey, ex + side_ * 5, ey - 4, 1.4)
    # 鐘樓拱窗
    for k in (-1, 1):
        wx = scx + k * 12
        dark.append(pathd([(wx - 6, s['body_top'] - 4), (wx - 6, s['belfry_top'] + 20), (wx, s['belfry_top'] + 12),
                           (wx + 6, s['belfry_top'] + 20), (wx + 6, s['body_top'] - 4)]))
    ink.poly(rect_poly(scx - 0.9, s['tip'] - 18, scx + 0.9, s['tip'] + 2))
    ink.poly(rect_poly(scx - 4.5, s['tip'] - 13, scx + 4.5, s['tip'] - 11.4))
    # 鐘面
    dark.append(f'M{J(scx - 9, s["body_top"] + 30)}a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z')

    # 近層房子：牆直線、屋頂水平線（越右越暗），窗
    for i, b in enumerate(L.NEAR):
        later = near_polys[i + 1:] + trees + pops
        rp = L.roof_poly(b)
        roof = rp + [(b['x1'], b['wall'] + 0.5), (b['x0'], b['wall'] + 0.5)]
        wall = rect_poly(b['x0'], b['wall'], b['x1'], L.SILL_BACK + 4)
        r2 = random.Random(int(b['seed'] * 1e6))
        wins = []
        cols = max(2, int((b['x1'] - b['x0']) / 22))
        for cix in range(cols):
            wx = b['x0'] + (cix + 0.5) * (b['x1'] - b['x0']) / cols
            for row in range(3):
                wy = b['wall'] + 10 + row * 24
                if wy + 12 > L.SILL_BACK - 2:
                    continue
                wins.append((wx, wy))
        win_polys = [rect_poly(wx - 3.2, wy, wx + 3.2, wy + 11) for wx, wy in wins]
        hatch(ink, [wall], math.pi / 2, 3.6, lambda x, y: (0.5 + 0.35 * nz.v(x / 20, y / 30)) * mist(y),
              exclude=later + win_polys, step=12)
        hatch(ink, [roof], 0.0, 2.8, lambda x, y: (0.75 + 0.3 * nz.v(x / 30, y / 6)) * mist(y), exclude=later, step=12)
        # 屋簷線與屋脊
        pts = []
        for (ax, ay), (bx, by) in zip(rp, rp[1:]):
            for j in range(5):
                t = j / 5
                pts.append((ax + (bx - ax) * t, ay + (by - ay) * t))
        pts.append(rp[-1])
        ribbon_line(ink, pts, lambda j, x, y: 0 if any(scan(p, y) and any(a <= x <= bb for a, bb in scan(p, y)) for p in later) else 1.0)
        for cx, cw, chh in b['chim']:
            yb = L._poly_top(rp, cx)
            cp = rect_poly(cx - cw / 2, yb - chh, cx + cw / 2, yb + 3)
            if any(any(a <= cx <= bb for a, bb in scan(p, yb - chh / 2)) for p in later):
                continue
            hatch(ink, [cp], math.pi / 2, 2.2, lambda x, y: 0.9, step=8)
            ink.poly(rect_poly(cx - cw / 2 - 2, yb - chh - 2, cx + cw / 2 + 2, yb - chh + 0.8))
        for (wx, wy), wp in zip(wins, win_polys):
            if any(any(a <= wx <= bb for a, bb in scan(p, wy + 5)) for p in later):
                continue
            if r2.random() < 0.34:
                windows_lit.append((wx, wy))
            else:
                dark.append(pathd(wp))

    # 樹：外緣的捲曲短刀＋內部點刻與短筆觸
    dots = Dots()
    r3 = random.Random(41)
    for poly in trees:
        cx = sum(p[0] for p in poly) / len(poly)
        cy = sum(p[1] for p in poly) / len(poly)
        rr = max(abs(p[0] - cx) for p in poly)
        for _ in range(int(rr * rr * 0.16)):
            a = r3.uniform(0, 2 * math.pi)
            q = math.sqrt(r3.random())
            x, y = cx + math.cos(a) * rr * q, cy + math.sin(a) * rr * q
            if y > L.SILL_BACK:
                continue
            shade = 0.35 + 0.6 * smooth(-rr, rr, (x - cx) * 0.6 + (y - cy))
            if r3.random() < shade:
                ang = r3.uniform(0, math.pi)
                ln = r3.uniform(3, 6)
                ink.lens(x, y, x + math.cos(ang) * ln, y + math.sin(ang) * ln, (0.7 + 0.6 * shade) * mist(y))
        # 扇貝狀的外緣
        for j in range(len(poly)):
            ax, ay = poly[j]
            bx, by = poly[(j + 1) % len(poly)]
            if ay > L.SILL_BACK - 4 or ay < cy - rr * 0.1 and (ax - cx) < -rr * 0.6:
                pass
            mx, my = (ax + bx) / 2, (ay + by) / 2
            nx, ny = mx - cx, my - cy
            nn = math.hypot(nx, ny) or 1
            ink.ribbon([(ax, ay), (mx + nx / nn * 2.5, my + ny / nn * 2.5), (bx, by)], [0.1, 0.9 * mist(my), 0.1])
    for poly in pops:
        xs = [p[0] for p in poly]
        cx = sum(xs) / len(xs)
        for _ in range(240):
            y = r3.uniform(min(p[1] for p in poly) + 4, L.SILL_BACK)
            ivs = scan(poly, y)
            if not ivs:
                continue
            a, bb = ivs[0]
            x = r3.uniform(a, bb)
            shade = 0.4 + 0.6 * smooth(a, bb, x)
            ink.lens(x, y, x + r3.uniform(-1, 1), y + r3.uniform(4, 8), (0.7 + 0.5 * shade) * mist(y))
    return dots


# ---------- 窗台石 ----------

def stone_top_density(x, y):
    wet = nz3.fbm(x / 160.0, y / 40.0, 4)
    d = 0.25 + (wet - 0.45) * 0.75
    # 遠緣反光（天光在濕石上）
    t = (y - L.SILL_BACK) / (L.CH_BACK - L.SILL_BACK)
    d -= 0.26 * (1 - smooth(0, 0.35, t))
    # 黃昏光在濕石上的倒影：光源正下方一道直的亮帶
    gx = (x - L.GLOW[0]) / 95.0
    d -= 0.55 * math.exp(-gx * gx) * (1 - 0.6 * t)
    # 近溝邊變暗
    d += 0.22 * smooth(0.8, 1.0, t)
    # 右邊那塊石頭稍暗
    if x > L.joint_x(L.JOINTS_FRONT[1], y):
        d += 0.08
    return clamp(d)


def draw_sill(ink, light, dots, rnd, gold_ext=None):
    top = rect_poly(-10, L.SILL_BACK + 1.2, 1210, L.CH_BACK)
    joints = [L.joint_x(L.JOINTS_FRONT[1], L.SILL_BACK), L.JOINTS_FRONT[1]]
    jpoly = [(joints[0] - 2.2, L.SILL_BACK), (joints[0] + 2.2, L.SILL_BACK),
             (L.joint_x(L.JOINTS_FRONT[1], L.CH_BACK) + 2.4, L.CH_BACK), (L.joint_x(L.JOINTS_FRONT[1], L.CH_BACK) - 2.4, L.CH_BACK)]

    # 主線：朝消失點收的縱深線（讀得出是往後退的平面，不像木板）
    jf = L.JOINTS_FRONT[1]
    xf = -420.0
    while xf < 1650:
        pts = []
        y = L.CH_BACK - 0.5
        while y > L.SILL_BACK + 1.5:
            pts.append((L.joint_x(xf, y) + (nz2.v(xf / 7.0, y / 60.0) - 0.5) * 1.2, y))
            y -= 9
        pts.append((L.joint_x(xf, L.SILL_BACK + 1.5), L.SILL_BACK + 1.5))

        def stw(i, x, y):
            if abs(x - L.joint_x(jf, y)) < 3.2:
                return 0
            d = stone_top_density(x, y)
            if d < 0.05 or nz.v(x / 3.0, y / 14.0) < 0.2 - 0.2 * d:
                return 0
            return 0.22 + 1.35 * d

        ribbon_line(ink, pts, stw)
        xf += 4.9
    # 橫線：只在暗的濕斑裡交叉
    sp = lambda v: 4.6 + 2.6 * (v - L.SILL_BACK) / (L.CH_BACK - L.SILL_BACK)
    hatch(ink, [top], 0.0, sp, lambda x, y: (stone_top_density(x, y) - 0.36) * 2.4 if stone_top_density(x, y) > 0.4 else 0,
          exclude=[jpoly], step=10, wave=lambda u, v: (nz2.v(u / 50, v / 11) - 0.5) * 1.4)
    # 遠緣：石邊的磨邊（直的細鑿痕）
    for i in range(0, 1200, 4):
        x = i + rnd.uniform(-1, 1)
        if L.STAND[0] < x < L.STAND[2] and False:
            continue
        ln = rnd.uniform(5, 10)
        ink.lens(x, L.SILL_BACK + 3, x + 0.6, L.SILL_BACK + 3 + ln, 0.45 + 0.4 * rnd.random())
    # 遠緣的稜線（石頭對天空的邊）
    pts = [(x, L.SILL_BACK + (nz.v(x / 30, 3) - 0.5) * 0.8) for x in range(-10, 1215, 15)]
    ink.ribbon(pts, [1.5 + 0.6 * nz.v(x / 40, 9) for x, _ in pts])
    # 接縫
    ja, jb = L.joint_x(L.JOINTS_FRONT[1], L.SILL_BACK), L.joint_x(L.JOINTS_FRONT[1], L.CH_BACK)
    ink.ribbon([(ja - 1.5, L.SILL_BACK), ((ja + jb) / 2 - 1.5, (L.SILL_BACK + L.CH_BACK) / 2), (jb - 1.8, L.CH_BACK)], [0.6, 1.6, 1.8])
    ink.ribbon([(ja + 2.2, L.SILL_BACK), ((ja + jb) / 2 + 2.3, (L.SILL_BACK + L.CH_BACK) / 2), (jb + 2.6, L.CH_BACK)], [0.4, 0.9, 1.0])
    # 裂紋（避開站位）
    for sx, sy, ang, ln in [(1010, 640, 1.9, 120), (90, 770, 0.35, 70), (880, 690, 2.6, 70), (1120, 760, 1.2, 50)]:
        x, y = sx, sy
        pts = [(x, y)]
        for _ in range(int(ln / 7)):
            ang += rnd.uniform(-0.5, 0.5)
            x += math.cos(ang) * 7
            y += math.sin(ang) * 7 * 0.45
            if y > L.CH_BACK - 2 or y < L.SILL_BACK + 4:
                break
            pts.append((x, y))
        if len(pts) > 2:
            ws = [1.3 * math.sin(math.pi * i / (len(pts) - 1)) + 0.15 for i in range(len(pts))]
            ink.ribbon(pts, ws)
    # 點刻：小坑
    for _ in range(2200):
        x = rnd.uniform(0, 1200)
        y = rnd.uniform(L.SILL_BACK + 6, L.CH_BACK - 2)
        d = stone_top_density(x, y)
        if rnd.random() < 0.15 + d:
            dots.add(x, y, 0.7 + 1.5 * rnd.random() * (0.4 + d))
    # 地衣：幾圈點（避開站位）
    for lx, ly, lr in LICHEN:
        for k in range(int(lr * 3)):
            a = rnd.uniform(0, 2 * math.pi)
            q = rnd.uniform(0.6, 1.0)
            dots.add(lx + math.cos(a) * lr * q, ly + math.sin(a) * lr * q * 0.45, rnd.uniform(0.8, 1.8))

    # ---- 溝 ----
    wall = rect_poly(-10, L.CH_BACK + 1.6, 1210, L.CH_WATER)
    hatch(ink, [wall], math.pi / 2, 3.0, lambda x, y: 1.25 + 0.4 * nz.v(x / 9, 1), step=6)
    pts = [(x, L.CH_BACK + 0.6) for x in range(-10, 1215, 20)]
    ink.ribbon(pts, [1.0] * len(pts))
    # 水面：密的水平線，上暗下亮；光的倒影處斷開
    water = rect_poly(-10, L.CH_WATER + 0.8, 1210, L.CH_LIP)

    def wd(x, y):
        t = (y - L.CH_WATER) / (L.CH_LIP - L.CH_WATER)
        d = 0.95 - 0.55 * t
        gx = (x - L.GLOW[0]) / 70.0
        d -= 1.05 * math.exp(-gx * gx) * (0.35 + 0.65 * t)
        d -= 0.2 * math.exp(-((x - 640) / 120.0) ** 2) * t
        return d

    hatch(ink, [water], 0.0, 2.6, lambda x, y: 0.15 + 1.15 * wd(x, y) if wd(x, y) > 0.1 else 0, step=9,
          wave=lambda u, v: math.sin(u / 23.0 + v) * 0.5)
    # 描金：溝水裡光的倒影（細金橫線）
    for j in range(9):
        yy = L.CH_WATER + 6 + j * 4.2
        w_ = 150 - abs(j - 4) * 22
        xa = L.GLOW[0] - w_
        pts = [(xa + i * 12, yy + math.sin(i * 0.9 + j) * 0.5) for i in range(int(2 * w_ / 12) + 1)]
        ribbon_line(gold_ext, pts, lambda i, x, y: (0.5 + 0.9 * (1 - abs(x - L.GLOW[0]) / max(w_, 1))) if nz.v(x / 9.0, j * 2.3) > 0.3 else 0)
    # 漣漪：白粉的橢圓＋墨線
    for rx_, ry_, a_, b_ in [(352, L.CH_WATER + 22, 22, 4.5), (590, L.CH_WATER + 28, 30, 5.5), (520, L.CH_WATER + 12, 12, 2.6), (1060, L.CH_WATER + 26, 26, 5), (226, L.CH_WATER + 31, 16, 3.5), (780, L.CH_WATER + 16, 14, 3)]:
        for kk, (q, a0, a1) in enumerate([(1.0, 0.95, 2.1), (0.55, 0.9, 2.3), (1.0, -0.15, 0.5)]):
            pa = [(rx_ + a_ * q * math.cos(math.pi * (a0 + (a1 - a0) * i / 8)), ry_ + b_ * q * math.sin(math.pi * (a0 + (a1 - a0) * i / 8))) for i in range(9)]
            light.append('<path d="M' + ' '.join(J(x, y) for x, y in pa) + '"/>')
        pts = [(rx_ + a_ * 1.08 * math.cos(math.pi * (0.1 + 0.8 * i / 10)), ry_ + b_ * 1.08 * math.sin(math.pi * (0.1 + 0.8 * i / 10))) for i in range(11)]
        ink.ribbon(pts, [0.1] + [0.9] * 9 + [0.1])
    # 近側溝唇：亮，稀疏
    lip = rect_poly(-10, L.CH_LIP + 1.4, 1210, L.LIP_FRONT - 1)
    hatch(ink, [lip], 0.0, 5.2, lambda x, y: 0.45 + 0.4 * nz.v(x / 60, y) - 0.5 * math.exp(-((x - L.GLOW[0]) / 90) ** 2), step=14)
    ink.ribbon([(x, L.CH_LIP + 0.3) for x in range(-10, 1215, 30)], [1.4] * 42)
    ink.ribbon([(x, L.LIP_FRONT + (nz.v(x / 25, 2) - 0.5)) for x in range(-10, 1215, 15)], [1.9 + 0.5 * nz.v(x / 30, 5) for x in range(-10, 1215, 15)])
    # 接縫延到溝唇與正面
    jx2 = L.joint_x(L.JOINTS_FRONT[1], L.CH_LIP)
    for x0, y0, y1, w in [(L.joint_x(L.JOINTS_FRONT[1], L.CH_BACK), L.CH_BACK, L.CH_WATER, 2.0), (jx2, L.CH_LIP, L.LIP_FRONT, 1.6), (L.JOINTS_FRONT[1], L.LIP_FRONT, 1200, 2.2)]:
        ink.ribbon([(x0, y0), (x0 + (L.JOINTS_FRONT[1] - x0) * 0.5, (y0 + y1) / 2), (x0 + (L.JOINTS_FRONT[1] - x0), y1)], [0.3, w, w])

    # ---- 正面線腳 ----
    def torus_sp(v):
        t = (v - L.LIP_FRONT) / (L.TORUS_BOT - L.LIP_FRONT)
        return 4.6 - 2.4 * t

    torus = rect_poly(-10, L.LIP_FRONT + 2.5, 1210, L.TORUS_BOT)
    hatch(ink, [torus], 0.0, torus_sp,
          lambda x, y: 0.35 + 1.25 * smooth(L.LIP_FRONT, L.TORUS_BOT, y) + 0.2 * nz.v(x / 40, y / 5), step=12,
          wave=lambda u, v: (nz2.v(u / 60, v / 7) - 0.5) * 0.8)
    cove = rect_poly(-10, L.TORUS_BOT, 1210, L.COVE_BOT)
    hatch(ink, [cove], 0.0, 2.2, lambda x, y: 0.9 + 0.7 * (1 - smooth(L.TORUS_BOT, L.COVE_BOT, y)) + 0.2 * nz.v(x / 30, y / 4), step=12,
          wave=lambda u, v: (nz2.v(u / 45, v / 5) - 0.5) * 0.9)
    ink.ribbon([(x, L.COVE_BOT + 0.6) for x in range(-10, 1215, 30)], [1.2] * 42)
    ink.ribbon([(x, L.FILLET_BOT) for x in range(-10, 1215, 30)], [1.6] * 42)
    fil = rect_poly(-10, L.COVE_BOT + 2.5, 1210, L.FILLET_BOT - 1)
    hatch(ink, [fil], 0.0, 3.4, lambda x, y: 0.4, step=16)
    # 下面的牆：暗，交叉線；積水從溝唇流下的幾道濕痕（線斷開）
    wallf = rect_poly(-10, L.FILLET_BOT + 1.5, 1210, 1210)
    streaks = [(300, 14), (468, 10), (650, 18), (905, 12), (1040, 10)]

    def ws(x, y):
        d = 0.75 + 0.45 * smooth(L.FILLET_BOT + 4, 1200, y)
        for sx, sw in streaks:
            if abs(x - sx) < sw * (1 + (y - L.FILLET_BOT) / 180):
                d += 0.4 * (1 - abs(x - sx) / (sw * (1 + (y - L.FILLET_BOT) / 180))) * (0.6 + 0.4 * nz.v(x / 6, y / 40))
        return d

    hatch(ink, [wallf], 0.0, 3.0, lambda x, y: 0.2 + 1.1 * ws(x, y), step=12,
          wave=lambda u, v: (nz2.v(u / 80, v / 12) - 0.5) * 2.4)
    hatch(ink, [wallf], -0.62, 4.6, lambda x, y: (ws(x, y) - 1.05) * 2.0 if ws(x, y) > 1.1 else 0, step=10,
          wave=lambda u, v: (nz.v(u / 35, v / 9) - 0.5) * 2.2)


# ---------- 屋簷 ----------

def draw_eave(ink, light, dots, rnd):
    # 椽頭的齒飾：塊亮、縫暗
    band = rect_poly(-10, -10, 1210, L.EAVE_TOP_BOARD)
    blocks = []
    x = -20
    while x < 1220:
        blocks.append(rect_poly(x, -10, x + 30, L.EAVE_TOP_BOARD - 7))
        x += 46
    hatch(ink, [band], 0.0, 2.2, lambda x, y: 1.3, exclude=blocks, step=12)
    hatch(ink, blocks, math.pi / 2, 3.2, lambda x, y: 0.6 + 0.5 * smooth(-10, L.EAVE_TOP_BOARD, y), step=10)
    for b in blocks:
        ink.ribbon([(b[0][0], b[2][1] + 0.5), (b[1][0], b[2][1] + 0.5)], [1.2, 1.2])
    # 封簷板：木紋
    fas = rect_poly(-10, L.EAVE_TOP_BOARD + 1, 1210, L.FASCIA_BOT - 10)
    hatch(ink, [fas], 0.0, 3.1, lambda x, y: 0.55 + 0.75 * nz2.fbm(x / 120, y / 8, 3), step=12,
          wave=lambda u, v: (nz.fbm(u / 140, v / 14, 3) - 0.5) * 5)
    ink.ribbon([(x, L.EAVE_TOP_BOARD + 0.6) for x in range(-10, 1215, 30)], [1.8] * 42)
    # 串珠線腳
    yb = L.FASCIA_BOT - 5
    x = -10
    while x < 1215:
        # 每顆珠：左上亮、右下暗的弧線
        pts = [(x + 6 * math.cos(a), yb + 4.2 * math.sin(a)) for a in [math.pi * (0.1 + 0.9 * i / 8) for i in range(9)]]
        ink.ribbon(pts, [0.1, 0.7, 1.2, 1.5, 1.6, 1.5, 1.2, 0.7, 0.1])
        dots.add(x - 1.5, yb - 1.2, 1.1)
        x += 14
    ink.ribbon([(x, L.FASCIA_BOT - 10) for x in range(-10, 1215, 30)], [1.1] * 42)
    ink.ribbon([(x, L.FASCIA_BOT) for x in range(-10, 1215, 30)], [1.3] * 42)
    # 銅簷溝（半圓）：上下密、上段一道亮帶
    g0, g1 = L.FASCIA_BOT + 1.5, L.GUTTER_BOT

    def gsp(v):
        t = (v - g0) / (g1 - g0)
        return 1.9 + 2.6 * math.sin(math.pi * t)

    seams = [215, 525, 835]
    gut = rect_poly(-10, g0, 1210, g1 - 1.6)

    def gw(x, y):
        t = (y - g0) / (g1 - g0)
        d = 0.5 + 0.9 * smooth(0.35, 1.0, t) - 0.8 * math.exp(-((t - 0.2) / 0.1) ** 2)
        for s in seams:
            if abs(x - s) < 7:
                d += 0.2
        return d if d > 0.15 else 0

    hatch(ink, [gut], 0.0, gsp, lambda x, y: 0.2 + 1.1 * gw(x, y), step=10)
    for s in seams:
        ink.ribbon([(s - 6, g0), (s - 6.5, (g0 + g1) / 2), (s - 6, g1)], [0.3, 1.0, 0.3])
        ink.ribbon([(s + 6, g0), (s + 6.5, (g0 + g1) / 2), (s + 6, g1)], [0.3, 1.0, 0.3])
        for rr in (g0 + 10, g0 + 22, g0 + 34):
            dots.add(s, rr, 1.6)
    # 簷溝鉤（壓在溝上的扁鐵帶）
    for hx in (370, 690, 1000):
        strap = rect_poly(hx - 5, g0 - 8, hx + 5, g1 + 1)
        hatch(ink, [strap], math.pi / 2, 2.1, lambda x, y: 0.9 + 0.4 * smooth(hx - 5, hx + 5, x), step=8)
        ink.ribbon([(hx - 5, g0 - 8), (hx - 5, g1 + 1)], [1.1, 1.1])
        ink.ribbon([(hx + 5, g0 - 8), (hx + 5, g1 + 1)], [1.4, 1.4])
        dots.add(hx, g0 + 4, 2.2)
        dots.add(hx, g1 - 8, 2.2)
    # 下緣（水滴掛的地方）：粗一點
    ink.ribbon([(x, g1 + (nz.v(x / 20, 7) - 0.5) * 0.6) for x in range(-10, 1215, 15)], [2.2] * 82)
    # 下緣捲邊
    ink.ribbon([(x, g0 + 1) for x in range(-10, 1215, 30)], [1.7] * 42)


# ---------- 水彩層 ----------

def washes(windows_lit):
    trees, pops = tree_polys(random.Random(8))
    drum, dome, lan, side = dome_polys()
    body, belfry, spire = spire_polys()
    o = []
    # 天空：漸層＋光暈（不加積邊，只要不勻）
    sky = (f'<rect x="0" y="0" width="1200" height="{L.SILL_BACK + 4}" fill="url(#ksky)"/>'
           f'<ellipse cx="{L.GLOW[0]}" cy="{L.GLOW[1] + 20}" rx="520" ry="230" fill="url(#kglow)"/>')
    objs = []
    objs.append('<g fill="#8b7fa3" opacity=".55">' + ''.join(f'<path d="{pathd(bpoly(b))}"/>' for b in L.FAR) + '</g>')
    objs.append(f'<g fill="#5d5470" opacity=".55"><path d="{pathd(drum)}"/><path d="{pathd(dome)}"/><path d="{pathd(lan)}"/>'
                + ''.join(f'<path d="{pathd(p)}"/>' for p in side) + '</g>')
    objs.append(f'<g fill="#7d7790" opacity=".55"><path d="{pathd(body)}"/><path d="{pathd(belfry)}"/></g>')
    objs.append(f'<path d="{pathd(spire)}" fill="#5f8a7d" opacity=".6"/>')
    for b in L.NEAR:
        rp = L.roof_poly(b)
        objs.append(f'<path d="{pathd(rect_poly(b["x0"], b["wall"], b["x1"], L.SILL_BACK + 4))}" fill="#b49488" opacity=".5"/>')
        objs.append(f'<path d="{pathd(rp + [(b["x1"], b["wall"]), (b["x0"], b["wall"])])}" fill="#80584f" opacity=".55"/>')
    objs.append('<g fill="#56684f" opacity=".6">' + ''.join(f'<path d="{pathd(p)}"/>' for p in trees + pops) + '</g>')
    lit = ''.join(f'<rect x="{wx - 3.4:.1f}" y="{wy - 0.2:.1f}" width="6.8" height="11.4"/>' for wx, wy in windows_lit)
    objs.append(f'<g fill="#f6b947">{lit}</g>')
    # 霧帶（白粉）
    objs.append(f'<rect x="-20" y="{L.SILL_BACK - 65}" width="1240" height="75" fill="#f3e9dc" opacity=".55" filter="url(#kblur8)"/>')
    # 石頭
    st = []
    st.append(f'<rect x="-10" y="{L.SILL_BACK}" width="1220" height="{L.CH_BACK - L.SILL_BACK}" fill="url(#kstone)"/>')
    st.append(f'<rect x="-10" y="{L.SILL_BACK}" width="1220" height="{L.CH_BACK - L.SILL_BACK}" fill="url(#kwet)" opacity=".75"/>')
    # 濕斑
    r = random.Random(12)
    for _ in range(14):
        x = r.uniform(0, 1200)
        y = r.uniform(L.SILL_BACK + 20, L.CH_BACK - 10)
        if L.STAND[0] < x < L.STAND[2] and L.STAND[1] < y:
            continue
        st.append(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r.uniform(30, 90):.0f}" ry="{r.uniform(8, 18):.0f}" fill="#6b6760" opacity=".22"/>')
    # 地衣的黃綠
    for lx, ly, lr in LICHEN:
        st.append(f'<ellipse cx="{lx}" cy="{ly}" rx="{lr + 4}" ry="{lr * 0.55 + 2:.1f}" fill="#a6a445" opacity=".5"/>')
    # 光在濕石上的倒影
    st.append(f'<rect x="{L.GLOW[0] - 130}" y="{L.SILL_BACK}" width="260" height="{L.CH_BACK - L.SILL_BACK}" fill="url(#kref)"/>')
    st.append(f'<rect x="-10" y="{L.CH_BACK}" width="1220" height="{L.CH_WATER - L.CH_BACK}" fill="#4f4a45" opacity=".6"/>')
    st.append(f'<rect x="-10" y="{L.CH_WATER}" width="1220" height="{L.CH_LIP - L.CH_WATER}" fill="url(#kwater)"/>')
    st.append(f'<ellipse cx="{L.GLOW[0]}" cy="{(L.CH_WATER + L.CH_LIP) / 2 + 5}" rx="150" ry="24" fill="url(#kwg)"/>')
    st.append(f'<rect x="-10" y="{L.CH_LIP}" width="1220" height="{L.LIP_FRONT - L.CH_LIP}" fill="#b3a993" opacity=".6"/>')
    st.append(f'<rect x="-10" y="{L.LIP_FRONT}" width="1220" height="{1210 - L.LIP_FRONT}" fill="url(#kfront)"/>')
    # 屋簷
    ev = []
    ev.append(f'<rect x="-10" y="-10" width="1220" height="{L.FASCIA_BOT + 10}" fill="#7a573e" opacity=".6"/>')
    ev.append(f'<rect x="-10" y="{L.FASCIA_BOT}" width="1220" height="{L.GUTTER_BOT - L.FASCIA_BOT}" fill="url(#kgut)"/>')
    for gx_, gy_, grx in [(140, L.GUTTER_BOT - 16, 90), (590, L.GUTTER_BOT - 10, 120), (960, L.GUTTER_BOT - 22, 70), (1150, L.GUTTER_BOT - 12, 60), (380, L.FASCIA_BOT + 12, 50)]:
        ev.append(f'<ellipse cx="{gx_}" cy="{gy_}" rx="{grx}" ry="16" fill="url(#kcop)"/>')
    defs = (
        '<linearGradient id="ksky" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#5e4f78" stop-opacity=".72"/><stop offset=".38" stop-color="#8f6f92" stop-opacity=".55"/>'
        '<stop offset=".72" stop-color="#c98a84" stop-opacity=".5"/><stop offset="1" stop-color="#e5a668" stop-opacity=".6"/></linearGradient>'
        '<radialGradient id="kglow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".45" stop-color="#f2a95c" stop-opacity=".45"/>'
        '<stop offset="1" stop-color="#e59a62" stop-opacity="0"/></radialGradient>'
        '<linearGradient id="kstone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7ab95" stop-opacity=".6"/>'
        '<stop offset="1" stop-color="#8f8676" stop-opacity=".7"/></linearGradient>'
        '<linearGradient id="kwet" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d6f86" stop-opacity=".25"/>'
        '<stop offset=".5" stop-color="#8d8378" stop-opacity="0"/><stop offset="1" stop-color="#6e6576" stop-opacity=".3"/></linearGradient>'
        '<linearGradient id="kref" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2b25e" stop-opacity="0"/>'
        '<stop offset=".5" stop-color="#f2b25e" stop-opacity=".55"/><stop offset="1" stop-color="#f2b25e" stop-opacity="0"/></linearGradient>'
        '<linearGradient id="kwater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c4256" stop-opacity=".75"/>'
        '<stop offset="1" stop-color="#8b7d92" stop-opacity=".55"/></linearGradient>'
        '<linearGradient id="kfront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c907c" stop-opacity=".55"/>'
        '<stop offset=".25" stop-color="#6c6358" stop-opacity=".65"/><stop offset="1" stop-color="#4a433c" stop-opacity=".7"/></linearGradient>'
        '<linearGradient id="kgut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8170" stop-opacity=".6"/>'
        '<stop offset=".22" stop-color="#9fc2b0" stop-opacity=".55"/><stop offset=".6" stop-color="#5b8a78" stop-opacity=".65"/>'
        '<stop offset="1" stop-color="#2f5246" stop-opacity=".75"/></linearGradient>'
        '<radialGradient id="kwg"><stop offset="0" stop-color="#ffcf6e" stop-opacity=".95"/><stop offset=".5" stop-color="#f3a957" stop-opacity=".55"/><stop offset="1" stop-color="#e39a5c" stop-opacity="0"/></radialGradient>'
        '<radialGradient id="kcop"><stop offset="0" stop-color="#b8693e" stop-opacity=".6"/><stop offset="1" stop-color="#b8693e" stop-opacity="0"/></radialGradient>'
        '<linearGradient id="kgold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="160" spreadMethod="reflect">'
        '<stop offset="0" stop-color="#8a5a1c"/><stop offset=".3" stop-color="#c8902e"/><stop offset=".55" stop-color="#ecc565"/>'
        '<stop offset=".72" stop-color="#fbe7a8"/><stop offset=".8" stop-color="#fff6dc"/><stop offset="1" stop-color="#b47a26"/></linearGradient>'
        '<filter id="kblur8" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>'
    )
    body = (f'<g filter="url(#kwsky)">{sky}</g>'
            f'<g filter="url(#kwash)">{"".join(objs)}</g>'
            f'<g filter="url(#kwash2)">{"".join(st)}{"".join(ev)}</g>')
    return defs, body


# ---------- 組起來 ----------

def scene_bg():
    rnd = random.Random(2024)
    ink = Ink()
    dark = []      # 實心墨塊（窗、拱）
    light = []     # 白粉
    windows_lit = []
    draw_sky(ink)
    draw_veils(ink, rnd)
    dots = draw_city(ink, dark, rnd, windows_lit)
    sdots = Dots()
    gold = Ink()
    draw_gold_sky(gold)
    draw_sill(ink, light, sdots, rnd, gold)
    # 濕石上光的倒影：沿著縱深線的幾道長的描金細線（不是點，是流下來的光）
    for i in range(22):
        xf = L.GLOW[0] - 40 + rnd.gauss(0, 30) + (L.GLOW[0] - L.VP[0]) * 0.0
        xf = L.GLOW[0] + (L.GLOW[0] - L.VP[0]) * 0.22 + rnd.gauss(0, 26)
        y0 = L.SILL_BACK + 3 + rnd.uniform(0, 30)
        y1 = min(L.CH_BACK - 8, y0 + rnd.uniform(60, 210))
        n = 10
        pts = [(L.joint_x(xf, y0 + (y1 - y0) * j / n), y0 + (y1 - y0) * j / n) for j in range(n + 1)]
        wmax = rnd.uniform(0.7, 1.5) * (1 - abs(xf - L.GLOW[0] - 55) / 120)
        ribbon_line(gold, pts, lambda j, x, y: max(0, wmax) * math.sin(math.pi * j / n) ** 0.7 if nz.v(i * 2.7, j / 2.5) > 0.25 else 0)
    draw_eave(ink, light, sdots, rnd)
    wdefs, wbody = washes(windows_lit)
    defs = (wdefs + f_paper('kpap', 1200, 1200)
            + f_wash('kwash', 1200, 1200, seed=9, disp=9, edge=1.6)
            + f_wash('kwash2', 1200, 1200, seed=19, disp=7, edge=1.4)
            + '<filter id="kwsky" x="0" y="0" width="1200" height="1200" filterUnits="userSpaceOnUse">'
              '<feTurbulence type="fractalNoise" baseFrequency=".006 .02" numOctaves="3" seed="13" result="m"/>'
              '<feColorMatrix in="m" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.3 0 0 0 .2" result="ma"/>'
              '<feComposite in="SourceGraphic" in2="ma" operator="in"/></filter>')
    body = (f'<rect width="1200" height="1200" fill="{PAPER}"/>'
            + wbody
            + f'<path d="{ink.d()}" fill="{INK}"/>'
            + f'<path d="{"".join(dark)}" fill="{INK}"/>'
            + f'<path d="{gold.d()}" fill="url(#kgold)"/>'
            + dots.svg(INK) + sdots.svg(INK, .85)
            + f'<g fill="none" stroke="#fbf3e2" stroke-width="1.3" opacity=".85">{"".join(light)}</g>'
            + f'<rect width="1200" height="1200" filter="url(#kpap)" opacity=".4"/>')
    return svg_doc(1200, 1200, body, defs)


def capsule_poly(cx, cy, ang, s, young=False):
    """直立、微彎的圓柱形孢蒴＋尖喙的蓋；回傳 (身體多邊形, 蓋多邊形, 軸向量)。"""
    ca, sa = math.cos(ang), math.sin(ang)
    Ln, Wd = 10.5 * s, 2.7 * s
    if young:
        Ln, Wd = 8 * s, 1.8 * s
    body = []
    for i in range(11):
        t = i / 10
        w = Wd * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.15)) ** 0.6)
        body.append((t * Ln, w))
    P = lambda u, v: (cx + u * ca - v * sa, cy + u * sa + v * ca)
    poly = [P(u, v) for u, v in body] + [P(u, -v) for u, v in body[::-1]]
    beak = [P(Ln - 0.5, Wd * 0.75), P(Ln + 5 * s, 0.3), P(Ln - 0.5, -Wd * 0.75)]
    return poly, beak, (ca, sa, Ln, Wd)


def scene_moss():
    M = L.moss_model()
    rnd = random.Random(66)
    ink = Ink()
    dots = Dots()
    light = []
    fills = []
    bx, by = L.MOSS_BASE
    # 垂進溝裡的幾縷（先畫，在墊子後面）
    for (x0, y0, x1, y1) in M['strands']:
        ink.ribbon([(x0, y0), ((x0 + x1) / 2 + rnd.uniform(-2, 2), (y0 + y1) / 2), (x1, y1)], [0.4, 1.3, 0.3])
    # 蓮座：每顆先鋪一小塊綠（擋住後面的），再刻葉
    for (x, y, rad, rot0) in M['rosettes']:
        u = (x - bx) / L.MOSS_RX
        top = L.moss_top(x) or by
        lit = 1 - smooth(top, by + 8, y)          # 上面亮
        side = 0.5 + 0.5 * u                       # 右邊暗（光從左上）
        shade = clamp(0.25 + 0.55 * (1 - lit) + 0.3 * side)
        col = ['#9b9f5c', '#838a4e', '#6e7745', '#5a643c', '#485233', '#38422b'][min(5, int(shade * 6))]
        fills.append((col, f'M{J(x, y)}m-{fmt(rad)} 0a{fmt(rad)} {fmt(rad * 0.62)} 0 1 0 {fmt(2 * rad)} 0a{fmt(rad)} {fmt(rad * 0.62)} 0 1 0-{fmt(2 * rad)} 0'))
        nleaf = 7
        for k in range(nleaf):
            a = rot0 + 2 * math.pi * k / nleaf
            ex, ey = x + math.cos(a) * rad * 1.15, y + math.sin(a) * rad * 0.7 - rad * 0.15
            lower = math.sin(a) > 0.2
            w = (0.7 + 0.7 * shade) * (1.25 if lower else 0.8)
            ink.lens(x, y - rad * 0.1, ex, ey, w)
            # 葉尖的白毛（扭口蘚的透明毛尖）
            if not lower and lit > 0.45 and rnd.random() < 0.16:
                light.append(f'M{J(ex, ey)}l{J(math.cos(a) * 2.4, math.sin(a) * 1.5 - 0.6)}')
        dots.add(x, y - rad * 0.1, 1.2)
    # 墊子底部的暗：點刻
    for _ in range(420):
        x = rnd.uniform(bx - L.MOSS_RX, bx + L.MOSS_RX)
        t = L.moss_top(x)
        if t is None:
            continue
        y = rnd.uniform(t, by + 8)
        if rnd.random() < smooth(t, by + 8, y) * 0.9:
            dots.add(x, y, rnd.uniform(0.7, 1.5))
    # 孢蒴的柄與孢蒴
    caps, beaks = [], []
    for sp in M['setae']:
        pts = L.seta_path(sp)
        ink.ribbon(pts, [1.2 - 0.6 * i / 10 for i in range(11)])
        cx, cy = pts[-1]
        ang = math.atan2(pts[-1][1] - pts[-2][1], pts[-1][0] - pts[-2][0])
        poly, beak, (ca, sa, Ln, Wd) = capsule_poly(cx, cy, ang, sp['s'], sp['young'])
        caps.append(poly)
        beaks.append(beak)
        # 暗面的排線（右側），亮面留白
        for kk in range(1, 8):
            uu = Ln * kk / 8
            p0 = (cx + uu * ca + Wd * 0.95 * sa, cy + uu * sa - Wd * 0.95 * ca)
            p1 = (cx + uu * ca - Wd * 0.1 * sa, cy + uu * sa + Wd * 0.1 * ca)
            ink.lens(p0[0], p0[1], p1[0], p1[1], 0.75)
        half = len(poly) // 2
        ink.ribbon(poly[:half], [0.2] + [0.8] * (half - 2) + [0.2])
        ink.ribbon(poly[half:], [0.2] + [1.3] * (len(poly) - half - 2) + [0.2])
        ink.poly(beak)
        # 孢蒴口的一圈
        mx, my = cx + Ln * ca, cy + Ln * sa
        ink.lens(mx - Wd * sa, my + Wd * ca, mx + Wd * sa, my - Wd * ca, 1.1)
        if not sp['young']:
            light.append(f'M{J(cx + Ln * 0.25 * ca - Wd * 0.45 * sa, cy + Ln * 0.25 * sa + Wd * 0.45 * ca)}l{J(Ln * 0.5 * ca, Ln * 0.5 * sa)}')
    # 水珠
    for (x, y, rr) in M['drops'][::2] + [(p[-1][0] + 2, p[-1][1] + 3, 2.6) for p in caps[:3]]:
        fills.append(('#c9d6cf', f'M{J(x - rr, y)}a{fmt(rr)} {fmt(rr)} 0 1 0 {fmt(2 * rr)} 0a{fmt(rr)} {fmt(rr)} 0 1 0-{fmt(2 * rr)} 0'))
        pts = [(x + rr * math.cos(a), y + rr * math.sin(a)) for a in [math.pi * (-0.15 + 1.25 * i / 10) for i in range(11)]]
        ink.ribbon(pts, [0.1] + [0.85] * 9 + [0.1])
        light.append(f'M{J(x - rr * 0.4, y - rr * 0.35)}h.1')
    # 依顏色分組
    groups = {}
    order = []
    for col, d in fills:
        if col not in groups:
            groups[col] = []
            order.append(col)
        groups[col].append(d)
    fill_svg = ''.join(f'<path d="{"".join(groups[c])}" fill="{c}"/>' for c in order if c != '#c9d6cf')
    drop_svg = f'<path d="{"".join(groups.get("#c9d6cf", []))}" fill="#b9c8c4" opacity=".6"/>'
    cap_d = ''.join(pathd(p) for p in caps)
    beak_d = ''.join(pathd(p) for p in beaks)
    shape_d = pathd(M['outline'])
    setae_d = Ink()
    for sp in M['setae']:
        setae_d.ribbon(L.seta_path(sp), [1.9 - 0.8 * i / 10 for i in range(11)])
    defs = f_wash('kmw', 1200, 1200, seed=3, disp=5, edge=1.45) + \
        '<linearGradient id="kmg" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#9ca05e"/><stop offset=".55" stop-color="#61703f"/><stop offset="1" stop-color="#33402a"/></linearGradient>'
    body = (f'<path d="{shape_d}" fill="url(#kmg)"/>'
            + fill_svg
            + f'<g filter="url(#kmw)"><path d="{setae_d.d()}" fill="#9a3d22" opacity=".85"/>'
            f'<path d="{cap_d}" fill="#b4602c"/><path d="{beak_d}" fill="#6d3a1e"/></g>'
            + drop_svg
            + f'<path d="{ink.d()}" fill="{INK}"/>' + dots.svg(INK)
            + f'<path d="{"".join(light)}" stroke="#fbf5e6" stroke-width="1.1" stroke-linecap="round" fill="none"/>')
    xs = [p[0] for p in M['outline']] + [p[0] for c in caps + beaks for p in c]
    ys = [p[1] for p in M['outline']] + [p[1] for c in caps + beaks for p in c]
    bbox = [math.floor(min(xs)) - 4, math.floor(min(ys)) - 4, math.ceil(max(xs)) + 4, math.ceil(max(ys)) + 4]
    return svg_doc(1200, 1200, body, defs), bbox


def scene_rain(tileH=1200):
    """細刻線的雨；左上流進來的金光把左半邊的雨絲點亮（雨只上下移，所以金的那幾道一直在左邊）。"""
    rnd = random.Random(909)
    ink, gold = Ink(), Ink()
    for _ in range(270):
        x = rnd.uniform(-40, 1240)
        y = rnd.uniform(0, tileH)
        ln = rnd.uniform(22, 64)
        t = rnd.uniform(0.55, 1.25)
        dx = ln * 0.16
        lit = math.exp(-((x - 330) / 300.0) ** 2)
        tgt = gold if rnd.random() < 0.85 * lit else ink
        for oy in (0, -tileH):
            if y + oy + ln > 0 and y + oy < tileH:
                tgt.lens(x, y + oy, x + dx, y + oy + ln, t * (1.15 if tgt is gold else 1))
    defs = ('<linearGradient id="krg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="40" y2="160" spreadMethod="reflect">'
            '<stop offset="0" stop-color="#a8701f"/><stop offset=".5" stop-color="#f2cf78"/><stop offset=".7" stop-color="#fff2c8"/><stop offset="1" stop-color="#c8902e"/></linearGradient>')
    body = (f'<path d="{ink.d()}" fill="#3a3346" opacity=".6"/>'
            f'<path d="{gold.d()}" fill="url(#krg)" opacity=".9"/>')
    return svg_doc(1200, tileH, body, defs)


def scene_drip():
    ink = Ink()
    light = []
    wash = []
    for x, ln, r in L.DRIPS:
        y0 = L.GUTTER_BOT - 1
        cy = y0 + ln + r
        # 水滴外形：上面細、下面圓
        pts = []
        for i in range(21):
            a = -math.pi / 2 + 2 * math.pi * i / 20
            px = x + r * math.cos(a)
            py = cy + r * math.sin(a)
            if py < cy:
                k = (cy - py) / r
                px = x + (px - x) * (1 - k) ** 1.4
                py = cy - (cy - py) * (ln + r) / r
            pts.append((px, py))
        wash.append(pathd(pts))
        # 右下的墨線（暗面），左上留白
        arc = [(x + r * math.cos(a), cy + r * math.sin(a)) for a in [math.pi * (-0.2 + 1.05 * i / 10) for i in range(11)]]
        ink.ribbon(arc, [0.1, 0.6, 1.0, 1.3, 1.5, 1.5, 1.3, 1.0, 0.7, 0.4, 0.1])
        ink.ribbon([(x - r * 0.15, y0 + 1), (x + r * 0.55, y0 + ln * 0.6), (x + r * 0.95, cy - r * 0.2)], [0.2, 0.7, 0.6])
        ink.ribbon([(x - r * 0.95, cy + r * 0.1), (x - r * 0.5, y0 + ln * 0.6), (x, y0 + 1)], [0.3, 0.5, 0.1])
        # 下半的反光：短排線
        for k in range(3):
            yy = cy + r * (0.15 + 0.22 * k)
            ww = r * math.sqrt(max(0, 1 - ((yy - cy) / r) ** 2)) * 0.8
            ink.lens(x - ww * 0.2, yy, x + ww, yy - 0.5, 0.6)
        light.append(f'<ellipse cx="{x - r * 0.38:.1f}" cy="{cy - r * 0.3:.1f}" rx="{r * 0.22:.1f}" ry="{r * 0.34:.1f}"/>')
    defs = '<linearGradient id="kdg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7c3c8" stop-opacity=".5"/><stop offset="1" stop-color="#f0b46a" stop-opacity=".75"/></linearGradient>'
    body = (f'<path d="{"".join(wash)}" fill="url(#kdg)"/>'
            f'<path d="{ink.d()}" fill="{INK}"/>'
            f'<g fill="#fffaf0">{"".join(light)}</g>')
    return svg_doc(1200, 1200, body, defs)


# ---------- 圖鑑頁的紙（甲） ----------
import pageframe as PF  # noqa: E402

KGOLD = [('#7a4a14', 0), ('#b8812c', .22), ('#e2b356', .45), ('#f6dc96', .62), ('#fff4d6', .7), ('#d9a444', .82), ('#8a5a1c', 1)]


def page_paper():
    W, H = PF.PW, PF.PH
    rnd = random.Random(1758)
    gold_stops = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for c, o in KGOLD)
    defs = (f'<linearGradient id="kpg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="180" spreadMethod="reflect">{gold_stops}</linearGradient>'
            '<radialGradient id="kpv" cx=".5" cy=".46" r=".75"><stop offset=".55" stop-color="#e9d9b6" stop-opacity="0"/>'
            '<stop offset="1" stop-color="#c9ad7e" stop-opacity=".55"/></radialGradient>'
            '<radialGradient id="kfox"><stop offset="0" stop-color="#a0682e" stop-opacity=".55"/><stop offset=".55" stop-color="#b07a3e" stop-opacity=".25"/>'
            '<stop offset="1" stop-color="#b07a3e" stop-opacity="0"/></radialGradient>'
            + f_paper('kpp', W, H, seed=8, alpha=1.0)
            + f'<filter id="kps" x="0" y="0" width="{W}" height="{H}" filterUnits="userSpaceOnUse">'
              '<feTurbulence type="fractalNoise" baseFrequency=".0045" numOctaves="4" seed="17" result="n"/>'
              '<feColorMatrix in="n" values="0 0 0 0 .62 0 0 0 0 .48 0 0 0 0 .28 1.1 0 0 0 -.5"/></filter>'
            + f'<filter id="kpe" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.3"/></filter>')
    o = []
    o.append(f'<rect width="{W}" height="{H}" fill="{PAPER}"/>')
    o.append(f'<rect width="{W}" height="{H}" filter="url(#kps)" opacity=".3"/>')
    o.append(f'<rect width="{W}" height="{H}" fill="url(#kpv)"/>')
    # 狐斑：大多在邊上
    fox = []
    for _ in range(34):
        side = rnd.random()
        if side < 0.6:
            x = rnd.choice([rnd.uniform(10, 120), rnd.uniform(W - 120, W - 10)])
            y = rnd.uniform(10, H - 10)
        else:
            x = rnd.uniform(10, W - 10)
            y = rnd.choice([rnd.uniform(10, 140), rnd.uniform(H - 140, H - 10)])
        r = rnd.uniform(2, 9) if rnd.random() < 0.85 else rnd.uniform(10, 18)
        fox.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}"/>')
    for _ in range(7):
        fox.append(f'<circle cx="{rnd.uniform(200, 1000):.0f}" cy="{rnd.uniform(900, 1650):.0f}" r="{rnd.uniform(1.5, 4):.1f}"/>')
    o.append(f'<g fill="url(#kfox)">{"".join(fox)}</g>')
    # 版痕：壓過的那一塊紙比較平、比較亮；四邊一道凹痕（下右暗、上左亮）
    px0, py0, px1, py1 = 66, 76, 1134, 1724
    o.append(f'<rect x="{px0}" y="{py0}" width="{px1 - px0}" height="{py1 - py0}" rx="9" fill="#f5ebd6" opacity=".55"/>')
    o.append(f'<rect x="{px0}" y="{py0}" width="{px1 - px0}" height="{py1 - py0}" rx="9" fill="#d8c29c" opacity=".1"/>')
    o.append(f'<path d="M{px0 + 9} {py1 + 1.6}H{px1 - 9}Q{px1 + 1.6} {py1 + 1.6} {px1 + 1.6} {py1 - 9}V{py0 + 9}" stroke="#a98e64" stroke-width="2.4" fill="none" opacity=".55" filter="url(#kpe)"/>')
    o.append(f'<path d="M{px0 - 1} {py1 - 9}V{py0 + 9}Q{px0 - 1} {py0 - 1} {px0 + 9} {py0 - 1}H{px1 - 9}" stroke="#fffaf0" stroke-width="1.6" fill="none" opacity=".9"/>')
    o.append(f'<rect x="{px0 + 1.5}" y="{py0 + 1.5}" width="{px1 - px0 - 3}" height="{py1 - py0 - 3}" rx="8" fill="none" stroke="#c3a678" stroke-width="1" opacity=".5"/>')
    # 墨線框：外粗、內細，中間一條描金的紋樣帶
    ink = Ink()
    R1 = (104, 116, 1096, 1684)
    R2 = (113, 125, 1087, 1675)
    BC = (133, 145, 1067, 1655)
    R3 = (153, 165, 1047, 1635)
    R4 = (160, 172, 1040, 1628)

    def rect_ring(r, w):
        x0, y0, x1, y1 = r
        h = w / 2
        ink.raw(f'M{J(x0 - h, y0 - h)}H{fmt(x1 + h)}V{fmt(y1 + h)}H{fmt(x0 - h)}Z'
                f'M{J(x0 + h, y0 + h)}V{fmt(y1 - h)}H{fmt(x1 - h)}V{fmt(y0 + h)}Z')

    rect_ring(R1, 3.6)
    rect_ring(R2, 1.0)
    rect_ring(R3, 1.0)
    rect_ring(R4, 0.6)
    gold_lines, gold_fill = [], []
    spirals, leaves, corners, stems = PF.band_motifs(*BC, unit=104)
    for (cx, cy, R, cw, st) in spirals:
        pts = PF.spiral_pts(cx, cy, 11.5, 2.6, cw, start=st)
        gold_lines.append('M' + ' '.join(J(x, y) for x, y in pts))
    for (xa, ya, xb, yb) in stems:
        gold_lines.append(f'M{J(xa, ya)}L{J(xb, yb)}')
    for (x, y, ang) in leaves:
        gold_fill.append(pathd(PF.leaf_poly(x, y, ang, 15, 4.2)))
    # 角：方塊螺旋，外面一個墨線小方框
    for (cx, cy) in corners:
        ink.raw(f'M{J(cx - 20, cy - 20)}h40v40h-40Z' f'M{J(cx - 18.8, cy - 18.8)}v37.6h37.6v-37.6Z')
        sq = PF.square_spiral(cx, cy, 14, 3)
        gold_lines.append('M' + ' '.join(J(x, y) for x, y in sq))
    # 版內四角：墨刻的兩道同心四分之一弧＋三個描金螺旋（大→小）＋沿邊的月桂
    for (cx, cy, sx, sy) in [(R4[0], R4[1], 1, 1), (R4[2], R4[1], -1, 1), (R4[2], R4[3], -1, -1), (R4[0], R4[3], 1, -1)]:
        for rr, w in ((58, 1.4), (64, 0.6)):
            pts = [(cx + sx * rr * math.cos(math.pi / 2 * i / 16), cy + sy * rr * math.sin(math.pi / 2 * i / 16)) for i in range(17)]
            ink.ribbon(pts, [0.15] + [w] * 15 + [0.15])
        for (d, R, cw) in ((24, 13, True), (44, 8.5, False), (60, 6, True)):
            spi = PF.spiral_pts(cx + sx * d * 0.74, cy + sy * d * 0.74, R, 2.5, cw if sx * sy > 0 else not cw, start=math.atan2(sy, sx))
            gold_lines.append('M' + ' '.join(J(x, y) for x, y in spi))
        for along in (0, 1):
            for j in range(4):
                t = 74 + j * 17
                x = cx + (sx * t if along == 0 else sx * 6)
                y = cy + (sy * 6 if along == 0 else sy * t)
                base = (0 if sx > 0 else math.pi) if along == 0 else (math.pi / 2 if sy > 0 else -math.pi / 2)
                for s_ in (1, -1):
                    gold_fill.append(pathd(PF.leaf_poly(x, y, base + s_ * 0.6, 13, 3.6)))
            gold_lines.append(f'M{J(cx + sx * 66, cy + sy * 6)}h{fmt(sx * 64)}' if along == 0 else f'M{J(cx + sx * 6, cy + sy * 66)}v{fmt(sy * 64)}')
    # 蠑螈下方的分隔：一道墨線，中間一枝描金月桂＋兩個螺旋
    sy_ = 900
    ink.ribbon([(330, sy_), (600, sy_ - 0.5), (870, sy_)], [0.1, 1.4, 0.1])
    for sgn in (1, -1):
        gold_lines.append(f'M{J(600 + sgn * 8, sy_)}h{fmt(sgn * 74)}')
        for j in range(4):
            x = 600 + sgn * (16 + j * 17)
            base = 0 if sgn > 0 else math.pi
            for s_ in (1, -1):
                gold_fill.append(pathd(PF.leaf_poly(x, sy_, base + s_ * 0.58, 15 - j, 4.0 - 0.3 * j)))
    for sx2 in (-1, 1):
        spi = PF.spiral_pts(600 + sx2 * 98, sy_, 10, 2.5, sx2 > 0, start=0 if sx2 > 0 else math.pi)
        gold_lines.append('M' + ' '.join(J(x, y) for x, y in spi))
    gold_fill.append(f'M{J(600 - 5.5, sy_)}a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0')
    # 題字區下緣的短線
    ink.ribbon([(470, 1206), (600, 1205.6), (730, 1206)], [0.1, 1.0, 0.1])
    # 下一階剪影的橢圓框：雙墨線＋描金月桂花環
    fr = PF.LAYOUT['next']['frame']
    cx, cy, rx, ry = fr['cx'], fr['cy'], fr['rx'], fr['ry']
    for (dr, w) in [(0, 1.8), (7, 0.7)]:
        pts = [(cx + (rx - dr) * math.cos(2 * math.pi * i / 90), cy + (ry - dr) * math.sin(2 * math.pi * i / 90)) for i in range(91)]
        ink.ribbon(pts, [w] * 91)
    for i in range(40):
        a = 2 * math.pi * i / 40
        x, y = cx + (rx + 9) * math.cos(a), cy + (ry + 9) * math.sin(a)
        tang = math.atan2((ry + 9) * math.cos(a), -(rx + 9) * math.sin(a))
        side_ = 1 if (i < 10 or i >= 30) else -1
        for s_ in (1, -1):
            gold_fill.append(pathd(PF.leaf_poly(x, y, tang + (0 if side_ > 0 else math.pi) + s_ * 0.6, 14, 3.8)))
    gold_lines.append(f'M{J(cx + rx + 9, cy)}' + ''.join(f'L{J(cx + (rx + 9) * math.cos(2 * math.pi * i / 90), cy + (ry + 9) * math.sin(2 * math.pi * i / 90))}' for i in range(1, 91)))
    # 合起來
    gfill = ''.join(p for p in gold_fill if p and p[0] != '<')
    # 描金不套濾鏡（WebKit 會把濾鏡底下的細線算糊）
    o.append(f'<path d="{"".join(gold_lines)}" stroke="url(#kpg)" stroke-width="1.9" stroke-linecap="round" fill="none"/>'
             f'<path d="{gfill}" fill="url(#kpg)"/>')
    o.append(f'<path d="{"".join(gold_lines)}" stroke="#5a3a10" stroke-width=".35" fill="none" opacity=".5"/>')
    o.append(f'<path d="{ink.d()}" fill="{INK}" fill-rule="evenodd"/>')
    o.append(f'<rect width="{W}" height="{H}" filter="url(#kpp)" opacity=".38"/>')
    man = dict(PF.LAYOUT)
    man = json_ready(man)
    man.update({
        "plateMark": [px0, py0, px1, py1],
        "frame": {"outer": list(R1), "inner": list(R4)},
        "rules": {"underCreature": sy_, "underTitle": 1206},
        "ink": INK, "paper": PAPER,
        "_說明": "creature＝蠑螈 1200×900 圖的位置（左上 x,y、寬 w、高 h）；title＝名字與學名；text＝外形與記事；next＝下一階黑剪影（1200×900 圖放進 x,y,w,h，外面已經畫好橢圓框）。SVG 裡沒有字。",
    })
    return svg_doc(W, H, ''.join(o), defs), man


def json_ready(d):
    import copy
    return copy.deepcopy(d)
