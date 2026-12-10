"""Ambil foto latih dari webcam/kamera laptop untuk satu kelas sampah.

Contoh (satu sesi = satu kondisi cahaya/latar/lokasi; ganti --session tiap ganti kondisi):
  python scripts/collect_webcam.py --class kemasan_sachet --session meja_siang --count 80
  python scripts/collect_webcam.py --class sampah_organik --session baskom_redup --count 80 --source 1

Hasil: E:/trashrack-data/own/raw/<kelas>/<sesi>_<nomor>.jpg
Frame yang buram atau hampir sama dengan frame sebelumnya dilewati, supaya data bervariasi.
Letakkan objek (ganti posisi/sudut/jarak) saat skrip berjalan; tekan q di jendela pratinjau untuk berhenti.
"""
import argparse
import time
from pathlib import Path

CLASSES = [
    "botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik",
    "kemasan_sachet", "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan", "negatif",
]


def is_blurry(gray, cv2, threshold=60.0):
    """Varians Laplacian rendah = gambar buram."""
    return cv2.Laplacian(gray, cv2.CV_64F).var() < threshold


def is_near_duplicate(gray, prev, np, threshold=6.0):
    """Selisih rata-rata piksel kecil terhadap frame yang terakhir disimpan = hampir sama."""
    return prev is not None and float(np.mean(np.abs(gray.astype("int16") - prev.astype("int16")))) < threshold


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--class", dest="cls", required=True, choices=CLASSES, help="'negatif' = gambar tanpa sampah")
    ap.add_argument("--session", required=True, help="nama sesi (kondisi cahaya/latar); dipakai untuk split agar tidak bocor")
    ap.add_argument("--count", type=int, default=80)
    ap.add_argument("--interval", type=float, default=1.0, help="detik antar pengambilan")
    ap.add_argument("--source", default="0", help="indeks webcam atau URL stream")
    ap.add_argument("--out", default="E:/trashrack-data/own/raw")
    ap.add_argument("--show", action="store_true", help="tampilkan pratinjau")
    args = ap.parse_args()

    import cv2
    import numpy as np

    out = Path(args.out) / args.cls
    out.mkdir(parents=True, exist_ok=True)
    src = int(args.source) if args.source.isdigit() else args.source
    cap = cv2.VideoCapture(src)
    if not cap.isOpened():
        raise SystemExit(f"Kamera '{args.source}' tidak bisa dibuka")

    saved, skipped, prev = 0, 0, None
    start = len(list(out.glob(f"{args.session}_*.jpg")))
    last = 0.0
    try:
        while saved < args.count:
            ok, frame = cap.read()
            if not ok:
                time.sleep(0.2)
                continue
            if args.show:
                cv2.imshow("collect (q = berhenti)", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
            if time.time() - last < args.interval:
                continue
            last = time.time()
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            if is_blurry(gray, cv2) or is_near_duplicate(gray, prev, np):
                skipped += 1
                continue
            cv2.imwrite(str(out / f"{args.session}_{start + saved:04d}.jpg"), frame, [cv2.IMWRITE_JPEG_QUALITY, 92])
            prev = gray
            saved += 1
            print(f"[{saved}/{args.count}] {args.cls}/{args.session}_{start + saved - 1:04d}.jpg (dilewati: {skipped})")
    finally:
        cap.release()
        cv2.destroyAllWindows()
    print(f"Selesai: {saved} foto tersimpan di {out}, {skipped} frame dilewati (buram/mirip).")


if __name__ == "__main__":
    main()
