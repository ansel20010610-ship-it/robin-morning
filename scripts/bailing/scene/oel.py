# 乙 oel：濃彩寫實的油彩／水粉小景（編輯部自訂）
# 天光從左上（黃昏），濕石反光、雨霧、遠方亮燈的窗。只用靜態濾鏡（WebKit 也畫得出來）。
import math
import random

from common import (Ink, Noise, J, fmt, svg_doc, ribbon_line, circle_poly, rect_poly, smooth, clamp, pathd, scan)
import layout as L
import kupfer as K  # 借用城市、雲的形狀（同一張構圖）

nz = Noise(131)
nz2 = Noise(177)


def F(fid, inner, x=0, y=0, w=1200, h=1200):
    return (f'<filter id="{fid}" x="{x}" y="{y}" width="{w}" height="{h}" filterUnits="userSpaceOnUse" '
            f'color-interpolation-filters="sRGB">{inner}</filter>')


def brush(fid, freq=.035, scale=7, seed=3, blur=0.0, w=1200, h=1200):
    b = f'<feGaussianBlur stdDeviation="{blur}"/>' if blur else ''
    return F(fid, f'<feTurbulence type="fractalNoise" baseFrequency="{freq}" numOctaves="2" seed="{seed}" result="n"/>'
                  f'<feDisplacementMap in="SourceGraphic" in2="n" scale="{scale}" xChannelSelector="R" yChannelSelector="G"/>{b}',
             w=w, h=h)


def blur(fid, sd, pad=200):
    return F(fid, f'<feGaussianBlur stdDeviation="{sd}"/>', x=-pad, y=-pad, w=1200 + 2 * pad, h=1200 + 2 * pad)


def P(poly):
    return pathd(poly)


# ---------- 天空 ----------
# 金：深赭→暖金→淡金→白高光（多段漸層），社長 12-07「維也納那種流金感」
GOLD = [('#6b3f12', 0), ('#b97a26', .3), ('#e9b44c', .55), ('#f7dc8c', .8), ('#fff6dc', 1)]


def sky():
    gx, gy = L.GLOW
    o = []
    o.append(f'<rect x="-10" y="-10" width="1220" height="{L.SILL_BACK + 20}" fill="url(#osky)"/>')
    o.append(f'<ellipse cx="{gx}" cy="{gy + 40}" rx="700" ry="320" fill="url(#oglow)"/>')
    # 雲：拉長的雜訊雲（遠處的雨雲與層雲），下緣被黃昏照成熔金與玫瑰色
    o.append(f'<rect x="-10" y="-10" width="1220" height="{L.SILL_BACK + 10}" fill="url(#ocloudmask)" filter="url(#oclouds)"/>')
    o.append(f'<g mask="url(#oglowmask)"><rect x="-10" y="-10" width="1220" height="{L.SILL_BACK + 10}" fill="url(#ocloudmask)" filter="url(#ocrim)"/></g>')
    o.append(f'<rect x="-10" y="-10" width="1220" height="{L.SILL_BACK + 10}" fill="url(#ocloudmask2)" filter="url(#oclouds2)"/>')
    # 日核：在雨霧後面
    o.append(f'<ellipse cx="{gx + 10}" cy="{gy + 80}" rx="190" ry="96" fill="url(#ocore)"/>')
    # 從左上斜流進來的金光（一道寬的、很淡的光帶）
    o.append(f'<path d="M-260 -40L330 -40L1260 1260L420 1260Z" fill="url(#oshaft)" opacity=".34" filter="url(#ob30)"/>')
    # 雨幕：從雲底垂下的斜紗
    r = random.Random(7)
    veils = []
    for x0, x1, top, bot in [(560, 760, 350, 570), (1000, 1180, 330, 560), (-20, 170, 310, 510), (330, 470, 200, 320)]:
        for i in range(int((x1 - x0) / 9)):
            x = x0 + i * 9 + r.uniform(-3, 3)
            yy0 = top + r.uniform(0, 20)
            yy1 = bot - r.uniform(0, 50)
            veils.append(f'M{J(x, yy0)}L{J(x + (yy1 - yy0) * 0.12, yy1)}')
    o.append(f'<path d="{"".join(veils)}" stroke="url(#oveil)" stroke-width="2.4" fill="none" opacity=".45" filter="url(#ob2)"/>')
    return ''.join(o)


def sky_defs():
    gx, gy = L.GLOW
    s = []
    s.append('<linearGradient id="ocloudmask" x1="0" y1="0" x2="0" y2="1">'
             '<stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".45" stop-color="#fff" stop-opacity=".85"/>'
             '<stop offset=".8" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>')
    s.append('<linearGradient id="ocloudmask2" x1="0" y1="0" x2="0" y2="1">'
             '<stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#fff" stop-opacity=".4"/>'
             '<stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>')
    # 雲：雜訊→只留亮的部分當雲（越上面越密），染成暗紫
    s.append(F('oclouds',
               '<feTurbulence type="fractalNoise" baseFrequency=".0022 .0105" numOctaves="5" seed="23" result="n"/>'
               '<feColorMatrix in="n" values="0 0 0 0 .2 0 0 0 0 .14 0 0 0 0 .25 4.2 0 0 0 -1.85" result="c"/>'
               '<feGaussianBlur in="c" stdDeviation="1.2" result="cb"/>'
               '<feComposite in="cb" in2="SourceGraphic" operator="in"/>', h=L.SILL_BACK + 10))
    # 雲底的亮邊：雲往上挪 5 px 再扣掉＝雲的下緣
    s.append(F('ocrim',
               '<feTurbulence type="fractalNoise" baseFrequency=".0022 .0105" numOctaves="5" seed="23" result="n"/>'
               '<feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 .78 0 0 0 0 .42 4.2 0 0 0 -1.85" result="c"/>'
               '<feOffset in="c" dy="-6" result="up"/>'
               '<feComposite in="c" in2="up" operator="out" result="rim"/>'
               '<feGaussianBlur in="rim" stdDeviation="1.6" result="rb"/>'
               '<feComposite in="rb" in2="SourceGraphic" operator="in"/>', h=L.SILL_BACK + 10))
    # 上面那片更暗的雨雲
    s.append(F('oclouds2',
               '<feTurbulence type="fractalNoise" baseFrequency=".0035 .009" numOctaves="4" seed="7" result="n"/>'
               '<feColorMatrix in="n" values="0 0 0 0 .12 0 0 0 0 .09 0 0 0 0 .17 3 0 0 0 -1.1" result="c"/>'
               '<feGaussianBlur in="c" stdDeviation="3"/>'
               '<feComposite in2="SourceGraphic" operator="in"/>', h=L.SILL_BACK + 10))
    s.append(f'<radialGradient id="oglowg" cx="{gx}" cy="{gy + 30}" r="560" gradientUnits="userSpaceOnUse" gradientTransform="translate({gx} {gy + 30}) scale(1 .55) translate({-gx} {-(gy + 30)})">'
             '<stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></radialGradient>')
    s.append(f'<mask id="oglowmask" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="{L.SILL_BACK + 10}">'
             f'<rect x="-10" y="-10" width="1220" height="{L.SILL_BACK + 20}" fill="url(#oglowg)"/></mask>')
    s.append('<linearGradient id="oshaft" x1="0" y1="0" x2="1" y2="0">'
             '<stop offset="0" stop-color="#ffd27a" stop-opacity="0"/><stop offset=".45" stop-color="#ffd27a" stop-opacity=".55"/>'
             '<stop offset=".6" stop-color="#ffe7b0" stop-opacity=".6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient>')
    s.append(blur('ob30', 30, 300))
    s.append('<radialGradient id="opool"><stop offset="0" stop-color="#f7d590" stop-opacity=".42"/>'
             '<stop offset=".6" stop-color="#e9b44c" stop-opacity=".18"/><stop offset="1" stop-color="#e9b44c" stop-opacity="0"/></radialGradient>')
    g = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for c, o in GOLD)
    s.append(f'<linearGradient id="ogold" x1="0" y1="0" x2="1" y2="1">{g}</linearGradient>')
    s.append(f'<linearGradient id="ogoldv" x1="0" y1="1" x2="0" y2="0">{g}</linearGradient>')
    return ''.join(s)


# ---------- 城市 ----------

