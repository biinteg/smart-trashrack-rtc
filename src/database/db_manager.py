import sqlite3
import os
from pathlib import Path
from typing import List, Dict, Any, Optional

class DatabaseManager:
    """Pengelola koneksi dan operasi database SQLite untuk riwayat deteksi sampah trash rack."""

    def __init__(self, db_path: str = "database/logs.db", schema_path: str = "database/schema.sql"):
        self.db_path = db_path
        self.schema_path = schema_path
        self._ensure_db_dir()
        self.init_db()

    def _ensure_db_dir(self):
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)

    def get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_db(self):
        """Inisialisasi tabel berdasarkan skema schema.sql jika belum ada."""
        if os.path.exists(self.schema_path):
            with open(self.schema_path, "r", encoding="utf-8") as f:
                schema_sql = f.read()
            with self.get_connection() as conn:
                conn.executescript(schema_sql)
        else:
            # Fallback inline schema creation
            fallback_sql = """
            CREATE TABLE IF NOT EXISTS detection_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                filename TEXT,
                organic_percentage REAL NOT NULL,
                inorganic_percentage REAL NOT NULL,
                total_percentage REAL NOT NULL,
                organic_count INTEGER NOT NULL,
                inorganic_count INTEGER NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('NORMAL', 'WASPADA', 'BAHAYA')),
                notes TEXT
            );
            """
            with self.get_connection() as conn:
                conn.executescript(fallback_sql)

    def insert_log(
        self,
        filename: str,
        organic_percentage: float,
        inorganic_percentage: float,
        total_percentage: float,
        organic_count: int,
        inorganic_count: int,
        status: str,
        notes: Optional[str] = None
    ) -> int:
        """Menyimpan hasil analisis deteksi ke database logs.db."""
        query = """
            INSERT INTO detection_logs (
                filename, organic_percentage, inorganic_percentage,
                total_percentage, organic_count, inorganic_count,
                status, notes
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (
                filename,
                float(organic_percentage),
                float(inorganic_percentage),
                float(total_percentage),
                int(organic_count),
                int(inorganic_count),
                status,
                notes
            ))
            conn.commit()
            return cursor.lastrowid

    def get_recent_logs(self, limit: int = 100) -> List[Dict[str, Any]]:
        """Mengambil riwayat log deteksi terbaru dari database."""
        query = """
            SELECT 
                id, 
                timestamp, 
                filename, 
                organic_percentage, 
                inorganic_percentage, 
                total_percentage, 
                organic_count, 
                inorganic_count, 
                status, 
                notes
            FROM detection_logs
            ORDER BY id DESC
            LIMIT ?
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (limit,))
            rows = cursor.fetchall()
            return [dict(row) for row in rows]

    def clear_all_logs(self) -> bool:
        """Menghapus semua catatan log (opsional untuk reset riwayat)."""
        with self.get_connection() as conn:
            conn.execute("DELETE FROM detection_logs")
            conn.commit()
            return True
