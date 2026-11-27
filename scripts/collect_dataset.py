"""
collect_dataset.py - Skrip Pengambilan Citra Otomatis dari ESP32-CAM
Berdasarkan Kode 3.1 Proposal Penelitian:
"Pengambilan langsung di sungai menggunakan ESP32-CAM melalui endpoint /capture"
"""

import os
import sys
import time
import argparse
import datetime
import requests
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

def collect_images(esp_ip: str = "192.168.1.50", interval: int = 3, output_folder: str = "data/raw"):
    """
    Mengambil citra secara periodik dari ESP32-CAM dan menyimpannya ke folder dataset.
    """
    save_path = BASE_DIR / output_folder
    save_path.mkdir(parents=True, exist_ok=True)

    capture_url = f"http://{esp_ip}/capture"
    print("=" * 60)
    print("📸 ESP32-CAM Dataset Collector - Smart Trashrack RTC")
    print(f"Target URL   : {capture_url}")
    print(f"Interval     : Setiap {interval} detik")
    print(f"Folder Output: {save_path}")
    print("Tekan Ctrl+C untuk menghentikan pengambilan citra.")
    print("=" * 60)

    count = 0
    try:
        while True:
            timestamp_str = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"esp32_{timestamp_str}.jpg"
            file_dest = save_path / filename

            try:
                response = requests.get(capture_url, timeout=5)
                if response.status_code == 200 and len(response.content) > 0:
                    with open(file_dest, "wb") as f:
                        f.write(response.content)
                    count += 1
                    file_size_kb = len(response.content) / 1024
                    print(f"[{datetime.datetime.now().strftime('%H:%M:%S')}] #{count} Tersimpan: {filename} ({file_size_kb:.1f} KB)")
                else:
                    print(f"[WARN] Status tidak normal ({response.status_code}) dari ESP32-CAM.")
            except requests.exceptions.RequestException as err:
                print(f"[FAIL] Gagal menghubungi ESP32-CAM ({esp_ip}): {err}")

            time.sleep(interval)

    except KeyboardInterrupt:
        print("\n" + "=" * 60)
        print(f"Pengambilan data selesai. Total citra terkumpul: {count} citra di '{save_path}'")
        print("=" * 60)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Otomatisasi Akuisisi Dataset Sampah dari ESP32-CAM")
    parser.add_argument("--ip", type=str, default="192.168.1.50", help="Alamat IP ESP32-CAM (misal: 192.168.1.50)")
    parser.add_argument("--interval", type=int, default=3, help="Interval pengambilan citra dalam detik (default: 3)")
    parser.add_argument("--output", type=str, default="data/raw", help="Folder tujuan penyimpanan")
    args = parser.parse_args()

    collect_images(esp_ip=args.ip, interval=args.interval, output_folder=args.output)
