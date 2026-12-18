"""궁합·띠·삼재·절기. 궁합 점수는 이 앱이 정한 간단한 재미용 규칙이다."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fortune_core.saju_birth import solar_from_lunar
from fortune_core.saju_engine import compute_saju
from fortune_core.saju_fortune_life import _pick_shipsin
from fortune_core.saju_payload import _branch_relation, _bundled, wider_factors
from fortune_core.saju_rating import area_driver, rate_ganji

STEMS = "갑을병정무기경신임계"
BRANCHES = "자축인묘진사오미신유술해"
ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"]
_GENERATES = {"목": "화", "화": "토", "토": "금", "금": "수", "수": "목"}
_SIX = [{"자", "축"}, {"인", "해"}, {"묘", "술"}, {"진", "유"}, {"사", "신"}, {"오", "미"}]
_TRINE = ["신자진", "사유축", "인오술", "해묘미"]
# 삼합 무리별 삼재 해의 지지(들·눌·날 순서)
_SAMJAE = {"신자진": "인묘진", "사유축": "해자축", "인오술": "신유술", "해묘미": "사오미"}
_KST = timezone(timedelta(hours=9))


def _relation(a: str, b: str) -> str | None:
    if a == b:
        return "same"
    if {a, b} in _SIX:
        return "six"
    if any(a in g and b in g for g in _TRINE):
        return "trine"
    if (BRANCHES.index(a) - BRANCHES.index(b)) % 12 == 6:
        return "clash"
    return None


def match(a: dict, b: dict) -> dict:
    """두 사람의 일주·연지·오행을 견준다. 순서를 바꿔도 결과가 같다."""
    first, second = compute_saju(**a), compute_saju(**b)
    score, reasons, factors = 66, [], []

    def add(points: int, text: str) -> None:
        nonlocal score
        score += points
        reasons.append(text)
        factors.append((points, text))

    p, q = first["pillars"], second["pillars"]
    s1, s2 = p["day"]["stem"], q["day"]["stem"]
    e1, e2 = s1["o_haeng"]["hangul"], s2["o_haeng"]["hangul"]
    if abs(STEMS.index(s1["hangul"]) - STEMS.index(s2["hangul"])) == 5:
        add(12, "타고난 기운이 서로 끌어당기는 짝이에요.")
    elif e1 == e2:
        add(4, "성향이 닮아 말이 잘 통해요.")
    elif _GENERATES[e1] == e2 or _GENERATES[e2] == e1:
        add(8, "한쪽이 다른 쪽을 북돋워 주는 사이예요.")
    else:
        add(-4, "생각하는 방식이 달라 천천히 맞춰 가면 좋아요.")

    day = _relation(p["day"]["branch"]["hangul"], q["day"]["branch"]["hangul"])
    extra = {"six": (10, "함께 있으면 마음이 편안해요."), "trine": (7, "뜻을 모으면 일이 잘 풀려요."),
             "same": (3, "생활 습관이 비슷해요."), "clash": (-8, "생활 방식이 부딪칠 수 있으니 서로의 시간을 존중해 주세요.")}
    if day:
        add(*extra[day])
    year = _relation(p["year"]["branch"]["hangul"], q["year"]["branch"]["hangul"])
    if year in ("six", "trine"):
        add(5, "띠가 잘 어울려요.")
    elif year == "clash":
        add(-4, "띠끼리는 마주 보는 자리라 양보가 힘이 돼요.")

    counts = [{i["element"]: i["count"] for i in c["ohaeng_balance"]["items"]} for c in (first, second)]
    for mine, other in (counts, counts[::-1]):
        if mine[min(mine, key=mine.get)] == 0 and any(v == 0 and other[k] >= 2 for k, v in mine.items()):
            add(3, "부족한 기운을 상대가 채워 줘요.")
            break
    animals = [ANIMALS[BRANCHES.index(p["year"]["branch"]["hangul"])],
               ANIMALS[BRANCHES.index(q["year"]["branch"]["hangul"])]]
    sections = _sections(e1, e2, s1, s2, day, year, sorted(animals, key=ANIMALS.index), counts)
    positive = [factor for factor in factors if factor[0] > 0]
    negative = [factor for factor in factors if factor[0] < 0]
    summary = {
        "strength": max(positive, key=lambda item: item[0])[1] if positive else "서로 다른 점을 알아가며 두 분만의 장점을 찾아보세요.",
        "care": min(negative, key=lambda item: item[0])[1] if negative else sections[-1]["text"],
    }
    return {"score": max(45, min(95, score)), "reasons": reasons,
            "animals": animals, "summary": summary, "sections": sections,
            "counts": counts}


_NATURE = {"목": "새로 시작하고 키우기를 좋아하는", "화": "밝고 표현이 빠른", "토": "믿음직하고 중심을 잡는",
           "금": "맺고 끊음이 분명한", "수": "생각이 깊고 유연한"}


def _sections(e1: str, e2: str, s1: dict, s2: dict, day: str | None,
              year: str | None, animals: list[str], counts: list[dict]) -> list[dict]:
    """두 사람의 순서를 바꿔도 같은 풀이를 돌려준다."""
    first, second = sorted([e1, e2], key="목화토금수".index)
    if first == second:
        nature = f"두 분 모두 {_NATURE[first]} 기운으로 풀이해요. 비슷한 관심사를 찾기 쉽지만, 같은 방식만 고집하지 않도록 서로의 다른 생각도 물어보세요."
    else:
        nature = f"{_NATURE[first]} 기운과 {_NATURE[second]} 기운이 만났어요. 서로 다른 방식이 도움이 될 수 있으니 함께할 일은 각자 편한 역할을 먼저 이야기해 보세요."

    yang = sum(s["yin_yang"] == "양" for s in (s1, s2))
    talk = {2: "두 분 모두 생각을 바깥으로 표현하는 기운이 두드러져요. 의견이 다를 때는 한 사람씩 끝까지 듣고, 결정하기 전에 이해한 내용을 다시 말해 보세요.",
            1: "표현하는 기운과 차분히 살피는 기운이 함께 있어요. 한쪽이 결정을 서두르기보다 서로 생각할 시간을 주고 의견을 물어보세요.",
            0: "두 분 모두 차분히 생각을 모으는 기운으로 풀이해요. 마음을 짐작하기보다 고마웠던 일과 서운했던 일을 짧게 말로 나눠 보세요."}[yang]

    wood_to_water = "목화토금수"
    total = {k: counts[0][k] + counts[1][k] for k in wood_to_water}
    strong = max(wood_to_water, key=total.get)
    money = {"목": "함께 배우고 키우는 일에 돈이 가기 쉬워요. 새로 벌이기 전에 한도를 정하세요.",
             "화": "즐거운 일에 시원하게 쓰는 편이에요. 큰 지출은 하루 뒤에 정하세요.",
             "토": "모으고 지키는 힘이 있어요. 가끔은 두 분을 위해서도 쓰세요.",
             "금": "계산이 분명해 살림이 정돈돼요. 숫자보다 마음을 먼저 말해 주세요.",
             "수": "상황에 맞춰 융통성 있게 써요. 고정 지출을 함께 적어 두면 좋아요."}[strong]

    watch = {"clash": "생활 시간과 습관이 부딪히기 쉬워요. 각자의 공간을 인정해 주세요.",
             "same": "닮은 만큼 같은 데서 막힐 수 있어요. 가끔은 제삼자의 의견도 들어 보세요.",
             "six": "편안한 만큼 고마움을 당연하게 여기지 않도록 해요.",
             "trine": "뜻이 잘 맞아 일을 키우기 쉬워요. 큰 결정은 한 번 더 확인하세요."}.get(
        day, "서로를 잘 안다고 짐작하지 말고 자주 물어봐 주세요.")
    money += " 함께 쓰는 돈과 각자 자유롭게 쓸 돈을 구분하고, 부담 없는 선에서 계획을 맞춰 보세요."
    watch += " 불편한 일이 생기면 누가 옳은지 따지기보다 바라는 점을 구체적으로 이야기해 보세요."
    animal_names = "·".join(f"{animal}띠" for animal in animals)
    year_text = {
        "six": "전통적으로 두 띠가 서로 어울리는 짝인 육합으로 봐요. 서로에게 편안함을 느끼는지 이야기해 보세요.",
        "trine": "전통적으로 같은 세 띠 무리인 삼합에 속해요. 공통의 관심사를 찾아 함께 즐겨 보세요.",
        "same": "같은 띠로, 전통적으로 닮은 점을 살펴보는 조합이에요. 같은 띠라도 각자의 경험과 생각은 다를 수 있어요.",
        "clash": "전통적으로 서로 마주 보는 띠로, 차이를 살펴보는 조합이에요. 다르다는 이유로 관계가 나쁘다는 뜻은 아니에요.",
        None: "특별한 합이나 마주 보는 관계로 분류되지 않는 조합이에요. 잘 맞고 안 맞는 관계를 뜻하지는 않아요.",
    }[year]
    together = {
        "six": "익숙한 일상을 함께 즐기며 서로 고마웠던 점을 하나씩 나눠 보세요.",
        "trine": "작은 공동 목표를 정해 역할을 나누고, 중간에 서로의 생각도 확인해 보세요.",
        "same": "둘이 좋아하는 일을 함께하되 새로운 방식도 번갈아 제안해 보세요.",
        "clash": "서로 다른 생활 리듬을 적어 보고, 각자의 시간과 함께할 시간을 조율해 보세요.",
        None: "산책이나 식사처럼 부담 없는 시간을 정하고 서로 요즘 관심사를 물어보세요.",
    }[day]
    return [{"title": "성격", "text": nature}, {"title": "대화", "text": talk},
            {"title": "돈", "text": money}, {"title": "띠로 보는 관계", "text": f"{animal_names}. {year_text}"},
            {"title": "함께하면 좋은 일", "text": together + " 서로 편안한 방법인지 확인하며 작은 약속부터 시작해 보세요."},
            {"title": "주의할 점", "text": watch}]


def zodiac(p: dict) -> dict:
    """띠(입춘 기준)와 해당 연도의 삼재 여부."""
    chart = compute_saju(**p["birth"])
    mine = chart["pillars"]["year"]["branch"]["hangul"]
    year = p["year"]
    this = BRANCHES[(year - 4) % 12]
    group = next(g for g in _TRINE if mine in g)
    stage = _SAMJAE[group].find(this)
    upcoming = next(y for y in range(year, year + 13) if BRANCHES[(y - 4) % 12] == _SAMJAE[group][0])
    return {
        "animal": ANIMALS[BRANCHES.index(mine)],
        "year": year,
        "year_animal": ANIMALS[BRANCHES.index(this)],
        "relation": _relation(mine, this),
        "samjae": None if stage < 0 else ["들삼재", "눌삼재", "날삼재"][stage],
        "next_samjae": upcoming if stage < 0 else None,
    }


def seasons(p: dict) -> list[dict]:
    """다음 절기 하나와 다가오는 명절 하나."""
    today = date.fromisoformat(p["today"])
    lunar, terms = _bundled()
    term = terms.term_after(datetime(today.year, today.month, today.day, tzinfo=_KST))
    when = term.datetime.astimezone(_KST).date()
    rows = [{"kind": "절기", "name": term.name, "date": when.isoformat(), "dday": (when - today).days}]
    holidays = [("설날", 1, 1), ("정월 대보름", 1, 15), ("부처님 오신 날", 4, 8), ("단오", 5, 5), ("칠석", 7, 7), ("추석", 8, 15)]
    found = []
    for year in (today.year - 1, today.year, today.year + 1):
        for name, month, day in holidays:
            try:
                d = solar_from_lunar(lunar, year, month, day, False)
            except ValueError:
                continue
            if d >= today:
                found.append((d, name))
    if found:
        d, name = min(found)
        rows.append({"kind": "명절", "name": name, "date": d.isoformat(), "dday": (d - today).days})
    return rows


_GODS = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"]
# 지지(자~해)의 본기 천간 번호
_BRANCH_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]
AREAS = ["overall", "health", "money", "family", "love", "friend", "work"]


def _god(master: int, stem: int) -> str:
    step = (stem // 2 - master // 2) % 5
    return _GODS[step * 2 + (master % 2 != stem % 2)]


def area_gods(master: str, ganji: int) -> dict[str, str]:
    """60갑자 번호(갑자=0)의 날에 영역마다 풀이에 쓰는 십신."""
    stem = _god(STEMS.index(master), ganji % 10)
    branch = _god(STEMS.index(master), _BRANCH_STEM[ganji % 12])
    return {a: _pick_shipsin(stem, branch, a) if a == "overall" else area_driver(a, stem, branch) for a in AREAS}


def ganji_of(day: date) -> int:
    return (day.toordinal() + 1721425 + 49) % 60


def turns(master: str, today: date) -> dict[str, int]:
    """오늘의 십신이 영역별로 몇 번째 등장인지. 같은 흐름 문장이 곧 다시 나오지 않게 한다."""
    index = ganji_of(today)
    cycle = (today.toordinal() + 1721425 + 49) // 60
    days = [area_gods(master, g) for g in range(60)]
    result = {}
    for a in AREAS:
        god = days[index][a]
        result[a] = cycle * sum(d[a] == god for d in days) + sum(d[a] == god for d in days[:index])
    return result


_STEM_ELEMENTS = "목목화화토토금금수수"
_BRANCH_ELEMENTS = "수토목목토화화토금금토수"


def hours(master: str, day_branch: str, yong: str, hee: str, today: date, others: tuple = ()) -> list[dict]:
    """깨어 있는 시간(묘시~해시)의 점수. 날짜 점수와 같은 규칙을 그 시각의 간지에 쓴다."""
    day_stem = ganji_of(today) % 10
    rows = []
    for branch in range(3, 12):
        # 일간에 따라 자시의 천간이 정해지고 한 칸씩 이어진다.
        stem = (day_stem % 5 * 2 + branch) % 10
        rating = rate_ganji(
            stem_element=_STEM_ELEMENTS[stem],
            branch_element=_BRANCH_ELEMENTS[branch],
            yong_element=yong,
            hee_element=hee,
            branch_relation=_branch_relation(BRANCHES[branch], day_branch),
            wider=wider_factors(BRANCHES[branch], day_branch, others),
        )
        start = (branch * 2 - 1) % 24
        rows.append({
            "name": f"{BRANCHES[branch]}시",
            "start": f"{start:02d}:30",
            "end": f"{(start + 2) % 24:02d}:30",
            "score": rating["score"],
        })
    return rows


def life_graph(entries: list[dict], master: str, day_branch: str, yong: str, hee: str, others: tuple = ()) -> list[dict]:
    """10년 운(대운)마다의 점수. 날짜 점수와 같은 규칙을 대운의 간지에 쓴다. 99세 이후는 뺀다."""
    mine = STEMS.index(master)
    rows = []
    for e in entries:
        if e["start_age"] >= 90:
            break
        stem, branch = STEMS.index(e["hangul"][0]), BRANCHES.index(e["hangul"][1])
        god = _god(mine, stem)
        rating = rate_ganji(
            stem_element=_STEM_ELEMENTS[stem],
            branch_element=_BRANCH_ELEMENTS[branch],
            yong_element=yong,
            hee_element=hee,
            branch_relation=_branch_relation(BRANCHES[branch], day_branch),
            wider=wider_factors(BRANCHES[branch], day_branch, others),
        )
        rows.append({"age": e["start_age"], "score": rating["score"], "shipsin": god})
    return rows
