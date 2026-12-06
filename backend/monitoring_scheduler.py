import json
import logging
import asyncio

from datetime import datetime, timezone
from contextlib import closing

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from monitoring_engine import connect
from github_engine import parse_repository, fetch_specification

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler(timezone="UTC")


async def check_monitor(monitor, compare_callback):

    monitor_id = monitor["id"]
    user_id = monitor["user_id"]
    now = datetime.now(timezone.utc).isoformat()

    try:
        owner, repo = parse_repository(
            monitor["repository"]
        )

        latest = await asyncio.wait_for(
            fetch_specification(
                owner,
                repo,
                monitor["branch"],
                monitor["file_path"]
            ),
            timeout=30
        )

        latest_json = json.dumps(
            latest,
            sort_keys=True,
            allow_nan=False
        )

        if len(latest_json) > 2000000:
            raise ValueError("Specification too large.")

        baseline = monitor["baseline"]
        report = None

        status = "HEALTHY"
        risk = 0
        breaking = 0

        if baseline:
            previous = json.loads(baseline)

            if previous == latest:
                status = monitor["status"]

                if status == "ERROR":
                    status = (
                        "RISK"
                        if monitor["breaking_changes"]
                        else "HEALTHY"
                    )

                risk = monitor["risk_score"]
                breaking = monitor["breaking_changes"]

            else:
                report = await asyncio.to_thread(
                    compare_callback,
                    previous,
                    latest,
                    user_id
                )

                risk = report["riskScore"]
                breaking = report["breakingChanges"]

                if breaking > 0:
                    status = "RISK"

        with closing(connect()) as conn:
            with conn:

                cursor = conn.execute("""
                    UPDATE monitors
                    SET baseline = ?,
                        status = ?,
                        last_checked = ?,
                        last_error = NULL,
                        risk_score = ?,
                        breaking_changes = ?
                    WHERE id = ?
                      AND user_id = ?
                      AND active = 1
                """, (
                    latest_json,
                    status,
                    now,
                    risk,
                    breaking,
                    monitor_id,
                    user_id
                ))

                if cursor.rowcount and report and breaking > 0:

                    conn.execute("""
                        INSERT INTO monitoring_alerts (
                            monitor_id,
                            user_id,
                            message,
                            risk_score,
                            report
                        )
                        VALUES (?, ?, ?, ?, ?)
                    """, (
                        monitor_id,
                        user_id,
                        f"{breaking} breaking changes detected.",
                        risk,
                        json.dumps(report)
                    ))

    except Exception as exc:

        logger.warning(
            "Monitor %s failed: %s",
            monitor_id,
            type(exc).__name__
        )

        with closing(connect()) as conn:
            with conn:

                conn.execute("""
                    UPDATE monitors
                    SET status = 'ERROR',
                        last_checked = ?,
                        last_error = ?
                    WHERE id = ? AND user_id = ?
                """, (
                    now,
                    "API check failed. Verify repository, file and GitHub limits.",
                    monitor_id,
                    user_id
                ))


async def run_monitoring(compare_callback):

    with closing(connect()) as conn:

        monitors = conn.execute("""
            SELECT * FROM monitors
            WHERE active = 1
            AND (
                last_checked IS NULL
                OR julianday('now') >=
                   julianday(last_checked)
                   + interval_minutes / 1440.0
            )
            ORDER BY last_checked ASC
            LIMIT 3
        """).fetchall()

    for monitor in monitors:
        await check_monitor(
            dict(monitor),
            compare_callback
        )


def start_scheduler(compare_callback):

    if scheduler.running:
        return

    scheduler.add_job(
        run_monitoring,
        "interval",
        minutes=5,
        args=[compare_callback],
        id="api_monitoring",
        replace_existing=True,
        max_instances=1,
        coalesce=True
    )

    scheduler.start()

    logger.info("API Guardian monitoring scheduler started.")


def stop_scheduler():

    if scheduler.running:
        scheduler.shutdown(wait=False)
