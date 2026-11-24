# 🧠 Model YOLO & Weights Registry

Folder ini digunakan untuk meletakkan file bobot model AI (`best.pt`, `yolov8n.pt`, dsb.).

---

> ⚠️ **PENTING UNTUK ANGGOTA TIM**:  
> File `.pt` atau `.onnx` memiliki ukuran yang cukup besar (biasanya puluhan hingga ratusan MB).  
> **Jangan pernah mem-push file `.pt` langsung ke Git repository** agar clone repository tetap cepat dan ringan.  
> Gunakan link cloud storage berikut untuk mengunduh bobot model terbaru.

---

## 📌 Model Aktif Saat Ini
- **Model Architecture**: YOLOv8 (Ultralytics)
- **Target File**: `models/weights/best.pt`
- **Classes**: `[trash, plastic_bottle, debris, wood]`
- **Input Resolution**: 640x640
- **mAP50**: *(Tuliskan skor mAP di sini, misal: 0.87)*
- **Tautan Download Cloud**: `[Tautan Google Drive / Hugging Face tim]`

## 🚀 Petunjuk Setup untuk Anggota Tim Baru
1. Unduh file model `best.pt` dari tautan cloud di atas (atau gunakan model pretrained sementara seperti `yolov8n.pt`).
2. Pindahkan file tersebut ke folder:
   ```bash
   smart-trashrack-rtc/models/weights/best.pt
   ```
3. Pastikan konfigurasi di `config/config.yaml` atau `.env` mengarah ke path file model tersebut.
