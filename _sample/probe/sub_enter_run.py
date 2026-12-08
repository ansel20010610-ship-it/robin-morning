#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、1 共同鏡頭：用 room_run.py 的伺服器與 harness 規矩（harness.lock、電源、螢幕、別的 harness、Blender）跑 sub_enter.js 一次。
room_run.py 的 --probe 只收 chain_walk，那支是共用工具不改；這裡 import 它的 Server／run_harness／probe_url。

  python3 sub_enter_run.py --tree <工作樹> [--slots noon,night] [--n 2] [--out <夾>] [--nogl] [--no-shots]

原始輸出 <out>/sub_<時段>[_nogl].txt（verify_room 第 8 項的行格式）；截圖 <out>/截圖/<時段>/。
"""
import argparse
import datetime
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
TOOLS = Path('/Users/wind0610/Desktop/知更鳥/流程盤點/修改包/收藏品_房間/宮殿穿堂_1129/共同底子/工具')
sys.path.insert(0, str(TOOLS))
import room_run as RR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--tree', required=True)
ap.add_argument('--slots', default='noon,night')
ap.add_argument('--n', type=int, default=2)
ap.add_argument('--out', default=str(RR.R / '房間' / '02_bibliothek' / '量測' / '二1_進出'))
ap.add_argument('--nogl', action='store_true')
ap.add_argument('--no-shots', action='store_true')
ap.add_argument('--cold', action='store_true', help='另量「一到書牆就點」（關鍵格還在備）')
ap.add_argument('--pu', default='', help='截圖輪推近停哪幾格（時間的比例，逗號隔開；預設 0,0.2,0.5,0.8,1）')
ap.add_argument('--vt0', action='store_true', help='關掉 startViewTransition（診斷）')
ap.add_argument('--only', default='', help='book：只量近看那幾段（診斷用；輸出 diag_<時段>.out，verify_room 不掃）')
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]
for slot in a.slots.split(','):
    t = RR.WK_T[slot]
    shots = out / '截圖' / (slot + ('_nogl' if a.nogl else ''))
    params = dict(slot=slot, t=t, n=a.n)
    if not a.no_shots:
        shots.mkdir(parents=True, exist_ok=True)
        params['dir'] = str(shots)
    if a.nogl:
        params['nogl'] = 1
    if a.only:
        params['only'] = a.only
    if a.vt0:
        params['vt'] = 0
    if a.cold:
        params['cold'] = 1
    if a.pu:
        params['pu'] = a.pu
    pre = '｜'.join(x.strip() for x in [
        subprocess.run('pmset -g | grep lowpowermode', shell=True, capture_output=True, text=True).stdout,
        subprocess.run('ps -Ao pcpu,comm -r | head -4 | tail -3', shell=True, capture_output=True, text=True).stdout.replace('\n', ' / ')])
    with RR.Server(tree) as srv:
        url = RR.probe_url(srv.port, 'sub_enter', 'bibliothek', params)
        txt, env_line = RR.run_harness(None, url, 600)
    dest = out / (('diag_%s%s_%s.out' % (a.only, '_vt0' if a.vt0 else '', slot)) if a.only else ('sub_%s%s.txt' % (slot, '_nogl' if a.nogl else '')))
    if dest.exists():
        dest.rename(dest.with_suffix('.txt.%s.prev' % datetime.datetime.now().strftime('%m%d-%H%M%S')))
    head = '# sub_enter（二、1 共同鏡頭）｜slot %s t=%s｜tree %s %s｜%s\n# %s\n# 量之前：%s\n' % (
        slot, t, tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), url, pre)
    dest.write_text(head + txt.rstrip('\n') + '\n' + env_line + '\n', encoding='utf-8')
    print('%s：%s' % (slot, dest))
