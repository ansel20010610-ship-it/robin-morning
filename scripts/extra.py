#!/usr/bin/env python3
"""號外 (Extrablatt): a thin wine band on the front page, just above the 電訊 strip, only when something big happened
(app.js extraBand). Run at every deploy, after the wires and the football (.github/workflows/publish.yml). Two kinds:

  barca  Barça's big nights, by program, no AI, at every deploy around the clock (the half-hourly relay's included, so
         a match over at 05:58 Taiwan time is on the front page by the 06:00 or 06:30 deploy):
           - a trophy: a cup final won (on penalties too), or the league title made certain;
           - a Champions League knockout tie gone through (at the match that decides it, won or not); a first leg won,
             or a tie gone out of, is none (but against Real Madrid, below);
           - a win over Real Madrid (國家德比), friendlies too, a Champions League knockout tie's match too (the owner,
             2026-12-07: a first leg won is one, a second leg won with the tie lost is one, 「…，國家德比贏了，PK 出局」
             — 「總比分出局」 out on the aggregate, 編輯部自訂); a match that both beats Real Madrid and goes through
             makes one 號外, the going through's (編輯部自訂). Another cup's two-legged tie (the Copa del Rey's) the
             same way when its deciding match is won on goals and the tie lost (編輯部自訂, v3.2); gone through there,
             it is the derby's 號外 as before (only the Champions League's going through is one of its own).
             A deciding match won over Real Madrid on goals, the tie level, whose shoot-out has no result on ESPN
             more than PK_WAIT after kick-off: the derby is made plain (「…，國家德比贏了」), and when the result comes (to
             GIVE_UP_MATCH) that 號外 is rewritten — the same id, its at and until as they were — to the going
             through's or 「…，PK 出局」; never read, it stays plain. One match, one 號外 (編輯部自訂, v3.2).
         Out of ESPN's public site API, the one the game desk used (not an official service; it may change its shape
         one day): the fixture list (all/teams/83/schedule?fixture=true) names the matches to watch, with the round each
         is in (the event's seasonType.name: "League Phase", "Semifinals" were seen on it, 2026-11-30); from 105 minutes
         after kick-off a watched match is looked up on its league's scoreboard for its date and the day before (else
         summary?event=) until ESPN calls it over. A final is a match whose round is called "Final" there (or whose
         scoreboard season slug is "final"; the UEFA Super Cup, one match, always is); a final ESPN does not call so
         makes none (the model no longer names Barça's trophies, 2026-12-07). A tie is gone through when ESPN marks
         Barça's side "advance" (seen on the deciding legs of ties in ESPN's answers kept 2026-12-07), else when
         the two legs' scores added up say so — the first leg is the match of the same competition with the same side
         in the same round up to TIE_GAP before, as this file kept it ("legs") — and on penalties when the aggregate is
         level. A match level and won on penalties counts by the shoot-out scores (shootoutScore, seen on both sides of
         such matches in those answers), else by
         ESPN's "winner" on Barça's side (seen on every side in the samples), where a level match can only have been so
         settled: a final, a cup's one-match tie, a second leg with the tie level (that one's winner is the side gone
         through), a friendly — never a league match. When none of that can be had, there is no 號外; when a shoot-out
         there must have been has no result on ESPN yet, the match is looked up again (to GIVE_UP_MATCH).
         The league title is read off the league's standings (apis/v2 …/esp.1/standings: one table, its season in
         standings.season, as seen 2026-12-07) at every deploy from March to June: Barça's points above what any
         other side could still reach (its points and 3 for each of its matches left, of 2 × (sides − 1)) — whoever's match made it so.
         The table is not taken while a league match of the day is being played (the day's scoreboard: a live table
         counts a score that may still change), nor when it is another season's; and the title is shown only when two
         readings at least CONFIRM apart say so (a table caught half updated is not one).
         It is shown only when the same season was seen still open before, so a lost file or a late start never brings
         back an old title. The headlines are written here.
  news   the wires (content/wire.json), read by Claude (MODEL, from football.py) on the half-hourly deploys whose
         half hour is between 07:30 and 23:00 Taiwan time only (the relay starts no deploy at 07:30, so the day's first
         look is at 08:00). Only items not looked at before are sent, in one request a run, and the model only names
         which of them, if any, are big enough (PROMPT): the few a month that are (a great earthquake, a war breaking
         out, a head of state dead or newly chosen, a disaster of great loss, Taiwan's gravest political events). The
         headline is the item's own title and its address is kept for the tap. The model is shown the extras of the
         last days, so that a story's later reports are not one again. Every pick of a run is made: the model is told
         to pick one report of each event, and two events of one half hour are two extras (2026-12-07: one a run, the
         rest judged, lost the second for good). Barça's trophies are the program's alone (2026-12-07: the model,
         which read the football list for them, could name a cup wrong and make a trophy twice).
A trophy is shown once: "titles" keeps each one (competition and season) the program has shown.

Each extra keeps the moment it was first made ("at", never moved: it is keyed by the match or the address) and stays
until "until", the issue time (config.json publish_time) on the day after the Taiwan date it was made — or, made from
LATE (22:00) to midnight, on the day after that: so one made in the night between 22:00 and the morning's issue is
still there through the whole of that day, to the next morning's issue. The app shows all of those whose "until" is
still ahead, a row each, the newest on top, decided when the front page is drawn.

content/extra.json:

  {"updated": "...+08:00",
   "items": [{"id": "barca:401…", "kind": "barca", "how": "derby", "title": "巴薩 3：1 皇馬，國家德比贏了", "url": "",
              "at": "...+08:00", "until": "...+08:00"}],
   "watch": [{"id": "401…", "slug": "esp.1", "at": "2026-12-07T20:00Z", "opp": "Real Madrid", "opp_id": "86", "stage": "…"}],
   "settled": {"401…": "...+08:00"},
   "legs": [{"id": "501…", "slug": "uefa.champions", "at": "…Z", "opp": "…", "opp_id": "…", "stage": "Round of 16", "for": 2, "against": 1}],
   "titles": {"title:esp.copa_del_rey:2026": "...+08:00"}, "league": {"season": 2026, "open": true},
   "judged": {"https://…": "...+08:00"}, "tried": {"https://…": 1},
   "spend": {"cycle": "2026-11-10T00:00:00+00:00", "usd": 0.12, "calls": 30}}

"items": every extra of the last KEEP days, newest first ("how": final, league, advance, derby, trophy (the model's,
before 2026-12-07) or news). "watch": the matches still to be looked up ("pk": true on a derby made plain while its
shoot-out's result is waited for); "settled": those over, for a day. "legs": the cups' knockout matches (finals not) of the last LEGS_KEEP
days, for the tie's second leg. "titles": the trophies shown (TITLES_KEEP). "league": the season last read off the
standings and whether it was still open ("seen": when a reading first said certain, while a second is waited for).
"judged": the addresses the model has seen (while they are in the list, or
for a day and a half). "tried": failed tries of items not judged yet (GIVE_UP). "spend": what the judging has cost in the current
credit cycle, as in football.json: a deploy commits nothing, so the total rides on this file (the Actions cache), and
api_shift.py counts it with the shifts' and the football's (extra_spent). It stops only at api_shift.MONTH_CAP (with
the shifts and the football counted) and at CYCLE_MAX, a runaway guard; not at SOFT_CAP.

Environment (publish.yml sets them): EXTRA_JUDGE=1 on the half-hourly deploys only; ANTHROPIC_API_KEY;
EXTRA_PREV = ok | missing | error, as FOOTBALL_PREV: with error (the previous file could not be had) nothing is made and
nothing is written, since what was already made, judged or spent is not known. Nothing here stops a deploy.

Usage: python3 scripts/extra.py      (judging needs: pip install anthropic)
"""
import datetime as dt
import json
import math
import os
import re
import sys
import threading
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CONTENT, TW, UA  # noqa: E402
import api_shift  # noqa: E402
from football import MODEL, NO_ANSWER_USD, NoAnswer, bill_of  # noqa: E402  (the same model, prices and bill)

