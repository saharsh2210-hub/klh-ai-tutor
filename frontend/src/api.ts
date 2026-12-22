import type {
  ApiEnvelope,
  CertificateEvalResult,
  CertificateRecord,
  CourseSummary,
  EvalResult,
  HealthResponse,
  LessonPayload,
  ProgressData,
  QAResult,
  QuizQuestion,
  QuizSubmitResult,
} from './types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => requestJson<HealthResponse>('/health'),

  listCourses: () =>
    requestJson<ApiEnvelope<{ courses: CourseSummary[] }>>('/api/courses'),

  ingestCourse: (courseId: string) =>
    requestJson<ApiEnvelope<{ course_id: string; files_processed: number; chunks_indexed: number; backend: string }>>(
      `/api/courses/${encodeURIComponent(courseId)}/ingest`,
      { method: 'POST' },
    ),

  uploadSource: async (courseId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return requestJson<ApiEnvelope<{ uploaded_file: string; chunks_indexed: number }>>(
      `/api/courses/${encodeURIComponent(courseId)}/upload`,
      { method: 'POST', body: form },
    );
  },

  evalCourse: (courseId: string) =>
    requestJson<ApiEnvelope<EvalResult>>(`/api/courses/${encodeURIComponent(courseId)}/eval`),

  generateLecture: (payload: {
    course_id: string;
    topic: string;
    level: 'beginner' | 'intermediate' | 'exam';
    duration: 5 | 10;
  }) =>
    requestJson<ApiEnvelope<LessonPayload>>('/api/teach/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  loadLesson: (lessonId: string) =>
    requestJson<ApiEnvelope<LessonPayload>>(`/api/teach/${encodeURIComponent(lessonId)}`),

  askQuestion: (courseId: string, question: string) =>
    requestJson<ApiEnvelope<QAResult>>('/api/qa/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ course_id: courseId, question }),
    }),

  generateQuiz: (courseId: string, topic: string, numQuestions = 3) =>
    requestJson<ApiEnvelope<{ topic: string; questions: QuizQuestion[] }>>('/api/practice/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ course_id: courseId, topic, num_questions: numQuestions }),
    }),

  submitQuiz: (payload: {
    course_id: string;
    topic: string;
    lesson_id?: string | null;
    answers: {
      question_id: string;
      question: string;
      selected_index: number;
      correct_index: number;
      explanation: string;
    }[];
  }) =>
    requestJson<ApiEnvelope<QuizSubmitResult>>('/api/practice/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getProgress: () => requestJson<ApiEnvelope<ProgressData>>('/api/progress'),

  saveProgress: (payload: {
    course_id: string;
    topic: string;
    lesson_id?: string | null;
    slide_index: number;
    bullet_index: number;
    completed?: boolean;
  }) =>
    requestJson<ApiEnvelope<{ saved: boolean }>>('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  evaluateCertificate: (payload: { course_id: string; student_name: string; answer: string }) =>
    requestJson<ApiEnvelope<CertificateEvalResult>>('/api/certificates/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listCertificates: () =>
    requestJson<ApiEnvelope<{ certificates: CertificateRecord[] }>>('/api/certificates'),
};
