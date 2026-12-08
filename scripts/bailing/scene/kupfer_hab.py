# 甲 kupfer：觀測鏡的另外兩處棲地＋三處共用的霧與露台夜空（三、10，編輯部自訂）
# 跟窗簷（kupfer.py 的 scene_bg）同一套：手工紙 → 透明水彩（積邊）→ 雕版墨線（收尖長條、排線、點刻）→ 描金 → 紙紋。
# 細節一律是向量；濾鏡只給本來就柔的東西（水彩積邊、紙紋、霧）——iPhone 的 <img> 濾鏡用 CSS 像素算，底下的線會糊。
# 單位：場景 viewBox 0 0 1200 1200，之後被圓形鏡片裁成圓（圓心 600,600，半徑 600）。光一律從左上來（跟窗簷一樣）。
# 大小：每張原始 ≤ 400 KB（窗簷那張 746 KB）。省法：排線先「拉直」（寬度、位置差不多的點合併），水彩一片葉子一塊不是一刀一塊。
import math
import random

from common import (Ink, Dots, Noise, J, fmt, svg_doc, rect_poly, smooth, clamp, pathd, bezier, scan, rot,
                    iv_union, iv_sub)
from kupfer import INK, PAPER, f_paper, f_wash

GOLD_DEFS = ('<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="160" spreadMethod="reflect">'
             '<stop offset="0" stop-color="#8a5a1c"/><stop offset=".3" stop-color="#c8902e"/><stop offset=".55" stop-color="#ecc565"/>'
             '<stop offset=".72" stop-color="#fbe7a8"/><stop offset=".8" stop-color="#fff6dc"/><stop offset="1" stop-color="#b47a26"/></linearGradient>')

SIZES = []   # (標籤, 墨線累計字數)：調大小時看哪一段最胖


def mark(tag, *inks):
    SIZES.append((tag, sum(len(p) for k in inks for p in k.parts)))


# ---------- 省字的排線 ----------

def simplify(pts, ws, ptol=0.45, wtol=0.13):
    """沿線把「位置與寬度都能用前後兩點內插」的點拿掉。"""
    n = len(pts)
    if n <= 2:
        return pts, ws
    keep = [0]
    a = 0
    j = 2
    while j < n:
        ok = True
        ax, ay = pts[a]
        bx, by = pts[j]
        L = math.hypot(bx - ax, by - ay) or 1e-9
        for k in range(a + 1, j):
            t = ((pts[k][0] - ax) * (bx - ax) + (pts[k][1] - ay) * (by - ay)) / (L * L)
            dist = abs((pts[k][0] - ax) * (by - ay) - (pts[k][1] - ay) * (bx - ax)) / L
            wi = ws[a] + (ws[j] - ws[a]) * clamp(t)
            if dist > ptol or abs(wi - ws[k]) > wtol:
                ok = False
                break
        if ok:
            j += 1
        else:
            keep.append(j - 1)
            a = j - 1
            j = a + 2
    keep.append(n - 1)
    return [pts[i] for i in keep], [ws[i] for i in keep]


def rl(ink, pts, wfun, ptol=0.45, wtol=0.13):
    """ribbon_line（common）＋拉直。wfun(i,x,y) <= 0.08 斷開，斷處收尖。"""
    run_p, run_w = [], []

    def flush():
        if len(run_p) >= 2:
            ws = list(run_w)
            ws[0] = min(ws[0], 0.15)
            ws[-1] = min(ws[-1], 0.15)
            p2, w2 = simplify(run_p, ws, ptol, wtol)
            ink.ribbon(p2, w2)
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


def hatch2(ink, polys, ang, spacing, wfun, exclude=(), step=12.0, wave=None, pad=0.0, phase=0.0, ptol=0.45):
    """common.hatch 的省字版（線拉直）。"""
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
            rl(ink, pts, lambda i, x, y: wfun(x, y), ptol)
        v += spacing(v) if callable(spacing) else spacing


def frame(defs, washes, ink, gold, dots_svg, light, pid, extra_top=''):
    """把一張場景組起來（層次照 kupfer.scene_bg）。"""
    d = (defs + GOLD_DEFS.format(id=pid + 'gold') + f_paper(pid + 'pap', 1200, 1200)
         + f_wash(pid + 'wash', 1200, 1200, seed=9, disp=9, edge=1.6)
         + f_wash(pid + 'wash2', 1200, 1200, seed=19, disp=7, edge=1.4))
    body = (f'<rect width="1200" height="1200" fill="{PAPER}"/>'
            + washes
            + f'<path d="{ink.d()}" fill="{INK}"/>'
            + (f'<path d="{gold.d()}" fill="url(#{pid}gold)"/>' if gold else '')
            + dots_svg
            + (f'<g fill="none" stroke="#fbf3e2" stroke-width="1.3" stroke-linecap="round" opacity=".85">{"".join(light)}</g>' if light else '')
            + extra_top
            + f'<rect width="1200" height="1200" filter="url(#{pid}pap)" opacity=".4"/>')
    return svg_doc(1200, 1200, body, d)


def pathi(pts, step=1):
    """水彩用的多邊形：整數座標（水彩本來就會被積邊濾鏡推開幾個單位）。"""
    pts = pts[::step] if step > 1 else pts
    out, last = [], None
    for x, y in pts:
        p = (round(x), round(y))
        if p != last:
            out.append(p)
            last = p
    return 'M' + ' '.join(f'{x} {y}' for x, y in out).replace(' -', '-') + 'Z'


def group_fills(items):
    """[(顏色, 透明度, d)] → 同色併成一條 path。"""
    g, order = {}, []
    for col, op, d in items:
        k = (col, op)
        if k not in g:
            g[k] = []
            order.append(k)
        g[k].append(d)
    return ''.join(f'<path d="{"".join(g[k])}" fill="{k[0]}" opacity="{k[1]}"/>' for k in order)


def lens_dot(dots, x, y, s):
    dots.add(x, y, s)


# ---------- 植物（兩處共用） ----------

def frond(seed, cx, cy, ang, ln, droop, leaf_k=1.0):
    """一片羽狀的葉（棕櫚或蕨）：彎的葉軸＋兩排小葉。回傳 (葉軸點列, 小葉[(x0,y0,x1,y1,寬)], 外包多邊形)。"""
    r = random.Random(seed)
    dx, dy = math.cos(ang), math.sin(ang)
    m = 16
    pts = []
    for i in range(m + 1):
        t = i / m
        pts.append((cx + dx * ln * t, cy + dy * ln * t + droop * ln * t * t * (0.55 + 0.45 * abs(dx))))
    leaf, tips = [], {1: [], -1: []}
    nl = int(ln / 9.5)
    for i in range(2, nl):
        t = i / nl
        idx = t * m
        j = min(m - 1, int(idx))
        f = idx - j
        px = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f
        py = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f
        tx, ty = pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]
        tl = math.hypot(tx, ty) or 1
        tx, ty = tx / tl, ty / tl
        ll = (0.09 + 0.08 * math.sin(math.pi * min(1, t * 1.15))) * ln * leaf_k * r.uniform(0.85, 1.1)
        for side in (1, -1):
            a2 = math.atan2(ty, tx) + side * (0.95 - 0.35 * t)
            ex = px + math.cos(a2) * ll
            ey = py + math.sin(a2) * ll + ll * 0.35
            leaf.append((px, py, ex, ey, (1.0 + 0.6 * math.sin(math.pi * t)) * min(1.0, ln / 200)))
            tips[side].append((ex, ey))
    env = [pts[0]] + tips[1][::2] + [pts[-1]] + tips[-1][::-2]
    return pts, leaf, env


def draw_frond(ink, fills, light, fr, col, op='.55', wk=1.0, clip=None, rib=2.2):
    pts, leaf, env = fr
    for (x0, y0, x1, y1, w) in leaf:
        if clip and (clip(x1, y1) or clip(x0, y0)):
            continue
        ink.lens(x0, y0, x1, y1, w * 1.05 * wk)
    if clip:
        env = [p for p in env if not clip(*p)]
        n = len(pts)
        for i, p in enumerate(pts):
            if clip(*p):
                n = i
                break
        ws = [rib - (rib - 0.4) * i / (len(pts) - 1) for i in range(len(pts))][:n]
        pts = pts[:n]
        if n >= 2:
            ws[-1] = 0.2
    else:
        ws = [rib - (rib - 0.4) * i / (len(pts) - 1) for i in range(len(pts))]
    if len(env) >= 3:
        fills.append((col, op, pathi(env)))
    if len(pts) >= 2:
        ink.ribbon(pts, ws)
    if light is not None:
        light.append('<path d="M' + ' '.join(J(x, y - 1.2) for x, y in pts[:9]) + '" stroke-width=".8"/>')


def fan_leaf(ink, fills, cx, cy, R, a_from, a_to, nseg, seed, cols=('#5f7d48', '#7f9a58')):
    """扇葉棕的一片扇：放射的長條，末端三成往下垂；一緣一刀、褶裡一條細線、隔條加短排線。"""
    r = random.Random(seed)
    for k in range(nseg):
        a = a_from + (a_to - a_from) * k / (nseg - 1)
        ln = R * r.uniform(0.86, 1.0)
        pts = []
        for i in range(9):
            t = i / 8
            hang = max(0.0, t - 0.62) ** 2 * ln * 0.9
            pts.append((cx + math.cos(a) * ln * t, cy + math.sin(a) * ln * t + hang))
        w = r.uniform(9, 13) * R / 150
        n = len(pts)
        left, right = [], []
        for i in range(n):
            if i == 0:
                dx, dy = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
            else:
                dx, dy = pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]
            L_ = math.hypot(dx, dy) or 1
            nx, ny = -dy / L_, dx / L_
            ww = w * math.sin(math.pi * min(1, (i / (n - 1)) * 0.85 + 0.12)) * (0.4 + 0.6 * i / (n - 1))
            left.append((pts[i][0] + nx * ww, pts[i][1] + ny * ww))
            right.append((pts[i][0] - nx * ww, pts[i][1] - ny * ww))
        fills.append((cols[k % 2], '.55', pathi(left + right[::-1])))
        ink.ribbon(right, [0.2] + [1.3] * (n - 2) + [0.2])
        ink.ribbon(pts, [0.2] + [0.6] * (n - 2) + [0.2])
        if k % 2 == 0:
            for i in range(3, n - 1):
                ink.lens(pts[i][0], pts[i][1], right[i][0], right[i][1], 0.6)


