"""신살 — 검출 결과에 「왜 내게 해당하는지」 근거와 쉬운 설명을 붙인다.

라이브러리(korean-saju)의 검출을 쓰되, 아래 둘은 바로잡는다.
- 원진살·귀문관살: 라이브러리가 같은 글자 짝 표를 함께 써서 둘이 섞였다. 각자의 짝으로 다시 찾는다.
- 복신: 천을귀인을 그대로 복사한 것이라 같은 근거가 두 번 보여서 뺀다.
"""

from __future__ import annotations

from typing import Any

from korean_saju.saju import sinsal as S
from korean_saju.saju.ji_ji import JiJi
from korean_saju.saju.shipsin import Shipsin, ShipsinCalculator

from fortune_core.saju_fortune_text import SINSAL_INFO, SINSAL_NOTE

_LOC = S.SinsalLocation
_LOC_ORDER = [_LOC.YEAR_STEM, _LOC.MONTH_STEM, _LOC.DAY_STEM, _LOC.HOUR_STEM,
              _LOC.YEAR_BRANCH, _LOC.MONTH_BRANCH, _LOC.DAY_BRANCH, _LOC.HOUR_BRANCH]
# 화면에 보여 줄 위치 이름
_LOC_PLAIN = {
    "연간": "연주 위 글자(연간)", "연지": "연주 아래 글자(연지)",
    "월간": "월주 위 글자(월간)", "월지": "월주 아래 글자(월지)",
    "일간": "일주 위 글자(일간)", "일지": "일주 아래 글자(일지)",
    "시간": "시주 위 글자(시간)", "시지": "시주 아래 글자(시지)",
}
_PILLAR_OF = {"연": "year", "월": "month", "일": "day", "시": "hour"}

# 일간으로 정해지는 살 → 라이브러리의 글자표
_BY_DAY_STEM = {
    "천을귀인": S._CHEON_EUL_TARGETS, "문창귀인": S._MUN_CHANG_TARGETS, "암록": S._AM_ROK_TARGETS,
    "금여": S._GEUM_YEO_TARGETS, "천주귀인": S._CHEON_JU_TARGETS, "학당귀인": S._HAK_DANG_TARGETS,
    "문곡귀인": S._MUN_GOK_TARGETS, "태극귀인": S._TAE_GEUK_TARGETS, "양인살": S._YANG_IN_TARGETS,
    "홍염살": S._HONG_YEOM_TARGETS, "낙정관살": S._NAK_JEONG_TARGETS,
}
# 일주(태어난 날 두 글자)로 정해지는 살
_BY_DAY_PILLAR = {
    "백호대살": S._BAEKHO_PILLARS, "괴강살": S._GOEGANG_PILLARS, "고란살": S._GO_RAN_PILLARS,
}

_BRANCH = {  # 짝 글자 표기용
    "子": JiJi.JA, "丑": JiJi.CHUK, "寅": JiJi.IN, "卯": JiJi.MYO, "辰": JiJi.JIN, "巳": JiJi.SA,
    "午": JiJi.O, "未": JiJi.MI, "申": JiJi.SIN, "酉": JiJi.YU, "戌": JiJi.SUL, "亥": JiJi.HAE,
}
_WONJIN_PAIRS = [("子", "未"), ("丑", "午"), ("寅", "酉"), ("卯", "申"), ("辰", "亥"), ("巳", "戌")]
_GWIMUN_PAIRS = [("子", "酉"), ("丑", "午"), ("寅", "未"), ("卯", "申"), ("辰", "亥"), ("巳", "戌")]
_NET_PAIRS = [("戌", "亥"), ("辰", "巳")]


def _ch(x: Any) -> str:
    """글자 하나를 「축(丑)」 모양으로."""
    return f"{x.hangul}({x.hanja})"


def _chs(items: Any) -> str:
    return "·".join(_ch(i) for i in items)


