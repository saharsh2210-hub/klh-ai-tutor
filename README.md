# KLH-AI Tutor — One Tutor, Every Course

An interactive AI university lecturer platform built with **React + TypeScript + Vite + Tailwind CSS + Framer Motion** and **FastAPI + Pydantic + SQLite + PyMuPDF + python-pptx**.

> **Note:** Bundled sample course PDFs under `courses/*/sources/` are **original demonstration content** created strictly for hackathon testing — they are **not** official KLH University teaching materials or syllabi.

---

## Key Capabilities

- **Interactive AI Classroom (Teaching Studio):** Split-screen 16:9 slide stage synchronized with an animated SVG KLH Robot Lecturer, live captions, browser `SpeechSynthesis` narration (speed `0.75x–1.5x`, voice toggle, replay), and active-bullet highlighting with inline source citations.
- **Raise Hand & Exact-Position Resume:** Pause mid-bullet, ask a question (text or browser voice mic), get a strictly course-grounded cited answer (or exact `"Not found in this course's sources"` refusal), and resume narration from the **exact saved slide and bullet**.
- **Real Downloadable `.pptx` Decks:** Every lecture generates a 16:9 KLH-branded PowerPoint (`python-pptx`) with **4 distinct layouts** (Title Hero, Objectives Cards, Two-Column Compare, Content/Worked Example/Summary), consistent footer, slide numbers, source citations, and full speaker notes.
- **Plug-and-Play Course Packs:** Zero hardcoded courses in React or Python. Add any folder to `courses/<id>/` with `course.yaml`, `sources/`, and optional `eval/questions.jsonl` — it is auto-discovered and indexed in an isolated store.
- **Course-Isolated RAG + Evaluation:** Never mixes documents across courses. Automatically uses **ChromaDB + Sentence Transformers** when installed, and seamlessly falls back to its persistent local **BM25 + TF-IDF cosine hybrid retriever** otherwise. Computes **Hit Rate@5** and **MRR** live from `eval/questions.jsonl`.
- **Practice & Progress Tracking:** Grounded 3-question MCQ assessments with explanations, citations, strong/weak topic tracking, and continue-learning resume points stored in SQLite (swappable for MongoDB).
- **Honest LLM Abstraction:** Uses **Google Gemini** via `backend/.env` (`GEMINI_API_KEY`). If no key is set or an API error occurs, it transparently runs and labels **`Demo Fallback`** extractive mode — never inventing citations or faking an online connection.

---

## Project Structure

```text
klh-ai-tutor/
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # FastAPI endpoints & common envelope
│   │   ├── core/
│   │   │   ├── config.py               # Env configuration (no hardcoded secrets)
│   │   │   ├── database.py             # Modular SQLite persistence
│   │   │   └── security.py             # Upload validation & prompt-injection sanitizer
│   │   ├── models/schemas.py           # Pydantic models & ApiEnvelope
│   │   ├── services/
│   │   │   ├── audio_service.py        # Modular TTS descriptor (browser / Piper-ready)
│   │   │   ├── course_service.py       # Dynamic course.yaml discovery
│   │   │   ├── ingestion_service.py    # PyMuPDF + multi-format page-aware chunker
│   │   │   ├── llm_provider.py         # Gemini REST provider + abstraction layer
│   │   │   ├── pptx_service.py         # 16:9 KLH-branded PPTX builder (4 layouts)
│   │   │   ├── qa_service.py           # Grounded Q&A, refusal gate, HR@5 & MRR eval
│   │   │   ├── quiz_service.py         # 3-question grounded MCQ generator
│   │   │   ├── teach_service.py        # Structured 6-8 slide lecture generator
│   │   │   └── vector_store.py         # ChromaDB+ST with BM25+TF-IDF local fallback
│   │   └── main.py                     # FastAPI app + startup auto-indexing
│   ├── .env.example
│   ├── requirements.txt
│   └── requirements-optional.txt       # Optional ChromaDB + Sentence Transformers
├── courses/
│   ├── machine-learning/               # Demo pack (7-page PDF + 10 eval Qs)
│   ├── embedded-systems/               # Demo pack (6-page PDF + 10 eval Qs)
│   └── computer-networks/              # Demo pack (6-page PDF + 10 eval Qs)
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── DashboardView.tsx
│       │   ├── CoursesView.tsx
│       │   ├── TeachingStudio.tsx
│       │   ├── SlideStage.tsx
│       │   ├── RobotLecturer.tsx
│       │   ├── QALabView.tsx
│       │   └── PracticeView.tsx
│       ├── api.ts
│       ├── types.ts
│       └── App.tsx
└── scripts/
    └── generate_demo_courses.py        # Rebuilds sample demonstration PDFs
```

