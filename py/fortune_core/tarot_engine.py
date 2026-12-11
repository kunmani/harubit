"""타로 메이저 아르카나 — LLM 없이 규칙 기반 뽑기 (재미 코너)."""

from __future__ import annotations

import random
from typing import Any

# (한글명, 키워드, 정위치 한줄, 정위치 조언, 역위치 한줄, 역위치 조언)
_MAJOR: list[tuple[str, str, str, str, str, str]] = [
    ("바보", "시작", "새로운 출발이 열려 있습니다.", "가벼운 마음으로 첫걸음을 해보세요.", "준비가 부족한 출발일 수 있습니다.", "한 번만 더 점검한 뒤 움직이세요."),
    ("마법사", "실행", "지금 가진 걸로 충분히 해낼 수 있습니다.", "계획을 행동으로 옮기세요.", "말만 많고 실행이 약할 수 있습니다.", "작은 것부터 끝마치세요."),
    ("여사제", "직감", "겉보다 속마음이 중요한 때입니다.", "조용히 생각해 볼 시간을 가지세요.", "정보를 너무 감추고 있을 수 있습니다.", "필요한 말은 짧게라도 전하세요."),
    ("여황제", "돌봄", "돌보고 키우는 일이 잘 풀립니다.", "사람·환경을 따뜻하게 챙기세요.", "과한 간섭이 될 수 있습니다.", "상대의 속도도 존중하세요."),
    ("황제", "질서", "규칙과 책임을 지키면 이득입니다.", "일정·역할을 명확히 하세요.", "고집이 세질 수 있습니다.", "유연함도 리더십입니다."),
    ("교황", "조언", "믿을 만한 조언·교육이 도움이 됩니다.", "선배·가이드를 활용하세요.", "남의 말만 따르기 쉽습니다.", "내 판단도 함께 세우세요."),
    ("연인", "선택", "마음과 가치가 맞는 선택이 중요합니다.", "둘 중 하나를 분명히 정하세요.", "우유부단해질 수 있습니다.", "미루기보다 작은 결정을 하세요."),
    ("전차", "추진", "집중하면 앞으로 나갈 힘이 있습니다.", "목표 하나만 잡고 달리세요.", "방향이 흔들릴 수 있습니다.", "속력보다 방향을 먼저 잡으세요."),
    ("힘", "차분", "부드럽게 설득하는 힘이 셉니다.", "화를 내기보다 인내로 다루세요.", "자신감이 흔들릴 수 있습니다.", "작은 성공으로 기운을 회복하세요."),
    ("은둔자", "휴식", "혼자만의 정리가 필요한 때입니다.", "잠깐 거리를 두고 생각해 보세요.", "고립이 길어질 수 있습니다.", "믿을 사람에게 연락해 보세요."),
    ("운명의 수레바퀴", "변화", "상황이 바뀌는 흐름입니다.", "변화에 맞춰 계획을 조정하세요.", "뜻밖의 지연이 있을 수 있습니다.", "통제보다 대응에 힘을 쓰세요."),
    ("정의", "균형", "공정함·사실 확인이 핵심입니다.", "감정 대신 근거로 판단하세요.", "편견이 개입할 수 있습니다.", "한 번 더 양쪽 이야기를 들으세요."),
    ("매달린 사람", "관점", "잠깐 멈추고 다른 각도에서 보세요.", "서두르지 않는 선택이 답일 수 있습니다.", "무기력해지기 쉽습니다.", "할 수 있는 작은 일부터 하세요."),
    ("죽음", "정리", "끝을 내고 비우는 시기입니다.", "필요 없는 습관·일을 정리하세요.", "변화에 대한 두려움이 큽니다.", "전부 버릴 필요는 없습니다. 하나씩."),
    ("절제", "조화", "섞고 맞추면 결과가 좋아집니다.", "극단을 피하고 중간을 찾으세요.", "불균형·과함이 생기기 쉽습니다.", "일과 휴식 비율을 조정하세요."),
    ("악마", "집착", "묶여 있는 습관·관계를 돌아볼 때입니다.", "해로운 패턴을 끊을 용기를 내세요.", "유혹·중독성 소비에 주의하세요.", "한도를 미리 정해 두세요."),
    ("탑", "충격", "갑작스러운 변화가 올 수 있습니다.", "흔들려도 본질만 지키면 됩니다.", "불안이 커질 수 있습니다.", "안전망(사람·저축)을 확인하세요."),
    ("별", "희망", "회복과 희망이 보이는 흐름입니다.", "작은 목표부터 다시 그려보세요.", "회의감이 들 수 있습니다.", "스스로를 너무 몰아세우지 마세요."),
    ("달", "혼란", "확실하지 않은 정보가 많습니다.", "감만 믿지 말고 사실을 확인하세요.", "오해·착각이 생기기 쉽습니다.", "중요한 말은 글로 남겨 두세요."),
    ("태양", "활력", "밝고 자신감 있는 흐름입니다.", "성과를 드러내고 축하하세요.", "과신이 실수로 이어질 수 있습니다.", "기본 점검은 잊지 마세요."),
    ("심판", "전환", "다시 시작할 신호가 옵니다.", "미뤄 둔 결정을 마무리하세요.", "자기비판이 과할 수 있습니다.", "실수에서 배운 점만 남기세요."),
    ("세계", "완성", "한 사이클이 마무리되는 느낌입니다.", "결과를 정리하고 다음을 여세요.", "끝이 안 보이는 답답함이 있을 수 있습니다.", "범위를 줄여 완주에 집중하세요."),
]

