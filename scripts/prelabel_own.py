"""Buat label awal (draft) untuk foto sendiri, lalu periksa dan koreksi di alat pelabelan.

Foto diambil per kelas (collect_webcam.py), jadi semua kotak yang ditemukan model pada folder
<kelas> diberi kelas folder itu. Gambar yang tidak menghasilkan kotak dicatat di review.txt
untuk digambar kotaknya manual. Folder 'negatif' menghasilkan label kosong.

  E:/trashrack-train/venv/Scripts/python.exe scripts/prelabel_own.py --weights models/weights/best_sampah.pt

Keluaran (format YOLO, siap digabung ke dataset): E:/trashrack-data/own/yolo/{images,labels}/{train,val,test}
Split per SESI (nama berkas sebelum nomor), 70/15/15, supaya foto satu sesi tidak bocor ke test.
WAJIB periksa hasilnya di CVAT/labelImg/Label Studio sebelum dilatih: label draft bisa salah.
"""
import argparse
import random
import re
import shutil
from pathlib import Path

CLASSES = [
    "botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik",
    "kemasan_sachet", "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan",
]


def session_of(stem):
    """meja_siang_0012 -> meja_siang"""
    return re.sub(r"_\d+$", "", stem)


def assign_split(sessions, seed=42, ratios=(0.70, 0.15, 0.15)):
    keys = sorted(set(sessions))
    random.Random(seed).shuffle(keys)
    n = len(keys)
    n_train, n_val = round(n * ratios[0]), round(n * ratios[1])
    return {k: ("train" if i < n_train else "val" if i < n_train + n_val else "test") for i, k in enumerate(keys)}


def yolo_line(cls_id, xyxy, w, h):
    x1, y1, x2, y2 = xyxy
    return "%d %.6f %.6f %.6f %.6f" % (cls_id, (x1 + x2) / 2 / w, (y1 + y2) / 2 / h, (x2 - x1) / w, (y2 - y1) / h)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="E:/trashrack-data/own/raw")
    ap.add_argument("--out", default="E:/trashrack-data/own/yolo")
    ap.add_argument("--weights", default="models/weights/best_sampah.pt")
    ap.add_argument("--conf", type=float, default=0.15, help="rendah agar draft lebih lengkap; dikoreksi manual")
    ap.add_argument("--device", default=0)
    args = ap.parse_args()

    from ultralytics import YOLO

    raw, out = Path(args.raw), Path(args.out)
    folders = [d for d in sorted(raw.iterdir()) if d.is_dir() and (d.name in CLASSES or d.name == "negatif")]
    items = [(d, p) for d in folders for p in sorted(d.glob("*.jpg"))]
    if not items:
        raise SystemExit(f"Tidak ada foto di {raw}")
    split_of = assign_split([session_of(p.stem) for _, p in items])
    model = YOLO(args.weights)
    review, counts = [], {}
    for d, p in items:
        split = split_of[session_of(p.stem)]
        (out / "images" / split).mkdir(parents=True, exist_ok=True)
        (out / "labels" / split).mkdir(parents=True, exist_ok=True)
        stem = f"{d.name}__{p.stem}"
        shutil.copy2(p, out / "images" / split / f"{stem}.jpg")
        lines = []
        if d.name != "negatif":
            cid = CLASSES.index(d.name)
            r = model.predict(str(p), conf=args.conf, iou=0.5, device=args.device, verbose=False)[0]
            h, w = r.orig_shape
            lines = [yolo_line(cid, b.xyxy[0].tolist(), w, h) for b in r.boxes]
            if not lines:
                review.append(f"{split}/{stem}.jpg  (tidak ada kotak, gambar manual)")
        (out / "labels" / split / f"{stem}.txt").write_text("\n".join(lines) + ("\n" if lines else ""))
        counts[(d.name, split)] = counts.get((d.name, split), 0) + 1
    (out / "review.txt").write_text("\n".join(review) + ("\n" if review else ""))
    print("Foto per kelas/split:", {f"{k[0]}/{k[1]}": v for k, v in sorted(counts.items())})
    print(f"Tanpa kotak (perlu digambar manual): {len(review)} -> {out / 'review.txt'}")
    print("Periksa label di CVAT/labelImg sebelum latih.")


if __name__ == "__main__":
    main()
