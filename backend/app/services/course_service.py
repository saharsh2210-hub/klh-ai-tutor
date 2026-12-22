"""Plug-and-play course discovery service.

Every subfolder inside courses/ containing course.yaml is automatically discovered.
Adding a new course requires zero Python or React code changes.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

import pymupdf
import yaml

from app.core.config import settings
from app.core.security import resolve_course_dir, validate_course_id
from app.models.schemas import CourseDetail, CourseSummary, SourceFileInfo


def _count_pdf_pages(path: Path) -> Optional[int]:
    if path.suffix.lower() != ".pdf":
        return None
    try:
        with pymupdf.open(path) as doc:
            return len(doc)
    except Exception:
        return None


def _load_eval_entries(course_dir: Path) -> list[dict]:
    eval_path = course_dir / "eval" / "questions.jsonl"
    if not eval_path.exists():
        return []
    items = []
    for line in eval_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            items.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return items


def _read_course_yaml(course_dir: Path) -> Optional[dict]:
    yaml_path = course_dir / "course.yaml"
    if not yaml_path.exists():
        return None
    data = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        return None
    return data


def _list_sources(course_dir: Path) -> list[SourceFileInfo]:
    sources_dir = course_dir / "sources"
    if not sources_dir.exists():
        return []
    files: list[SourceFileInfo] = []
    for f in sorted(sources_dir.iterdir()):
        if not f.is_file():
            continue
        ext = f.suffix.lower()
        if ext not in settings.ALLOWED_UPLOAD_EXT:
            continue
        files.append(
            SourceFileInfo(
                name=f.name,
                extension=ext,
                size_bytes=f.stat().st_size,
                pages=_count_pdf_pages(f),
            )
        )
    return files


def discover_courses(get_index_stats=None) -> list[CourseSummary]:
    """Dynamically discover all valid course packs in courses/."""
    settings.COURSES_DIR.mkdir(parents=True, exist_ok=True)
    summaries: list[CourseSummary] = []
    for entry in sorted(settings.COURSES_DIR.iterdir()):
        if not entry.is_dir():
            continue
        meta = _read_course_yaml(entry)
        if not meta:
            continue
        cid = str(meta.get("id") or entry.name).strip().lower()
        try:
            cid = validate_course_id(cid)
        except ValueError:
            continue
        sources = _list_sources(entry)
        topics = [str(t) for t in meta.get("topics", [])]
        eval_items = _load_eval_entries(entry)
        indexed_chunks, backend = (0, "not-indexed")
        if get_index_stats is not None:
            indexed_chunks, backend = get_index_stats(cid)

        summaries.append(
            CourseSummary(
                id=cid,
                title=str(meta.get("title", cid)),
                sdp_no=meta.get("sdp_no"),
                cluster=str(meta.get("cluster", "General")),
                audience=str(meta.get("audience", "Undergraduate students")),
                persona=str(meta.get("persona", "")),
                notice=meta.get("notice"),
                topics=topics,
                sources=sources,
                source_count=len(sources),
                topic_count=len(topics),
                indexed_chunks=indexed_chunks,
                has_eval=len(eval_items) > 0,
                eval_count=len(eval_items),
                retrieval_backend=backend,
            )
        )
    return summaries


def get_course_detail(course_id: str, get_index_stats=None) -> CourseDetail:
    cid = validate_course_id(course_id)
    course_dir = resolve_course_dir(cid)
    if not course_dir.exists():
        # Fallback: locate folder whose course.yaml declares matching id
        matched = None
        for entry in settings.COURSES_DIR.iterdir():
            if not entry.is_dir():
                continue
            meta = _read_course_yaml(entry)
            if meta and str(meta.get("id", "")).strip().lower() == cid:
                matched = entry
                break
        if matched is None:
            raise FileNotFoundError(f"Course '{course_id}' not found.")
        course_dir = matched

    meta = _read_course_yaml(course_dir)
    if not meta:
        raise FileNotFoundError(f"course.yaml missing in course '{course_id}'.")

    sources = _list_sources(course_dir)
    topics = [str(t) for t in meta.get("topics", [])]
    eval_items = _load_eval_entries(course_dir)
    indexed_chunks, backend = (0, "not-indexed")
    if get_index_stats is not None:
        indexed_chunks, backend = get_index_stats(cid)

    return CourseDetail(
        id=cid,
        title=str(meta.get("title", cid)),
        sdp_no=meta.get("sdp_no"),
        cluster=str(meta.get("cluster", "General")),
        audience=str(meta.get("audience", "Undergraduate students")),
        persona=str(meta.get("persona", "")),
        notice=meta.get("notice"),
        topics=topics,
        sources=sources,
        source_count=len(sources),
        topic_count=len(topics),
        indexed_chunks=indexed_chunks,
        has_eval=len(eval_items) > 0,
        eval_count=len(eval_items),
        retrieval_backend=backend,
        modality_tasks=meta.get("modality_tasks", {}) or {},
        teach_settings=meta.get("teach_settings", {}) or {},
        refusal_rule=str(
            meta.get(
                "refusal_rule",
                "Respond strictly with 'Not found in this course's sources' when unsupported.",
            )
        ),
    )


def get_course_folder(course_id: str) -> Path:
    cid = validate_course_id(course_id)
    candidate = resolve_course_dir(cid)
    if candidate.exists() and (candidate / "course.yaml").exists():
        return candidate
    for entry in settings.COURSES_DIR.iterdir():
        if entry.is_dir():
            meta = _read_course_yaml(entry)
            if meta and str(meta.get("id", "")).strip().lower() == cid:
                return entry
    raise FileNotFoundError(f"Course '{course_id}' not found.")


def load_course_eval_questions(course_id: str) -> list[dict]:
    return _load_eval_entries(get_course_folder(course_id))
