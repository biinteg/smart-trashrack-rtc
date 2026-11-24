from typing import List, Dict, Any, Tuple
import numpy as np

class RackAnalyzer:
    """Modul untuk menganalisis area trash rack dan menghitung persentase tumpukan sampah."""

    def __init__(self, normal_thresh: float = 30.0, warning_thresh: float = 70.0):
        self.normal_thresh = normal_thresh
        self.warning_thresh = warning_thresh

    def calculate_box_area(self, box: List[float]) -> float:
        """Menghitung luas bounding box [x1, y1, x2, y2]."""
        x1, y1, x2, y2 = box
        width = max(0.0, x2 - x1)
        height = max(0.0, y2 - y1)
        return width * height

    def calculate_trash_percentage(
        self,
        detections: List[Dict[str, Any]],
        frame_shape: Tuple[int, int],
        roi_polygon: List[List[float]] = None
    ) -> float:
        """
        Menghitung persentase cakupan sampah pada area rack.
        
        Args:
            detections: List deteksi dari TrashDetector
            frame_shape: (height, width)
            roi_polygon: Polygon titik normalisasi [x, y] untuk area trash rack
            
        Returns:
            Persentase tumpukan sampah (0.0 - 100.0)
        """
        h, w = frame_shape[:2]
        total_frame_area = float(h * w)

        if total_frame_area <= 0:
            return 0.0

        # Jika ada ROI yang ditentukan
        if roi_polygon and len(roi_polygon) >= 3:
            # Menggunakan bounding box dari ROI polygon sebagai estimasi luas rack
            xs = [pt[0] * w for pt in roi_polygon]
            ys = [pt[1] * h for pt in roi_polygon]
            roi_area = (max(xs) - min(xs)) * (max(ys) - min(ys))
            rack_area = max(1.0, roi_area)
        else:
            rack_area = total_frame_area

        # Hitung estimasi luas akumulasi sampah dari bounding box
        total_trash_area = 0.0
        for det in detections:
            total_trash_area += self.calculate_box_area(det["box"])

        # Cegah nilai lebih dari 100% karena tumpukan overlapping box
        percentage = (total_trash_area / rack_area) * 100.0
        return min(100.0, round(percentage, 2))

    def determine_status(self, percentage: float) -> str:
        """Menentukan status peringatan berdasarkan persentase sampah."""
        if percentage < self.normal_thresh:
            return "NORMAL"
        elif percentage < self.warning_thresh:
            return "WARNING"
        else:
            return "CRITICAL"
