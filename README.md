# 🌊 Smart Trashrack RTC (Real-Time Monitoring)

Sistem pemantauan cerdas berbasis Computer Vision (YOLO) untuk mendeteksi serta menghitung persentase tumpukan sampah pada saringan air (*trash rack*) secara real-time, siap dideploy ke **Vercel** maupun dijalankan secara lokal.

---

## ⚡ Deployment Cepat ke Vercel (1-Click)
Aplikasi web ini telah dikonfigurasi dengan [`vercel.json`](vercel.json) dan direktori [`public/`](public/):
1. Buka [vercel.com/new](https://vercel.com/new) dan hubungkan akun GitHub Anda.
2. Impor repositori **`biinteg/smart-trashrack-rtc`**.
3. Klik **Deploy**. Website akan langsung aktif dalam hitungan detik!

---

## 📁 Struktur Direktori Standar Proyek

```text
smart-trashrack-rtc/
├── public/                   # Frontend Web Modern untuk Vercel (HTML5, Tailwind CSS, JS)
│   ├── index.html            # Dashboard pemantauan pintu air
│   ├── css/style.css         # Styling kustom & animasi
│   └── js/app.js             # Simulasi deteksi AI, kanvas anotasi, & riwayat
├── vercel.json               # Konfigurasi routing deployment Vercel
├── config/
│   ├── config.yaml           # Parameter deteksi, ambang batas ROI rack, resolusi kamera
│   └── settings.py           # Loader konfigurasi & variabel environment (.env)
├── data/
│   ├── raw/                  # Foto mentah sampah lapangan (.gitignored, ukuran besar)
│   ├── samples/              # 1-2 sampel foto kecil untuk testing tim (bisa di-commit)
│   └── processed/            # Hasil anotasi/snapshot deteksi (.gitignored)
├── database/
│   ├── schema.sql            # Skema tabel SQLite (detection_logs)
│   └── logs.db               # Database SQLite lokal (.gitignored agar tidak konflik)
├── models/
│   ├── weights/              # File bobot model YOLO (*.pt) (.gitignored)
│   └── model_info.md         # Catatan versi model, mAP, & tautan unduh Cloud Drive
├── src/                      # Source code modular
│   ├── __init__.py
│   ├── detector/             # Modul inferensi YOLO & kalkulasi persentase sampah
│   │   ├── __init__.py
│   │   ├── yolo_detector.py
│   │   └── rack_analyzer.py
│   ├── database/             # Modul interaksi database SQLite
│   │   ├── __init__.py
│   │   └── db_manager.py
│   └── utils/                # Fungsi pembantu (visualisasi, kamera RTSP/stream)
│       ├── __init__.py
│       ├── camera.py
│       └── visualizer.py
├── tests/                    # Pengujian otomatis (Unit Tests)
│   └── test_detector.py
├── .env.example              # Template variabel rahasia / IP kamera
├── .gitignore                # Proteksi agar file besar, model .pt, & db tidak ter-push
├── .vercelignore             # File yang diabaikan saat deployment Vercel
├── detector.py               # Facade runner sistem deteksi AI
├── requirements.txt          # Daftar dependensi library Python
└── README.md                 # Dokumentasi proyek & panduan tim
```

---

## 👥 Pembagian Tugas & Fokus Kerja Tim

| Peran Tim | Folder Kerja Utama | Tanggung Jawab |
| :--- | :--- | :--- |
| **AI / Computer Vision** | `src/detector/`, `models/` | Melatih model YOLO, fine-tuning bobot, mengunggah model ke Cloud Drive, serta kalibrasi rumus kalkulasi sampah. |
| **Frontend Web (Vercel)** | `public/` | Mengembangkan tata letak dashboard web, kanvas deteksi, metrik real-time, dan tampilan visual. |
| **Backend & Database** | `src/database/`, `database/` | Mengelola skema SQL, logging performa deteksi, serta optimasi query riwayat. |
| **IoT / Kamera / Stream** | `src/utils/camera.py`, `config/` | Integrasi RTSP kamera lapangan, optimasi bitrate video, dan penyesuaian Region of Interest (ROI). |

---

## 🚀 Panduan Memulai (Setup Langkah demi Langkah)

### 1. Clone Repository & Masuk ke Folder
```bash
git clone <URL_REPOSITORY_TIM>
cd smart-trashrack-rtc
```

### 2. Buat & Aktifkan Virtual Environment (Python 3.10+)
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux / macOS
python3 -m venv venv
source venv/bin/activate
```

### 3. Instal Dependensi
```bash
pip install -r requirements.txt
```

### 4. Setup File Environment
Salin template `.env.example` menjadi `.env`:
```bash
# Windows
copy .env.example .env

# Linux / macOS
cp .env.example .env
```

### 5. Letakkan Bobot Model AI (`.pt`)
- Unduh bobot model dari link yang tertera di [`models/model_info.md`](models/model_info.md).
- Simpan file tersebut di `models/weights/best.pt`.
- *(Jika file belum tersedia, sistem otomatis menggunakan `yolov8n.pt` sebagai fallback)*.

### 6. Menjalankan Dashboard Web
- **Di Vercel (Produksi / Cloud)**: Buka tautan URL deployment Vercel Anda (misal: `https://smart-trashrack-rtc-umber.vercel.app`).
- **Secara Lokal**: Cukup buka berkas [`public/index.html`](public/index.html) langsung di browser Anda, atau jalankan web server lokal:
  ```bash
  python -m http.server 3000 --directory public
  ```
  Lalu buka `http://localhost:3000`.

---

## 🧪 Menjalankan Unit Test
Pastikan logika detektor dan kalkulator berjalan dengan baik:
```bash
pytest tests/
```

---

## 🛡️ Aturan Kolaborasi Git (Git Hygiene)
1. **Jangan Commit Bobot Model (`*.pt`) & File Dataset Besar (`data/raw/`)**:  
   Gunakan Google Drive / OneDrive tim untuk berbagi dataset dan model. File-file ini sudah masuk ke `.gitignore`.
2. **Jangan Commit File Database (`database/*.db`)**:  
   Setiap anggota tim akan membuat database lokal otomatis dari `database/schema.sql`.
3. **Gunakan Fitur Branching**:  
   - `feature/ai-detector` untuk pengerjaan modul deteksi AI.
   - `feature/ui-dashboard` untuk pengembangan antarmuka web.
   - `feature/rtsp-camera` untuk koneksi stream kamera.
