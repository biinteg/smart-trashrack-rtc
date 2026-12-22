# Audit kandidat dataset v6 — 21 Desember 2026

Paket lokal untuk eksperimen, bukan model baru. Audit ini memeriksa data, bukan akurasi kamera. Foto, label, bobot dan laporan dengan path lokal tidak disertakan dalam Git.

## Hasil

| Partisi | Gambar | Objek berlabel |
|---|---:|---:|
| Train | 1.194 | 3.241 |
| Validasi | 251 | 669 |
| Test TACO | 176 | 308 |
| Test SC-FloatWaste | 70 | 346 |
| Total | 1.691 | 4.564 |

Basis `yolo_v2_d01_clean`: 1.158 gambar train. Berkas gambar dan label validasi serta kedua test diperiksa dengan SHA-256 terhadap `yolo_v2`. Seluruh tambahan hanya masuk train.

Dari 63 kandidat hasil tinjauan visual, 36 masuk paket: 34 gambar positif dengan 49 kotak (38 organik, 9 botol plastik, 1 kaleng, 1 kaca) dan 2 potongan latar air tanpa target. Jumlah kotak organik train naik dari 5 menjadi 43. Ada 24 kotak sachet train. Jumlah kotak bukan jumlah benda fisik unik.

- [BDWaste v1, Akter dkk. (2023)](https://doi.org/10.17632/96g5pgfnfw.1), CC BY 4.0: anotasi manual, koreksi orientasi pada satu foto. Foto terkait tetap satu kelompok untuk train.
- [Plastic Bottles Dataset](https://github.com/m0-n/Plastic-Bottles-Dataset#license), domain publik menurut penerbit: potongan botol dari foto sungai train, koordinat kotak disesuaikan.
- Wikimedia Commons: daun milik [GeneZ7](https://commons.wikimedia.org/wiki/File:Lonely_leaf_in_the_rain.jpg) dan [PhilipSPB](https://commons.wikimedia.org/wiki/File:Autumn_Leaf_on_the_Grass.jpg) (CC BY 4.0), [kaleng](https://commons.wikimedia.org/wiki/File:Miller_High_Life_flattened.jpg) (Visviva, CC0), [botol kaca](https://commons.wikimedia.org/wiki/File:Buckfast_bottle_in_the_street.jpg) (domain publik). Anotasi manual; orientasi dan ukuran foto wadah dinormalisasi.
- [SC-FloatWaste](https://huggingface.co/datasets/OliviaWuYJ/sc-floatwaste), CSIRO Environment Australia, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): dua potongan 640 × 640 dari sesi train, bukan sampel uji independen.
- **Tidak disertakan:** 27 kandidat sachet [BD-DecomWaste](https://zenodo.org/records/24561841). Hubungan penerbit dengan pemilik foto ekspor Alfhatha v17 belum terverifikasi.

## Batas audit

Tidak ditemukan label rusak, hilang atau tanpa pasangan, gambar rusak, maupun duplikat persis. Dua label kosong memang untuk latar tanpa sampah. Ada 2.232 pasangan lintas partisi yang mirip menurut dHash 64-bit (jarak Hamming ≤ 4). Tidak ada nama berawalan `v6_` dalam pasangan tersebut. Kemiripan belum membuktikan duplikasi; perlu pemeriksaan sesi dan visual sebelum menyimpulkan independensi benchmark.

Validasi hanya memiliki 2 objek organik dan 5 sachet. Jangan menyimpulkan peningkatan akurasi dari banyaknya data. Bandingkan kandidat dengan model produksi pada partisi yang sama dan uji browser sebelum mempertimbangkan penggantian model.

## Menjalankan audit ulang

Dari root repo, gunakan Python dengan Pillow dan PyYAML. Dataset harus tersedia lokal. Sesuaikan lokasi YAML dan pilih direktori keluaran baru di luar dataset.

```bash
python tests/test_audit_dataset.py
python scripts/audit_dataset.py --datasets E:/trashrack-data/rtc_v6/monday_21/dataset/data.yaml --output E:/trashrack-data/rtc_v6/monday_21/recheck
```

Baca `dataset.md` dan `dataset.json` pada direktori keluaran. Kode keluar 0 berarti audit selesai, bukan jaminan data bebas temuan.
