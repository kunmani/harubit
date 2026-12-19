"""엔진(korean_saju)의 판단 가운데 앱에서 고쳐 쓰는 것 — 합화격(전왕) 조건과 강약 표시.

2026-12-19 감수 40건에서 확인한 내용이다.
"""

from __future__ import annotations

from typing import Any

from korean_saju import SajuAnalysis

_ORDER = "목화토금수"  # 앞 기운이 다음 기운을 낳는다.
_HWAGI = {"HWA_GI_GAP_GI_TO": "토", "HWA_GI_EUL_GYEONG_GEUM": "금", "HWA_GI_BYEONG_SIN_SU": "수",
          "HWA_GI_JEONG_IM_MOK": "목", "HWA_GI_MU_GYE_HWA": "화"}
_PARTNER = {"갑": "기", "기": "갑", "을": "경", "경": "을", "병": "신", "신": "병",
            "정": "임", "임": "정", "무": "계", "계": "무"}
_BROAD = {"극신강": "강", "신강": "강", "중화": "중", "신약": "약", "극신약": "약"}


def _keeps_own_nature(saju: Any, core: str) -> bool:
    """합해서 다른 기운(core)으로 바뀌어야 할 글자에 뿌리나 돕는 글자가 있으면 바뀌지 않은 것으로 본다."""
    pillars = [p for p in (saju.year_pillar, saju.month_pillar, saju.day_pillar, saju.hour_pillar) if p is not None]
    day = saju.day_pillar.cheon_gan
    partner = _PARTNER[day.hangul]
    pair = [day] + [p.cheon_gan for p in pillars if p.cheon_gan.hangul == partner][:1]
    for stem in pair:
        own = str(stem.o_haeng.hangul)
        if own == core:
            continue
        mother = _ORDER[(_ORDER.index(own) - 1) % 5]
        for p in pillars:
            # 지장간의 뿌리(통근) 또는 지지의 본기가 낳아 주는 기운(인성)
            if any(str(j.stem.o_haeng.hangul) == own for j in p.ji_ji.ji_jang_gan):
                return True
            if str(p.ji_ji.o_haeng.hangul) == mother:
                return True
        # 다른 천간의 같은 기운(비겁). 합하는 두 글자 자신은 뺀다.
        if any(str(p.cheon_gan.o_haeng.hangul) == own and p is not pillars[2]
               and p.cheon_gan.hangul not in (stem.hangul, partner) for p in pillars):
            return True
    return False


class AppAnalysis(SajuAnalysis):
    @property
    def oegyeok(self) -> list[Any]:
        return [r for r in super().oegyeok
                if not (r.type.name in _HWAGI and _keeps_own_nature(self.saju, _HWAGI[r.type.name]))]


def strength_level(yongsin: Any) -> str:
    """화면에 보여 줄 강약 — 용신을 정할 때 쓴 판단(억부)을 따른다.

    점수식과 방향이 같으면 점수식의 더 자세한 말(극신강·극신약)을 쓴다.
    """
    scored = str(yongsin.ilgan_strength.level.hangul)
    used = str(yongsin.eokbu.level.hangul)
    return scored if _BROAD[scored] == _BROAD[used] else used
