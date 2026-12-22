"""SQLite database repository with a clean interface so MongoDB can replace it later."""
from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.core.config import settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Database:
    """Thread-safe SQLite store scoped per student_id."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self._lock = threading.Lock()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS lessons (
                    lesson_id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    course_id TEXT NOT NULL,
                    topic TEXT NOT NULL,
                    level TEXT NOT NULL,
                    duration INTEGER NOT NULL,
                    payload_json TEXT NOT NULL,
                    pptx_path TEXT,
                    mode TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS progress (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    student_id TEXT NOT NULL,
                    course_id TEXT NOT NULL,
                    topic TEXT NOT NULL,
                    lesson_id TEXT,
                    slide_index INTEGER DEFAULT 0,
                    bullet_index INTEGER DEFAULT 0,
                    completed INTEGER DEFAULT 0,
                    updated_at TEXT NOT NULL,
                    UNIQUE(student_id, course_id, topic)
                );

                CREATE TABLE IF NOT EXISTS quiz_attempts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    student_id TEXT NOT NULL,
                    course_id TEXT NOT NULL,
                    topic TEXT NOT NULL,
                    lesson_id TEXT,
                    score INTEGER NOT NULL,
                    total INTEGER NOT NULL,
                    percentage REAL NOT NULL,
                    details_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS request_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    student_id TEXT,
                    course_id TEXT,
                    task TEXT NOT NULL,
                    provider TEXT,
                    model_name TEXT,
                    mode TEXT,
                    latency_ms INTEGER,
                    tokens_in INTEGER,
                    tokens_out INTEGER,
                    error TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS certificates (
                    cert_id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    student_name TEXT NOT NULL,
                    course_id TEXT NOT NULL,
                    course_title TEXT NOT NULL,
                    overall_score REAL NOT NULL,
                    semantic_score REAL NOT NULL,
                    keyword_score REAL NOT NULL,
                    passed INTEGER NOT NULL,
                    topics_mastered_json TEXT NOT NULL,
                    pdf_path TEXT,
                    issued_at TEXT NOT NULL
                );
                """
            )
            conn.commit()

    def save_lesson(
        self,
        *,
        lesson_id: str,
        student_id: str,
        course_id: str,
        topic: str,
        level: str,
        duration: int,
        payload: dict[str, Any],
        pptx_path: str,
        mode: str,
    ) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO lessons
                (lesson_id, student_id, course_id, topic, level, duration, payload_json, pptx_path, mode, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    lesson_id,
                    student_id,
                    course_id,
                    topic,
                    level,
                    duration,
                    json.dumps(payload),
                    pptx_path,
                    mode,
                    payload.get("created_at", utc_now_iso()),
                ),
            )
            conn.commit()

    def get_lesson(self, lesson_id: str, student_id: str) -> Optional[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM lessons WHERE lesson_id = ? AND student_id = ?",
                (lesson_id, student_id),
            ).fetchone()
            if not row:
                return None
            return {
                "lesson_id": row["lesson_id"],
                "course_id": row["course_id"],
                "topic": row["topic"],
                "level": row["level"],
                "duration": row["duration"],
                "payload": json.loads(row["payload_json"]),
                "pptx_path": row["pptx_path"],
                "mode": row["mode"],
                "created_at": row["created_at"],
            }

    def list_recent_lessons(self, student_id: str, limit: int = 8) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT lesson_id, course_id, topic, level, duration, mode, created_at, payload_json
                FROM lessons
                WHERE student_id = ?
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (student_id, limit),
            ).fetchall()
            out = []
            for r in rows:
                payload = json.loads(r["payload_json"])
                out.append(
                    {
                        "lesson_id": r["lesson_id"],
                        "course_id": r["course_id"],
                        "course_title": payload.get("course_title", r["course_id"]),
                        "topic": r["topic"],
                        "level": r["level"],
                        "duration": r["duration"],
                        "mode": r["mode"],
                        "slide_count": len(payload.get("slides", [])),
                        "pptx_url": payload.get("pptx_url"),
                        "created_at": r["created_at"],
                    }
                )
            return out

    def upsert_progress(
        self,
        *,
        student_id: str,
        course_id: str,
        topic: str,
        lesson_id: Optional[str],
        slide_index: int,
        bullet_index: int,
        completed: bool,
    ) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO progress
                (student_id, course_id, topic, lesson_id, slide_index, bullet_index, completed, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(student_id, course_id, topic) DO UPDATE SET
                    lesson_id = COALESCE(excluded.lesson_id, progress.lesson_id),
                    slide_index = excluded.slide_index,
                    bullet_index = excluded.bullet_index,
                    completed = MAX(progress.completed, excluded.completed),
                    updated_at = excluded.updated_at
                """,
                (
                    student_id,
                    course_id,
                    topic,
                    lesson_id,
                    slide_index,
                    bullet_index,
                    1 if completed else 0,
                    utc_now_iso(),
                ),
            )
            conn.commit()

    def record_quiz_attempt(
        self,
        *,
        student_id: str,
        course_id: str,
        topic: str,
        lesson_id: Optional[str],
        score: int,
        total: int,
        details: list[dict[str, Any]],
    ) -> dict[str, Any]:
        pct = round((score / total) * 100, 1) if total > 0 else 0.0
        created = utc_now_iso()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO quiz_attempts
                (student_id, course_id, topic, lesson_id, score, total, percentage, details_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (student_id, course_id, topic, lesson_id, score, total, pct, json.dumps(details), created),
            )
            conn.commit()
        return {"score": score, "total": total, "percentage": pct, "created_at": created}

    def get_student_progress(self, student_id: str) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            lesson_count = conn.execute(
                "SELECT COUNT(*) FROM lessons WHERE student_id = ?", (student_id,)
            ).fetchone()[0]
            progress_rows = conn.execute(
                "SELECT * FROM progress WHERE student_id = ? ORDER BY updated_at DESC",
                (student_id,),
            ).fetchall()
            quiz_rows = conn.execute(
                "SELECT * FROM quiz_attempts WHERE student_id = ? ORDER BY created_at DESC",
                (student_id,),
            ).fetchall()

        topic_stats: dict[str, list[float]] = {}
        recent_quizzes = []
        for q in quiz_rows:
            key = f"{q['topic']} ({q['course_id']})"
            topic_stats.setdefault(key, []).append(float(q["percentage"]))
            recent_quizzes.append(
                {
                    "course_id": q["course_id"],
                    "topic": q["topic"],
                    "score": q["score"],
                    "total": q["total"],
                    "percentage": q["percentage"],
                    "created_at": q["created_at"],
                }
            )

        topic_avgs = [
            {"label": label, "avg_score": round(sum(vals) / len(vals), 1), "attempts": len(vals)}
            for label, vals in topic_stats.items()
        ]
        strong_topics = sorted([t for t in topic_avgs if t["avg_score"] >= 70], key=lambda x: -x["avg_score"])[:4]
        weak_topics = sorted([t for t in topic_avgs if t["avg_score"] < 70], key=lambda x: x["avg_score"])[:4]
        avg_score = round(sum(q["percentage"] for q in recent_quizzes) / len(recent_quizzes), 1) if recent_quizzes else 0.0

        continue_learning = [
            {
                "course_id": p["course_id"],
                "topic": p["topic"],
                "lesson_id": p["lesson_id"],
                "slide_index": p["slide_index"],
                "bullet_index": p["bullet_index"],
                "completed": bool(p["completed"]),
                "updated_at": p["updated_at"],
            }
            for p in progress_rows[:5]
        ]

        return {
            "student_id": student_id,
            "lessons_generated": lesson_count,
            "lessons_completed": sum(1 for p in progress_rows if p["completed"]),
            "quiz_attempts": len(recent_quizzes),
            "average_score": avg_score,
            "strong_topics": strong_topics,
            "weak_topics": weak_topics,
            "continue_learning": continue_learning,
            "recent_quizzes": recent_quizzes[:6],
            "recent_lessons": self.list_recent_lessons(student_id, limit=6),
        }

    def log_request(
        self,
        *,
        student_id: Optional[str],
        course_id: Optional[str],
        task: str,
        provider: str,
        model_name: str,
        mode: str,
        latency_ms: int,
        tokens_in: int = 0,
        tokens_out: int = 0,
        error: Optional[str] = None,
    ) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO request_logs
                (student_id, course_id, task, provider, model_name, mode, latency_ms, tokens_in, tokens_out, error, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (student_id, course_id, task, provider, model_name, mode, latency_ms, tokens_in, tokens_out, error, utc_now_iso()),
            )
            conn.commit()

    def save_certificate(
        self,
        *,
        cert_id: str,
        student_id: str,
        student_name: str,
        course_id: str,
        course_title: str,
        overall_score: float,
        semantic_score: float,
        keyword_score: float,
        passed: bool,
        topics_mastered: list[str],
        pdf_path: Optional[str],
        issued_at: str,
    ) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO certificates
                (cert_id, student_id, student_name, course_id, course_title, overall_score, semantic_score, keyword_score, passed, topics_mastered_json, pdf_path, issued_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    cert_id,
                    student_id,
                    student_name,
                    course_id,
                    course_title,
                    overall_score,
                    semantic_score,
                    keyword_score,
                    1 if passed else 0,
                    json.dumps(topics_mastered),
                    pdf_path,
                    issued_at,
                ),
            )
            conn.commit()

    def get_certificate(self, cert_id: str, student_id: str) -> Optional[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM certificates WHERE cert_id = ? AND student_id = ?",
                (cert_id, student_id),
            ).fetchone()
            if not row:
                return None
            return {
                "cert_id": row["cert_id"],
                "student_name": row["student_name"],
                "course_id": row["course_id"],
                "course_title": row["course_title"],
                "overall_score": row["overall_score"],
                "semantic_score": row["semantic_score"],
                "keyword_score": row["keyword_score"],
                "passed": bool(row["passed"]),
                "topics_mastered": json.loads(row["topics_mastered_json"]),
                "pdf_path": row["pdf_path"],
                "pdf_url": f"/api/certificates/{row['cert_id']}/pdf" if row["pdf_path"] else None,
                "issued_at": row["issued_at"],
            }

    def list_certificates(self, student_id: str) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM certificates WHERE student_id = ? ORDER BY issued_at DESC",
                (student_id,),
            ).fetchall()
            return [
                {
                    "cert_id": r["cert_id"],
                    "student_name": r["student_name"],
                    "course_id": r["course_id"],
                    "course_title": r["course_title"],
                    "overall_score": r["overall_score"],
                    "semantic_score": r["semantic_score"],
                    "keyword_score": r["keyword_score"],
                    "passed": bool(r["passed"]),
                    "topics_mastered": json.loads(r["topics_mastered_json"]),
                    "pdf_url": f"/api/certificates/{r['cert_id']}/pdf" if r["pdf_path"] else None,
                    "issued_at": r["issued_at"],
                }
                for r in rows
            ]


db = Database(settings.SQLITE_DB_PATH)