OUT = os.path.join(CONTENT, "extra.json")
WIRE = os.path.join(CONTENT, "wire.json")
CONFIG = os.path.join(CONTENT, "config.json")
KEEP = dt.timedelta(days=8)          # extras kept in the file (the model is shown the last SHOWN of them)
LATE = (22, 0)                       # made from this hour (Taiwan time) to midnight: kept a day longer (until_of)
JUDGE_FROM, JUDGE_TO = "07:30", "23:00"   # the half hours (Taiwan time) the model is asked in, both ends included
SHOWN = dt.timedelta(days=3)         # the extras the model is shown, so that a story's later reports are not one again
TITLES_KEEP = dt.timedelta(days=400)  # a trophy once shown is never shown again: kept past its season
JUDGED_KEEP = dt.timedelta(hours=36)
PER_RUN = 30                         # items in one request at most (the list holds 12)
GIVE_UP = 2
# USD the judging may spend in one credit cycle: a runaway guard only. A normal cycle, estimated (not measured yet):
# about 25 requests a day of a few new items each, 1.5–3 thousand tokens in and a hundred out, 0.004–0.006 USD each,
# 3–6 USD in a 33-day cycle; every item of both lists new every half hour would be about 10. 12 stops anything past that
# (a fallback model priced PRICE_OTHER, a loop) at twice the top of the normal range, as football.py's CYCLE_MAX does.
CYCLE_MAX = 12.0
MAX_TOKENS = 2000

ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer"
STANDINGS = "https://site.api.espn.com/apis/v2/sports/soccer/%s/standings"
BAR = "83"
RIVAL = "Real Madrid"            # ESPN's displayName
LEAGUE = "esp.1"
FRIENDLY = "club.friendly"
UCL = "uefa.champions"
# the cups a final of which is a trophy, as the headline names them; another cup's final is called 盃賽
CUPS = {"esp.copa_del_rey": "國王盃", "esp.super_cup": "西班牙超級盃", UCL: "歐冠", "fifa.cwc": "世俱盃", "uefa.super_cup": "歐洲超級盃"}
ONE_MATCH = {"uefa.super_cup"}   # a trophy played for in one match, whatever ESPN calls its round
# a round gone through: where to — by the fixture list's round name, or the scoreboard's season slug ("round-of-16",
# "knockout-round-playoffs", as seen 2026-12-07) read with its hyphens as spaces
NEXT = {"knockout round playoffs": "十六強", "round of 16": "八強", "quarterfinals": "四強", "semifinals": "決賽"}
OVER_AFTER = dt.timedelta(minutes=105)   # no match is over sooner (90 minutes and the half-time)
GIVE_UP_MATCH = dt.timedelta(hours=12)   # not over 12 hours after kick-off (put off, or ESPN never said): no 號外
# a derby won on goals whose tie went to a shoot-out not on ESPN yet is made plain once more than this has passed since
# kick-off (and rewritten when the shoot-out is read): extra time and penalties are over about 2 h 35 min after it, so a
# Champions League night kicking off at 04:00 Taiwan time is on the front page by the 07:00 deploy
PK_WAIT = dt.timedelta(hours=3)
AHEAD = dt.timedelta(days=10)
# ESPN's answers are waited for 30 seconds in all in a run (every request: the fixture list, the league's scoreboard
# and standings, each match looked up), 8 at most each: a deploy — the morning issue's at 07:12 or 07:22 too — is
# never held up longer by them.
# What is not asked for in time is asked at the next deploy (a match stays watched; the standings are read again).
ESPN_BUDGET = 30.0
ESPN_EACH = 8.0
# a tie's two legs: a week or so apart in the Champions League (whose league phase ends three weeks before), up to
# five weeks or more in the Copa del Rey's semi-finals
TIE_GAP = {UCL: dt.timedelta(days=15)}
TIE_GAP_ELSE = dt.timedelta(days=50)
LEGS_KEEP = dt.timedelta(days=60)
LEAGUE_MONTHS = (3, 4, 5, 6)             # Taiwan months the standings are read in: the title cannot be certain sooner
# the league title is shown when a second reading this long after the first still says certain. 25 minutes, not 30:
# the half-hourly deploys start a minute or two either side of their half hour, and 30 would often wait a third one
CONFIRM = dt.timedelta(minutes=25)
# Chinese names as the game desk had them (assets/games.js before 2026-12-07); a club not here keeps ESPN's name.
# 2026-12-07: the rest of the league's sides, of late seasons' and the Copa del Rey's, and the Champions League's
# regulars, as ESPN names them (most seen in its answers kept that day; a few not seen there, by its usual spelling)
ZH = {"Real Madrid": "皇馬", "Atlético Madrid": "馬競", "Atletico Madrid": "馬競", "Athletic Club": "畢爾包", "Real Sociedad": "皇家社會",
      "Villarreal": "比利亞雷亞爾", "Real Betis": "貝提斯", "Sevilla": "塞維亞", "Valencia": "瓦倫西亞", "Celta Vigo": "塞爾塔", "Girona": "赫羅納",
      "Manchester City": "曼城", "Sporting CP": "葡萄牙體育", "Bayern Munich": "拜仁", "Paris Saint-Germain": "巴黎聖日耳曼",
      "Internazionale": "國際米蘭", "Liverpool": "利物浦", "Arsenal": "兵工廠", "Chelsea": "切爾西", "Juventus": "尤文圖斯",
      "Borussia Dortmund": "多特蒙德", "AC Milan": "AC 米蘭", "Benfica": "本菲卡", "Napoli": "拿坡里", "Manchester United": "曼聯",
      "Tottenham Hotspur": "熱刺", "Atalanta": "亞特蘭大", "Bayer Leverkusen": "勒沃庫森", "Newcastle United": "紐卡索",
      "Aston Villa": "阿斯頓維拉", "Porto": "波爾圖", "Club Brugge": "布魯日", "Como": "科莫",
      "Alavés": "阿拉維斯", "Racing Santander": "桑坦德競技", "Osasuna": "奧薩蘇納", "Deportivo": "拉科魯尼亞", "Rayo Vallecano": "巴列卡諾",
      "Espanyol": "西班牙人", "Getafe": "赫塔菲", "Levante": "萊萬特", "Elche": "埃爾切", "Málaga": "馬拉加", "Mallorca": "馬略卡",
      "Real Oviedo": "奧維耶多", "Las Palmas": "拉斯帕爾馬斯", "Leganés": "萊加內斯", "Real Valladolid": "瓦拉多利德",
      "Real Zaragoza": "薩拉戈薩", "Sporting Gijón": "希洪競技", "Granada": "格拉納達", "Cádiz": "加的斯", "Almería": "阿爾梅里亞",
      "Eibar": "艾巴", "PSV Eindhoven": "埃因霍溫", "Feyenoord Rotterdam": "費耶諾德", "RB Leipzig": "萊比錫", "Lille": "里爾",
      "AS Monaco": "摩納哥", "Marseille": "馬賽", "AS Roma": "羅馬", "Olympiacos": "奧林匹亞科斯", "Galatasaray": "加拉塔薩雷",
      "Fenerbahce": "費內巴切", "Celtic": "塞爾提克", "Red Bull Salzburg": "薩爾斯堡", "Shakhtar Donetsk": "頓涅茨克礦工",
      "Red Star Belgrade": "貝爾格勒紅星", "Slavia Prague": "布拉格斯拉維亞", "Ajax Amsterdam": "阿賈克斯",
      "Eintracht Frankfurt": "法蘭克福", "VfB Stuttgart": "斯圖加特", "FC Copenhagen": "哥本哈根", "Brest": "布雷斯特",
      "Young Boys": "年輕人", "Bodo/Glimt": "博德閃耀", "Qarabag": "卡拉巴克"}

PROMPT = """你是台灣一份私人晨報的值班總編輯，讀者只有一位，住在台灣。首頁有一條「號外」細帶，只在真正的大事發生時才亮。你的工作：從剛進來的電訊裡，判斷有沒有哪一則夠格。

號外一個月只有寥寥幾次。發錯一次比漏掉一次更糟：拿不準就不選。大多數時候答案是一則都沒有。

輸入是 JSON：
- wire：剛進來的外電（i、src、title、lead）。
- done：最近幾天已經發過的號外標題。

外電（wire）只有到下面這個等級才算：
- 大地震、大海嘯：台灣本地有明顯傷亡或嚴重破壞，或世界上死傷慘重的。
- 戰爭爆發：國與國開戰、大規模入侵，或對一國首都、本土的大規模軍事攻擊；台海發生軍事衝突。
- 國家元首或政府首長去世、遇刺、被推翻；主要國家（台灣、美國、中國、日本等）選出新的元首或政府首長、或大選結果揭曉；教宗去世或選出新教宗。
- 死傷極為慘重的重大災難：大空難、大規模恐怖攻擊、核災等。
- 台灣重大政治事件：總統選舉或全國性公投結果、總統被罷免或彈劾、戒嚴、內閣總辭這一級。

外電裡不算的（就算是今天的頭條也不算）：
- 外交訪問、會談、聲明、譴責、制裁、關稅、談判、民調、示威。
- 選前的造勢、辯論、提名，地方選舉，部分內閣改組。
- 軍演、持續中衝突的每日戰況、停火談判。
- 股市、匯率、經濟數據、企業、科技產品。
- 元首以外的名人去世、體育賽事。
- 沒有重大傷亡的天災、颱風或天氣預報。
- done 裡已經發過的同一件事的後續報導、更新數字、各方反應。

同一件事有好幾則報導時，只選一則（最早、最清楚說出事實的那則）。

輸出 picks 陣列：每則選中的給 i 和 why（一句話，20 字內，說它屬於哪一類）。沒有夠格的就給空陣列。"""
SCHEMA = {
    "type": "object",
    "properties": {"picks": {"type": "array", "items": {
        "type": "object",
        "properties": {"i": {"type": "integer"}, "why": {"type": "string"}},
        "required": ["i", "why"], "additionalProperties": False}}},
    "required": ["picks"], "additionalProperties": False,
}


def utcnow():
    return dt.datetime.now(dt.timezone.utc)


