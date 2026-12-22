"""FastAPI routers for Courses, Teach, Q&A, Practice Quiz, Progress, and Health."""
from __future__ import annotations

from pathlib import Path
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.database import db
from app.core.security import validate_upload
from app.models.schemas import (
    ApiEnvelope,
    CertificateEvaluateRequest,
    MetricsInfo,
    ModelInfo,
    ProgressUpdateRequest,
    QARequest,
    QuizRequest,
    QuizSubmitRequest,
    TeachGenerateRequest,
)
from app.services.audio_service import get_audio_capabilities
from app.services.certificate_service import evaluate_open_recall_certificate
from app.services.course_service import discover_courses, get_course_detail, get_course_folder
from app.services.llm_provider import get_llm_provider
from app.services.qa_service import answer_course_question, evaluate_course_rag, ingest_course
from app.services.quiz_service import generate_quiz
from app.services.teach_service import generate_lecture
from app.services.vector_store import vector_store

router = APIRouter()


def _student_id() -> str:
    return settings.DEMO_STUDENT_ID


@router.get("/health")
def health_check():
    provider = get_llm_provider()
    courses = discover_courses(get_index_stats=vector_store.stats)
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "courses_discovered": len(courses),
        "llm": {
            "provider": provider.provider_name,
            "model": provider.model,
            "configured": provider.is_configured(),
            "mode": "online" if provider.is_configured() else "demo-fallback",
        },
        "retrieval_backend": vector_store.active_backend,
        "audio": get_audio_capabilities(),
    }


@router.get("/api/courses", response_model=ApiEnvelope)
def list_courses():
    courses = discover_courses(get_index_stats=vector_store.stats)
    return ApiEnvelope(
        course_id=None,
        task="courses_list",
        modality="text",
        model=ModelInfo(provider="system", name="course-discovery", mode="offline"),
        result={"courses": [c.model_dump() for c in courses]},
    )


@router.get("/api/courses/{course_id}", response_model=ApiEnvelope)
def read_course(course_id: str):
    try:
        detail = get_course_detail(course_id, get_index_stats=vector_store.stats)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return ApiEnvelope(
        course_id=detail.id,
        task="course_detail",
        modality="text",
        notice=detail.notice,
        model=ModelInfo(provider="system", name="course-discovery", mode="offline"),
        result=detail.model_dump(),
    )


@router.post("/api/courses/{course_id}/ingest", response_model=ApiEnvelope)
def ingest_course_sources(course_id: str):
    try:
        count, backend, file_count = ingest_course(course_id)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return ApiEnvelope(
        course_id=course_id,
        task="ingest",
        modality="text",
        model=ModelInfo(provider="retriever", name=backend, mode="offline"),
        result={
            "course_id": course_id,
            "files_processed": file_count,
            "chunks_indexed": count,
            "backend": backend,
        },
    )


@router.post("/api/courses/{course_id}/upload", response_model=ApiEnvelope)
async def upload_course_source(course_id: str, file: UploadFile = File(...)):
    try:
        cdir = get_course_folder(course_id)
        data = await file.read()
        safe_name = validate_upload(file.filename or "upload.txt", len(data))
        dest = (cdir / "sources" / safe_name).resolve()
        if (cdir / "sources").resolve() not in dest.parents:
            raise ValueError("Invalid destination path.")
        dest.write_bytes(data)
        count, backend, file_count = ingest_course(course_id)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return ApiEnvelope(
        course_id=course_id,
        task="upload_source",
        modality="text",
        model=ModelInfo(provider="retriever", name=backend, mode="offline"),
        result={
            "uploaded_file": safe_name,
            "size_bytes": len(data),
            "files_processed": file_count,
            "chunks_indexed": count,
        },
    )


@router.get("/api/courses/{course_id}/eval", response_model=ApiEnvelope)
def eval_course(course_id: str):
    try:
        return evaluate_course_rag(course_id)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/api/teach/generate", response_model=ApiEnvelope)
async def teach_generate(req: TeachGenerateRequest):
    try:
        return await generate_lecture(
            course_id=req.course_id,
            topic=req.topic,
            level=req.level,
            duration=req.duration,
            student_id=_student_id(),
        )
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Lesson generation failed: {type(exc).__name__}: {exc}")


@router.get("/api/teach/{lesson_id}", response_model=ApiEnvelope)
def get_saved_lesson(lesson_id: str):
    record = db.get_lesson(lesson_id, _student_id())
    if not record:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    return ApiEnvelope(
        course_id=record["course_id"],
        task="teach_load",
        modality="text",
        model=ModelInfo(provider="sqlite", name="saved-lesson", mode=record["mode"]),
        result=record["payload"],
    )