def _stem_at(saju: Any, loc: Any) -> Any:
    p = {"연": saju.year_pillar, "월": saju.month_pillar, "일": saju.day_pillar, "시": saju.hour_pillar}[loc.label[0]]
    return None if p is None else p.cheon_gan


def _branch_at(saju: Any, loc: Any) -> Any:
    p = {"연": saju.year_pillar, "월": saju.month_pillar, "일": saju.day_pillar, "시": saju.hour_pillar}[loc.label[0]]
    return None if p is None else p.ji_ji


def _glyph_at(saju: Any, loc: Any) -> Any:
    return _stem_at(saju, loc) if loc.label.endswith("간") else _branch_at(saju, loc)


def _found(saju: Any, locs: list[Any]) -> str:
    return "내 사주 · " + " / ".join(f"{l.label} {_ch(_glyph_at(saju, l))}" for l in locs)


def _as_list(x: Any) -> list[Any]:
    return list(x) if isinstance(x, (tuple, list)) else [x]


def _branch_locs(saju: Any) -> list[tuple[Any, Any]]:
    """(위치, 지지) 목록. 시주를 모르면 빠진다."""
    out = [(_LOC.YEAR_BRANCH, saju.year_pillar.ji_ji), (_LOC.MONTH_BRANCH, saju.month_pillar.ji_ji),
           (_LOC.DAY_BRANCH, saju.day_pillar.ji_ji)]
    if saju.hour_pillar is not None:
        out.append((_LOC.HOUR_BRANCH, saju.hour_pillar.ji_ji))
    return out


def _pair_hits(saju: Any, pairs: list[tuple[str, str]]) -> list[tuple[Any, Any, list[Any]]]:
    """사주에 두 글자가 함께 있는 짝: (글자1, 글자2, 해당 위치들)."""
    here = _branch_locs(saju)
    hits = []
    for a, b in pairs:
        ja, jb = _BRANCH[a], _BRANCH[b]
        la = [loc for loc, j in here if j is ja]
        lb = [loc for loc, j in here if j is jb]
        if la and lb:
            hits.append((ja, jb, la + lb))
    return hits


