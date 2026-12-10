#!/usr/bin/env python3
# 百靈誌：觀測鏡場景（微雨黃昏的窗簷）與圖鑑頁的紙，兩種畫法一次重產（編輯部自訂）
# 用法：python3 scripts/bailing/scene/build.py [kupfer|oel ...]（不給就兩套都產）
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ART = os.path.join(ROOT, 'assets', 'bailing', 'art')

import layout as L  # noqa: E402



def stage_for(style):
    """蠑螈那張 1200×900 圖放進場景的長方形：照畫師 manifest 的 bbox，
    讓牠的外框剛好落在石面上（上緣離遠緣 8、下緣離溝 30 留給投影），最大 0.75 倍；
    外框中心放在 x=470（中間偏左）。蠑螈的圖改了就重跑這支。"""
    p = os.path.join(ART, style, 'molch2', 'manifest.json')
    bb = [156, 292, 976, 660]
    if os.path.exists(p):
        bb = json.load(open(p, encoding='utf-8')).get('bbox', bb)
    top, bot = L.SILL_BACK + 8, L.CH_BACK - 30
    k = min(0.75, (bot - top) / (bb[3] - bb[1]))
    w = round(1200 * k)
    k = w / 1200
    y = round(top - bb[1] * k)
    x = round(470 - (bb[0] + bb[2]) / 2 * k)
    return {"x": x, "y": y, "w": w, "h": round(w * 0.75), "fromBbox": bb}


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)
    raw = len(text.encode('utf-8'))
    gz = len(gzip.compress(text.encode('utf-8'), 9))
    return raw, gz


def build(style):
    mod = __import__(style)
    out = os.path.join(ART, style)
    sizes = {}
    bg = mod.scene_bg()
    sizes['scene/bg.svg'] = write(os.path.join(out, 'scene', 'bg.svg'), bg)
    moss, bbox = mod.scene_moss()
    sizes['scene/moss.svg'] = write(os.path.join(out, 'scene', 'moss.svg'), moss)
    sizes['scene/rain.svg'] = write(os.path.join(out, 'scene', 'rain.svg'), mod.scene_rain(1200))
    sizes['scene/drip.svg'] = write(os.path.join(out, 'scene', 'drip.svg'), mod.scene_drip())
    man = {
        "viewBox": [1200, 1200],
        "stage": stage_for(style),
        "moss": {"pivot": [L.MOSS_BASE[0], L.MOSS_BASE[1] + 6], "bbox": bbox},
        "rain": {"tileH": 1200},
        "drip": {"y": L.GUTTER_BOT, "x": [d[0] for d in L.DRIPS]},
        "lens": {"cx": 600, "cy": 600, "r": 600},
        "bytes": {k: v[0] for k, v in sizes.items()},
    }
    if hasattr(mod, 'page_paper'):
        paper, pman = mod.page_paper()
        sizes['page/paper.svg'] = write(os.path.join(out, 'page', 'paper.svg'), paper)
        pman["bytes"] = {"paper.svg": sizes['page/paper.svg'][0]}
        write(os.path.join(out, 'page', 'manifest.json'), json.dumps(pman, ensure_ascii=False, indent=1) + '\n')
    write(os.path.join(out, 'scene', 'manifest.json'), json.dumps(man, ensure_ascii=False, indent=1) + '\n')
    for k, (raw, gz) in sizes.items():
        print(f'{style}/{k}\t{raw}\t{gz}')


if __name__ == '__main__':
    styles = sys.argv[1:] or ['kupfer', 'oel']
    for s in styles:
        build(s)