def stamp(t):
    """Taiwan time to the minute, as the other content files write it."""
    return t.astimezone(TW).isoformat(timespec="minutes")


def when(s):
    """An ISO time (ESPN's 2026-12-07T20:00Z too) as an aware datetime, or None (for anything but such a string)."""
    if not isinstance(s, str):
        return None
    try:
        t = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=TW)


def publish_time():
    """(hour, minute) of the issue, config.json publish_time; 07:30 when it cannot be read."""
    try:
        with open(CONFIG, encoding="utf-8") as f:
            h, m = str(json.load(f).get("publish_time") or "07:30").split(":")
        return int(h), int(m)
    except (OSError, ValueError, AttributeError):
        return 7, 30


def until_of(at, pub=(7, 30)):
    """When an extra made at `at` goes: the issue time on the day after the Taiwan date it was made, or on the day after
    that when it was made from LATE to midnight (a night's extra, 22:00 to the morning's issue, stays to the next one)."""
    t = at.astimezone(TW)
    d = t.date() + dt.timedelta(days=2 if (t.hour, t.minute) >= LATE else 1)
    return dt.datetime(d.year, d.month, d.day, pub[0], pub[1], tzinfo=TW)


def season_of(t):
    """The season (its first year, as ESPN numbers it) a Taiwan date is in: from July."""
    t = t.astimezone(TW)
    return t.year if t.month >= 7 else t.year - 1


def half_of(now):
    t = now.astimezone(TW)
    return t.replace(minute=t.minute // 30 * 30, second=0, microsecond=0)


def in_hours(now):
    """Whether the half hour of now (Taiwan time) is one the model is asked in."""
    return JUDGE_FROM <= half_of(now).strftime("%H:%M") <= JUDGE_TO


def load_prev():
    """(the previous file, "ok") — or (None, "none") when there is none, (None, "bad") when it cannot be read."""
    try:
        with open(OUT, encoding="utf-8") as f:
            d = json.load(f)
    except FileNotFoundError:
        return None, "none"
    except (OSError, ValueError):
        return None, "bad"
    if not isinstance(d, dict) or not isinstance(d.get("items", []), list):
        return None, "bad"
    return d, "ok"


def field(prev, key, kind):
    """The previous file's prev[key] when it is a kind (dict or list), else an empty one: a field of the wrong kind
    (a hand edit, an old version) is taken as empty, so that it never stops a run (and the file is written whole again)."""
    v = prev.get(key) if isinstance(prev, dict) else None
    return v if isinstance(v, kind) else kind()


def spend_of(prev, start):
    """This cycle's running total from the previous file: 0 when it was another cycle's (or there was none)."""
    s, cycle = field(prev, "spend", dict), start.isoformat()
    if not isinstance(s, dict) or s.get("cycle") != cycle:
        return {"cycle": cycle, "usd": 0.0, "calls": 0}
    try:
        usd, calls = float(s.get("usd") or 0), int(s.get("calls") or 0)
    except (TypeError, ValueError):
        return {"cycle": cycle, "usd": 0.0, "calls": 0}
    return {"cycle": cycle, "usd": usd if math.isfinite(usd) and usd >= 0 else 0.0, "calls": calls}


def items_of(prev, now):
    """The previous file's extras still within KEEP, each with its at and until as they were."""
    out = []
    for x in field(prev, "items", list):
        if (not isinstance(x, dict) or not all(isinstance(x.get(k), str) and x[k] for k in ("id", "title"))
                or x.get("kind") not in ("barca", "news") or not isinstance(x.get("url", ""), str)):
            continue
        at, until = when(x.get("at")), when(x.get("until"))
        if at and until and now - at <= KEEP:
            out.append(x)
    return out


def rows(path):
    """The items of a wire-like file (wire.json, football.json) with a title and an https address."""
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return []
    return [i for i in (d.get("items") if isinstance(d, dict) else None) or []
            if isinstance(i, dict) and isinstance(i.get("title"), str) and i["title"].strip() and str(i.get("url", "")).startswith("https://")]


# ——— Barça (no AI) ———

ESPN_UNTIL = [math.inf]   # time.monotonic() past which no ESPN request is made in this run (main sets it)


def get_json(url):
    """ESPN's answer, within the run's budget: each request waited for ESPN_EACH seconds at most (by the clock, on a
    thread of its own: a slow trickle cannot hold it longer), none started once ESPN_BUDGET is spent. Raises on a
    failure or a timeout."""
    left = min(ESPN_EACH, ESPN_UNTIL[0] - time.monotonic())
    if left < 0.5:
        raise TimeoutError("ESPN 的 %.0f 秒用完了" % ESPN_BUDGET)
    box = {}

    def fetch():
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=left) as r:
                box["v"] = json.loads(r.read())
        except Exception as e:  # noqa: BLE001 — handed to the caller
            box["e"] = e
    t = threading.Thread(target=fetch, daemon=True)
    t.start()
    t.join(left)
    if t.is_alive():
        raise TimeoutError("ESPN 超過 %.0f 秒沒回" % left)
    if "e" in box:
        raise box["e"]
    return box["v"]


def score_of(x):
    """A competitor's score, a number: ESPN sends "3", or {"value": 3, "displayValue": "3"} on some lists."""
    s = x.get("score") if isinstance(x, dict) else None
    if isinstance(s, dict):
        s = s.get("value", s.get("displayValue"))
    try:
        v = float(s)
    except (TypeError, ValueError):
        return None
    return int(v) if math.isfinite(v) and v >= 0 and v == int(v) else None


def sides(c):
    """(Barça, the other side) of a competition, or (None, None)."""
    t = (c or {}).get("competitors") or []
    me = next((x for x in t if isinstance(x, dict) and str((x.get("team") or {}).get("id")) == BAR), None)
    them = next((x for x in t if isinstance(x, dict) and str((x.get("team") or {}).get("id")) != BAR), None)
    return me, them


def match_of(e):
    """A fixture-list event as {"id", "slug", "at", "opp", "opp_id", "stage"}, or None. stage is the round the event's
    seasonType names ("League Phase", "Semifinals", "Final", …; "" when there is none)."""
    if not isinstance(e, dict) or not e.get("id") or not e.get("date"):
        return None
    me, them = sides((e.get("competitions") or [None])[0])
    if not me or not them or not when(e["date"]):
        return None
    team = them.get("team") or {}
    st = e.get("seasonType") if isinstance(e.get("seasonType"), dict) else {}
    return {"id": str(e["id"]), "slug": (e.get("league") or {}).get("slug") or LEAGUE, "at": str(e["date"]),
            "opp": str(team.get("displayName") or team.get("name") or ""), "opp_id": str(team.get("id") or ""),
            "stage": str(st.get("name") or st.get("abbreviation") or "")}


def watched(m):
    """Whether match m could be a big night: a derby (friendlies too), or any cup match (a final, a knockout tie)."""
    return m["opp"] == RIVAL or m["slug"] not in (LEAGUE, FRIENDLY)


def is_final(s):
    """A round's name that says final, and only that ("Semifinals", "Quarterfinals" are not)."""
    return bool(re.fullmatch(r"(the )?finals?", str(s or "").strip().lower()))


def league_phase(s):
    return bool(re.fullmatch(r"league (phase|stage)|group stage|groups?( [a-l])?", str(s or "").strip().lower()))


def look_up(m):
    """The competition of match m as ESPN has it now (with its date, and its round as "_stage": the scoreboard's season
    slug or seasonType name), or None: its league's scoreboard on the UTC day of kick-off and the day before, then the
    match by its id."""
    at = when(m["at"]).astimezone(dt.timezone.utc)
    for day in (at.date(), at.date() - dt.timedelta(days=1)):
        d = get_json("%s/%s/scoreboard?dates=%s" % (ESPN, m["slug"], day.strftime("%Y%m%d")))
        e = next((x for x in (d.get("events") or []) if isinstance(x, dict) and str(x.get("id")) == m["id"]), None)
        if e:
            c = dict((e.get("competitions") or [{}])[0] or {})
            c["date"] = c.get("date") or e.get("date")
            c["_stage"] = str((e.get("season") or {}).get("slug") or (e.get("seasonType") or {}).get("name") or "")
            return c
    s = get_json("%s/%s/summary?event=%s" % (ESPN, m["slug"], m["id"]))
    return ((s.get("header") or {}).get("competitions") or [None])[0]


def flag(me, them, key):
    """True when ESPN marks Barça's side with key (winner, advance) and not the other, False the other way, else None."""
    a, b = (me or {}).get(key) is True, (them or {}).get(key) is True
    return True if a and not b else False if b and not a else None


