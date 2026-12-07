"""main.py - Loop live: kamera -> YOLO -> RackAnalyzer -> snapshot ber-box (+ log DB opsional)."""
import argparse
import os
import time
import warnings
from pathlib import Path

import cv2
import numpy as np

from config.settings import CAMERA_SOURCE, CONFIG, CONFIDENCE_THRESHOLD, DATABASE_PATH, DEFAULT_MODEL_PATH
from src.database.db_manager import DatabaseManager
from src.detector import RackAnalyzer, TrashDetector
from src.utils import VideoStreamHandler, draw_detections, draw_roi

READ_RETRIES, READ_DELAY = 30, 0.2


def filter_in_roi(dets, roi, shape):
    """Sisakan deteksi yang pusat boxnya di dalam polygon ROI (koordinat normalisasi)."""
    if not roi or len(roi) < 3:
        return list(dets)
    h, w = shape[:2]
    poly = np.array([[p[0] * w, p[1] * h] for p in roi], dtype=np.float32)
    out = []
    for d in dets:
        x1, y1, x2, y2 = d["box"]
        if cv2.pointPolygonTest(poly, ((x1 + x2) / 2, (y1 + y2) / 2), False) >= 0:
            out.append(d)
    return out


def write_atomic(path, img):
    """Tulis jpg ke file sementara lalu os.replace agar pembaca tak melihat file setengah jadi."""
    p = Path(path)
    tmp = p.with_name(p.stem + ".tmp" + (p.suffix or ".jpg"))
    if not cv2.imwrite(str(tmp), img):
        return False
    os.replace(tmp, p)
    return True


def read_with_retry(cam, source, retries=READ_RETRIES, delay=READ_DELAY):
    """Baca frame; gagal -> ulang N kali, untuk URL buka ulang stream. Return (ok, frame)."""
    for i in range(retries):
        ok, frame = cam.read_frame()
        if ok:
            return True, frame
        time.sleep(delay)
        if isinstance(source, str):
            cam.stop()
            cam.start()
    return False, None


def main():
    ap = argparse.ArgumentParser(description="Deteksi sampah live dari kamera")
    ap.add_argument("--source", default=CAMERA_SOURCE, help="index webcam atau URL stream/file")
    ap.add_argument("--show", action="store_true", help="tampilkan jendela (q untuk keluar)")
    ap.add_argument("--frames", type=int, default=0, help="berhenti setelah N frame (0 = terus)")
    ap.add_argument("--out", default="data/processed/latest.jpg", help="snapshot terbaru")
    ap.add_argument("--interval", type=float, default=3.0, help="detik antar simpan log DB (0 = mati)")
    args = ap.parse_args()

    source = int(args.source) if str(args.source).isdigit() else args.source
    rack = CONFIG.get("rack", {})
    roi = rack.get("roi", {}).get("polygon") if rack.get("roi", {}).get("enabled") else None
    th = rack.get("thresholds", {})
    detector = TrashDetector(DEFAULT_MODEL_PATH, CONFIDENCE_THRESHOLD)
    if getattr(detector, "using_fallback", False):
        warnings.warn("Memakai model COCO (yolov8n.pt), bukan model sampah kustom: hasil hanya perkiraan kasar.", RuntimeWarning)
    analyzer = RackAnalyzer(th.get("normal", 30.0), th.get("warning", 70.0))
    db = DatabaseManager(DATABASE_PATH) if args.interval else None
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)

    n, last_log, t0 = 0, 0.0, time.time()
    warned = set()
    cam = VideoStreamHandler(source)
    try:
        cam.start()
        if cam.cap is None or not cam.cap.isOpened():
            raise SystemExit(f"Kamera tidak bisa dibuka: {source}")
        while True:
            ok, frame = read_with_retry(cam, source)
            if not ok:
                print("Gagal membaca frame, berhenti.")
                break
            dets = filter_in_roi(detector.detect(frame), roi, frame.shape)
            pct = analyzer.calculate_trash_percentage(dets, frame.shape, roi)
            status = analyzer.determine_status(pct)
            img = draw_detections(draw_roi(frame, roi) if roi else frame, dets)
            cv2.putText(img, f"{status} {pct:.1f}% obj={len(dets)}", (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
            if not write_atomic(args.out, img) and "img" not in warned:
                warned.add("img")
                print(f"[WARNING] Gagal menulis snapshot: {args.out}")
            n += 1
            if db and time.time() - last_log >= args.interval:
                org = [d for d in dets if d["class_name"] == "sampah_organik"]
                ino = [d for d in dets if d["class_name"] != "sampah_organik"]
                shape = frame.shape
                try:
                    db.insert_log(args.out, analyzer.calculate_trash_percentage(org, shape, roi),
                                  analyzer.calculate_trash_percentage(ino, shape, roi), pct, len(org), len(ino), status)
                except Exception as e:
                    key = type(e).__name__
                    if key not in warned:
                        warned.add(key)
                        print(f"[WARNING] Gagal simpan log DB ({key}): {e}")
                last_log = time.time()
            if args.show:
                cv2.imshow("Smart Trashrack", img)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
            if args.frames and n >= args.frames:
                break
    except KeyboardInterrupt:
        print("Dihentikan pengguna.")
    finally:
        cam.stop()
        cv2.destroyAllWindows()
    print(f"{n} frame, {n / max(1e-9, time.time() - t0):.1f} FPS, snapshot: {args.out}")


if __name__ == "__main__":
    main()