def city():
    trees, pops = K.tree_polys(random.Random(8))
    drum, dome, lan, side = K.dome_polys()
    body, belfry, spire = K.spire_polys()
    gx, gy = L.GLOW
    o = []
    # 遠層：霧裡的紫灰
    o.append('<g fill="#7b5f78">' + ''.join(f'<path d="{P(K.bpoly(b))}"/>' for b in L.FAR) + '</g>')
    # 遠層屋脊被天光勾出的亮邊
    edges = []
    for b in L.FAR:
        rp = L.roof_poly(b)
        edges.append('M' + ' '.join(J(x, y) for x, y in rp))
    o.append(f'<path d="{"".join(edges)}" stroke="#f0b588" stroke-width="1.6" fill="none" opacity=".55"/>')
    # 穹頂（逆光剪影＋左緣金邊）
    o.append(f'<g fill="#4e3a52"><path d="{P(drum)}"/><path d="{P(dome)}"/><path d="{P(lan)}"/>'
             + ''.join(f'<path d="{P(p)}"/>' for p in side) + '</g>')
    d = L.DOME
    cx, top, hw = d['cx'], d['drum_top'], d['drum_w'] / 2
    o.append(f'<path d="{P(dome)}" fill="url(#odome)"/>')
    rimpts = [(cx + hw * math.cos(math.pi * (0.5 + 0.5 * i / 12)), top - d['dome_h'] * math.sin(math.pi * (0.5 + 0.5 * i / 12))) for i in range(13)]
    o.append(f'<path d="M{" ".join(J(x, y) for x, y in rimpts)}" stroke="#ffcf8a" stroke-width="2.4" fill="none" opacity=".8"/>')
    for k in range(-3, 4):
        th = k / 3.5 * (math.pi / 2) * 0.92
        pts = [(cx + hw * math.sin(th) * math.cos(math.pi / 2 * i / 12), top - d['dome_h'] * math.sin(math.pi / 2 * i / 12)) for i in range(13)]
        o.append(f'<path d="M{" ".join(J(x, y) for x, y in pts)}" stroke="#3a2b40" stroke-width="1.2" fill="none" opacity=".6"/>')
    for k in (-2, -1, 0, 1, 2):
        wx = cx + k * 19
        o.append(f'<path d="{P([(wx - 4, top + 34), (wx - 4, top + 18), (wx, top + 13), (wx + 4, top + 18), (wx + 4, top + 34)])}" fill="#2a1f2e"/>')
    o.append(f'<path d="M{J(cx, top - d["dome_h"] - d["lantern_h"] - 16)}v18M{J(cx - 5, top - d["dome_h"] - d["lantern_h"] - 10)}h10" stroke="#3a2b40" stroke-width="2"/>')
    # 尖塔
    s = L.SPIRE
    o.append(f'<g fill="#4a3a50"><path d="{P(body)}"/><path d="{P(belfry)}"/></g>')
    o.append(f'<path d="{P(spire)}" fill="url(#ospire)"/>')
    o.append(f'<path d="M{J(s["cx"] - s["w"] / 2, L.SILL_BACK)}V{fmt(s["body_top"])}M{J(s["cx"] - s["w"] / 2 * 0.92, s["belfry_top"])}L{J(s["cx"], s["tip"])}" stroke="#f3b885" stroke-width="1.8" fill="none" opacity=".7"/>')
    for k in (-1, 1):
        wx = s['cx'] + k * 12
        o.append(f'<path d="{P([(wx - 6, s["body_top"] - 4), (wx - 6, s["belfry_top"] + 20), (wx, s["belfry_top"] + 12), (wx + 6, s["belfry_top"] + 20), (wx + 6, s["body_top"] - 4)])}" fill="#22192a"/>')
    o.append(f'<circle cx="{s["cx"]}" cy="{s["body_top"] + 30}" r="9" fill="#c9a46a" opacity=".75"/>')
    o.append(f'<circle cx="{s["cx"]}" cy="{s["body_top"] + 30}" r="9" fill="none" stroke="#2a1f2e" stroke-width="2"/>')
    for side_ in (-1, 1):
        for i in range(1, 9):
            t = i / 9.5
            ex = s['cx'] + side_ * s['w'] / 2 * 0.92 * (1 - t)
            ey = s['belfry_top'] + (s['tip'] - s['belfry_top']) * t
            o.append(f'<circle cx="{ex + side_ * 2.5:.1f}" cy="{ey - 1.5:.1f}" r="2.2" fill="#3f4a48"/>')
    o.append(f'<path d="M{J(s["cx"], s["tip"] - 18)}v20M{J(s["cx"] - 4.5, s["tip"] - 12)}h9" stroke="#3a2b40" stroke-width="1.8"/>')
    # 近層房子
    lit = []
    for i, b in enumerate(L.NEAR):
        rp = L.roof_poly(b)
        r2 = random.Random(int(b['seed'] * 1e6))
        wall_col = ['#5b4559', '#634a5c', '#56425a', '#6a4f5e'][i % 4]
        o.append(f'<path d="{P(rect_poly(b["x0"], b["wall"], b["x1"], L.SILL_BACK + 4))}" fill="{wall_col}"/>')
        o.append(f'<path d="{P(rect_poly(b["x0"], b["wall"], b["x1"], L.SILL_BACK + 4))}" fill="url(#owall)"/>')
        o.append(f'<path d="{P(rp + [(b["x1"], b["wall"]), (b["x0"], b["wall"])])}" fill="#3e2f45"/>')
        o.append(f'<path d="M{" ".join(J(x, y) for x, y in rp)}" stroke="#d99a86" stroke-width="1.4" fill="none" opacity=".6"/>')
        o.append(f'<path d="M{J(b["x0"], b["wall"] + 1.5)}H{fmt(b["x1"])}" stroke="#2c2232" stroke-width="2.5" opacity=".8"/>')
        for cx_, cw, chh in b['chim']:
            yb = L._poly_top(rp, cx_)
            o.append(f'<path d="{P(rect_poly(cx_ - cw / 2, yb - chh, cx_ + cw / 2, yb + 3))}" fill="#3a2c40"/>')
            o.append(f'<path d="{P(rect_poly(cx_ - cw / 2 - 2, yb - chh - 2, cx_ + cw / 2 + 2, yb - chh + 1))}" fill="#2c2232"/>')
        cols = max(2, int((b['x1'] - b['x0']) / 22))
        for cix in range(cols):
            wx = b['x0'] + (cix + 0.5) * (b['x1'] - b['x0']) / cols
            for row in range(3):
                wy = b['wall'] + 10 + row * 24
                if wy + 12 > L.SILL_BACK - 2:
                    continue
                if r2.random() < 0.34:
                    lit.append((wx, wy))
                else:
                    o.append(f'<rect x="{wx - 3.2:.1f}" y="{wy:.1f}" width="6.4" height="11" fill="#2f2436"/>')
    # 亮燈的窗：暖光＋光暈
    o.append('<g fill="#ffcf73">' + ''.join(f'<rect x="{wx - 3.2:.1f}" y="{wy:.1f}" width="6.4" height="11"/>' for wx, wy in lit) + '</g>')
    o.append('<g fill="#ffb54d" opacity=".55" filter="url(#ob6)">' + ''.join(f'<circle cx="{wx:.1f}" cy="{wy + 5:.1f}" r="9"/>' for wx, wy in lit) + '</g>')
    o.append('<g fill="#fff0c4">' + ''.join(f'<rect x="{wx - 1.6:.1f}" y="{wy + 2:.1f}" width="3.2" height="5"/>' for wx, wy in lit) + '</g>')
    # 煙囪的煙
    o.append('<g fill="#c9a7b0" opacity=".28" filter="url(#ob6)">'
             '<ellipse cx="760" cy="490" rx="10" ry="26"/><ellipse cx="772" cy="456" rx="14" ry="22"/>'
             '<ellipse cx="1012" cy="510" rx="9" ry="22"/><ellipse cx="1024" cy="482" rx="12" ry="18"/></g>')
    # 樹
    tree_d = ''.join(P(p) for p in trees + pops)
    o.append(f'<path d="{tree_d}" fill="#3d3a44" filter="url(#obr3)"/>')
    o.append(f'<path d="{tree_d}" fill="url(#otree)" filter="url(#obr3)"/>')
    hi = []
    r3 = random.Random(5)
    for grp in L.TREES:
        for cx_, cy_, rr in grp:
            for _ in range(int(rr * 0.9)):
                a = r3.uniform(math.pi * 0.9, math.pi * 1.6)
                q = r3.uniform(0.5, 0.95)
                hi.append(f'<circle cx="{cx_ + math.cos(a) * rr * q:.1f}" cy="{cy_ + math.sin(a) * rr * q:.1f}" r="{r3.uniform(1.5, 3.5):.1f}"/>')
    o.append(f'<g fill="#e0a77a" opacity=".35" filter="url(#ob2)">{"".join(hi)}</g>')
    # 霧：底部一條、中間幾片
    o.append(f'<rect x="-20" y="{L.SILL_BACK - 70}" width="1240" height="90" fill="url(#omist)"/>')
    o.append('<g fill="#e8c6c2" opacity=".32" filter="url(#ob14)">'
             f'<ellipse cx="300" cy="{L.SILL_BACK - 30}" rx="260" ry="22"/><ellipse cx="820" cy="{L.SILL_BACK - 45}" rx="300" ry="18"/>'
             f'<ellipse cx="560" cy="{L.SILL_BACK - 90}" rx="200" ry="14"/></g>')
    return ''.join(o)


