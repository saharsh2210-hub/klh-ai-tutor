"""Open-Recall Course Mastery Certificate Service (Hybrid Semantic + Keyword Scoring).

Instead of topic-spoonfed MCQs, students answer an open-recall prompt:
  "Tell me everything you know about this course."

The evaluator combines:
1. Semantic Similarity (Sentence Transformers dense cosine if installed, else
   TF-IDF weighted + character n-gram cosine similarity against course chunks).
2. Keyword / Concept Coverage (stemmed domain terms extracted dynamically from
   each course topic's retrieved chunks — zero hardcoded course keywords).
3. Depth / anti-gaming factor so raw keyword stuffing without prose explanation
   cannot easily pass.

Passing score (>= 65%) unlocks a downloadable landscape PDF certificate generated
with PyMuPDF in the KLH-AI Tutor custom 5-color palette.
"""
from __future__ import annotations

import math
import re
import time
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pymupdf

from app.core.config import settings
from app.core.database import db
from app.models.schemas import ApiEnvelope, MetricsInfo, ModelInfo
from app.services.course_service import get_course_detail
from app.services.llm_provider import get_llm_provider
from app.services.qa_service import ensure_course_indexed
from app.services.vector_store import stem_token, tokenize, vector_store

PASS_THRESHOLD = 65.0

# 5-color UI palette in RGB [0..1]
C_TURQUOISE = (0x41 / 255, 0xD3 / 255, 0xBD / 255)
C_IVORY = (0xFF / 255, 0xFF / 255, 0xF2 / 255)
C_ORCHID = (0x79 / 255, 0x1E / 255, 0x94 / 255)
C_PEACH = (0xDE / 255, 0x64 / 255, 0x49 / 255)
C_CERULEAN = (0x40 / 255, 0x78 / 255, 0x99 / 255)
C_CERULEAN_DEEP = (0x24 / 255, 0x48 / 255, 0x5F / 255)
C_INK = (0x17 / 255, 0x2A / 255, 0x38 / 255)

GENERIC_COURSE_WORDS = {
    "demo", "demonstration", "material", "content", "sample", "klh", "tutor",
    "official", "university", "notes", "foundations", "study", "page", "example",
    "worked", "key", "concept", "concepts", "overview", "introduction", "chapter",
    "model", "models", "data", "value", "values", "system", "systems", "using",
    "based", "called", "common", "typical", "usually", "often", "different",
}

RAW_WORD_RE = re.compile(r"[a-zA-Z][a-zA-Z0-9+-]{2,}")


def _char_ngrams(text: str, n: int = 4) -> Counter[str]:
    clean = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", text.lower())).strip()
    if len(clean) < n:
        return Counter([clean]) if clean else Counter()
    return Counter(clean[i : i + n] for i in range(len(clean) - n + 1))


def _cosine_counter(a: Counter, b: Counter) -> float:
    if not a or not b:
        return 0.0
    common = set(a).intersection(b)
    if not common:
        return 0.0
    dot = sum(a[k] * b[k] for k in common)
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def _try_dense_cosine(text_a: str, text_b: str) -> tuple[float | None, str]:
    """Use Sentence Transformers dense embeddings if installed; otherwise return None."""
    try:
        from sentence_transformers import SentenceTransformer  # noqa: F401
        import numpy as np

        if not hasattr(_try_dense_cosine, "_model"):
            _try_dense_cosine._model = SentenceTransformer(settings.EMBEDDING_MODEL)  # type: ignore[attr-defined]
        emb = _try_dense_cosine._model.encode([text_a, text_b], normalize_embeddings=True)  # type: ignore[attr-defined]
        score = float(np.dot(emb[0], emb[1]))
        return max(0.0, min(1.0, score)), "sentence-transformers-dense"
    except Exception:
        return None, "tfidf-char-ngram-cosine"


