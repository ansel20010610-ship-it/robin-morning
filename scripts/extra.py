#!/usr/bin/env python3
"""號外 (Extrablatt): a thin wine band on the front page, just above the 電訊 strip, only when something big happened
(app.js extraBand). Run at every deploy, after the wires and the football (.github/workflows/publish.yml). Two kinds:

  barca  Barça's big nights, by program, no AI, at every deploy around the clock (the half-hourly relay's included, so
         a match over at 05:58 Taiwan time is on the front page by the 06:00 or 06:30 deploy):
           - a trophy: a cup final won (on penalties too), or the league title made certain;
           - a Champions League knockout tie gone through (at the match that decides it, won or not); a first leg won,
             or a tie gone out of, is none;
           - a win over Real Madrid (國家德比), friendlies too — but in a Champions League knockout tie the tie decides.
         Out of ESPN's public site API, the one the game desk used (not an official service; it may change its shape
         one day): the fixture list (all/teams/83/schedule?fixture=true) names the matches to watch, with the round each
         is in (the event's seasonType.name: "League Phase", "Semifinals" were seen on it, 2026-11-30); from 105 minutes
         after kick-off a watched match is looked up on its league's scoreboard for its date and the day before (else
         summary?event=) until ESPN calls it over. A final is a match whose round is called "Final" there (or whose
         scoreboard season slug is "final"; the UEFA Super Cup, one match, always is); a final ESPN does not call so is
         left to the model below. A tie is gone through when ESPN marks Barça's side "advance" (not seen yet), else when
         the two legs' scores added up say so — the first leg is the match of the same competition with the same side
         in the same round up to TIE_GAP before, as this file kept it ("legs") — and on penalties when the aggregate is
         level. A match level and won on penalties counts by the shoot-out scores (shootoutScore, not seen yet), else by
         ESPN's "winner" on Barça's side (seen on every side in the samples), where a level match can only have been so
         settled: a final, a cup's one-match tie, a second leg with the tie level (that one's winner is the side gone
         through), a friendly — never a league match. When none of that can be had, there is no 號外; when a shoot-out
         there must have been has no result on ESPN yet, the match is looked up again (to GIVE_UP_MATCH).
         The league title is read off the league's standings (apis/v2 …/esp.1/standings; that address and its shape
         were not used by the game desk nor seen here) at every deploy from March to June: Barça's points above what any
         other side could still reach (its points and 3 for each of its matches left, of 2 × (sides − 1)) — whoever's match made it so.
         It is shown only when the same season was seen still open before, so a lost file or a late start never brings
         back an old title. The headlines are written here.
  news   the wires (content/wire.json) and the football list (content/football.json), read by Claude (MODEL, from
         football.py) on the half-hourly deploys whose half hour is between 07:30 and 23:00 Taiwan time only (the
         relay starts no deploy at 07:30, so the day's first look is at 08:00). Only items not looked at before are
         sent, in one request a run, and the model only names which of them, if any, are big enough (PROMPT): from the
         wires, the few a month that are (a great earthquake, a war breaking out, a head of state dead or newly chosen,
         a disaster of great loss, Taiwan's gravest political events); from the football list, a trophy Barça has made
         sure of, and which one — a stand-in for the program's, shown as a barca item. The headline is the item's own
         title and its address is kept for the tap. The model is shown the extras of the last days, so that a story's
         later reports are not one again; one news extra a run at most (several reports of one event).
A trophy is shown once: "titles" keeps each one (competition and season) the program or the model has shown, and the
other then makes nothing of it.

Each extra keeps the moment it was first made ("at", never moved: it is keyed by the match or the address) and stays
until "until", the issue time (config.json publish_time) on the day after the Taiwan date it was made — or, made from
LATE (22:00) to midnight, on the day after that: so one made in the night between 22:00 and the morning's issue is
still there through the whole of that day, to the next morning's issue. The app shows the newest of those whose
"until" is still ahead, decided when the front page is drawn.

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

"items": every extra of the last KEEP days, newest first ("how": final, league, advance, derby, trophy (the model's) or
news). "watch": the matches still to be looked up; "settled": those over, for a day. "legs": the cups' knockout matches (finals not) of the last LEGS_KEEP
days, for the tie's second leg. "titles": the trophies shown (TITLES_KEEP). "league": the season last read off the
standings and whether it was still open. "judged": the addresses the model has seen (while they are in the lists, or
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
FOOTBALL = os.path.join(CONTENT, "football.json")
CONFIG = os.path.join(CONTENT, "config.json")
KEEP = dt.timedelta(days=8)          # extras kept in the file (the model is shown the last SHOWN of them)
LATE = (22, 0)                       # made from this hour (Taiwan time) to midnight: kept a day longer (until_of)
JUDGE_FROM, JUDGE_TO = "07:30", "23:00"   # the half hours (Taiwan time) the model is asked in, both ends included
SHOWN = dt.timedelta(days=3)         # the extras the model is shown, so that a story's later reports are not one again
TITLES_KEEP = dt.timedelta(days=400)  # a trophy once shown is never shown again: kept past its season
JUDGED_KEEP = dt.timedelta(hours=36)
PER_RUN = 30                         # items in one request at most (the two lists hold 24)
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
# the model's names for a trophy (SCHEMA cup) as the program's competitions, so that one trophy has one key
AI_CUPS = {"laliga": LEAGUE, "copa_del_rey": "esp.copa_del_rey", "super_cup": "esp.super_cup", "ucl": UCL, "cwc": "fifa.cwc",
           "uefa_super_cup": "uefa.super_cup"}
NEXT = {"knockout round playoffs": "十六強", "round of 16": "八強", "quarterfinals": "四強", "semifinals": "決賽"}  # a round gone through: where to
OVER_AFTER = dt.timedelta(minutes=105)   # no match is over sooner (90 minutes and the half-time)
GIVE_UP_MATCH = dt.timedelta(hours=12)   # not over 12 hours after kick-off (put off, or ESPN never said): no 號外
AHEAD = dt.timedelta(days=10)
# ESPN's answers are waited for 30 seconds in all in a run (every request: the fixture list, the standings, each match
# looked up), 8 at most each: a deploy — the morning issue's at 07:12 or 07:22 too — is never held up longer by them.
# What is not asked for in time is asked at the next deploy (a match stays watched; the standings are read again).
ESPN_BUDGET = 30.0
ESPN_EACH = 8.0
# a tie's two legs: a week or so apart in the Champions League (whose league phase ends three weeks before), up to
# five weeks or more in the Copa del Rey's semi-finals
TIE_GAP = {UCL: dt.timedelta(days=15)}
TIE_GAP_ELSE = dt.timedelta(days=50)
LEGS_KEEP = dt.timedelta(days=60)
LEAGUE_MONTHS = (3, 4, 5, 6)             # Taiwan months the standings are read in: the title cannot be certain sooner
# Chinese names as the game desk had them (assets/games.js before 2026-12-07); a club not here keeps ESPN's name
ZH = {"Real Madrid": "皇馬", "Atlético Madrid": "馬競", "Atletico Madrid": "馬競", "Athletic Club": "畢爾包", "Real Sociedad": "皇家社會",
      "Villarreal": "比利亞雷亞爾", "Real Betis": "貝提斯", "Sevilla": "塞維亞", "Valencia": "瓦倫西亞", "Celta Vigo": "塞爾塔", "Girona": "赫羅納",
      "Manchester City": "曼城", "Sporting CP": "葡萄牙體育", "Bayern Munich": "拜仁", "Paris Saint-Germain": "巴黎聖日耳曼",
      "Internazionale": "國際米蘭", "Liverpool": "利物浦", "Arsenal": "兵工廠", "Chelsea": "切爾西", "Juventus": "尤文圖斯",
      "Borussia Dortmund": "多特蒙德", "AC Milan": "AC 米蘭", "Benfica": "本菲卡", "Napoli": "拿坡里", "Manchester United": "曼聯",
      "Tottenham Hotspur": "熱刺", "Atalanta": "亞特蘭大", "Bayer Leverkusen": "勒沃庫森", "Newcastle United": "紐卡索",
      "Aston Villa": "阿斯頓維拉", "Porto": "波爾圖", "Club Brugge": "布魯日", "Como": "科莫"}

PROMPT = """你是台灣一份私人晨報的值班總編輯，讀者只有一位，住在台灣。首頁有一條「號外」細帶，只在真正的大事發生時才亮。你的工作：從剛進來的電訊裡，判斷有沒有哪一則夠格。

