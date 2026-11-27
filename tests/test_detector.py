import pytest
import sys
from pathlib import Path
from PIL import Image

# Setup path
sys.path.append(str(Path(__file__).resolve().parent.parent))

from detector import simulate_detection
from src.detector.rack_analyzer import RackAnalyzer

def test_simulate_detection():
    canvas = Image.new("RGB", (640, 480), color=(50, 100, 150))
    result = simulate_detection(canvas, seed=42)
    
    assert "annotated_image" in result
    assert "organic_percentage" in result
    assert "inorganic_percentage" in result
    assert "total_percentage" in result
    assert "status" in result
    assert "class_counts" in result
    assert result["status"] in ["NORMAL", "WASPADA", "BAHAYA"]
    assert result["organic_percentage"] >= 0.0
    assert result["inorganic_percentage"] >= 0.0
    assert result["total_percentage"] <= 100.0

    # Pastikan 6 kelas proposal tersedia di dictionary hitungan
    expected_classes = ["botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik", "kemasan_sachet"]
    for cls in expected_classes:
        assert cls in result["class_counts"]

def test_calculate_box_area():
    analyzer = RackAnalyzer()
    box = [10.0, 20.0, 60.0, 70.0]
    expected_area = (60.0 - 10.0) * (70.0 - 20.0)  # 50 * 50 = 2500.0
    assert analyzer.calculate_box_area(box) == expected_area

def test_determine_status():
    analyzer = RackAnalyzer(normal_thresh=30.0, warning_thresh=70.0)
    assert analyzer.determine_status(15.0) == "NORMAL"
    assert analyzer.determine_status(50.0) == "WARNING"
    assert analyzer.determine_status(85.0) == "CRITICAL"
