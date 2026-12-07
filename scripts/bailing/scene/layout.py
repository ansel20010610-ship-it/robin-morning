# 微雨黃昏的窗簷：兩種畫法共用的構圖（編輯部自訂）
# 單位都是場景 viewBox 0 0 1200 1200；之後會被圓形鏡片裁成圓（圓心 600,600，半徑 600）。
import math
import random

W = H = 1200

# 上緣：屋簷
EAVE_TOP_BOARD = 30      # 椽頭的齒飾 0..30
FASCIA_BOT = 80          # 封簷板 30..80
GUTTER_BOT = 124         # 銅簷溝（半圓）80..124；水滴掛在 124

# 窗台
SILL_BACK = 610          # 石台遠緣（後面就是城市與天空）
CH_BACK = 924            # 石面到這裡為止，往下是溝的遠壁（石面深 314：蠑螈是斜上方 50° 看的，腳的前後差要放得下）
CH_WATER = 942           # 水面
CH_LIP = 986             # 近側溝唇的上緣
LIP_FRONT = 1008         # 溝唇前緣＝石台前緣
TORUS_BOT = 1044         # 圓凸線腳
COVE_BOT = 1076          # 凹線腳
FILLET_BOT = 1086        # 小平帶，下面是牆

# 石塊接縫：前緣 x、透視消失點
VP = (560.0, -600.0)
JOINTS_FRONT = [-260.0, 818.0, 1560.0]

# 光源（黃昏天光）：左上偏低，在遠方屋頂之上
GLOW = (250.0, 485.0)

# 蠑螈站的地方（構圖上要留空的長方形）與苔蘚
STAND = (140, 616, 800, 924)
MOSS_BASE = (962.0, 926.0)


def joint_x(xf, y):
    """前緣 x=xf 的接縫，在高度 y 的 x。"""
    t = (LIP_FRONT - y) / (LIP_FRONT - VP[1])
    return xf + (VP[0] - xf) * t


def in_circle(x, y, pad=0):
    return (x - 600) ** 2 + (y - 600) ** 2 <= (600 - pad) ** 2


# ---- 遠方城市 ----

def _buildings(seed, x0, x1, base, hmin, hmax, wmin, wmax):
    r = random.Random(seed)
    out = []
    x = x0
    while x < x1:
        w = r.uniform(wmin, wmax)
        top = base - r.uniform(hmin, hmax)
        kind = r.choice(['hip', 'hip', 'gable', 'mansard', 'hip'])
        rh = r.uniform(18, 46) if kind != 'mansard' else r.uniform(16, 26)
        chim = []
        for _ in range(r.choice([0, 1, 1, 2])):
            cx = x + r.uniform(0.2, 0.8) * w
            chim.append((cx, r.uniform(7, 11), r.uniform(10, 22)))
        out.append(dict(x0=x, x1=x + w, wall=top, roof=rh, kind=kind, chim=chim,
                        seed=r.random()))
        x += w * r.uniform(0.78, 1.02)
    return out


def roof_poly(b):
    x0, x1, yw, rh = b['x0'], b['x1'], b['wall'], b['roof']
    w = x1 - x0
    if b['kind'] == 'gable':
        return [(x0, yw), (x0 + w / 2, yw - rh), (x1, yw)]
    if b['kind'] == 'mansard':
        return [(x0, yw), (x0 + w * 0.08, yw - rh * 0.8), (x0 + w * 0.22, yw - rh),
                (x1 - w * 0.22, yw - rh), (x1 - w * 0.08, yw - rh * 0.8), (x1, yw)]
    ins = min(w * 0.3, rh * 0.9)
    return [(x0, yw), (x0 + ins, yw - rh), (x1 - ins, yw - rh), (x1, yw)]


def building_poly(b, base):
    rp = roof_poly(b)
    return [(b['x0'], base)] + rp + [(b['x1'], base)]


FAR = _buildings(11, -40, 1260, SILL_BACK, 24, 70, 55, 120)
NEAR = [b for b in _buildings(23, 600, 1260, SILL_BACK, 40, 92, 70, 130)]