def blade_leaf(ink, fills, x, y, ang, ln, wd, col, op='.6', curl=0.25):
    """一枚長披針形的葉（蜘蛛抱蛋那種）：中肋＋一側排線。"""
    pts = []
    for i in range(13):
        t = i / 12
        a = ang + curl * t * t
        pts.append((x + math.cos(ang) * ln * t + math.cos(a) * 0, y + math.sin(ang) * ln * t + curl * ln * t * t * 0.9))
    left, right = [], []
    for i, (px, py) in enumerate(pts):
        t = i / 12
        if i < 12:
            dx, dy = pts[i + 1][0] - px, pts[i + 1][1] - py
        else:
            dx, dy = px - pts[i - 1][0], py - pts[i - 1][1]
        L_ = math.hypot(dx, dy) or 1
        nx, ny = -dy / L_, dx / L_
        w = wd * math.sin(math.pi * min(1.0, t * 1.05)) ** 0.8
        left.append((px + nx * w, py + ny * w))
        right.append((px - nx * w, py - ny * w))
    fills.append((col, op, pathi(left + right[::-1])))
    ink.ribbon(left, [0.2] + [0.9] * 11 + [0.2])
    ink.ribbon(right, [0.2] + [1.6] * 11 + [0.2])
    ink.ribbon(pts, [1.2] + [0.8] * 11 + [0.2])
    for i in range(2, 12):
        a, b = pts[i], right[i]
        ink.lens(a[0], a[1], a[0] + (b[0] - a[0]) * 0.9, a[1] + (b[1] - a[1]) * 0.9 + 3, 0.6)


# ======================================================================
#  溫室林緣 edge：美泉宮棕櫚溫室裡，步道邊的植栽床（鑄鐵玻璃、棕櫚與蕨、花盆、銅架）
# ======================================================================

class E:
    VP = (520.0, 380.0)      # 地磚的消失點（眼睛的高度）
    GLASS_BOT = 520.0        # 玻璃牆的下緣（矮牆的頂）
    WALL_BOT = 560.0         # 矮牆下緣（被植栽擋住大半）
    CURB_TOP = 612.0         # 床緣石的頂面
    CURB_FACE = 626.0        # 床緣石的正面
    PATH_BACK = 640.0        # 步道的遠緣
    LIGHT = (380.0, 860.0)   # 從左上斜照進來的光落在步道上的地方（生靈站在光裡）
    STAND = (170, 640, 790, 960)   # 生靈站的地方：前景的東西不放進來
    FEET = 930.0
    CENTER = 470.0


nze = Noise(131)
nze2 = Noise(177)

E_RIBS = [-330, -110, 110, 330, 550, 770, 990, 1210, 1430]
E_NBARS = 11


def e_rib_x(x0, y):
    """玻璃牆的鑄鐵肋：越往上越往中間收（從裡面仰看拱頂）。"""
    t = clamp((E.GLASS_BOT - y) / E.GLASS_BOT)
    return 600 + (x0 - 600) * (1 - 0.34 * t * t)


def e_bar_y(i, x):
    """第 i 道橫的玻璃條：兩邊高、中間低（拱頂裡面看出去的那一圈）。"""
    return E.GLASS_BOT - 18 - i * (46 + i * 5.5) - 0.00011 * (x - 600) ** 2 * (1 + i * 0.22)


def e_floor_d(x, y):
    """步道的深淺（0 亮、1 暗）。"""
    d = 0.56 + 0.3 * (nze2.fbm(x / 200.0, y / 60.0, 3) - 0.5)
    d += 0.4 * (1 - smooth(E.PATH_BACK, E.PATH_BACK + 80, y))     # 床緣下的影
    gx, gy = (x - E.LIGHT[0]) / 330.0, (y - E.LIGHT[1]) / 180.0
    d -= 0.62 * math.exp(-(gx * gx + gy * gy))
    d += 0.38 * smooth(500, 860, abs(x - 480) + (y - 640) * 0.3)  # 四邊暗
    return clamp(d)