@router.get("/api/teach/{lesson_id}/pptx")
def download_lesson_pptx(lesson_id: str):
    record = db.get_lesson(lesson_id, _student_id())
    if not record or not record.get("pptx_path"):
        raise HTTPException(status_code=404, detail="PPTX file not found for this lesson.")
    path = Path(record["pptx_path"]).resolve()
    if not path.exists():
        raise HTTPException(status_code=404, detail="PPTX file missing on disk.")
    safe_topic = "".join(c if c.isalnum() or c in "-_" else "_" for c in record["topic"])[:40]
    filename = f"KLH_AI_Tutor_{record['course_id']}_{safe_topic}.pptx"
    return FileResponse(
        path=str(path),
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        filename=filename,
    )


@router.post("/api/qa/ask", response_model=ApiEnvelope)
async def qa_ask(req: QARequest):
    try:
        return await answer_course_question(req.course_id, req.question, student_id=_student_id())
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/api/practice/quiz", response_model=ApiEnvelope)
async def practice_quiz(req: QuizRequest):
    try:
        return await generate_quiz(
            course_id=req.course_id,
            topic=req.topic,
            num_questions=req.num_questions,
            student_id=_student_id(),
        )
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/api/practice/submit", response_model=ApiEnvelope)
def practice_submit(req: QuizSubmitRequest):
    score = 0
    graded: list[dict] = []
    for item in req.answers:
        sel = int(item.get("selected_index", -1))
        cor = int(item.get("correct_index", -2))
        ok = sel == cor
        if ok:
            score += 1
        graded.append({**item, "is_correct": ok})

    total = len(req.answers)
    summary = db.record_quiz_attempt(
        student_id=_student_id(),
        course_id=req.course_id,
        topic=req.topic,
        lesson_id=req.lesson_id,
        score=score,
        total=total,
        details=graded,
    )
    return ApiEnvelope(
        course_id=req.course_id,
        task="quiz_submit",
        modality="text",
        model=ModelInfo(provider="system", name="grader", mode="offline"),
        result={**summary, "details": graded},
    )


@router.post("/api/progress", response_model=ApiEnvelope)
def save_progress(req: ProgressUpdateRequest):
    db.upsert_progress(
        student_id=_student_id(),
        course_id=req.course_id,
        topic=req.topic,
        lesson_id=req.lesson_id,
        slide_index=req.slide_index,
        bullet_index=req.bullet_index,
        completed=req.completed,
    )
    return ApiEnvelope(
        course_id=req.course_id,
        task="progress_update",
        modality="text",
        model=ModelInfo(provider="sqlite", name="progress", mode="offline"),
        metrics=MetricsInfo(latency_ms=1),
        result={"saved": True},
    )


@router.get("/api/progress", response_model=ApiEnvelope)
def read_progress():
    data = db.get_student_progress(_student_id())
    return ApiEnvelope(
        course_id=None,
        task="progress",
        modality="text",
        model=ModelInfo(provider="sqlite", name="progress", mode="offline"),
        result=data,
    )


@router.post("/api/certificates/evaluate", response_model=ApiEnvelope)
async def certificate_evaluate(req: CertificateEvaluateRequest):
    try:
        return await evaluate_open_recall_certificate(
            course_id=req.course_id,
            student_name=req.student_name,
            answer=req.answer,
            student_id=_student_id(),
        )
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Certificate evaluation failed: {type(exc).__name__}: {exc}")


@router.get("/api/certificates", response_model=ApiEnvelope)
def list_certificates():
    items = db.list_certificates(_student_id())
    return ApiEnvelope(
        course_id=None,
        task="certificates_list",
        modality="text",
        model=ModelInfo(provider="sqlite", name="certificates", mode="offline"),
        result={"certificates": items},
    )


@router.get("/api/certificates/{cert_id}/pdf")
def download_certificate_pdf(cert_id: str):
    record = db.get_certificate(cert_id, _student_id())
    if not record or not record.get("pdf_path"):
        raise HTTPException(status_code=404, detail="Certificate PDF not found.")
    path = Path(record["pdf_path"]).resolve()
    if not path.exists():
        raise HTTPException(status_code=404, detail="Certificate PDF file missing on disk.")
    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=f"KLH_AI_Tutor_Certificate_{cert_id}.pdf",
    )