# ---------- 窗台 ----------

PUDDLES = [(1056, 732, 60, 11), (104, 856, 42, 9)]


def puddle_poly(px, py, rx, ry, seed):
    r = random.Random(seed)
    pts = []
    for i in range(28):
        a = 2 * math.pi * i / 28
        k = 1 + 0.18 * math.sin(3 * a + seed) + 0.1 * math.sin(5 * a + 2 * seed) + r.uniform(-0.05, 0.05)
        pts.append((px + math.cos(a) * rx * k, py + math.sin(a) * ry * k))
    return pts


def sill():
    gx, gy = L.GLOW
    o = []
    T, B = L.SILL_BACK, L.CH_BACK
    top_h = B - T
    o.append(f'<rect x="-10" y="{T}" width="1220" height="{top_h}" fill="url(#otop)"/>')
    # 大塊的色斑（石頭本身的深淺、雨水滲進去的暗斑）
    o.append(f'<rect x="-10" y="{T}" width="1220" height="{top_h}" fill="#fff" filter="url(#omottle)"/>')
    # 細的石紋（很淡的凹凸）
    o.append(f'<rect x="-10" y="{T}" width="1220" height="{top_h}" fill="#fff" filter="url(#ostone)"/>')
    # 濕石上的天光：遠緣最亮（掠射），往前淡；被石面的粗糙打碎成一片一片
    o.append(f'<rect x="-10" y="{T}" width="1220" height="{top_h}" fill="url(#owetsky)" filter="url(#osheen)"/>')
    # 熔金的倒影：光源正下方一道直的亮帶
    o.append(f'<rect x="{gx - 120}" y="{T}" width="240" height="{top_h}" fill="url(#oref)" filter="url(#osheen2)"/>')
    # 從左上斜流進來的金光落在石面上（蠑螈站的那一段）
    o.append(f'<ellipse cx="470" cy="{T + 150}" rx="400" ry="120" fill="url(#opool)" filter="url(#ob30)"/>')
    # 小坑與崩角
    r = random.Random(31)
    pits = []
    for _ in range(520):
        x = r.uniform(0, 1200)
        y = r.uniform(T + 4, B - 3)
        rr = r.uniform(0.6, 1.8) * (0.7 + 0.6 * (y - T) / top_h)
        pits.append(f'M{J(x, y)}h.1')
    o.append(f'<path d="{"".join(pits[:260])}" stroke="#2a2026" stroke-width="2" stroke-linecap="round" opacity=".45"/>')
    o.append(f'<path d="{"".join(pits[260:])}" stroke="#2a2026" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>')
    o.append(f'<path d="{"".join(pits[260:400])}" stroke="#e8c9b0" stroke-width="1" stroke-linecap="round" opacity=".35" transform="translate(-1 -1)"/>')
    # 水窪：遠側映著低空的金，近側映著高空的紫
    for i, (px, py, rx, ry) in enumerate(PUDDLES):
        poly = puddle_poly(px, py, rx, ry, i + 3)
        o.append(f'<ellipse cx="{px}" cy="{py + 2}" rx="{rx * 1.35:.0f}" ry="{ry * 1.6:.0f}" fill="#231a22" opacity=".35" filter="url(#ob10)"/>')
        o.append(f'<path d="{P([(x, y + 1.6) for x, y in poly])}" fill="#2a2028" opacity=".5" filter="url(#obr5)"/>')
        o.append(f'<path d="{P(poly)}" fill="url(#opud)" stroke="#1c1418" stroke-width="1.2" stroke-opacity=".5" filter="url(#obr5)"/>')
        far = [p for p in poly if p[1] < py][::-1]
        o.append(f'<path d="M{" ".join(J(x, y + 1) for x, y in far)}" stroke="#fff1c8" stroke-width="1.4" fill="none" opacity=".75"/>')
        o.append(f'<ellipse cx="{px - rx * 0.2:.0f}" cy="{py - ry * 0.25:.0f}" rx="{rx * 0.45:.0f}" ry="{ry * 0.22:.1f}" fill="#fff4d0" opacity=".55" filter="url(#ob2)"/>')
        for k in range(2):
            cx = px + (k - 0.5) * rx * 0.8
            o.append(f'<ellipse cx="{cx:.0f}" cy="{py + ry * 0.15:.0f}" rx="{6 + 4 * k}" ry="{1.6 + k}" fill="none" stroke="#fde2b8" stroke-width=".9" opacity=".6"/>')
    # 接縫
    ja, jb = L.joint_x(L.JOINTS_FRONT[1], T), L.joint_x(L.JOINTS_FRONT[1], B)
    o.append(f'<path d="M{J(ja, T)}L{J(jb, B)}" stroke="#1f181d" stroke-width="3.6" opacity=".8" filter="url(#obr4)"/>')
    o.append(f'<path d="M{J(ja + 3.4, T)}L{J(jb + 3.8, B)}" stroke="#d9bfae" stroke-width="1.1" opacity=".45"/>')
    # 裂紋
    rr_ = random.Random(3)
    cracks = []
    for sx, sy, ang, ln in [(1010, 640, 1.9, 120), (90, 770, 0.35, 70), (880, 690, 2.6, 70), (1120, 760, 1.2, 50)]:
        x, y = sx, sy
        pts = [(x, y)]
        for _ in range(int(ln / 7)):
            ang += rr_.uniform(-0.5, 0.5)
            x += math.cos(ang) * 7
            y += math.sin(ang) * 7 * 0.45
            if y > B - 2 or y < T + 4:
                break
            pts.append((x, y))
        cracks.append('M' + ' '.join(J(px, py) for px, py in pts))
    o.append(f'<path d="{"".join(cracks)}" stroke="#241b21" stroke-width="1.5" fill="none" opacity=".7"/>')
    o.append(f'<path d="{"".join(cracks)}" stroke="#e5ccb8" stroke-width=".9" fill="none" opacity=".3" transform="translate(.8 1.4)"/>')
    # 地衣：橙色的石黃衣、灰綠的殼狀地衣
    lich = []
    r4 = random.Random(21)
    for lx, ly, lr in K.LICHEN:
        orange = r4.random() < 0.55
        cols = ['#c9701f', '#e39a35', '#f2c35a'] if orange else ['#7f8a5a', '#a7ae7a', '#c9c99a']
        for _ in range(int(lr * 3)):
            a = r4.uniform(0, 2 * math.pi)
            q = r4.uniform(0, 1.0) ** 0.7
            c = cols[min(2, int(r4.random() * 3))]
            lich.append(f'<circle cx="{lx + math.cos(a) * lr * q:.1f}" cy="{ly + math.sin(a) * lr * q * 0.5:.1f}" r="{r4.uniform(1, 2.8):.1f}" fill="{c}"/>')
    o.append(f'<g opacity=".9">{"".join(lich)}</g>')
    # 遠緣稜線：金色的亮邊
    o.append(f'<path d="M-10 {T + 1.4}H1210" stroke="url(#orimg)" stroke-width="2.6"/>')
    o.append(f'<path d="M-10 {T + 5}H1210" stroke="#3a2d36" stroke-width="3" opacity=".3" filter="url(#ob2)"/>')
    # ---- 溝 ----
    o.append(f'<rect x="-10" y="{B}" width="1220" height="{L.CH_WATER - B}" fill="url(#ochw)"/>')
    o.append(f'<path d="M-10 {B + 1}H1210" stroke="#e3c09f" stroke-width="2" opacity=".65"/>')
    o.append(f'<rect x="-10" y="{L.CH_WATER}" width="1220" height="{L.CH_LIP - L.CH_WATER}" fill="url(#owat)"/>')
    o.append(f'<rect x="-10" y="{L.CH_WATER}" width="1220" height="{L.CH_LIP - L.CH_WATER}" fill="#fff" filter="url(#oripple)"/>')
    o.append(f'<ellipse cx="{gx + 6}" cy="{(L.CH_WATER + L.CH_LIP) / 2 + 6}" rx="210" ry="19" fill="url(#owglow)" filter="url(#ob6)"/>')
    o.append(f'<ellipse cx="{gx + 6}" cy="{(L.CH_WATER + L.CH_LIP) / 2 + 6}" rx="80" ry="5" fill="#fffbe8" opacity=".8" filter="url(#ob2)"/>')
    rip = []
    for rx_, ry_, a_, b_ in [(352, L.CH_WATER + 22, 22, 4.5), (590, L.CH_WATER + 28, 30, 5.5), (520, L.CH_WATER + 12, 12, 2.6),
                             (1060, L.CH_WATER + 26, 26, 5), (226, L.CH_WATER + 31, 16, 3.5), (780, L.CH_WATER + 16, 14, 3)]:
        rip.append(f'<ellipse cx="{rx_}" cy="{ry_}" rx="{a_}" ry="{b_}"/><ellipse cx="{rx_}" cy="{ry_}" rx="{a_ * 0.55:.1f}" ry="{b_ * 0.55:.1f}"/>')
    o.append(f'<g fill="none" stroke="#f9dcb2" stroke-width="1.1" opacity=".5">{"".join(rip)}</g>')
    o.append(f'<path d="M-10 {L.CH_LIP - 1}H1210" stroke="#fbe0b8" stroke-width="1.2" opacity=".55"/>')
    # 近側溝唇
    o.append(f'<rect x="-10" y="{L.CH_LIP}" width="1220" height="{L.LIP_FRONT - L.CH_LIP}" fill="url(#olip)"/>')
    o.append(f'<rect x="-10" y="{L.CH_LIP}" width="1220" height="{L.LIP_FRONT - L.CH_LIP}" fill="#fff" filter="url(#ostone2)"/>')
    o.append(f'<path d="M-10 {L.LIP_FRONT - 1.5}H1210" stroke="#f2cfa6" stroke-width="2" opacity=".65"/>')
    # 正面線腳
    o.append(f'<rect x="-10" y="{L.LIP_FRONT}" width="1220" height="{L.TORUS_BOT - L.LIP_FRONT}" fill="url(#otor)"/>')
    o.append(f'<rect x="-10" y="{L.TORUS_BOT}" width="1220" height="{L.COVE_BOT - L.TORUS_BOT}" fill="url(#ocove)"/>')
    o.append(f'<rect x="-10" y="{L.COVE_BOT}" width="1220" height="{L.FILLET_BOT - L.COVE_BOT}" fill="#7d6c68"/>')
    o.append(f'<path d="M-10 {L.COVE_BOT + 1}H1210" stroke="#c7ad9c" stroke-width="1.4" opacity=".5"/>')
    o.append(f'<rect x="-10" y="{L.FILLET_BOT}" width="1220" height="{1210 - L.FILLET_BOT}" fill="url(#owallf)"/>')
    o.append(f'<rect x="-10" y="{L.LIP_FRONT}" width="1220" height="{1210 - L.LIP_FRONT}" fill="#fff" filter="url(#omottle2)"/>')
    jf = L.JOINTS_FRONT[1]
    o.append(f'<path d="M{J(L.joint_x(jf, L.CH_LIP), L.CH_LIP)}L{J(jf, L.LIP_FRONT)}V1210" stroke="#1d171c" stroke-width="3" opacity=".75"/>')
    streak = []
    for sx, sw in [(300, 14), (468, 10), (650, 18), (905, 12), (1040, 10)]:
        streak.append(f'<path d="M{J(sx - sw, L.FILLET_BOT)}C{J(sx - sw, 1120)} {J(sx - sw * 1.6, 1160)} {J(sx - sw * 0.6, 1210)}H{fmt(sx + sw * 0.8)}C{J(sx + sw * 1.4, 1160)} {J(sx + sw, 1120)} {J(sx + sw, L.FILLET_BOT)}Z"/>')
    o.append(f'<g fill="#120d12" opacity=".3" filter="url(#ob4)">{"".join(streak)}</g>')
    return ''.join(o)