def edge_bg():
    SIZES.clear()
    rnd = random.Random(1882)
    ink, gold = Ink(), Ink()
    dots = Dots()
    light = []
    W, W2 = [], []          # 水彩：遠景（積邊重）、前景
    F = []                  # 葉子的淡彩（同色併）
    F2 = []                 # 前景葉子的淡彩

    # ---------- 玻璃牆與鑄鐵 ----------
    out_trees = [(80, 470, 120), (260, 440, 140), (470, 470, 110), (700, 430, 150), (930, 455, 130), (1120, 470, 110)]
    W.append(f'<rect x="-10" y="-10" width="1220" height="{E.GLASS_BOT + 10:.0f}" fill="url(#kegl)"/>')
    W.append('<g fill="#8fa39a" opacity=".42">' + ''.join(
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rr}" ry="{rr * 0.62:.0f}"/>' for cx, cy, rr in out_trees) + '</g>')
    glass = rect_poly(-10, -10, 1210, E.GLASS_BOT)

    def glass_d(x, y):
        d = 0.2 + 0.32 * nze.fbm(x / 260.0, y / 120.0, 3)
        d += 0.25 * smooth(E.GLASS_BOT - 170, E.GLASS_BOT, y)
        d += 0.2 * (1 - smooth(0, 140, y))
        d -= 0.38 * math.exp(-(((x - 0.62 * y) - 90) / 160.0) ** 2)   # 斜進來的光束
        return clamp(d)

    hatch2(ink, [glass], 0.0, 7.2, lambda x, y: (glass_d(x, y) - 0.22) * 1.7 if glass_d(x, y) > 0.26 else 0, step=22,
           wave=lambda u, v: (nze2.v(u / 90, v / 20) - 0.5) * 1.2)
    for cx, cy, rr in out_trees:
        for _ in range(int(rr * 0.55)):
            a = rnd.uniform(0, 2 * math.pi)
            q = math.sqrt(rnd.random())
            x, y = cx + math.cos(a) * rr * q, cy + math.sin(a) * rr * 0.62 * q
            if y < E.GLASS_BOT - 4:
                dots.add(x, y, 0.8 + 0.7 * rnd.random())
    mark('玻璃排線', ink)
    for i in range(E_NBARS):
        pts = [(x, e_bar_y(i, x)) for x in range(-20, 1230, 40)]
        if max(p[1] for p in pts) < -10:
            continue
        p2, w2 = simplify(pts, [1.7 - i * 0.07] * len(pts), 0.4)
        ink.ribbon(p2, w2)
        light.append('<path d="M' + ' '.join(J(x, y + 1.6) for x, y in pts[::3]) + '" stroke-width=".8" opacity=".6"/>')
    for k in range(len(E_RIBS) - 1):
        xa = (E_RIBS[k] + E_RIBS[k + 1]) / 2
        pts = [(e_rib_x(xa, y), y) for y in range(int(E.GLASS_BOT), -20, -40)]
        ink.ribbon(pts, [1.2] * len(pts))
    rib_fill = []
    for x0 in E_RIBS:
        ys = list(range(int(E.GLASS_BOT) + 2, -30, -30))
        pts = [(e_rib_x(x0, y), y) for y in ys]
        ws = [9.5 - 4.2 * (1 - y / E.GLASS_BOT) for y in ys]
        ink.ribbon([(x - 1.8, y) for x, y in pts], [w * 0.35 for w in ws])
        ink.ribbon([(x + 3.2, y) for x, y in pts], [w * 0.6 for w in ws])
        light.append('<path d="M' + ' '.join(J(x - 0.6, y) for x, y in pts[::2]) + '" stroke-width="1.1"/>')
        rib_fill.append(pathd([(x - 2.5, y) for x, y in pts] + [(x + 5.5, y) for x, y in pts[::-1]]))
        # 肋與橫條交叉處：鍍金的鉚花
        for i in range(0, E_NBARS, 2):
            yy = e_bar_y(i, x0)
            if yy < 12:
                continue
            xx = e_rib_x(x0, yy)
            for kk in range(8):
                a = kk * math.pi / 4
                gold.lens(xx, yy, xx + math.cos(a) * 6.5, yy + math.sin(a) * 6.5, 1.6)
            dots.add(xx, yy, 2.6)
    W.append(f'<path d="{"".join(rib_fill)}" fill="#46514c" opacity=".55"/>')
    # 玻璃頂上的鑄鐵花飾（拱的頂端一圈渦捲，描金）
    for x0 in (330, 770):
        cx_, cy_ = e_rib_x(x0, 40), 40
        for sgn in (1, -1):
            pts = []
            for i in range(34):
                t = i / 33 * 2.1 * 2 * math.pi
                rr = 22 * math.exp(-0.26 * t)
                pts.append((cx_ + sgn * (30 + math.cos(t) * rr), cy_ + 30 + math.sin(t) * rr))
            gold.ribbon(pts, [2.4 - 1.6 * i / 33 for i in range(34)])
    mark('鑄鐵', ink)
    # 斜流進來的金光（跟窗簷那束同方向：左上 → 右下）
    for i in range(26):
        t = i / 25
        x0 = -240 + t * 600
        y0 = -10
        ln = 540 + 280 * math.sin(t * math.pi)
        ang = math.atan2(1.0, 0.62)
        x1, y1 = x0 + math.cos(ang) * ln, y0 + math.sin(ang) * ln
        n = 16
        pts = [(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n) for j in range(n + 1)]
        rl(gold, pts, lambda j, x, y: (0.18 + 0.6 * math.sin(math.pi * j / n)) * (0.55 + 0.45 * nze.v(i * 1.9, j / 3.0))
           if nze.v(i * 3.3, j / 2.4) > 0.32 and y < E.GLASS_BOT + 40 else 0, ptol=0.6, wtol=0.2)

    # ---------- 矮牆、植栽床 ----------
    wall = rect_poly(-10, E.GLASS_BOT, 1210, E.WALL_BOT)
    hatch2(ink, [wall], 0.0, 3.2, lambda x, y: 0.9 + 0.3 * nze.v(x / 30, y / 8), step=30)
    ink.ribbon([(-10, E.GLASS_BOT + 0.5), (1210, E.GLASS_BOT + 0.5)], [2.2, 2.2])
    W.append(f'<rect x="-10" y="{E.GLASS_BOT}" width="1220" height="{E.WALL_BOT - E.GLASS_BOT}" fill="#7d5a48" opacity=".55"/>')
    bed = rect_poly(-10, E.WALL_BOT - 4, 1210, E.CURB_TOP)
    W.append(f'<rect x="-10" y="{E.WALL_BOT - 4}" width="1220" height="{E.CURB_TOP - E.WALL_BOT + 4}" fill="#3f4a30" opacity=".62"/>')
    hatch2(ink, [bed], 0.0, 2.5, lambda x, y: 1.25 + 0.4 * nze.v(x / 20, y / 6), step=30)
    hatch2(ink, [bed], -0.7, 4.0, lambda x, y: 0.8, step=20)
    mark('矮牆床', ink)

    # ---------- 樹蕨（左中，冠在玻璃前） ----------
    fx_, fb_, ft_ = 420.0, E.CURB_TOP - 4, 400.0
    ftr = [(fx_ - 13 + 3 * math.sin(i), fb_ - (fb_ - ft_) * i / 12) for i in range(13)]
    ftr2 = [(fx_ + 13 + 3 * math.sin(i + 2), fb_ - (fb_ - ft_) * i / 12) for i in range(13)]
    tpoly = ftr + ftr2[::-1]
    F.append(('#5a4636', '.7', pathd(tpoly)))
    hatch2(ink, [tpoly], 0.0, 3.0, lambda x, y: 0.6 + 1.1 * smooth(fx_ - 12, fx_ + 14, x), step=8)
    for i in range(1, 22):     # 毛鱗：短的小鉤
        y = fb_ - (fb_ - ft_) * i / 22
        for s in (-1, 1):
            ink.lens(fx_ + s * 13, y, fx_ + s * 19, y - 7, 1.1)
    for k in range(8):
        a = math.pi * (1.02 + 0.96 * k / 7)
        fr = frond(300 + k, fx_, ft_, a, rnd.uniform(170, 230), 0.75, leaf_k=0.9)
        draw_frond(ink, F, light, fr, '#6c8a46', '.5', wk=0.85)
    mark('樹蕨', ink)

    # ---------- 鳳尾棕（右後） ----------
    tx, tb, tt = 790.0, E.CURB_TOP - 6, 232.0
    trunk = [(tx - 30 + 6 * i / 20 - 10 * (i / 20) ** 2 + 3 * math.sin(i * 1.3), tb - (tb - tt) * i / 20) for i in range(21)]
    trunk2 = [(tx + 28 - 6 * i / 20 - 10 * (i / 20) ** 2, tb - (tb - tt) * i / 20) for i in range(21)]
    tpoly = trunk + trunk2[::-1]
    F.append(('#7b6247', '.65', pathd(tpoly)))
    for i in range(1, 30):
        y = tb - (tb - tt) * i / 30
        ivs = scan(tpoly, y)
        if not ivs:
            continue
        a, b = ivs[0]
        ink.ribbon([(a, y + 3), ((a + b) / 2, y - 6), (b, y + 3)], [0.3, 1.5, 0.3])
        ink.ribbon([(a + (b - a) * 0.15, y - 2), ((a + b) / 2, y + 6), (b - (b - a) * 0.1, y - 2)], [0.2, 1.0, 0.2])
    hatch2(ink, [tpoly], math.pi / 2, 3.0, lambda x, y: 1.2 * smooth(tx - 10, tx + 30, x), step=12)
    r7 = random.Random(7)
    for k in range(13):
        a = math.pi * 1.02 + (math.pi * 0.96 + 0.5) * (k + r7.uniform(-0.3, 0.3)) / 12
        fr = frond(700 + k, tx, tt, a, r7.uniform(250, 420), 0.55)
        draw_frond(ink, F, light, fr, '#6f8a4c' if k % 2 else '#7d9654', '.5',
                   clip=lambda x, y: y > E.CURB_TOP + 20)
    mark('鳳尾棕', ink)

    # ---------- 扇葉棕（左） ----------
    fans = [(170, 330, 165, math.pi * 0.95, math.pi * 1.75, 3), (300, 300, 150, math.pi * 1.2, math.pi * 1.95, 4),
            (60, 410, 140, math.pi * 0.9, math.pi * 1.6, 5), (250, 430, 130, math.pi * 1.55, math.pi * 2.25, 6)]
    for cx, cy, R, a0, a1, sd in fans:
        stem = bezier((cx + 40, E.CURB_TOP - 10), (cx + 30, cy + 140), (cx + 10, cy + 60), (cx, cy), 10)
        ink.ribbon(stem, [3.0 - 1.5 * i / 10 for i in range(11)])
        fan_leaf(ink, F, cx, cy, R, a0, a1, 22, sd)
    mark('扇葉棕', ink)

    # ---------- 床上的低矮葉：蜘蛛抱蛋、腎蕨 ----------
    for (bx, n_, a0, a1, sd) in [(640, 7, -2.6, -0.5, 61), (160, 6, -2.7, -0.7, 62), (1080, 6, -2.5, -0.6, 63)]:
        rb = random.Random(sd)
        for k in range(n_):
            a = a0 + (a1 - a0) * k / (n_ - 1) + rb.uniform(-0.1, 0.1)
            blade_leaf(ink, F, bx + rb.uniform(-20, 20), E.CURB_TOP - 2, a, rb.uniform(90, 140), rb.uniform(11, 15),
                       '#5d7a43' if k % 2 else '#4f6b3a', '.62', curl=0.35 if math.cos(a) > 0 else -0.35)
    for (x, y, n_, lmin, lmax, a0, a1, sd) in [(540, E.CURB_TOP - 6, 9, 90, 150, 1.08, 1.92, 19), (960, E.CURB_TOP - 4, 9, 100, 170, 1.1, 1.9, 23),
                                               (300, E.CURB_TOP - 2, 7, 70, 120, 1.1, 1.9, 29)]:
        rf = random.Random(sd)
        for k in range(n_):
            a = math.pi * (a0 + (a1 - a0) * (k + rf.uniform(-0.25, 0.25)) / (n_ - 1))
            fr = frond(sd * 100 + k, x, y, a, rf.uniform(lmin, lmax), 0.5, leaf_k=0.8)
            draw_frond(ink, F, None, fr, '#7e9c55', '.5', clip=lambda x1, y1: y1 > E.CURB_TOP + 6, rib=1.5)
    mark('床上低葉', ink)

    # ---------- 床緣石 ----------
    curb_top = rect_poly(-10, E.CURB_TOP, 1210, E.CURB_FACE)
    curb_face = rect_poly(-10, E.CURB_FACE, 1210, E.PATH_BACK)
    W2.append(f'<rect x="-10" y="{E.CURB_TOP}" width="1220" height="{E.PATH_BACK - E.CURB_TOP}" fill="#a89a82" opacity=".6"/>')
    hatch2(ink, [curb_top], 0.0, 4.2, lambda x, y: 0.35 + 0.3 * nze.v(x / 40, 1), step=30)
    hatch2(ink, [curb_face], 0.0, 2.4, lambda x, y: 0.9 + 0.4 * nze.v(x / 30, y), step=30)
    for xx in range(-40, 1240, 210):
        ink.ribbon([(xx, E.CURB_TOP + 1), (xx + 1, E.PATH_BACK)], [1.4, 1.4])
    for yy, w in ((E.CURB_TOP, 1.9), (E.CURB_FACE, 1.1), (E.PATH_BACK, 2.0)):
        ink.ribbon([(-10, yy), (1210, yy)], [w, w])

    # ---------- 步道（花磚，透視） ----------
    rows = [E.PATH_BACK, 664, 694, 731, 777, 834, 905, 994, 1105, 1243]
    cols_front = [-1640 + 330 * k for k in range(13)]

    def jx(xf, y):
        t = (y - E.VP[1]) / (rows[-1] - E.VP[1])
        return E.VP[0] + (xf - E.VP[0]) * t

    tiles = {'#9a6450': [], '#d6c6a2': []}
    for r_ in range(1, len(rows) - 1):
        for c_ in range(len(cols_front) - 1):
            y0, y1 = rows[r_], rows[r_ + 1]
            p = [(jx(cols_front[c_], y0), y0), (jx(cols_front[c_ + 1], y0), y0), (jx(cols_front[c_ + 1], y1), y1), (jx(cols_front[c_], y1), y1)]
            tiles['#9a6450' if (r_ + c_) % 2 else '#d6c6a2'].append(pathi(p))
    W2.append(''.join(f'<path d="{"".join(v)}" fill="{k}" opacity="{".34" if k == "#9a6450" else ".36"}"/>' for k, v in tiles.items()))
    W2.append(f'<rect x="-10" y="{E.PATH_BACK}" width="1220" height="{rows[1] - E.PATH_BACK}" fill="#6e3326" opacity=".5"/>')
    W2.append(f'<ellipse cx="{E.LIGHT[0]}" cy="{E.LIGHT[1]}" rx="340" ry="170" fill="url(#keglow)"/>')
    path_poly = rect_poly(-10, E.PATH_BACK + 1.5, 1210, 1210)
    hatch2(ink, [path_poly], 0.0, lambda v: 3.3 + 4.6 * (v - E.PATH_BACK) / 560,
           lambda x, y: (e_floor_d(x, y) - 0.08) * 2.1 if e_floor_d(x, y) > 0.12 else 0,
           step=20, wave=lambda u, v: (nze.v(u / 70, v / 12) - 0.5) * 0.8)
    mark('步道排線', ink)
    # 邊磚帶：深紅底上一排奶油色的小四瓣
    yb = (E.PATH_BACK + rows[1]) / 2
    for k in range(-2, 40):
        x = -20 + k * 32
        for kk in range(4):
            a = kk * math.pi / 2
            light.append(f'<path d="M{J(x, yb)}l{J(math.cos(a) * 6, math.sin(a) * 4.2)}" stroke-width="2.2" opacity=".75"/>')
    for r_ in range(1, len(rows) - 1):
        y = rows[r_]
        ink.ribbon([(-10, y), (1210, y)], [0.9 + 0.13 * r_] * 2)
    for xf in cols_front:
        p0 = (jx(xf, E.PATH_BACK), E.PATH_BACK)
        p1 = (jx(xf, 1210), 1210)
        ink.ribbon([p0, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), p1], [0.6, 1.3, 1.8])
    # 花磚上的紋：奶油磚上一朵四瓣花＋四角的小點（壓扁成透視）
    for r_ in range(1, len(rows) - 2):
        for c_ in range(len(cols_front) - 1):
            if (r_ + c_) % 2:
                continue
            y0, y1 = rows[r_], rows[r_ + 1]
            cy = (y0 + y1) / 2
            cx = (jx(cols_front[c_], cy) + jx(cols_front[c_ + 1], cy)) / 2
            sx = (jx(cols_front[c_ + 1], cy) - jx(cols_front[c_], cy)) * 0.2
            sy = (y1 - y0) * 0.24
            if not (-40 < cx < 1240):
                continue
            for kk in range(4):
                a = kk * math.pi / 2
                px, py = cx + math.cos(a) * sx, cy + math.sin(a) * sy
                ink.ribbon(bezier((cx, cy), (cx + math.cos(a + 0.5) * sx * 0.9, cy + math.sin(a + 0.5) * sy * 0.9),
                                  (px + math.cos(a + 0.9) * sx * 0.2, py + math.sin(a + 0.9) * sy * 0.2), (px, py), 5),
                           [0.2, 0.8, 1.0, 1.0, 0.7, 0.2])
                ink.ribbon(bezier((cx, cy), (cx + math.cos(a - 0.5) * sx * 0.9, cy + math.sin(a - 0.5) * sy * 0.9),
                                  (px + math.cos(a - 0.9) * sx * 0.2, py + math.sin(a - 0.9) * sy * 0.2), (px, py), 5),
                           [0.2, 0.8, 1.0, 1.0, 0.7, 0.2])
            dots.add(cx, cy, 1.4 + 0.4 * r_)
    # 描金：光落下的地方幾道細金橫線
    for j in range(10):
        yy = E.LIGHT[1] - 72 + j * 15
        w_ = 260 - abs(j - 5) * 34
        xa = E.LIGHT[0] - w_
        pts = [(xa + i * 18, yy + math.sin(i * 0.7 + j) * 0.6) for i in range(int(2 * w_ / 18) + 1)]
        rl(gold, pts, lambda i, x, y: (0.35 + 0.8 * (1 - abs(x - E.LIGHT[0]) / max(w_, 1))) if nze.v(x / 11.0, j * 2.1) > 0.36 else 0, ptol=0.5, wtol=0.2)
    # 落在步道邊上的葉片與花瓣（季節）
    for (fx, fy, fa, fl, col) in [(880, 760, 0.4, 26, '#b5503e'), (930, 812, -0.6, 20, '#d4677c'), (120, 1010, 0.9, 28, '#b5503e'),
                                  (240, 722, 2.9, 18, '#c28a3e'), (820, 1080, 1.4, 24, '#d4677c'), (700, 690, 0.2, 16, '#c28a3e')]:
        if E.STAND[0] < fx < E.STAND[2] and E.STAND[1] + 40 < fy < E.STAND[3]:
            continue
        p = [(fx + math.cos(fa) * fl * t - math.sin(fa) * fl * 0.28 * math.sin(math.pi * t), fy + math.sin(fa) * fl * t * 0.5 + math.cos(fa) * fl * 0.14 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]]
        q = [(fx + math.cos(fa) * fl * t + math.sin(fa) * fl * 0.28 * math.sin(math.pi * t), fy + math.sin(fa) * fl * t * 0.5 - math.cos(fa) * fl * 0.14 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]]
        F2.append((col, '.75', pathd(p + q[::-1])))
        ink.ribbon(q, [0.2] + [1.0] * 7 + [0.2])
        ink.lens(fx, fy, fx + math.cos(fa) * fl, fy + math.sin(fa) * fl * 0.5, 0.5)
    # 步道上的暖氣鐵柵（溫室地下走熱水管）：深鐵底、鏤空的四瓣與圓、上下描金
    g0, g1 = 1086.0, 1128.0
    gr = rect_poly(-10, g0, 1210, g1)
    W2.append(f'<rect x="-10" y="{g0}" width="1220" height="{g1 - g0}" fill="#2f3431" opacity=".7"/>')
    holes = []
    for k in range(-1, 46):
        cx = -6 + k * 27
        cy = (g0 + g1) / 2
        holes.append(f'M{J(cx - 7, cy)}q7-9 14 0q-7 9-14 0Z')
        holes.append(f'M{J(cx + 13.5 - 2.6, cy)}a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0Z')
    hatch2(ink, [gr], 0.0, 2.2, lambda x, y: 1.1, step=40)
    W2.append(f'<path d="{"".join(holes)}" fill="#efe2c4"/>')
    gold.raw(f'M-10 {g0 - 3.2}H1210V{g0}H-10Z' f'M-10 {g1}H1210V{g1 + 3.4}H-10Z')
    ink.ribbon([(-10, g0 - 3.2), (1210, g0 - 3.2)], [0.8, 0.8])
    ink.ribbon([(-10, g1 + 3.4), (1210, g1 + 3.4)], [1.8, 1.8])
    mark('步道紋', ink)

    # ---------- 前景：陶盆 ----------
    def pot(cx, top, w_top, w_bot, h, rim=14):
        x0, x1 = cx - w_top / 2, cx + w_top / 2
        b0, b1 = cx - w_bot / 2, cx + w_bot / 2
        body = [(x0 + 6, top + rim), (x1 - 6, top + rim), (b1, top + h), (b0, top + h)]
        rimp = [(x0, top), (x1, top), (x1 - 2, top + rim), (x0 + 2, top + rim)]
        W2.append(f'<path d="{pathd(body)}" fill="#b0603f" opacity=".78"/><path d="{pathd(rimp)}" fill="#c27552" opacity=".82"/>')
        hatch2(ink, [body], math.pi / 2 + 0.06, 3.0, lambda x, y: 0.2 + 1.5 * smooth(cx - w_top * 0.2, cx + w_top * 0.5, x), step=14)
        hatch2(ink, [rimp], math.pi / 2, 2.6, lambda x, y: 0.3 + 1.1 * smooth(cx, cx + w_top * 0.5, x), step=10)
        ink.ribbon([(x0 + 6, top + rim), (b0, top + h)], [1.6, 2.0])
        ink.ribbon([(x1 - 6, top + rim), (b1, top + h)], [2.2, 2.6])
        ink.ribbon([(x0, top), (x1, top)], [1.6, 1.6])
        ink.ribbon([(x0 + 2, top + rim), (x1 - 2, top + rim)], [1.4, 1.4])
        ink.ribbon([(b0, top + h), (b1, top + h)], [2.2, 2.2])
        light.append(f'<path d="M{J(x0 + 14, top + rim + 6)}L{J(b0 + 12, top + h - 8)}" stroke-width="2"/>')
        # 盆影
        W2.append(f'<ellipse cx="{cx + w_bot * 0.35:.0f}" cy="{top + h:.0f}" rx="{w_bot * 0.75:.0f}" ry="{w_bot * 0.12:.0f}" fill="#3a2a20" opacity=".35"/>')

    pot(55, 790, 210, 160, 220)
    rL = random.Random(41)
    for k in range(12):
        a = math.pi * (0.95 + 1.1 * (k + rL.uniform(-0.25, 0.25)) / 11)
        fr = frond(4100 + k, 55, 794, a, rL.uniform(150, 230), 1.3, leaf_k=0.75)
        draw_frond(ink, F2, None, fr, '#6e8f4c', '.6', wk=1.05,
                   clip=lambda x1, y1: (x1 > E.STAND[0] and y1 > E.STAND[1]) or y1 > 1060, rib=1.9)
    mark('左盆', ink)

    # ---------- 前景：右邊的銅架（兩層）＋花盆 ----------
    bx0, bx1 = 860, 1130
    tiers = [(842, 10), (1004, 12)]
    for (ty, th) in tiers:
        shelf = rect_poly(bx0 - 10, ty, bx1 + 10, ty + th)
        gold.poly(shelf)
        ink.ribbon([(bx0 - 10, ty), (bx1 + 10, ty)], [1.3, 1.3])
        ink.ribbon([(bx0 - 10, ty + th), (bx1 + 10, ty + th)], [2.0, 2.0])
        hatch2(ink, [shelf], 0.0, 2.4, lambda x, y: 0.25 + 0.9 * smooth(ty, ty + th, y), step=30)
    for lx in (bx0, bx1):
        leg = [(lx - 4, 760), (lx + 4, 760), (lx + 4, 1170), (lx - 4, 1170)]
        gold.poly(leg)
        ink.ribbon([(lx + 4, 760), (lx + 4, 1170)], [1.8, 1.8])
        ink.ribbon([(lx + 1.5, 760), (lx + 1.5, 1170)], [0.6, 0.6])
        ink.ribbon([(lx - 4, 760), (lx - 4, 1170)], [0.7, 0.7])
        gold.raw(f'M{J(lx - 9, 752)}a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z')
        ink.ribbon([(lx + 9 * math.cos(a), 752 + 9 * math.sin(a)) for a in [math.pi * (-0.3 + 1.1 * i / 10) for i in range(11)]], [0.2] + [1.3] * 9 + [0.2])
        light.append(f'<path d="M{J(lx - 4, 749)}h.1" stroke-width="2.4"/>')
    for (ty, th) in tiers:       # 層板下的渦捲托架（克林姆式螺旋，描金）
        for lx, sgn in ((bx0, 1), (bx1, -1)):
            c = (lx + sgn * 26, ty + th + 22)
            pts = []
            for i in range(40):
                t = i / 39 * 2.2 * 2 * math.pi
                rr = 20 * math.exp(-0.25 * t)
                pts.append((c[0] + sgn * math.cos(t + math.pi) * rr, c[1] + math.sin(t + math.pi) * rr))
            gold.ribbon(pts, [2.6 - 1.6 * i / 39 for i in range(40)])
            ink.ribbon(pts[::2], [0.7] * 20)
    W2.append(f'<path d="M{bx0 - 10} 1016L{bx1 + 10} 1016L{bx1 + 60} 1060L{bx0 + 40} 1060Z" fill="#3a2a20" opacity=".25"/>')
    # 上層：仙客來（冬天開的花）
    pot(995, 770, 110, 84, 72, rim=10)
    for k in range(13):
        a = math.pi * (1.1 + 0.8 * k / 12)
        x1, y1 = 995 + math.cos(a) * 62, 768 + math.sin(a) * 40
        F2.append(('#5b7744', '.72', f'M{J(x1 - 15, y1)}a15 11 0 1 0 30 0a15 11 0 1 0-30 0Z'))
        ink.ribbon([(x1 + 15 * math.cos(b), y1 + 11 * math.sin(b)) for b in [math.pi * (1.0 * i / 8) for i in range(9)]], [0.2] + [1.2] * 7 + [0.2])
        light.append(f'<path d="M{J(x1 - 7, y1 - 4)}q6-4 12-1" stroke-width=".9"/>')
    for (fx, fy, h_) in [(960, 690, 70), (990, 676, 86), (1022, 686, 72), (1048, 700, 60), (940, 712, 52)]:
        stem = bezier((995 + (fx - 995) * 0.3, 768), (fx - 4, fy + h_ * 0.5), (fx + 6, fy + 18), (fx, fy + 8), 8)
        ink.ribbon(stem, [1.4 - 0.8 * i / 8 for i in range(9)])
        for kk in range(5):        # 往後翻的五片花瓣
            a = -math.pi / 2 + (kk - 2) * 0.34
            p0 = (fx, fy + 8)
            p1 = (fx + math.cos(a) * 30, fy + 8 + math.sin(a) * 34)
            pts = bezier(p0, (p0[0] + (kk - 2) * 6, p0[1] - 6), (p1[0] - (kk - 2) * 2, p1[1] + 10), p1, 6)
            F2.append(('#d4677c', '.82', pathd([(x - 4.5 * math.sin(math.pi * i / 6), y) for i, (x, y) in enumerate(pts)]
                                              + [(x + 4.5 * math.sin(math.pi * i / 6), y) for i, (x, y) in enumerate(pts)][::-1])))
            ink.ribbon([(x + 4.5 * math.sin(math.pi * i / 6), y) for i, (x, y) in enumerate(pts)], [0.2, 0.9, 1.0, 1.0, 0.9, 0.6, 0.2])
    # 下層：小蕨盆
    pot(1000, 940, 120, 92, 64, rim=10)
    rB = random.Random(53)
    for k in range(9):
        a = math.pi * (1.0 + 1.0 * (k + rB.uniform(-0.25, 0.25)) / 8)
        fr = frond(5300 + k, 1000, 942, a, rB.uniform(70, 110), 1.2, leaf_k=0.8)
        draw_frond(ink, F2, None, fr, '#7e9c55', '.6', rib=1.4)
    mark('銅架', ink, gold)

    # ---------- 水彩層 ----------
    defs = ('<linearGradient id="kegl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4e0d6" stop-opacity=".6"/>'
            '<stop offset=".6" stop-color="#b6c8b9" stop-opacity=".52"/><stop offset="1" stop-color="#8ea493" stop-opacity=".62"/></linearGradient>'
            '<radialGradient id="keglow"><stop offset="0" stop-color="#ffd884" stop-opacity=".7"/><stop offset=".5" stop-color="#f4bc6a" stop-opacity=".32"/>'
            '<stop offset="1" stop-color="#eaa966" stop-opacity="0"/></radialGradient>')
    shaft = '<path d="M-200 -10L300 -10L780 1000L320 1000Z" fill="#ffe2a0" opacity=".14"/>'
    washes = (f'<g filter="url(#kewash)">{"".join(W)}{group_fills(F)}</g>'
              f'<g filter="url(#kewash2)">{"".join(W2)}{group_fills(F2)}{shaft}</g>')
    return frame(defs, washes, ink, gold, dots.svg(INK, .9), light, 'ke')


