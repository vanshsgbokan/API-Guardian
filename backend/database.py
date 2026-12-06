from config import DATA_DIR, get_jwt_secret
import sqlite3
import json
from pathlib import Path
from datetime import datetime, timezone

DB_PATH = DATA_DIR / "guardian.db"


def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS analysis_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                breaking_changes INTEGER NOT NULL,
                risk_score INTEGER NOT NULL,
                risk_level TEXT NOT NULL,
                report TEXT NOT NULL,
                user_id INTEGER
            )
        """)

        columns = [
            row[1] for row in
            conn.execute("PRAGMA table_info(analysis_history)")
        ]

        if "user_id" not in columns:
            conn.execute("""
                ALTER TABLE analysis_history
                ADD COLUMN user_id INTEGER
            """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_history_user
            ON analysis_history(user_id)
        """)


def save_analysis(result, user_id):
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute("""
            INSERT INTO analysis_history (
                created_at,
                breaking_changes,
                risk_score,
                risk_level,
                report,
                user_id
            ) VALUES (?, ?, ?, ?, ?, ?)
        """, (
            datetime.now(timezone.utc).isoformat(),
            result["breakingChanges"],
            result["riskScore"],
            result["riskLevel"],
            json.dumps(result),
            user_id
        ))

        return cursor.lastrowid


def get_history(user_id):
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row

        rows = conn.execute("""
            SELECT * FROM analysis_history
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user_id,)).fetchall()

        history = []

        for row in rows:
            item = dict(row)
            item["report"] = json.loads(item["report"])
            history.append(item)

        return history


def delete_analysis(analysis_id, user_id):
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute("""
            DELETE FROM analysis_history
            WHERE id = ? AND user_id = ?
        """, (analysis_id, user_id))

        return cursor.rowcount > 0


init_db()

if __name__ == "__main__":
    print("Secure database initialized successfully!")
    print(DB_PATH)

