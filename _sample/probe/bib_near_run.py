#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、1 書房近看晃：用 room_run.py 的伺服器與 harness 規矩跑 bib_near_jolt.js 一次（只量，不改引擎）。
  python3 bib_near_run.py --tree <工作樹> --flow a|b|c|d1|d2 [--n 3] [--shots] [--tag <名>] [--out <夾>]
a/b/d1/d2 起點是門檻 #/saved/bibliothek；c 起點是 #/shelf（冷開）。--shots：九個時間點停格，圖放 <out>/截圖/<tag>/。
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
ap.add_argument('--flow', default='a')
ap.add_argument('--n', type=int, default=3)
ap.add_argument('--shots', action='store_true')
ap.add_argument('--tag', default='')
ap.add_argument('--out', default=str(RR.R / '房間' / '02_bibliothek' / '量測' / '二1_近看晃'))
ap.add_argument('--to', type=int, default=420)
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]
tag = a.tag or (a.flow + ('_shots' if a.shots else ''))
def env_now():
    return '｜'.join(x.strip() for x in ['螢幕鎖/電源：' + ('、'.join(RR.power_screen()) or '沒鎖、插著電'),
        subprocess.run('ps -Ao pcpu,comm -r | head -4 | tail -3', shell=True, capture_output=True, text=True).stdout.replace('\n', ' / ')])
params = dict(go='bib_near_jolt', slot='noon', t=720, flow=a.flow, n=a.n)
h = 'shelf' if a.flow == 'c' else 'saved/bibliothek'
params['h'] = h
if a.shots:
    d = out / '截圖' / tag
    d.mkdir(parents=True, exist_ok=True)
    params.update(shots=1, dir=str(d))
pre = env_now()
with RR.Server(tree) as srv:
    url = 'http://127.0.0.1:%d/pl.html?%s#/%s' % (srv.port, urllib.parse.urlencode(params, safe='/,'), h)
    txt, env_line = RR.run_harness(None, url, a.to)
post = env_now()
dest = out / ('%s.out' % tag)
if dest.exists():
    dest.rename(dest.with_name(dest.name + '.%s.prev' % datetime.datetime.now().strftime('%m%d-%H%M%S')))
dest.write_text('# bib_near_jolt｜flow %s n %s shots %s｜tree %s %s｜%s\n# %s\n# 量之前：%s\n' % (a.flow, a.n, a.shots, tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), url, pre)
                + txt.rstrip('\n') + '\n' + env_line + '\n# 量之後：' + post + '\n', encoding='utf-8')
print(dest)
