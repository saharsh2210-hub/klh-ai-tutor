"""Pydantic schemas including the common KLH-AI Tutor response envelope."""
from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ModelInfo(BaseModel):
    provider: str
    name: str
    mode: Literal["online", "demo-fallback", "offline"]


class MetricsInfo(BaseModel):
    latency_ms: int = 0
    tokens_in: int = 0
    tokens_out: int = 0


class ApiEnvelope(BaseModel):
    """Consistent JSON envelope returned by all module endpoints."""
    course_id: Optional[str] = None
    task: str
    modality: str = "text"
    result: Any = Field(default_factory=dict)
    notice: Optional[str] = None
    model: ModelInfo
    metrics: MetricsInfo = Field(default_factory=MetricsInfo)
    error: Optional[str] = None


class SourceFileInfo(BaseModel):
    name: str
    extension: str
    size_bytes: int
    pages: Optional[int] = None


class CourseSummary(BaseModel):
    id: str
    title: str
    sdp_no: Optional[int] = None
    cluster: str = "General"
    audience: str = "Undergraduate students"
    persona: str = ""
    notice: Optional[str] = None
    topics: list[str] = Field(default_factory=list)
    sources: list[SourceFileInfo] = Field(default_factory=list)
    source_count: int = 0
    topic_count: int = 0
    indexed_chunks: int = 0
    has_eval: bool = False
    eval_count: int = 0
    retrieval_backend: str = "tfidf-bm25-local"


class CourseDetail(CourseSummary):
    modality_tasks: dict[str, Any] = Field(default_factory=dict)
    teach_settings: dict[str, Any] = Field(default_factory=dict)
    refusal_rule: str = "Respond strictly with 'Not found in this course's sources' when unsupported."


class TeachGenerateRequest(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=120)
    topic: str = Field(..., min_length=2, max_length=200)
    level: Literal["beginner", "intermediate", "exam"] = "beginner"
    duration: Literal[5, 10] = 5


class SlideBullet(BaseModel):
    text: str
    narration: str
    source_file: str
    page_number: int = Field(..., ge=1)


class SlideModel(BaseModel):
    n: int = Field(..., ge=1)
    layout: Literal["title", "objectives", "bullets", "compare", "worked_example", "summary"]
    title: str
    subtitle: Optional[str] = None
    bullets: list[SlideBullet] = Field(default_factory=list)
    compare_left_title: Optional[str] = None
    compare_right_title: Optional[str] = None
    check_question: Optional[str] = None


class LessonPayload(BaseModel):
    lesson_id: str
    course_id: str
    course_title: str
    topic: str
    level: str
    duration: int
    objectives: list[str] = Field(default_factory=list)
    outline: list[str] = Field(default_factory=list)
    slides: list[SlideModel] = Field(default_factory=list)
    pptx_url: str
    created_at: str
    is_demo_fallback: bool = False
    disclaimer: Optional[str] = None
    total_bullets: int = 0


class QARequest(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=120)
    question: str = Field(..., min_length=2, max_length=1000)


class Citation(BaseModel):
    source_file: str
    page_number: int
    quote: str = ""


class RetrievedChunk(BaseModel):
    chunk_id: str
    source_file: str
    page_number: int
    text: str
    score: float


class QuizRequest(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=120)
    topic: Optional[str] = None
    lesson_id: Optional[str] = None
    num_questions: int = Field(default=3, ge=1, le=5)


class QuizQuestion(BaseModel):
    id: str
    question: str
    options: list[str] = Field(..., min_length=4, max_length=4)
    correct_index: int = Field(..., ge=0, le=3)
    explanation: str
    source_file: str
    page_number: int


class QuizSubmitRequest(BaseModel):
    course_id: str
    topic: str
    lesson_id: Optional[str] = None
    answers: list[dict[str, Any]]  # [{question_id, selected_index, correct_index, question, explanation}]


class ProgressUpdateRequest(BaseModel):
    course_id: str
    topic: str
    lesson_id: Optional[str] = None
    slide_index: int = 0
    bullet_index: int = 0
    completed: bool = False


class CertificateEvaluateRequest(BaseModel):
    course_id: str = Field(..., min_length=1, max_length=120)
    student_name: str = Field(default="KLH Student", min_length=2, max_length=80)
    answer: str = Field(..., min_length=10, max_length=8000)

