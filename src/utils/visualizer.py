from typing import List, Dict, Any
import cv2
import numpy as np

def draw_roi(frame: np.ndarray, polygon: List[List[float]], color=(0, 255, 255), thickness=2) -> np.ndarray:
    """Menggambar polygon area trash rack (ROI) pada frame."""
    if not polygon or len(polygon) < 3:
        return frame
    
    h, w = frame.shape[:2]
    pts = np.array([[int(p[0] * w), int(p[1] * h)] for p in polygon], np.int32)
    pts = pts.reshape((-1, 1, 2))
    
    annotated = frame.copy()
    cv2.polylines(annotated, [pts], isClosed=True, color=color, thickness=thickness)
    cv2.putText(
        annotated,
        "TRASH RACK AREA",
        (pts[0][0][0], max(20, pts[0][0][1] - 10)),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.6,
        color,
        2
    )
    return annotated

def draw_detections(
    frame: np.ndarray,
    detections: List[Dict[str, Any]],
    box_color=(0, 0, 255),
    text_color=(255, 255, 255)
) -> np.ndarray:
    """Menggambar kotak deteksi dan label kelas pada frame."""
    annotated = frame.copy()
    
    for det in detections:
        box = [int(v) for v in det["box"]]
        conf = det.get("confidence", 0.0)
        label = f"{det.get('class_name', 'trash')} {conf:.2f}"
        
        # Gambar kotak
        cv2.rectangle(annotated, (box[0], box[1]), (box[2], box[3]), box_color, 2)
        
        # Background teks label
        (t_w, t_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(annotated, (box[0], max(0, box[1] - 20)), (box[0] + t_w, box[1]), box_color, -1)
        cv2.putText(
            annotated,
            label,
            (box[0], max(15, box[1] - 5)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            text_color,
            1
        )
        
    return annotated
