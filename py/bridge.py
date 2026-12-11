"""화면(워커)과 계산 코드를 잇는 얇은 층. 입력·출력은 모두 JSON 문자열."""

from __future__ import annotations

import json
from datetime import date, timedelta

import extras

from fortune_core.saju_birth import solar_from_lunar
from fortune_core.saju_engine import compute_saju
from fortune_core.saju_payload import _bundled
from fortune_core.tarot_engine import draw_cards


def _chart(p: dict) -> dict:
    chart = compute_saju(**p)
    master, day_branch = chart["pillars"]["day"]["hangul"][:2]
    chart["turns"] = extras.turns(master, date.today())
    chart["yong"] = chart["yongsin"]["yong"]["hangul"]
    chart["hours"] = extras.hours(master, day_branch, chart["yong"], date.today())
    chart["life_graph"] = extras.life_graph(chart["daewoon"]["entries"], master, day_branch, chart["yong"])
    return chart


def _tarot(p: dict) -> dict:
    return draw_cards(p.get("count", 1), question=p.get("question"))


def _month(p: dict) -> list[dict]:
    """그 달의 날짜별 음력 날짜와 손 없는 날(음력 끝자리 9·0일)."""
    lunar, _ = _bundled()
    day = date(p["year"], p["month"], 1)
    rows = []
    while day.month == p["month"]:
        ld = lunar.solar_to_lunar(day)
        rows.append({
            "date": day.isoformat(),
            "lunar_month": ld.month if ld else None,
            "lunar_day": ld.day if ld else None,
            "sonless": bool(ld) and ld.day % 10 in (9, 0),
        })
        day += timedelta(days=1)
    return rows


def _next_solar(item: dict, today: date) -> date | None:
    """기념일의 다음 양력 날짜. 음력 30일이 없는 달은 29일, 2월 29일은 28일로 당긴다."""
    month, day = item["month"], item["day"]
    if item["calendar"] == "solar":
        for year in (today.year, today.year + 1):
            try:
                found = date(year, month, day)
            except ValueError:
                if (month, day) != (2, 29):
                    return None
                found = date(year, 2, 28)
            if found >= today:
                return found
        return None
    lunar, _ = _bundled()
    for year in (today.year - 1, today.year, today.year + 1):
        for d in (day, 29) if day == 30 else (day,):
            try:
                found = solar_from_lunar(lunar, year, month, d, False)
            except ValueError:
                continue
            if found >= today:
                return found
            break
    return None


def _anniversaries(p: dict) -> list[dict]:
    today = date.fromisoformat(p["today"]) if p.get("today") else date.today()
    rows = []
    for item in p["items"]:
        since = today
        # count가 있으면 앞으로 여러 번의 날짜를 낸다 (달력 파일용).
        for _ in range(p.get("count", 1)):
            found = _next_solar(item, since)
            if not found:
                break
            rows.append({**item, "next": found.isoformat(), "dday": (found - today).days})
            since = found + timedelta(days=1)
    return sorted(rows, key=lambda r: r["dday"])


_HANDLERS = {"chart": _chart, "tarot": _tarot, "month": _month, "anniversaries": _anniversaries,
    "match": lambda p: extras.match(p["a"], p["b"]), "zodiac": extras.zodiac, "seasons": extras.seasons}


def call(name: str, payload: str) -> str:
    try:
        return json.dumps({"ok": True, "data": _HANDLERS[name](json.loads(payload))}, ensure_ascii=False)
    except ValueError as e:
        return json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False)
