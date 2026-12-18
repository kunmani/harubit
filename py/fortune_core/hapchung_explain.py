"""합·충·형·파·해 — 검출 결과에 「어느 글자끼리 그런지」와 쉬운 뜻, 그렇게 보는 규칙을 붙인다."""

from __future__ import annotations

from typing import Any

from korean_saju.saju.hapchung import HapChungAnalyzer

# 종류 → (성격, 한마디, 규칙, 뜻, 쓰는 법). 성격: help(어울림) / both(변화) / care(살핌)
REL_INFO: dict[str, tuple[str, str, str, str, str]] = {
    "천간합": ("help", "겉으로 드러나는 기운이 손을 잡아요",
             "위 글자(천간) 두 개가 정해진 짝이에요 (갑·기, 을·경, 병·신, 정·임, 무·계)",
             "마음이 끌리고 서로 잘 어울리는 기운이에요. 사람이나 일에 정이 붙기 쉽다고 봅니다.",
             "끌리는 쪽과 힘을 합쳐 보세요. 다만 너무 한쪽에 기대지는 않게 균형을 잡으면 좋아요."),
    "육합": ("help", "짝처럼 잘 맞는 사이",
           "아래 글자(지지) 두 개가 정해진 짝이에요 (자·축, 인·해, 묘·술, 진·유, 사·신, 오·미)",
           "서로 끌려 편안하게 어울리는 기운이에요. 마음이 통하는 인연이 생기기 쉽다고 봅니다.",
           "마음이 맞는 사람과의 자리를 아끼면 힘이 돼요."),
    "삼합": ("help", "셋이 힘을 모으는 팀",
           "아래 글자(지지) 세 개가 한 팀이에요 (신·자·진, 해·묘·미, 인·오·술, 사·유·축)",
           "세 글자가 모여 한 가지 기운을 크게 키운다고 봅니다. 그 기운이 내 사주에서 도드라져요.",
           "커진 기운을 좋은 방향으로 쓰도록 의식해 보세요."),
    "반합": ("help", "팀의 절반이 모인 상태",
           "한 팀인 세 글자 중 두 글자만 있어요 (신·자·진, 해·묘·미, 인·오·술, 사·유·축)",
           "뜻이 절반쯤 모인 모습이에요. 나머지 한 글자가 들어오는 해나 달에 힘이 살아난다고 봅니다.",
           "서두르지 않고 때를 기다리며 준비해 두면 좋아요."),
    "충": ("both", "마주 보며 부딪히는 사이",
          "열두 글자에서 정반대 자리에 있는 짝이에요 (자·오, 축·미, 인·신, 묘·유, 진·술, 사·해)",
          "움직임과 변화가 생기기 쉬운 기운이에요. 이사·이직·관계의 변화로 나타나기 쉽다고 봅니다.",
          "변화가 생겨도 놀라지 말고, 큰 결정은 한 박자 천천히 하세요."),
    "형": ("care", "서로 얽혀 맞춰 가는 사이",
          "서로 얽힌다고 보는 글자들이에요 (인·사·신, 축·술·미, 자·묘, 또는 같은 글자가 둘)",
          "조율이 필요한 기운이에요. 가까운 사이에서 작은 마찰이 생기기 쉽다고 봅니다.",
          "서로 다른 점을 인정하고 대화로 맞추면 오히려 단단해져요."),
    "파": ("care", "계획이 살짝 어긋나기 쉬운 사이",
          "서로 흩어지게 한다고 보는 짝이에요 (자·유, 축·진, 인·해, 묘·오, 사·신, 미·술)",
          "하던 일이 조금씩 어긋나기 쉬운 기운이에요.",
          "중요한 일은 마무리 전에 한 번 더 점검해 보세요."),
    "해": ("care", "서운함이 쌓이기 쉬운 사이",
          "서로 해친다고 보는 짝이에요 (자·미, 축·오, 인·사, 묘·진, 신·해, 유·술)",
          "가까운 사이에서 서운함이 생기기 쉬운 기운이에요.",
          "속상한 말은 쌓아 두지 말고 그날 짧게라도 풀어 보세요."),
}
_POS = {"연": "year", "월": "month", "일": "day", "시": "hour"}


def _find(saju: Any, ch: str, stem: bool) -> list[tuple[str, str]]:
    """그 글자가 내 사주 어느 자리에 있는지: [(위치 이름, 글자 표기)]"""
    out = []
    for label, pil in (("연", saju.year_pillar), ("월", saju.month_pillar), ("일", saju.day_pillar), ("시", saju.hour_pillar)):
        if pil is None:
            continue
        g = pil.cheon_gan if stem else pil.ji_ji
        if g.hanja == ch:
            out.append((label + ("간" if stem else "지"), f"{g.hangul}({g.hanja})"))
    return out


def relation_rows(saju: Any) -> list[dict[str, Any]]:
    raw: list[tuple[str, str, str]] = []  # (종류, 한자 글자들, 합화 오행)
    for h in HapChungAnalyzer.detect_hap(saju):
        hwa = getattr(h.hwa_o_haeng, "hangul", "") if h.hwa_o_haeng else ""
        hwa_h = getattr(h.hwa_o_haeng, "hanja", "") if h.hwa_o_haeng else ""
        raw.append((h.kind.hangul, h.members, f"{hwa}({hwa_h})" if hwa else ""))
    for c in HapChungAnalyzer.detect_chung_hyung(saju):
        raw.append((c.kind.hangul, c.members, ""))
    rows = []
    for kind, members, hwa in raw:
        tone, nick, rule, meaning, tip = REL_INFO[kind]
        stem = kind == "천간합"
        spots: list[tuple[str, str]] = []
        for ch in dict.fromkeys(members):
            spots += _find(saju, ch, stem)
        where = " · ".join(f"{pos} {txt}" for pos, txt in spots)
        why = ["기준 · " + rule, "내 사주 · " + where]
        if hwa:
            why.append(f"합쳐지면 · {hwa} 기운으로 바뀐다고 봐요")
        rows.append({"kind": kind, "tone": tone, "nick": nick, "meaning": meaning, "tip": tip, "why": why,
                     "where": where})
    order = {"help": 0, "both": 1, "care": 2}
    rows.sort(key=lambda r: order[r["tone"]])
    return rows
