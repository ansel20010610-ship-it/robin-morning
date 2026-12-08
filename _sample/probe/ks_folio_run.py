#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、5 版畫冊：用 room_run.py 的伺服器與 harness 規矩（harness.lock、電源、螢幕、別的 harness、Blender）跑 ks_folio.js 一次（照 mz_sub_enter_run.py）。

  python3 ks_folio_run.py --tree <工作樹> [--slots noon,night] [--out <夾>] [--tag <名>] [--only real,many,n0,n1,fresh] [--noshots]

截圖放 <out>/截圖/<tag>_<時段>/；原始輸出 <out>/<tag>_<時段>.out（不是 .txt：verify_room 第 8 項不掃，這裡的格數不是正式量測）。
"""
import argparse
import datetime
import subprocess
import sys
import urllib.parse
from pathlib import Path

TOOLS = Path('/Users/wind0610/Desktop/知更鳥/流程盤點/修改包/收藏品_房間/宮殿穿堂_1129/共同底子/工具')
sys.path.insert(0, str(TOOLS))
import room_run as RR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--tree', required=True)
ap.add_argument('--slots', default='noon')
ap.add_argument('--out', default=str(RR.R / '房間' / '05_kupferstich' / '量測' / '二5_版畫冊'))
ap.add_argument('--tag', default='folio')
ap.add_argument('--only', default='')
ap.add_argument('--noshots', action='store_true')
ap.add_argument('--to', type=int, default=420)
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]


def env_now():
    return '｜'.join(x.strip() for x in [
        subprocess.run('pmset -g | grep lowpowermode', shell=True, capture_output=True, text=True).stdout,
        '螢幕鎖/電源：' + ('、'.join(RR.power_screen()) or '沒鎖、插著電'),
        subprocess.run('ps -Ao pcpu,comm -r | head -4 | tail -3', shell=True, capture_output=True, text=True).stdout.replace('\n', ' / ')])


for slot in a.slots.split(','):
    shots = out / '截圖' / ('%s_%s' % (a.tag, slot))
    shots.mkdir(parents=True, exist_ok=True)
    params = dict(go='ks_folio', room='kupferstich', slot=slot, t=RR.WK_T[slot], h='archive', wait=1500, dir=str(shots), tag='')
    if a.only:
        params['only'] = a.only
    if a.noshots:
        params['shots'] = 0
    pre = env_now()
    with RR.Server(tree) as srv:
        url = 'http://127.0.0.1:%d/pl.html?%s#/archive' % (srv.port, urllib.parse.urlencode(params, safe='/,'))
        txt, env_line = RR.run_harness(None, url, a.to)
    post = env_now()
    dest = out / ('%s_%s.out' % (a.tag, slot))
    if dest.exists():
        dest.rename(dest.with_name(dest.name + '.%s.prev' % datetime.datetime.now().strftime('%m%d-%H%M%S')))
    head = '# ks_folio（二、5 版畫冊）｜slot %s t=%s｜tree %s %s｜%s\n# %s\n# 量之前：%s\n' % (
        slot, RR.WK_T[slot], tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), url, pre)
    dest.write_text(head + txt.rstrip('\n') + '\n' + env_line + '\n# 量之後：' + post + '\n', encoding='utf-8')
    print('%s：%s' % (slot, dest))
    for l in txt.splitlines():
        if ' 紅 ' in l or l.startswith('END') or 'ERR' in l or 'REJ' in l:
            print('  ' + l[:300])