def _explain(name: str, saju: Any, locs: list[Any]) -> list[str]:
    """이 살이 왜 해당하는지 세 줄 안팎의 근거."""
    stem = saju.day_stem
    day = saju.day_pillar
    month_b = saju.month_pillar.ji_ji
    year_b = saju.year_pillar.ji_ji
    found = _found(saju, locs)
    if name in _BY_DAY_STEM:
        targets = _as_list(_BY_DAY_STEM[name][stem])
        return [f"기준 · 태어난 날의 첫 글자(일간) {_ch(stem)}", f"{name}이 되는 아래 글자 · {_chs(targets)}", found]
    if name in _BY_DAY_PILLAR:
        return [f"기준 · 태어난 날의 두 글자(일주) {day.hangul}({day.hanja})",
                f"이 살이 되는 일주 · {'·'.join(_pillar_names(_BY_DAY_PILLAR[name]))}", "내 사주 · 일주가 여기에 들어 있어요"]
    if name == "탕화살":
        return [f"기준 · 태어난 날의 아래 글자(일지) {_ch(day.ji_ji)}", f"{name}이 되는 글자 · 인(寅)·오(午)·축(丑)", "내 사주 · 일지가 여기에 들어 있어요"]
    if name == "철사계":
        return [f"기준 · 태어난 날의 아래 글자(일지) {_ch(day.ji_ji)}", f"{name}이 되는 글자 · 사(巳)", "내 사주 · 일지가 여기에 들어 있어요"]
    if name == "효신살":
        return [f"기준 · 태어난 날의 아래 글자(일지) {_ch(day.ji_ji)} 속의 주된 기운",
                f"일간 {_ch(stem)}에게 이 기운이 ‘편인’(나를 돕는 남다른 기운)이면 해당",
                "내 사주 · 일지 속 기운이 편인이에요"]
    if name == "천의성":
        target = JiJi.by_index(month_b.index - 1 + 12)
        return [f"기준 · 태어난 달의 아래 글자(월지) {_ch(month_b)}", f"{name}이 되는 글자 · 월지 바로 앞 글자 {_ch(target)}", found]
    if name == "급각살":
        return [f"기준 · 태어난 달의 아래 글자(월지) {_ch(month_b)}", f"{name}이 되는 글자 · {_chs(S._geup_gak_targets_for(month_b))}", found]
    if name in ("상문살", "조객살"):
        target = JiJi.by_index(year_b.index + 2) if name == "상문살" else JiJi.by_index(year_b.index - 2 + 12)
        return [f"기준 · 태어난 해의 아래 글자(연지) {_ch(year_b)}", f"{name}이 되는 글자 · {_ch(target)}", found]
    if name in ("고신살", "과숙살"):
        target = S._go_sin_target_for(year_b) if name == "고신살" else S._gwa_suk_target_for(year_b)
        return [f"기준 · 태어난 해의 아래 글자(연지) {_ch(year_b)}", f"{name}이 되는 글자 · {_ch(target)}", found]
    if name in ("원진살", "귀문관살", "천라지망"):
        pairs = {"원진살": _WONJIN_PAIRS, "귀문관살": _GWIMUN_PAIRS, "천라지망": _NET_PAIRS}[name]
        hits = _pair_hits(saju, pairs)
        rule = "·".join(f"{_ch(_BRANCH[a])}와 {_ch(_BRANCH[b])}" for a, b in pairs) if name != "천라지망" else \
            f"{_ch(JiJi.SUL)}와 {_ch(JiJi.HAE)}, {_ch(JiJi.JIN)}와 {_ch(JiJi.SA)}"
        lines = [f"기준 · 사주의 아래 글자(지지)들 사이의 짝", f"{name}이 되는 짝 · {rule}"]
        for ja, jb, ls in hits:
            lines.append("내 사주 · " + f"{_ch(ja)}와 {_ch(jb)}가 함께 있어요 ({', '.join(l.label for l in ls)})")
        return lines
    if name == "격각살":
        hour_b = saju.hour_pillar.ji_ji
        return ["기준 · 태어난 날의 아래 글자(일지)와 태어난 시의 아래 글자(시지) 사이", f"{name}이 되는 짝 · 두 글자가 열두 글자 순서에서 두 칸 떨어진 사이",
                f"내 사주 · 일지 {_ch(day.ji_ji)}와 시지 {_ch(hour_b)}가 두 칸 떨어져 있어요"]
    if name == "현침살":
        return ["기준 · 바늘처럼 뾰족한 모양의 글자", "현침살이 되는 글자 · 갑(甲)·신(辛), 묘(卯)·신(申)", found]
    return [found]


def _pillar_names(hanjas: Any) -> list[str]:
    from korean_saju.saju.cheon_gan import CheonGan
    out = []
    for hj in sorted(hanjas):
        g = next(x for x in CheonGan if x.hanja == hj[0])
        j = _BRANCH[hj[1]]
        out.append(f"{g.hangul}{j.hangul}")
    return out


def _detections(saju: Any) -> list[tuple[Any, list[Any]]]:
    """(살, 위치들). 복신은 빼고 원진·귀문은 각자의 짝으로 다시 찾는다."""
    out: list[tuple[Any, list[Any]]] = []
    for det in S.SinsalCalculator.detect(saju):
        if det.sinsal in (S.Sinsal.BOK_SIN, S.Sinsal.WONJIN_SAL, S.Sinsal.GWIMUN_GWAN_SAL):
            continue
        out.append((det.sinsal, list(det.locations)))
    for sinsal, pairs in ((S.Sinsal.WONJIN_SAL, _WONJIN_PAIRS), (S.Sinsal.GWIMUN_GWAN_SAL, _GWIMUN_PAIRS)):
        locs = {l for _, _, ls in _pair_hits(saju, pairs) for l in ls}
        if locs:
            out.append((sinsal, [l for l in _LOC_ORDER if l in locs]))
    return out


