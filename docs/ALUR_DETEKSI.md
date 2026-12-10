# Alur Kerja AI & Deteksi Sampah — Smart Trashrack RTC

Dokumen ini menjelaskan bagaimana model AI dilatih dan bagaimana sistem (web dan Python) mengenali sampah.
Diagram memakai Mermaid, jadi tampil sebagai gambar di GitHub. Angka diambil dari kode dan hasil evaluasi saat dokumen ditulis.

## 1. Gambaran besar

```mermaid
flowchart LR
    A[Data publik<br/>TACO + SC-FloatWaste] --> B[Siapkan data<br/>prepare_*.py]
    B --> C[Latih YOLO26s<br/>train_custom.py]
    C --> D[best.pt]
    D --> E[Ekspor ONNX]
    D --> F[main.py<br/>kamera + Python]
    E --> G[Website<br/>onnxruntime-web]
    F --> H[(SQLite log +<br/>snapshot)]
    G --> I[Dashboard:<br/>kotak, status, CSV]
```

Dua jalur pemakaian dari model yang sama:
- **Python (`main.py`)**: membaca kamera, menyimpan snapshot dan log ke SQLite.
- **Website**: berjalan penuh di browser pengguna, tanpa mengirim gambar ke server.

## 2. Pelatihan model (offline)

```mermaid
flowchart TD
    S1[TACO<br/>1.174 gambar, foto darat] --> M[Petakan kategori asli<br/>ke 10 kelas proyek]
    S2[SC-FloatWaste Indonesia<br/>482 gambar terpakai, sungai] --> M
    M --> SP[Split per gambar TACO / per sesi SC<br/>70% train, 15% val, 15% test]
    SP --> TR[Latih yolo26s di GPU<br/>maks 150 epoch]
    TR --> ES{30 epoch<br/>tanpa perbaikan?}
    ES -- tidak --> TR
    ES -- ya --> BP[best.pt<br/>epoch dengan mAP50 val tertinggi]
    BP --> EV[Evaluasi di test<br/>mAP50, presisi, recall]
```

| Tahap | Rinci |
|---|---|
| Model awal | `yolo26s.pt` (sudah belajar mengenali bentuk umum), disesuaikan ke 10 kelas |
| Data | TACO (foto sampah darat) + SC-FloatWaste (sampah sungai Indonesia) |
| Split | TACO per gambar. SC per **sesi** (nama berkas tanpa nomor frame), supaya frame mirip tidak bocor ke test |
| Setelan | 640×640, batch 16, `cos_lr`, `close_mosaic=10`, patience 30 |
| Perintah | `venv\Scripts\python.exe scripts\train_custom.py --version v2` |
| Evaluasi | mAP50 (seberapa pas kotak prediksi menimpa kotak label), presisi, recall |

**Kelas (urutan tetap, dipakai di model dan web):** `botol_plastik`, `kantong_plastik`, `styrofoam`, `kaleng_logam`, `sampah_organik`, `kemasan_sachet`, `gelas_plastik`, `kaca`, `kertas_kardus`, `wadah_makanan`.

**Hasil model yang terpasang (v3_s)**, diukur pada test yang sama dengan data latihnya (v2): mAP50 **0,31** di TACO, **0,62** di SC, dan **0,40** gabungan (target proposal 0,80).
Pada test yang lebih ketat (v3, berisi juga sachet dan organik yang tidak dipelajari v3_s) hasilnya 0,31 / 0,43 / 0,34.
Model v4_s (pemetaan SC diperluas) naik di test SC v3 (0,64) tapi turun di TACO (0,24), jadi belum dipasang.

## 3. Website: mode foto