E_STAGE_BBOX = [60, 197, 1140, 714]   # 蠑螈那張 1200×900 圖的外框（窗簷的 stage 也是照它擺的）


def stage_at(feet_y, center_x, k=641 / 1200):
    """生靈整張 1200×900 圖放進場景的方框（跟窗簷同一個大小 w=641）：外框下緣落在 feet_y、外框中心在 center_x。"""
    bb = E_STAGE_BBOX
    w = round(1200 * k)
    k = w / 1200
    return {"x": round(center_x - (bb[0] + bb[2]) / 2 * k), "y": round(feet_y - bb[3] * k), "w": w, "h": round(w * 0.75)}


# ======================================================================
#  露台 terrace：宮殿的石露台（石欄杆、遠處屋頂與鐘樓剪影、天空大片留白給夜空）
# ======================================================================

class T:
    HORIZON = 470.0
    VP = (600.0, 470.0)
    CAP_TOP = 548.0          # 欄杆扶手頂
    CAP_BOT = 562.0
    CYMA_BOT = 572.0         # 扶手下的線腳
    BAL_BOT = 672.0          # 瓶柱下緣
    BASE_BOT = 692.0         # 下橫檔
    PLINTH_BOT = 712.0       # 欄杆的座，下面就是地面
    PED = [(56, 172), (1028, 1144)]   # 兩端的方墩（x0, x1）
    PED_TOP = 528.0
    BAL_X0, BAL_X1 = 172.0, 1028.0
    BAL_PITCH = 53.5
    BAL_W = 36.0
    LIGHT = (330.0, 330.0)   # 天光（左上，白天）
    STAND = (200, 700, 820, 980)
    FEET = 958.0
    CENTER = 510.0