def _semantic_similarity(student_text: str, reference_text: str) -> tuple[float, str]:
    """Compute semantic closeness (0..100 scale)."""
    dense, engine = _try_dense_cosine(student_text, reference_text)
    if dense is not None:
        # Calibrate typical cosine range [0.22..0.78] to human-intuitive [0..100]
        scaled = (dense - 0.18) / (0.76 - 0.18)
        return round(max(0.0, min(1.0, scaled)) * 100, 1), engine

    # Built-in hybrid semantic approximation: word-stem TF cosine + char 4-gram cosine
    tok_a = Counter(tokenize(student_text))
    tok_b = Counter(tokenize(reference_text))
    tok_cos = _cosine_counter(tok_a, tok_b)
    ng_cos = _cosine_counter(_char_ngrams(student_text, 4), _char_ngrams(reference_text, 4))
    raw = 0.60 * tok_cos + 0.40 * ng_cos
    # Calibrate lexical-semantic cosine so solid student recall lands around 75-95%
    scaled = raw / 0.52
    return round(max(0.0, min(1.0, scaled)) * 100, 1), engine


def _extract_key_concepts(text: str, max_terms: int = 10) -> list[tuple[str, str]]:
    """Return list of (display_term, stem) extracted dynamically from topic passages."""
    display_by_stem: dict[str, str] = {}
    counts: Counter[str] = Counter()
    for w in RAW_WORD_RE.findall(text):
        low = w.lower()
        if low in GENERIC_COURSE_WORDS or len(low) <= 2:
            continue
        st = stem_token(low)
        if len(st) <= 2 or st in GENERIC_COURSE_WORDS:
            continue
        counts[st] += 1
        # Keep first readable form (prefer uppercase acronyms like TCP, PWM, MSE)
        if st not in display_by_stem or (w.isupper() and len(w) <= 5):
            display_by_stem[st] = w if w.isupper() else low

    # Filter common English stop tokens via tokenize check
    valid_stems = set(tokenize(text))
    ranked = [
        (display_by_stem[st], st)
        for st, _ in counts.most_common(40)
        if st in valid_stems and st in display_by_stem
    ]
    return ranked[:max_terms]