def result(c):
    """("over", {"a", "b", "pens", "win", "adv", "leg", "stage"}) | ("void", None) | ("moved", new date or None) |
    ("wait", date or None). a, b: Barça's and the other side's goals; pens: the shoot-out's when ESPN sends both; win,
    adv: ESPN's winner and advance on Barça's side (flag); leg: 1 or 2 when ESPN numbers it."""
    c = c if isinstance(c, dict) else {}  # not found anywhere: waited for
    st = (c.get("status") or {}).get("type") or {}
    name = str(st.get("name") or "")
    if "CANCELED" in name:
        return "void", None
    if re.search(r"POSTPONED|SUSPENDED|ABANDONED|DELAYED", name):
        return "moved", c.get("date")
    if st.get("completed") is True:
        me, them = sides(c)
        a, b = score_of(me), score_of(them)
        if a is None or b is None:
            return "wait", c.get("date")
        pens = None
        if "shootoutScore" in (me or {}) and "shootoutScore" in (them or {}):   # a tie's second leg won 2:1 may have one
            pa, pb = score_of({"score": me["shootoutScore"]}), score_of({"score": them["shootoutScore"]})
            pens = (pa, pb) if pa is not None and pb is not None and pa != pb else None
        leg = c.get("leg")
        leg = leg.get("value") if isinstance(leg, dict) else leg
        return "over", {"a": a, "b": b, "pens": pens, "win": flag(me, them, "winner"), "adv": flag(me, them, "advance"),
                        "leg": leg if leg in (1, 2) else None, "stage": str(c.get("_stage") or "")}
    return "wait", c.get("date")


def beat(r, shootout=False):
    """Whether Barça won the match: on goals, else on the shoot-out's scores, else — level, without them, and only where
    a level match must have been settled by a shoot-out (shootout: a final, a one-match cup tie, a friendly so decided)
    — by ESPN's winner on Barça's side. A league match level is no win, whatever the flag says; nor a cup tie's second
    leg whose aggregate was not level (its winner there would be the tie's)."""
    if r["a"] != r["b"]:
        return r["a"] > r["b"]
    if r["pens"]:
        return r["pens"][0] > r["pens"][1]
    return shootout and r["win"] is True


def unread(r, agg=None):
    """Whether a match that must have gone to a shoot-out (level, the tie too when known) has none of its result yet:
    no shoot-out scores, no winner, no advance. It is looked up again at the next deploy (up to GIVE_UP_MATCH)."""
    return (r["a"] == r["b"] and (agg is None or agg[0] == agg[1]) and not r["pens"] and r["win"] is None
            and r["adv"] is None)


def score_line(m, r, pk_won=False, pens=True):
    """「巴薩 a：b 對手」, and the shoot-out when there was one: its scores, or 「PK 勝」 when the caller knows Barça won
    one (pk_won) but ESPN sent no scores."""
    s = "巴薩 %d：%d %s" % (r["a"], r["b"], ZH.get(m["opp"], m["opp"]))
    if pens and r["pens"]:
        s += "（PK %d：%d）" % r["pens"]
    elif pens and pk_won:
        s += "（PK 勝）"
    return s


# The band shows two lines of the headline (style.css .xb .h, 14.5 px Noto Serif TC; on a 402-wide phone a line is 207 px)
# and cuts the rest with …: a headline is made to fit, so that what happened (奪得…冠軍, 晉級…) is never the part cut.
# Widths as measured in WebKit (2026-12-07): a Han character or full-width sign 14.5 px, a Latin letter or figure about
# 9.5, a space 4.5; a Latin word is not broken, so a line may end that much short.
LINE_PX = 207


def width_of(s):
    return sum(14.5 if ord(ch) >= 0x2E80 else 4.5 if ch == " " else 9.5 for ch in s)


def fits(s):
    longest = max((width_of(w) for w in re.findall(r"[A-Za-zÀ-ÿ'.-]+", s)), default=14.5)
    return width_of(s) <= 2 * LINE_PX - max(longest, 14.5) - 8


def fitted(*forms):
    """The first of the headline's forms (fullest first) that fits the band's two lines; else the last, the shortest."""
    return next((f for f in forms if fits(f)), forms[-1])


def cup_tie(m, stage=""):
    """Whether match m could be a leg of a cup's knockout tie: a cup's match (not the league's nor a friendly), not of a
    league phase or group, not a final. Such matches are kept in legs, for the second leg's sake."""
    return (m["slug"] not in (LEAGUE, FRIENDLY) and not league_phase(m.get("stage")) and not is_final(m.get("stage"))
            and not is_final(stage) and m["slug"] not in ONE_MATCH)


def first_leg(m, legs):
    """The tie's first leg as kept in legs: a match of the same competition with the same side, in the same round (when
    both are named), up to TIE_GAP before m. None when there is none."""
    at = when(m["at"])
    found = [g for g in legs if g["id"] != m["id"] and g["slug"] == m["slug"]
             and ((g["opp_id"] and g["opp_id"] == m.get("opp_id")) or g["opp"] == m["opp"])
             and (not g["stage"] or not m.get("stage") or g["stage"] == m["stage"])
             and dt.timedelta(0) < at - when(g["at"]) <= TIE_GAP.get(m["slug"], TIE_GAP_ELSE)]
    return max(found, key=lambda g: g["at"]) if found else None


def next_round(*names):
    """Where a round gone through leads (NEXT), by the first of names (the fixture list's round name, the scoreboard's
    season slug) that tells; 「下一輪」 when none does."""
    for s in names:
        k = re.sub(r"[-_\s]+", " ", str(s or "")).strip().lower()
        if k in NEXT:
            return NEXT[k]
    return "下一輪"


def through(r, agg, level):
    """Whether Barça went through the tie at its deciding match r (True, False, None when it cannot be told): ESPN's
    advance on Barça's side, else the aggregate (agg, when the first leg is kept), else the shoot-out's scores, else
    ESPN's winner where it can only be the tie's. level: the match level, and the tie too when known."""
    adv = r["adv"]
    if adv is None and agg and agg[0] != agg[1]:
        adv = agg[0] > agg[1]
    elif adv is None and r["pens"]:   # a shoot-out: the tie was level
        adv = r["pens"][0] > r["pens"][1]
    elif adv is None and level:
        # the deciding match level, the tie level or not known, no shoot-out scores: ESPN's winner, which on it — be
        # it the match's (the shoot-out's) or the tie's — is the side gone through
        adv = r["win"]
    elif adv is None and agg and r["win"] is not None and r["win"] != (r["a"] > r["b"]):
        # the tie level, the match not: a winner on the side that lost the match is the tie's (the shoot-out's); on
        # the side that won it, it could be the match's, and tells nothing
        adv = r["win"]
    return adv


def derby_out(m, r, agg):
    """The headline of a tie's deciding match won over Real Madrid on goals, the tie lost: the one the owner picked,
    2026-12-07, for one out on penalties, 「巴薩 1：0 皇馬，國家德比贏了，PK 出局」 (no shoot-out scores); out on the
    aggregate the same way, 「…，總比分出局」 (編輯部自訂). Which of the two not told (no shoot-out scores, no first leg
    kept): the match alone."""
    why = ("PK 出局" if r["pens"] or (agg and agg[0] == agg[1]) else
           "總比分出局" if agg and agg[0] < agg[1] else "")
    line = score_line(m, r, pens=False) + "，國家德比贏了"
    return fitted(*([line + "，" + why] if why else []), line)