nzt = Noise(211)
nzt2 = Noise(233)

T_TOWER = dict(cx=842.0, w=74.0, body_top=330.0, belfry_top=268.0, dome_top=212.0, lantern_top=176.0, tip=128.0, base=T.CAP_TOP)
T_DOME = dict(cx=330.0, drum_top=452.0, drum_w=92.0, dome_h=64.0, lantern_h=26.0)


def _t_buildings(seed, x0, x1, base, hmin, hmax, wmin, wmax):
    r = random.Random(seed)
    out = []
    x = x0
    while x < x1:
        w = r.uniform(wmin, wmax)
        top = base - r.uniform(hmin, hmax)
        kind = r.choice(['hip', 'hip', 'gable', 'mansard'])
        rh = r.uniform(12, 30) if kind != 'mansard' else r.uniform(10, 18)
        chim = [(x + r.uniform(0.2, 0.8) * w, r.uniform(5, 8), r.uniform(8, 15)) for _ in range(r.choice([0, 1, 1, 2]))]
        out.append(dict(x0=x, x1=x + w, wall=top, roof=rh, kind=kind, chim=chim, seed=r.random()))
        x += w * r.uniform(0.8, 1.02)
    return out


T_FAR = _t_buildings(311, -40, 1260, T.CAP_TOP + 10, 26, 62, 50, 110)
T_NEAR = _t_buildings(317, -40, 1260, T.CAP_TOP + 10, 50, 88, 80, 150)
T_TREES = [(130, 506, 44), (178, 520, 34), (520, 512, 38), (566, 498, 46), (612, 516, 34), (1010, 502, 44), (1062, 518, 36), (700, 520, 30)]


def t_roof_poly(b):
    x0, x1, yw, rh = b['x0'], b['x1'], b['wall'], b['roof']
    w = x1 - x0
    if b['kind'] == 'gable':
        return [(x0, yw), (x0 + w / 2, yw - rh), (x1, yw)]
    if b['kind'] == 'mansard':
        return [(x0, yw), (x0 + w * 0.08, yw - rh * 0.8), (x0 + w * 0.22, yw - rh), (x1 - w * 0.22, yw - rh), (x1 - w * 0.08, yw - rh * 0.8), (x1, yw)]
    ins = min(w * 0.3, rh * 0.9)
    return [(x0, yw), (x0 + ins, yw - rh), (x1 - ins, yw - rh), (x1, yw)]


def t_bpoly(b):
    return [(b['x0'], T.CAP_TOP + 10)] + t_roof_poly(b) + [(b['x1'], T.CAP_TOP + 10)]


def _poly_top(poly, x):
    best = None
    for (ax, ay), (bx, by) in zip(poly, poly[1:]):
        if min(ax, bx) <= x <= max(ax, bx) and ax != bx:
            yy = ay + (by - ay) * (x - ax) / (bx - ax)
            best = yy if best is None else min(best, yy)
    return best


def t_tower_polys():
    s = T_TOWER
    cx, hw = s['cx'], s['w'] / 2
    body = rect_poly(cx - hw, s['body_top'], cx + hw, s['base'] + 10)
    belfry = rect_poly(cx - hw * 0.84, s['belfry_top'], cx + hw * 0.84, s['body_top'] + 2)
    # 洋蔥頂（維也納巴洛克鐘樓）：鐘形的下半＋收尖的上半
    dome = []
    for i in range(21):
        t = i / 20
        y = s['belfry_top'] - (s['belfry_top'] - s['dome_top']) * t
        w = hw * 0.86 * (math.sin(math.pi * (0.18 + 0.82 * t)) ** 0.7) * (1.15 - 0.6 * t)
        dome.append((cx - w, y))
    dome = dome + [(cx + (cx - x), y) for x, y in dome[::-1]]
    lan = rect_poly(cx - hw * 0.22, s['lantern_top'], cx + hw * 0.22, s['dome_top'] + 2)
    cap = []
    for i in range(13):
        t = i / 12
        y = s['lantern_top'] - (s['lantern_top'] - s['tip']) * t
        w = hw * 0.3 * (1 - t) ** 1.4 * (1 + 0.6 * math.sin(math.pi * t * 0.8))
        cap.append((cx - w, y))
    cap = cap + [(cx + (cx - x), y) for x, y in cap[::-1]]
    return body, belfry, dome, lan, cap


def t_dome_polys():
    d = T_DOME
    cx, top, hw = d['cx'], d['drum_top'], d['drum_w'] / 2
    drum = rect_poly(cx - hw, top, cx + hw, T.CAP_TOP + 10)
    dome = [(cx + hw * math.cos(math.pi + math.pi * i / 24), top - d['dome_h'] * math.sin(math.pi * i / 24)) for i in range(25)]
    lan = rect_poly(cx - 7, top - d['dome_h'] - d['lantern_h'], cx + 7, top - d['dome_h'] + 6)
    return drum, dome, lan


URN_PROF = [(0, 0), (25, 0), (25, -8), (15, -12), (11, -20), (16, -25), (31, -31), (40, -44), (43, -57), (39, -70), (30, -78),
            (35, -82), (35, -89), (24, -91), (21, -98), (12, -103), (7, -108), (10, -114), (8, -122), (5, -130), (2, -136), (0, -140)]


def urn_r(dy):
    """石瓶在高度 dy（負的往上）的半寬。"""
    for (x0, y0), (x1, y1) in zip(URN_PROF, URN_PROF[1:]):
        if y1 <= dy <= y0:
            return x0 + (x1 - x0) * (dy - y0) / ((y1 - y0) or -1)
    return 0.0


def t_urn_poly(cx, base):
    """方墩上的石瓶：瓶腳、瓶身、蓋、火焰頂（右半輪廓鏡射）。"""
    right = [(cx + dx, base + dy) for dx, dy in URN_PROF]
    left = [(cx - dx, base + dy) for dx, dy in URN_PROF[::-1]]
    return right + left


_SKY_CACHE = {}


def t_skyline(x):
    """露台這張圖在 x 處最高的東西的 y（城市、鐘樓、穹頂、樹、石瓶、欄杆）。夜空照這條線剪。"""
    k = round(x * 2) / 2
    if k not in _SKY_CACHE:
        _SKY_CACHE[k] = _t_skyline(k)
    return _SKY_CACHE[k]


def _t_skyline(x):
    y = T.CAP_TOP
    for (a, b) in T.PED:
        if a <= x <= b:
            y = min(y, T.PED_TOP)
    for grp in (T_FAR, T_NEAR):
        for bld in grp:
            if bld['x0'] <= x <= bld['x1']:
                t = _poly_top(t_roof_poly(bld), x)
                if t is not None:
                    y = min(y, t)
            for cx, cw, chh in bld['chim']:
                if abs(x - cx) <= cw / 2:
                    t = _poly_top(t_roof_poly(bld), cx)
                    if t is not None:
                        y = min(y, t - chh)
    for poly in t_tower_polys() + t_dome_polys():
        ys = [p[1] for p in poly]
        top = min(ys)
        lo, hi = min(p[0] for p in poly), max(p[0] for p in poly)
        if lo <= x <= hi:
            yy = top
            while yy < max(ys):
                if any(a <= x <= b for a, b in scan(poly, yy)):
                    break
                yy += 1.0
            y = min(y, yy)
    s = T_TOWER
    if abs(x - s['cx']) < 1.2:
        y = min(y, s['tip'] - 22)
    d = T_DOME
    if abs(x - d['cx']) < 1.2:
        y = min(y, d['drum_top'] - d['dome_h'] - d['lantern_h'] - 14)
    for cx, cy, rr in T_TREES:
        if abs(x - cx) < rr:
            y = min(y, cy - math.sqrt(rr * rr - (x - cx) ** 2))
    for (a, b) in T.PED:
        cx = (a + b) / 2
        up = t_urn_poly(cx, T.PED_TOP)
        if abs(x - cx) <= 36:
            yy = T.PED_TOP - 142
            while yy < T.PED_TOP:
                if any(p <= x <= q for p, q in scan(up, yy)):
                    break
                yy += 1.0
            y = min(y, yy)
    return y


