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
