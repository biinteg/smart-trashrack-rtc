"""
detector.py - Skrip pemrosesan AI untuk deteksi & klasifikasi sampah sungai pada Trash Rack.
Sesuai Tabel 2.2 Proposal Penelitian:
6 Kelas: botol_plastik, kantong_plastik, styrofoam, kaleng_logam, sampah_organik, kemasan_sachet
"""

import random
from typing import Dict, Any, List
import numpy as np
from PIL import Image, ImageDraw

PROPOSAL_CLASSES = [
    {"name": "botol_plastik", "category": "anorganik", "color_box": (59, 130, 246, 255), "color_fill": (59, 130, 246, 60)},
    {"name": "kantong_plastik", "category": "anorganik", "color_box": (236, 72, 153, 255), "color_fill": (236, 72, 153, 60)},
    {"name": "styrofoam", "category": "anorganik", "color_box": (249, 115, 22, 255), "color_fill": (249, 115, 22, 60)},
    {"name": "kaleng_logam", "category": "anorganik", "color_box": (168, 85, 247, 255), "color_fill": (168, 85, 247, 60)},
    {"name": "sampah_organik", "category": "organik", "color_box": (16, 185, 129, 255), "color_fill": (16, 185, 129, 60)},
    {"name": "kemasan_sachet", "category": "anorganik", "color_box": (239, 68, 68, 255), "color_fill": (239, 68, 68, 60)},
]

def simulate_detection(image_input, seed: int = None) -> Dict[str, Any]:
    """
    Fungsi simulasi deteksi 6 kelas sampah sungai berbasis YOLO.
    
    Args:
        image_input: PIL.Image atau numpy.ndarray
        seed: Optional integer untuk reproduktibilitas
        
    Returns:
        dict berisi hasil anotasi citra, persentase tutupan, status, dan hitungan per kelas.
    """
    if seed is not None:
        random.seed(seed)
        np.random.seed(seed)

    if isinstance(image_input, np.ndarray):
        pil_img = Image.fromarray(image_input).convert("RGB")
    elif isinstance(image_input, Image.Image):
        pil_img = image_input.convert("RGB")
    else:
        raise ValueError("image_input harus berupa PIL.Image atau numpy.ndarray")

    width, height = pil_img.size
    annotated_img = pil_img.copy()
    draw = ImageDraw.Draw(annotated_img, "RGBA")

    rack_ymin = int(height * 0.15)
    rack_ymax = int(height * 0.88)
    rack_xmin = int(width * 0.08)
    rack_xmax = int(width * 0.92)

    detections: List[Dict[str, Any]] = []
    class_counts = {cls["name"]: 0 for cls in PROPOSAL_CLASSES}
    organic_area_acc = 0.0
    inorganic_area_acc = 0.0

    num_objects = random.randint(4, 9)

    for _ in range(num_objects):
        cls = random.choice(PROPOSAL_CLASSES)
        class_counts[cls["name"]] += 1

        bw = random.randint(int(width * 0.08), int(width * 0.22))
        bh = random.randint(int(height * 0.07), int(height * 0.20))
        x1 = random.randint(rack_xmin, max(rack_xmin + 1, rack_xmax - bw))
        y1 = random.randint(rack_ymin, max(rack_ymin + 1, rack_ymax - bh))
        x2 = min(width - 2, x1 + bw)
        y2 = min(height - 2, y1 + bh)

        conf = round(random.uniform(0.80, 0.98), 2)
        label_text = f"{cls['name']} {int(conf * 100)}%"

        # Gambar box dan fill
        draw.rectangle([x1, y1, x2, y2], fill=cls["color_fill"], outline=cls["color_box"], width=3)
        # Background teks label
        draw.rectangle([x1, max(0, y1 - 20), x1 + len(label_text) * 7 + 10, y1], fill=cls["color_box"])
        draw.text((x1 + 4, max(2, y1 - 16)), label_text, fill=(255, 255, 255, 255))

        area = (x2 - x1) * (y2 - y1)
        if cls["category"] == "organik":
            organic_area_acc += area
        else:
            inorganic_area_acc += area

        detections.append({
            "class": cls["name"],
            "category": cls["category"],
            "confidence": conf,
            "bbox": [x1, y1, x2, y2]
        })

    effective_rack_area = (rack_xmax - rackXmin if 'rackXmin' in locals() else (rack_xmax - rack_xmin)) * (rack_ymax - rack_ymin)
    raw_org_pct = (organic_area_acc / effective_rack_area) * 100.0
    raw_inorg_pct = (inorganic_area_acc / effective_rack_area) * 100.0

    organic_percentage = round(min(50.0, raw_org_pct), 1)
    inorganic_percentage = round(min(55.0, raw_inorg_pct), 1)
    total_percentage = round(min(98.0, organic_percentage + inorganic_percentage), 1)

    if total_percentage < 30.0:
        status = "NORMAL"
    elif total_percentage < 70.0:
        status = "WASPADA"
    else:
        status = "BAHAYA"

    return {
        "annotated_image": annotated_img,
        "organic_percentage": organic_percentage,
        "inorganic_percentage": inorganic_percentage,
        "total_percentage": total_percentage,
        "organic_count": class_counts["sampah_organik"],
        "inorganic_count": num_objects - class_counts["sampah_organik"],
        "class_counts": class_counts,
        "status": status,
        "detections": detections
    }

if __name__ == "__main__":
    canvas = Image.new("RGB", (640, 480), color=(30, 40, 50))
    res = simulate_detection(canvas, seed=42)
    print("=== Deteksi 6 Kelas Sampah Sungai (Tabel 2.2 Proposal) ===")
    print(f"Status           : {res['status']}")
    print(f"Total Tutupan    : {res['total_percentage']}%")
    print(f"Tutupan Organik  : {res['organic_percentage']}% ({res['organic_count']} objek)")
    print(f"Tutupan Anorganik: {res['inorganic_percentage']}% ({res['inorganic_count']} objek)")
    print("Rincian per kelas:")
    for k, v in res["class_counts"].items():
        print(f" - {k}: {v} objek")
