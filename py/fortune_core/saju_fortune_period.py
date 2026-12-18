"""사주 운세 — 오늘·기간 분석과 영역 점수. saju_fortune.py에서 분리."""

from __future__ import annotations

from typing import Any

from fortune_core.saju_fortune_text import (
    SHIPSIN_PLAIN,
    _BRANCH_RELATION_TEXT,
    _PERIOD_TONE,
    _TONE_EMOJI,
    _TONE_LABEL,
    _TONE_TEXT,
)
from fortune_core.saju_rating import (
    CAUTION_BELOW_SCORE,
    GOOD_MIN_SCORE,
    HIGHLIGHT_MIN_DELTA,
    SCORE_MAX,
    SCORE_MIN,
    area_effects,
    factor,
    mark_highlights,
)


def _josa_eun_neun(word: str) -> str:
    """한글 단어 뒤에 붙일 조사 은/는 결정 — 마지막 글자에 받침이 있으면
    "은"(예: 오늘→오늘은), 없으면 "는"(예: 올해→올해는, 시기→시기는)."""
    if not word:
        return "는"
    last = word[-1]
    if "가" <= last <= "힣":
        return "은" if (ord(last) - 0xAC00) % 28 != 0 else "는"
    return "는"


def build_daily_insight(
    tone: str,
    branch_relation: str | None,
    period: str = "today",
    period_name: str | None = None,
) -> dict[str, Any]:
    """오늘/이번 달/올해·대운 한 구간에 대한 "기운이 맞는지" 한 줄 인사이트.

    tone: 간지 판정의 3단계 흐름(점수가 없는 대운은 saju_engine._ohaeng_tone()).
    branch_relation: saju_engine._branch_relation() 결과 — "chung"/"hap"/None
    (대부분의 날은 None이라 branch_text가 안 뜬다 — 항상 뜨면 특별함이 없어짐).
    period: _PERIOD_TONE 키(today/month/year/life) — 문장 맨 앞 시기어만 바꿔
    끼운다("오늘은 무난..." → "이번 달은 무난...").
    period_name: 지금이 아닌 달·해를 볼 때의 이름("2028년 7월"). 없으면 기본 시기어.
    """
    prefix = period_name or _PERIOD_TONE.get(period, "오늘")
    josa = _josa_eun_neun(prefix)
    tone_text = f"{prefix}{josa} {_TONE_TEXT.get(tone, _TONE_TEXT['neutral'])}"
    return {
        "tone": tone,
        "tone_emoji": _TONE_EMOJI.get(tone, "🌤️"),
        "tone_label": _TONE_LABEL.get(tone, "무난"),
        "tone_text": tone_text,
        "branch_relation": branch_relation,
        "branch_text": (f"{prefix}{josa} " + _BRANCH_RELATION_TEXT[branch_relation]) if branch_relation else None,
    }


def _josa(word: str, with_final: str, without_final: str) -> str:
    """단어 뒤에 붙일 조사를 마지막 글자의 받침으로 고른다(예: 신뢰→와, 책임→과)."""
    last = word[-1:] or " "
    has_final = "가" <= last <= "힣" and (ord(last) - 0xAC00) % 28 != 0
    return with_final if has_final else without_final


def _with_particle_summary(stem_plain: str, branch_plain: str) -> str:
    """두 가지 힘이 크게 작용한다는 문장 — 같은 말은 한 번만 쓴다."""
    if stem_plain == branch_plain:
        return f"{stem_plain}{_josa(stem_plain, '이', '가')} 크게 작용합니다."
    return (
        f"{stem_plain}{_josa(stem_plain, '과', '와')} "
        f"{branch_plain}{_josa(branch_plain, '이', '가')} 크게 작용합니다."
    )