def _generate_certificate_pdf(
    *,
    cert_id: str,
    student_name: str,
    course_title: str,
    cluster: str,
    overall_score: float,
    semantic_score: float,
    keyword_score: float,
    topics_mastered: list[str],
    issued_date: str,
    out_path: Path,
) -> Path:
    """Create a polished landscape A4 PDF certificate in our 5-color palette."""
    doc = pymupdf.open()
    page = doc.new_page(width=842, height=595)  # Landscape A4

    # Ivory canvas background
    page.draw_rect(pymupdf.Rect(0, 0, 842, 595), color=None, fill=C_IVORY)

    # Outer Cerulean frame + inner Turquoise accent border
    page.draw_rect(pymupdf.Rect(20, 20, 822, 575), color=C_CERULEAN_DEEP, width=6)
    page.draw_rect(pymupdf.Rect(34, 34, 808, 561), color=C_TURQUOISE, width=2)

    # Left decorative Royal Orchid & Burnt Peach ribbon stripe
    page.draw_rect(pymupdf.Rect(34, 34, 62, 561), color=None, fill=C_ORCHID)
    page.draw_rect(pymupdf.Rect(62, 34, 70, 561), color=None, fill=C_PEACH)

    # Top brand header pill
    page.draw_rect(pymupdf.Rect(306, 62, 566, 94), color=C_TURQUOISE, fill=C_CERULEAN_DEEP, width=1.2)
    page.insert_textbox(
        pymupdf.Rect(306, 69, 566, 94),
        "KLH-AI TUTOR  •  MASTERY CERTIFICATE",
        fontsize=10.5,
        fontname="hebo",
        color=C_TURQUOISE,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )

    # Title
    page.insert_textbox(
        pymupdf.Rect(95, 112, 778, 162),
        "Certificate of Course Mastery",
        fontsize=34,
        fontname="hebo",
        color=C_ORCHID,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )
    page.draw_line((260, 164), (612, 164), color=C_TURQUOISE, width=2)

    # Subtitle
    page.insert_textbox(
        pymupdf.Rect(95, 180, 778, 206),
        "THIS CERTIFIES THAT",
        fontsize=11,
        fontname="hebo",
        color=C_CERULEAN,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )

    # Student Name
    page.insert_textbox(
        pymupdf.Rect(95, 210, 778, 260),
        student_name,
        fontsize=30,
        fontname="hebo",
        color=C_INK,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )
    page.draw_line((220, 260), (652, 260), color=C_PEACH, width=1.4)

    # Description
    page.insert_textbox(
        pymupdf.Rect(110, 274, 762, 310),
        "has successfully demonstrated comprehensive conceptual recall via Open-Recall AI Viva Evaluation in",
        fontsize=12.5,
        fontname="helv",
        color=C_CERULEAN_DEEP,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )

    # Course Title
    page.insert_textbox(
        pymupdf.Rect(95, 310, 778, 352),
        course_title,
        fontsize=22,
        fontname="hebo",
        color=C_CERULEAN_DEEP,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )
    page.insert_textbox(
        pymupdf.Rect(95, 346, 778, 368),
        f"Cluster: {cluster}",
        fontsize=10.5,
        fontname="helv",
        color=C_CERULEAN,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )

    # Score cards (Overall / Semantic / Keyword)
    cards = [
        (160, "OVERALL MASTERY", f"{overall_score:.1f}%", C_ORCHID),
        (356, "SEMANTIC SCORE", f"{semantic_score:.1f}%", C_CERULEAN),
        (552, "KEYWORD COVERAGE", f"{keyword_score:.1f}%", C_PEACH),
    ]
    for x, label, val, accent in cards:
        page.draw_rect(pymupdf.Rect(x, 386, x + 162, 452), color=accent, fill=(1, 1, 1), width=1.6)
        page.draw_rect(pymupdf.Rect(x, 386, x + 162, 393), color=None, fill=accent)
        page.insert_textbox(
            pymupdf.Rect(x, 400, x + 162, 420),
            label,
            fontsize=8.5,
            fontname="hebo",
            color=C_CERULEAN_DEEP,
            align=pymupdf.TEXT_ALIGN_CENTER,
        )
        page.insert_textbox(
            pymupdf.Rect(x, 417, x + 162, 448),
            val,
            fontsize=21,
            fontname="hebo",
            color=accent,
            align=pymupdf.TEXT_ALIGN_CENTER,
        )

    # Mastered topics line
    mastered_line = (
        "Verified Topics: " + "  •  ".join(topics_mastered[:5])
        if topics_mastered
        else "Verified via Hybrid Semantic + Keyword Course Recall"
    )
    page.insert_textbox(
        pymupdf.Rect(105, 470, 767, 496),
        mastered_line,
        fontsize=9.5,
        fontname="helv",
        color=C_CERULEAN_DEEP,
        align=pymupdf.TEXT_ALIGN_CENTER,
    )

    # Footer metadata
    page.draw_line((110, 514), (762, 514), color=C_TURQUOISE, width=0.8)
    page.insert_text((112, 535), f"Certificate ID: {cert_id}", fontsize=9.5, fontname="hebo", color=C_CERULEAN_DEEP)
    page.insert_text((365, 535), f"Issued: {issued_date}", fontsize=9.5, fontname="helv", color=C_CERULEAN_DEEP)
    page.insert_text((600, 535), "KLH-AI Tutor Verification", fontsize=9.5, fontname="hebo", color=C_ORCHID)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out_path)
    doc.close()
    return out_path


