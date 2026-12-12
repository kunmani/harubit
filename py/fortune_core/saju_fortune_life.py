"""사주 운세 — 오행 균형·주간·연간·직장·영역·평생 풀이. saju_fortune.py에서 분리."""

from __future__ import annotations

from typing import Any

from fortune_core.saju_fortune_text import (
    AREA_DEFS,
    SHIPSIN_PLAIN,
    _AREA_AFFINITY,
    _AREA_NARRATIVE_OPENERS,
    _AREA_TEXT,
    _BRANCH_RELATION_TEXT,
    _OFFICE_CAUTION,
    _OFFICE_COLOR,
    _OFFICE_PLACE,
    _OFFICE_PRESCRIPTION,
    _OFFICE_TIME,
    _OHAENG_EMOJI,
    _OHAENG_EXCESS_TIP,
    _OHAENG_LACK_TIP,
    _OHAENG_MEANING,
    _PERIOD_CONTEXT,
    _PERIOD_TONE,
    _SCORED_PERIODS,
    _TONE_EMOJI,
    _TONE_LABEL,
)
from fortune_core.saju_rating import (
    CAUTION_BELOW_SCORE,
    GOOD_MIN_SCORE,
    PURPOSES,
    area_driver,
    rate_purpose,
)


def build_ohaeng_balance(counts: dict[str, int]) -> dict[str, Any]:
    """원국(연/월/일/시 8글자, 시주 모르면 6글자)의 오행 개수를 쉬운 말로.

    "용신"·"기신" 같은 용어 없이, 아예 없는 오행/가장 적은 오행을 "부족한
    기운"으로 짚어주고 보완 팁을 준다. 골고루 있으면 보완할 게 없다고
    말한다(항상 뭔가 짚어주면 신뢰도가 떨어짐).
    """
    total = sum(counts.values()) or 1
    items = [
        {
            "element": k,
            "emoji": _OHAENG_EMOJI[k],
            "count": v,
            "percent": round(v / total * 100),
            "meaning": _OHAENG_MEANING[k],
        }
        for k, v in counts.items()
    ]
    weakest = min(counts, key=lambda k: counts[k])
    strongest = max(counts, key=lambda k: counts[k])
    lack = [k for k, v in counts.items() if v == 0]
    tips: list[str] = []
    if lack:
        for k in lack:
            tips.append(f"{_OHAENG_EMOJI[k]} {k} 기운이 원국에 아예 없어요 — {_OHAENG_LACK_TIP[k]}")
    elif counts[weakest] < counts[strongest]:
        tips.append(f"{_OHAENG_EMOJI[weakest]} {weakest} 기운이 상대적으로 약해요 — {_OHAENG_LACK_TIP[weakest]}")
    if counts[strongest] >= 4 and counts[strongest] != counts[weakest]:
        tips.append(f"{_OHAENG_EMOJI[strongest]} {strongest} 기운이 강한 편이에요 — {_OHAENG_EXCESS_TIP[strongest]}")
    if not tips:
        tips.append("다섯 기운이 고르게 있어 특별히 보완할 기운은 없어요. 지금 페이스를 유지하면 됩니다.")
    return {"items": items, "tips": tips}


def _with_tone_labels(row: dict[str, Any]) -> dict[str, Any]:
    """날짜 판정이 붙인 이름·이모지를 그대로 쓰고, 없으면 3단계 이름을 붙인다."""
    tone = row["tone"]
    return {
        **row,
        "tone_emoji": row.get("tone_emoji") or _TONE_EMOJI.get(tone, "🌤️"),
        "tone_label": row.get("tone_label") or _TONE_LABEL.get(tone, "무난"),
    }