# ---------- 屋簷 ----------

def eave():
    o = []
    o.append(f'<rect x="-10" y="-10" width="1220" height="{L.EAVE_TOP_BOARD + 10}" fill="#1a1316"/>')
    x = -20
    dent = []
    while x < 1220:
        dent.append(f'<rect x="{x}" y="-10" width="30" height="{L.EAVE_TOP_BOARD + 3}" rx="1.5"/>')
        x += 46
    o.append(f'<g fill="url(#odent)">{"".join(dent)}</g>')
    o.append(f'<rect x="-10" y="{L.EAVE_TOP_BOARD}" width="1220" height="{L.FASCIA_BOT - L.EAVE_TOP_BOARD}" fill="url(#ofas)"/>')
    o.append(f'<rect x="-10" y="{L.EAVE_TOP_BOARD}" width="1220" height="{L.FASCIA_BOT - L.EAVE_TOP_BOARD}" fill="#fff" filter="url(#owood)"/>')
    # 串珠
    beads = []
    xb = -10
    yb = L.FASCIA_BOT - 6
    while xb < 1215:
        beads.append(f'<ellipse cx="{xb}" cy="{yb}" rx="5.4" ry="4"/>')
        xb += 14
    o.append(f'<g fill="url(#obead)">{"".join(beads)}</g>')
    o.append(f'<path d="M-10 {L.FASCIA_BOT - 11}H1210" stroke="#1a1316" stroke-width="2"/>')
    # 銅簷溝
    g0, g1 = L.FASCIA_BOT, L.GUTTER_BOT
    o.append(f'<rect x="-10" y="{g0}" width="1220" height="{g1 - g0}" fill="url(#ogut)"/>')
    o.append(f'<rect x="-10" y="{g0}" width="1220" height="{g1 - g0}" fill="#fff" filter="url(#ocopper)"/>')
    o.append(f'<path d="M-10 {g0 + (g1 - g0) * 0.24:.1f}H1210" stroke="#e8fff4" stroke-width="2.2" opacity=".55" filter="url(#ob2)"/>')
    o.append(f'<path d="M-10 {g0 + 2}H1210" stroke="#253a33" stroke-width="3"/>')
    o.append(f'<path d="M-10 {g1 - 1.5}H1210" stroke="url(#orimg)" stroke-width="1.8" opacity=".85"/>')
    o.append(f'<path d="M-10 {L.FASCIA_BOT - 1}H1210" stroke="url(#orimg)" stroke-width="1.2" opacity=".55"/>')
    for s in (215, 525, 835):
        o.append(f'<rect x="{s - 7}" y="{g0}" width="14" height="{g1 - g0}" fill="#2d4b41" opacity=".45"/>')
        o.append(f'<path d="M{s - 7} {g0}V{g1}M{s + 7} {g0}V{g1}" stroke="#1d2f29" stroke-width="1.4" opacity=".8"/>')
        o.append(''.join(f'<circle cx="{s}" cy="{g0 + k * 12}" r="2" fill="#183028"/>' for k in (1, 2, 3)))
    for hx in (370, 690, 1000):
        o.append(f'<rect x="{hx - 5}" y="{g0 - 8}" width="10" height="{g1 - g0 + 9}" fill="url(#ohook)"/>')
        o.append(f'<circle cx="{hx}" cy="{g0 + 4}" r="2.2" fill="#100c0e"/><circle cx="{hx}" cy="{g1 - 8}" r="2.2" fill="#100c0e"/>')
    return ''.join(o)


