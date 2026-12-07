import sys
from pathlib import Path
from types import SimpleNamespace as NS
sys.path.append(str(Path(__file__).resolve().parent.parent))
from src.detector.yolo_detector import COCO_TO_PROJECT, TrashDetector


class FakeBox:
    def __init__(self, cls):
        self.xyxy, self.conf, self.cls = [NS(tolist=lambda: [0, 0, 10, 10])], [0.9], [cls]


def test_only_trash_classes_kept():
    d = TrashDetector.__new__(TrashDetector)
    d.conf_thresh = d.iou_thresh = 0.5
    names = {0: "bed", 1: "bottle", 2: "banana", 3: "kaleng_logam", 4: "cup", 5: "wine glass"}
    d.model = NS(predict=lambda **k: [NS(boxes=[FakeBox(i) for i in names], names=names)])
    assert [x["class_name"] for x in d.detect(None)] == ["botol_plastik", "sampah_organik", "kaleng_logam", "gelas_plastik", "kaca"]


def test_non_trash_not_mapped():
    assert "potted plant" not in COCO_TO_PROJECT and "book" not in COCO_TO_PROJECT
    d = TrashDetector.__new__(TrashDetector)
    d.conf_thresh = d.iou_thresh = 0.5
    names = {0: "potted plant", 1: "book"}
    d.model = NS(predict=lambda **k: [NS(boxes=[FakeBox(i) for i in names], names=names)])
    assert d.detect(None) == []