---

## Setup Instructions

### 1. Backend Setup (Python 3.10+)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Optional: enable ChromaDB + Sentence Transformers
# pip install -r requirements-optional.txt

cp .env.example .env
# Edit backend/.env and add your GEMINI_API_KEY (never commit .env!)

uvicorn app.main:app --reload --port 8000
```

API health check: `http://127.0.0.1:8000/health`  
Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup (Node.js 18+)

```bash
cd frontend
npm install
npm run dev -- --port 5173
```

Open: `http://127.0.0.1:5173`

*(Vite proxies `/api` and `/health` automatically to `http://127.0.0.1:8000`.)*

---

## Adding a New Course Pack (Zero Code Changes)

1. Create a folder: `courses/my-new-course/`
2. Add `course.yaml`:
   ```yaml
   id: my-new-course
   title: My New Course
   sdp_no: 99
   cluster: D. Computing
   audience: Undergraduate students
   persona: Clear, concise tutor who explains with examples.
   notice: Demonstration content only.
   topics:
     - Topic One
     - Topic Two
   modality_tasks:
     text: { name: explain_topic, extra_fields: [example] }
   teach_settings:
     slides_min: 6
     slides_max: 8
     default_duration: 5
   refusal_rule: "Respond strictly with 'Not found in this course's sources' when unsupported."
   ```
3. Place source documents (`.pdf`, `.txt`, `.md`, `.csv`, `.json`) in `courses/my-new-course/sources/`.
4. *(Optional)* Add `courses/my-new-course/eval/questions.jsonl` with lines of:
   ```json
   {"question": "...", "expected_source": "notes.pdf", "expected_page": 2}
   ```
5. Click **Rescan courses/** in the **Courses** page (or call `POST /api/courses/my-new-course/ingest`).

---

## Baseline Retrieval Evaluation (Demo Packs)

Measured with the built-in course-isolated `bm25-tfidf-local` retriever across 10 questions per course:

| Course Pack | Chunks | Hit Rate@5 | MRR |
|---|---:|---:|---:|
| `computer-networks` | 9 | **1.00** (100%) | **1.000** |
| `embedded-systems` | 11 | **1.00** (100%) | **1.000** |
| `machine-learning` | 14 | **1.00** (100%) | **0.933** |

---

## API Overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Service, LLM mode, retrieval backend & course count |
| `GET` | `/api/courses` | Dynamically discovered course list |
| `GET` | `/api/courses/{course_id}` | Full course metadata & sources |
| `POST` | `/api/courses/{course_id}/ingest` | Re-index course documents (isolated) |
| `POST` | `/api/courses/{course_id}/upload` | Validate, save & ingest a new source file |
| `GET` | `/api/courses/{course_id}/eval` | Compute live Hit Rate@5 & MRR |
| `POST` | `/api/teach/generate` | Generate 6–8 slide lesson + downloadable PPTX |
| `GET` | `/api/teach/{lesson_id}` | Load a saved lesson |
| `GET` | `/api/teach/{lesson_id}/pptx` | Download real 16:9 PowerPoint deck |
| `POST` | `/api/qa/ask` | Grounded course-isolated Q&A with citations |
| `POST` | `/api/practice/quiz` | Generate grounded 3-question MCQ quiz |
| `POST` | `/api/practice/submit` | Grade quiz & record progress |
| `GET` / `POST` | `/api/progress` | Fetch/update student progress & resume cursor |

All module endpoints return the common Pydantic `ApiEnvelope` containing `course_id`, `task`, `modality`, `result`, `notice`, `model`, `metrics`, and `error`.

---

## Security Notes

- API keys stay exclusively in `backend/.env` (git-ignored) and are never sent to the browser.
- Uploaded files are restricted by extension (`.pdf,.txt,.md,.csv,.json`), size (`MAX_UPLOAD_MB=15`), and sanitized filename.
- Extracted document text passes through prompt-injection filtering before reaching LLM prompts.
- Progress and lessons are scoped by `student_id`.

---

## Planned Extensions

- Add **Piper** offline TTS / cloud Indian-English voice clips per bullet in `audio_service.py`.
- Plug in **OpenAI / Groq / Ollama** providers by subclassing `BaseLLMProvider` in `llm_provider.py`.
- Swap `Database` in `database.py` to **MongoDB** for multi-user deployment with JWT auth.
- Add **image upload** & **spoken answer** grading modules inside Practice Mode.