```mermaid
flowchart TD
    A[Pengguna pilih / seret gambar] --> B[Tunggu model dimuat<br/>maks 25 detik]
    B --> C{Model YOLO<br/>tersedia?}
    C -- ya --> D[Letterbox 640×640]
    D --> E[Inferensi ONNX<br/>WebGPU, cadangan WASM]
    E --> F[Decode: ambil kelas terbaik<br/>per kandidat, skor min 0,28]
    F --> G[NMS per kelas<br/>IoU di atas 0,5 dibuang]
    C -- tidak --> H[COCO-SSD + aturan warna<br/>lihat bagian 7]
    G --> I[Deduplikasi sekelas<br/>tumpang tindih di atas 55%]
    H --> I
    I --> J[Blob foreground:<br/>objek lain yang terlewat]
    J --> K[Hitung tutupan %<br/>jumlah luas kotak / luas gambar]
    K --> L{Tutupan}
    L -- "< 30%" --> N1[NORMAL]
    L -- "30 – 69,9%" --> N2[WASPADA]
    L -- ">= 70%" --> N3[BAHAYA]
    N1 --> R[Gambar kotak + label,<br/>hitung per kelas, simpan log]
    N2 --> R
    N3 --> R
```

Rinci langkah:

1. **Letterbox**: gambar dikecilkan sampai muat di 640×640 tanpa mengubah rasio. Sisanya diisi abu-abu (114). Skala dan padding disimpan untuk mengembalikan koordinat.
2. **Inferensi**: keluaran model `[1, 14, 8400]` = 8.400 kandidat kotak. Tiap kandidat punya 4 angka kotak (`cx, cy, w, h`) dan 10 skor kelas.
3. **Decode**: untuk tiap kandidat, ambil kelas dengan skor tertinggi. Buang yang di bawah ambang (0,28 foto, 0,2 kamera). Ubah koordinat kembali ke ukuran gambar asli dan potong ke batas gambar.
4. **NMS (Non-Maximum Suppression)**: urutkan menurut skor. Kotak sekelas yang tumpang tindih dengan kotak yang sudah dipilih (IoU > 0,5) dibuang. Kelas berbeda tidak saling membuang.
5. **Blob foreground**: piksel yang beda dari warna latar (diperkirakan dari tepi gambar) dan belum tertutup kotak YOLO dikelompokkan (BFS connected components). Gumpalan yang cukup besar jadi deteksi tambahan, dengan kelas dari analisis warna dan bentuk.
6. **Tutupan**: luas semua kotak dijumlahkan, dibagi luas gambar, dalam persen (maksimum 100). Di mode foto kotak yang tumpang tindih bisa terhitung dua kali.
7. **Status**: ambang `NORMAL < 30%`, `WASPADA 30 – 69,9%`, `BAHAYA >= 70%`.

## 4. Website: kamera langsung

```mermaid
flowchart TD
    A[Klik Aktifkan Kamera] --> B[Izin kamera<br/>getUserMedia]
    B --> C[Muat model paralel]
    C --> D[liveLoop: ulangi tiap ~125 ms]
    D --> E{Tab terlihat?}
    E -- tidak --> D
    E -- ya --> F[Deteksi YOLO pada frame video<br/>skor min 0,2]
    F --> G[Cocokkan dengan track lama<br/>berdasarkan IoU min 0,3]
    G --> H[Perbarui track: rata-rata posisi 50/50<br/>atau buat track baru bila skor min 0,28]
    H --> I[Buang track yang tak terlihat lebih dari 1,5 detik]
    I --> J[Tampilkan hanya track dengan<br/>hits min 2 dan terlihat dalam 0,4 detik]
    J --> K[Tutupan = luas gabungan kotak<br/>mask grid 64×48]
    K --> L[Status + FPS di layar]
    L --> D
```

Tracker ada supaya kotak tidak berkedip: skor deteksi berubah dari frame ke frame, sehingga objek kadang lolos ambang dan kadang tidak. Aturannya:
- Kotak baru baru tampil setelah terlihat **2 frame berturut-turut**.
- Kotak yang hilang masih ditampilkan selama **0,4 detik** dan dihapus setelah **1,5 detik**.
- Posisi dihaluskan dengan rata-rata (50% lama, 50% baru).
- Tutupan memakai **luas gabungan** (mask grid kasar 64×48), jadi kotak yang menumpuk tidak dihitung dua kali.

Kecepatan: WebGPU sekitar 27 ms untuk inferensi saja, atau sekitar 110 ms per deteksi termasuk pra dan pasca-proses. Laju dibatasi sekitar 8 FPS oleh aplikasi. Tanpa WebGPU (WASM) sekitar 0,9 detik per frame.

