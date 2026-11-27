"""
train_yolo.py - Skrip Pelatihan Transfer Learning YOLO untuk Sampah Sungai
Berdasarkan Tabel 3.6 & Kode 3.2 Proposal Penelitian:
"Pelatihan Model YOLO (Transfer Learning) dengan pustaka Ultralytics"
"""

import os
import argparse
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

def train_model(
    data_yaml: str,
    base_model: str = "yolo26n.pt",
    epochs: int = 150,
    batch_size: int = 16,
    imgsz: int = 640,
    patience: int = 30,
    project_name: str = "runs_sampah",
    exp_name: str = "yolo_sampah_v1"
):
    """
    Melatih model YOLO dengan dataset sampah sungai.
    """
    try:
        from ultralytics import YOLO
    except ImportError:
        print("[ERROR] Pustaka 'ultralytics' belum terinstall. Jalankan: pip install ultralytics")
        return

    print("=" * 60)
    print("🚀 Ultralytics YOLO Training - Smart Trashrack RTC")
    print(f"Base Model    : {base_model} (Pembanding: yolov8n.pt / yolo11n.pt)")
    print(f"Dataset YAML  : {data_yaml}")
    print(f"Target Epochs : {epochs} (Patience early stopping: {patience})")
    print(f"Resolusi Citra: {imgsz}x{imgsz}")
    print(f"Batch Size    : {batch_size}")
    print("=" * 60)

    # 1. Inisialisasi Model Pralatih (Transfer Learning dari COCO)
    model = YOLO(base_model)

    # 2. Pelatihan Model sesuai Hiperparameter Tabel 3.6 Proposal
    results = model.train(
        data=data_yaml,
        epochs=epochs,
        patience=patience,
        imgsz=imgsz,
        batch=batch_size,
        optimizer="auto",
        cos_lr=True,
        close_mosaic=10,
        project=project_name,
        name=exp_name,
        verbose=True
    )

    # 3. Evaluasi Performa pada Data Test (Tabel 3.7 Kriteria Keberhasilan)
    print("\n🔍 Mengevaluasi performa model pada data TEST...")
    metrics = model.val(data=data_yaml, split="test")

    map50 = metrics.box.map50
    map50_95 = metrics.box.map
    precision = metrics.box.mp
    recall = metrics.box.mr

    print("=" * 60)
    print("📊 HASIL EVALUASI MODEL:")
    print(f"mAP@0.5  (Target >= 0.80) : {map50:.4f}")
    print(f"mAP@0.5:0.95              : {map50_95:.4f}")
    print(f"Precision                 : {precision:.4f}")
    print(f"Recall                    : {recall:.4f}")
    print("=" * 60)

    # 4. Salin bobot terbaik ke direktori models/weights/
    best_weight_path = Path(project_name) / exp_name / "weights" / "best.pt"
    dest_path = BASE_DIR / "models" / "weights" / "best_sampah.pt"
    if best_weight_path.exists():
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        import shutil
        shutil.copy(best_weight_path, dest_path)
        print(f"✅ Bobot terbaik berhasil disimpan ke: {dest_path}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Training YOLO untuk Deteksi Sampah Sungai")
    parser.add_argument("--data", type=str, default="data/data.yaml", help="Path ke data.yaml hasil ekspor Roboflow")
    parser.add_argument("--model", type=str, default="yolo26n.pt", help="Varian model YOLO: yolo26n.pt, yolo11n.pt, yolov8n.pt")
    parser.add_argument("--epochs", type=int, default=150, help="Jumlah epoch pelatihan (default: 150)")
    parser.add_argument("--batch", type=int, default=16, help="Batch size (default: 16)")
    parser.add_argument("--imgsz", type=int, default=640, help="Ukuran resolusi masukan (default: 640)")
    args = parser.parse_args()

    train_model(
        data_yaml=args.data,
        base_model=args.model,
        epochs=args.epochs,
        batch_size=args.batch,
        imgsz=args.imgsz
    )
