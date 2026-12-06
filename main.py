"""main.py - Loop live: kamera -> YOLO -> RackAnalyzer -> snapshot ber-box (+ log DB opsional)."""
import argparse
import time
from pathlib import Path

import cv2

from config.settings import CAMERA_SOURCE, CONFIG, CONFIDENCE_THRESHOLD, DATABASE_PATH, DEFAULT_MODEL_PATH
from src.database.db_manager import DatabaseManager
from src.detector import RackAnalyzer, TrashDetector
from src.utils import VideoStreamHandler, draw_detections, draw_roi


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
    analyzer = RackAnalyzer(th.get("normal", 30.0), th.get("warning", 70.0))
    db = DatabaseManager(DATABASE_PATH) if args.interval else None
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)

    n, last_log, t0 = 0, 0.0, time.time()
    with VideoStreamHandler(source) as cam:
        if cam.cap is None or not cam.cap.isOpened():
            raise SystemExit(f"Kamera tidak bisa dibuka: {source}")
        while True:
            ok, frame = cam.read_frame()
            if not ok:
                break
            dets = detector.detect(frame)
            pct = analyzer.calculate_trash_percentage(dets, frame.shape, roi)
            status = analyzer.determine_status(pct)
            img = draw_detections(draw_roi(frame, roi) if roi else frame, dets)
            cv2.putText(img, f"{status} {pct:.1f}% obj={len(dets)}", (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
            cv2.imwrite(args.out, img)
            n += 1
            if db and time.time() - last_log >= args.interval:
                org = [d for d in dets if d["class_name"] == "sampah_organik"]
                ino = [d for d in dets if d["class_name"] != "sampah_organik"]
                shape = frame.shape
                db.insert_log(args.out, analyzer.calculate_trash_percentage(org, shape, roi),
                              analyzer.calculate_trash_percentage(ino, shape, roi), pct, len(org), len(ino), status)
                last_log = time.time()
            if args.show:
                cv2.imshow("Smart Trashrack", img)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
            if args.frames and n >= args.frames:
                break
    cv2.destroyAllWindows()
    print(f"{n} frame, {n / (time.time() - t0):.1f} FPS, snapshot: {args.out}")


if __name__ == "__main__":
    main()
