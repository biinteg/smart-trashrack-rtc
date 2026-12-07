import os
import warnings
from typing import List, Dict, Any
import numpy as np

PROJECT_CLASSES = {"botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik", "kemasan_sachet",
                   "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan"}

# ponytail: pemetaan kasar nama COCO -> 6 kelas (tanpa analisis warna seperti di web). Ganti dengan best_sampah.pt hasil latihan.
COCO_TO_PROJECT = {
    "bottle": "botol_plastik", "handbag": "kantong_plastik",
    "cup": "gelas_plastik", "wine glass": "kaca", "bowl": "wadah_makanan",
    "banana": "sampah_organik", "apple": "sampah_organik", "orange": "sampah_organik",
    "broccoli": "sampah_organik", "carrot": "sampah_organik",
}


class TrashDetector:
    """Modul detektor sampah berbasis YOLO."""

    def __init__(self, model_path: str = "models/weights/best.pt", conf_thresh: float = 0.45, iou_thresh: float = 0.5):
        self.model_path = model_path
        self.conf_thresh = conf_thresh
        self.iou_thresh = iou_thresh
        self.model = None
        self.using_fallback = False
        self._load_model()

    def _load_model(self):
        """Memuat model YOLO dari path."""
        try:
            from ultralytics import YOLO
            if os.path.exists(self.model_path):
                self.model = YOLO(self.model_path)
            else:
                warnings.warn(f"Model '{self.model_path}' tidak ditemukan. Fallback ke 'yolov8n.pt' (COCO): "
                              "hanya pemetaan kasar, hasil TIDAK akurat untuk sampah. Latih/pasang best.pt.", RuntimeWarning, stacklevel=2)
                self.using_fallback = True
                self.model = YOLO("yolov8n.pt")
        except ImportError:
            raise ImportError("Library 'ultralytics' belum terinstall. Jalankan 'pip install ultralytics'.")
        except Exception as e:
            print(f"[ERROR] Gagal memuat model: {e}")
            self.model = None

    def detect(self, frame: np.ndarray) -> List[Dict[str, Any]]:
        """
        Menjalankan inferensi pada frame gambar.
        
        Returns:
            List dictionary berisi info deteksi:
            [{"box": [x1, y1, x2, y2], "confidence": 0.85, "class_id": 0, "class_name": "trash"}, ...]
        """
        if self.model is None:
            return []

        results = self.model.predict(
            source=frame,
            conf=self.conf_thresh,
            iou=self.iou_thresh,
            verbose=False
        )

        detections = []
        if len(results) > 0:
            result = results[0]
            boxes = result.boxes
            names = result.names
            
            for box in boxes:
                xyxy = box.xyxy[0].tolist()
                conf = float(box.conf[0])
                cls_id = int(box.cls[0])
                raw_name = names.get(cls_id, str(cls_id))
                cls_name = raw_name if raw_name in PROJECT_CLASSES else COCO_TO_PROJECT.get(raw_name)
                if cls_name is None:
                    continue  # bukan sampah (person, bed, dll)
                
                detections.append({
                    "box": xyxy,
                    "confidence": conf,
                    "class_id": cls_id,
                    "class_name": cls_name
                })

        return detections