_SPREAD_POSITIONS: dict[int, list[str]] = {
    1: ["오늘의 메시지"],
    3: ["과거", "현재", "미래"],
}

_SPREAD_LABELS: dict[int, str] = {
    1: "오늘의 1장",
    3: "과거·현재·미래 (3장)",
}

# 상황별 톤 — summary/advice를 문맥에 맞게 감싼다 (LLM 없음)
# (상황 표기, summary 앞에 붙일 말, advice 앞에 붙일 말)
_TOPIC_TONES: dict[str, tuple[str, str, str]] = {
    "오늘 하루": ("오늘 하루", "오늘 하루는 ", "오늘은 "),
    "오늘의 운세": ("오늘 하루", "오늘 하루는 ", "오늘은 "),
    "연애·애정": ("연애·애정", "마음과 관계에서는 ", "상대와의 호흡을 살피며 "),
    "직장": ("직장", "직장·업무에서는 ", "일정과 협업을 기준으로 "),
    "직업·진로": ("직업·진로", "진로·역할에서는 ", "다음 한 걸음을 고를 때 "),
    "금전": ("금전", "돈·지출에서는 ", "숫자와 한도를 확인하며 "),
    "인간관계": ("인간관계", "사람과의 관계에서는 ", "말과 거리를 조절하며 "),
    "건강": ("건강", "몸과 리듬에서는 ", "무리보다 회복을 우선하며 "),
    "학업·시험": ("학업·시험", "공부·시험에서는 ", "범위를 줄여 집중하며 "),
    "선택·결정": ("선택·결정", "갈림길에서는 ", "선택지를 명확히 두고 "),
}

_TOPIC_ALIASES: dict[str, str] = {
    "연애": "연애·애정",
    "애정": "연애·애정",
    "직업": "직업·진로",
    "진로": "직업·진로",
    "학업": "학업·시험",
    "시험": "학업·시험",
    "선택": "선택·결정",
    "결정": "선택·결정",
    "today": "오늘 하루",
    "오늘의 운세": "오늘 하루",
}


def normalize_spread_count(count: int | None) -> int:
    """허용 스프레드: 1 / 3. 기본·애매한 값(구 6장 포함)은 3."""
    try:
        n = int(count or 3)
    except (TypeError, ValueError):
        return 3
    if n <= 1:
        return 1
    return 3


def normalize_topic(question: str | None) -> str:
    raw = (question or "").strip()[:120]
    if not raw:
        return "오늘 하루"
    if raw in _TOPIC_ALIASES:
        return _TOPIC_ALIASES[raw]
    if raw in _TOPIC_TONES:
        label, _, _ = _TOPIC_TONES[raw]
        return label
    for key, canon in _TOPIC_ALIASES.items():
        if key in raw:
            return canon
    for label in _TOPIC_TONES:
        if label in raw or raw in label:
            canon, _, _ = _TOPIC_TONES[label]
            return canon
    return "오늘 하루"


def _apply_topic_tone(topic: str, summary: str, advice: str) -> tuple[str, str]:
    tone = _TOPIC_TONES.get(topic) or _TOPIC_TONES["오늘 하루"]
    _label, sum_prefix, adv_prefix = tone
    s = summary if summary.startswith(sum_prefix.strip()) else f"{sum_prefix}{summary}"
    a = advice if advice.startswith(adv_prefix.strip()) else f"{adv_prefix}{advice}"
    return s, a


def _build_summary_line(topic: str, cards: list[dict[str, Any]]) -> str:
    if not cards:
        return f"{topic}: 카드를 뽑아 보세요."
    if len(cards) == 1:
        c = cards[0]
        return f"{topic} · {c['name']}({c['orientation']}): {c['summary']}"
    parts = [f"{c['position']}「{c['keyword']}」" for c in cards]
    focus = cards[1] if len(cards) > 1 else cards[0]
    return f"{topic}: {' → '.join(parts)}. 핵심은 {focus['advice']}"


def draw_cards(count: int = 3, question: str | None = None) -> dict[str, Any]:
    n = normalize_spread_count(count)
    topic = normalize_topic(question)
    positions = _SPREAD_POSITIONS[n]
    idxs = list(range(len(_MAJOR)))
    random.shuffle(idxs)
    cards: list[dict[str, Any]] = []
    for i, card_idx in enumerate(idxs[:n]):
        name, keyword, up_s, up_a, rev_s, rev_a = _MAJOR[card_idx]
        reversed_ = bool(random.getrandbits(1))
        summary = rev_s if reversed_ else up_s
        advice = rev_a if reversed_ else up_a
        summary, advice = _apply_topic_tone(topic, summary, advice)
        cards.append(
            {
                "id": card_idx,
                "name": name,
                "keyword": keyword,
                "reversed": reversed_,
                "orientation": "역위치" if reversed_ else "정위치",
                "position": positions[i],
                "summary": summary,
                "advice": advice,
            }
        )
    summary_line = _build_summary_line(topic, cards)
    return {
        "engine": "workmate-tarot",
        "count": len(cards),
        "spread": n,
        "spread_label": _SPREAD_LABELS[n],
        "topic": topic,
        "question": topic,
        "summary_line": summary_line,
        "cards": cards,
        "note": "재미용 안내입니다. 점술·투자·건강 결정은 전문가와 상담하세요.",
    }
