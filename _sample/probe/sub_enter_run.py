#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、1 書房子畫面：用 room_run.py 的伺服器與 harness 規矩（harness.lock、電源、螢幕、別的 harness、Blender）跑 sub_enter.js 一次。
room_run.py 的 --probe 只收 chain_walk，那支是共用工具不改；這裡 import 它的 Server／run_harness。

  python3 sub_enter_run.py --tree <工作樹> --flow a,b,c,d [--slots noon,night] [--n 1] [--out <夾>] [--tag <名>]
                           [--cold <slug>] [--calm] [--vt0] [--shots]

--flow 見 sub_enter.js 檔頭（a～g、m）。--cold <slug>：網址一開始就是 #/shelf/<slug>（e 那一輪；pl_probe 的 h 也是它，不會再換一次網址）。
--calm：減少動態那一輪（pl_probe.js 在 app.js 以前把 reduce 回成 true）。--shots：截圖（GRAB）放 <out>/截圖/<tag>_<時段>/，
跑完算每張的平均亮度（0～255），寫在輸出尾巴（空白頁一眼看得出）。
原始輸出 <out>/<tag>_<時段>.out（斷言與格數行都在；.out 不給 verify_room 第 8 項掃——正式的格數由量測那位用 --flow m 量，寫 .txt）。
每跑一次前後各記一次電源、螢幕鎖、吃 CPU 的程式。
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
ap.add_argument('--flow', default='a,b,c,d')
ap.add_argument('--slots', default='noon')
ap.add_argument('--n', type=int, default=1)
ap.add_argument('--out', default=str(RR.R / '房間' / '02_bibliothek' / '量測' / '二1_整合'))
ap.add_argument('--tag', default='')
ap.add_argument('--cold', default='')
ap.add_argument('--calm', action='store_true')
ap.add_argument('--vt0', action='store_true')
ap.add_argument('--shots', action='store_true')
ap.add_argument('--warm', default='')  # TEMP
ap.add_argument('--tm', action='store_true', help='找停頓用：事件行多記引擎的分段時間（window.__efT）與這一段抓的檔（resource timing）')
ap.add_argument('--txt', action='store_true', help='輸出寫成 .txt（給 verify_room 第 8 項掃；量測那位用）')
ap.add_argument('--to', type=int, default=600)
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]
tag = a.tag or a.flow.replace(',', '')


def env_now():
    return '｜'.join(x.strip() for x in [
        subprocess.run('pmset -g | grep lowpowermode', shell=True, capture_output=True, text=True).stdout,
        '螢幕鎖/電源：' + ('、'.join(RR.power_screen()) or '沒鎖、插著電'),
        subprocess.run('ps -Ao pcpu,comm -r | head -4 | tail -3', shell=True, capture_output=True, text=True).stdout.replace('\n', ' / ')])


for slot in a.slots.split(','):
    t = RR.WK_T[slot]
    params = dict(go='sub_enter', room='bibliothek', slot=slot, t=t, n=a.n, flow=a.flow)
    shots = out / '截圖' / ('%s_%s' % (tag, slot))
    if a.shots:
        shots.mkdir(parents=True, exist_ok=True)
        params['dir'] = str(shots)
    if a.vt0:
        params['vt'] = 0
    if a.calm:
        params['calm'] = 1
    if a.tm:
        params['tm'] = 1
    if a.warm:
        params['warm'] = a.warm
    h = '/shelf/' + a.cold if a.cold else '/saved'
    params['h'] = h.lstrip('/')
    pre = env_now()
    with RR.Server(tree) as srv:
        url = 'http://127.0.0.1:%d/pl.html?%s#%s' % (srv.port, urllib.parse.urlencode(params, safe='/,'), h)
        txt, env_line = RR.run_harness(None, url, a.to)
    post = env_now()
    dest = out / ('%s_%s.%s' % (tag, slot, 'txt' if a.txt else 'out'))
    if dest.exists():
        dest.rename(dest.with_name(dest.name + '.%s.prev' % datetime.datetime.now().strftime('%m%d-%H%M%S')))
    lum = ''
    if a.shots:
        rows = []
        for p in sorted(shots.glob('*.png')):
            try:
                rows.append('%s %.1f' % (p.name, RR.mean_lum(str(p), '0,0,402,700', 402)))
            except Exception as e:  # noqa: BLE001
                rows.append('%s ?（%s）' % (p.name, e))
        lum = '# 截圖平均亮度（上方 402×700 CSS px，0～255）：\n' + '\n'.join('#   ' + r for r in rows) + '\n'
    head = '# sub_enter（二、1 整合）｜flow %s｜slot %s t=%s｜tree %s %s｜%s\n# %s\n# 量之前：%s\n' % (
        a.flow, slot, t, tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), url, pre)
    dest.write_text(head + txt.rstrip('\n') + '\n' + env_line + '\n# 量之後：' + post + '\n' + lum, encoding='utf-8')
    print('%s：%s' % (slot, dest))
