# 圖鑑頁：兩種畫法共用的版面與框飾（編輯部自訂）
# viewBox 0 0 1200 1800（直）。頁面照 page/manifest.json 擺蠑螈、題字、下一階剪影。
# 金框的紋樣：克林姆《生命之樹》式的螺旋＋分離派會館圓頂的月桂葉，細線、重複、有節奏（社長 12-07「維也納那種流金感」）。
import math

PW, PH = 1200, 1800


def spiral_pts(cx, cy, R, turns=2.4, cw=True, n=None, start=0.0):
    """對數螺旋，由外往內。"""
    n = n or int(28 * turns)
    b = math.log(R / (R * 0.09)) / (turns * 2 * math.pi)
    pts = []
    for i in range(n + 1):
        t = i / n * turns * 2 * math.pi
        r = R * math.exp(-b * t)
        a = start + (t if cw else -t)
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


def leaf_poly(x, y, ang, ln, wd):
    """尖橢圓的一片月桂葉，葉柄在 (x,y)。"""
    ca, sa = math.cos(ang), math.sin(ang)
    out = []
    for side in (1, -1):
        rng = range(0, 9) if side == 1 else range(8, -1, -1)
        for i in rng:
            t = i / 8
            w = wd * math.sin(math.pi * t) ** 0.85 * side
            u = ln * t
            out.append((x + u * ca - w * sa, y + u * sa + w * ca))
    return out


def band_motifs(x0, y0, x1, y1, unit=72.0):
    """沿著長方形框的中線排紋樣：每一段＝一個螺旋＋三對月桂葉，四邊對稱、角上放方塊螺旋。
    回傳 (spirals[(cx,cy,R,cw,start)], leaves[(x,y,ang)], corners[(cx,cy)], stems[(xa,ya,xb,yb)])"""
    spirals, leaves, corners, stems = [], [], [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], []

    def side(ax, ay, bx, by, normal_sign):
        L = math.hypot(bx - ax, by - ay)
        ux, uy = (bx - ax) / L, (by - ay) / L
        n = max(2, round((L - 60) / unit))
        if n % 2:
            n += 1
        step = (L - 60) / n
        fwd = math.atan2(uy, ux)
        for i in range(n + 1):
            s = 30 + i * step
            cx, cy = ax + ux * s, ay + uy * s
            spirals.append((cx, cy, 7.2, i % 2 == 0, fwd + (math.pi if i % 2 else 0)))
            if i < n:
                sa_, sb_ = s + 11, s + step - 11
                stems.append((ax + ux * sa_, ay + uy * sa_, ax + ux * sb_, ay + uy * sb_))
                # 前半段的葉子朝前、後半段朝後：每段左右對稱，整條框有呼吸的節奏
                half = n / 2
                base = fwd if i < half else fwd + math.pi
                for f in (0.24, 0.5, 0.76):
                    ss = sa_ + (sb_ - sa_) * (f if i < half else 1 - f)
                    px, py = ax + ux * ss, ay + uy * ss
                    for k in (1, -1):
                        leaves.append((px, py, base + k * 0.62))
    side(x0, y0, x1, y0, 1)
    side(x1, y0, x1, y1, 1)
    side(x1, y1, x0, y1, 1)
    side(x0, y1, x0, y0, 1)
    return spirals, leaves, corners, stems


def square_spiral(cx, cy, R, turns=3):
    """克林姆常用的方塊螺旋（直角回紋）。"""
    pts = []
    x, y = cx - R, cy - R
    seg = 2 * R
    dirs = [(1, 0), (0, 1), (-1, 0), (0, -1)]
    pts.append((x, y))
    k = 0
    shrink = R * 2 / (turns * 4 + 1)
    while seg > shrink * 0.9 and k < turns * 4 + 2:
        dx, dy = dirs[k % 4]
        x += dx * seg
        y += dy * seg
        pts.append((x, y))
        if k % 2 == 1 or k == 0:
            seg -= shrink
        k += 1
    return pts


# 版面（兩種畫法共用；頁面照 manifest 擺）
LAYOUT = {
    "viewBox": [PW, PH],
    "creature": {"x": 150, "y": 196, "w": 900, "h": 675},
    "title": {"x": 190, "y": 930, "w": 820, "h": 250},
    "text": {"x": 190, "y": 1250, "w": 520, "h": 380},
    "next": {"x": 776, "y": 1300, "w": 240, "h": 180, "frame": {"cx": 896, "cy": 1390, "rx": 150, "ry": 118}},
}