def decide(m, r, legs, late=False):
    """(how, headline, title key) for a match over, how "" when it is no 號外 (headline then says why, for the log), how
    None when a shoot-out's result is still to be had (unread): a final, then a Champions League knockout tie (a match
    won over Real Madrid there too), then another cup's tie's deciding match won over Real Madrid, then a derby.
    late (more than PK_WAIT past kick-off): a derby won on goals whose tie's shoot-out is still unread is made plain, not waited on.
    A headline whose match was not won on goals never shows its score alone (a level or a lost score with 奪冠 or 晉級
    would read as a draw or a defeat that won): with the shoot-out or the aggregate, or with no score at all."""
    stage = m.get("stage") or ""
    if m["slug"] != FRIENDLY and (is_final(stage) or is_final(r["stage"]) or m["slug"] in ONE_MATCH):
        if beat(r, shootout=True):
            cup = CUPS.get(m["slug"], "盃賽")
            # won on goals, or level and so on penalties: then the score comes with its shoot-out, or not at all
            return ("final", fitted(score_line(m, r, r["a"] == r["b"]) + "，奪得%s冠軍" % cup, "巴薩奪得%s冠軍" % cup),
                    "title:%s:%d" % (m["slug"], season_of(when(m["at"]))))
        return (None, "PK 結果還沒讀到", None) if unread(r) else ("", "決賽沒贏", None)
    g = first_leg(m, legs) if cup_tie(m, r["stage"]) else None
    agg = (g["for"] + r["a"], g["against"] + r["b"]) if g else None
    level = r["a"] == r["b"] and (agg is None or agg[0] == agg[1])   # level after this match, and the tie too if known
    plain = score_line(m, r, pens=False) + "，國家德比贏了"   # a derby won on goals, its shoot-out not read (late)
    if m["slug"] == UCL and not league_phase(stage):
        adv = through(r, agg, level)
        # the owner, 2026-12-07: against Real Madrid, a match won is a 號外 in a knockout tie too — a first leg, a second
        # leg won with the tie lost; a match that also goes through makes one, the going through's, whose headline names
        # Real Madrid (編輯部自訂: one match, one 號外). beat() without its shootout: a level match is won only by shoot-out
        # scores, and one so won went through — made as that.
        derby = m["opp"] == RIVAL and beat(r)
        if r["leg"] != 1 and (g or r["leg"] == 2 or r["adv"] is not None):   # the match that decides the tie
            if adv is True:   # the aggregate when goals decided it (level, on penalties, it says nothing the PK does not)
                to = "晉級歐冠%s" % next_round(stage, r["stage"])
                total = "，總比分 %d：%d" % agg if agg and agg[0] != agg[1] else ""
                pk = bool(agg) and agg[0] == agg[1]   # 「PK 勝」 only when the tie is known level (else the flag is the tie's)
                line = score_line(m, r, pk)
                told = r["a"] > r["b"] or bool(r["pens"]) or pk   # won on goals, or its shoot-out shown: the score may stand
                forms = ([line + total + "，" + to] if told or total else []) + ([line + "，" + to] if told else [])
                if r["a"] > r["b"]:
                    forms.append(score_line(m, r, pens=False) + "，" + to)
                return "advance", fitted(*forms, "巴薩" + to), None
            if adv is None and g and agg[0] == agg[1]:   # the tie level: a shoot-out, its result not told yet
                if late and derby and r["a"] > r["b"]:
                    return "derby", plain, None
                return None, "PK 結果還沒讀到", None
            if derby and r["a"] > r["b"]:   # won on goals, the tie not
                return "derby", derby_out(m, r, agg), None
            if derby:
                return "derby", score_line(m, r) + "，國家德比贏了", None
            return "", "被淘汰" if adv is False else "判不出有沒有晉級", None
        if stage or r["leg"] == 1:   # a knockout round's first leg (or a match of one not told apart from it)
            if derby:
                return "derby", score_line(m, r) + "，國家德比贏了", None
            return "", "淘汰賽第一回合，還沒晉級", None
        # no round named and nothing marks a tie: judged as any other match
    if (m["slug"] != UCL and m["opp"] == RIVAL and cup_tie(m, r["stage"]) and r["leg"] != 1
            and (g or r["leg"] == 2 or r["adv"] is not None) and r["a"] > r["b"]):
        # another cup's tie (the Copa del Rey's), its deciding match won over Real Madrid on goals: out of the tie, it
        # says how, as in the Champions League (編輯部自訂, v3.2); gone through, or not told, it is the derby below
        adv = through(r, agg, level)
        if adv is None and g and agg[0] == agg[1]:   # the tie level: a shoot-out, its result not told yet
            return ("derby", plain, None) if late else (None, "PK 結果還沒讀到", None)
        if adv is False:
            return "derby", derby_out(m, r, agg), None
    # a level derby decided by a shoot-out: a cup's (a one-match tie, or a second leg with the tie level) or a friendly's
    shootout = (m["slug"] != LEAGUE and not league_phase(stage) and level and r["leg"] != 1
                and not (r["leg"] == 2 and agg is None))
    if m["opp"] == RIVAL and beat(r, shootout):
        return "derby", score_line(m, r, shootout) + "，國家德比贏了", None
    if m["opp"] == RIVAL and shootout and m["slug"] != FRIENDLY and unread(r, agg):   # a cup's: a shoot-out there was
        return None, "PK 結果還沒讀到", None
    return "", "終場 %d：%d" % (r["a"], r["b"]), None


def entries_of(rows, keys):
    """The dicts of a kept list that have every key (str values, and when() for "at"), as fresh dicts of those keys."""
    out = []
    for w in rows if isinstance(rows, list) else []:
        if (isinstance(w, dict) and all(k in w for k in keys) and when(w.get("at")) and w.get("id") and w.get("slug")
                and all(isinstance(w[k], str) for k in keys if k not in ("for", "against"))):
            out.append({k: w[k] for k in keys})
    return out


