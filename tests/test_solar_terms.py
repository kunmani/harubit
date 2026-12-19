"""만세력 점검 — 절기표와 월주·연주·일주가 바뀌는 경계."""
import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

import bridge  # noqa: E402
from fortune_core.saju_payload import _bundled  # noqa: E402
from korean_saju import Saju, load_bundled_data  # noqa: E402
from korean_saju.calendar.solar_term_calculator import SolarTermCalculator  # noqa: E402

KST = timezone(timedelta(hours=9))
YEARS = range(1900, 2053)
# 천문연구원 자료(엔진에 든 것) 중 정밀 계산과 어긋나는 값. 하루·몇 시간·20분 차이라 입력 오류로 본다.
KNOWN_KASI_ERRORS = {(2011, "대한"), (2011, "입동"), (2015, "하지")}
MONTH_BRANCH = {"입춘": "인", "경칩": "묘", "청명": "진", "입하": "사", "망종": "오", "소서": "미",
                "입추": "신", "백로": "유", "한로": "술", "입동": "해", "대설": "자", "소한": "축"}
GAN = "갑을병정무기경신임계"
JI = "자축인묘진사오미신유술해"
GAPJA = [GAN[i % 10] + JI[i % 12] for i in range(60)]

_, TERMS = _bundled()


def pillars(**birth):
    payload = {"gender": "남", "minute": 0, "city": "서울", **birth}
    data = json.loads(bridge.call("chart", json.dumps(payload)))["data"]
    return {k: v and v["hangul"] for k, v in data["pillars"].items()}


class SolarTermTableTest(unittest.TestCase):
    def test_every_year_has_24_terms_in_order(self):
        rows = [t for y in YEARS for t in TERMS.terms_for_year(y)]
        self.assertEqual(len(rows), len(YEARS) * 24)
        for a, b in zip(rows, rows[1:]):
            self.assertTrue(timedelta(days=14) < b.datetime - a.datetime < timedelta(days=16.5), (a, b))

    def test_matches_kasi_official_times(self):
        _, source = load_bundled_data()
        wrong = set()
        for year in range(2000, 2028):
            ours = {t.name: t.datetime for t in TERMS.terms_for_year(year)}
            for t in source.terms_for_year(year):
                if abs(t.datetime - ours[t.name]) > timedelta(minutes=1):
                    wrong.add((year, t.name))
        self.assertEqual(wrong, KNOWN_KASI_ERRORS)

    def test_agrees_with_independent_calculator_in_all_years(self):
        # 간이 계산은 덜 정밀하지만 서로 다른 방법이라, 큰 오류(날짜·시각 뒤바뀜)를 잡아낸다.
        for year in YEARS:
            simple = {t.name: t.datetime for t in SolarTermCalculator.terms_for_year(year)}
            for t in TERMS.terms_for_year(year):
                self.assertLess(abs(t.datetime - simple[t.name]), timedelta(minutes=30), (year, t.name))


class PillarBoundaryTest(unittest.TestCase):
    def test_month_and_year_pillar_change_at_every_jeol(self):
        count = 0
        for year in range(1900, 2051):
            for term in TERMS.terms_for_year(year):
                if term.name not in MONTH_BRANCH:
                    continue
                at = term.datetime.astimezone(KST).replace(tzinfo=None)
                before, after = (Saju.from_birth(kst_moment=at + timedelta(minutes=d), solar_terms=TERMS) for d in (-2, 2))
                month_before, month_after = before.month_pillar, after.month_pillar
                self.assertEqual(month_after.ji_ji.hangul, MONTH_BRANCH[term.name], (year, term.name))
                self.assertNotEqual(month_before.ji_ji.hangul, month_after.ji_ji.hangul, (year, term.name))
                years = [s.year_pillar.cheon_gan.hangul + s.year_pillar.ji_ji.hangul for s in (before, after)]
                if term.name == "입춘":
                    self.assertEqual(years[1], GAPJA[(year - 1984) % 60], year)
                    self.assertEqual(years[0], GAPJA[(year - 1985) % 60], year)
                else:
                    self.assertEqual(years[0], years[1], (year, term.name))
                count += 1
        self.assertEqual(count, 151 * 12)

    def test_app_path_applies_old_clocks_at_the_boundary(self):
        # 서머타임(1988)과 옛 표준시(1958, UTC+8:30 서머타임 9:30)의 시계로 적힌 출생 시각도 경계가 맞아야 한다.
        for year, name, clock_ahead in ((1988, "입추", 60), (1958, "입하", 30), (1975, "경칩", 0)):
            at = next(t for t in TERMS.terms_for_year(year) if t.name == name).datetime.astimezone(KST)
            clock = at + timedelta(minutes=clock_ahead)
            branch = []
            for d in (-3, 3):
                m = clock + timedelta(minutes=d)
                branch.append(pillars(year=m.year, month=m.month, day=m.day, hour=m.hour, minute=m.minute)["month"][1])
            self.assertEqual(branch[1], MONTH_BRANCH[name], (year, name))
            self.assertNotEqual(branch[0], branch[1], (year, name))

    def test_late_night_keeps_the_day_and_uses_next_day_hour(self):
        # 야자시 분리법: 서울 23:40은 태양시 23:08 — 일주는 그날, 시주는 자시.
        late = pillars(year=1994, month=4, day=28, hour=23, minute=40)
        self.assertEqual((late["day"], late["hour"]), ("갑신", "병자"))
        # 시계로 23:10은 태양시 22:38이라 아직 해시다.
        self.assertEqual(pillars(year=1994, month=4, day=28, hour=23, minute=10)["hour"][1], "해")

    def test_leap_month_birth_differs_from_plain_month(self):
        plain = pillars(year=2020, month=4, day=1, hour=12, calendar="lunar", lunar_leap=False)
        leap = pillars(year=2020, month=4, day=1, hour=12, calendar="lunar", lunar_leap=True)
        solar = pillars(year=2020, month=5, day=23, hour=12)
        self.assertEqual(leap, solar)
        self.assertNotEqual(plain["day"], leap["day"])


if __name__ == "__main__":
    unittest.main()
