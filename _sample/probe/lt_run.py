#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、5 前廳信插（施工 C）：用 room_run.py 的伺服器與 harness 規矩（harness.lock、電源、螢幕、別的 harness）跑 lt_shots.js／lt_tap.js 一次。

  python3 lt_run.py --tree <工作樹> --out <夾> [--slots noon,night] [--tag <名>] [--go lt_shots] [--q k=v ...]

截圖放 <out>/<tag>_<時段>/（lt_shots 的 dir）；原始輸出 <out>/<tag>_<時段>.out。
"""
import argparse
import subprocess
import sys
import urllib.parse
from pathlib import Path

TOOLS = Path('/Users/wind0610/Desktop/知更鳥/流程盤點/修改包/收藏品_房間/宮殿穿堂_1129/共同底子/工具')
sys.path.insert(0, str(TOOLS))
import room_run as RR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--tree', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--slots', default='noon')
ap.add_argument('--tag', default='lt')
ap.add_argument('--go', default='lt_shots')
ap.add_argument('--to', type=int, default=300)
ap.add_argument('--q', action='append', default=[])
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out).resolve()
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]
for slot in a.slots.split(','):
    d = out / ('%s_%s' % (a.tag, slot))
    d.mkdir(parents=True, exist_ok=True)
    params = dict(go=a.go, slot=slot, t=RR.WK_T[slot], dir=str(d), tag='', h='saved')
    for kv in a.q:
        k, _, v = kv.partition('=')
        params[k] = v
    with RR.Server(tree) as srv:
        url = 'http://127.0.0.1:%d/pl.html?%s#/saved' % (srv.port, urllib.parse.urlencode(params, safe='/,'))
        txt, env_line = RR.run_harness(None, url, a.to)
    dest = out / ('%s_%s.out' % (a.tag, slot))
    dest.write_text('# %s｜slot %s｜tree %s %s\n# %s\n' % (a.go, slot, tree.name, rev, url) + txt.rstrip('\n') + '\n' + env_line + '\n', encoding='utf-8')
    print('%s：%s' % (slot, dest))
    print(txt[-1500:])
