"""사주 운세 — 일간 풀이·기둥 설명·LLM 입력 만들기. saju_fortune.py에서 분리."""

from __future__ import annotations

import re

from typing import Any

from fortune_core.saju_fortune_text import (
    STAGE_NOTE,
    _ELEMENT_PLAIN,
    _GYEOKGUK_PLAIN,
    _PILLAR_PLACES,
    _SHIPSIN_NOTE,
    _STRENGTH_PLAIN,
    _YONG_ROLE,
)
from fortune_core.saju_rating import element_relation


def _climate_reason(reason: str) -> str | None:
    """태어난 때의 덥고 추움 때문에 용신을 고른 경우의 설명. 해당하지 않으면 None."""
    if "난조" in reason:
        cause = "여름에 태어나" if "하월생" in reason else "뜨겁고 마른 글자가 많아"
        return f"{cause} 원국이 덥고 메마른 편이라, 식혀 주는 기운을 먼저 봐요."
    if "한습" in reason:
        cause = "겨울에 태어나" if "동월생" in reason else "차갑고 습한 글자가 많아"
        return f"{cause} 원국이 차고 습한 편이라, 데워 주는 기운을 먼저 봐요."
    return None


def _yong_reason(method: str, reason: str, yong: str, me: str) -> str:
    if method == "전왕":
        return "원국의 기운이 한쪽으로 크게 몰린 특별한 모양이라, 거스르기보다 그 흐름을 따르는 기운을 봐요."
    if method == "조후":
        climate = _climate_reason(reason)
        if climate:
            return climate
    return _YONG_ROLE.get(element_relation(yong, me) or "", "원국의 균형을 맞추는 기운으로 봐요.")


def _ieyo(word: str) -> str:
    """이름 뒤에 붙는 「이에요/예요」. 끝의 괄호 설명은 빼고 받침을 본다."""
    last = re.sub(r"\([^()]*\)$", "", word).strip()[-1:]
    return "예요" if "가" <= last <= "힣" and (ord(last) - 0xAC00) % 28 == 0 else "이에요"


def build_day_master_reading(
    *,
    name: str,
    element: str,
    yin_yang: str,
    description: str,
    gyeokguk: str,
    strength: str,
    yong: str,
    hee: str | None,
    method: str,
    reason: str,
) -> str:
    """일간·격국·강약·용신을 쉬운 말로. 줄바꿈 하나가 문단 하나다."""
    element_text = _ELEMENT_PLAIN.get(element, element)
    paragraphs = [f"나를 뜻하는 글자(일간)는 {name}{_ieyo(name)}. {element_text} 기운이고 {yin_yang}의 성질이에요."]
    paragraphs.append(f"성향: {description}" if description else "일간은 타고난 성향의 뼈대로 봐요.")
    if gyeokguk:
        meaning = _GYEOKGUK_PLAIN.get(gyeokguk, "")
        paragraphs.append(f"타고난 짜임새(격국)는 {gyeokguk}{_ieyo(gyeokguk)}. {meaning}".strip())
    plain_strength = _STRENGTH_PLAIN.get(strength)
    if plain_strength:
        paragraphs.append(
            f"내 기운의 세기는 {plain_strength}({strength}){_ieyo(plain_strength)}. "
            "강하고 약한 것은 좋고 나쁨이 아니라 성향의 차이예요."
        )
    need = (
        f"균형에 가장 필요한 기운(용신)은 {_ELEMENT_PLAIN.get(yong, yong)}{_ieyo(_ELEMENT_PLAIN.get(yong, yong))}. "
        f"{_yong_reason(method, reason, yong, element)}"
    )
    if hee:
        need += f" 이를 돕는 기운(희신)은 {_ELEMENT_PLAIN.get(hee, hee)}{_ieyo(_ELEMENT_PLAIN.get(hee, hee))}."
    paragraphs.append(need)
    return "\n".join(paragraphs)