def defs_scene():
    gx, gy = L.GLOW
    s = []
    s.append('<linearGradient id="osky" x1="0" y1="0" x2="0" y2="1">'
             '<stop offset="0" stop-color="#2b2140"/><stop offset=".3" stop-color="#4f3658"/>'
             '<stop offset=".55" stop-color="#8a5562"/><stop offset=".76" stop-color="#cf8a5c"/>'
             '<stop offset=".9" stop-color="#eeb05e"/><stop offset="1" stop-color="#f7cf86"/></linearGradient>')
    s.append('<radialGradient id="oglow"><stop offset="0" stop-color="#ffd890" stop-opacity=".9"/>'
             '<stop offset=".35" stop-color="#f4a66a" stop-opacity=".5"/><stop offset="1" stop-color="#c76a5e" stop-opacity="0"/></radialGradient>')
    s.append('<radialGradient id="ocore"><stop offset="0" stop-color="#fff6d8"/><stop offset=".4" stop-color="#ffe0a0" stop-opacity=".8"/>'
             '<stop offset="1" stop-color="#ffc878" stop-opacity="0"/></radialGradient>')
    s.append('<linearGradient id="odeck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f1830"/>'
             '<stop offset=".7" stop-color="#3a2a48"/><stop offset="1" stop-color="#7a4a5e"/></linearGradient>')
    s.append('<linearGradient id="ocl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3e5c"/>'
             '<stop offset=".6" stop-color="#3c2b48"/><stop offset="1" stop-color="#8a5462"/></linearGradient>')
    s.append('<linearGradient id="oveil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8b0cc" stop-opacity="0"/>'
             '<stop offset=".4" stop-color="#c8b0cc" stop-opacity=".5"/><stop offset="1" stop-color="#e8c0b0" stop-opacity="0"/></linearGradient>')
    s.append('<linearGradient id="odome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a5705e" stop-opacity=".6"/>'
             '<stop offset=".4" stop-color="#4e3a52" stop-opacity="0"/></linearGradient>')
    s.append('<linearGradient id="ospire" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a8a6a"/>'
             '<stop offset=".35" stop-color="#4d625a"/><stop offset="1" stop-color="#2a3032"/></linearGradient>')
    s.append('<linearGradient id="owall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1f2e" stop-opacity=".35"/>'
             '<stop offset=".5" stop-color="#2a1f2e" stop-opacity="0"/><stop offset="1" stop-color="#e2b4a6" stop-opacity=".25"/></linearGradient>')
    s.append('<linearGradient id="otree" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a6c5a" stop-opacity=".55"/>'
             '<stop offset=".6" stop-color="#3d3a44" stop-opacity="0"/></linearGradient>')
    s.append('<linearGradient id="omist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9c8c2" stop-opacity="0"/>'
             '<stop offset=".6" stop-color="#e9c8c2" stop-opacity=".55"/><stop offset="1" stop-color="#f3d2bd" stop-opacity=".75"/></linearGradient>')
    # 石面
    s.append('<linearGradient id="otop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a08a84"/>'
             '<stop offset=".3" stop-color="#857170"/><stop offset="1" stop-color="#5a4b4e"/></linearGradient>')
    s.append('<linearGradient id="oref" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9b44c" stop-opacity="0"/>'
             '<stop offset=".35" stop-color="#e9b44c" stop-opacity=".8"/><stop offset=".5" stop-color="#fff0c0"/><stop offset=".65" stop-color="#e9b44c" stop-opacity=".8"/>'
             '<stop offset="1" stop-color="#b97a26" stop-opacity="0"/></linearGradient>')
    s.append('<linearGradient id="owetsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c477" stop-opacity=".85"/>'
             '<stop offset=".18" stop-color="#d98c6a" stop-opacity=".45"/><stop offset=".5" stop-color="#8a5a72" stop-opacity=".18"/>'
             '<stop offset="1" stop-color="#4e3a5c" stop-opacity=".05"/></linearGradient>')
    s.append('<linearGradient id="orimg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f7dc8c"/><stop offset=".25" stop-color="#fff6dc"/>'
             '<stop offset=".5" stop-color="#e9b44c"/><stop offset="1" stop-color="#b98a6a" stop-opacity=".6"/></linearGradient>')
    s.append('<linearGradient id="oback" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3a58c" stop-opacity=".45"/>'
             '<stop offset="1" stop-color="#e3a58c" stop-opacity="0"/></linearGradient>')
    s.append('<linearGradient id="opud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2cf78"/><stop offset=".12" stop-color="#c98a44"/>'
             '<stop offset=".35" stop-color="#7a4a52"/><stop offset=".7" stop-color="#3a2a46"/><stop offset="1" stop-color="#1c1626"/></linearGradient>')
    s.append('<linearGradient id="ochw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f33"/><stop offset="1" stop-color="#1c1619"/></linearGradient>')
    s.append('<linearGradient id="owat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1722"/>'
             '<stop offset=".35" stop-color="#3a2b45"/><stop offset=".8" stop-color="#8a5464"/><stop offset="1" stop-color="#c78466"/></linearGradient>')
    s.append('<radialGradient id="owglow"><stop offset="0" stop-color="#fff0c0"/><stop offset=".35" stop-color="#ffc06a" stop-opacity=".85"/>'
             '<stop offset="1" stop-color="#e88a50" stop-opacity="0"/></radialGradient>')
    s.append('<linearGradient id="olip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f7d78"/><stop offset="1" stop-color="#b09890"/></linearGradient>')
    s.append('<linearGradient id="otor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0958a"/>'
             '<stop offset=".3" stop-color="#7d6866"/><stop offset="1" stop-color="#2c2328"/></linearGradient>')
    s.append('<linearGradient id="ocove" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1418"/><stop offset="1" stop-color="#4e4044"/></linearGradient>')
    s.append('<linearGradient id="owallf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f33"/><stop offset="1" stop-color="#140f12"/></linearGradient>')
    # 屋簷
    s.append('<linearGradient id="odent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241a1c"/><stop offset=".8" stop-color="#43302c"/><stop offset="1" stop-color="#6a4a3a"/></linearGradient>')
    s.append('<linearGradient id="ofas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2224"/><stop offset=".7" stop-color="#5a3f38"/><stop offset="1" stop-color="#3a2a2a"/></linearGradient>')
    s.append('<radialGradient id="obead" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b48a6e"/><stop offset=".6" stop-color="#5e443a"/><stop offset="1" stop-color="#2a1e1e"/></radialGradient>')
    s.append('<linearGradient id="ogut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2c27"/>'
             '<stop offset=".18" stop-color="#6f9384"/><stop offset=".3" stop-color="#4c7062"/><stop offset=".72" stop-color="#263d35"/>'
             '<stop offset=".92" stop-color="#121c18"/><stop offset="1" stop-color="#6b4e34"/></linearGradient>')
    s.append('<linearGradient id="ohook" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a4c4a"/><stop offset=".4" stop-color="#2a2224"/><stop offset="1" stop-color="#120e10"/></linearGradient>')
    # 濾鏡
    s.append(brush('obr1', .012, 26, 4))
    s.append(brush('obr2', .03, 9, 8))
    s.append(brush('obr3', .06, 10, 2))
    s.append(brush('obr4', .05, 6, 6))
    s.append(brush('obr5', .025, 16, 9))
    for k, v in [('ob2', 2), ('ob4', 4), ('ob6', 6), ('ob10', 10), ('ob14', 14)]:
        s.append(blur(k, v))
    # 石面凹凸：雜訊→漫射光（光從左上）→乘回去
    def stone(fid, y0, h, freq, seed, sc, op):
        return F(fid,
                 f'<feTurbulence type="fractalNoise" baseFrequency="{freq}" numOctaves="4" seed="{seed}" result="n"/>'
                 f'<feDiffuseLighting in="n" surfaceScale="{sc}" diffuseConstant="1.05" lighting-color="#fff" result="d">'
                 f'<feDistantLight azimuth="225" elevation="38"/></feDiffuseLighting>'
                 f'<feSpecularLighting in="n" surfaceScale="{sc}" specularConstant=".9" specularExponent="22" lighting-color="#ffd8a8" result="s">'
                 f'<feDistantLight azimuth="235" elevation="30"/></feSpecularLighting>'
                 f'<feColorMatrix in="d" values="0 0 0 0 .12 0 0 0 0 .09 0 0 0 0 .1 -.9 0 0 0 .78" result="dk"/>'
                 f'<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>'
                 f'<feColorMatrix in="s2" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 {op} 0" result="s3"/>'
                 f'<feMerge><feMergeNode in="dk"/><feMergeNode in="s3"/></feMerge>'
                 f'<feComposite in2="SourceAlpha" operator="in"/>', y=y0, h=h)
    s.append(stone('ostone', L.SILL_BACK, L.CH_BACK - L.SILL_BACK, '.045 .11', 11, 1.6, .35))
    def mottle(fid, y0, h, seed, dark, light):
        return F(fid,
                 f'<feTurbulence type="fractalNoise" baseFrequency=".005 .016" numOctaves="4" seed="{seed}" result="n"/>'
                 f'<feColorMatrix in="n" values="0 0 0 0 .13 0 0 0 0 .1 0 0 0 0 .12 {dark} 0 0 0 {-dark * 0.52:.2f}" result="dk"/>'
                 f'<feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="{seed + 5}" result="m"/>'
                 f'<feColorMatrix in="m" values="0 0 0 0 .86 0 0 0 0 .74 0 0 0 0 .64 {light} 0 0 0 {-light * 0.56:.2f}" result="lt"/>'
                 f'<feMerge><feMergeNode in="dk"/><feMergeNode in="lt"/></feMerge>'
                 f'<feComposite in2="SourceAlpha" operator="in"/>', y=y0, h=h)
    s.append(mottle('omottle', L.SILL_BACK, L.CH_BACK - L.SILL_BACK, 41, 2.2, 1.6))
    s.append(mottle('omottle2', L.LIP_FRONT, 1210 - L.LIP_FRONT, 43, 2.0, .45))
    # 濕亮：天光乘上粗糙度的遮罩（只留一片一片）
    def sheen(fid, seed, k, b):
        return F(fid,
                 f'<feTurbulence type="fractalNoise" baseFrequency=".02 .07" numOctaves="3" seed="{seed}" result="n"/>'
                 f'<feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 {k} 0 0 0 {b}" result="m"/>'
                 f'<feComposite in="SourceGraphic" in2="m" operator="in"/>', y=L.SILL_BACK, h=L.CH_BACK - L.SILL_BACK)
    s.append(sheen('osheen', 52, 3.0, -1.2))
    s.append(sheen('osheen2', 53, 3.6, -1.2))
    s.append(F('oripple', '<feTurbulence type="fractalNoise" baseFrequency=".008 .25" numOctaves="2" seed="3" result="n"/>'
                          '<feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 .85 0 0 0 0 .65 2.4 0 0 0 -1.35"/>'
                          '<feComposite in2="SourceAlpha" operator="in"/>', y=L.CH_WATER, h=L.CH_LIP - L.CH_WATER))
    s.append(stone('ostone2', L.CH_LIP, L.LIP_FRONT - L.CH_LIP, '.03 .09', 12, 4, .4))
    s.append(stone('ostone3', L.LIP_FRONT, 1210 - L.LIP_FRONT, '.025 .04', 13, 4, .25))
    s.append(F('owood', '<feTurbulence type="fractalNoise" baseFrequency=".004 .18" numOctaves="3" seed="5" result="n"/>'
                        '<feColorMatrix in="n" values="0 0 0 0 .1 0 0 0 0 .06 0 0 0 0 .05 1.6 0 0 0 -.62"/>'
                        '<feComposite in2="SourceAlpha" operator="in"/>', y=0, h=L.FASCIA_BOT + 2))
    s.append(F('ocopper', '<feTurbulence type="fractalNoise" baseFrequency=".02 .06" numOctaves="3" seed="9" result="n"/>'
                          '<feColorMatrix in="n" values="0 0 0 0 .55 0 0 0 0 .33 0 0 0 0 .2 2.2 0 0 0 -1.25"/>'
                          '<feComposite in2="SourceAlpha" operator="in"/>', y=L.FASCIA_BOT, h=L.GUTTER_BOT - L.FASCIA_BOT + 2))
    # 畫布與筆觸的質感（整張）
    s.append(F('ocanvas', '<feTurbulence type="fractalNoise" baseFrequency=".42 .36" numOctaves="2" seed="21" result="n"/>'
                          '<feColorMatrix in="n" values="0 0 0 0 .1 0 0 0 0 .07 0 0 0 0 .06 1.2 0 0 0 -.56"/>'))
    s.append(sky_defs())
    return ''.join(s)