## 5. Python (`main.py`)

```mermaid
flowchart TD
    A[Kamera / URL stream<br/>CAMERA_SOURCE atau --source] --> B[Baca frame<br/>retry bila gagal]
    B --> C[TrashDetector.detect<br/>YOLO, skor min 0,40]
    C --> D[Buang kelas non-sampah<br/>person, bed, dll]
    D --> E[Filter ROI:<br/>pusat kotak harus dalam polygon]
    E --> F[RackAnalyzer<br/>tutupan %, status]
    F --> G[Gambar kotak + ROI<br/>simpan snapshot atomik]
    F --> H[(SQLite insert_log<br/>tiap --interval detik)]
```

- Model: `models/weights/best_sampah.pt`. Bila tidak ada, jatuh ke `yolov8n.pt` (COCO) dengan pemetaan kasar dan peringatan.
- ROI default: persegi `x 0,1 – 0,9`, `y 0,2 – 0,9`. Hanya objek yang pusat kotaknya di dalam ROI dihitung.
- Tutupan = jumlah luas kotak / luas kotak pembatas ROI (dibatasi 100%). Ambang status sama dengan web.
- Log tersimpan terpisah untuk organik dan anorganik (`sampah_organik` vs kelas lain).

## 6. Rumus tutupan dan status

```
tutupan (%) = (jumlah luas semua kotak) / (luas area acuan) × 100     maksimum 100

area acuan:  web foto   = luas gambar
             web kamera = luas gambar, kotak digabung (tidak dihitung ganda)
             Python     = luas kotak pembatas ROI

status:  NORMAL   bila tutupan <  30%
         WASPADA  bila 30% <= tutupan < 70%
         BAHAYA   bila tutupan >= 70%
```

Contoh: gambar 1280×720 (921.600 piksel) berisi 3 kotak seluas 40.000, 90.000, dan 60.000 piksel.
Jumlahnya 190.000, sehingga tutupan 20,6%, status **NORMAL**.

## 7. Mode cadangan: COCO-SSD

Dipakai hanya bila model YOLO gagal dimuat (misalnya berkas model tidak terunduh).
COCO-SSD tidak punya kelas sampah, jadi nama COCO diterjemahkan ke kelas proyek dengan aturan warna dan bentuk (`mapCocoToProposalClass`):
- `bottle` menjadi `botol_plastik`, `kaleng_logam`, atau `kaca` tergantung warna dan bentuk (biru atau bening berlabel menjadi plastik, hijau atau cokelat tua menjadi kaca, abu-abu pekat tanpa semburat dingin menjadi logam).
- `cup`, `wine glass`, `bowl`, `book` menjadi `gelas_plastik`, `kaca`, `wadah_makanan`, `kertas_kardus` dengan syarat tambahan.
- Buah dan sayur menjadi `sampah_organik`.
- `person`, `bed`, `chair`, dan sejenisnya diabaikan.

Aturan ini heuristik, jadi lebih mudah salah dibanding YOLO kustom.

## 8. Batasan yang perlu diketahui

- **Akurasi masih rendah** (mAP50 gabungan 0,40 untuk model terpasang, 0,31 di TACO). Model sering melewatkan objek, dan `sampah_organik` hampir tidak terdeteksi.
- **Tutupan memakai kotak**, bukan bentuk objek, jadi cenderung melebih-lebihkan. Mode foto bahkan bisa menghitung ganda saat kotak tumpang tindih.
- **Ambang status 30% / 70%** belum dikalibrasi dengan kondisi sungai nyata.
- **Domain data**: TACO adalah foto darat, SC-FloatWaste sungai Indonesia dari satu lokasi. Hasil di saringan sungai lain belum teruji.
- **Pemetaan SC tambahan** (`--extended`) berasal dari pemeriksaan visual, bukan label resmi.
- **Perbaikan terbesar** ada di data, bukan setelan latih: foto sendiri dari webcam atau kamera saringan (`scripts/collect_webcam.py`, `scripts/prelabel_own.py`).
