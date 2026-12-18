"""점수 규칙: 시작 70점, 0~100점, 십신은 전체 점수에 더하지 않는다."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

from fortune_core import saju_rating as R  # noqa: E402

ELEMENTS = "목화토금수"


def rate(stem="목", branch="목", yong="목", relation=None):
    return R.rate_ganji(stem_element=stem, branch_element=branch, yong_element=yong, branch_relation=relation)


class RatingRules(unittest.TestCase):
    def test_other_branches_and_samhap(self):
        from fortune_core.saju_payload import wider_factors

        def impacts(period, day, others):
            return {f["label"]: f["impact"] for f in wider_factors(period, day, others)}

        self.assertEqual(impacts("오", "해", (("연", "미"), ("월", "자"))), {"연지 합": 3, "월지 충": -4})
        self.assertEqual(impacts("신", "진", (("월", "자"),)), {"삼합": 6})
        self.assertEqual(impacts("자", "진", (("월", "자"), ("연", "신"))), {})  # 이미 있는 글자

    def test_range_and_grades(self):
        self.assertEqual((R.SCORE_MIN, R.SCORE_MAX, R.BASE_SCORE), (0, 100, 70))
        self.assertEqual([g[0] for g in R.GRADES], [88, 75, 58, 45, 0])

    def test_best_day_is_exactly_100(self):
        best = rate(relation="hap")  # 용신과 같은 천간·지지 + 일지 합
        self.assertEqual(best["score"], 100)
        self.assertEqual(best["grade"], "great")

    def test_reasons_add_up_to_score(self):
        for stem in ELEMENTS:
            for branch in ELEMENTS:
                for yong in ELEMENTS:
                    for relation in (None, "hap", "chung"):
                        r = rate(stem, branch, yong, relation)
                        self.assertEqual(sum(x["impact"] for x in r["reasons"]), r["score"])
                        self.assertTrue(R.SCORE_MIN <= r["score"] <= R.SCORE_MAX)

    def test_chung_never_above_good(self):
        for stem in ELEMENTS:
            for branch in ELEMENTS:
                self.assertLess(rate(stem, branch, "목", "chung")["score"], R.GOOD_MIN_SCORE)

    def test_no_shipsin_in_overall_score(self):
        labels = {x["label"] for stem in ELEMENTS for x in rate(stem, "화", "목", "hap")["reasons"]}
        self.assertFalse({"천간 십신", "지지 십신"} & labels)

    def test_neutral_element_adds_nothing_and_enemy_subtracts_more(self):
        self.assertEqual(rate("화", "화", "목")["score"], 70)  # 용신이 화로 흘러 나가는 한신: 0점
        self.assertEqual(rate("토", "토", "목")["score"], 70 - 8 - 4)  # 구신

    def test_helper_element_adds_points(self):
        # 희신은 오행 관계가 「흘러 나감」·「누름」이어도 더한다. 필요한 기운보다는 작다.
        for hee in ("화", "수", "토"):
            r = R.rate_ganji(stem_element=hee, branch_element=hee, yong_element="목",
                             branch_relation=None, hee_element=hee)
            self.assertEqual(r["score"], 70 + 10 + 5)
            self.assertEqual(sum(x["impact"] for x in r["reasons"]), r["score"])
        self.assertEqual(rate("목", "목", "목")["score"], 70 + 14 + 7)

    def test_love_depends_on_gender(self):
        man = R.area_effects("love", "정재", "", "남")[0]
        woman = R.area_effects("love", "정재", "", "여")[0]
        self.assertGreater(man, woman)
        self.assertGreater(R.area_effects("love", "정관", "", "여")[0], R.area_effects("love", "정관", "", "남")[0])
        self.assertEqual(R.area_effects("love", "정재", ""), (R.AREA_EFFECT["love"]["정재"], 0))


if __name__ == "__main__":
    unittest.main()