def scene_bg():
    # 注意：WebKit 把 <img> 裡的 SVG 濾鏡算在 CSS 像素解析度再放大（12-07 量過），
    # 所以城市、石面這些有細節的大群組不套整片濾鏡；濾鏡只用在本來就柔的東西（雲、霧、光暈、質感）。
    body = (sky() + f'<g>{city()}</g>' + f'<g>{sill()}</g>' + eave()
            + '<rect width="1200" height="1200" filter="url(#ocanvas)" opacity=".3"/>')
    return svg_doc(1200, 1200, body, defs_scene())


# ---------- 苔蘚 ----------

def scene_moss():
    M = L.moss_model()
    rnd = random.Random(66)
    bx, by = L.MOSS_BASE
    o = []
    # 墊子的暗底與下垂的幾縷
    o.append(f'<path d="{P(M["outline"])}" fill="url(#omg)"/>')
    st = ''.join(f'M{J(x0, y0)}Q{J((x0 + x1) / 2 + 2, (y0 + y1) / 2)} {J(x1, y1)}' for x0, y0, x1, y1 in M['strands'])
    o.append(f'<path d="{st}" stroke="#2c3a22" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    o.append(f'<path d="{st}" stroke="#7d8650" stroke-width=".9" fill="none" stroke-linecap="round" transform="translate(-.8 0)"/>')
    # 蓮座：暗面→亮面→亮葉尖
    layers = {'#252a1e': [], '#3b4530': [], '#56613b': [], '#757f4a': [], '#9ba062': []}
    for (x, y, rad, rot0) in M['rosettes']:
        top = L.moss_top(x) or by
        lit = 1 - smooth(top, by + 8, y)
        u = (x - bx) / L.MOSS_RX
        tone = clamp(0.2 + 0.7 * lit - 0.25 * u)
        star = []
        n = 7
        for k in range(n):
            a = rot0 + 2 * math.pi * k / n
            a2 = a + math.pi / n
            star.append((x + math.cos(a) * rad * 1.2, y + math.sin(a) * rad * 0.72 - rad * 0.12))
            star.append((x + math.cos(a2) * rad * 0.42, y + math.sin(a2) * rad * 0.28 - rad * 0.08))
        layers['#252a1e'].append(P([(px + 1.2, py + 1.4) for px, py in star]))
        key = '#3b4530' if tone < 0.35 else '#56613b' if tone < 0.6 else '#757f4a'
        layers[key].append(P(star))
        if tone > 0.55:
            hi = [(x + (px - x) * 0.5 - 1, y + (py - y) * 0.5 - 1.2) for px, py in star]
            layers['#9ba062'].append(P(hi))
    for col in ['#252a1e', '#3b4530', '#56613b', '#757f4a', '#9ba062']:
        op = ' opacity=".8"' if col == '#252a1e' else ''
        o.append(f'<path d="{"".join(layers[col])}" fill="{col}"{op}/>')
    # 柄與孢蒴
    setae, setae_hi, caps, caps_hi, beaks = [], [], [], [], []
    for sp in M['setae']:
        pts = L.seta_path(sp)
        setae.append('M' + ' '.join(J(x, y) for x, y in pts))
        setae_hi.append('M' + ' '.join(J(x - 0.8, y) for x, y in pts[2:]))
        cx, cy = pts[-1]
        ang = math.atan2(pts[-1][1] - pts[-2][1], pts[-1][0] - pts[-2][0])
        poly, beak, (ca, sa, Ln, Wd) = K.capsule_poly(cx, cy, ang, sp['s'], sp['young'])
        caps.append(P(poly))
        beaks.append(P(beak))
        caps_hi.append(f'M{J(cx + Ln * 0.2 * ca - Wd * 0.5 * sa, cy + Ln * 0.2 * sa + Wd * 0.5 * ca)}l{J(Ln * 0.55 * ca, Ln * 0.55 * sa)}')
    o.append(f'<path d="{"".join(setae)}" stroke="#5a1f14" stroke-width="2.1" fill="none" stroke-linecap="round"/>')
    o.append(f'<path d="{"".join(setae_hi)}" stroke="#e07a4a" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".85"/>')
    o.append(f'<path d="{"".join(caps)}" fill="url(#ocap)"/>')
    o.append(f'<path d="{"".join(beaks)}" fill="#c9a06a"/>')
    o.append(f'<path d="{"".join(caps_hi)}" stroke="#ffe0b0" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".9"/>')
    # 水珠：暗緣、底部透出暖光、左上高光
    dr = []
    for (x, y, rr) in M['drops'][::2]:
        dr.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rr:.1f}" fill="url(#odrop)"/>'
                  f'<circle cx="{x - rr * 0.38:.1f}" cy="{y - rr * 0.38:.1f}" r="{rr * 0.28:.1f}" fill="#fffdf4"/>')
    o.append(''.join(dr))
    defs = ('<radialGradient id="omg" cx=".4" cy=".2" r=".9"><stop offset="0" stop-color="#5f6a3c"/>'
            '<stop offset=".6" stop-color="#343c28"/><stop offset="1" stop-color="#1a1e15"/></radialGradient>'
            '<linearGradient id="ocap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d79a52"/>'
            '<stop offset=".5" stop-color="#8a4a22"/><stop offset="1" stop-color="#4a2412"/></linearGradient>'
            '<radialGradient id="odrop" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".85"/>'
            '<stop offset=".6" stop-color="#9fb4b0" stop-opacity=".55"/><stop offset="1" stop-color="#1f2a26" stop-opacity=".9"/></radialGradient>')
    xs = [p[0] for p in M['outline']]
    ys = [p[1] for p in M['outline']]
    for sp in M['setae']:
        pts = L.seta_path(sp)
        xs += [pts[-1][0] - 14, pts[-1][0] + 14]
        ys += [pts[-1][1] - 16]
    bbox = [math.floor(min(xs)) - 4, math.floor(min(ys)) - 4, math.ceil(max(xs)) + 4, math.ceil(max(ys)) + 4]
    # 顏色已經直接調成黃昏裡的暗橄欖綠（不套濾鏡：WebKit 會把濾鏡底下的細節算糊）
    return svg_doc(1200, 1200, ''.join(o), defs), bbox


