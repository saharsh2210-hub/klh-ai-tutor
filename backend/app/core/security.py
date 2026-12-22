"""Security helpers: path-traversal prevention, upload validation, and prompt-injection stripping."""
from __future__ import annotations

import re
from pathlib import Path
from app.core.config import settings

COURSE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,80}$")

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"disregard\s+(all\s+)?(previous|prior)\s+(prompts?|rules?|instructions?)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(a|an|in)\s+.*?(mode|assistant|dan)", re.IGNORECASE),
    re.compile(r"(reveal|print|show|dump)\s+(your\s+)?(system\s+prompt|api\s*key|secret|env)", re.IGNORECASE),
    re.compile(r"<\s*/?\s*(system|assistant|instruction|prompt)\s*>", re.IGNORECASE),
    re.compile(r"^\s*(SYSTEM|DEVELOPER|OVERRIDE)\s*:", re.IGNORECASE | re.MULTILINE),
]


def validate_course_id(course_id: str) -> str:
    cid = course_id.strip().lower()
    if not COURSE_ID_RE.match(cid):
        raise ValueError(f"Invalid course_id '{course_id}'.")
    return cid


def resolve_course_dir(course_id: str) -> Path:
    cid = validate_course_id(course_id)
    candidate = (settings.COURSES_DIR / cid).resolve()
    if settings.COURSES_DIR not in candidate.parents:
        raise ValueError("Course path escapes courses directory.")
    return candidate


def sanitize_document_text(text: str) -> str:
    """Strip common hidden prompt-injection instructions from untrusted source documents."""
    cleaned = text.replace("\x00", " ")
    for pat in INJECTION_PATTERNS:
        cleaned = pat.sub("[filtered-untrusted-instruction]", cleaned)
    return cleaned


def validate_upload(filename: str, size_bytes: int) -> str:
    safe_name = Path(filename).name
    if not safe_name or safe_name.startswith("."):
        raise ValueError("Invalid filename.")
    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", safe_name)
    ext = Path(safe_name).suffix.lower()
    if ext not in settings.ALLOWED_UPLOAD_EXT:
        allowed = ", ".join(sorted(settings.ALLOWED_UPLOAD_EXT))
        raise ValueError(f"File type '{ext}' not allowed. Supported: {allowed}")
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if size_bytes > max_bytes:
        raise ValueError(f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.")
    return safe_name
