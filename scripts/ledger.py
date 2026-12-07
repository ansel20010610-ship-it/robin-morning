#!/usr/bin/env python3
"""List what has already been published, to avoid repeating topics and images.

Usage:
  python3 scripts/ledger.py --column music      # past topics in a column
  python3 scripts/ledger.py --images            # every image already used
  python3 scripts/ledger.py --topics            # every topic_key
Reserve articles (content/reserve/) are listed with the date "reserve": their topics and images count as used.
--column music ends with how many rows of the must-hear list (editorial/music-canon.md) are still unwritten; under
CANON_LOW it adds 「該補下一輪」(the option the owner picked on 2026-12-07: the shift that writes the music column tops
the list up itself).
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, figures_of, image_key, iter_articles, iter_reserve, load_json  # noqa: E402

CANON = os.path.join(ROOT, "editorial", "music-canon.md")
CANON_LOW = 10  # fewer unwritten rows than this: top the list up (the retired weekly audit's 「不到 10 首」; ~9 mornings left)


def canon_left(done):
    """(unwritten rows, last row number) of the must-hear list, or None when it is unreadable or has no rows.
    A numbered row whose 作品 cell names 指定日期 is written on its own dates, not in list order: not counted."""
    try:
        lines = open(CANON, encoding="utf-8").read().splitlines()
    except (OSError, ValueError):
        return None
    rows = []
    for line in lines:
        cells = [c.strip().strip("`") for c in line.strip().strip("|").split("|")] if line.startswith("|") else []
        if len(cells) >= 3 and cells[0].isdigit() and re.fullmatch(r"music:[\w-]+", cells[-1]):
            rows.append((int(cells[0]), cells[1], cells[-1]))
    if not rows:
        return None
    return sum(1 for _, work, key in rows if key not in done and "指定日期" not in work), max(n for n, _, _ in rows)


def print_canon_left(done):
    try:
        got, why = canon_left(done), "讀不到，或沒有編號的表格列"
    except Exception as e:  # noqa: BLE001 — the count is an extra; the listing above must stand
        got, why = None, e
    if got is None:
        print("! 必聽清單（editorial/music-canon.md）%s：剩幾首沒算" % why, file=sys.stderr)
        return
    left, last = got
    print("\n必聽清單還剩 %d 首沒寫（指定日期那一列不算）。" % left)
    if left < CANON_LOW:
        pick = "今天照常挑曲" if left else "清單已寫完：今天照 music-canon.md「補下一輪」的標準挑一首沒寫過的主流名曲"
        print("⚠ 不到 %d 首，該補下一輪（第 %d 首起）。備料把這兩行原樣交回主控，%s；"
              "誰補、怎麼補見 README「不可以做的事」的例外與 music-canon.md「補下一輪」。" % (CANON_LOW, last + 1, pick))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--column")
    ap.add_argument("--images", action="store_true")
    ap.add_argument("--topics", action="store_true")
    a = ap.parse_args()
    rows = []
    entries = list(iter_articles()) + [("reserve", c, p) for c, p in iter_reserve()]
    for day, col, path in entries:
        try:
            art = load_json(path)
        except Exception as e:  # noqa: BLE001
            print("! 無法讀取 %s：%s" % (path, e), file=sys.stderr)
            continue
        if not isinstance(art, dict):
            print("! 無法讀取 %s：頂層不是 JSON 物件" % path, file=sys.stderr)
            continue
        rows.append((day, col, art))
    if a.images:
        for day, col, art in rows:
            for f in figures_of(art):
                print("%-10s  %-14s %s" % (day, col, image_key(f.get("src"))))
        return
    if a.topics:
        for day, col, art in rows:
            print("%-10s  %-14s %s" % (day, col, art.get("topic_key", "")))
        return
    if a.column:
        hits = [(d, art) for d, c, art in rows if c == a.column]
        if not hits:
            print("（%s 尚無已刊文章）" % a.column)
        for day, art in hits:
            print("%-10s  %s\n            %s" % (day, art.get("topic_key", ""), art.get("title", "")))
        if a.column == "music":
            print_canon_left({art.get("topic_key") for _, art in hits})
        return
    ap.print_help()


if __name__ == "__main__":
    main()