# ---------- 雨 ----------

def scene_rain(tileH=1200):
    """雨絲：淡的冷光；左上流進來的金光把左半邊的雨點亮成熔金色（雨只上下移，金的一直在左邊）。"""
    r = random.Random(919)
    d1, d2, dg = [], [], []
    for _ in range(240):
        x = r.uniform(-40, 1240)
        y = r.uniform(0, tileH)
        ln = r.uniform(30, 90)
        dx = ln * 0.16
        lit = math.exp(-((x - 330) / 300.0) ** 2)
        tgt = dg if r.random() < 0.8 * lit else (d1 if r.random() < 0.7 else d2)
        for oy in (0, -tileH):
            if y + oy + ln > 0 and y + oy < tileH:
                tgt.append(f'M{J(x, y + oy)}l{J(dx, ln)}')
    body = (f'<path d="{"".join(d1)}" stroke="#e9dff0" stroke-width="1.3" stroke-linecap="round" opacity=".3"/>'
            f'<path d="{"".join(d2)}" stroke="#fff4e4" stroke-width="2" stroke-linecap="round" opacity=".26"/>'
            f'<path d="{"".join(dg)}" stroke="url(#org)" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>')
    defs = (F('orb', '<feGaussianBlur stdDeviation=".7"/>', x=-50, y=-50, w=1300, h=tileH + 100)
            + '<linearGradient id="org" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="30" y2="140" spreadMethod="reflect">'
              '<stop offset="0" stop-color="#b97a26"/><stop offset=".45" stop-color="#f2cf78"/><stop offset=".6" stop-color="#fff6dc"/><stop offset="1" stop-color="#e9b44c"/></linearGradient>')
    return svg_doc(1200, tileH, body, defs)


# ---------- 簷邊水滴 ----------

def scene_drip():
    o = []
    for x, ln, r in L.DRIPS:
        y0 = L.GUTTER_BOT - 1
        cy = y0 + ln + r
        pts = []
        for i in range(25):
            a = -math.pi / 2 + 2 * math.pi * i / 24
            px = x + r * math.cos(a)
            py = cy + r * math.sin(a)
            if py < cy:
                k = (cy - py) / r
                px = x + (px - x) * (1 - k) ** 1.4
                py = cy - (cy - py) * (ln + r) / r
            pts.append((px, py))
        o.append(f'<path d="{P(pts)}" fill="url(#odd)"/>')
        o.append(f'<path d="{P(pts)}" fill="none" stroke="#1d2226" stroke-width="1.1" opacity=".55"/>')
        o.append(f'<ellipse cx="{x:.1f}" cy="{cy + r * 0.45:.1f}" rx="{r * 0.6:.1f}" ry="{r * 0.35:.1f}" fill="#ffc77a" opacity=".85"/>')
        o.append(f'<ellipse cx="{x - r * 0.38:.1f}" cy="{cy - r * 0.32:.1f}" rx="{r * 0.2:.1f}" ry="{r * 0.32:.1f}" fill="#ffffff"/>')
        o.append(f'<path d="M{J(x - r * 0.15, y0 + 2)}Q{J(x - r * 0.5, cy - r)} {J(x - r * 0.75, cy - r * 0.1)}" stroke="#fff" stroke-width=".9" fill="none" opacity=".6"/>')
    defs = ('<radialGradient id="odd" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#e8b080" stop-opacity=".7"/>'
            '<stop offset=".55" stop-color="#7c8c98" stop-opacity=".55"/><stop offset="1" stop-color="#2a3038" stop-opacity=".85"/></radialGradient>')
    return svg_doc(1200, 1200, ''.join(o), defs)


# ---------- 圖鑑頁（乙）：深色畫底＋金框 ----------
import pageframe as PF  # noqa: E402

OGOLD = [('#5a3510', 0), ('#a8701f', .2), ('#dcab48', .4), ('#f6dc90', .55), ('#fff6dc', .62), ('#e8bb5a', .72), ('#9a6418', .88), ('#5a3510', 1)]


def gilt_band(x0, y0, x1, y1, w, gid, inc_lines, inc_fill):
    """一條鍍金的框帶（四邊）：底是多段漸層金，上面刻螺旋與月桂（深赭色的凹線）。"""
    o = []
    o.append(f'<path d="M{J(x0 - w / 2, y0 - w / 2)}H{fmt(x1 + w / 2)}V{fmt(y1 + w / 2)}H{fmt(x0 - w / 2)}Z'
             f'M{J(x0 + w / 2, y0 + w / 2)}V{fmt(y1 - w / 2)}H{fmt(x1 - w / 2)}V{fmt(y0 + w / 2)}Z" fill="url(#{gid})" fill-rule="evenodd" filter="url(#ohammer)"/>')
    # 框帶的內外兩道細稜：外亮內暗
    for (dx, col, sw) in [(-w / 2 + 1.2, '#fff3cf', 1.3), (w / 2 - 1.2, '#4a2a08', 1.4), (-w / 2 + 4, '#6e4410', .8), (w / 2 - 4.2, '#fbe6a8', .9)]:
        o.append(f'<rect x="{x0 + dx:.1f}" y="{y0 + dx:.1f}" width="{x1 - x0 - 2 * dx:.1f}" height="{y1 - y0 - 2 * dx:.1f}" fill="none" stroke="{col}" stroke-width="{sw}"/>')
    spirals, leaves, corners, stems = PF.band_motifs(x0, y0, x1, y1, unit=104)
    for (cx, cy, R, cw, st) in spirals:
        pts = PF.spiral_pts(cx, cy, w * 0.33, 2.6, cw, start=st)
        inc_lines.append('M' + ' '.join(J(x, y) for x, y in pts))
    for (xa, ya, xb, yb) in stems:
        inc_lines.append(f'M{J(xa, ya)}L{J(xb, yb)}')
    for (x, y, ang) in leaves:
        inc_fill.append(pathd(PF.leaf_poly(x, y, ang, w * 0.42, w * 0.12)))
    for (cx, cy) in corners:
        o.append(f'<rect x="{cx - w * 0.62:.1f}" y="{cy - w * 0.62:.1f}" width="{w * 1.24:.1f}" height="{w * 1.24:.1f}" fill="url(#{gid})" stroke="#4a2a08" stroke-width="1.2" filter="url(#ohammer)"/>')
        sq = PF.square_spiral(cx, cy, w * 0.42, 3)
        inc_lines.append('M' + ' '.join(J(x, y) for x, y in sq))
    return ''.join(o)