# 左邊遠方的穹頂教堂（逆光剪影）
DOME = dict(cx=118.0, drum_top=461.0, drum_w=104.0, dome_h=78.0, lantern_h=34.0, base=SILL_BACK)
# 右邊的尖塔
SPIRE = dict(cx=918.0, w=58.0, body_top=443.0, belfry_top=395.0, tip=195.0, base=SILL_BACK)

# 中景的樹（樹冠＝幾個圓）
TREES = [
    # (cx, cy, r) 的集合
    [(486, 571, 34), (520, 547, 40), (560, 559, 36), (596, 543, 34), (628, 567, 30), (540, 585, 34)],
    [(690, 563, 28), (720, 545, 30), (746, 567, 26)],
]
POPLARS = [(1052, 455, 22), (1092, 483, 18)]  # (cx, top, half width)


def skyline(x):
    """城市（含教堂、樹）在 x 處最高點的 y；天空排線不畫到這條線以下。"""
    y = SILL_BACK
    for group in (FAR, NEAR):
        for b in group:
            if b['x0'] <= x <= b['x1']:
                y = min(y, _poly_top(roof_poly(b), x))
    d = DOME
    if abs(x - d['cx']) <= d['drum_w'] / 2 + 6:
        y = min(y, d['drum_top'])
        dx = (x - d['cx']) / (d['drum_w'] / 2)
        if abs(dx) < 1:
            y = min(y, d['drum_top'] - d['dome_h'] * math.sqrt(1 - dx * dx))
        if abs(x - d['cx']) < 9:
            y = min(y, d['drum_top'] - d['dome_h'] - d['lantern_h'])
    s = SPIRE
    if abs(x - s['cx']) <= s['w'] / 2:
        y = min(y, s['belfry_top'])
        y = min(y, s['tip'] + (s['belfry_top'] - s['tip']) * abs(x - s['cx']) / (s['w'] / 2 * 0.92))
    for group in TREES:
        for cx, cy, r in group:
            if abs(x - cx) < r:
                y = min(y, cy - math.sqrt(r * r - (x - cx) ** 2))
    for cx, top, hw in POPLARS:
        if abs(x - cx) < hw:
            t = abs(x - cx) / hw
            y = min(y, top + (SILL_BACK - top) * 0.55 * t * t)
    return y


def _poly_top(poly, x):
    best = None
    for (ax, ay), (bx, by) in zip(poly, poly[1:]):
        if min(ax, bx) <= x <= max(ax, bx) and ax != bx:
            t = (x - ax) / (bx - ax)
            yy = ay + (by - ay) * t
            best = yy if best is None else min(best, yy)
    return best if best is not None else SILL_BACK


# ---- 苔蘚 ----

MOSS_RX = 98.0
MOSS_H = 56.0


def moss_top(x):
    """苔墊上緣（墊子的頂）在 x 的 y。"""
    bx, by = MOSS_BASE
    u = (x - bx) / MOSS_RX
    if abs(u) >= 1:
        return None
    bump = 4.0 * math.sin(x / 9.0) + 3.0 * math.sin(x / 23.0 + 1.3)
    return by - MOSS_H * (1 - abs(u) ** 2.2) ** 0.6 + bump * (1 - abs(u))