號外一個月只有寥寥幾次。發錯一次比漏掉一次更糟：拿不準就不選。大多數時候答案是一則都沒有。

輸入是 JSON：
- wire：剛進來的外電（i、src、title、lead）。
- football：剛進來的足球快訊（i、src、title、lead）。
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

足球快訊（football）只有一種算：巴薩（FC Barcelona 男子一線隊）確定拿下一座冠軍獎盃——贏得決賽（國王盃、西班牙超級盃、歐冠、歐洲超級盃、世俱盃等），或確定奪得西甲冠軍（含提前封王）。單場勝利、晉級、轉會、傷病、其他球隊的消息都不算；done 裡已經發過的同一座獎盃也不算。選了足球那則，cup 填是哪一座：laliga（西甲）、copa_del_rey（國王盃）、super_cup（西班牙超級盃）、ucl（歐冠）、cwc（世俱盃）、uefa_super_cup（歐洲超級盃），都不是就 other。

同一件事有好幾則報導時，只選一則（最早、最清楚說出事實的那則）。

輸出 picks 陣列：每則選中的給 list（"wire" 或 "football"）、i、cup（外電填 none），和 why（一句話，20 字內，說它屬於哪一類）。沒有夠格的就給空陣列。"""
SCHEMA = {
    "type": "object",
    "properties": {"picks": {"type": "array", "items": {
        "type": "object",
        "properties": {"list": {"type": "string", "enum": ["wire", "football"]}, "i": {"type": "integer"},
                       "cup": {"type": "string", "enum": sorted(AI_CUPS) + ["other", "none"]}, "why": {"type": "string"}},
        "required": ["list", "i", "cup", "why"], "additionalProperties": False}}},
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


def decide(m, r, legs):
    """(how, headline, title key) for a match over, how "" when it is no 號外 (headline then says why, for the log), how
    None when a shoot-out's result is still to be had (unread): a final, then a Champions League knockout tie, then a
    derby."""
    stage = m.get("stage") or ""
    if m["slug"] != FRIENDLY and (is_final(stage) or is_final(r["stage"]) or m["slug"] in ONE_MATCH):
        if beat(r, shootout=True):
            cup = CUPS.get(m["slug"], "盃賽")
            return ("final", fitted(score_line(m, r, r["a"] == r["b"]) + "，奪得%s冠軍" % cup,
                                    score_line(m, r, pens=False) + "，奪得%s冠軍" % cup, "巴薩奪得%s冠軍" % cup),
                    "title:%s:%d" % (m["slug"], season_of(when(m["at"]))))
        return (None, "PK 結果還沒讀到", None) if unread(r) else ("", "決賽沒贏", None)
    g = first_leg(m, legs) if cup_tie(m, r["stage"]) else None
    agg = (g["for"] + r["a"], g["against"] + r["b"]) if g else None
    level = r["a"] == r["b"] and (agg is None or agg[0] == agg[1])   # level after this match, and the tie too if known
    if m["slug"] == UCL and not league_phase(stage):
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
        if r["leg"] != 1 and (g or r["leg"] == 2 or r["adv"] is not None):   # the match that decides the tie
            if adv is True:   # the aggregate when goals decided it (level, on penalties, it says nothing the PK does not)
                to = "晉級歐冠%s" % NEXT.get(stage.strip().lower(), "下一輪")
                total = "，總比分 %d：%d" % agg if agg and agg[0] != agg[1] else ""
                pk = bool(agg) and agg[0] == agg[1]   # 「PK 勝」 only when the tie is known level (else the flag is the tie's)
                return ("advance", fitted(score_line(m, r, pk) + total + "，" + to, score_line(m, r, pk) + "，" + to,
                                          score_line(m, r, pens=False) + "，" + to, "巴薩" + to), None)
            if adv is None and g and agg[0] == agg[1]:   # the tie level: a shoot-out, its result not told yet
                return None, "PK 結果還沒讀到", None
            return "", "被淘汰" if adv is False else "判不出有沒有晉級", None
        if stage or r["leg"] == 1:   # a knockout round's first leg (or a match of one not told apart from it)
            return "", "淘汰賽第一回合，還沒晉級", None
        # no round named and nothing marks a tie: judged as any other match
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
    "key"}). A match over (or called off) is settled: the fixture list still has it for a while, and it is not looked up
    again."""
    settled = {i: t for i, t in field(prev, "settled", dict).items() if isinstance(i, str) and when(t)
               and now - when(t) <= GIVE_UP_MATCH * 2}
    watch = {}
    for w in field(prev, "watch", list):
        if isinstance(w, dict) and w.get("id") and when(w.get("at")) and w.get("slug") and isinstance(w.get("opp"), str):
            watch[str(w["id"])] = {"id": str(w["id"]), "slug": str(w["slug"]), "at": str(w["at"]), "opp": w["opp"],
                                   "opp_id": str(w.get("opp_id") or ""), "stage": str(w.get("stage") or "")}
    legs = [g for g in entries_of(field(prev, "legs", list), ("id", "slug", "at", "opp", "opp_id", "stage", "for", "against"))
            if type(g["for"]) is int and type(g["against"]) is int and now - when(g["at"]) <= LEGS_KEEP]
    try:
        d = get_json("%s/all/teams/%s/schedule?fixture=true" % (ESPN, BAR))
        for e in d.get("events") or []:
            m = match_of(e)
            if m and watched(m) and m["id"] not in settled and -GIVE_UP_MATCH <= when(m["at"]) - now <= AHEAD:
                watch[m["id"]] = m
    except Exception as e:  # noqa: BLE001 — the list as it was; the next deploy reads it again
        notes.append("賽程讀不到（%s）" % type(e).__name__)
    made, keep = [], []
    for m in sorted(watch.values(), key=lambda x: x["at"]):
        at = when(m["at"])
        if "barca:" + m["id"] in have:
            continue
        if now - at > GIVE_UP_MATCH:
            notes.append("%s 開賽 12 小時還沒有結果，不等了" % m["opp"])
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
        if got == "void" or (got == "over" and how is not None):
            settled[m["id"]] = stamp(now)
        if got == "over" and cup_tie(m, x["stage"]):   # kept as a leg (a first leg level is so, while it is waited on)
            legs = [g for g in legs if g["id"] != m["id"]] + [dict(
                {k: m[k] for k in ("id", "slug", "at", "opp", "opp_id", "stage")}, **{"for": x["a"], "against": x["b"]})]
        if got == "void":
            notes.append("%s 那場取消" % m["opp"])
        elif got == "over" and how is None:
            notes.append("%s 那場%s，下次再看" % (m["opp"], title))
            keep.append(m)
        elif got == "over":
            if how:
                made.append({"id": "barca:" + m["id"], "how": how, "title": title, "key": key})
            else:
                notes.append("%s 那場（%s）不是號外：%s" % (m["opp"], m["stage"] or m["slug"], title))
        else:
            if x and when(x) and str(x) != m["at"]:
                m = dict(m, at=str(x))  # put off or moved: waited for at its new time
            keep.append(m)
    return keep, legs, settled, made


