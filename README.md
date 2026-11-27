# 🌊 Smart Trashrack RTC (Real-Time Monitoring)
### Implementasi Algoritma YOLO pada ESP32-CAM untuk Deteksi dan Klasifikasi Sampah Sungai secara Real-Time

Sistem cerdas pemantauan tumpukan sampah sungai pada saringan pintu air (*trash rack*) berbasis **Computer Vision (YOLO)** dan sensor visual **ESP32-CAM (OV2640)**. Dilengkapi antarmuka web modern yang dideploy di **Vercel** (`https://smart-trashrack-rtc-umber.vercel.app`).

---

## 🎯 6 Kelas Sampah yang Dideteksi (Tabel 2.2 Proposal)

| No | Kelas | Kategori | Ciri Visual / Contoh |
|:---|:---|:---|:---|
| 1 | `botol_plastik` | Anorganik | Botol air mineral, botol minuman, silinder, memantulkan cahaya |
| 2 | `kantong_plastik` | Anorganik | Kantong kresek, plastik pembungkus, bentuk lembaran tak beraturan |
| 3 | `styrofoam` | Anorganik | Wadah makanan, potongan gabus putih, mengapung tinggi di air |
| 4 | `kaleng_logam` | Anorganik | Kaleng minuman, kaleng makanan, silinder logam mengilap |
| 5 | `sampah_organik` | Organik | Daun, ranting, batang tanaman, eceng gondok |
| 6 | `kemasan_sachet` | Anorganik | Bungkus mie instan, sachet kopi, sampo, warna mencolok |

**Target Performa Model**: $\text{mAP@0.5} \ge 80\% - 90\%$ dengan kecepatan inferensi $\ge 5 \text{ FPS}$.

---

## ⚡ Deployment Web Vercel
Aplikasi web pemantau saringan pintu air telah aktif dan dapat diakses publik:
👉 **[smart-trashrack-rtc-umber.vercel.app](https://smart-trashrack-rtc-umber.vercel.app)**

---

## 📁 Struktur Direktori Standar Proyek

```text
smart-trashrack-rtc/
├── public/                   # Frontend Web Modern Vercel (HTML5, Tailwind CSS, JS)
│   ├── index.html            # Dashboard pemantauan saringan pintu air & 6 kelas sampah
│   ├── css/style.css         # Styling kustom & animasi
│   └── js/app.js             # Simulasi deteksi 6 kelas, kanvas anotasi, & riwayat
├── vercel.json               # Konfigurasi routing deployment Vercel
├── config/
│   ├── config.yaml           # Pengaturan 6 kelas, IP ESP32-CAM, ambang batas ROI rack
│   └── settings.py           # Loader konfigurasi & variabel environment (.env)
├── data/
│   ├── raw/                  # Foto mentah hasil akuisisi ESP32-CAM (.gitignored)
│   ├── samples/              # 1-2 sampel foto kecil untuk testing awal tim
│   └── processed/            # Hasil anotasi/snapshot deteksi (.gitignored)
├── database/
│   ├── schema.sql            # Skema tabel SQLite (detection_logs)
│   └── logs.db               # Database SQLite lokal (.gitignored)
├── models/
│   ├── weights/              # File bobot model YOLO (*.pt) (.gitignored)
│   └── model_info.md         # Catatan versi model, mAP, & tautan unduh Cloud Drive
├── scripts/                  # Skrip utilitas riset & otomasi
│   ├── collect_dataset.py    # Skrip pengambilan citra otomatis dari ESP32-CAM (Kode 3.1)
│   └── train_yolo.py         # Skrip pelatihan transfer learning YOLO di Colab/GPU (Kode 3.2)
├── src/                      # Source code modular
│   ├── __init__.py
│   ├── detector/             # Modul inferensi YOLO & kalkulasi persentase sampah
│   │   ├── __init__.py
│   │   ├── yolo_detector.py
│   │   └── rack_analyzer.py
│   ├── database/             # Modul interaksi database SQLite
│   │   ├── __init__.py
│   │   └── db_manager.py
│   └── utils/                # Fungsi pembantu (visualisasi, handler kamera ESP32-CAM)
│       ├── __init__.py
│       ├── camera.py
│       └── visualizer.py
├── tests/                    # Pengujian otomatis (Unit Tests)
│   └── test_detector.py
├── .env.example              # Template variabel rahasia / IP ESP32-CAM
├── .gitignore                # Proteksi berkas besar (*.pt, *.db, dataset)
├── .vercelignore             # Berkas yang diabaikan saat deployment Vercel
├── detector.py               # Facade runner sistem deteksi 6 kelas AI
├── requirements.txt          # Daftar dependensi library Python
└── README.md                 # Dokumentasi proyek & panduan tim
```

---

## 📸 Pengumpulan Dataset dari ESP32-CAM (Kode 3.1)
Jalankan skrip ini untuk mengoleksi foto lapangan secara otomatis dari ESP32-CAM ke folder `data/raw/`:
```bash
python scripts/collect_dataset.py --ip 192.168.1.50 --interval 3
```

---

## 🚀 Pelatihan Model YOLO (Transfer Learning - Kode 3.2)
Gunakan skrip ini di Google Colab (GPU T4) atau server lokal ber-GPU:
```bash
python scripts/train_yolo.py --data data/data.yaml --model yolo26n.pt --epochs 150 --batch 16
```
Hasil pelatihan (bobot terbaik) otomatis disimpan di `models/weights/best_sampah.pt`.

---

## 🧪 Menjalankan Unit Test
Pastikan logika detektor dan kalkulator 6 kelas berjalan dengan baik:
```bash
pytest tests/
```