def sinsal_rows(saju: Any, hour_unknown: bool) -> dict[str, Any]:
    rows = []
    for sinsal, locs in _detections(saju):
        name = sinsal.hangul
        tone, nick, tip = SINSAL_INFO[name]
        locs = [l for l in _LOC_ORDER if l in set(locs)]
        rows.append({
            "hanja": sinsal.hanja, "hangul": name, "tone": tone, "nick": nick,
            "desc": SINSAL_NOTE.get(name, ""), "tip": tip,
            "why": _explain(name, saju, locs),
            "locations": [l.label for l in locs],
            "spots": [{"pillar": _PILLAR_OF[l.label[0]], "part": "stem" if l.label.endswith("간") else "branch"} for l in locs],
        })
    order = {"help": 0, "both": 1, "care": 2}
    rows.sort(key=lambda r: order[r["tone"]])
    return {
        "items": rows,
        # 시주가 있어야 볼 수 있는 살. 시간을 모르면 확인하지 못했다고 알려 준다.
        "unchecked": ["격각살"] if hour_unknown else [],
    }


def _incoming(saju: Any, gan_ji: Any, label: str, natal: set[str], with_year_rules: bool) -> dict[str, Any]:
    """그해·그달의 아래 글자가 내 신살 글자와 맞는지. 내 사주에 없던 신살도 잠깐 들어올 수 있다."""
    branch = gan_ji.ji_ji
    stem = saju.day_stem
    year_b = saju.year_pillar.ji_ji
    cands: list[tuple[str, list[Any]]] = []
    for name, table in _BY_DAY_STEM.items():
        if stem in table:
            cands.append((name, _as_list(table[stem])))
    if with_year_rules:
        cands += [("상문살", [JiJi.by_index(year_b.index + 2)]), ("조객살", [JiJi.by_index(year_b.index - 2 + 12)]),
                  ("고신살", [S._go_sin_target_for(year_b)]), ("과숙살", [S._gwa_suk_target_for(year_b)])]
    items = []
    for name, targets in cands:
        if branch in targets:
            tone, nick, tip = SINSAL_INFO[name]
            items.append({
                "hangul": name, "tone": tone, "nick": nick, "tip": tip, "natal": name in natal,
                "line": f"{label}의 아래 글자 {_ch(branch)} · {name}이 되는 글자 {_chs(targets)} 중 하나예요",
            })
    order = {"help": 0, "both": 1, "care": 2}
    items.sort(key=lambda r: order[r["tone"]])
    return {"label": f"{label} {gan_ji.hangul}({gan_ji.hanja})", "items": items}


def sinsal_now(saju: Any, year_gj: Any, year: int, month_gj: Any, month: int, natal_names: set[str]) -> dict[str, Any]:
    return {
        "year": _incoming(saju, year_gj, f"{year}년", natal_names, True),
        "month": _incoming(saju, month_gj, f"{month}월", natal_names, False),
    }


def sinsal_dictionary() -> list[dict[str, str]]:
    """내게 없어도 볼 수 있는 신살 이름 사전."""
    out = []
    for sinsal in S.Sinsal:
        if sinsal is S.Sinsal.BOK_SIN:
            continue
        tone, nick, _ = SINSAL_INFO[sinsal.hangul]
        out.append({"hangul": sinsal.hangul, "hanja": sinsal.hanja, "tone": tone, "nick": nick, "desc": SINSAL_NOTE[sinsal.hangul]})
    order = {"help": 0, "both": 1, "care": 2}
    out.sort(key=lambda r: order[r["tone"]])
    return out
