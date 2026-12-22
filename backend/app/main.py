"""FastAPI application entrypoint for KLH-AI Tutor — One Tutor, Every Course."""
from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import settings
from app.services.course_service import discover_courses
from app.services.qa_service import ensure_course_indexed
from app.services.vector_store import vector_store


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.ensure_dirs()
    # Pre-index all discovered courses on startup so first query is instant
    for course in discover_courses():
        try:
            ensure_course_indexed(course.id)
        except Exception:
            pass
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    description=settings.APP_TAGLINE,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "tagline": settings.APP_TAGLINE,
        "status": "ok",
        "message": "KLH-AI Tutor backend is running! Open the frontend at http://localhost:5173",
        "links": {
            "health": "/health",
            "docs": "/docs",
            "courses": "/api/courses",
            "certificates": "/api/certificates",
        },
    }