def _context_factors(
    *,
    strength_label: str,
    age: int,
    daewoon_stage: dict[str, Any] | None,
    hour_unknown: bool,
) -> list[dict[str, Any]]:
    """점수에는 더하지 않고 배경으로만 보여 주는 항목(영향 0)."""
    factors = [
        factor("원국 강약", 0, f"일간의 현재 강약은 {strength_label} 상태입니다. 같은 운도 감당 여력에 따라 다르게 느껴집니다.")
    ]
    stage_label = str((daewoon_stage or {}).get("hangul") or "")
    if stage_label and age >= 0:
        factors.append(factor("현재 대운", 0, f"{age}세 기준 현재 대운 {stage_label} 구간이 짧은 운의 배경이 됩니다."))
    if hour_unknown:
        factors.append(
            factor("계산 신뢰도", 0, "시주를 몰라 연·월·일 세 기둥으로 계산했습니다. 이 이유로 점수를 깎지는 않습니다.")
        )
    return factors


def _area_reason(key: str, stem_shipsin: str, branch_shipsin: str, gender: str = "") -> str:
    if key == "overall":
        return "종합은 위 점수 그대로입니다."
    stem, branch = area_effects(key, stem_shipsin, branch_shipsin, gender)
    parts = [
        f"‘{SHIPSIN_PLAIN.get(name, name)}’ {value:+d}"
        for name, value in ((stem_shipsin, stem), (branch_shipsin, branch))
        if value
    ]
    return " · ".join(parts) if parts else "이 영역을 크게 움직이는 기운은 없습니다."


def _area_status(score: int, delta: int) -> str:
    """영역 상태. 점수가 높아도 그 영역이 종합보다 내려가 있으면 「기회」로 부르지 않는다."""
    if score < CAUTION_BELOW_SCORE or (score < GOOD_MIN_SCORE and delta <= -HIGHLIGHT_MIN_DELTA):
        return "점검"
    if score >= GOOD_MIN_SCORE and delta >= 0:
        return "기회"
    return "안정"


def _area_scores(
    areas: list[dict[str, Any]], score: int, stem_shipsin: str, branch_shipsin: str, gender: str = ""
) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for area in areas:
        key = str(area.get("key") or "")
        delta = sum(area_effects(key, stem_shipsin, branch_shipsin, gender))
        area_score = max(SCORE_MIN, min(SCORE_MAX, score + delta))
        results.append(
            {
                "key": key,
                "label": str(area.get("label") or ""),
                "score": area_score,
                "delta": delta,
                "status": _area_status(area_score, delta),
                "reason": _area_reason(key, stem_shipsin, branch_shipsin, gender),
            }
        )
    mark_highlights(results)
    return results


def build_period_analysis(
    *,
    period: str,
    rating: dict[str, Any],
    areas: list[dict[str, Any]],
    stem_shipsin: str,
    branch_shipsin: str,
    strength_label: str,
    age: int,
    daewoon_stage: dict[str, Any] | None,
    hour_unknown: bool,
    period_name: str | None = None,
    gender: str = "",
) -> dict[str, Any]:
    """오늘·월·연의 간지 판정(saju_rating.rate_ganji)에 영역 점수와 배경 설명을 붙인다."""
    score = rating["score"]
    level = rating["tone_label"]
    factors = [
        *rating["reasons"],
        *_context_factors(
            strength_label=strength_label, age=age, daewoon_stage=daewoon_stage, hour_unknown=hour_unknown
        ),
    ]
    name = period_name or _PERIOD_TONE.get(period, "선택 기간")
    stem_plain = SHIPSIN_PLAIN.get(stem_shipsin, stem_shipsin)
    branch_plain = SHIPSIN_PLAIN.get(branch_shipsin, branch_shipsin)
    return {
        "score": score,
        "level": level,
        "confidence": "보통" if hour_unknown else "높음",
        "confidence_reason": (
            "생년월일과 성별·출생지는 반영했지만 시주는 제외했습니다."
            if hour_unknown
            else "연·월·일·시주와 성별·출생지 경도를 모두 반영했습니다."
        ),
        "summary": (
            f"{name} 종합 흐름은 {score}점으로 '{level}' 구간입니다. "
            f"{_with_particle_summary(stem_plain, branch_plain)}"
        ),
        "factors": factors,
        "areas": _area_scores(areas, score, stem_shipsin, branch_shipsin, gender),
    }
