"""
detector.py - Skrip simulasi pemrosesan AI untuk deteksi sampah pada Trash Rack.
Menyimulasikan deteksi sampah Organik & Anorganik beserta estimasi persentase luas tutupannya.
"""

import random
from typing import Dict, Any, List, Tuple
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def simulate_detection(image_input, seed: int = None) -> Dict[str, Any]:
    """
    Fungsi dummy untuk menyimulasikan deteksi sampah Organik & Anorganik.
    
    Args:
        image_input: PIL.Image atau numpy.ndarray
        seed: Optional integer untuk reproduktibilitas
        
    Returns:
        dict berisi:
            - 'annotated_image': PIL.Image dengan anotasi bounding box & label
            - 'organic_percentage': float (persentase tutupan sampah organik)
            - 'inorganic_percentage': float (persentase tutupan sampah anorganik)
            - 'total_percentage': float (total tutupan sampah)
            - 'organic_count': int (jumlah objek sampah organik)
            - 'inorganic_count': int (jumlah objek sampah anorganik)
            - 'status': str ('NORMAL', 'WASPADA', 'BAHAYA')
            - 'detections': List[dict] rincian bounding box dan confidence
    """
    if seed is not None:
        random.seed(seed)
        np.random.seed(seed)

    # Konversi input ke PIL Image
    if isinstance(image_input, np.ndarray):
        pil_img = Image.fromarray(image_input).convert("RGB")
    elif isinstance(image_input, Image.Image):
        pil_img = image_input.convert("RGB")
    else:
        raise ValueError("image_input harus berupa PIL.Image atau numpy.ndarray")

    width, height = pil_img.size
    total_area = float(width * height)

    # Buat salinan gambar untuk dianotasi
    annotated_img = pil_img.copy()
    draw = ImageDraw.Draw(annotated_img, "RGBA")

    # Kategori simulasi sampah
    organic_labels = ["Organik: Ranting Kayu", "Organik: Dedaunan", "Organik: Eceng Gondok", "Organik: Limbah Batang"]
    inorganic_labels = ["Anorganik: Botol Plastik", "Anorganik: Kantong Kresek", "Anorganik: Cup Plastik", "Anorganik: Styrofoam", "Anorganik: Kaleng"]

    # Tentukan jumlah objek dummy secara acak
    num_organic = random.randint(2, 6)
    num_inorganic = random.randint(2, 7)

    detections: List[Dict[str, Any]] = []
    organic_area_acc = 0.0
    inorganic_area_acc = 0.0

    # Skema warna (RGBA):
    # Organik: Hijau Emerald
    color_organic_outline = (46, 204, 113, 255)
    color_organic_fill = (46, 204, 113, 60)
    # Anorganik: Oranye / Merah Coral
    color_inorganic_outline = (231, 76, 60, 255)
    color_inorganic_fill = (231, 76, 60, 60)

    # Zona umum sampah menumpuk di trash rack (bagian tengah ke bawah frame)
    rack_ymin = int(height * 0.20)
    rack_ymax = int(height * 0.90)
    rack_xmin = int(width * 0.05)
    rack_xmax = int(width * 0.95)

    # 1. Simulasikan Sampah Organik
    for _ in range(num_organic):
        bw = random.randint(int(width * 0.08), int(width * 0.25))
        bh = random.randint(int(height * 0.08), int(height * 0.22))
        x1 = random.randint(rack_xmin, max(rack_xmin + 1, rack_xmax - bw))
        y1 = random.randint(rack_ymin, max(rack_ymin + 1, rack_ymax - bh))
        x2 = min(width - 2, x1 + bw)
        y2 = min(height - 2, y1 + bh)

        conf = round(random.uniform(0.78, 0.97), 2)
        label_text = f"{random.choice(organic_labels)} ({int(conf * 100)}%)"

        # Gambar box dan fill
        draw.rectangle([x1, y1, x2, y2], fill=color_organic_fill, outline=color_organic_outline, width=3)
        # Background teks label
        draw.rectangle([x1, max(0, y1 - 20), x1 + len(label_text) * 8 + 10, y1], fill=(39, 174, 96, 230))
        draw.text((x1 + 4, max(2, y1 - 18)), label_text, fill=(255, 255, 255, 255))

        area = (x2 - x1) * (y2 - y1)
        organic_area_acc += area
        detections.append({
            "category": "Organik",
            "label": label_text,
            "confidence": conf,
            "bbox": [x1, y1, x2, y2]
        })

    # 2. Simulasikan Sampah Anorganik
    for _ in range(num_inorganic):
        bw = random.randint(int(width * 0.06), int(width * 0.22))
        bh = random.randint(int(height * 0.06), int(height * 0.20))
        x1 = random.randint(rack_xmin, max(rack_xmin + 1, rack_xmax - bw))
        y1 = random.randint(rack_ymin, max(rack_ymin + 1, rack_ymax - bh))
        x2 = min(width - 2, x1 + bw)
        y2 = min(height - 2, y1 + bh)

        conf = round(random.uniform(0.80, 0.99), 2)
        label_text = f"{random.choice(inorganic_labels)} ({int(conf * 100)}%)"

        # Gambar box dan fill
        draw.rectangle([x1, y1, x2, y2], fill=color_inorganic_fill, outline=color_inorganic_outline, width=3)
        # Background teks label
        draw.rectangle([x1, max(0, y1 - 20), x1 + len(label_text) * 8 + 10, y1], fill=(192, 57, 43, 230))
        draw.text((x1 + 4, max(2, y1 - 18)), label_text, fill=(255, 255, 255, 255))

        area = (x2 - x1) * (y2 - y1)
        inorganic_area_acc += area
        detections.append({
            "category": "Anorganik",
            "label": label_text,
            "confidence": conf,
            "bbox": [x1, y1, x2, y2]
        })

    # Area acuan Trash Rack (estimasi 75% dari luas total frame)
    effective_rack_area = total_area * 0.75

    # Hitung persentase tutupan
    raw_org_pct = (organic_area_acc / effective_rack_area) * 100.0
    raw_inorg_pct = (inorganic_area_acc / effective_rack_area) * 100.0

    # Normalisasi agar realistis (total max 98%)
    organic_percentage = round(min(55.0, raw_org_pct), 1)
    inorganic_percentage = round(min(55.0, raw_inorg_pct), 1)
    total_percentage = round(min(98.0, organic_percentage + inorganic_percentage), 1)

    # Tentukan Status Pintu Air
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
        "organic_count": num_organic,
        "inorganic_count": num_inorganic,
        "status": status,
        "detections": detections
    }

if __name__ == "__main__":
    # Test simulasi sederhana
    dummy_canvas = Image.new("RGB", (640, 480), color=(100, 140, 170))
    result = simulate_detection(dummy_canvas)
    print("=== Hasil Deteksi Dummy ===")
    print(f"Organik: {result['organic_percentage']}% ({result['organic_count']} objek)")
    print(f"Anorganik: {result['inorganic_percentage']}% ({result['inorganic_count']} objek)")
    print(f"Total Tutupan: {result['total_percentage']}%")
    print(f"Status: {result['status']}")