def standings_of(d):
    """[(team id, played, points)] out of ESPN's standings answer: one table, its entries' team.id and the stats named
    gamesPlayed and points. Raises ValueError when it does not read so."""
    tables = []
    if isinstance(d, dict):
        tables += [c["standings"] for c in d.get("children") or [] if isinstance(c, dict) and isinstance(c.get("standings"), dict)]
        if isinstance(d.get("standings"), dict):
            tables.append(d["standings"])
    if len(tables) != 1:
        raise ValueError("%d 個表" % len(tables))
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


def league(prev, titles, now, notes):
    """(the league state after this run, a title found or None: {"key", "title"}; title None when it is only to be
    recorded — certain already the first time this season was seen)."""
    st = field(prev, "league", dict)
    if now.astimezone(TW).month not in LEAGUE_MONTHS:
        return st, None
    try:
        done, left = clinched(standings_of(get_json(STANDINGS % LEAGUE)))
    except Exception as e:  # noqa: BLE001 — read again at the next deploy
        notes.append("西甲積分榜讀不到（%s）" % (str(e) if isinstance(e, ValueError) else type(e).__name__))
        return st, None
    season = season_of(now)   # the date's, as the model's trophy is keyed: one title, one key
    key = "title:%s:%d" % (LEAGUE, season)
    if not done:
        return {"season": season, "open": True}, None
    if key in titles:
        return {"season": season, "open": False}, None
    if st.get("season") == season and st.get("open") is True:
        return {"season": season, "open": False}, {"key": key, "title": "巴薩奪得西甲冠軍" + ("，還剩 %d 輪提前封王" % left if left > 0 else "")}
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