async def evaluate_open_recall_certificate(
    *,
    course_id: str,
    student_name: str,
    answer: str,
    student_id: str,
) -> ApiEnvelope:
    """Grade student's open-recall explanation using BOTH semantic + keyword matching."""
    t0 = time.perf_counter()
    course = get_course_detail(course_id, get_index_stats=vector_store.stats)
    ensure_course_indexed(course.id)

    clean_answer = answer.strip()
    student_stems = set(tokenize(clean_answer))
    words_count = len(clean_answer.split())
    sentences_count = len([s for s in re.split(r"[.!?]+", clean_answer) if len(s.strip().split()) >= 4])

    # Evaluate each course topic strictly from this course's indexed chunks
    topics = course.topics if course.topics else [course.title]
    topic_results: list[dict[str, Any]] = []
    full_reference_parts: list[str] = []
    all_matched: list[str] = []
    all_missing: list[str] = []
    seen_matched: set[str] = set()
    seen_missing: set[str] = set()

    semantic_engine = "tfidf-char-ngram-cosine"
    for topic in topics:
        chunks = vector_store.search(course.id, topic, top_k=3)
        if not chunks:
            continue
        topic_ref = f"{topic}. " + " ".join(c["text"] for c in chunks)
        full_reference_parts.append(topic_ref)

        concepts = _extract_key_concepts(topic_ref, max_terms=8)
        matched = []
        missing = []
        for disp, st in concepts:
            if st in student_stems:
                matched.append(disp)
                if st not in seen_matched:
                    seen_matched.add(st)
                    all_matched.append(disp)
            else:
                missing.append(disp)
                if st not in seen_missing:
                    seen_missing.add(st)
                    all_missing.append(disp)

        kw_pct = round((len(matched) / max(1, len(concepts))) * 100, 1)
        sem_pct, semantic_engine = _semantic_similarity(clean_answer, topic_ref)
        combined = round(0.55 * sem_pct + 0.45 * kw_pct, 1)

        if combined >= 65:
            status = "mastered"
        elif combined >= 35:
            status = "partial"
        else:
            status = "missing"

        topic_results.append(
            {
                "topic": topic,
                "semantic_score": sem_pct,
                "keyword_score": kw_pct,
                "combined_score": combined,
                "status": status,
                "matched_keywords": matched[:8],
                "missing_keywords": missing[:6],
                "source_file": chunks[0]["source_file"],
                "page_number": int(chunks[0]["page_number"]),
            }
        )

    # Whole-course semantic score + average topic keyword coverage
    full_ref_text = " ".join(full_reference_parts) or course.title
    global_sem_score, semantic_engine = _semantic_similarity(clean_answer, full_ref_text)
    avg_topic_sem = (
        round(sum(t["semantic_score"] for t in topic_results) / len(topic_results), 1)
        if topic_results
        else global_sem_score
    )
    # Use the fairer blend between whole-course and per-topic semantic closeness
    semantic_score = round(0.55 * global_sem_score + 0.45 * avg_topic_sem, 1)
    keyword_score = (
        round(sum(t["keyword_score"] for t in topic_results) / len(topic_results), 1)
        if topic_results
        else 0.0
    )

    # Anti-gaming depth factor: raw keyword dumps (< 2 real sentences or < 25 words) are gently penalized
    depth_factor = 1.0
    if words_count < 15:
        depth_factor = 0.45
    elif words_count < 35:
        depth_factor = 0.72
    elif sentences_count < 2 and words_count < 55:
        depth_factor = 0.85

    raw_overall = 0.55 * semantic_score + 0.45 * keyword_score
    overall_score = round(min(100.0, raw_overall * depth_factor), 1)
    passed = overall_score >= PASS_THRESHOLD

    topics_mastered = [t["topic"] for t in topic_results if t["status"] == "mastered"]
    topics_to_revise = [t["topic"] for t in topic_results if t["status"] != "mastered"]

    # Generate concise, honest coaching feedback (Gemini if online, else grounded deterministic)
    feedback = (
        f"You recalled concepts across {len(topics_mastered)} of {len(topic_results)} course topics "
        f"(Semantic: {semantic_score:.1f}%, Keyword Coverage: {keyword_score:.1f}%)."
    )
    if depth_factor < 1.0:
        feedback += " Try explaining concepts in fuller sentences (aim for 50+ words) rather than short keywords to boost your mastery score."
    if topics_to_revise:
        feedback += f" Priority revision topics: {', '.join(topics_to_revise[:3])}."
    elif passed:
        feedback += " Outstanding breadth and clarity across the entire course!"

    llm_mode = "offline"
    llm_provider_name = "hybrid-scorer"
    llm_model_name = semantic_engine
    tokens_in = 0
    tokens_out = 0

    provider = get_llm_provider()
    if provider.is_configured():
        sys_p = (
            f"You are the KLH-AI Tutor awarding a mastery certificate for '{course.title}'. "
            "Give 2-3 encouraging, specific sentences of coaching feedback grounded strictly in the computed scores and missing topics below. Do not invent topics or scores."
        )
        usr_p = (
            f"Overall: {overall_score}% | Semantic: {semantic_score}% | Keyword: {keyword_score}%\n"
            f"Mastered topics: {topics_mastered}\n"
            f"Topics needing revision: {topics_to_revise}\n"
            f"Missing keywords: {all_missing[:10]}\n"
            f"Student answer excerpt: {clean_answer[:800]}"
        )
        resp = await provider.generate(usr_p, system_instruction=sys_p, temperature=0.3)
        if resp.mode == "online" and resp.text:
            feedback = resp.text.strip()
            llm_mode = "online"
            llm_provider_name = resp.provider
            llm_model_name = resp.model_name
            tokens_in = resp.tokens_in
            tokens_out = resp.tokens_out

    cert_record = None
    if passed:
        prefix = "".join(part[0] for part in course.id.split("-") if part)[:3].upper() or "KLH"
        cert_id = f"KLH-{prefix}-{uuid.uuid4().hex[:6].upper()}"
        issued_at = datetime.now(timezone.utc).isoformat()
        issued_date = datetime.now(timezone.utc).strftime("%B %d, %Y")
        pdf_path = settings.MEDIA_DIR / f"certificate_{cert_id}.pdf"

        _generate_certificate_pdf(
            cert_id=cert_id,
            student_name=student_name.strip(),
            course_title=course.title,
            cluster=course.cluster,
            overall_score=overall_score,
            semantic_score=semantic_score,
            keyword_score=keyword_score,
            topics_mastered=topics_mastered or [t["topic"] for t in topic_results[:3]],
            issued_date=issued_date,
            out_path=pdf_path,
        )
        db.save_certificate(
            cert_id=cert_id,
            student_id=student_id,
            student_name=student_name.strip(),
            course_id=course.id,
            course_title=course.title,
            overall_score=overall_score,
            semantic_score=semantic_score,
            keyword_score=keyword_score,
            passed=True,
            topics_mastered=topics_mastered,
            pdf_path=str(pdf_path),
            issued_at=issued_at,
        )
        cert_record = {
            "cert_id": cert_id,
            "student_name": student_name.strip(),
            "course_id": course.id,
            "course_title": course.title,
            "overall_score": overall_score,
            "semantic_score": semantic_score,
            "keyword_score": keyword_score,
            "passed": True,
            "topics_mastered": topics_mastered,
            "pdf_url": f"/api/certificates/{cert_id}/pdf",
            "issued_at": issued_at,
        }

    latency = int((time.perf_counter() - t0) * 1000)
    db.log_request(
        student_id=student_id,
        course_id=course.id,
        task="certificate_eval",
        provider=llm_provider_name,
        model_name=llm_model_name,
        mode=llm_mode,
        latency_ms=latency,
        tokens_in=tokens_in,
        tokens_out=tokens_out,
    )

    return ApiEnvelope(
        course_id=course.id,
        task="certificate_eval",
        modality="text",
        notice=course.notice,
        model=ModelInfo(provider=llm_provider_name, name=llm_model_name, mode=llm_mode),  # type: ignore[arg-type]
        metrics=MetricsInfo(latency_ms=latency, tokens_in=tokens_in, tokens_out=tokens_out),
        result={
            "course_id": course.id,
            "course_title": course.title,
            "student_name": student_name.strip(),
            "words_count": words_count,
            "depth_factor": depth_factor,
            "pass_threshold": PASS_THRESHOLD,
            "passed": passed,
            "overall_score": overall_score,
            "semantic_score": semantic_score,
            "keyword_score": keyword_score,
            "semantic_engine": semantic_engine,
            "feedback": feedback,
            "topics_mastered": topics_mastered,
            "topics_to_revise": topics_to_revise,
            "matched_keywords": all_matched[:18],
            "missing_keywords": all_missing[:14],
            "topic_breakdown": topic_results,
            "certificate": cert_record,
        },
    )
