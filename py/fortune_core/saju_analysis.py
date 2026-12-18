"""사주 계산 — 원국·기간별 풀이·세운·대운 계산. saju_engine.py에서 분리."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from fortune_core.saju_fortune import (
    SINSAL_NOTE,
    build_area_fortune,
    build_daily_insight,
    build_period_analysis,
    build_year_highlights,
)
from fortune_core.saju_payload import (
    month_reference_moment,
    _branch_relation,
    _day_chart_rows,
    _enum_label,
    _gan_ji_shipsin,
    _ohaeng,
    _ohaeng_tone,
    _pillar,
    _pos_key,
    _rate_pillar,
    _shipsin_entry,
    _stage_entry,
    _year_month_rows,
)

try:
    from korean_saju import (
        HapChungAnalyzer,
        MonthPillar,
        ShipsinCalculator,
        YearPillar,
    )
except ImportError as e:  # pragma: no cover
    raise ImportError(
        "korean_saju 패키지가 필요합니다. pip install korean-saju 후 API를 재빌드하세요."
    ) from e


@dataclass(frozen=True)
class _Natal:
    """원국과 그 해석 — 시기별 운세 계산이 함께 쓰는 값."""

    saju: Any
    analysis: Any
    solar_terms: Any
    lon: float
    yaja_si_separated: bool
    gender: str = ""  # "남" 또는 "여" — 연애 영역 점수에 쓴다.

    @property
    def day_master(self) -> Any:
        return self.saju.day_pillar.cheon_gan

    @property
    def day_branch(self) -> str:
        return str(self.saju.day_pillar.ji_ji.hangul)

    @property
    def yong(self) -> str:
        return str(self.analysis.yongsin.yong_o_haeng.hangul)


def _natal_shipsin_unseong(
    analysis: Any,
) -> tuple[dict[str, dict[str, str]], dict[str, dict[str, str]], dict[str, dict[str, str]]]:
    """원국 자리(연/월/일/시)별 (천간 십신, 지지 십신, 십이운성)."""
    stem, branch = (
        {_pos_key(pos): _shipsin_entry(item) for pos, item in (table or {}).items()}
        for table in (analysis.cheon_gan_shipsin, analysis.ji_ji_shipsin)
    )
    unseong = {_pos_key(pos): _stage_entry(item) for pos, item in (analysis.sibiunseong or {}).items()}
    return stem, branch, unseong


def _sinsal_rows(analysis: Any) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for det in analysis.sinsal or []:
        s = det.sinsal
        kind = getattr(s, "value", None)
        kind_label = ""
        if isinstance(kind, tuple) and len(kind) >= 4:
            k = kind[2]
            kind_label = getattr(k, "value", str(k)) if k is not None else ""
        locs = [str(getattr(loc, "value", loc)) for loc in (det.locations or ())]
        label = _enum_label(s)
        rows.append(
            {
                **label,
                "kind": kind_label,
                "desc": SINSAL_NOTE.get(str(label.get("hangul") or ""), "전통적으로 붙이는 이름 가운데 하나입니다."),
                "locations": locs,
            }
        )
    return rows


def _hapchung(saju: Any) -> dict[str, list[dict[str, Any]]]:
    hap = []
    for h in HapChungAnalyzer.detect_hap(saju):
        hwa = h.hwa_o_haeng
        hap.append(
            {
                "kind": _enum_label(h.kind),
                "members": h.members,
                "hwa": {
                    "hanja": str(getattr(hwa, "hanja", "")),
                    "hangul": str(getattr(hwa, "hangul", "")),
                }
                if hwa
                else {"hanja": "", "hangul": ""},
            }
        )
    chung = [
        {"kind": _enum_label(c.kind), "members": c.members}
        for c in HapChungAnalyzer.detect_chung_hyung(saju)
    ]
    return {"hap": hap, "chung_hyung": chung}


def _natal_pillars(saju: Any, hour_unknown: bool) -> dict[str, Any]:
    return {
        "year": _pillar(saju.year_pillar),
        "month": _pillar(saju.month_pillar),
        "day": _pillar(saju.day_pillar),
        "hour": None if hour_unknown else _pillar(saju.hour_pillar),
    }


def _day_rows_from(natal: _Natal, *, start: date, days: int, today: date) -> list[dict[str, Any]]:
    return _day_chart_rows(
        day_master=natal.day_master,
        yong_o_haeng_hangul=natal.yong,
        day_branch_hangul=natal.day_branch,
        solar_terms=natal.solar_terms,
        lon=natal.lon,
        yaja_si_separated=natal.yaja_si_separated,
        start=start,
        days=days,
        today=today,
    )


def _period_shipsin(natal: _Natal, gan_ji: Any) -> tuple[Any, Any]:
    """일간 기준 (천간 십신, 지지 십신) — 라벨로 바꾸기 전 값."""
    return (
        ShipsinCalculator.for_cheon_gan(natal.day_master, gan_ji.cheon_gan),
        ShipsinCalculator.for_ji_ji(natal.day_master, gan_ji.ji_ji),
    )


def _period_areas(period: str, stem_sp: Any, branch_sp: Any, name: str | None = None) -> list[dict[str, Any]]:
    return build_area_fortune(
        period=period,
        stem_hangul=str(_enum_label(stem_sp).get("hangul") or ""),
        branch_hangul=str(_enum_label(branch_sp).get("hangul") or ""),
        period_name=name,
    )


def _year_name(year: int, now: datetime) -> str | None:
    """올해가 아니면 문장에 쓸 연도 이름. 올해면 None(기본 「올해」)."""
    return None if year == now.year else f"{year}년"


def _month_name(year: int, month: int, now: datetime) -> str | None:
    """이번 달이 아니면 문장에 쓸 달 이름. 이번 달이면 None(기본 「이번 달」)."""
    return None if (year, month) == (now.year, now.month) else f"{year}년 {month}월"


def _period_insight(natal: _Natal, gan_ji: Any, period: str) -> dict[str, Any]:
    """점수가 없는 대운 간지를 용신(오행 톤)·일지(합충)와 견준 쉬운 말 요약."""
    return build_daily_insight(
        _ohaeng_tone(str(_ohaeng(gan_ji.cheon_gan).get("hangul") or ""), natal.yong),
        _branch_relation(str(_enum_label(gan_ji.ji_ji).get("hangul") or ""), natal.day_branch),
        period=period,
    )


def _scored_insight(natal: _Natal, pillar: Any, period: str, name: str | None) -> dict[str, Any]:
    """점수가 있는 기간의 한 줄 인사이트 — 이름·이모지·흐름은 간지 판정을 따른다."""
    rating = _rate_pillar(natal.day_master, natal.yong, natal.day_branch, pillar)
    insight = build_daily_insight(rating["tone"], rating["branch_relation"], period=period, period_name=name)
    insight.update(tone_label=rating["tone_label"], tone_emoji=rating["tone_emoji"])
    return insight


def _period_reading(natal: _Natal, pillar: Any, period: str, name: str | None = None) -> dict[str, Any]:
    """연·월·일운 블록이 공통으로 갖는 십신·영역·요약 항목."""
    stem_sp, branch_sp = _period_shipsin(natal, pillar)
    return {
        "stem_shipsin": _shipsin_entry(stem_sp),
        "branch_shipsin": _shipsin_entry(branch_sp),
        "areas": _period_areas(period, stem_sp, branch_sp, name),
        "insight": _scored_insight(natal, pillar, period, name),
    }


def _pillar_identity(pillar: Any) -> dict[str, Any]:
    """월·일운 블록의 간지 표시 항목."""
    return {
        "hanja": pillar.hanja,
        "hangul": pillar.hangul,
        "stem": _enum_label(pillar.cheon_gan),
        "branch": _enum_label(pillar.ji_ji),
        "o_haeng": _ohaeng(pillar.cheon_gan),
    }


def _year_comparison(natal: _Natal, selected_year: int, now: datetime) -> list[dict[str, Any]]:
    """선택 연도와 앞뒤 해의 총운 비교."""
    years = sorted({max(1900, selected_year - 1), selected_year, min(2100, selected_year + 1)})
    rows: list[dict[str, Any]] = []
    for year in years:
        pillar = YearPillar.for_kst_moment(datetime(year, 6, 15, 12, 0), natal.solar_terms)
        stem_sp, branch_sp = _period_shipsin(natal, pillar)
        name = _year_name(year, now)
        areas = _period_areas("year", stem_sp, branch_sp, name)
        overall = next((item for item in areas if item.get("key") == "overall"), areas[0])
        insight = _scored_insight(natal, pillar, "year", name)
        rows.append(
            {
                "year": year,
                "hanja": pillar.hanja,
                "hangul": pillar.hangul,
                "stem_shipsin": _shipsin_entry(stem_sp),
                "branch_shipsin": _shipsin_entry(branch_sp),
                "summary": overall["summary"],
                "advice": overall["advice"],
                "tone": insight["tone"],
                "tone_emoji": insight["tone_emoji"],
                "tone_label": insight["tone_label"],
                "is_selected": year == selected_year,
            }
        )
    return rows


def _year_block(
    natal: _Natal, pillar: Any, *, year: int, selected_month: int, now: datetime
) -> dict[str, Any]:
    return {
        "year": year,
        "hanja": pillar.hanja,
        "hangul": pillar.hangul,
        **_period_reading(natal, pillar, "year", _year_name(year, now)),
        "months": _year_month_rows(
            year=year,
            current_month=selected_month,
            day_master=natal.day_master,
            solar_terms=natal.solar_terms,
            now=now,
        ),
        "comparison": _year_comparison(natal, year, now),
    }


def _month_block(
    natal: _Natal, pillar: Any, *, year: int, month: int, name: str | None = None
) -> dict[str, Any]:
    return {
        "year": year,
        "month": month,
        "label": f"{year}-{month:02d}",
        **_pillar_identity(pillar),
        **_period_reading(natal, pillar, "month", name),
    }


def _today_block(natal: _Natal, pillar: Any, now: datetime) -> dict[str, Any]:
    return {
        "date": now.strftime("%Y-%m-%d"),
        **_pillar_identity(pillar),
        **_period_reading(natal, pillar, "today"),
    }


@dataclass(frozen=True)
class _AnalysisContext:
    """기간 분석의 배경 설명에서 시기와 상관없이 같은 값."""

    strength_label: str
    age: int
    daewoon_stage: dict[str, Any] | None
    hour_unknown: bool


def _period_advanced(
    natal: _Natal,
    block: dict[str, Any],
    period: str,
    pillar: Any,
    context: _AnalysisContext,
    name: str | None = None,
) -> dict[str, Any]:
    return build_period_analysis(
        period=period,
        period_name=name,
        rating=_rate_pillar(natal.day_master, natal.yong, natal.day_branch, pillar),
        areas=block["areas"],
        stem_shipsin=str(block["stem_shipsin"].get("hangul") or ""),
        branch_shipsin=str(block["branch_shipsin"].get("hangul") or ""),
        strength_label=context.strength_label,
        age=context.age,
        daewoon_stage=context.daewoon_stage,
        hour_unknown=context.hour_unknown,
        gender=natal.gender,
    )


def _score_year_months(
    natal: _Natal, year_un: dict[str, Any], context: _AnalysisContext, now: datetime | None = None
) -> None:
    """연간 블록의 달마다 월간 탭과 같은 점수를 붙이고, 힘이 실리는 달·조심할 달을 고른다."""
    year = year_un["year"]
    for row in year_un["months"]:
        moment = month_reference_moment(year, row["month"], now)
        pillar = MonthPillar.for_kst_moment(
            moment, YearPillar.for_kst_moment(moment, natal.solar_terms), natal.solar_terms
        )
        block = _month_block(natal, pillar, year=year, month=row["month"])
        advanced = _period_advanced(natal, block, "month", pillar, context)
        row.update(
            score=advanced["score"],
            level=advanced["level"],
            tone=block["insight"]["tone"],
            tone_emoji=block["insight"]["tone_emoji"],
            tone_label=block["insight"]["tone_label"],
        )
    year_un["highlights"] = build_year_highlights(year_un["months"])


def _daewoon_stage(daewoon: Any, current_age: int) -> dict[str, Any] | None:
    """현재 나이가 속한 대운 구간(첫 대운 전이면 첫 구간)."""
    active = next(
        (entry for entry in reversed(daewoon.entries) if int(entry.start_age) <= current_age),
        daewoon.entries[0] if daewoon.entries else None,
    )
    if active is None:
        return None
    return {
        "hangul": active.gan_ji.hangul,
        "hanja": active.gan_ji.hanja,
        "start_age": active.start_age,
    }


def _daewoon_payload(natal: _Natal, daewoon: Any) -> dict[str, Any]:
    entries: list[dict[str, Any]] = []
    for e in daewoon.entries:
        stem_sp, branch_sp = _gan_ji_shipsin(natal.day_master, e.gan_ji)
        entries.append(
            {
                "start_age": e.start_age,
                "start_months_offset": e.start_months_offset,
                "hanja": e.gan_ji.hanja,
                "hangul": e.gan_ji.hangul,
                "stem_shipsin": stem_sp,
                "branch_shipsin": branch_sp,
                "insight": _period_insight(natal, e.gan_ji, "decade"),
            }
        )
    return {
        "forward": bool(daewoon.forward),
        "days_to_boundary": round(float(daewoon.days_to_boundary), 2),
        "entries": entries,
    }


def _sewoon_rows(sewoon: Any, selected_year: int) -> list[dict[str, Any]]:
    return [
        {
            "year": e.year,
            "age": e.age,
            "hanja": e.gan_ji.hanja,
            "hangul": e.gan_ji.hangul,
            "is_current": e.year == selected_year,
        }
        for e in sewoon
    ]