def add_purpose_ratings(days: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """날짜 줄마다 목적별 판정 `purposes`를 붙인다."""
    return [
        {
            **day,
            "purposes": {
                purpose.key: rate_purpose(
                    purpose,
                    day_score=day["score"],
                    stem_shipsin=str((day.get("stem_shipsin") or {}).get("hangul") or ""),
                    branch_shipsin=str((day.get("branch_shipsin") or {}).get("hangul") or ""),
                    branch_relation=day.get("branch_relation"),
                )
                for purpose in PURPOSES
            },
        }
        for day in days
    ]


def purpose_options() -> list[dict[str, str]]:
    return [{"key": p.key, "label": p.label, "description": p.description} for p in PURPOSES]


def build_week_fortune(days: list[dict[str, Any]]) -> dict[str, Any]:
    """이번 주(월~일) 하루하루의 행동 가이드와 주차 요약을 만든다."""
    out = []
    for d in days:
        tone = d["tone"]
        relation = d.get("branch_relation")
        stem = str((d.get("stem_shipsin") or {}).get("hangul") or "")
        branch = str((d.get("branch_shipsin") or {}).get("hangul") or "")
        plain_stem = SHIPSIN_PLAIN.get(stem, "흐름 조절")
        plain_branch = SHIPSIN_PLAIN.get(branch, plain_stem)
        focus = {
            "good": f"{plain_stem} 기운을 활용해 미뤄둔 일이나 중요한 협업을 먼저 진행하세요.",
            "neutral": f"평소 리듬을 유지하되 {plain_branch} 관련 일은 한 번 더 확인하세요.",
            "caution": f"{plain_branch} 관련 결정은 속도를 낮추고 기록·검토 후 진행하세요.",
        }[tone]
        if relation == "hap":
            focus = f"만남과 협업에 유리한 흐름입니다. {focus}"
        elif relation == "chung":
            focus = f"생각보다 움직이는 일이 생길 수 있습니다. {focus}"
        both = plain_stem if plain_stem == plain_branch else f"{plain_stem}·{plain_branch}"
        out.append(
            {
                **_with_tone_labels(d),
                "branch_text": _BRANCH_RELATION_TEXT.get(relation) if relation else None,
                "summary": {
                    "good": f"{both} 흐름이 맞아 실행하기 좋은 날",
                    "neutral": f"{plain_stem} 흐름 안에서 균형을 잡아야 하는 날",
                    "caution": f"{plain_branch}와 관련한 부담을 줄여야 하는 날",
                }[tone],
                "focus": focus,
            }
        )
    best = [d for d in out if d["tone"] == "good"]
    caution = [d for d in out if d["tone"] == "caution"]
    if best and caution:
        summary = (
            f"이번 주는 {best[0]['weekday']}요일에 먼저 실행하고, "
            f"{caution[0]['weekday']}요일에는 중요한 결정이나 큰 지출을 한 번 더 확인하세요."
        )
    elif best:
        summary = f"이번 주는 {best[0]['weekday']}요일을 시작점으로 잡으면 전체 흐름을 타기 좋습니다."
    elif caution:
        summary = f"이번 주는 {caution[0]['weekday']}요일의 변동을 염두에 두고 여유 시간을 확보하세요."
    else:
        summary = "이번 주는 큰 오르내림보다 꾸준히 하는 편이 유리합니다. 중요한 일은 평소 순서대로 진행하세요."
    return {
        "days": out,
        "summary": summary,
        "best_days": [f"{d['weekday']}({d['date'][5:]})" for d in best[:2]],
        "caution_days": [f"{d['weekday']}({d['date'][5:]})" for d in caution[:2]],
        "note": "월요일부터 일요일까지의 개인 일진을 행동 중심으로 풀었습니다. 실제 일정·건강 상태가 우선입니다.",
    }


def build_year_highlights(months: list[dict[str, Any]]) -> dict[str, list[int]]:
    """점수가 붙은 12개월에서 힘이 실리는 달과 조심할 달을 최대 3개씩 고른다.

    힘이 실리는 달은 「좋음」 이상이 먼저이고, 하나도 없으면 가장 높은 점수의 달이다.
    조심할 달은 「조심」 이하인 달만 — 없으면 비운다.
    """
    ranked = sorted(months, key=lambda m: (-m["score"], m["month"]))
    best = [m for m in ranked if m["score"] >= GOOD_MIN_SCORE]
    if not best and ranked:
        best = [m for m in ranked if m["score"] == ranked[0]["score"]]
    best_months = [m["month"] for m in best[:3]]
    caution = sorted(
        (
            m
            for m in months
            if m["score"] < CAUTION_BELOW_SCORE and m["month"] not in best_months
        ),
        key=lambda m: (m["score"], m["month"]),
    )
    return {"best_months": sorted(best_months), "caution_months": sorted(m["month"] for m in caution[:3])}


def build_office_fortune(*, stem_hangul: str, branch_hangul: str) -> dict[str, str]:
    """오늘의 오피스 운세 — 직장/동료 영역 십신을 재미있게 풀어 쓴 카드.

    사주 계산 자체는 하지 않고, 이미 계산된 오늘 일진의 십신을 받아
    work/colleague 영역에 매칭되는 십신을 고른 뒤 정적 템플릿에서
    골라 조합한다(LLM 미사용, 규칙 기반이라 오프라인에서도 항상 동작).
    """
    work_sp = _pick_shipsin(stem_hangul, branch_hangul, "work")
    colleague_sp = _pick_shipsin(stem_hangul, branch_hangul, "colleague")
    color_label, color_hex = _OFFICE_COLOR.get(work_sp, ("네이비 · 무난한 선택", "#2c5282"))
    return {
        "shipsin_work": work_sp,
        "shipsin_colleague": colleague_sp,
        "lucky_place": _OFFICE_PLACE.get(work_sp, "회의실"),
        "caution": _OFFICE_CAUTION.get(colleague_sp, "예상 못한 요청"),
        "prescription": _OFFICE_PRESCRIPTION.get(work_sp, "커피 한 잔의 여유"),
        "lucky_color": color_label,
        "lucky_color_hex": color_hex,
        "lucky_time": _OFFICE_TIME.get(work_sp, "오전 10–11시"),
    }


def _pick_shipsin(stem: str, branch: str, area: str) -> str:
    affinity = _AREA_AFFINITY.get(area, [])
    for name in affinity:
        if name == stem or name == branch:
            return name
    return stem or branch or "정관"


def _area_card(
    area_key: str, label: str, shipsin: str, period: str, period_name: str | None = None
) -> dict[str, str]:
    tone = period_name or _PERIOD_TONE.get(period, "")
    plain = SHIPSIN_PLAIN.get(shipsin, shipsin)
    summary, advice = _AREA_TEXT.get(
        (area_key, shipsin),
        (f"{label}에서 '{plain}' 느낌이 큽니다.", "무리하지 말고 페이스를 지키세요."),
    )
    # 전문 용어 반복을 줄이고, 시기만 짧게 붙인다.
    openers = _AREA_NARRATIVE_OPENERS.get(area_key, (tone,))
    if period_name:
        # 지금이 아닌 달·해에는 「지금은」「이번 …」으로 시작하지 않는다.
        openers = tuple(o for o in openers if not o.startswith(("지금", "이번"))) or openers
    seed = sum(ord(char) for char in f"{period}{area_key}{shipsin}")
    opener = openers[seed % len(openers)]
    if tone:
        summary = f"{opener} {tone}의 흐름 속에서 {summary}"
    else:
        summary = f"{opener} {summary}"
    context = _PERIOD_CONTEXT.get(period)
    if context:
        summary = f"{summary} {context}"
    return {
        "key": area_key,
        "label": label,
        "shipsin": shipsin,
        "shipsin_plain": plain,
        "summary": summary,
        "advice": advice,
    }


def build_area_fortune(
    *,
    period: str,
    stem_hangul: str,
    branch_hangul: str,
    period_name: str | None = None,
) -> list[dict[str, str]]:
    stem = (stem_hangul or "").strip()
    branch = (branch_hangul or "").strip()
    cards: list[dict[str, str]] = []
    for key, label in AREA_DEFS:
        if period in _SCORED_PERIODS and key != "overall":
            sp = area_driver(key, stem, branch) or "정관"
        else:
            sp = _pick_shipsin(stem, branch, key)
        cards.append(_area_card(key, label, sp, period, period_name))
    return cards


def build_life_fortune(
    *,
    day_master: str,
    day_desc: str,
    o_haeng: str,
    yin_yang: str,
    gyeokguk: str,
    yong: str,
    hee: str | None,
    strength: str,
    stem_shipsin: dict[str, dict[str, str]],
    branch_shipsin: dict[str, dict[str, str]],
    daewoon_entries: list[dict[str, Any]],
) -> dict[str, Any]:
    # 원국 대표 십신: 월주 우선, 없으면 연주
    month_stem = (stem_shipsin.get("month") or {}).get("hangul", "")
    month_branch = (branch_shipsin.get("month") or {}).get("hangul", "")
    year_stem = (stem_shipsin.get("year") or {}).get("hangul", "")
    year_branch = (branch_shipsin.get("year") or {}).get("hangul", "")
    stem = month_stem or year_stem
    branch = month_branch or year_branch

    areas = build_area_fortune(period="life", stem_hangul=stem, branch_hangul=branch)

    # 격국·용신 등 전문 용어는 intro에서 빼고, 쉬운 성향 설명만 남긴다.
    day_tip = (day_desc or "").strip()
    if len(day_tip) > 80:
        day_tip = day_tip[:77] + "…"
    intro = (
        f"당신의 기본 성향은 일간 {day_master}({o_haeng}·{yin_yang})입니다. "
        + (f"{day_tip} " if day_tip else "")
        + "아래는 인생 전체에서 자주 나타나는 경향을 쉽게 풀어 쓴 안내입니다."
    )

    daewoon_story: list[dict[str, Any]] = []
    for e in daewoon_entries[:10]:
        hangul = str(e.get("hangul") or "")
        age = e.get("start_age")
        offset = e.get("start_months_offset") or 0
        age_label = f"{age}세" + (f"+{offset}개월" if offset else "")
        # [기능 개선] 대운 간지의 실제 십신(saju_engine._gan_ji_shipsin)을 받아
        # 그 구간을 "종합" 영역 십신 텍스트(_AREA_TEXT)로 풀어준다 — 예전엔
        # "대운 갑자의 한글 앞글자 십신 추정은 불가"로 보고 모든 구간이 같은
        # 문장("용신을 살리고 속도를 조절")뿐이었는데, 실제로는 대운 간지도
        # 다른 간지들과 똑같이 ShipsinCalculator로 십신을 구할 수 있었다.
        dw_stem = str((e.get("stem_shipsin") or {}).get("hangul") or "")
        dw_branch = str((e.get("branch_shipsin") or {}).get("hangul") or "")
        sp = _pick_shipsin(dw_stem, dw_branch, "overall")
        summary, advice = _AREA_TEXT.get(
            ("overall", sp),
            (f"'{SHIPSIN_PLAIN.get(sp, sp)}' 느낌이 이어지는 시기입니다.", "큰 변화는 천천히, 기본기를 먼저 지키세요."),
        )
        # [기능 개선 - 근만 제안] 오늘/월/년운처럼 대운도 8개 영역(종합·건강·
        # 애정·가족·직장·동료·친구·금전)별로 펼쳐볼 수 있게 — 이미 이 구간의
        # 스템/브랜치 십신을 알고 있으니 build_area_fortune을 그대로 재사용.
        plain = SHIPSIN_PLAIN.get(sp, sp)
        daewoon_story.append(
            {
                "start_age": age,
                "start_months_offset": offset,
                "age_label": age_label,
                "hanja": e.get("hanja") or "",
                "hangul": hangul,
                "shipsin": sp,
                "shipsin_plain": plain,
                "summary": f"{age_label}부터는 '{plain}' 시기입니다. {summary}",
                "advice": advice,
                "areas": build_area_fortune(period="life", stem_hangul=dw_stem, branch_hangul=dw_branch),
                "insight": e.get("insight"),
            }
        )

    return {
        "intro": intro,
        "areas": areas,
        "daewoon_story": daewoon_story,
        "note": "평생 운세는 원국·대운 규칙 템플릿입니다. 참고용입니다.",
    }