def moss_model(seed=5):
    """牆苔（像城裡窗台上的扭口蘚）：一墊小蓮座＋紅柄孢蒴＋水珠。
    回傳 dict(outline, rosettes, strands, setae, drops)。"""
    r = random.Random(seed)
    bx, by = MOSS_BASE
    outline = []
    for i in range(61):
        x = bx - MOSS_RX + 2 * MOSS_RX * i / 60
        t = moss_top(x)
        outline.append((x, t if t is not None else by))
    # 下緣：越過溝的遠壁垂到水面
    low = []
    for i in range(61):
        x = bx + MOSS_RX - 2 * MOSS_RX * i / 60
        u = (x - bx) / MOSS_RX
        hang = (CH_WATER - by + 1) * (1 - u * u) ** 0.5 + r.uniform(-2, 2)
        low.append((x, by + max(2.0, hang)))
    outline = outline + low
    # 蓮座：由後往前（y 小的先畫）
    ros = []
    tries = 0
    while len(ros) < 175 and tries < 9000:
        tries += 1
        x = r.uniform(bx - MOSS_RX + 4, bx + MOSS_RX - 4)
        t = moss_top(x)
        if t is None:
            continue
        y = r.uniform(t + 3, by + 6)
        u = (x - bx) / MOSS_RX
        rad = (5.2 + 2.4 * r.random()) * (1 - 0.35 * abs(u))
        if any((x - a) ** 2 + ((y - b) / 0.62) ** 2 < (rad * 1.25) ** 2 for a, b, _, _ in ros):
            continue
        ros.append((x, y, rad, r.uniform(0, math.pi)))
    ros.sort(key=lambda q: q[1])
    strands = []
    for i in range(26):
        x = bx - MOSS_RX * 0.85 + MOSS_RX * 1.7 * i / 25 + r.uniform(-3, 3)
        u = (x - bx) / MOSS_RX
        y1 = by + (CH_WATER - by + 2) * (1 - u * u) ** 0.5 + r.uniform(0, 5)
        strands.append((x, by - 2, x + r.uniform(-3, 3), y1))
    setae = []
    specs = [(-64, 48, -0.32), (-40, 62, -0.16), (-18, 74, -0.05), (4, 68, 0.06), (26, 80, 0.12),
             (46, 60, 0.24), (66, 50, 0.36), (-6, 50, -0.2), (14, 56, 0.28), (-52, 40, -0.42), (36, 44, 0.05)]
    for dx, h, lean in specs:
        x = bx + dx + r.uniform(-2, 2)
        t = moss_top(x) or by
        setae.append(dict(x=x, y=t + 4, h=h, lean=lean, s=r.uniform(0.85, 1.1), young=r.random() < 0.25))
    drops = []
    for _ in range(22):
        x = r.uniform(bx - MOSS_RX * 0.85, bx + MOSS_RX * 0.85)
        t = moss_top(x)
        if t is None:
            continue
        drops.append((x, r.uniform(t + 2, by + 2), r.uniform(2.0, 4.2)))
    return dict(outline=outline, rosettes=ros, strands=strands, setae=setae, drops=drops)


def seta_path(sp, n=10):
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append((sp['x'] + sp['lean'] * sp['h'] * t * t * 0.9 + sp['lean'] * sp['h'] * t * 0.25,
                    sp['y'] - sp['h'] * t))
    return pts


# ---- 簷邊水滴 ----
DRIPS = [  # (x, 長度, 半徑)
    (318, 20, 8.5), (468, 34, 10.5), (602, 14, 7.0), (744, 44, 12.0), (884, 26, 9.5),
]


# ---- 雲（兩種畫法共用的形狀）----
# 每朵：平的雲底 bot、上緣是幾個圓疊出來的 (cx, r)
CLOUDS = [
    dict(bot=365, bumps=[(352, 20), (392, 30), (446, 40), (506, 30), (556, 44), (618, 36), (676, 30), (734, 25), (782, 18)]),
    dict(bot=443, bumps=[(430, 14), (466, 22), (512, 18), (556, 24), (602, 16)]),
    dict(bot=327, bumps=[(-30, 30), (20, 40), (78, 34), (130, 28), (178, 22), (222, 15)]),
    dict(bot=347, bumps=[(838, 18), (884, 30), (944, 38), (1004, 34), (1064, 42), (1124, 30), (1180, 36), (1230, 30)]),
    dict(bot=485, bumps=[(660, 12), (694, 18), (736, 14), (770, 10)]),
]


def cloud_top(c, x):
    best = None
    for cx, r in c['bumps']:
        dx = x - cx
        if abs(dx) < r:
            cy = c['bot'] - r * 0.5
            t = cy - math.sqrt(r * r - dx * dx)
            best = t if best is None else min(best, t)
    return best


def deck_edge(x):
    """上面那片雨雲的下緣。"""
    return 204 + 20 * math.sin(x / 130.0 + 0.6) + 12 * math.sin(x / 47.0 + 2.1) + 8 * math.sin(x / 23.0)
