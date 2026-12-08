#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""二、2 音樂廳：用 room_run.py 的伺服器與 harness 規矩（harness.lock、電源、螢幕、別的 harness、Blender）跑 mz_sub_enter.js 一次
（照 sub_enter_run.py 改：那支寫死書房）。

  python3 mz_sub_enter_run.py --tree <工作樹> [--slots noon,night] [--n 2] [--out <夾>] [--tag <名>] [--shots] [--records0] [--unveil] [--txt]

--shots：停格輪（推近停在 0／20／50／80／100%）截圖放 <out>/截圖/<tag>_<時段>/，跑完算每張平均亮度。--n 0 只停格。
原始輸出 <out>/<tag>_<時段>.out；--txt 寫 .txt（給 verify_room 第 8 項掃，只給量格數的那幾次用）。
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
ap.add_argument('--slots', default='noon')
ap.add_argument('--n', type=int, default=2)
ap.add_argument('--out', default=str(RR.R / '房間' / '03_musikzimmer' / '量測' / '二2_進出'))
ap.add_argument('--tag', default='')
ap.add_argument('--records0', action='store_true')
ap.add_argument('--unveil', action='store_true', help='白布滑落那一次（從門檻轉進唱片角）')
ap.add_argument('--pu', default='')
ap.add_argument('--vt0', action='store_true')
ap.add_argument('--shots', action='store_true')
ap.add_argument('--txt', action='store_true', help='輸出寫成 .txt（給 verify_room 第 8 項掃；量測那位用）')
ap.add_argument('--to', type=int, default=600)
ap.add_argument('--path', default='', help='二、2 整合：a,b,c,d（新三頁接上以後的整條路，探針檔頭）')
ap.add_argument('--front', action='store_true', help='二、2 整合：新到那一次房間與唱片箱頁是不是同一張')
ap.add_argument('--calm', action='store_true', help='減少動態（pl_probe.js calm=1：只改 matchMedia）')
ap.add_argument('--go', default='mz_sub_enter', help='別支探針（例 mz_sub_cold：冷開，要配 --h）')
ap.add_argument('--h', default='/records', help='開哪個網址（冷開用；預設 /records）')
ap.add_argument('--q', action='append', default=[], help='多給探針的參數 k=v（可給多次；例 mz_sub_box 的 date=2026-11-17、mz_sub_shots 的 dock=130）')
a = ap.parse_args()
tree, out = Path(a.tree).resolve(), Path(a.out)
out.mkdir(parents=True, exist_ok=True)
RR.ensure_content_index(tree)
rev = subprocess.run(['git', '-C', str(tree), 'log', '-1', '--format=%h %s'], capture_output=True, text=True).stdout.strip()[:90]
tag = a.tag or ('shots' if a.shots else 'sub')


def env_now():
    return '｜'.join(x.strip() for x in [
        subprocess.run('pmset -g | grep lowpowermode', shell=True, capture_output=True, text=True).stdout,
        '螢幕鎖/電源：' + ('、'.join(RR.power_screen()) or '沒鎖、插著電'),
        subprocess.run('ps -Ao pcpu,comm -r | head -4 | tail -3', shell=True, capture_output=True, text=True).stdout.replace('\n', ' / ')])


for slot in a.slots.split(','):
    t = RR.WK_T[slot]
    params = dict(go=a.go, room='musikzimmer', slot=slot, t=t, n=a.n)
    if a.path:
        params['path'] = a.path
    if a.front:
        params['front'] = 1
    if a.calm:
        params['calm'] = 1
    shots = out / '截圖' / ('%s_%s' % (tag, slot))
    if a.shots:
        shots.mkdir(parents=True, exist_ok=True)
        params['dir'] = str(shots)
    if a.vt0:
        params['vt'] = 0
    if a.records0:
        params['records'] = 0
    if a.unveil:
        params['unveil'] = 1
    if a.pu:
        params['pu'] = a.pu
    for kv in a.q:
        k, _, v = kv.partition('=')
        params[k] = v
    h = '/' + a.h.lstrip('#/')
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
    head = '# ' + a.go + '（二、2 音樂廳進出）｜slot %s t=%s｜tree %s %s｜%s\n# %s\n# 量之前：%s\n' % (
        slot, t, tree.name, rev, datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), url, pre)
    dest.write_text(head + txt.rstrip('\n') + '\n' + env_line + '\n# 量之後：' + post + '\n' + lum, encoding='utf-8')
    print('%s：%s' % (slot, dest))
