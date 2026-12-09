import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import prepare_taco as p


def test_coco_to_yolo():
    assert p.coco_to_yolo([10, 20, 30, 40], 100, 200) == (0.25, 0.2, 0.3, 0.2)
    assert p.coco_to_yolo([90, 0, 50, 10], 100, 100) == (0.95, 0.05, 0.1, 0.1)  # clip
    assert p.coco_to_yolo([200, 0, 5, 5], 100, 100) is None


def test_mapping():
    cats = [{"id": 5, "name": "Clear plastic bottle"}, {"id": 6, "name": "Glass bottle"},
            {"id": 7, "name": "Cigarette"}]
    m = p.build_cat_map(cats)
    assert m == {5: 0, 6: 7}
    assert set(p.TACO_MAP.values()) <= set(p.CLASSES)


def test_split():
    s = p.split_images(list(range(100)))
    assert [len(s[k]) for k in ("train", "val", "test")] == [70, 15, 15]
    assert s == p.split_images(list(range(100)))
