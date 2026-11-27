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
├── public/                   # Frontend Web Modern untuk Vercel (HTML5, Tailwind, JS)
│   ├── index.html            # Dashboard antarmuka Vercel
│   ├── css/style.css
│   └── js/app.js             # Deteksi AI simulasi, kanvas anotasi, & riwayat
├── api/                      # Vercel Serverless Functions
│   ├── detect.py
│   └── logs.py
├── vercel.json               # Konfigurasi routing & serverless Vercel
├── .streamlit/
│   └── config.toml           # Pengaturan tema visual & server Streamlit (lokal)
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
│   ├── utils/                # Fungsi pembantu (visualisasi, kamera RTSP/stream)
│   │   ├── __init__.py
│   │   ├── camera.py
│   │   └── visualizer.py
│   └── ui/                   # Komponen tampilan antarmuka Streamlit
│       ├── __init__.py
│       └── components.py
├── tests/                    # Pengujian otomatis (Unit Tests)
│   └── test_detector.py
├── .env.example              # Template variabel rahasia / IP kamera
├── .gitignore                # Proteksi agar file besar, model .pt, & db tidak ter-push
├── streamlit_app.py          # Entry point aplikasi dashboard web Streamlit (opsi lokal)
├── detector.py               # Facade runner sistem deteksi AI
├── requirements.txt          # Daftar dependensi library Python
└── README.md                 # Dokumentasi proyek & panduan tim
```

---

## 👥 Pembagian Tugas & Fokus Kerja Tim

| Peran Tim | Folder Kerja Utama | Tanggung Jawab |
| :--- | :--- | :--- |
| **AI / Computer Vision** | `src/detector/`, `models/` | Melatih model YOLO, fine-tuning bobot, mengunggah model ke Cloud Drive, serta kalibrasi rumus kalkulasi sampah. |
| **Frontend / Streamlit** | `src/ui/`, `streamlit_app.py` | Mengembangkan tata letak dashboard, grafik statistik, metrik real-time, dan tampilan visual. |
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

### 6. Jalankan Aplikasi
```bash
streamlit run streamlit_app.py
```
Akses dashboard di browser melalui `http://localhost:8501`.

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
   - `feature/ai-detector` untuk pengerjaan modul deteksi.
   - `feature/ui-dashboard` untuk pengembangan tampilan Streamlit.
   - `feature/rtsp-camera` untuk koneksi stream kamera.