def judge(wire, foot, done):
    """Ask the model about the new items. Returns (picks, bill, why): picks is a list of ("wire"|"football", index,
    why, cup) that passed the checks, in the model's order; why is "" or what was wrong with the answer as a whole."""
    row = lambda k, i: {"i": k, "src": i.get("src") or "", "title": i["title"], "lead": i.get("lead") or ""}
    ask = json.dumps({"wire": [row(k, i) for k, i in enumerate(wire)], "football": [row(k, i) for k, i in enumerate(foot)],
                      "done": done}, ensure_ascii=False)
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
        lst, i, why, cup = p.get("list"), p.get("i"), p.get("why"), p.get("cup")
        n = len(wire) if lst == "wire" else len(foot) if lst == "football" else 0
        if type(i) is not int or not 0 <= i < n or (lst, i) in seen:
            continue
        seen.add((lst, i))
        picks.append((lst, i, str(why or "")[:60], cup if isinstance(cup, str) else ""))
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
        """Whether a trophy may be shown (never twice: the program's and the model's share the key); recorded if so."""
        if key and key in titles:
            return False
        if key:
            titles[key] = stamp(now)
        return True

    # Barça's matches and the league's standings, at every deploy
    watch, legs, settled, wins = barca(prev, have, now, notes)
    for w in wins:
        if trophy(w["key"]):
            add(w["id"], "barca", w["how"], w["title"])
        else:
            notes.append("「%s」這座冠軍已經發過" % w["title"])
    lg, title = league(prev, titles, now, notes)
    if title and trophy(title["key"]) and title["title"]:
        add(title["key"], "barca", "league", title["title"])

    # the model, on the half-hourly deploys in the day's hours
    wire, foot = rows(WIRE), rows(FOOTBALL)
    listed = {i["url"] for i in wire + foot}
    judged = {u: t for u, t in field(prev, "judged", dict).items()
              if isinstance(u, str) and when(t) and (u in listed or now - when(t) <= JUDGED_KEEP)}
    tried = tries_of(prev)
    fresh = lambda lst: [i for i in lst if i["url"] not in judged and tried.get(i["url"], 0) < GIVE_UP]
    new_w, new_f = fresh(wire), fresh(foot)
    new_w, new_f = new_w[:PER_RUN], new_f[:max(0, PER_RUN - len(new_w))]
    why = (may_judge(spend["usd"], now) or "") if new_w or new_f else "沒有新稿"
    bill = None
    if not why:
        done = [{"title": x["title"], "at": x["at"]} for x in items if now - when(x["at"]) <= SHOWN]
        sent = [i["url"] for i in new_w + new_f]
        try:
            picks, bill, wrong = judge(new_w, new_f, done)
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
            took = set()
            for lst, i, w, cup in picks:
                src = new_w[i] if lst == "wire" else new_f[i]
                how = "news" if lst == "wire" else "trophy"
                id_ = ("news:" if how == "news" else "trophy:") + src["url"]
                key = "title:%s:%d" % (AI_CUPS[cup], season_of(now)) if how == "trophy" and cup in AI_CUPS else None
                stop = ("已經發過" if id_ in have else "這次已經發了一則" if how in took  # several reports of one event
                        else "這座冠軍已經發過" if key and key in titles else "")
                if stop:
                    notes.append("模型選了「%s」（%s），沒發：%s" % (src["title"], w, stop))
                    continue
                took.add(how)
                trophy(key)
                add(id_, "news" if how == "news" else "barca", how, src["title"].strip(), src["url"])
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
        line += "；送 %d 則，輸入 %d／輸出 %d token（%s），這次 %.4f 美元" % (len(new_w) + len(new_f), bill["in"], bill["out"], bill["model"], bill["usd"])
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


if __name__ == "__main__":
    sys.exit(main())
