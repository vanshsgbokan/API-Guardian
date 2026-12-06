from config import DATA_DIR, get_jwt_secret
import sqlite3
from pathlib import Path

DB_PATH = DATA_DIR / "monitoring.db"


def init_monitoring_db():

    with sqlite3.connect(DB_PATH) as conn:

        conn.execute("""
            CREATE TABLE IF NOT EXISTS monitors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                repository TEXT NOT NULL,
                file_path TEXT NOT NULL,
                branch TEXT NOT NULL,
                interval_minutes INTEGER NOT NULL DEFAULT 5
                    CHECK(interval_minutes >= 5),
                active INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL DEFAULT 'PENDING',
                last_checked TEXT,
                last_error TEXT,
                baseline TEXT,
                risk_score INTEGER NOT NULL DEFAULT 0,
                breaking_changes INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS monitoring_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                monitor_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                message TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                report TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(monitor_id) REFERENCES monitors(id)
            )
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_monitors_user
            ON monitors(user_id)
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_alerts_user
            ON monitoring_alerts(user_id)
        """)

        conn.commit()


if __name__ == "__main__":
    init_monitoring_db()
    print("Monitoring database initialized successfully.")