def barca(prev, have, now, notes):
    """(the watch list after this run, the legs kept, the matches settled, the extras it made: {"id", "how", "title",
    "key"}, and "fix": True on one that rewrites the 號外 of its id, made plain before). A match over (or called off) is
    settled: the fixture list still has it for a while, and it is not looked up again. A derby made plain while its
    shoot-out is not read (PK_WAIT) stays watched, marked "pk", until the result is read (then rewritten and settled) or
    GIVE_UP_MATCH (then left plain)."""
    settled = {i: t for i, t in field(prev, "settled", dict).items() if isinstance(i, str) and when(t)
               and now - when(t) <= GIVE_UP_MATCH * 2}
    watch = {}
    for w in field(prev, "watch", list):
        if isinstance(w, dict) and w.get("id") and when(w.get("at")) and w.get("slug") and isinstance(w.get("opp"), str):
            watch[str(w["id"])] = {"id": str(w["id"]), "slug": str(w["slug"]), "at": str(w["at"]), "opp": w["opp"],
                                   "opp_id": str(w.get("opp_id") or ""), "stage": str(w.get("stage") or "")}
            if w.get("pk") is True:
                watch[str(w["id"])]["pk"] = True
    legs = [g for g in entries_of(field(prev, "legs", list), ("id", "slug", "at", "opp", "opp_id", "stage", "for", "against"))
            if type(g["for"]) is int and type(g["against"]) is int and now - when(g["at"]) <= LEGS_KEEP]
    try:
        d = get_json("%s/all/teams/%s/schedule?fixture=true" % (ESPN, BAR))
        for e in d.get("events") or []:
            m = match_of(e)
            if m and watched(m) and m["id"] not in settled and -GIVE_UP_MATCH <= when(m["at"]) - now <= AHEAD:
                if (watch.get(m["id"]) or {}).get("pk") is True:   # the list's fresh copy keeps the mark
                    m["pk"] = True
                watch[m["id"]] = m
    except Exception as e:  # noqa: BLE001 — the list as it was; the next deploy reads it again
        notes.append("賽程讀不到（%s）" % type(e).__name__)
    made, keep = [], []
    for m in sorted(watch.values(), key=lambda x: x["at"]):
        at, iid = when(m["at"]), "barca:" + m["id"]
        pk = m.get("pk") is True and iid in have   # its 號外 made plain, the shoot-out's result still looked for
        if iid in have and not pk:
            continue
        if now - at > GIVE_UP_MATCH:
            notes.append("%s 那場開賽 12 小時還讀不到 PK 結果，維持一般德比" % m["opp"] if pk else
                         "%s 開賽 12 小時還沒有結果，不等了" % m["opp"])
            continue
        if now - at < OVER_AFTER:
            keep.append(m)
            continue
        try:
            got, x = result(look_up(m))
        except Exception as e:  # noqa: BLE001 — asked again next time
            notes.append("比分讀不到（%s）" % type(e).__name__)
            keep.append(m)
            continue
        how, title, key = decide(m, x, legs) if got == "over" else ("", "", None)
        plain = got == "over" and how is None and not pk and now - at > PK_WAIT
        if plain:   # a derby won on goals, its shoot-out still not read: made plain now, rewritten when it is
            how, title, key = decide(m, x, legs, late=True)
            plain = how is not None
        if got == "void" or (got == "over" and how is not None and not plain):
            settled[m["id"]] = stamp(now)
        if got == "over" and cup_tie(m, x["stage"]):   # kept as a leg (a first leg level is so, while it is waited on)
            legs = [g for g in legs if g["id"] != m["id"]] + [dict(
                {k: m[k] for k in ("id", "slug", "at", "opp", "opp_id", "stage")}, **{"for": x["a"], "against": x["b"]})]
        if pk:   # the plain derby's match: rewritten in place when its shoot-out is read, never made again
            if got == "over" and how:
                made.append({"id": iid, "how": how, "title": title, "key": key, "fix": True})
            elif got == "over" and how is None:
                notes.append("%s 那場%s（已先發一般德比），下次再看" % (m["opp"], title))
                keep.append(m)
            elif got in ("over", "void"):
                notes.append("%s 那場維持一般德比（%s）" % (m["opp"], title or "取消"))
            else:
                keep.append(m)
            continue
        if got == "void":
            notes.append("%s 那場取消" % m["opp"])
        elif got == "over" and how is None:
            notes.append("%s 那場%s，下次再看" % (m["opp"], title))
            keep.append(m)
        elif got == "over":
            if how:
                made.append({"id": iid, "how": how, "title": title, "key": key})
                if plain:
                    notes.append("%s 那場開賽超過 %d 小時還讀不到 PK 結果，先發一般德比，讀到再改寫" % (m["opp"], PK_WAIT.seconds // 3600))
                    keep.append(dict(m, pk=True))
            else:
                notes.append("%s 那場（%s）不是號外：%s" % (m["opp"], m["stage"] or m["slug"], title))
        else:
            if x and when(x) and str(x) != m["at"]:
                m = dict(m, at=str(x))  # put off or moved: waited for at its new time
            keep.append(m)
    return keep, legs, settled, made


def standings_of(d, season=None):
    """[(team id, played, points)] out of ESPN's standings answer: one table, its entries' team.id and the stats named
    gamesPlayed and points — and, given a season, the table's own has to be it (standings.season, else the answer's
    season.year; both 2026 on the one seen, 2026-12-07). Raises ValueError when it does not read so."""
    tables = []
    if isinstance(d, dict):
        tables += [c["standings"] for c in d.get("children") or [] if isinstance(c, dict) and isinstance(c.get("standings"), dict)]
        if isinstance(d.get("standings"), dict):
            tables.append(d["standings"])
    if len(tables) != 1:
        raise ValueError("%d 個表" % len(tables))
    if season is not None:
        on = tables[0].get("season")
        if type(on) is not int:
            on = d["season"].get("year") if isinstance(d.get("season"), dict) else None
        if on != season:
            raise ValueError("表是 %s 季的，不是 %d 季" % (on, season))
    rows = []
    for e in tables[0].get("entries") or []:
        tid = str(((e if isinstance(e, dict) else {}).get("team") or {}).get("id") or "")
        st = {x.get("name"): x.get("value") for x in e.get("stats") or [] if isinstance(x, dict)}
        p, pts = st.get("gamesPlayed"), st.get("points")
        if not tid or not all(isinstance(v, (int, float)) and math.isfinite(v) and v >= 0 for v in (p, pts)):
            raise ValueError("缺場數或積分")
        rows.append((tid, int(p), int(pts)))
    if len(rows) < 10 or len({r[0] for r in rows}) != len(rows):
        raise ValueError("%d 隊" % len(rows))
    return rows


def clinched(rows):
    """(whether Barça's title is certain, Barça's matches left): its points above any other side's points and 3 for each
    match that side has left, of 2 × (sides − 1) — a tie on points (head-to-head) is not taken as certain."""
    total = 2 * (len(rows) - 1)
    me = next((r for r in rows if r[0] == BAR), None)
    if not me:
        raise ValueError("表上沒有巴薩")
    if any(r[1] > total for r in rows):
        raise ValueError("場數超過 %d" % total)
    return me[2] > max(r[2] + 3 * (total - r[1]) for r in rows if r[0] != BAR), total - me[1]


def playing(d):
    """Whether a match on ESPN's scoreboard answer is being played: its status state "in" (a half, the break, extra
    time, a shoot-out; "pre" before, "post" after, as seen). Raises ValueError when the answer has no list of matches."""
    if not isinstance(d, dict) or not isinstance(d.get("events"), list):
        raise ValueError("計分板沒有比賽清單")
    state = lambda x: ((x.get("status") if isinstance(x.get("status"), dict) else {}).get("type") or {}) if isinstance(x, dict) else {}
    for e in d["events"]:
        if isinstance(e, dict) and any(isinstance(s, dict) and s.get("state") == "in"
                                       for s in [state(e)] + [state(c) for c in e.get("competitions") or []]):
            return True
    return False


def league(prev, titles, now, notes):
    """(the league state after this run, a title found or None: {"key", "title"}; title None when it is only to be
    recorded — certain already the first time this season was seen). The standings are not read while a league match
    is being played, by the scoreboard of the UTC date (the league plays between 10 and 22 o'clock UTC: the same date
    in ESPN's own, American, calendar); not when that cannot be read either. A title is shown when a second reading
    at least CONFIRM after the first still says certain ("seen"); a reading that says open again starts it over."""
    st = field(prev, "league", dict)
    if now.astimezone(TW).month not in LEAGUE_MONTHS:
        return st, None
    season = season_of(now)   # the date's: one title, one key
    try:
        if playing(get_json("%s/%s/scoreboard?dates=%s" % (ESPN, LEAGUE, now.astimezone(dt.timezone.utc).strftime("%Y%m%d")))):
            notes.append("西甲有比賽正在踢，這次不看積分榜")
            return st, None
    except Exception as e:  # noqa: BLE001 — read again at the next deploy
        notes.append("西甲計分板讀不到（%s），這次不看積分榜" % (str(e) if isinstance(e, ValueError) else type(e).__name__))
        return st, None
    try:
        done, left = clinched(standings_of(get_json(STANDINGS % LEAGUE), season))
    except Exception as e:  # noqa: BLE001 — read again at the next deploy
        notes.append("西甲積分榜讀不到（%s）" % (str(e) if isinstance(e, ValueError) else type(e).__name__))
        return st, None
    key = "title:%s:%d" % (LEAGUE, season)
    if not done:
        return {"season": season, "open": True}, None
    if key in titles:
        return {"season": season, "open": False}, None
    if st.get("season") == season and st.get("open") is True:
        seen = when(st.get("seen"))
        if seen and seen <= now and now - seen >= CONFIRM:
            return {"season": season, "open": False}, {"key": key, "title": "巴薩奪得西甲冠軍" + ("，還剩 %d 輪提前封王" % left if left > 0 else "")}
        seen = seen if seen and seen <= now else now
        notes.append("西甲積分榜說巴薩封王了（%s 起讀到），隔 %d 分鐘再讀到一樣才發" % (stamp(seen)[11:16], CONFIRM.seconds // 60))
        return {"season": season, "open": True, "seen": stamp(seen)}, None
    notes.append("西甲冠軍早已確定（這季沒看過未定的時候），記下不發")
    return {"season": season, "open": False}, {"key": key, "title": None}


# ——— The model ———

def may_judge(spent, now):
    """None when this run may ask the model, else why not. Every condition has to hold."""
    if os.environ.get("EXTRA_JUDGE") != "1":
        return "只在每半小時那次部署判（EXTRA_JUDGE 沒設）"
    if not in_hours(now):
        return "不在 %s–%s" % (JUDGE_FROM, JUDGE_TO)
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return "沒有 ANTHROPIC_API_KEY"
    try:
        month = api_shift.month_total(t=now)
    except Exception as e:  # noqa: BLE001 — a ledger that cannot be read is no reason to guess
        return "讀不到 API 班次的帳（%s）" % type(e).__name__
    fb = api_shift.football_spent(now)[0]
    if month + fb + spent >= api_shift.MONTH_CAP:
        return "本期 API 班次 %.2f、足球 %.2f、號外 %.2f 美元，到了 %.0f 的線" % (month, fb, spent, api_shift.MONTH_CAP)
    if spent >= CYCLE_MAX:
        return "本期號外已花 %.2f 美元，到了 %.0f 的上限" % (spent, CYCLE_MAX)
    return None


def call(args):
    """One request; the answer as the SDK gives it. Raises NoAnswer on a timeout or no connection."""
    import anthropic  # here, not at the top: without the package the rest still runs
    client = anthropic.Anthropic(timeout=60.0, max_retries=1)
    try:
        try:
            return client.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **args)
        except (anthropic.BadRequestError, TypeError) as e:  # as football.py: a 400, or an SDK without these arguments
            print("::warning::號外：帶退路模型的請求被拒（%s），不帶再問一次" % str(getattr(e, "message", e))[:200])
            return client.messages.create(**args)
    except (anthropic.APITimeoutError, anthropic.APIConnectionError) as e:
        raise NoAnswer("%s: %s" % (type(e).__name__, str(e)[:200]))


def judge(wire, done):
    """Ask the model about the new wires. Returns (picks, bill, why): picks is a list of (index, why) that passed the
    checks, in the model's order; why is "" or what was wrong with the answer as a whole."""
    row = lambda k, i: {"i": k, "src": i.get("src") or "", "title": i["title"], "lead": i.get("lead") or ""}
    ask = json.dumps({"wire": [row(k, i) for k, i in enumerate(wire)], "done": done}, ensure_ascii=False)
    resp = call(dict(model=MODEL, max_tokens=MAX_TOKENS, system=PROMPT, messages=[{"role": "user", "content": ask}],
                     output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}}))
    bill = bill_of(resp)
    if resp.stop_reason in ("refusal", "max_tokens"):
        return [], bill, "stop_reason=%s" % resp.stop_reason
    try:
        answer = json.loads(next(b.text for b in resp.content if b.type == "text"))
    except (StopIteration, ValueError):
        return [], bill, "回答不是 JSON"
    if not isinstance(answer, dict) or not isinstance(answer.get("picks"), list):
        return [], bill, "回答沒有 picks"
    picks, seen = [], set()
    for p in answer["picks"]:
        if not isinstance(p, dict):
            continue
        i, why = p.get("i"), p.get("why")
        if type(i) is not int or not 0 <= i < len(wire) or i in seen:
            continue
        seen.add(i)
        picks.append((i, str(why or "")[:60]))
    return picks, bill, ""


def tries_of(prev):
    return {u: n for u, n in field(prev, "tried", dict).items() if isinstance(u, str) and type(n) is int and n > 0}


def main():
    now = utcnow()
    ESPN_UNTIL[0] = time.monotonic() + ESPN_BUDGET
    got = os.environ.get("EXTRA_PREV", "")
    prev, state = load_prev()
    if got not in ("ok", "missing") or state == "bad" or (got == "ok" and state != "ok"):
        # what was already made, judged or spent is not known: making anything now could make it twice
        print("號外：上一版讀不到（EXTRA_PREV=%s，%s），這次不做、不寫" % (got or "沒設", state))
        return 0
    pub, half = publish_time(), half_of(now)
    items = items_of(prev, now)
    have = {x["id"] for x in items}
    spend = spend_of(prev, api_shift.cycle(now)[0])
    titles = {k: t for k, t in field(prev, "titles", dict).items() if isinstance(k, str) and when(t) and now - when(t) <= TITLES_KEEP}
    notes, made = [], []

    def add(id_, kind, how, title, url=""):
        items.insert(0, {"id": id_, "kind": kind, "how": how, "title": title, "url": url,
                         "at": stamp(now), "until": stamp(until_of(now, pub))})
        have.add(id_)
        made.append(title)

    def trophy(key):
        """Whether a trophy may be shown (never twice: a final's and the league's are keyed alike); recorded if so."""
        if key and key in titles:
            return False
        if key:
            titles[key] = stamp(now)
        return True

    # Barça's matches and the league's standings, at every deploy
    watch, legs, settled, wins = barca(prev, have, now, notes)
    for w in wins:
        if w.get("fix"):   # a plain derby's shoot-out read at last: the same 號外 rewritten, its at and until as they were
            x = next((x for x in items if x["id"] == w["id"]), None)
            if x is None:
                notes.append("要改寫的「%s」不在了，不改寫" % w["title"])
            elif (x.get("how"), x["title"]) != (w["how"], w["title"]):
                notes.append("改寫「%s」→「%s」" % (x["title"], w["title"]))
                x["how"], x["title"] = w["how"], w["title"]
            continue
        if trophy(w["key"]):
            add(w["id"], "barca", w["how"], w["title"])
        else:
            notes.append("「%s」這座冠軍已經發過" % w["title"])
    lg, title = league(prev, titles, now, notes)
    if title and trophy(title["key"]) and title["title"]:
        add(title["key"], "barca", "league", title["title"])

    # the model, on the half-hourly deploys in the day's hours: the wires only (Barça's trophies are the program's)
    wire = rows(WIRE)
    listed = {i["url"] for i in wire}
    judged = {u: t for u, t in field(prev, "judged", dict).items()
              if isinstance(u, str) and when(t) and (u in listed or now - when(t) <= JUDGED_KEEP)}
    tried = tries_of(prev)
    new_w = [i for i in wire if i["url"] not in judged and tried.get(i["url"], 0) < GIVE_UP][:PER_RUN]
    why = (may_judge(spend["usd"], now) or "") if new_w else "沒有新稿"
    bill = None
    if not why:
        done = [{"title": x["title"], "at": x["at"]} for x in items if now - when(x["at"]) <= SHOWN]
        sent = [i["url"] for i in new_w]
        try:
            picks, bill, wrong = judge(new_w, done)
            spend["usd"] = round(spend["usd"] + bill["usd"], 6)
            spend["calls"] += 1
            if wrong:
                notes.append("回答沒用上（%s）" % wrong)
                for u in sent:
                    tried[u] = tried.get(u, 0) + 1
            else:
                for u in sent:
                    judged[u] = stamp(half)
                    tried.pop(u, None)
            for i, w in picks:   # every pick: two events of one half hour are two extras (one report of each, PROMPT)
                src = new_w[i]
                id_ = "news:" + src["url"]
                if id_ in have:
                    notes.append("模型選了「%s」（%s），沒發：已經發過" % (src["title"], w))
                    continue
                add(id_, "news", "news", src["title"].strip(), src["url"])
                notes.append("模型選了「%s」（%s）" % (src["title"], w))
        except NoAnswer as e:  # no answer, but perhaps billed: counted at the estimate; the items wait for the next run
            spend["usd"] = round(spend["usd"] + NO_ANSWER_USD, 6)
            spend["calls"] += 1
            notes.append("沒有回應（%s），按估計記 %.2f 美元" % (e, NO_ANSWER_USD))
        except Exception as e:  # noqa: BLE001 — the extras already made stay, nothing else changes
            notes.append("判斷失敗（%s: %s）" % (type(e).__name__, str(e)[:200]))
    tried = {u: n for u, n in tried.items() if u in listed}

    line = "號外：%s" % ("新發 " + "、".join("「%s」" % t for t in made) if made else "沒有新的")
    line += "；看著 %d 場巴薩" % len(watch) + ("；西甲 %s 季%s" % (lg["season"], "還沒確定" if lg.get("open") else "冠軍已定") if lg.get("season") else "")
    if bill:
        line += "；送 %d 則，輸入 %d／輸出 %d token（%s），這次 %.4f 美元" % (len(new_w), bill["in"], bill["out"], bill["model"], bill["usd"])
    elif why:
        line += "；沒判：%s" % why
    if notes:
        line += "；" + "；".join(notes)
    line += "；本期號外累計 %.4f 美元（%d 次）" % (spend["usd"], spend["calls"])
    print(line)
    if made:
        print("::notice::號外：%s" % "、".join(made))
    data = {"updated": stamp(half), "items": sorted(items, key=lambda x: x["at"], reverse=True),
            "watch": watch, "settled": settled, "legs": legs, "titles": titles, "league": lg, "judged": judged, "tried": tried, "spend": spend}
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, OUT)
    return 0


