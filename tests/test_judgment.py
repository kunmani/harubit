"""판단 점검 — 합화격(전왕) 조건과 강약 표시."""
import json
import random
import sys
import unittest
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py"))

import bridge  # noqa: E402
from fortune_core.saju_judgment import AppAnalysis, strength_level  # noqa: E402
from fortune_core.saju_payload import _bundled  # noqa: E402
from korean_saju import Saju  # noqa: E402

_, TERMS = _bundled()
BROAD = {"극신강": "강", "신강": "강", "중화": "중", "신약": "약", "극신약": "약"}
# 감수에서 「전왕이 아니라 일반 방식」으로 확인한 6건: (출생 시각, 고친 뒤 용신, 근거)
NOT_JEONWANG = [
    ("2002-04-21 08:30", "금", "억부"), ("2003-07-10 08:30", "수", "조후"), ("1986-01-10 06:30", "화", "조후"),
    ("1996-07-11 20:30", "수", "조후"), ("1998-07-16 14:30", "수", "조후"), ("1985-03-19 04:30", "토", "억부"),
]


class JudgmentTest(unittest.TestCase):
    def test_rooted_charts_are_not_treated_as_transformed(self):
        for text, yong, method in NOT_JEONWANG:
            at = datetime.strptime(text, "%Y-%m-%d %H:%M")
            y = AppAnalysis(Saju.from_birth(kst_moment=at, solar_terms=TERMS)).yongsin
            self.assertEqual((y.yong_o_haeng.hangul, y.method.hangul), (yong, method), text)

    def test_shown_strength_never_contradicts_the_one_used_for_yongsin(self):
        rng = random.Random(3)
        for _ in range(400):
            at = datetime(1935, 1, 1) + timedelta(days=rng.randrange(365 * 72), hours=rng.randrange(24), minutes=30)
            y = AppAnalysis(Saju.from_birth(kst_moment=at, solar_terms=TERMS)).yongsin
            self.assertEqual(BROAD[strength_level(y)], BROAD[y.eokbu.level.hangul], at)

    def test_app_screen_uses_the_same_judgment(self):
        data = json.loads(bridge.call("chart", json.dumps(
            {"year": 1983, "month": 7, "day": 18, "hour": 6, "minute": 30, "gender": "남", "city": "서울"})))["data"]
        level = data["yongsin"]["strength"]["level"]["hangul"]
        self.assertEqual(level, "신강")
        self.assertIn(f"({level})", data["readings"]["ilgan"])


if __name__ == "__main__":
    unittest.main()
