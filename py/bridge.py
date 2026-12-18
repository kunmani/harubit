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
    # 날짜마다의 한 줄을 오늘 화면과 같은 기준으로 고르도록 그날의 십신을 붙인다.
    for d in chart["week_un"]["days"] + chart["month_calendar"]["days"]:
        d["shipsin"] = extras._pick_shipsin(d["stem_shipsin"]["hangul"], d["branch_shipsin"]["hangul"], "overall")
    hee = chart["yongsin"]["hee"]["hangul"]
    others = tuple(
        (name, chart["pillars"][key]["hangul"][1])
        for key, name in (("year", "연"), ("month", "월"), ("hour", "시"))
        if chart["pillars"][key]
    )
    chart["hours"] = extras.hours(master, day_branch, chart["yong"], hee, date.today(), others)
    chart["life_graph"] = extras.life_graph(chart["daewoon"]["entries"], master, day_branch, chart["yong"], hee, others)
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
    if item["calendar"] not in {"solar", "lunar"}:
        raise ValueError("기념일의 달력 종류를 확인해 주세요.")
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
    value = p.get("today")
    if value is not None and not isinstance(value, str):
        raise ValueError("기준 날짜를 확인해 주세요.")
    try:
        today = date.fromisoformat(value) if value else date.today()
    except ValueError as e:
        raise ValueError("기준 날짜를 확인해 주세요.") from e
    rows = []
    items = p.get("items")
    if not isinstance(items, list):
        raise ValueError("기념일 목록을 확인해 주세요.")
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("기념일 정보를 확인해 주세요.")
        since = today
        # count가 있으면 앞으로 여러 번의 날짜를 낸다 (달력 파일용).
        for _ in range(p.get("count", 1)):
            found = _next_solar(item, since)
            if not found:
                break
            rows.append({**item, "next": found.isoformat(), "dday": (found - today).days})
            since = found + timedelta(days=1)
    return sorted(rows, key=lambda r: r["dday"])


def _validate_backup(p: dict) -> list[str]:
    """가져오기 전에 없는 생일·기념일을 계산 방식까지 포함해 확인한다."""
    errors = []
    for item in p.get("profiles", []):
        if not isinstance(item, dict):
            errors.append("가족 정보를 확인해 주세요.")
            continue
        try:
            compute_saju(
                year=item["year"], month=item["month"], day=item["day"],
                hour=item.get("hour"), minute=item.get("minute", 0),
                gender=item["gender"], city=item["city"], calendar=item["calendar"],
                lunar_leap=item.get("leap", False),
                traditional_hour=item.get("sijin", item.get("minute", 0) == 0 and (item.get("hour") or 0) % 2 == 0),
            )
        except (KeyError, TypeError, ValueError) as e:
            errors.append(f"{item.get('name', '가족')}님의 정보를 확인해 주세요. {e}")
    lunar, _ = _bundled()
    for item in p.get("anniversaries", []):
        if not isinstance(item, dict):
            errors.append("기념일 정보를 확인해 주세요.")
            continue
        title = item.get("title", "기념일")
        if item.get("calendar") not in {"solar", "lunar"}:
            errors.append(f"'{title}'의 달력 종류를 확인해 주세요.")
            continue
        if item["calendar"] == "solar":
            try:
                date(2024, item["month"], item["day"])
            except (KeyError, TypeError, ValueError):
                errors.append(f"'{title}'의 양력 날짜가 없습니다.")
            continue
        # 19년 주기의 어느 해든 그 음력 날짜가 있으면 유효한 날짜로 본다.
        valid = False
        for year in range(1900, 1919):
            try:
                solar_from_lunar(lunar, year, item["month"], item["day"], False)
                valid = True
                break
            except (KeyError, TypeError, ValueError):
                pass
        if not valid:
            errors.append(f"'{title}'의 음력 날짜가 없습니다.")
    return errors


_HANDLERS = {"chart": _chart, "tarot": _tarot, "month": _month, "anniversaries": _anniversaries,
    "match": lambda p: extras.match(p["a"], p["b"]), "zodiac": extras.zodiac, "seasons": extras.seasons,
    "validate_backup": _validate_backup}


def call(name: str, payload: str) -> str:
    try:
        decoded = json.loads(payload)
        if not isinstance(decoded, dict):
            raise ValueError("입력 정보를 확인해 주세요.")
        return json.dumps({"ok": True, "data": _HANDLERS[name](decoded)}, ensure_ascii=False)
    except (KeyError, TypeError, IndexError, ValueError) as e:
        return json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False)
