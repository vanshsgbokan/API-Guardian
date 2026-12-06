import sqlite3
from contextlib import closing

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from auth import get_current_user
from monitoring_db import DB_PATH, init_monitoring_db
from github_engine import parse_repository

router = APIRouter(
    prefix="/monitoring",
    tags=["API Monitoring"]
)

init_monitoring_db()


class MonitorRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    repository: str = Field(max_length=300)
    file_path: str = Field(max_length=500)
    branch: str = Field(default="main", max_length=200)
    interval_minutes: int = Field(default=5, ge=5, le=1440)


def connect():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@router.get("/status")
def monitoring_status(user=Depends(get_current_user)):
    from monitoring_scheduler import scheduler
    return {
        "status": "ready",
        "engine": "API Monitoring",
        "scheduler": "running" if scheduler.running else "stopped"
    }


@router.post("/create")
def create_monitor(
    request: MonitorRequest,
    user=Depends(get_current_user)
):
    owner, repo = parse_repository(request.repository)

    name = request.name.strip()
    branch = request.branch.strip()
    file_path = request.file_path.strip()

    if not name or not branch:
        raise HTTPException(
            status_code=400,
            detail="Name and branch are required."
        )

    if any(
        part in ("", ".", "..")
        for part in file_path.split("/")
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid file path."
        )

    if not file_path.lower().endswith(
        (".json", ".yaml", ".yml")
    ):
        raise HTTPException(
            status_code=400,
            detail="Only JSON and YAML are supported."
        )

    with closing(connect()) as conn:
        with conn:
            count = conn.execute(
                "SELECT COUNT(*) FROM monitors WHERE user_id = ?",
                (user["id"],)
            ).fetchone()[0]

            if count >= 10:
                raise HTTPException(
                    status_code=400,
                    detail="Maximum 10 monitors per account."
                )

            cursor = conn.execute("""
                INSERT INTO monitors (
                    user_id,
                    name,
                    repository,
                    file_path,
                    branch,
                    interval_minutes
                )
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                user["id"],
                name,
                f"https://github.com/{owner}/{repo}",
                file_path,
                branch,
                request.interval_minutes
            ))

            monitor_id = cursor.lastrowid

    return {
        "success": True,
        "message": "Monitor created successfully.",
        "monitor_id": monitor_id
    }


@router.get("/list")
def list_monitors(user=Depends(get_current_user)):

    with closing(connect()) as conn:

        rows = conn.execute("""
            SELECT
                id, name, repository, file_path,
                branch, interval_minutes, active,
                status, last_checked, last_error,
                risk_score, breaking_changes, created_at
            FROM monitors
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user["id"],)).fetchall()

    return {
        "monitors": [dict(row) for row in rows]
    }


@router.get("/alerts")
def list_alerts(user=Depends(get_current_user)):

    with closing(connect()) as conn:

        rows = conn.execute("""
            SELECT id, monitor_id, message,
                   risk_score, created_at
            FROM monitoring_alerts
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT 100
        """, (user["id"],)).fetchall()

    return {
        "alerts": [dict(row) for row in rows]
    }


@router.delete("/{monitor_id}")
def delete_monitor(
    monitor_id: int,
    user=Depends(get_current_user)
):

    with closing(connect()) as conn:
        with conn:

            conn.execute("""
                DELETE FROM monitoring_alerts
                WHERE monitor_id = ? AND user_id = ?
            """, (monitor_id, user["id"]))

            cursor = conn.execute("""
                DELETE FROM monitors
                WHERE id = ? AND user_id = ?
            """, (monitor_id, user["id"]))

            if cursor.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Monitor not found."
                )

    return {
        "success": True,
        "message": "Monitor deleted successfully."
    }

