# Evaluasi YOLO26s gabungan untuk browser

**Keputusan: pertahankan `public/models/best_sampah.onnx` (v3_s).** Pada sampah terapung, kandidat menghasilkan 19 deteksi palsu tambahan dan kehilangan dua deteksi benar. Ini hasil uji dataset, bukan pengukuran di rumah pompa.

## Pemilihan kandidat

Checkpoint v3_s dan hasil fine-tuning v3s_bd_sachet_ft30 (epoch 3) memiliki urutan 10 kelas yang sama. Bobot floating point diinterpolasi, buffer non-floating harus identik. Pada 251 gambar validasi, mAP50 untuk proporsi bobot baru 25%, 50%, 75% masing-masing 39,97%, 40,18%, 38,34%. Pilih 50:50 di antara kandidat satu model; ensemble per kelas (40,48%) membutuhkan dua inferensi.

| mAP50 PyTorch dengan NMS | v3_s | Fine-tuning | 50:50 |
|---|---:|---:|---:|
| TACO | 30,97% | 30,92% | 32,71% |
| SC-FloatWaste | 61,55% | 60,24% | 61,70% |

## Pengujian Chrome WebGPU

ONNX opset 17, input 640 × 640, `end2end=False`, keluaran `[1,14,8400]`. Jalur `detect` website: skor minimum 0,25, NMS per kelas pada IoU 0,5, maksimal 20 kotak. Pencocokan satu-ke-satu per kelas, IoU minimal 0,5, urut skor menurun. F1 dihitung dari total TP/FP/FN per set pada ambang tetap, bukan mAP50.

| Set (gambar / objek) | Model | TP / FP / FN | F1 | Median deteksi |
|---|---|---:|---:|---:|
| TACO (176 / 308) | v3_s | 112 / 182 / 196 | 37,21% | 207,3 ms |
| TACO | 50:50 | 117 / 183 / 191 | 38,49% | 192,1 ms |
| SC-FloatWaste (70 / 346) | v3_s | 177 / 98 / 169 | 57,00% | 155,3 ms |
| SC-FloatWaste | 50:50 | 175 / 117 / 171 | 54,86% | 142,0 ms |

Waktu dari satu sesi desktop, bukan jaminan performa HP. Kedua model mendeteksi empat botol dan sembilan kaleng pada foto kontrol terpisah. Foto bungkus snack masih salah: dua deteksi palsu pada v3_s dan tiga pada kandidat. Kamera simulasi menampilkan empat botol pada keduanya. Kamera fisik tidak diuji.

## Ulangi kontrol antarmuka

Perlu Chrome, uv, ffmpeg untuk kamera simulasi, dan foto kontrol empat botol. Jalankan dari akar repo. Argumen kedua opsional: jalur ONNX lokal tepercaya, tidak disertakan dalam repo. Hilangkan untuk menguji model bawaan. Tes ini memeriksa antarmuka, bukan menghitung ulang tabel dataset.

```sh
uv run --no-project --with playwright python tests/test_foto_browser.py "botol.jpg" "new50.onnx"
uv run --no-project --with playwright python tests/browser_publik.py "botol.jpg" "new50.onnx"
```

SHA-256 ONNX yang diuji:

- v3_s: `9bc14c12433e518d982152d7aaf0a660dcf793bc3e825246a6a6a844db67cc77`
- 50:50: `8e486a2ee9e2613567bff93049688511a8739db3aa691999f857bba26b2359a8`
