export interface ModelInfo {
  provider: string;
  name: string;
  mode: 'online' | 'demo-fallback' | 'offline';
}

export interface MetricsInfo {
  latency_ms: number;
  tokens_in: number;
  tokens_out: number;
}

export interface ApiEnvelope<T> {
  course_id: string | null;
  task: string;
  modality: string;
  result: T;
  notice: string | null;
  model: ModelInfo;
  metrics: MetricsInfo;
  error: string | null;
}

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  courses_discovered: number;
  llm: {
    provider: string;
    model: string;
    configured: boolean;
    mode: 'online' | 'demo-fallback';
  };
  retrieval_backend: string;
  audio: {
    provider: string;
    mode: string;
    default_locale: string;
    supported_speeds: number[];
  };
}

export interface SourceFileInfo {
  name: string;
  extension: string;
  size_bytes: number;
  pages: number | null;
}

export interface CourseSummary {
  id: string;
  title: string;
  sdp_no: number | null;
  cluster: string;
  audience: string;
  persona: string;
  notice: string | null;
  topics: string[];
  sources: SourceFileInfo[];
  source_count: number;
  topic_count: number;
  indexed_chunks: number;
  has_eval: boolean;
  eval_count: number;
  retrieval_backend: string;
}

export interface SlideBullet {
  text: string;
  narration: string;
  source_file: string;
  page_number: number;
}

export interface SlideModel {
  n: number;
  layout: 'title' | 'objectives' | 'bullets' | 'compare' | 'worked_example' | 'summary';
  title: string;
  subtitle?: string | null;
  bullets: SlideBullet[];
  compare_left_title?: string | null;
  compare_right_title?: string | null;
  check_question?: string | null;
}

export interface LessonPayload {
  lesson_id: string;
  course_id: string;
  course_title: string;
  topic: string;
  level: 'beginner' | 'intermediate' | 'exam';
  duration: number;
  objectives: string[];
  outline: string[];
  slides: SlideModel[];
  pptx_url: string;
  created_at: string;
  is_demo_fallback: boolean;
  disclaimer?: string | null;
  total_bullets: number;
}

export interface Citation {
  source_file: string;
  page_number: number;
  quote: string;
}

export interface RetrievedChunk {
  chunk_id: string;
  source_file: string;
  page_number: number;
  text: string;
  score: number;
}

export interface QAResult {
  answer: string;
  grounded: boolean;
  suggested_topic: string | null;
  citations: Citation[];
  retrieved_chunks: RetrievedChunk[];
}

export interface EvalResult {
  total_questions: number;
  hits_at_5: number;
  hit_rate_at_5: number;
  mrr: number;
  details: {
    question: string;
    expected: string;
    hit: boolean;
    rank: number | null;
    top_retrieved: string;
  }[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  source_file: string;
  page_number: number;
}

export interface QuizSubmitResult {
  score: number;
  total: number;
  percentage: number;
  created_at: string;
  details: {
    question_id: string;
    question: string;
    selected_index: number;
    correct_index: number;
    explanation: string;
    is_correct: boolean;
  }[];
}

export interface ProgressData {
  student_id: string;
  lessons_generated: number;
  lessons_completed: number;
  quiz_attempts: number;
  average_score: number;
  strong_topics: { label: string; avg_score: number; attempts: number }[];
  weak_topics: { label: string; avg_score: number; attempts: number }[];
  continue_learning: {
    course_id: string;
    topic: string;
    lesson_id: string | null;
    slide_index: number;
    bullet_index: number;
    completed: boolean;
    updated_at: string;
  }[];
  recent_quizzes: {
    course_id: string;
    topic: string;
    score: number;
    total: number;
    percentage: number;
    created_at: string;
  }[];
  recent_lessons: {
    lesson_id: string;
    course_id: string;
    course_title: string;
    topic: string;
    level: string;
    duration: number;
    mode: string;
    slide_count: number;
    pptx_url: string | null;
    created_at: string;
  }[];
}

export interface TopicMasteryItem {
  topic: string;
  semantic_score: number;
  keyword_score: number;
  combined_score: number;
  status: 'mastered' | 'partial' | 'missing';
  matched_keywords: string[];
  missing_keywords: string[];
  source_file: string;
  page_number: number;
}

export interface CertificateRecord {
  cert_id: string;
  student_name: string;
  course_id: string;
  course_title: string;
  overall_score: number;
  semantic_score: number;
  keyword_score: number;
  passed: boolean;
  topics_mastered: string[];
  pdf_url: string | null;
  issued_at: string;
}

export interface CertificateEvalResult {
  course_id: string;
  course_title: string;
  student_name: string;
  words_count: number;
  depth_factor: number;
  pass_threshold: number;
  passed: boolean;
  overall_score: number;
  semantic_score: number;
  keyword_score: number;
  semantic_engine: string;
  feedback: string;
  topics_mastered: string[];
  topics_to_revise: string[];
  matched_keywords: string[];
  missing_keywords: string[];
  topic_breakdown: TopicMasteryItem[];
  certificate: CertificateRecord | null;
}

export type AppView = 'dashboard' | 'courses' | 'studio' | 'qa' | 'practice' | 'certificates';
