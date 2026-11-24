import os
from pathlib import Path
import yaml
from dotenv import load_dotenv

# Load .env jika ada
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

def load_config(config_path: str = None) -> dict:
    """Membaca file konfigurasi YAML."""
    if config_path is None:
        config_path = BASE_DIR / "config" / "config.yaml"
    
    if os.path.exists(config_path):
        with open(config_path, "r", encoding="utf-8") as f:
            return yaml.safe_load(f)
    return {}

CONFIG = load_config()

# Shortcut settings
DEFAULT_MODEL_PATH = os.getenv("MODEL_PATH", CONFIG.get("detection", {}).get("model_path", "models/weights/best.pt"))
CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", CONFIG.get("detection", {}).get("confidence_threshold", 0.45)))
DATABASE_PATH = os.getenv("DATABASE_PATH", CONFIG.get("database", {}).get("path", "database/logs.db"))
CAMERA_SOURCE = os.getenv("CAMERA_SOURCE", str(CONFIG.get("camera", {}).get("default_source", 0)))

# Konversi kamera source ke integer jika angka (webcam index)
if CAMERA_SOURCE.isdigit():
    CAMERA_SOURCE = int(CAMERA_SOURCE)