# ——— 比賽日穿球衣 (app.js masthead, masthead.js trikotOf): Barça's matches near now, for the masthead's stripes and postmark ———
# Every competition and the friendlies, out of the same ESPN lists: the fixtures (…/schedule?fixture=true, seen
# 2026-12-07 with every match to May, the ones whose time is not set yet with timeValid false) and the results
# (…/schedule, with the friendlies: club.friendly, esp.joan_gamper), merged by id, the results' copy first. Read after
# main() has written the file, and only then (a run that writes nothing writes nothing here either), into one field of
# its own:
#   "trikot": {"read": "...+08:00", "matches": [{"id", "slug", "at" (ESPN's, UTC), "opp" (ESPN's name), "name" (the
#              club's own, NATIVE), "tbd" (no kick-off time yet), "st" (pre | in | post | off: put off, called off,
#              abandoned), and when over: "a", "b" (Barça's goals, the other side's), "pens" ([Barça's, theirs] or null),
#              "won"}]}
# The matches from TRIKOT_BACK before now to AHEAD after. When the lists cannot be had, the previous field stays as it
# was (main() keeps only its own fields, so it is read before main() runs). Who wins is decided here, once: Barça's
# goals more; level, on the shoot-out's scores, or with no scores on ESPN's winner where there was a shoot-out (FINAL_PEN).
# The app decides when the masthead wears it (the eve from 18:00 for a match before 07:30, the score kept to the next
# morning's issue) — by the clock, between deploys.
TRIKOT_BACK = dt.timedelta(days=2)   # a match's last morning is 07:30 the day after its Taiwan date: 31.5 hours at most
TRIKOT_BUDGET = 8.0                  # seconds for its two requests (ESPN_EACH each), after main()'s own ESPN_BUDGET
OFF = re.compile(r"POSTPONED|CANCELED|CANCELLED|ABANDONED")
# The clubs' own names for the postmark (the owner's choice, 2026-12-07), keyed by ESPN's displayName, accents and case
# aside (trikot_key). La Liga's twenty of 2026-27 and its recent ones, the Copa del Rey's usual ones and the Champions
# League's: where ESPN's English name is the club's own already, it is listed all the same, to say it was looked at.
# Clubs written in another script (Greek, Cyrillic, Arabic) keep the Latin form the club uses abroad: the postmark's
# Cormorant has Latin letters only. Each one fits the postmark's arc whole (masthead.js arcName shortens only a name
# not here): the long ones in the short form the club goes by at home (Frankfurt, Union SG). A club not here keeps ESPN's name.
NATIVE = {
    # La Liga 2026-27
    "Real Madrid": "Real Madrid", "Atlético Madrid": "Atlético de Madrid", "Athletic Club": "Athletic Club",
    "Real Sociedad": "Real Sociedad", "Villarreal": "Villarreal", "Real Betis": "Real Betis", "Sevilla": "Sevilla",
    "Valencia": "Valencia", "Celta Vigo": "Celta de Vigo", "Osasuna": "Osasuna", "Getafe": "Getafe",
    "Rayo Vallecano": "Rayo Vallecano", "Espanyol": "Espanyol", "Alavés": "Alavés", "Elche": "Elche", "Levante": "Levante",
    "Málaga": "Málaga", "Deportivo": "Deportivo", "Deportivo La Coruña": "Deportivo", "Racing Santander": "Racing Santander",
    # La Liga of late, the Segunda and the Copa del Rey
    "Mallorca": "Mallorca", "Girona": "Girona", "Las Palmas": "Las Palmas", "Leganés": "Leganés",
    "Real Valladolid": "Real Valladolid", "Real Oviedo": "Real Oviedo", "Cádiz": "Cádiz", "Granada": "Granada",
    "Almería": "Almería", "Real Zaragoza": "Real Zaragoza", "Sporting Gijón": "Sporting de Gijón", "Eibar": "Eibar",
    "Huesca": "Huesca", "Tenerife": "Tenerife", "Córdoba": "Córdoba", "Albacete": "Albacete", "Burgos": "Burgos",
    "Mirandés": "Mirandés", "Castellón": "Castellón", "Andorra": "FC Andorra", "Racing Ferrol": "Racing de Ferrol",
    # the Champions League's
    "Bayern Munich": "Bayern München", "Borussia Dortmund": "Borussia Dortmund", "Bayer Leverkusen": "Bayer Leverkusen",
    "RB Leipzig": "RB Leipzig", "Eintracht Frankfurt": "Frankfurt", "VfB Stuttgart": "VfB Stuttgart",
    "Internazionale": "Inter", "AC Milan": "Milan", "Juventus": "Juventus", "Napoli": "Napoli", "Atalanta": "Atalanta",
    "AS Roma": "Roma", "Lazio": "Lazio", "Como": "Como", "Paris Saint-Germain": "Paris Saint-Germain", "AS Monaco": "AS Monaco",
    "Monaco": "AS Monaco", "Marseille": "Marseille", "Lyon": "Lyon", "Lille": "LOSC Lille",
    "Brest": "Stade Brestois", "Benfica": "Benfica", "Porto": "FC Porto", "FC Porto": "FC Porto", "Sporting CP": "Sporting CP",
    "Braga": "SC Braga", "Ajax Amsterdam": "Ajax", "Ajax": "Ajax", "PSV Eindhoven": "PSV", "Feyenoord Rotterdam": "Feyenoord",
    "Feyenoord": "Feyenoord", "Club Brugge": "Club Brugge", "Union St.-Gilloise": "Union SG",
    "Galatasaray": "Galatasaray", "Fenerbahce": "Fenerbahçe", "Besiktas": "Beşiktaş", "Olympiacos": "Olympiakos",
    "Shakhtar Donetsk": "Shakhtar Donetsk", "Red Bull Salzburg": "Red Bull Salzburg", "Sturm Graz": "Sturm Graz",
    "Young Boys": "Young Boys", "Slavia Prague": "Slavia Praha", "Sparta Prague": "Sparta Praha",
    "Dinamo Zagreb": "Dinamo Zagreb", "Red Star Belgrade": "Crvena zvezda", "Crvena Zvezda": "Crvena zvezda",
    "FC Copenhagen": "FC København", "Bodo/Glimt": "Bodø/Glimt", "Qarabag": "Qarabağ", "Kairat Almaty": "Kairat",
    "Sabah FK": "Sabah", "Celtic": "Celtic", "Rangers": "Rangers", "Manchester City": "Manchester City",
    "Manchester United": "Manchester United", "Liverpool": "Liverpool", "Arsenal": "Arsenal", "Chelsea": "Chelsea",
    "Tottenham Hotspur": "Tottenham Hotspur", "Aston Villa": "Aston Villa", "Newcastle United": "Newcastle United",
}


