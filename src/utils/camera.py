import time
import cv2
from typing import Generator, Optional, Union, Tuple
import numpy as np

class VideoStreamHandler:
    """Pengelola input video stream dari webcam, RTSP IP Camera, atau file video."""

    def __init__(self, source: Union[int, str] = 0):
        self.source = source
        self.cap = None

    def start(self) -> bool:
        """Membuka koneksi ke sumber video."""
        self.cap = cv2.VideoCapture(self.source)
        return self.cap.isOpened()

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        """Membaca satu frame gambar."""
        if self.cap is None or not self.cap.isOpened():
            return False, None
        ret, frame = self.cap.read()
        return ret, frame

    def stop(self):
        """Menutup sumber video."""
        if self.cap and self.cap.isOpened():
            self.cap.release()
            self.cap = None

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.stop()

class ESP32CamStreamHandler:
    """
    Handler khusus untuk streaming MJPEG dari modul ESP32-CAM (AI-Thinker OV2640).
    Dilengkapi logika auto-reconnect jika koneksi WiFi terputus di lapangan.
    Berdasarkan Kode 3.3 Proposal Penelitian.
    """

    def __init__(self, ip_address: str = "192.168.1.50", port: int = 81):
        self.ip_address = ip_address
        self.port = port
        self.stream_url = f"http://{ip_address}:{port}/stream"
        self.cap = None

    def connect(self) -> bool:
        """Membuka koneksi MJPEG stream dari ESP32-CAM."""
        if self.cap:
            self.cap.release()
        self.cap = cv2.VideoCapture(self.stream_url)
        return self.cap.isOpened()

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        """
        Membaca satu frame citra. Jika stream terputus, melakukan reconnect otomatis.
        """
        if self.cap is None or not self.cap.isOpened():
            self.connect()

        ok, frame = self.cap.read()
        if not ok:
            # Reconnect otomatis jika koneksi WiFi terputus
            time.sleep(1.0)
            self.connect()
            if self.cap and self.cap.isOpened():
                ok, frame = self.cap.read()

        return ok, frame

    def close(self):
        if self.cap and self.cap.isOpened():
            self.cap.release()
            self.cap = None
