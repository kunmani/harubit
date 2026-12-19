"""사주 계산 — 기둥·십신·오행 값을 화면용 사전으로 바꾸는 도우미. saju_engine.py에서 분리."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Any

from fortune_core.solar_terms_data import FIRST_YEAR, MINUTES
from fortune_core.saju_fortune import SHIPSIN_MEANING, STAGE_NOTE, build_area_fortune
from fortune_core.saju_rating import (
    OTHER_CHUNG_EFFECT,
    OTHER_HAP_EFFECT,
    SAMHAP_EFFECT,
    element_relation,
    factor,
    rate_ganji,
)

try:
    from korean_saju import (
        MonthPillar,
        Saju,
        ShipsinCalculator,
        YearPillar,
        load_bundled_data,
    )
except ImportError as e:  # pragma: no cover
    raise ImportError(
        "korean_saju 패키지가 필요해요. pip install korean-saju 후 API를 재빌드하세요."
    ) from e


# 절기 시각은 엔진의 자료(천문연구원 2000~2027년 + 간이 계산) 대신 앱의 정밀 표(1900~2052년)를 쓴다.
# 엔진 자료는 2000년 전을 간이 계산해 최대 14분쯤 어긋나고, 천문연구원 값에도 틀린 것이 있다.
_TERM_NAMES = ("소한 대한 입춘 우수 경칩 춘분 청명 곡우 입하 소만 망종 하지 "
               "소서 대서 입추 처서 백로 추분 한로 상강 입동 소설 대설 동지").split()


@lru_cache(maxsize=1)
def _bundled():
    lunar, source = load_bundled_data()
    epoch = datetime(1900, 1, 1, tzinfo=timezone.utc)
    model = type(source._kasi.terms[0])
    terms = [
        model(year=FIRST_YEAR + row, name=name, datetime=epoch + timedelta(minutes=int(value)))
        for row, line in enumerate(MINUTES.split("\n")[:-1])
        for name, value in zip(_TERM_NAMES, line.split())
    ]
    return lunar, type(source)(type(source._kasi)(terms))


def term_day_notice(terms: Any, birth: datetime, hour_unknown: bool, traditional_hour: bool) -> str | None:
    """태어난 때가 정확하지 않은데 마침 월(입춘이면 해도)이 바뀌는 날·시간대면 알려 준다."""
    if not (hour_unknown or traditional_hour):
        return None
    for t in terms.terms_for_year(birth.year):
        if t.type.hangul != "절":
            continue
        at = (t.datetime + timedelta(hours=9)).replace(tzinfo=None)
        # 옛 시각(자시~해시)은 고른 시각 앞뒤 한 시간이 그 범위다.
        if hour_unknown and at.date() == birth.date():
            return f"태어난 날은 절기({t.name})가 바뀌는 날이에요. 태어난 시간에 따라 사주가 달라질 수 있으니, 시간을 알면 넣어 주세요."
        if not hour_unknown and abs(at - birth) <= timedelta(hours=1):
            return f"고른 시간대에 절기({t.name})가 바뀌어요. 정확한 시각에 따라 사주가 달라질 수 있으니, 알면 시·분으로 넣어 주세요."
    return None


def _enum_label(obj: Any) -> dict[str, str]:
    """korean-saju enum/value → {hanja, hangul, name}."""
    if obj is None:
        return {"hanja": "", "hangul": "", "name": ""}
    hanja = getattr(obj, "hanja", None) or ""
    hangul = getattr(obj, "hangul", None) or ""
    name = getattr(obj, "name", None) or ""
    # tuple-value enums: value = (hanja, hangul, ...)
    val = getattr(obj, "value", None)
    if isinstance(val, tuple) and len(val) >= 2:
        if not hanja:
            hanja = str(val[0])
        if not hangul:
            hangul = str(val[1])
    return {"hanja": str(hanja), "hangul": str(hangul), "name": str(name)}


def _ohaeng(obj: Any) -> dict[str, str]:
    oh = getattr(obj, "o_haeng", None)
    if oh is None:
        return {"hanja": "", "hangul": ""}
    return {"hanja": str(getattr(oh, "hanja", "")), "hangul": str(getattr(oh, "hangul", ""))}


def _pillar(p: Any) -> dict[str, Any]:
    gan = p.cheon_gan
    ji = p.ji_ji
    return {
        "hanja": p.hanja,
        "hangul": p.hangul,
        "stem": {
            **_enum_label(gan),
            "yin_yang": "양" if gan.is_yang else "음",
            "o_haeng": _ohaeng(gan),
        },
        "branch": {
            **_enum_label(ji),
            "yin_yang": "양" if ji.is_yang else "음",
            "o_haeng": _ohaeng(ji),
        },
    }


def _pos_key(pos: Any) -> str:
    # SajuPosition value = ('年','년') etc.
    val = getattr(pos, "value", None)
    if isinstance(val, tuple) and len(val) >= 2:
        mapping = {"년": "year", "월": "month", "일": "day", "시": "hour"}
        return mapping.get(str(val[1]), str(val[1]))
    name = str(getattr(pos, "name", pos)).lower()
    for k in ("year", "month", "day", "hour"):
        if k in name:
            return k
    return name


def _shipsin_desc(sp: Any) -> str:
    return SHIPSIN_MEANING.get(str(_enum_label(sp).get("hangul") or ""), "")


# [기능 추가 - 근만 제안 "운세 고도화"] 오늘/이번 달/올해·대운의 오행이
# 용신(원국에 필요한 기운)과 얼마나 맞는지, 그 시기의 지지가 원국 일지와
# 부딪히는지(충)·잘 어울리는지(합)를 실제로 반영한다 — 지금까지는 이미
# 계산해둔 용신·합충 정보를 운세 문장에는 전혀 안 쓰고 있었다. 다만
# "용신"·"기신"·"합"·"충"·"일지" 같은 용어는 어려우니, 여기서는 good/
# neutral/caution 3단계와 chung/hap 태그로만 계산해서 넘기고, 실제 화면
# 문구(쉬운 말)는 saju_fortune.build_daily_insight가 전담한다.
def _ohaeng_tone(period_elem: str, yong_elem: str) -> str:
    """점수가 없는 대운의 3단계 흐름 — 용신 오행과 같음/상생이면 "good", 용신을 억누르면
    "caution", 그 외는 "neutral". 날짜·월·연은 saju_rating.rate_ganji로 판정한다."""
    relation = element_relation(period_elem, yong_elem)
    if relation in ("same", "feeds", "drains"):
        return "good"
    return "caution" if relation == "blocks" else "neutral"


# 지지 육충·육합 6쌍씩 — 표준 명리학 표(해석 방법에 따라 갈리는 격국·용신과
# 달리 이 관계표 자체는 고정값이라 라이브러리 API 없이 직접 둬도 안전하다.
_JIJI_CHUNG: dict[str, str] = {
    "자": "오", "오": "자", "축": "미", "미": "축",
    "인": "신", "신": "인", "묘": "유", "유": "묘",
    "진": "술", "술": "진", "사": "해", "해": "사",
}
_JIJI_HAP: dict[str, str] = {
    "자": "축", "축": "자", "인": "해", "해": "인",
    "묘": "술", "술": "묘", "진": "유", "유": "진",
    "사": "신", "신": "사", "오": "미", "미": "오",
}


def _branch_relation(period_branch: str, day_branch: str) -> str | None:
    """이 시기의 지지가 원국 일지와 충(부딪힘)인지 합(잘 어울림)인지 —
    둘 다 아니면 None(대부분의 날이 여기 해당하며, 그때는 특별한 문구를
    안 보여준다 — 항상 뜨면 특별한 느낌이 없어짐)."""
    if not period_branch or not day_branch:
        return None
    if _JIJI_CHUNG.get(day_branch) == period_branch:
        return "chung"
    if _JIJI_HAP.get(day_branch) == period_branch:
        return "hap"
    return None


# [기능 추가 - 근만 제안 "운세 고도화" 3~5번] 오행 밸런스 카드 / 길일 찾기 /
# 주간 운세. 계산은 여기서, 쉬운 말 포맷팅은 saju_fortune이 담당한다.
_WEEKDAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"]


def _ohaeng_balance_counts(pillars: dict[str, Any]) -> dict[str, int]:
    """원국 4기둥(연/월/일/시)의 천간·지지 오행을 세어 개수로 — 시주를 모르면
    자연히 6글자만 세어진다(hour pillar가 None)."""
    counts: dict[str, int] = {"목": 0, "화": 0, "토": 0, "금": 0, "수": 0}
    for key in ("year", "month", "day", "hour"):
        p = pillars.get(key)
        if not p:
            continue
        for side in ("stem", "branch"):
            elem = str(((p.get(side) or {}).get("o_haeng") or {}).get("hangul") or "")
            if elem in counts:
                counts[elem] += 1
    return counts


_SAMHAP = ("신자진", "해묘미", "인오술", "사유축")


def wider_factors(period_branch: str, day_branch: str, others: tuple[tuple[str, str], ...]) -> list[dict[str, Any]]:
    """일지 말고 태어난 연·월·시의 지지(others: (연|월|시, 지지))와의 합·충, 그리고 삼합."""
    out = []
    for name, branch in others:
        relation = _branch_relation(period_branch, branch)
        if relation == "hap":
            out.append(factor(f"{name}지 합", OTHER_HAP_EFFECT, f"내 {name}지와 어울려요."))
        elif relation == "chung":
            out.append(factor(f"{name}지 충", OTHER_CHUNG_EFFECT, f"내 {name}지와 부딪혀요."))
    mine = {day_branch, *(branch for _, branch in others)}
    # 이미 타고난 글자가 다시 오는 때는 새로 완성되는 것이 아니라서 빼고, 비어 있던 한 글자를 채울 때만 센다.
    if period_branch and period_branch not in mine:
        if any(period_branch in trio and set(trio) - {period_branch} <= mine for trio in _SAMHAP):
            out.append(factor("삼합", SAMHAP_EFFECT, "내 사주의 두 글자와 모여 힘이 커져요."))
    return out


def _rate_pillar(
    day_master: Any, yong_element: str, day_branch: str, pillar: Any, hee_element: str = "",
    others: tuple[tuple[str, str], ...] = (),
) -> dict[str, Any]:
    """일진·월주·세운 간지를 원국과 견준 판정(점수·등급·근거)과 일지 관계."""
    branch = str(_enum_label(pillar.ji_ji).get("hangul") or "")
    relation = _branch_relation(branch, day_branch)
    rating = rate_ganji(
        stem_element=str(_ohaeng(pillar.cheon_gan).get("hangul") or ""),
        branch_element=str(_ohaeng(pillar.ji_ji).get("hangul") or ""),
        yong_element=yong_element,
        branch_relation=relation,
        hee_element=hee_element,
        wider=wider_factors(branch, day_branch, others),
    )
    return {**rating, "branch_relation": relation}


def _day_chart_rows(
    *,
    day_master: Any,
    yong_o_haeng_hangul: str,
    hee_o_haeng_hangul: str,
    day_branch_hangul: str,
    others: tuple[tuple[str, str], ...],
    solar_terms: Any,
    lon: float,
    yaja_si_separated: bool,
    start: date,
    days: int,
    today: date | None = None,
) -> list[dict[str, Any]]:
    """start부터 days일간, 하루하루의 일주를 정오 기준으로 다시 계산해 판정(점수·등급·
    근거)·합충 관계·십신을 담는다 — 오늘의 운세·달력·주간·길일이 이 계산을 공유한다."""
    out: list[dict[str, Any]] = []
    for i in range(days):
        d = start + timedelta(days=i)
        chart = Saju.from_birth(
            kst_moment=datetime(d.year, d.month, d.day, 12, 0),
            solar_terms=solar_terms,
            longitude=lon,
            yaja_si_separated=yaja_si_separated,
        )
        dp = chart.day_pillar
        rating = _rate_pillar(day_master, yong_o_haeng_hangul, day_branch_hangul, dp, hee_o_haeng_hangul, others)
        stem_sp = ShipsinCalculator.for_cheon_gan(day_master, dp.cheon_gan)
        branch_sp = ShipsinCalculator.for_ji_ji(day_master, dp.ji_ji)
        out.append(
            {
                "date": d.strftime("%Y-%m-%d"),
                "weekday": _WEEKDAY_LABELS[d.weekday()],
                "hanja": dp.hanja,
                "hangul": dp.hangul,
                "is_today": d == today,
                **rating,
                "stem_shipsin": {**_enum_label(stem_sp), "desc": _shipsin_desc(stem_sp)},
                "branch_shipsin": {**_enum_label(branch_sp), "desc": _shipsin_desc(branch_sp)},
            }
        )
    return out


def _gan_ji_shipsin(day_master: Any, gan_ji: Any) -> tuple[dict[str, str], dict[str, str]]:
    """간지(천간+지지) 하나에 대한 (천간 십신, 지지 십신) — 대운·세운처럼
    Pillar가 아니라 GanJi만 있는 구간에도 년/월/일운과 동일하게 쓴다."""
    stem_sp = ShipsinCalculator.for_cheon_gan(day_master, gan_ji.cheon_gan)
    branch_sp = ShipsinCalculator.for_ji_ji(day_master, gan_ji.ji_ji)
    return (
        {**_enum_label(stem_sp), "desc": _shipsin_desc(stem_sp)},
        {**_enum_label(branch_sp), "desc": _shipsin_desc(branch_sp)},
    )


def month_reference_moment(year: int, month: int, now: datetime | None = None) -> datetime:
    """그 달의 월주를 정할 시각. 이번 달이면 오늘 정오 — 절기(예: 대설) 전의 오늘이 다음 달 월주로
    나오지 않게 한다. 다른 달은 15일 정오(그 달의 절기가 모두 지난 뒤)."""
    now = now or datetime.now()
    if (year, month) == (now.year, now.month):
        return datetime(year, month, now.day, 12, 0)
    return datetime(year, month, 15, 12, 0)


def _year_month_rows(
    *,
    year: int,
    current_month: int,
    day_master: Any,
    solar_terms: Any,
    now: datetime | None = None,
) -> list[dict[str, Any]]:
    """양력 1~12월(매월 15일 정오 기준) 월주 요약 — UI용 월별 카드."""
    rows: list[dict[str, Any]] = []
    for month in range(1, 13):
        moment = month_reference_moment(year, month, now)
        yp = YearPillar.for_kst_moment(moment, solar_terms)
        mp = MonthPillar.for_kst_moment(moment, yp, solar_terms)
        stem_sp = ShipsinCalculator.for_cheon_gan(day_master, mp.cheon_gan)
        branch_sp = ShipsinCalculator.for_ji_ji(day_master, mp.ji_ji)
        stem_h = str(_enum_label(stem_sp).get("hangul") or "")
        branch_h = str(_enum_label(branch_sp).get("hangul") or "")
        areas = build_area_fortune(period="month", stem_hangul=stem_h, branch_hangul=branch_h)
        overall = next((a for a in areas if a.get("key") == "overall"), None) or (areas[0] if areas else {})
        tip = str(overall.get("advice") or overall.get("summary") or "")
        tip = tip.replace("이번 달은 ", "").replace("오늘은 ", "").replace("올해는 ", "")
        if len(tip) > 42:
            tip = tip[:41] + "…"
        rows.append(
            {
                "month": month,
                "label": f"{month}월",
                "hanja": mp.hanja,
                "hangul": mp.hangul,
                "stem_shipsin": {**_enum_label(stem_sp), "desc": _shipsin_desc(stem_sp)},
                "branch_shipsin": {**_enum_label(branch_sp), "desc": _shipsin_desc(branch_sp)},
                "summary": tip,
                "is_current": month == current_month,
            }
        )
    return rows


def _stage_entry(stage: Any) -> dict[str, str]:
    label = _enum_label(stage)
    return {**label, "desc": STAGE_NOTE.get(str(label.get("hangul") or ""), "")}


def _shipsin_entry(sp: Any) -> dict[str, str]:
    return {**_enum_label(sp), "desc": _shipsin_desc(sp)}


def _validate_birth(month: int, day: int, hour: int, minute: int) -> None:
    if not (1 <= month <= 12 and 1 <= day <= 31):
        raise ValueError("생년월일이 올바르지 않아요.")
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        raise ValueError("출생 시각이 올바르지 않아요.")


def _validate_target(target_year: int | None, target_month: int | None) -> None:
    if target_year is not None and not (1900 <= target_year <= 2100):
        raise ValueError("조회 연도는 1900~2100년 사이여야 해요.")
    if target_month is not None and not (1 <= target_month <= 12):
        raise ValueError("조회 월은 1~12 사이여야 해요.")


def _lunar_text(lunar: Any, year: int, month: int, day: int) -> str:
    try:
        converted = lunar.solar_to_lunar(date(year, month, day))
        return "" if converted is None else str(converted)
    except Exception:
        return ""


def _day_master_payload(gan: Any) -> dict[str, Any]:
    return {
        **_enum_label(gan),
        "yin_yang": "양" if gan.is_yang else "음",
        "o_haeng": _ohaeng(gan),
        "desc": str(getattr(gan, "description", "") or ""),
    }


def _gyeokguk_payload(jg: Any) -> dict[str, Any]:
    return {
        "label": str(jg),
        "name": _enum_label(jg.gyeokguk),
        "basis": getattr(jg, "basis", "") or "",
        "is_seonggyeok": bool(getattr(jg, "is_seonggyeok", False)),
    }


def _yongsin_payload(ys: Any) -> dict[str, Any]:
    strength = ys.ilgan_strength
    return {
        "yong": {"hanja": str(ys.yong_o_haeng.hanja), "hangul": str(ys.yong_o_haeng.hangul)},
        "hee": {"hanja": str(ys.hee_o_haeng.hanja), "hangul": str(ys.hee_o_haeng.hangul)} if ys.hee_o_haeng else None,
        "method": _enum_label(ys.method),
        "reason": ys.reason or "",
        "strength": {
            "level": _enum_label(strength.level),
            "total": float(strength.total),
            "reason": strength.reason or "",
        },
        "johu": str(ys.johu) if ys.johu else "",
    }