def trikot_key(name):
    """A club's name without accents, case or spaces at its ends: ESPN writes Atletico and Atlético on different lists."""
    import unicodedata
    s = unicodedata.normalize("NFKD", str(name or ""))
    return "".join(ch for ch in s if not unicodedata.combining(ch)).strip().lower()


NATIVE_BY_KEY = {trikot_key(k): v for k, v in NATIVE.items()}


def trikot_clean(x):
    """A name as one plain line: runs of spaces, newlines, tabs and other control characters become one space."""
    return re.sub(r"[\s\x00-\x1f\x7f-\x9f]+", " ", str(x)).strip()


def trikot_row(e):
    """A schedule event (either list) as a match of the field, or None."""
    if not isinstance(e, dict) or not e.get("id") or not when(e.get("date")):
        return None
    c = (e.get("competitions") or [None])[0]
    c = c if isinstance(c, dict) else {}
    me, them = sides(c)
    if not me or not them:
        return None
    team = them.get("team") or {}
    opp = trikot_clean(team.get("displayName") or team.get("name") or "")   # one line, never a command line of the runner's log
    st_type = (c.get("status") or {}).get("type") or {}
    name, state = str(st_type.get("name") or ""), str(st_type.get("state") or "")
    st = "off" if OFF.search(name) else "post" if st_type.get("completed") is True else state if state in ("pre", "in") else "pre"
    row = {"id": str(e["id"]), "slug": trikot_clean((e.get("league") or {}).get("slug") or ""), "at": str(c.get("date") or e["date"]),
           "opp": opp, "name": NATIVE_BY_KEY.get(trikot_key(opp), opp),
           "tbd": c.get("timeValid", e.get("timeValid")) is False, "st": st}
    if st == "post":
        a, b = score_of(me), score_of(them)
        if a is None or b is None:
            row["st"] = "in"   # over, but no score yet: as if still on (no stamp), read again at the next deploy
            return row
        # the shoot-out's scores: on the side, as the scoreboard has them, or inside its score, as the schedule lists
        # have them (2026-07-31, Birmingham 2:2, 3–2 on penalties)
        so = lambda x: x.get("shootoutScore", (x.get("score") or {}).get("shootoutScore") if isinstance(x.get("score"), dict) else None)
        pa, pb = score_of({"score": so(me)}), score_of({"score": so(them)})
        pens = [pa, pb] if a == b and pa is not None and pb is not None and pa != pb else None   # the match itself level; a tie lost on penalties after a win on the day is no penalty stamp
        won = a > b if a != b else pens[0] > pens[1] if pens else "PEN" in name and flag(me, them, "winner") is True
        row.update({"a": a, "b": b, "pens": pens, "won": bool(won)})
    return row


def trikot(prev, now):
    """(the field after this run, a line for the log). prev: the field as the previous file had it."""
    old = prev if isinstance(prev, dict) and isinstance(prev.get("matches"), list) else {"read": "", "matches": []}
    ESPN_UNTIL[0] = time.monotonic() + TRIKOT_BUDGET
    try:
        lists = [get_json("%s/all/teams/%s/schedule%s" % (ESPN, BAR, q)) for q in ("?fixture=true", "")]
    except Exception as e:  # noqa: BLE001 — the last copy stands; the next deploy reads them again
        return old, "球衣：賽程讀不到（%s），用上一份" % type(e).__name__
    try:
        if not any(isinstance(d, dict) and d.get("events") for d in lists):
            return old, "球衣：兩份清單都是空的，用上一份"
        rows, skipped, readable = {}, [], 0
        for d in lists:   # the fixtures first, so that a match on both lists is the results' copy
            evs = d.get("events") if isinstance(d, dict) else None
            if evs is not None and not isinstance(evs, list):
                raise TypeError("events")
            for e in evs or []:
                try:   # one odd match is left out, the others are read as ever
                    if not isinstance(e, dict):
                        raise TypeError("event")
                    r = trikot_row(e)
                    near = bool(r) and -TRIKOT_BACK <= when(r["at"]) - now <= AHEAD   # (a date that cannot be compared raises: skipped)
                    readable += bool(r)   # read through, near now or not
                    if near:
                        rows[r["id"]] = r
                except Exception as x:  # noqa: BLE001
                    skipped.append(type(x).__name__)
        if skipped and not readable:
            return old, "球衣：跳過 %d 場（%s），一場都讀不出，用上一份" % (len(skipped), "、".join(sorted(set(skipped))))
        matches = sorted(rows.values(), key=lambda r: r["at"])
        line = "球衣：%d 場（%s）" % (len(matches), "、".join(
            "%s %s%s" % (when(r["at"]).astimezone(TW).strftime("%m-%d %H:%M"), r["name"],
                         " %d:%d%s" % (r["a"], r["b"], " 贏" if r["won"] else "") if r["st"] == "post" else "" if r["st"] == "pre" else " " + r["st"])
            for r in matches) or "沒有")
        if skipped:
            line += "\n球衣：跳過一場（%s）" % "、".join(sorted(set(skipped))) if len(skipped) == 1 else "\n球衣：跳過 %d 場（%s）" % (len(skipped), "、".join(sorted(set(skipped))))
    except Exception as e:  # noqa: BLE001 — a shape ESPN has not had before: the last copy stands
        return old, "球衣：清單的樣子不對（%s），用上一份" % type(e).__name__
    return {"read": stamp(now), "matches": matches}, line


def with_trikot(run):
    """main(), then the "trikot" field added to the file it wrote — only when it wrote one (os.replace: a new file).
    Nothing here stops a deploy: a failure leaves main()'s file as it is."""
    def seen():
        try:
            s = os.stat(OUT)
            return s.st_ino, s.st_mtime_ns
        except OSError:
            return None
    before, (prev, _) = seen(), load_prev()
    rc = run()
    try:
        if seen() is None or seen() == before:
            print("球衣：號外這次沒寫檔，不加")
            return rc
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
        data["trikot"], line = trikot(field(prev, "trikot", dict), utcnow())
        print(line)
        tmp = OUT + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write("\n")
        os.replace(tmp, OUT)
    except Exception as e:  # noqa: BLE001
        print("::warning::球衣：沒加上（%s: %s）" % (type(e).__name__, str(e)[:200]))
    return rc


if __name__ == "__main__":
    sys.exit(with_trikot(main))