def build_pillar_notes(
    *,
    stem_shipsin: dict[str, dict[str, str]],
    branch_shipsin: dict[str, dict[str, str]],
    stages: dict[str, dict[str, str]],
    hour_unknown: bool,
) -> list[dict[str, Any]]:
    """기둥마다 {title, meaning, items:[{label, term, text}]}. 모르는 시주는 풀이하지 않는다."""
    notes: list[dict[str, Any]] = []
    for key, title, meaning in _PILLAR_PLACES:
        items: list[dict[str, str]] = []
        if key == "hour" and hour_unknown:
            notes.append(
                {"title": title, "meaning": meaning, "items": items, "note": "태어난 시각을 몰라 풀이하지 않아요."}
            )
            continue
        if key == "day":
            items.append({"label": "겉(천간)", "term": "일간", "text": "나 자신이에요. 위 「타고난 나」에서 설명했어요."})
        for label, table, texts in (
            ("겉(천간)", stem_shipsin, _SHIPSIN_NOTE),
            ("바탕(지지)", branch_shipsin, _SHIPSIN_NOTE),
            ("기운의 단계(운성)", stages, STAGE_NOTE),
        ):
            term = str((table.get(key) or {}).get("hangul") or "")
            if term in texts:
                items.append({"label": label, "term": term, "text": texts[term]})
        notes.append({"title": title, "meaning": meaning, "items": items, "note": ""})
    return notes


def build_llm_facts(chart: dict[str, Any], period: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """LLM에 보낼 (사실, 영역 요약). 외부 서버일 수 있으므로 개인을 알 수 있는 값은 넣지 않는다.

    생년월일·시각·음력·성별·출생지·나이, 그리고 생년월일을 되짚을 수 있는 원국 네 기둥과
    대운 간지는 빼고, 일간과 조회 기간의 풀이만 담는다.
    """
    master = chart.get("day_master") or {}
    facts: dict[str, Any] = {
        "일간": {
            "이름": master.get("hangul"),
            "오행": (master.get("o_haeng") or {}).get("hangul"),
            "음양": master.get("yin_yang"),
            "성향": master.get("desc"),
        }
    }
    if period == "life":
        block = chart.get("life_un") or {}
        facts["격국"] = ((chart.get("gyeokguk") or {}).get("name") or {}).get("hangul")
        facts["용신"] = ((chart.get("yongsin") or {}).get("yong") or {}).get("hangul")
        facts["대운 흐름"] = [
            {"순서": index, "성격": item.get("shipsin_plain"), "조언": item.get("advice")}
            for index, item in enumerate((block.get("daewoon_story") or [])[:6], start=1)
        ]
    else:
        block = chart.get({"today": "today_un", "month": "month_un", "year": "year_un"}[period]) or {}
        advanced = block.get("advanced") or {}
        facts["조회 기간"] = {
            "간지": block.get("hangul"),
            "천간 십신": (block.get("stem_shipsin") or {}).get("hangul"),
            "지지 십신": (block.get("branch_shipsin") or {}).get("hangul"),
            "점수": advanced.get("score"),
            "구간": advanced.get("level"),
            "요약": advanced.get("summary"),
        }
    return facts, block.get("areas") or []


def build_llm_prompt(
    *,
    period_label: str,
    facts: dict[str, Any],
    areas: list[dict[str, str]],
) -> str:
    lines = [
        "당신은 한국 명리(사주) 참고 해설가예요. 점술을 단정하지 말고, 아래 사실만 바탕으로 "
        f"{period_label} 운세를 영역별로 친절히 풀어 주세요.",
        "금지: 공포 조성, 절대적 예언, 의료·법률·투자 확정 조언.",
        "형식: 종합/건강/애정/가족/직장/동료/친구/금전 각각 2~3문장. 마지막에 한줄 주의.",
        "",
        "[사실 데이터]",
        str(facts),
        "",
        "[규칙 기반 영역 요약]",
    ]
    for a in areas:
        lines.append(f"- {a.get('label')}: {a.get('shipsin')} / {a.get('summary')} / {a.get('advice')}")
    return "\n".join(lines)