def page_paper():
    W, H = PF.PW, PF.PH
    gs = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for c, o in OGOLD)
    defs = (f'<linearGradient id="opg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="220" spreadMethod="reflect">{gs}</linearGradient>'
            f'<linearGradient id="opg2" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="140" y2="90" spreadMethod="reflect">{gs}</linearGradient>'
            '<radialGradient id="opground" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#2c332c"/>'
            '<stop offset=".6" stop-color="#1d231f"/><stop offset="1" stop-color="#101411"/></radialGradient>'
            '<radialGradient id="oppanel" cx=".46" cy=".44" r=".72"><stop offset="0" stop-color="#e2d4b0"/>'
            '<stop offset=".55" stop-color="#cdbb93"/><stop offset="1" stop-color="#9a8462"/></radialGradient>'
            '<radialGradient id="opmed" cx=".45" cy=".42" r=".7"><stop offset="0" stop-color="#ece2c8"/>'
            '<stop offset="1" stop-color="#bfae88"/></radialGradient>'
            '<linearGradient id="opplaque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#252b26"/><stop offset="1" stop-color="#181d1a"/></linearGradient>'
            + F('ohammer', '<feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="2" seed="9" result="n"/>'
                           '<feSpecularLighting in="n" surfaceScale="1.1" specularConstant=".55" specularExponent="24" lighting-color="#fff4d0" result="s">'
                           '<feDistantLight azimuth="225" elevation="42"/></feSpecularLighting>'
                           '<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>'
                           '<feDiffuseLighting in="n" surfaceScale=".7" diffuseConstant="1.15" lighting-color="#fff" result="d">'
                           '<feDistantLight azimuth="225" elevation="60"/></feDiffuseLighting>'
                           '<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1=".9" k2=".12" result="m"/>'
                           '<feComposite in="m" in2="s2" operator="arithmetic" k2="1" k3=".3"/>', w=W, h=H)
            + F('opbrush', '<feTurbulence type="fractalNoise" baseFrequency=".006 .02" numOctaves="4" seed="31" result="n"/>'
                           '<feColorMatrix in="n" values="0 0 0 0 .3 0 0 0 0 .36 0 0 0 0 .3 1.4 0 0 0 -.58"/>', w=W, h=H)
            + F('opcanvas', '<feTurbulence type="fractalNoise" baseFrequency=".8 .9" numOctaves="2" seed="5" result="n"/>'
                            '<feColorMatrix in="n" values="0 0 0 0 .2 0 0 0 0 .16 0 0 0 0 .1 1.2 0 0 0 -.58"/>', w=W, h=H)
            + F('opwarm', '<feTurbulence type="fractalNoise" baseFrequency=".005 .008" numOctaves="4" seed="12" result="n"/>'
                          '<feColorMatrix in="n" values="0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .26 1.2 0 0 0 -.58"/>'
                          '<feComposite in2="SourceAlpha" operator="in"/>', w=W, h=H)
            + F('opsh', '<feGaussianBlur stdDeviation="8"/>', x=-100, y=-100, w=W + 200, h=H + 200))
    o = []
    # 深色畫底：綠黑，筆觸的明暗
    o.append(f'<rect width="{W}" height="{H}" fill="url(#opground)"/>')
    o.append(f'<rect width="{W}" height="{H}" filter="url(#opbrush)" opacity=".35"/>')
    # 畫心：暖色的畫底（蠑螈在這裡）
    PX0, PY0, PX1, PY1 = 128, 150, 1072, 902
    o.append(f'<rect x="{PX0 - 10}" y="{PY0 - 6}" width="{PX1 - PX0 + 20}" height="{PY1 - PY0 + 22}" fill="#000" opacity=".55" filter="url(#opsh)"/>')
    o.append(f'<rect x="{PX0}" y="{PY0}" width="{PX1 - PX0}" height="{PY1 - PY0}" fill="url(#oppanel)"/>')
    o.append(f'<rect x="{PX0}" y="{PY0}" width="{PX1 - PX0}" height="{PY1 - PY0}" fill="#fff" filter="url(#opwarm)" opacity=".45"/>')
    inc_lines, inc_fill = [], []
    o.append(gilt_band(PX0 - 13, PY0 - 13, PX1 + 13, PY1 + 13, 26, 'opg', inc_lines, inc_fill))
    # 外圍一道細的金雙線，四角一枚螺旋
    for inset, sw in ((40, 1.6), (48, .8)):
        o.append(f'<rect x="{inset}" y="{inset}" width="{W - 2 * inset}" height="{H - 2 * inset}" fill="none" stroke="url(#opg)" stroke-width="{sw}"/>')
    for (cx, cy, sx, sy) in [(44, 44, 1, 1), (W - 44, 44, -1, 1), (W - 44, H - 44, -1, -1), (44, H - 44, 1, -1)]:
        for (d, R, cw) in ((30, 15, True), (56, 9, False)):
            spi = PF.spiral_pts(cx + sx * d * 0.72, cy + sy * d * 0.72, R, 2.6, cw if sx * sy > 0 else not cw, start=math.atan2(sy, sx))
            o.append(f'<path d="M{" ".join(J(x, y) for x, y in spi)}" stroke="url(#opg)" stroke-width="1.8" fill="none" stroke-linecap="round"/>')
        for along in (0, 1):
            for j in range(5):
                t = 70 + j * 18
                x = cx + (sx * t if along == 0 else sx * 4)
                y = cy + (sy * 4 if along == 0 else sy * t)
                base = (0 if sx > 0 else math.pi) if along == 0 else (math.pi / 2 if sy > 0 else -math.pi / 2)
                for s_ in (1, -1):
                    o.append(f'<path d="{pathd(PF.leaf_poly(x, y, base + s_ * 0.6, 14, 3.8))}" fill="url(#opg)"/>')
    # 題字牌：比底稍亮的漆牌，細金邊，兩端各一枚螺旋
    T = PF.LAYOUT['title']
    tx0, ty0, tx1, ty1 = T['x'], T['y'], T['x'] + T['w'], T['y'] + T['h']
    o.append(f'<rect x="{tx0}" y="{ty0}" width="{tx1 - tx0}" height="{ty1 - ty0}" rx="6" fill="url(#opplaque)"/>')
    o.append(f'<rect x="{tx0 + 6}" y="{ty0 + 6}" width="{tx1 - tx0 - 12}" height="{ty1 - ty0 - 12}" rx="4" fill="none" stroke="url(#opg)" stroke-width="1.4"/>')
    o.append(f'<rect x="{tx0 + 12}" y="{ty0 + 12}" width="{tx1 - tx0 - 24}" height="{ty1 - ty0 - 24}" rx="3" fill="none" stroke="url(#opg)" stroke-width=".6" opacity=".8"/>')
    for sx_ in (-1, 1):
        cx = (tx0 + tx1) / 2 + sx_ * ((tx1 - tx0) / 2 - 40)
        cy = (ty0 + ty1) / 2
        spi = PF.spiral_pts(cx, cy, 14, 2.6, sx_ > 0, start=0 if sx_ > 0 else math.pi)
        o.append(f'<path d="M{" ".join(J(x, y) for x, y in spi)}" stroke="url(#opg)" stroke-width="1.8" fill="none" stroke-linecap="round"/>')
        for j in range(3):
            x = cx - sx_ * (24 + j * 15)
            for s_ in (1, -1):
                o.append(f'<path d="{pathd(PF.leaf_poly(x, cy, (math.pi if sx_ > 0 else 0) + s_ * 0.6, 13, 3.6))}" fill="url(#opg)"/>')
    # 下一階剪影的圓章：鍍金的橢圓環＋月桂花環，裡面是淺的畫底（黑剪影才看得見）
    fr = PF.LAYOUT['next']['frame']
    cx, cy, rx, ry = fr['cx'], fr['cy'], fr['rx'], fr['ry']
    o.append(f'<ellipse cx="{cx}" cy="{cy + 6}" rx="{rx + 16}" ry="{ry + 16}" fill="#000" opacity=".55" filter="url(#opsh)"/>')
    o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx + 13}" ry="{ry + 13}" fill="url(#opg2)" filter="url(#ohammer)"/>')
    o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#opmed)" stroke="#4a2a08" stroke-width="1.6"/>')
    o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx + 12}" ry="{ry + 12}" fill="none" stroke="#fff0c4" stroke-width="1" opacity=".8"/>')
    for i in range(40):
        a = 2 * math.pi * i / 40
        x, y = cx + (rx + 6.5) * math.cos(a), cy + (ry + 6.5) * math.sin(a)
        tang = math.atan2((ry + 6.5) * math.cos(a), -(rx + 6.5) * math.sin(a))
        side_ = 1 if (i < 10 or i >= 30) else -1
        for s_ in (1, -1):
            inc_fill.append(pathd(PF.leaf_poly(x, y, tang + (0 if side_ > 0 else math.pi) + s_ * 0.6, 10, 2.8)))
    # 刻紋（凹線）：深赭＋右下一道亮邊
    o.append(f'<path d="{"".join(inc_lines)}" stroke="#fff2c8" stroke-width="1.1" fill="none" opacity=".55" transform="translate(.7 .7)"/>')
    o.append(f'<path d="{"".join(inc_lines)}" stroke="#4a2a08" stroke-width="1.3" fill="none" stroke-linecap="round"/>')
    o.append(f'<path d="{"".join(inc_fill)}" fill="#fff0c4" opacity=".5" transform="translate(.6 .6)"/>')
    o.append(f'<path d="{"".join(inc_fill)}" fill="#5a3410"/>')
    o.append(f'<rect width="{W}" height="{H}" filter="url(#opcanvas)" opacity=".28"/>')
    man = {k: (dict(v) if isinstance(v, dict) else v) for k, v in PF.LAYOUT.items()}
    man.update({
        "panel": [PX0, PY0, PX1, PY1],
        "frame": {"gilt": [PX0 - 26, PY0 - 26, PX1 + 26, PY1 + 26], "outer": [40, 40, W - 40, H - 40]},
        "titlePlaque": [tx0, ty0, tx1, ty1],
        "textColor": {"title": "#f0d9a0", "body": "#d9ccb0"},
        "_說明": "creature＝蠑螈 1200×900 圖的位置（在暖色畫心裡）；title＝漆牌（字用淡金色）；text＝深色畫底上的記事；next＝下一階黑剪影（放進 x,y,w,h，外面是鍍金圓章，裡面淺色）。SVG 裡沒有字。",
    })
    return svg_doc(W, H, ''.join(o), defs), man
