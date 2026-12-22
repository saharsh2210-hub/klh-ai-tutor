"""Document extraction and page-aware chunking service (PyMuPDF + plain text formats)."""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path
from typing import Any

import pymupdf

from app.core.security import sanitize_document_text


def _normalize_whitespace(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _chunk_text(text: str, chunk_words: int = 160, overlap_words: int = 35) -> list[str]:
    words = text.split()
    if not words:
        return []
    if len(words) <= chunk_words:
        return [" ".join(words)]
    chunks: list[str] = []
    step = max(40, chunk_words - overlap_words)
    start = 0
    while start < len(words):
        end = min(len(words), start + chunk_words)
        chunks.append(" ".join(words[start:end]))
        if end >= len(words):
            break
        start += step
    return chunks


def extract_chunks_from_file(course_id: str, file_path: Path) -> list[dict[str, Any]]:
    """Extract sanitized, citation-preserving chunks from a single source file."""
    ext = file_path.suffix.lower()
    chunks: list[dict[str, Any]] = []

    def push_page_text(page_number: int, raw_text: str) -> None:
        cleaned = _normalize_whitespace(sanitize_document_text(raw_text))
        if len(cleaned) < 25:
            return
        for idx, segment in enumerate(_chunk_text(cleaned)):
            chunks.append(
                {
                    "chunk_id": f"{course_id}::{file_path.name}::p{page_number}::c{idx}",
                    "course_id": course_id,
                    "source_file": file_path.name,
                    "page_number": page_number,
                    "text": segment,
                }
            )

    if ext == ".pdf":
        with pymupdf.open(file_path) as doc:
            for page_idx, page in enumerate(doc, start=1):
                push_page_text(page_idx, page.get_text("text"))
    elif ext in {".txt", ".md"}:
        content = file_path.read_text(encoding="utf-8", errors="ignore")
        # Split long text files into logical ~250-word virtual pages for clean citations
        paragraphs = [p.strip() for p in content.split("\n\n") if p.strip()]
        buf: list[str] = []
        word_count = 0
        page_num = 1
        for p in paragraphs:
            buf.append(p)
            word_count += len(p.split())
            if word_count >= 240:
                push_page_text(page_num, "\n".join(buf))
                buf, word_count = [], 0
                page_num += 1
        if buf:
            push_page_text(page_num, "\n".join(buf))
    elif ext == ".csv":
        with file_path.open("r", encoding="utf-8", errors="ignore", newline="") as f:
            reader = list(csv.reader(f))
        if reader:
            header = reader[0]
            rows_per_page = 20
            for start in range(1, len(reader), rows_per_page):
                page_num = (start // rows_per_page) + 1
                batch = reader[start : start + rows_per_page]
                lines = [" | ".join(header)] + [" | ".join(r) for r in batch]
                push_page_text(page_num, "\n".join(lines))
    elif ext == ".json":
        try:
            data = json.loads(file_path.read_text(encoding="utf-8", errors="ignore"))
            if isinstance(data, list):
                for idx, item in enumerate(data, start=1):
                    push_page_text(idx, json.dumps(item, ensure_ascii=False))
            else:
                push_page_text(1, json.dumps(data, ensure_ascii=False, indent=2))
        except json.JSONDecodeError:
            push_page_text(1, file_path.read_text(encoding="utf-8", errors="ignore"))

    return chunks


def extract_course_chunks(course_id: str, sources_dir: Path) -> list[dict[str, Any]]:
    if not sources_dir.exists():
        return []
    all_chunks: list[dict[str, Any]] = []
    for f in sorted(sources_dir.iterdir()):
        if f.is_file():
            all_chunks.extend(extract_chunks_from_file(course_id, f))
    return all_chunks
