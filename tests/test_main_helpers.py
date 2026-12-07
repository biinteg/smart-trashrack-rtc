import sys
from pathlib import Path
import numpy as np
sys.path.append(str(Path(__file__).resolve().parent.parent))
import main as m

ROI = [[0.0, 0.0], [0.5, 0.0], [0.5, 0.5], [0.0, 0.5]]


def det(box):
    return {"box": box, "class_name": "kaca"}


def test_filter_in_roi():
    inside, outside = det([10, 10, 30, 30]), det([150, 150, 190, 190])
    assert m.filter_in_roi([inside, outside], ROI, (200, 200, 3)) == [inside]
    assert m.filter_in_roi([inside, outside], None, (200, 200, 3)) == [inside, outside]


def test_write_atomic(tmp_path):
    out = tmp_path / "latest.jpg"
    assert m.write_atomic(out, np.zeros((8, 8, 3), np.uint8))
    assert out.exists() and not (tmp_path / "latest.tmp.jpg").exists()
