#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、4 長廊畫廊單件作品：每一輪起一個只讀的本機伺服器，經 走路_1130/程式/tools/run_harness.py（flock、等 Blender 算完、別的 harness 走開、
螢幕不鎖、插電）跑 gal_sub_enter.js 一次（不直接叫 harness2；照 mz_sub_enter_run.py 改）。一輪一次叫（run_harness.py 只印最後 80 行）。

  python3 gal_sub_enter_run.py --tree <工作樹> [--slots noon,night] [--n 2] [--out <夾>] [--tag sub] [--shots]

--shots：停格輪（推近／拉回停在 0／50／100%、頁面第一格與到了以後），截圖放 <out>/截圖/<時段>/，不記格數。
原始輸出 <out>/<tag>_<時段>.out（每輪的 harness 輸出接起來）與 .txt（加標頭，給 verify_room 第 8 項掃）。
"""
import argparse
import datetime
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

TOOLS = Path('/Users/wind0610/Desktop/知更鳥/流程盤點/修改包/收藏品_房間/宮殿穿堂_1129/共同底子/工具')
RUNH = Path('/Users/wind0610/Desktop/知更鳥/流程盤點/修改包/收藏品_房間/宮殿穿堂_1129/走路_1130/程式/tools/run_harness.py')
sys.path.insert(0, str(TOOLS))
import room_run as RR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--tree', required=True)
ap.add_argument('--slots', default='noon')
ap.add_argument('--n', type=int, default=2, help='幾輪（一輪＝一次 harness，每輪 a、b、c 各一次）')
ap.add_argument('--out', default=str(RR.R / '房間' / '04_galerie' / '量測' / '二4_進出'))
ap.add_argument('--tag', default='sub')
ap.add_argument('--shots', action='store_true')
ap.add_argument('--to', type=int, default=700)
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
    t = RR.WK_T[slot]
    rounds = 1 if a.shots else a.n
    blocks, waited = [], 0
    for i in range(1, rounds + 1):
        params = dict(go='gal_sub_enter', slot=slot, t=t, n=1)
        if a.shots:
            shots = out / '截圖' / slot
            shots.mkdir(parents=True, exist_ok=True)
            params['dir'] = str(shots)
        pre = env_now()
        with RR.Server(tree) as srv:
            url = 'http://127.0.0.1:%d/pl.html?%s#/saved' % (srv.port, urllib.parse.urlencode(params, safe='/,'))
            p = subprocess.run(['python3', str(RUNH), '--to', str(a.to), url], capture_output=True, text=True, timeout=a.to + 2700)
        txt = p.stdout + p.stderr
        post = env_now()
        m = re.findall(r'等了 (\d+)s', txt)
        w = int(m[-1]) if m else 0
        waited += w
        blocks.append('# ——— 第 %d 輪｜%s｜%s ———\n# %s\n# 量之前：%s\n%s\n# 量之後：%s\n' % (i, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), '停格' if a.shots else '量格數', url, pre, txt.rstrip('\n'), post))
        print('%s 第 %d 輪完成（run_harness 等了 %d 秒）' % (slot, i, w), flush=True)
    head = '# gal_sub_enter（二、4 長廊畫廊單件作品進出）｜slot %s t=%s｜tree %s %s｜%s｜共等鎖 %d 秒\n' % (slot, t, tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), waited)
    for ext in (('out',) if a.shots else ('txt', 'out')):
        dest = out / ('%s_%s.%s' % ('shots' if a.shots else a.tag, slot, ext))
        if dest.exists():
            dest.rename(dest.with_name(dest.name + '.%s.prev' % datetime.datetime.now().strftime('%m%d-%H%M%S')))
        dest.write_text(head + ''.join(blocks), encoding='utf-8')
    print('%s：%s' % (slot, out))
