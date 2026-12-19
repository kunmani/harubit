"""정통 사주(四柱) 만세력 — LLM 없이 korean-saju(KASI 절기·야자시)로 계산."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from fortune_core.saju_analysis import (
    _AnalysisContext,
    _Natal,
    _daewoon_payload,
    _daewoon_stage,
    _day_rows_from,
    _hapchung,
    _month_block,
    _month_name,
    _natal_pillars,
    _natal_shipsin_unseong,
    _period_advanced,
    _score_year_months,
    _sewoon_rows,
    _today_block,
    _year_block,
    _year_name,
)
from fortune_core.hapchung_explain import relation_rows
from fortune_core.sinsal_explain import sinsal_dictionary, sinsal_now, sinsal_rows
from fortune_core.saju_birth import solar_from_lunar, to_standard_time
from fortune_core.saju_judgment import AppAnalysis, strength_level
from fortune_core.saju_cities import CITY_LONGITUDES, DEFAULT_CITY, resolve_city_name
from fortune_core.saju_fortune import (
    add_purpose_ratings,
    build_day_master_reading,
    build_pillar_notes,
    build_life_fortune,
    build_ohaeng_balance,
    build_office_fortune,
    build_week_fortune,
    purpose_options,
)
from fortune_core.saju_payload import (
    month_reference_moment,
    _bundled,
    _day_master_payload,
    _enum_label,
    _gyeokguk_payload,
    _lunar_text,
    _ohaeng_balance_counts,
    term_day_notice,
    _validate_birth,
    _validate_target,
    _yongsin_payload,
)

try:
    from korean_saju import (
        Daewoon,
        Gender,
        MonthPillar,
        Saju,
        Sewoon,
        YearPillar,
    )
except ImportError as e:  # pragma: no cover
    raise ImportError(
        "korean_saju 패키지가 필요해요. pip install korean-saju 후 API를 재빌드하세요."
    ) from e

# 옮긴 이름도 saju_engine의 이름으로 부르는 곳(다른 모듈·시험)이 있어 그대로 내놓는다.
from fortune_core.saju_cities import (  # noqa: F401
    CITY_ALIASES,
    list_cities,
)
from fortune_core.saju_payload import (  # noqa: F401
    _JIJI_CHUNG,
    _JIJI_HAP,
    _WEEKDAY_LABELS,
    _branch_relation,
    _day_chart_rows,
    _gan_ji_shipsin,
    _ohaeng,
    _ohaeng_tone,
    _pillar,
    _pos_key,
    _rate_pillar,
    _shipsin_desc,
    _shipsin_entry,
    _stage_entry,
    _year_month_rows,
)
from fortune_core.saju_analysis import (  # noqa: F401
    _period_areas,
    _period_insight,
    _period_reading,
    _period_shipsin,
    _pillar_identity,
    _scored_insight,
    _year_comparison,
)



def compute_saju(
    *,
    year: int,
    month: int,
    day: int,
    hour: int | None,
    minute: int,
    gender: str,
    city: str = DEFAULT_CITY,
    longitude: float | None = None,
    yaja_si_separated: bool = True,
    hour_unknown: bool = False,
    target_year: int | None = None,
    target_month: int | None = None,
    calendar: str = "solar",
    lunar_leap: bool = False,
    traditional_hour: bool = False,
) -> dict[str, Any]:
    if calendar not in {"solar", "lunar"}:
        raise ValueError("달력 종류를 확인해 주세요.")
    if gender not in {"남", "여", "남성", "여성", "m", "male", "f", "female"}:
        raise ValueError("성별을 확인해 주세요.")
    lunar, solar_terms = _bundled()

    if hour_unknown or hour is None:
        hour = 12
        minute = 0
        hour_unknown = True
    _validate_birth(month, day, hour, minute)
    if calendar == "lunar":
        solar_birth = solar_from_lunar(lunar, year, month, day, lunar_leap)
        year, month, day = solar_birth.year, solar_birth.month, solar_birth.day
    try:
        birth = datetime(year, month, day, hour, minute)
    except ValueError as e:
        raise ValueError(f"{year}년 {month}월에는 {day}일이 없어요. 생년월일을 확인해 주세요.") from e
    # 시간을 모를 때의 정오는 자리만 채운 값이라 옛 표준시 보정을 하지 않는다.
    # 옛 시각(자시~해시)으로 고른 경우는 시주를 직접 고른 것이므로 시계 보정을 하지 않는다.
    # 보정하면 서머타임에 태어난 분의 시주가 한 칸 밀린다.
    standard_birth, time_correction = (birth, None) if hour_unknown or traditional_hour else to_standard_time(birth)

    g = Gender.MALE if gender.lower() in ("m", "male", "남", "남성") else Gender.FEMALE
    city_name = resolve_city_name(city)
    lon = float(longitude) if longitude is not None else CITY_LONGITUDES.get(city_name, CITY_LONGITUDES[DEFAULT_CITY])

    # 시간을 모르면 시주 없이 연·월·일 세 기둥만 만든다. 용신·강약·합충·신살도 세 기둥 기준이다.
    # 정오는 일주와 절기를 정하는 자리값으로만 쓴다.
    saju = Saju.from_birth(
        kst_moment=standard_birth,
        hour_known=not hour_unknown,
        solar_terms=solar_terms,
        longitude=lon,
        yaja_si_separated=yaja_si_separated,
    )
    natal = _Natal(saju, AppAnalysis(saju), solar_terms, lon, yaja_si_separated, "남" if g is Gender.MALE else "여")
    _validate_target(target_year, target_month)
    fortune_year = target_year or datetime.now().year
    fortune_month = target_month or datetime.now().month
    daewoon = Daewoon.compute(saju=saju, gender=g, solar_terms=solar_terms, count=10)
    sewoon = Sewoon.compute(
        saju=saju,
        solar_terms=solar_terms,
        center_year=fortune_year,
        years_back=2,
        years_forward=10,
    )

    now = datetime.now().replace(second=0, microsecond=0)
    # 달력과 같은 일주가 되도록 오늘도 정오 기준으로 잡는다.
    today_pillar = Saju.from_birth(
        kst_moment=now.replace(hour=12, minute=0),
        solar_terms=solar_terms,
        longitude=lon,
        yaja_si_separated=yaja_si_separated,
    ).day_pillar
    year_pillar = YearPillar.for_kst_moment(datetime(fortune_year, 6, 15, 12, 0), solar_terms)
    month_moment = month_reference_moment(fortune_year, fortune_month, now)
    month_pillar = MonthPillar.for_kst_moment(
        month_moment, YearPillar.for_kst_moment(month_moment, solar_terms), solar_terms
    )

    analysis = natal.analysis
    ys = analysis.yongsin
    jg = analysis.jeonggyeok
    master = _day_master_payload(natal.day_master)
    day_master_label = f"{natal.day_master.hangul}({natal.day_master.hanja})"
    o_haeng = str(natal.day_master.o_haeng.hangul)
    gyeokguk_name = str(_enum_label(jg.gyeokguk).get("hangul") or jg)
    hee = str(ys.hee_o_haeng.hangul) if ys.hee_o_haeng else None
    strength_label = strength_level(ys)
    shipsin_stem, shipsin_branch, unseong = _natal_shipsin_unseong(analysis)

    pillars = _natal_pillars(saju, hour_unknown)
    sinsal = sinsal_rows(saju, hour_unknown)
    ohaeng_counts = _ohaeng_balance_counts(pillars)

    today = now.date()
    # 「좋은 날 고르기」의 앞으로 30일 — 이름·이모지는 달력과 같은 줄 만들기를 거친다.
    upcoming_rows = _day_rows_from(natal, start=today, days=30, today=today)
    upcoming_days = add_purpose_ratings(build_week_fortune(upcoming_rows)["days"])
    week_start = today - timedelta(days=today.weekday())
    week_un = build_week_fortune(_day_rows_from(natal, start=week_start, days=7, today=today))

    year_un = _year_block(natal, year_pillar, year=fortune_year, selected_month=fortune_month, now=now)
    month_name = _month_name(fortune_year, fortune_month, now)
    month_un = _month_block(natal, month_pillar, year=fortune_year, month=fortune_month, name=month_name)
    today_un = _today_block(natal, today_pillar, now)
    month_start = date(fortune_year, fortune_month, 1)
    next_month = (month_start + timedelta(days=32)).replace(day=1)
    month_rows = _day_rows_from(natal, start=month_start, days=(next_month - month_start).days, today=today)
    month_calendar = {
        "year": fortune_year,
        "month": fortune_month,
        "days": add_purpose_ratings(build_week_fortune(month_rows)["days"]),
    }

    current_age = now.year - year - (1 if (now.month, now.day) < (month, day) else 0)
    daewoon_stage = _daewoon_stage(daewoon, current_age)
    context = _AnalysisContext(strength_label, current_age, daewoon_stage, hour_unknown)
    for block, period, pillar, name in (
        (year_un, "year", year_pillar, _year_name(fortune_year, now)),
        (month_un, "month", month_pillar, month_name),
        (today_un, "today", today_pillar, None),
    ):
        block["advanced"] = _period_advanced(natal, block, period, pillar, context, name)
    _score_year_months(natal, year_un, context, now)
    office_fortune = build_office_fortune(
        stem_hangul=str(today_un["stem_shipsin"].get("hangul") or ""),
        branch_hangul=str(today_un["branch_shipsin"].get("hangul") or ""),
    )
    readings = {
        "ilgan": build_day_master_reading(
            name=day_master_label,
            element=o_haeng,
            yin_yang=master["yin_yang"],
            description=master["desc"],
            gyeokguk=gyeokguk_name,
            strength=strength_label,
            yong=natal.yong,
            hee=hee,
            method=str(ys.method.hangul),
            reason=ys.reason or "",
        ),
        "pillar_notes": build_pillar_notes(
            stem_shipsin=shipsin_stem,
            branch_shipsin=shipsin_branch,
            stages=unseong,
            hour_unknown=hour_unknown,
        ),
        "note": "위 풀이는 정해진 규칙으로 만든 참고 설명이며 AI를 쓰지 않아요. 점술·상담을 대체하지 않아요.",
    }
    daewoon_payload = _daewoon_payload(natal, daewoon)
    life_un = build_life_fortune(
        day_master=day_master_label,
        day_desc=master["desc"],
        o_haeng=o_haeng,
        yin_yang=master["yin_yang"],
        gyeokguk=gyeokguk_name,
        yong=natal.yong,
        hee=hee,
        strength=strength_label,
        stem_shipsin=shipsin_stem,
        branch_shipsin=shipsin_branch,
        daewoon_entries=daewoon_payload["entries"],
    )

    return {
        "engine": "korean-saju",
        "disclaimer": "참고용이에요. 만세력·명리 규칙 기반 계산이며 점술·상담을 대체하지 않아요.",
        "input": {
            "solar": f"{year:04d}-{month:02d}-{day:02d} {hour:02d}:{minute:02d}",
            "lunar": _lunar_text(lunar, year, month, day),
            "gender": "남" if g is Gender.MALE else "여",
            "city": city_name,
            "longitude": lon,
            "yaja_si_separated": yaja_si_separated,
            "hour_unknown": hour_unknown,
            "target_year": fortune_year,
            "target_month": fortune_month,
            "calendar": "lunar" if calendar == "lunar" else "solar",
            "time_correction": time_correction,
            "term_notice": term_day_notice(solar_terms, birth, hour_unknown, traditional_hour),
        },
        "pillars": pillars,
        "chart_hanja": str(saju),
        "day_master": master,
        "shipsin": {"stem": shipsin_stem, "branch": shipsin_branch},
        "sibiunseong": unseong,
        "sinsal": sinsal["items"],
        "sinsal_unchecked": sinsal["unchecked"],
        "sinsal_now": sinsal_now(saju, year_pillar, fortune_year, month_pillar, fortune_month, {r["hangul"] for r in sinsal["items"]}),
        "gyeokguk": _gyeokguk_payload(jg),
        "yongsin": _yongsin_payload(ys),
        "hapchung": _hapchung(saju),
        "relations": relation_rows(saju),
        "sinsal_dict": sinsal_dictionary(),
        "daewoon": daewoon_payload,
        "sewoon": _sewoon_rows(sewoon, fortune_year),
        "year_un": year_un,
        "month_un": month_un,
        "month_calendar": month_calendar,
        "today_un": today_un,
        "week_un": week_un,
        "ohaeng_balance": build_ohaeng_balance(ohaeng_counts),
        "upcoming_days": upcoming_days,
        "day_purposes": purpose_options(),
        "office_fortune": office_fortune,
        "life_un": life_un,
        "readings": readings,
    }
