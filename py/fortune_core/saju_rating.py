"""간지 판정(5단계)과 영역별 가감 규칙. 날짜(일진)·월운·세운이 같은 규칙과 등급을 쓴다.

점수는 모두 근거 항목의 합이다 — 시작 70점에서 근거를 더하고 빼면 점수가 되고,
점수는 0~100점 사이다. 화면의 「점수 계산 근거」를 더하면 점수가 되도록
상한·하한에 걸린 만큼도 항목으로 남긴다.

십신(식신·정관 등)은 전체 점수에 더하지 않는다. 일간의 강약을 이미 반영한 용신이
같은 내용을 말해 주므로, 또 더하면 같은 것을 두 번 세고 서로 부딪힌다. 십신은
영역별 점수와 풀이 문장에만 쓴다.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

SCORE_MIN = 0
SCORE_MAX = 100

_GENERATES: dict[str, str] = {"목": "화", "화": "토", "토": "금", "금": "수", "수": "목"}
_CONTROLS: dict[str, str] = {"목": "토", "토": "수", "수": "화", "화": "금", "금": "목"}

# --- 간지 판정 ---
BASE_SCORE = 70
# 그 시기의 오행과 필요한 기운(용신)의 관계 → (천간 가감, 지지 가감, 설명)
# 용신·희신은 더하고, 한신은 0, 구신·기신은 뺀다(기신이 가장 크다). 희신은 오행 관계와 상관없이 더한다.
_ELEMENT_EFFECT: dict[str, tuple[int, int, str]] = {
    "same": (14, 7, "필요한 {yong} 기운과 같습니다."),
    "feeds": (10, 5, "{period} 기운이 필요한 {yong} 기운을 북돋웁니다."),
    "drains": (0, 0, "필요한 {yong} 기운이 {period} 기운으로 흘러 나가지만, 좋고 나쁨은 없습니다."),
    "blocks": (-14, -7, "{period} 기운이 필요한 {yong} 기운을 누릅니다."),
    "resisted": (-8, -4, "필요한 {yong} 기운이 {period} 기운과 맞섭니다."),
}
# 돕는 기운(희신) → (천간 가감, 지지 가감). 필요한 기운(14, 7)보다 조금 작게 더한다.
_HEE_EFFECT = (10, 5)
_HAP_EFFECT = 10
_CHUNG_EFFECT = -14
# 태어난 연·월·시의 지지와의 합·충은 일지보다 작게, 삼합은 세 글자가 모일 때만 더한다.
OTHER_HAP_EFFECT = 3
OTHER_CHUNG_EFFECT = -4
SAMHAP_EFFECT = 6

# (이 점수부터, 등급, 이름, 이모지, 3단계 흐름)
GRADES: tuple[tuple[int, str, str, str, str], ...] = (
    (88, "great", "아주 좋음", "🌟", "good"),
    (75, "good", "좋음", "🍀", "good"),
    (58, "neutral", "무난", "🌤️", "neutral"),
    (45, "caution", "조심", "🌊", "caution"),
    (0, "bad", "많이 조심", "⛈️", "caution"),
)
GOOD_MIN_SCORE = GRADES[1][0]
CAUTION_BELOW_SCORE = GRADES[2][0]
# 일지와 부딪히는(충) 때는 점수가 높아도 좋은 때로 추천하지 않는다.
_CHUNG_CEILING = GOOD_MIN_SCORE - 1


def element_relation(period_element: str, yong_element: str) -> str | None:
    """시기의 오행이 용신 오행에 어떻게 작용하는지. 값이 비면 None."""
    if not period_element or not yong_element:
        return None
    if period_element == yong_element:
        return "same"
    if _GENERATES.get(period_element) == yong_element:
        return "feeds"
    if _GENERATES.get(yong_element) == period_element:
        return "drains"
    if _CONTROLS.get(period_element) == yong_element:
        return "blocks"
    if _CONTROLS.get(yong_element) == period_element:
        return "resisted"
    return None


def factor(label: str, impact: int, reason: str) -> dict[str, Any]:
    return {"label": label, "impact": impact, "reason": reason}


def range_factor(raw: int, score: int) -> dict[str, Any]:
    return factor("점수 범위", score - raw, f"점수는 {SCORE_MIN}~{SCORE_MAX}점 사이로 보여 줍니다.")


def grade_for(score: int) -> tuple[int, str, str, str, str]:
    return next(row for row in GRADES if score >= row[0])


def rate_ganji(
    *,
    stem_element: str,
    branch_element: str,
    yong_element: str,
    branch_relation: str | None,
    hee_element: str = "",
    wider: tuple[dict[str, Any], ...] | list[dict[str, Any]] = (),
) -> dict[str, Any]:
    """간지 하나(일진·월주·세운)의 점수·등급·근거."""
    reasons = [factor("기본 점수", BASE_SCORE, "모든 판정의 출발점입니다.")]
    for label, element, index in (("천간 기운", stem_element, 0), ("지지 기운", branch_element, 1)):
        relation = element_relation(element, yong_element)
        if element and element == hee_element and element != yong_element:
            reasons.append(factor(label, _HEE_EFFECT[index], f"돕는 {element} 기운이 들어옵니다."))
        elif relation:
            effect = _ELEMENT_EFFECT[relation]
            reasons.append(factor(label, effect[index], effect[2].format(period=element, yong=yong_element)))
    if branch_relation == "hap":
        reasons.append(factor("일지 합", _HAP_EFFECT, "내 일지와 어울립니다."))
    elif branch_relation == "chung":
        reasons.append(factor("일지 충", _CHUNG_EFFECT, "내 일지와 부딪힙니다."))
    reasons.extend(wider)

    raw = sum(item["impact"] for item in reasons)
    score = max(SCORE_MIN, min(SCORE_MAX, raw))
    if score != raw:
        reasons.append(range_factor(raw, score))
    if branch_relation == "chung" and score > _CHUNG_CEILING:
        reasons.append(factor("충 상한", _CHUNG_CEILING - score, "충이 있으면 「무난」까지만 매깁니다."))
        score = _CHUNG_CEILING
    _, grade, label, emoji, tone = grade_for(score)
    return {
        "score": score,
        "grade": grade,
        "tone": tone,
        "tone_label": label,
        "tone_emoji": emoji,
        "reasons": reasons,
    }


# --- 영역별 가감 ---
_SHIPSIN_ORDER = ("비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인")
# 영역마다 같은 십신이 다르게 작용한다. 순서는 _SHIPSIN_ORDER.
_AREA_EFFECT_ROWS: dict[str, tuple[int, ...]] = {
    "health": (2, -4, 10, -4, -2, 2, -12, 0, -2, 8),
    "love": (-2, -10, 6, -8, 4, 10, -6, 8, -4, 2),
    "family": (0, -8, 4, -6, -2, 6, -4, 4, 2, 10),
    "work": (2, -6, 4, -8, 2, 6, -4, 12, -2, 6),
    "colleague": (8, -6, 8, -10, 2, 2, -6, 4, -4, 4),
    "friend": (10, -4, 8, -2, 6, 0, -8, -2, -4, 2),
    "money": (-4, -12, 6, -2, 10, 12, -6, 4, -4, 0),
}
AREA_EFFECT: dict[str, dict[str, int]] = {
    area: dict(zip(_SHIPSIN_ORDER, row)) for area, row in _AREA_EFFECT_ROWS.items()
}
# 연애는 성별에 따라 배우자·연인을 뜻하는 십신이 다르다 — 남성은 재성, 여성은 관성.
# 성별을 모를 때는 위 「love」 줄(둘 다 좋게)을 쓴다.
_LOVE_ROWS_BY_GENDER: dict[str, tuple[int, ...]] = {
    "남": (-2, -10, 6, -4, 6, 10, -4, 2, -4, 2),
    "여": (-2, -4, 4, -10, 2, 2, 0, 10, -2, 2),
}
LOVE_EFFECT_BY_GENDER: dict[str, dict[str, int]] = {
    gender: dict(zip(_SHIPSIN_ORDER, row)) for gender, row in _LOVE_ROWS_BY_GENDER.items()
}
HIGHLIGHT_MIN_DELTA = 6
HIGHLIGHT_LIMIT = 3


def area_effects(area: str, stem_shipsin: str, branch_shipsin: str, gender: str = "") -> tuple[int, int]:
    """(천간 가감, 지지 가감). 지지는 절반만 반영한다. 종합 영역은 가감이 없다."""
    table = LOVE_EFFECT_BY_GENDER.get(gender) if area == "love" else None
    table = table or AREA_EFFECT.get(area, {})
    return table.get(stem_shipsin, 0), int(table.get(branch_shipsin, 0) / 2)


def area_driver(area: str, stem_shipsin: str, branch_shipsin: str, gender: str = "") -> str:
    """그 영역 점수를 더 크게 움직인 십신 — 영역 설명도 이 십신으로 고른다."""
    stem, branch = area_effects(area, stem_shipsin, branch_shipsin, gender)
    if abs(branch) > abs(stem):
        return branch_shipsin or stem_shipsin
    return stem_shipsin or branch_shipsin


def mark_highlights(areas: list[dict[str, Any]]) -> None:
    """종합 점수에서 가장 많이 벗어난 영역을 최대 3개까지 up/down으로 표시한다."""
    notable = sorted(
        (a for a in areas if abs(a["delta"]) >= HIGHLIGHT_MIN_DELTA),
        key=lambda a: -abs(a["delta"]),
    )[:HIGHLIGHT_LIMIT]
    for area in areas:
        area["highlight"] = ("up" if area["delta"] > 0 else "down") if area in notable else None


# --- 목적별 좋은 날 ---
@dataclass(frozen=True)
class Purpose:
    key: str
    label: str
    description: str
    shipsin: dict[str, int]
    hap: int
    chung: int


# 날짜 점수를 그대로 쓰면 어느 목적이든 같은 날이 뽑힌다. 그래서 날짜 흐름은 절반만 반영하고
# 목적별 십신 가감을 더해 날짜마다 목적별 순위가 달라지게 한다.
PURPOSES: tuple[Purpose, ...] = (
    Purpose(
        "present", "발표·제안", "생각을 알리고 설득하기 좋은 날",
        {"식신": 20, "상관": 16, "편재": 8, "정관": 8, "편인": -12, "겁재": -8}, 8, -12,
    ),
    Purpose(
        "contract", "계약·결정", "중요한 일을 확정하기 좋은 날",
        {"정재": 20, "정관": 20, "정인": 16, "편재": 4, "편관": -8, "상관": -16, "겁재": -20}, 12, -16,
    ),
    Purpose(
        "meeting", "면담·협의", "사람과 마주 앉아 맞춰 보기 좋은 날",
        {"정관": 16, "정인": 16, "식신": 12, "비견": 8, "겁재": -8, "편관": -12, "상관": -16}, 16, -12,
    ),
    Purpose(
        "rest", "휴식·정리", "쉬거나 밀린 일을 정리하기 좋은 날",
        {"편인": 20, "정인": 16, "식신": 12, "상관": -4, "겁재": -4, "편재": -12, "편관": -16}, 4, -8,
    ),
)


def rate_purpose(
    purpose: Purpose,
    *,
    day_score: int,
    stem_shipsin: str,
    branch_shipsin: str,
    branch_relation: str | None,
) -> dict[str, Any]:
    """날짜 흐름(절반)에 목적에 맞는 가감을 더한 판정. 근거의 합이 점수다."""
    reasons = [factor("기본 점수", BASE_SCORE, "모든 판정의 출발점입니다.")]
    flow = int((day_score - BASE_SCORE) / 2)
    if flow:
        reasons.append(factor("날짜 흐름", flow, f"날짜 점수 {day_score}점이 기본에서 벗어난 폭의 절반입니다."))
    for label, name, share in (("천간 십신", stem_shipsin, 1.0), ("지지 십신", branch_shipsin, 0.5)):
        effect = int(purpose.shipsin.get(name, 0) * share)
        if effect:
            way = "도움이 됩니다" if effect > 0 else "부담이 됩니다"
            reasons.append(factor(label, effect, f"십신 {name} — {purpose.label}에 {way}."))
    if branch_relation == "hap" and purpose.hap:
        reasons.append(factor("일지 합", purpose.hap, f"어울리는 날이라 {purpose.label}에 더 좋습니다."))
    if branch_relation == "chung" and purpose.chung:
        reasons.append(factor("일지 충", purpose.chung, f"부딪히는 날이라 {purpose.label}에는 조심스럽습니다."))
    raw = sum(item["impact"] for item in reasons)
    score = max(SCORE_MIN, min(SCORE_MAX, raw))
    if score != raw:
        reasons.append(range_factor(raw, score))
    # 달력과 어긋나지 않게: 충이 있거나 달력에서 「조심」 이하인 날은 목적별로도 추천하지 않는다.
    held = branch_relation == "chung" or day_score < CAUTION_BELOW_SCORE
    if held and score > _CHUNG_CEILING:
        why = "충이 있으면" if branch_relation == "chung" else "달력에서 조심하는 날은"
        reasons.append(factor("추천 상한", _CHUNG_CEILING - score, f"{why} 「무난」까지만 매깁니다."))
        score = _CHUNG_CEILING
    _, grade, label, emoji, tone = grade_for(score)
    return {
        "score": score,
        "grade": grade,
        "tone": tone,
        "tone_label": label,
        "tone_emoji": emoji,
        "reasons": reasons,
    }
