"""출생 일시 정리 — 음력 생일을 양력으로 바꾸고, 한국의 옛 표준시·서머타임을 되돌린다.

만세력 라이브러리(korean_saju)는 입력 시각을 항상 UTC+9로 읽는다. 출생 기록의 시각이
당시 시계(서머타임, UTC+8:30 표준시 등)였다면 먼저 UTC+9 시각으로 바꿔 넘겨야 한다.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

# (이 시각부터(당시 시계 기준), UTC 대비 분, 서머타임 여부). IANA tz database의 Asia/Seoul을
# 옮긴 표다. 설치본에 tzdata를 따로 싣지 않으려고 값으로 두며, 시험이 zoneinfo와 대조한다.
# 겹치거나 비는 시각은 zoneinfo의 fold=0처럼 바뀌기 전 값을 쓴다.
_KOREA_PERIODS: tuple[tuple[datetime, int, bool], ...] = (
    (datetime(1, 1, 1), 508, False),  # 서울 지방평균시(약 UTC+8:28)
    (datetime(1908, 4, 1, 0, 3), 510, False),
    (datetime(1912, 1, 1, 0, 30), 540, False),
    (datetime(1948, 6, 1, 1, 0), 600, True),
    (datetime(1948, 9, 13, 0, 0), 540, False),
    (datetime(1949, 4, 3, 1, 0), 600, True),
    (datetime(1949, 9, 11, 0, 0), 540, False),
    (datetime(1950, 4, 1, 1, 0), 600, True),
    (datetime(1950, 9, 10, 0, 0), 540, False),
    (datetime(1951, 5, 6, 1, 0), 600, True),
    (datetime(1951, 9, 9, 0, 0), 540, False),
    (datetime(1954, 3, 21, 0, 0), 510, False),
    (datetime(1955, 5, 5, 1, 0), 570, True),
    (datetime(1955, 9, 9, 0, 0), 510, False),
    (datetime(1956, 5, 20, 1, 0), 570, True),
    (datetime(1956, 9, 30, 0, 0), 510, False),
    (datetime(1957, 5, 5, 1, 0), 570, True),
    (datetime(1957, 9, 22, 0, 0), 510, False),
    (datetime(1958, 5, 4, 1, 0), 570, True),
    (datetime(1958, 9, 21, 0, 0), 510, False),
    (datetime(1959, 5, 3, 1, 0), 570, True),
    (datetime(1959, 9, 20, 0, 0), 510, False),
    (datetime(1960, 5, 1, 1, 0), 570, True),
    (datetime(1960, 9, 18, 0, 0), 510, False),
    (datetime(1961, 8, 10, 0, 30), 540, False),
    (datetime(1987, 5, 10, 3, 0), 600, True),
    (datetime(1987, 10, 11, 3, 0), 540, False),
    (datetime(1988, 5, 8, 3, 0), 600, True),
    (datetime(1988, 10, 9, 3, 0), 540, False),
)

_STANDARD_OFFSET = 540

LUNAR_MIN_YEAR = 1900
LUNAR_MAX_YEAR = 2050


def korea_offset(local: datetime) -> tuple[int, bool]:
    """당시 한국 시계 시각 → (UTC 대비 분, 서머타임 여부)."""
    for start, minutes, is_dst in reversed(_KOREA_PERIODS):
        if local >= start:
            return minutes, is_dst
    return _STANDARD_OFFSET, False


def to_standard_time(local: datetime) -> tuple[datetime, dict[str, Any] | None]:
    """당시 시계 시각을 UTC+9 시각으로 바꾼다. 보정이 없으면 두 번째 값은 None."""
    offset, is_dst = korea_offset(local)
    shift = _STANDARD_OFFSET - offset
    if shift == 0:
        return local, None
    corrected = local + timedelta(minutes=shift)
    reasons: list[str] = []
    standard = offset - 60 if is_dst else offset
    if standard != _STANDARD_OFFSET:
        reasons.append(f"당시 표준시(UTC+{standard // 60}:{standard % 60:02d})")
    if is_dst:
        reasons.append("서머타임")
    return corrected, {
        "minutes": shift,
        "reason": "·".join(reasons),
        "corrected": corrected.strftime("%Y-%m-%d %H:%M"),
    }


def solar_from_lunar(lunar: Any, year: int, month: int, day: int, is_leap: bool) -> date:
    """음력 날짜 → 양력 날짜. 없는 날짜면 이유를 담아 ValueError."""
    if not LUNAR_MIN_YEAR <= year <= LUNAR_MAX_YEAR:
        raise ValueError(f"음력 생일은 {LUNAR_MIN_YEAR}~{LUNAR_MAX_YEAR}년만 계산할 수 있습니다.")
    if is_leap and not lunar.has_leap_month(year, month):
        raise ValueError(f"음력 {year}년에는 윤{month}월이 없습니다. 「윤달」 선택을 확인해 주세요.")
    converted = lunar.lunar_to_solar(year=year, month=month, day=day, is_leap=is_leap)
    if converted is None:
        leap = "윤" if is_leap else ""
        if lunar.lunar_to_solar(year=year, month=month, day=1, is_leap=is_leap) is None:
            # 변환 자료는 음력 마지막 해의 11월에서 끝난다.
            raise ValueError(
                f"음력 {year}년 {leap}{month}월은 계산할 수 있는 범위를 벗어납니다. 음력 생일은 {LUNAR_MAX_YEAR}년 11월까지 입력해 주세요."
            )
        raise ValueError(f"음력 {year}년 {leap}{month}월에는 {day}일이 없습니다. 날짜를 확인해 주세요.")
    return date(converted.year, converted.month, converted.day)