def t_mist(y):
    return 1 - 0.6 * smooth(T.CAP_TOP - 70, T.CAP_TOP + 8, y)


def t_sky_d(x, y):
    """白天的天：頂上略深、往地平線變亮；幾道淡淡的層雲。"""
    d = 0.42 * (1 - smooth(20, 330, y))
    band = nzt2.fbm(x / 520.0 + 1.7, y / 26.0, 3)
    zone = smooth(120, 200, y) * (1 - smooth(340, 430, y))
    if band > 0.55:
        d += zone * (band - 0.55) * 2.2
    gx, gy = (x - T.LIGHT[0]) / 520.0, (y - T.LIGHT[1]) / 260.0
    d -= 0.3 * math.exp(-(gx * gx + gy * gy))
    return clamp(d)


def terrace_bg():
    SIZES.clear()
    rnd = random.Random(1752)
    ink, gold = Ink(), Ink()
    dots = Dots()
    light = []
    W, W2, F = [], [], []

    # ---------- 天空（大片留白：只有頂上與幾道層雲有排線） ----------
    y = 6.0
    k = 0
    while y < T.CAP_TOP:
        pts = []
        x = -12.0
        ph = k * 0.37
        while x <= 1212:
            pts.append((x, y + 1.0 * math.sin(x / 230.0 + ph) + (nzt.v(x / 170.0, y / 40.0) - 0.5) * 1.0))
            x += 14

        def wf(i, x, yy):
            if yy > t_skyline(x) - 3:
                return 0
            d = t_sky_d(x, yy)
            return 0.2 + 1.7 * d if d > 0.08 else 0

        rl(ink, pts, wf)
        y += 7.0
        k += 1
    mark('天空', ink)
    # 描金：地平線上一抹暖光的細金排線（左邊）
    y = 384.0
    while y < 470:
        pts = [(x, y + 0.8 * math.sin(x / 190.0 + y)) for x in range(-12, 760, 16)]
        rl(gold, pts, lambda i, x, yy: (0.25 + 0.8 * math.exp(-((x - 260) / 300.0) ** 2) * smooth(380, 440, yy)) if (yy < t_skyline(x) - 3 and nzt.v(x / 40.0, yy / 6.0) > 0.35) else 0, ptol=0.5, wtol=0.2)
        y += 6.5

    # ---------- 遠方城市（逆光剪影，霧淡） ----------
    tower = t_tower_polys()
    domes = t_dome_polys()
    # 前面擋住城市的東西（墩、石瓶）：城市的排線、樹的筆觸都要扣掉
    occ = []
    for (a, b) in T.PED:
        occ.append(rect_poly(a - 6, T.PED_TOP, b + 6, T.PLINTH_BOT))
        occ.append(t_urn_poly((a + b) / 2, T.PED_TOP))

    def hidden(x, y):
        return any(any(p <= x <= q for p, q in scan(pp, y)) for pp in occ)

    trees = [circle_poly_(cx, cy, rr, 22, 0.08, random.Random(int(cx))) for cx, cy, rr in T_TREES]
    near = [t_bpoly(b) for b in T_NEAR]
    front = list(near) + trees
    far = [t_bpoly(b) for b in T_FAR]
    hatch2(ink, far, 0.0, 3.4, lambda x, y: (0.4 + 0.3 * nzt.v(x / 40, y / 9)) * t_mist(y),
           exclude=front + list(tower) + list(domes) + occ, step=26)
    for b in T_FAR:
        rp = t_roof_poly(b)
        pts = []
        for (ax, ay), (bx, by) in zip(rp, rp[1:]):
            pts += [(ax + (bx - ax) * j / 4, ay + (by - ay) * j / 4) for j in range(4)]
        pts.append(rp[-1])
        rl(ink, pts, lambda i, x, y: 0 if (t_skyline(x) < y - 3 or hidden(x, y)) else 0.6 * t_mist(y) + 0.1)
    # 穹頂（左遠）
    drum, dome, lan = domes
    hatch2(ink, [drum], 0.0, 3.0, lambda x, y: 0.7 * t_mist(y), exclude=front + occ, step=20)
    hatch2(ink, [dome], 0.0, 2.8, lambda x, y: 0.55 + 0.5 * smooth(T_DOME['cx'] - 40, T_DOME['cx'] + 46, x), step=14)
    hatch2(ink, [lan], 0.0, 2.4, lambda x, y: 0.9, step=10)
    d = T_DOME
    for kk in range(-3, 4):
        th = kk / 3.5 * (math.pi / 2) * 0.92
        pts = [(d['cx'] + d['drum_w'] / 2 * math.sin(th) * math.cos(math.pi / 2 * i / 10), d['drum_top'] - d['dome_h'] * math.sin(math.pi / 2 * i / 10)) for i in range(11)]
        ink.ribbon(pts, [0.35 + 0.4 * i / 10 for i in range(11)])
    ltop = d['drum_top'] - d['dome_h'] - d['lantern_h']
    ink.poly(rect_poly(d['cx'] - 1.1, ltop - 14, d['cx'] + 1.1, ltop))
    ink.poly(rect_poly(d['cx'] - 4.5, ltop - 10, d['cx'] + 4.5, ltop - 8.4))
    # 近層屋頂
    for i, b in enumerate(T_NEAR):
        later = near[i + 1:] + trees
        rp = t_roof_poly(b)
        roof = rp + [(b['x1'], b['wall'] + 0.5), (b['x0'], b['wall'] + 0.5)]
        wall = rect_poly(b['x0'], b['wall'], b['x1'], T.CAP_TOP + 10)
        hatch2(ink, [wall], math.pi / 2, 3.8, lambda x, y: (0.45 + 0.3 * nzt.v(x / 20, y / 30)) * t_mist(y), exclude=later + [drum, dome, lan] + list(tower) + occ, step=14)
        hatch2(ink, [roof], 0.0, 2.9, lambda x, y: (0.7 + 0.3 * nzt.v(x / 30, y / 6)) * t_mist(y), exclude=later + list(tower) + occ, step=16)
        pts = []
        for (ax, ay), (bx, by) in zip(rp, rp[1:]):
            pts += [(ax + (bx - ax) * j / 5, ay + (by - ay) * j / 5) for j in range(5)]
        pts.append(rp[-1])
        rl(ink, pts, lambda j, x, y: 0 if (hidden(x, y) or any(any(p <= x <= q for p, q in scan(pp, y + 1)) for pp in later)) else 1.0)
        for cx, cw, chh in b['chim']:
            yb = _poly_top(rp, cx)
            if yb is None or hidden(cx, yb - chh / 2) or any(any(p <= cx <= q for p, q in scan(pp, yb - chh / 2)) for pp in later):
                continue
            ink.poly(rect_poly(cx - cw / 2, yb - chh, cx + cw / 2, yb + 2))
        cols = max(2, int((b['x1'] - b['x0']) / 24))
        for c_ in range(cols):
            wx = b['x0'] + (c_ + 0.5) * (b['x1'] - b['x0']) / cols
            for row in range(2):
                wy = b['wall'] + 9 + row * 22
                if wy + 10 > T.CAP_TOP:
                    continue
                if hidden(wx, wy + 4) or any(any(p <= wx <= q for p, q in scan(pp, wy + 4)) for pp in later):
                    continue
                ink.poly(rect_poly(wx - 2.8, wy, wx + 2.8, wy + 9.5))
    mark('城市', ink)
    # 樹（公園）：扇貝邊＋短筆觸
    r3 = random.Random(43)
    for poly, (cx, cy, rr) in zip(trees, T_TREES):
        for _ in range(int(rr * rr * 0.12)):
            a = r3.uniform(0, 2 * math.pi)
            q = math.sqrt(r3.random())
            x, y = cx + math.cos(a) * rr * q, cy + math.sin(a) * rr * q
            if y > T.CAP_TOP or hidden(x, y):
                continue
            shade = 0.35 + 0.6 * smooth(-rr, rr, (x - cx) * 0.6 + (y - cy))
            if r3.random() < shade:
                ang = r3.uniform(0, math.pi)
                ln = r3.uniform(3, 6)
                ink.lens(x, y, x + math.cos(ang) * ln, y + math.sin(ang) * ln, (0.6 + 0.6 * shade) * t_mist(y))
        for j in range(len(poly)):
            ax, ay = poly[j]
            bx, by = poly[(j + 1) % len(poly)]
            mx, my = (ax + bx) / 2, (ay + by) / 2
            nx, ny = mx - cx, my - cy
            nn = math.hypot(nx, ny) or 1
            if hidden(mx, my) or my > T.CAP_TOP:
                continue
            ink.ribbon([(ax, ay), (mx + nx / nn * 2.5, my + ny / nn * 2.5), (bx, by)], [0.1, 0.9 * t_mist(my), 0.1])
    mark('樹', ink)
    # 鐘樓（維也納巴洛克：方身、鐘面、鐘窗、洋蔥頂、燈籠、十字）
    s = T_TOWER
    body, belfry, odome, olan, ocap = tower
    tl = lambda x: 0.3 + 0.8 * smooth(s['cx'] - s['w'] / 2, s['cx'] + s['w'] / 2, x)
    hatch2(ink, [body], math.pi / 2, 3.2, lambda x, y: (0.4 + 0.7 * tl(x)) * t_mist(y), exclude=near + trees, step=14)
    hatch2(ink, [belfry], 0.0, 3.0, lambda x, y: 0.45 + 0.6 * tl(x), step=14)
    hatch2(ink, [odome], 0.0, 2.6, lambda x, y: 0.3 + 0.95 * tl(x), step=10)
    hatch2(ink, [olan, ocap], math.pi / 2, 2.4, lambda x, y: 0.5 + 0.7 * tl(x), step=8)
    for pp in tower:
        ink.ribbon(pp + [pp[0]], [0.8] * (len(pp) + 1))
    # 鐘窗（拱）
    cx, hw = s['cx'], s['w'] / 2
    darks = []
    for kk in (-1, 1):
        wx = cx + kk * 14
        darks.append(pathd([(wx - 7, s['body_top'] - 4), (wx - 7, s['belfry_top'] + 22), (wx, s['belfry_top'] + 13), (wx + 7, s['belfry_top'] + 22), (wx + 7, s['body_top'] - 4)]))
    ink.raw(''.join(darks))
    # 鐘面：描金的錶盤、墨的刻度與指針（維也納鐘點）
    ccx, ccy, cr = cx, s['body_top'] + 34, 17.0
    gold.raw(f'M{J(ccx - cr, ccy)}a{fmt(cr)} {fmt(cr)} 0 1 0 {fmt(2 * cr)} 0a{fmt(cr)} {fmt(cr)} 0 1 0-{fmt(2 * cr)} 0Z')
    ink.ribbon([(ccx + (cr + 1) * math.cos(a), ccy + (cr + 1) * math.sin(a)) for a in [2 * math.pi * i / 24 for i in range(25)]], [1.3] * 25)
    for h in range(12):
        a = 2 * math.pi * h / 12
        ink.lens(ccx + math.cos(a) * cr * 0.72, ccy + math.sin(a) * cr * 0.72, ccx + math.cos(a) * cr * 0.92, ccy + math.sin(a) * cr * 0.92, 1.2)
    ink.lens(ccx, ccy, ccx + 8, ccy - 6, 1.6)
    ink.lens(ccx, ccy, ccx - 2, ccy - 13, 1.2)
    # 頂上：描金的球與十字
    tipy = s['tip']
    gold.raw(f'M{J(cx - 5, tipy + 4)}a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z')
    gold.poly(rect_poly(cx - 1.2, tipy - 20, cx + 1.2, tipy))
    gold.poly(rect_poly(cx - 6, tipy - 15, cx + 6, tipy - 12.6))
    ink.ribbon([(cx + 1.2, tipy - 20), (cx + 1.2, tipy)], [0.6, 0.6])
    # 洋蔥頂的稜（描金細線）
    for kk in (-0.5, 0, 0.5):
        pts = [(cx + kk * (x - cx) * 0 + (odome[i][0] - cx) * kk * -1 + cx if False else cx + (cx - odome[i][0]) * kk, odome[i][1]) for i in range(0, 21, 2)]
        gold.ribbon(pts, [0.8] * len(pts))
    mark('鐘樓', ink, gold)

    # ---------- 欄杆 ----------
    # 瓶柱之間看出去：更遠的公園（淡彩、淡的橫線）
    gap = rect_poly(T.PED[0][1], T.CYMA_BOT, T.PED[1][0], T.BAL_BOT)
    W.append(f'<rect x="{T.PED[0][1]}" y="{T.CYMA_BOT}" width="{T.PED[1][0] - T.PED[0][1]}" height="{T.BAL_BOT - T.CYMA_BOT}" fill="#8e9f86" opacity=".5"/>')
    bals = []
    for i in range(40):
        cx = T.BAL_X0 + T.BAL_PITCH * (i + 0.5)
        if cx + T.BAL_W / 2 > T.BAL_X1:
            break
        bals.append(cx)

    def bal_r(t):
        """瓶柱輪廓：t=0 頂、1 底；回傳半寬（相對 BAL_W/2）。巴洛克的雙腹瓶柱。"""
        prof = [(0, .7), (.06, .7), (.08, .5), (.14, .42), (.22, .55), (.42, 1.0), (.6, .82), (.72, .5), (.78, .4), (.84, .55), (.9, .78), (.94, .78), (.96, .9), (1, .9)]
        for (t0, r0), (t1, r1) in zip(prof, prof[1:]):
            if t0 <= t <= t1:
                return r0 + (r1 - r0) * (t - t0) / (t1 - t0 or 1)
        return prof[-1][1]

    bal_polys = []
    for cx in bals:
        n = 30
        right = [(cx + bal_r(i / n) * T.BAL_W / 2, T.CYMA_BOT + (T.BAL_BOT - T.CYMA_BOT) * i / n) for i in range(n + 1)]
        left = [(cx - bal_r(i / n) * T.BAL_W / 2, T.CYMA_BOT + (T.BAL_BOT - T.CYMA_BOT) * i / n) for i in range(n + 1)]
        bal_polys.append(right + left[::-1])
    hatch2(ink, [gap], 0.0, 4.2, lambda x, y: 0.5 + 0.3 * nzt.v(x / 30, y / 10), exclude=bal_polys, step=20)
    for cx, bp in zip(bals, bal_polys):
        W2.append(f'<path d="{pathi(bp)}" fill="#cbbd9f" opacity=".7"/>')
        # 圓柱的豎排線：跟著輪廓彎，右邊密、左邊留白（光從左上）
        for f in [0.1, 0.3, 0.5, 0.64, 0.76, 0.86, 0.94]:
            pts = [(cx + (f * 2 - 1) * bal_r(i / 20) * T.BAL_W / 2 * 0.96, T.CYMA_BOT + (T.BAL_BOT - T.CYMA_BOT) * i / 20) for i in range(21)]
            dens = smooth(0.2, 0.95, f)
            rl(ink, pts, lambda i, x, y: (0.25 + 1.3 * dens) * (0.75 + 0.25 * math.sin(math.pi * i / 20)) if dens > 0.05 else 0)
        n = 30
        right = bp[:n + 1]
        left = bp[n + 1:][::-1]
        ink.ribbon(right, [0.2] + [1.6] * (n - 1) + [0.2])
        ink.ribbon(left, [0.2] + [0.7] * (n - 1) + [0.2])
        light.append('<path d="M' + ' '.join(J(x + 3.5, y) for x, y in left[3:28:3]) + '" stroke-width="1.6" opacity=".7"/>')
    mark('瓶柱', ink)
    # 扶手（壓頂石＋線腳）、下橫檔、座
    for (y0, y1, dens, sp) in [(T.CAP_TOP, T.CAP_BOT, 0.35, 4.6), (T.CAP_BOT, T.CYMA_BOT, 1.0, 2.4),
                               (T.BAL_BOT, T.BASE_BOT, 0.55, 3.6), (T.BASE_BOT, T.PLINTH_BOT, 0.95, 2.8)]:
        rp = rect_poly(-10, y0, 1210, y1)
        W2.append(f'<rect x="-10" y="{y0}" width="1220" height="{y1 - y0}" fill="#c3b394" opacity=".72"/>')
        hatch2(ink, [rp], 0.0, sp, lambda x, y: dens * (0.7 + 0.5 * nzt.v(x / 40, y / 5)), step=30,
               wave=lambda u, v: (nzt2.v(u / 60, v / 7) - 0.5) * 0.7)
        ink.ribbon([(-10, y0), (1210, y0)], [1.4, 1.4])
    ink.ribbon([(-10, T.PLINTH_BOT), (1210, T.PLINTH_BOT)], [2.2, 2.2])
    light.append(f'<path d="M-10 {T.CAP_TOP + 1.6}H1210" stroke-width="1.6"/>')
    # 扶手頂上一道細金（太陽照在磨亮的石頭上）
    rl(gold, [(x, T.CAP_TOP + 0.9) for x in range(-10, 1215, 16)], lambda i, x, y: 0.7 * math.exp(-((x - 330) / 380.0) ** 2) if nzt.v(x / 25.0, 3) > 0.3 else 0, ptol=0.5)
    # 方墩與石瓶
    for (a, b) in T.PED:
        ped = rect_poly(a, T.PED_TOP, b, T.PLINTH_BOT)
        W2.append(f'<path d="{pathi(ped)}" fill="#bfae8e" opacity=".75"/>')
        hatch2(ink, [ped], math.pi / 2, 3.6, lambda x, y: 0.3 + 1.0 * smooth(a, b, x), step=30)
        hatch2(ink, [rect_poly(a + 10, T.PED_TOP + 26, b - 10, T.BAL_BOT - 6)], 0.0, 3.2, lambda x, y: 0.6, step=30)
        ink.ribbon([(a + 10, T.PED_TOP + 26), (b - 10, T.PED_TOP + 26), (b - 10, T.BAL_BOT - 6), (a + 10, T.BAL_BOT - 6), (a + 10, T.PED_TOP + 26)], [1.0] * 5)
        ink.ribbon([(a - 6, T.PED_TOP), (b + 6, T.PED_TOP)], [1.8, 1.8])
        ink.ribbon([(a - 6, T.PED_TOP + 10), (b + 6, T.PED_TOP + 10)], [1.4, 1.4])
        ink.ribbon([(b, T.PED_TOP), (b, T.PLINTH_BOT)], [2.0, 2.0])
        ink.ribbon([(a, T.PED_TOP), (a, T.PLINTH_BOT)], [0.8, 0.8])
        cx = (a + b) / 2
        up = t_urn_poly(cx, T.PED_TOP)
        W2.append(f'<path d="{pathi(up)}" fill="#c2b08e" opacity=".8"/>')
        # 跟著瓶身的豎線（像瓶柱那樣，右邊密）＋瓶腹下半的凹槽（gadroon）
        for f in [0.08, 0.24, 0.4, 0.55, 0.68, 0.79, 0.88, 0.95]:
            pts = []
            dy = -1.0
            while dy > -139:
                pts.append((cx + (f * 2 - 1) * urn_r(dy) * 0.95, T.PED_TOP + dy))
                dy -= 3.0
            dens = smooth(0.25, 0.97, f)
            rl(ink, pts, lambda i, x, y: (0.25 + 1.35 * dens) if dens > 0.06 else 0)
        for kk in range(-4, 5):
            u = kk / 5.0
            pts = [(cx + u * urn_r(-31 - j * 2.2) * 0.98, T.PED_TOP - 31 - j * 2.2) for j in range(12)]
            ink.ribbon(pts, [0.2] + [0.9 + 0.5 * max(0, u)] * 10 + [0.2])
        for yy_ in (-8, -20, -78, -89, -103):
            w_ = urn_r(yy_)
            ink.ribbon([(cx - w_, T.PED_TOP + yy_), (cx, T.PED_TOP + yy_ + 1.2), (cx + w_, T.PED_TOP + yy_)], [0.3, 1.1, 0.3])
        n = len(up) // 2
        ink.ribbon(up[:n], [0.2] + [1.6] * (n - 2) + [0.2])
        ink.ribbon(up[n:], [0.2] + [0.7] * (len(up) - n - 2) + [0.2])
        # 描金：瓶耳的渦捲與瓶身一圈花帶
        for sgn in (1, -1):
            c = (cx + sgn * 47, T.PED_TOP - 66)
            pts = []
            for i in range(30):
                t = i / 29 * 1.9 * 2 * math.pi
                rr = 11 * math.exp(-0.3 * t)
                pts.append((c[0] + sgn * (math.cos(t) * rr), c[1] + math.sin(t) * rr))
            gold.ribbon(pts, [2.2 - 1.4 * i / 29 for i in range(30)])
        # 瓶腹上一圈描金的月桂花帶＋火焰頂
        gold.ribbon([(cx - 41, T.PED_TOP - 60), (cx, T.PED_TOP - 56), (cx + 41, T.PED_TOP - 60)], [0.3, 2.0, 0.3])
        for kk in range(-3, 4):
            x_ = cx + kk * 11
            gold.lens(x_, T.PED_TOP - 58, x_ + 5, T.PED_TOP - 67, 1.5)
            gold.lens(x_, T.PED_TOP - 58, x_ + 5, T.PED_TOP - 50, 1.5)
        fl = [(cx + urn_r(dy) * 0.9, T.PED_TOP + dy) for dy in range(-108, -141, -4)]
        fl = fl + [(cx - (x - cx), y) for x, y in fl[::-1]]
        gold.poly(fl)
    mark('扶手墩瓶', ink, gold)
    # 爬藤（右墩上垂下的常春藤）
    for (sx, sy, ln, sd) in [(1040, T.PED_TOP + 6, 150, 91), (1090, T.PED_TOP + 4, 120, 92), (150, T.PED_TOP + 8, 110, 93)]:
        rv = random.Random(sd)
        pts = [(sx + 14 * math.sin(i * 0.6 + sd), sy + ln * i / 14) for i in range(15)]
        ink.ribbon(pts, [1.2] * 15)
        for i in range(1, 15, 1):
            x, y = pts[i]
            for side in (-1, 1):
                if rv.random() < 0.7:
                    lx, ly = x + side * rv.uniform(8, 13), y + rv.uniform(-3, 4)
                    sz = rv.uniform(8, 11)
                    a0 = rv.uniform(-0.4, 0.4) + (0.5 if side > 0 else -0.5)
                    # 常春藤的三裂葉：五個角的星形外框
                    lp = []
                    for q in range(10):
                        aa = a0 - math.pi / 2 + q * math.pi / 5
                        rr_ = sz if q % 2 == 0 else sz * 0.48
                        if q in (4, 6):
                            rr_ *= 0.75
                        lp.append((lx + math.cos(aa) * rr_, ly + math.sin(aa) * rr_ * 0.9))
                    F.append(('#3f5f33', '.8', pathi(lp)))
                    ink.ribbon(lp + [lp[0]], [0.5, 0.7, 0.9, 1.0, 1.1, 1.1, 1.0, 0.9, 0.7, 0.5, 0.5])
                    ink.lens(x, y, lx, ly, 0.6)
                    light.append(f'<path d="M{J(lx - sz * 0.3, ly - sz * 0.2)}l{J(sz * 0.35, -sz * 0.25)}" stroke-width=".8" opacity=".7"/>')

    # ---------- 地面（石板，透視） ----------
    floor = rect_poly(-10, T.PLINTH_BOT + 1.5, 1210, 1210)
    W2.append(f'<rect x="-10" y="{T.PLINTH_BOT}" width="1220" height="{1210 - T.PLINTH_BOT}" fill="url(#ktfl)"/>')
    W2.append(f'<ellipse cx="420" cy="900" rx="420" ry="190" fill="url(#ktsun)"/>')

    def fd(x, y):
        t = (y - T.PLINTH_BOT) / (1200 - T.PLINTH_BOT)
        d = 0.32 + 0.45 * (nzt.fbm(x / 170.0, y / 46.0, 4) - 0.45)
        d += 0.4 * (1 - smooth(0, 0.18, t))                   # 欄杆腳下的影
        gx, gy = (x - 420) / 380.0, (y - 900) / 200.0
        d -= 0.4 * math.exp(-(gx * gx + gy * gy))
        d += 0.25 * smooth(520, 820, abs(x - 520) + (y - 712) * 0.25)
        return clamp(d)

    def fjx(xf, y):
        t = (y - T.VP[1]) / (1200 - T.VP[1])
        return T.VP[0] + (xf - T.VP[0]) * t

    xf = -700.0
    while xf < 1900:
        pts = []
        yy = 1205.0
        while yy > T.PLINTH_BOT + 1.5:
            pts.append((fjx(xf, yy) + (nzt2.v(xf / 7.0, yy / 60.0) - 0.5) * 1.2, yy))
            yy -= 16
        pts.append((fjx(xf, T.PLINTH_BOT + 1.5), T.PLINTH_BOT + 1.5))
        rl(ink, pts, lambda i, x, y: 0.2 + 1.3 * fd(x, y) if fd(x, y) > 0.1 and nzt.v(x / 3.0, y / 14.0) > 0.18 - 0.2 * fd(x, y) else 0)
        xf += 5.6
    mark('地面縱線', ink)
    hatch2(ink, [floor], 0.0, lambda v: 4.4 + 4.0 * (v - T.PLINTH_BOT) / 490, lambda x, y: (fd(x, y) - 0.42) * 2.2 if fd(x, y) > 0.46 else 0,
           step=24, wave=lambda u, v: (nzt2.v(u / 50, v / 11) - 0.5) * 1.2)
    # 石板縫
    for yy in [736, 772, 826, 906, 1030, 1220]:
        if yy > 1205:
            continue
        ink.ribbon([(x, yy + (nzt.v(x / 40, yy) - 0.5) * 1.0) for x in range(-10, 1215, 60)], [1.3 + (yy - 700) / 400] * 21)
    for xf2 in range(-1300, 2600, 360):
        p0, p1 = (fjx(xf2, T.PLINTH_BOT), T.PLINTH_BOT), (fjx(xf2, 1210), 1210)
        ink.ribbon([p0, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), p1], [0.5, 1.4, 2.0])
        light.append(f'<path d="M{J(p0[0] - 2.4, p0[1] + 2)}L{J(p1[0] - 3.5, p1[1])}" stroke-width=".9" opacity=".6"/>')
    # 縫裡的苔與小草（避開站位）
    for (mx, my, mw) in [(118, 906, 60), (980, 826, 70), (1080, 1030, 60), (860, 772, 40), (300, 1030, 40)]:
        if T.STAND[0] < mx < T.STAND[2] and T.STAND[1] < my < T.STAND[3]:
            continue
        F.append(('#74844a', '.6', f'M{J(mx - mw / 2, my)}q{fmt(mw / 2)}-7 {fmt(mw)} 0q-{fmt(mw / 2)} 6-{fmt(mw)} 0Z'))
        for _ in range(int(mw / 2)):
            x = mx + rnd.uniform(-mw / 2, mw / 2)
            dots.add(x, my + rnd.uniform(-3, 3), rnd.uniform(0.8, 1.6))
        for _ in range(int(mw / 8)):
            x = mx + rnd.uniform(-mw / 2.4, mw / 2.4)
            ink.lens(x, my, x + rnd.uniform(-4, 4), my - rnd.uniform(6, 14), 0.8)
    # 點刻：石面小坑
    for _ in range(1500):
        x = rnd.uniform(0, 1200)
        y = rnd.uniform(T.PLINTH_BOT + 6, 1200)
        d_ = fd(x, y)
        if rnd.random() < 0.1 + d_ * 0.8:
            dots.add(x, y, 0.7 + 1.3 * rnd.random() * (0.4 + d_))
    mark('地面', ink, gold)

    defs = ('<linearGradient id="ktsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93a6bd" stop-opacity=".62"/>'
            '<stop offset=".55" stop-color="#c9cdc6" stop-opacity=".45"/><stop offset=".82" stop-color="#f0d8ae" stop-opacity=".5"/>'
            '<stop offset="1" stop-color="#e9c48c" stop-opacity=".55"/></linearGradient>'
            '<radialGradient id="ktglow"><stop offset="0" stop-color="#fff0c4" stop-opacity=".8"/><stop offset=".5" stop-color="#f8dc9c" stop-opacity=".35"/>'
            '<stop offset="1" stop-color="#f2cc8a" stop-opacity="0"/></radialGradient>'
            '<linearGradient id="ktfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c8270" stop-opacity=".7"/>'
            '<stop offset=".25" stop-color="#b8ab90" stop-opacity=".6"/><stop offset="1" stop-color="#9a8d76" stop-opacity=".7"/></linearGradient>'
            '<radialGradient id="ktsun"><stop offset="0" stop-color="#f6d79a" stop-opacity=".55"/><stop offset="1" stop-color="#f6d79a" stop-opacity="0"/></radialGradient>')
    sky = (f'<rect x="0" y="0" width="1200" height="{T.CAP_TOP + 12:.0f}" fill="url(#ktsky)"/>'
           f'<ellipse cx="{T.LIGHT[0]}" cy="{T.LIGHT[1] + 120:.0f}" rx="560" ry="260" fill="url(#ktglow)"/>')
    city = []
    city.append('<g fill="#9aa3b4" opacity=".5">' + ''.join(f'<path d="{pathi(p)}"/>' for p in far) + '</g>')
    city.append(f'<g fill="#7f8798" opacity=".55"><path d="{pathi(drum)}"/><path d="{pathi(dome)}"/><path d="{pathi(lan)}"/></g>')
    city.append(f'<g fill="#a48d84" opacity=".5">' + ''.join(f'<path d="{pathi(rect_poly(b["x0"], b["wall"], b["x1"], T.CAP_TOP + 10))}"/>' for b in T_NEAR) + '</g>')
    city.append(f'<g fill="#6f5a58" opacity=".5">' + ''.join(f'<path d="{pathi(t_roof_poly(b) + [(b["x1"], b["wall"]), (b["x0"], b["wall"])])}"/>' for b in T_NEAR) + '</g>')
    city.append('<g fill="#5c6e52" opacity=".55">' + ''.join(f'<path d="{pathi(p)}"/>' for p in trees) + '</g>')
    city.append(f'<g fill="#8a8796" opacity=".6"><path d="{pathi(body)}"/><path d="{pathi(belfry)}"/></g>')
    city.append(f'<g fill="#5f8a7d" opacity=".62"><path d="{pathi(odome)}"/><path d="{pathi(olan)}"/><path d="{pathi(ocap)}"/></g>')
    city.append(f'<rect x="-20" y="{T.CAP_TOP - 60}" width="1240" height="70" fill="#f3e9dc" opacity=".4" filter="url(#ktblur)"/>')
    defs += '<filter id="ktblur" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>'
    washes = (f'<g filter="url(#ktwsky)">{sky}</g>'
              f'<g filter="url(#ktwash)">{"".join(city)}{"".join(W)}{group_fills(F)}</g>'
              f'<g filter="url(#ktwash2)">{"".join(W2)}</g>')
    defs += ('<filter id="ktwsky" x="0" y="0" width="1200" height="1200" filterUnits="userSpaceOnUse">'
             '<feTurbulence type="fractalNoise" baseFrequency=".006 .02" numOctaves="3" seed="13" result="m"/>'
             '<feColorMatrix in="m" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.3 0 0 0 .2" result="ma"/>'
             '<feComposite in="SourceGraphic" in2="ma" operator="in"/></filter>')
    return frame(defs, washes, ink, gold, dots.svg(INK, .85), light, 'kt')


def circle_poly_(cx, cy, r, n=28, jit=0.0, rnd=None):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r * (1 + (rnd.uniform(-jit, jit) if rnd else 0))
        out.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    return out
