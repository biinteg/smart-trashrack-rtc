-- Skema Database SQLite untuk Smart Trashrack RTC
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

CREATE INDEX IF NOT EXISTS idx_detection_timestamp ON detection_logs (timestamp);
CREATE INDEX IF NOT EXISTS idx_detection_status ON detection_logs (status);
