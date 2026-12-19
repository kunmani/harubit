"""24절기 시각표(py/fortune_core/solar_terms_data.py)를 만든다 — 1900~2052년.

태양의 겉보기 황경이 15°의 배수가 되는 때를 NASA JPL의 DE421 천체력으로 구한다.
앱에는 만든 표만 들어가며 이 스크립트는 표를 다시 만들 때만 쓴다.

    pip install skyfield
    python scripts/make-solar-terms.py <de421.bsp 경로>
"""
import sys
from datetime import datetime, timedelta
from pathlib import Path

from skyfield import almanac
from skyfield.api import load, load_file
from skyfield.framelib import ecliptic_frame

FIRST, LAST = 1900, 2052
ts = load.timescale()
eph = load_file(sys.argv[1])
earth, sun = eph["earth"], eph["sun"]


def segment(t):
    """황경을 15°씩 나눈 칸. 0 = 소한(285°)."""
    _, lon, _ = earth.at(t).observe(sun).apparent().frame_latlon(ecliptic_frame)
    return ((lon.degrees - 285) % 360 // 15).astype(int)


segment.step_days = 7
times, values = almanac.find_discrete(ts.utc(FIRST, 1, 1), ts.utc(LAST + 1, 1, 1), segment)
# UT1 율리우스일 → 분. 1972년 전에는 UTC(윤초)가 없어 UT1을 쓴다(그 뒤에도 차이는 1초 안쪽).
epoch = datetime(1900, 1, 1)
jd0 = 2415020.5
minutes = [round((ut1 - jd0) * 1440) for ut1 in times.ut1]
assert len(minutes) == (LAST - FIRST + 1) * 24, len(minutes)
assert all(v == i % 24 for i, v in enumerate(values)), "절기 순서가 어긋남"
assert all((epoch + timedelta(minutes=m)).year == FIRST + i // 24 for i, m in enumerate(minutes))

rows = [" ".join(str(m) for m in minutes[i:i + 24]) for i in range(0, len(minutes), 24)]
out = Path(__file__).resolve().parents[1] / "py" / "fortune_core" / "solar_terms_data.py"
out.write_text(
    '"""24절기 시각 — scripts/make-solar-terms.py가 만든 파일이라 직접 고치지 않는다.\n\n'
    "한 줄이 한 해(소한부터 동지까지 24개), 값은 1900-01-01 00:00(UTC)부터 지난 분.\n"
    '"""\n\n'
    f"FIRST_YEAR = {FIRST}\n\n"
    'MINUTES = """\\\n' + "\n".join(rows) + '\n"""\n',
    encoding="utf-8", newline="\n",
)
print(out, len(minutes), out.stat().st_size)
