import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace as NS

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vendor" / "_unpacked"))

import bridge  # noqa: E402
from fortune_core import sinsal_explain as E  # noqa: E402
from korean_saju.saju import sinsal as S  # noqa: E402
from korean_saju.saju.cheon_gan import CheonGan as G  # noqa: E402
from korean_saju.saju.ji_ji import JiJi as J  # noqa: E402
from fortune_core.saju_fortune_text import SINSAL_INFO  # noqa: E402


def fake(year, month, day, hour=None):
    def pil(p):
        return None if p is None else NS(cheon_gan=p[0], ji_ji=p[1], hanja=p[0].hanja + p[1].hanja, hangul=p[0].hangul + p[1].hangul)
    return NS(year_pillar=pil(year), month_pillar=pil(month), day_pillar=pil(day), hour_pillar=pil(hour), day_stem=day[0])


class SinsalTest(unittest.TestCase):
    def test_wonjin_and_gwimun_use_their_own_pairs(self):
        # 자(子)+미(未) = 원진만, 자(子)+유(酉) = 귀문관만
        a = fake((G.GAP, J.JA), (G.BYEONG, J.MI), (G.MU, J.SUL))
        names = {s.hangul for s, _ in E._detections(a)}
        self.assertIn("원진살", names)
        self.assertNotIn("귀문관살", names)
        b = fake((G.GAP, J.JA), (G.BYEONG, J.YU), (G.MU, J.SUL))
        names = {s.hangul for s, _ in E._detections(b)}
        self.assertIn("귀문관살", names)
        self.assertNotIn("원진살", names)

    def test_bok_sin_is_not_a_copy_of_cheon_eul(self):
        # 갑(甲) 일간 + 축(丑)이 있으면 천을귀인. 복신이 따라 나오면 안 된다.
        s = fake((G.GAP, J.CHUK), (G.BYEONG, J.IN), (G.GAP, J.JA))
        names = {x.hangul for x, _ in E._detections(s)}
        self.assertIn("천을귀인", names)
        self.assertNotIn("복신", names)

    def test_every_row_explains_why(self):
        for sinsal in S.Sinsal:
            if sinsal is not S.Sinsal.BOK_SIN:
                self.assertIn(sinsal.hangul, SINSAL_INFO)
        for birth in [dict(year=1981, month=3, day=14, hour=9), dict(year=1975, month=7, day=2, hour=None),
                      dict(year=1990, month=11, day=23, hour=23), dict(year=1962, month=1, day=5, hour=4)]:
            r = json.loads(bridge.call("chart", json.dumps({**birth, "minute": 0, "gender": "여", "city": "서울"})))
            self.assertTrue(r["ok"], r)
            data = r["data"]
            for row in data["sinsal"]:
                self.assertTrue(row["why"] and row["locations"] and row["tip"])
                self.assertIn(row["tone"], ("help", "both", "care"))
            self.assertEqual(data["sinsal_unchecked"], ["격각살"] if birth["hour"] is None else [])

    def test_year_and_month_incoming_sinsal(self):
        # 갑(甲) 일간의 천을귀인 글자는 축(丑)·미(未). 그해 아래 글자가 미(未)면 들어온다.
        s = fake((G.GAP, J.JA), (G.BYEONG, J.IN), (G.GAP, J.JA))
        year = NS(ji_ji=J.MI, hangul="정미", hanja="丁未")
        month = NS(ji_ji=J.IN, hangul="무인", hanja="戊寅")
        now = E.sinsal_now(s, year, 2027, month, 1, set())
        self.assertIn("천을귀인", [i["hangul"] for i in now["year"]["items"]])
        self.assertNotIn("천을귀인", [i["hangul"] for i in now["month"]["items"]])


if __name__ == "__main__":
    unittest.main()
