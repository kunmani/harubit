import json
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

import bridge  # noqa: E402
import extras  # noqa: E402


def call(name, **payload):
    return json.loads(bridge.call(name, json.dumps(payload)))


class BridgeTest(unittest.TestCase):
    def test_backup_rejects_dates_that_engine_cannot_read(self):
        bad = {
            "id": "bad", "name": "없는날", "calendar": "lunar", "leap": False,
            "year": 1981, "month": 1, "day": 30, "hour": None, "minute": 0,
            "sijin": False, "gender": "여", "city": "서울",
        }
        errors = call("validate_backup", profiles=[bad], anniversaries=[])["data"]
        self.assertTrue(errors)
        self.assertIn("없는날", errors[0])

    def test_month_marks_solar_terms_and_lunar_holidays(self):
        def marks(year, month, key):
            return {r["date"][5:]: r[key] for r in call("month", year=year, month=month)["data"] if r[key]}

        self.assertEqual(marks(2026, 12, "term"), {"12-07": "대설", "12-22": "동지"})
        self.assertEqual(marks(2027, 2, "lunar_name"),
                         {"02-06": "설 연휴", "02-07": "설날", "02-08": "설 연휴", "02-21": "정월대보름"})
        september = marks(2027, 9, "lunar_name")
        self.assertEqual([september.get(f"09-{d}") for d in (14, 15, 16)], ["추석 연휴", "추석", "추석 연휴"])
        self.assertEqual(marks(2027, 5, "lunar_name")["05-13"], "부처님오신날")
        for year in (1901, 2049):
            self.assertEqual(len(marks(year, 12, "term")), 2)

    def test_backup_accepts_real_solar_and_lunar_dates(self):
        profiles = [{
            "id": "good", "name": "순자", "calendar": "lunar", "leap": True,
            "year": 2020, "month": 4, "day": 5, "hour": 14, "minute": 0,
            "sijin": True, "gender": "여", "city": "서울",
        }]
        anniversaries = [
            {"id": "a", "title": "생신", "month": 2, "day": 29, "calendar": "solar"},
            {"id": "b", "title": "제사", "month": 1, "day": 30, "calendar": "lunar"},
        ]
        self.assertEqual(call("validate_backup", profiles=profiles, anniversaries=anniversaries)["data"], [])

    def test_2011_ipdong_uses_corrected_time(self):
        def month(hour):
            r = call("chart", year=2011, month=11, day=8, hour=hour, minute=0, gender="남")["data"]
            return r["pillars"]["month"]["hangul"]
        self.assertEqual((month(3), month(6)), ("무술", "기해"))

    def test_term_day_notice(self):
        def notice(**birth):
            return call("chart", gender="남", minute=0, **birth)["data"]["input"]["term_notice"]
        self.assertIn("입춘", notice(year=1984, month=2, day=5, hour=None))
        self.assertIsNone(notice(year=1984, month=2, day=10, hour=None))
        self.assertIsNone(notice(year=1984, month=2, day=5, hour=9, traditional_hour=False))
        self.assertIn("입춘", notice(year=1984, month=2, day=5, hour=0, traditional_hour=True))

    def test_chart_has_plain_language_insight(self):
        r = call("chart", year=1980, month=1, day=1, hour=None, minute=0,
                 gender="여", city="서울", calendar="solar", lunar_leap=False)["data"]
        insight = r["today_un"]["insight"]
        self.assertIn(insight["tone"], ("good", "neutral", "caution"))
        self.assertTrue(insight["tone_text"])
        self.assertNotIn("용신", insight["tone_text"])
        self.assertNotIn("지지", insight["tone_text"])

    def test_area_gods_match_engine_and_flow_does_not_repeat(self):
        r = call("chart", year=1960, month=5, day=5, hour=8, minute=0, gender="남")["data"]
        master = r["pillars"]["day"]["hangul"][0]
        today = date.fromisoformat(r["today_un"]["date"])
        gods = extras.area_gods(master, extras.ganji_of(today))
        for area in r["today_un"]["areas"]:
            if area["key"] in gods:
                self.assertEqual(area["shipsin"], gods[area["key"]], area["key"])
        for master in extras.STEMS:
            seen = {}
            for n in range(400):
                day = today + timedelta(days=n)
                today_gods = extras.area_gods(master, extras.ganji_of(day))
                for a, turn in extras.turns(master, day).items():
                    key = (a, today_gods[a], turn % 4)
                    self.assertGreaterEqual(n - seen.get(key, -99), 14, key)
                    seen[key] = n

    def test_hours_and_needed_element(self):
        r = call("chart", year=1980, month=5, day=5, hour=8, minute=0, gender="남")["data"]
        self.assertIn(r["yong"], "목화토금수")
        self.assertEqual([h["name"] for h in r["hours"]], [b + "시" for b in extras.BRANCHES[3:12]])
        self.assertEqual((r["hours"][0]["start"], r["hours"][-1]["end"]), ("05:30", "23:30"))
        self.assertTrue(all(0 <= h["score"] <= 100 for h in r["hours"]))

    def test_life_graph(self):
        rows = call("chart", year=1980, month=5, day=5, hour=8, minute=0, gender="남")["data"]["life_graph"]
        self.assertGreaterEqual(len(rows), 8)
        self.assertEqual([b["age"] - a["age"] for a, b in zip(rows, rows[1:])], [10] * (len(rows) - 1))
        self.assertTrue(all(0 <= r["score"] <= 100 and r["age"] < 90 for r in rows))

    def test_chart_lunar_birth(self):
        r = call("chart", year=1948, month=3, day=15, hour=8, minute=0, gender="여", city="부산", calendar="lunar")
        self.assertTrue(r["ok"])
        self.assertEqual(r["data"]["input"]["solar"][:10], "1948-04-23")

    def test_traditional_hour_ignores_summer_time(self):
        for year in (1960, 1988, 1990):
            for hour in range(0, 24, 2):
                r = call("chart", year=year, month=6, day=15, hour=hour, minute=0, gender="여", traditional_hour=True)
                self.assertEqual(r["data"]["pillars"]["hour"]["hangul"][1], extras.BRANCHES[hour // 2], (year, hour))
        # 정확한 시각은 계속 서머타임을 되돌린다.
        r = call("chart", year=1988, month=6, day=15, hour=8, minute=0, gender="여")
        self.assertEqual(r["data"]["input"]["time_correction"]["minutes"], -60)

    def test_chart_bad_date_gives_message(self):
        r = call("chart", year=1950, month=2, day=30, hour=1, minute=0, gender="남")
        self.assertFalse(r["ok"])
        self.assertIn("생년월일", r["error"])

    def test_chart_rejects_unknown_calendar_and_gender(self):
        for name, value in (("calendar", "lunra"), ("gender", "other")):
            birth = dict(year=1980, month=1, day=1, hour=8, minute=0,
                         gender="남", city="서울", calendar="solar")
            birth[name] = value
            r = call("chart", **birth)
            self.assertFalse(r["ok"], name)
            self.assertIn("확인", r["error"], name)

    def test_backup_reports_malformed_anniversaries(self):
        for anniversary in ({}, None, {"calendar": "lunra", "month": 1, "day": 1, "title": "기념일"}):
            r = call("validate_backup", profiles=[], anniversaries=[anniversary])
            self.assertTrue(r["ok"])
            self.assertTrue(r["data"])
            self.assertIn("확인", r["data"][0])

    def test_anniversaries_reject_non_string_today(self):
        r = call("anniversaries", items=[], today=2026)
        self.assertFalse(r["ok"])
        self.assertIn("날짜", r["error"])

    def test_sonless_days_end_in_9_or_0(self):
        rows = call("month", year=2026, month=12)["data"]
        self.assertEqual(len(rows), 31)
        for row in rows:
            self.assertEqual(row["sonless"], row["lunar_day"] % 10 in (9, 0))

    def test_anniversaries(self):
        items = [
            {"title": "설날", "month": 1, "day": 1, "calendar": "lunar"},
            {"title": "성탄절", "month": 12, "day": 25, "calendar": "solar"},
        ]
        rows = call("anniversaries", items=items, today="2026-12-04")["data"]
        self.assertEqual([(r["title"], r["next"]) for r in rows], [("성탄절", "2026-12-25"), ("설날", "2027-02-07")])
        self.assertEqual(rows[0]["dday"], 21)

    def test_anniversaries_repeat_for_calendar_file(self):
        items = [{"title": "설날", "month": 1, "day": 1, "calendar": "lunar"}]
        rows = call("anniversaries", items=items, today="2026-12-04", count=3)["data"]
        self.assertEqual([r["next"] for r in rows], ["2027-02-07", "2028-01-27", "2029-02-13"])

    def test_match_is_symmetric_and_bounded(self):
        a = dict(year=1948, month=3, day=15, hour=8, minute=0, gender="여", city="부산")
        b = dict(year=1945, month=11, day=2, hour=None, minute=0, gender="남", city="서울")
        one, two = call("match", a=a, b=b)["data"], call("match", a=b, b=a)["data"]
        self.assertEqual(one["score"], two["score"])
        self.assertTrue(45 <= one["score"] <= 95)
        self.assertTrue(one["reasons"])
        self.assertEqual(one["sections"], two["sections"])
        self.assertEqual(one["counts"], list(reversed(two["counts"])))
        self.assertTrue(all(set(c) == set("목화토금수") for c in one["counts"]))
        self.assertEqual(one["summary"], two["summary"])
        self.assertEqual(one["animals"], list(reversed(two["animals"])))
        self.assertEqual(one["animals"], [call("zodiac", birth=birth, year=2026)["data"]["animal"] for birth in (a, b)])
        self.assertEqual([s["title"] for s in one["sections"]],
                         ["성격", "대화", "돈", "띠로 보는 관계", "함께하면 좋은 일", "주의할 점"])
        self.assertTrue(all(len(s["text"]) >= 45 for s in one["sections"]))

    def test_match_summary_uses_strengths_and_cautions(self):
        def chart(stem, element, day, year):
            return {"pillars": {"day": {"stem": {"hangul": stem, "o_haeng": {"hangul": element}, "yin_yang": "양"},
                                        "branch": {"hangul": day}},
                                "year": {"branch": {"hangul": year}}},
                    "ohaeng_balance": {"items": [{"element": item, "count": 1} for item in "목화토금수"]}}

        with patch.object(extras, "compute_saju", side_effect=[chart("갑", "목", "자", "자"), chart("경", "금", "오", "오")]):
            result = extras.match({}, {})
        self.assertEqual(result["animals"], ["쥐", "말"])
        self.assertIn("장점을 찾아보세요", result["summary"]["strength"])
        self.assertIn("생활 방식이 부딪칠", result["summary"]["care"])
        with patch.object(extras, "compute_saju", side_effect=[chart("갑", "목", "자", "자"), chart("기", "토", "축", "축")]):
            result = extras.match({}, {})
        self.assertEqual(result["animals"], ["쥐", "소"])
        self.assertIn("서로 끌어당기는", result["summary"]["strength"])
        self.assertEqual(result["summary"]["care"], result["sections"][-1]["text"])

    def test_match_explains_each_zodiac_relation(self):
        stems = {"hangul": "갑", "yin_yang": "양"}
        counts = [{element: 1 for element in "목화토금수"}] * 2
        for relation, keyword in (("six", "육합"), ("trine", "삼합"), ("same", "같은 띠"),
                                  ("clash", "마주 보는 띠"), (None, "분류되지 않는")):
            with self.subTest(relation=relation):
                sections = extras._sections("목", "목", stems, stems, relation, relation, ["쥐", "소"], counts)
                self.assertIn(keyword, sections[3]["text"])
                self.assertTrue(sections[4]["text"])

    def test_zodiac_and_samjae(self):
        # 1960년 6월생은 쥐띠(신자진) — 삼재는 인·묘·진년
        birth = dict(year=1960, month=6, day=1, hour=None, minute=0, gender="남", city="서울")
        r = call("zodiac", birth=birth, year=2022)["data"]
        self.assertEqual((r["animal"], r["samjae"]), ("쥐", "들삼재"))
        r = call("zodiac", birth=birth, year=2027)["data"]
        self.assertEqual((r["samjae"], r["next_samjae"]), (None, 2034))

    def test_seasons(self):
        rows = call("seasons", today="2026-12-04")["data"]
        self.assertEqual((rows[0]["name"], rows[0]["date"]), ("대설", "2026-12-07"))
        self.assertEqual((rows[1]["name"], rows[1]["date"]), ("설날", "2027-02-07"))


if __name__ == "__main__":
    unittest.main()
