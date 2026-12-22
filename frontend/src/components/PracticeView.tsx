import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Loader2, CheckCircle2, XCircle, FileText, RotateCcw, Award } from 'lucide-react';
import { api } from '../api';
import type { CourseSummary, QuizQuestion, QuizSubmitResult } from '../types';

interface PracticeViewProps {
  courses: CourseSummary[];
  initialCourseId?: string;
  initialTopic?: string;
  initialLessonId?: string | null;
  onQuizCompleted: () => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  courses,
  initialCourseId,
  initialTopic,
  initialLessonId,
  onQuizCompleted,
}) => {
  const [courseId, setCourseId] = useState(initialCourseId || courses[0]?.id || '');
  const selectedCourse = courses.find((c) => c.id === courseId) || courses[0];
  const [topic, setTopic] = useState(initialTopic || selectedCourse?.topics[0] || '');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizSubmitResult | null>(null);

  useEffect(() => {
    if (initialCourseId) setCourseId(initialCourseId);
    if (initialTopic) setTopic(initialTopic);
  }, [initialCourseId, initialTopic]);

  const handleGenerate = async () => {
    if (!selectedCourse || !topic.trim()) return;
    setLoading(true);
    setResult(null);
    setAnswers({});
    try {
      const env = await api.generateQuiz(selectedCourse.id, topic.trim(), 3);
      setQuestions(env.result.questions);
      setMode(env.model.mode);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedCourse || questions.length === 0) return;
    setSubmitting(true);
    try {
      const payload = {
        course_id: selectedCourse.id,
        topic,
        lesson_id: initialLessonId || null,
        answers: questions.map((q) => ({
          question_id: q.id,
          question: q.question,
          selected_index: answers[q.id] ?? -1,
          correct_index: q.correct_index,
          explanation: q.explanation,
        })),
      };
      const env = await api.submitQuiz(payload);
      setResult(env.result);
      onQuizCompleted();
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered = questions.length > 0 && questions.every((q) => answers[q.id] !== undefined);

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-8">
      <div className="rounded-2xl border border-[#24485F]/12 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-[#791E94] text-xs font-extrabold uppercase tracking-widest">
          <ClipboardCheck className="h-4 w-4" />
          Practice &amp; Mastery Check
        </div>
        <h1 className="font-display mt-1 text-2xl font-extrabold text-[#24485F]">3-Question Lesson Assessment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Every question and explanation is grounded in your selected course&apos;s source documents and updates your progress report.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <select
            value={selectedCourse?.id || ''}
            onChange={(e) => {
              const cid = e.target.value;
              setCourseId(cid);
              const c = courses.find((x) => x.id === cid);
              setTopic(c?.topics[0] || '');
            }}
            className="sm:col-span-4 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic..."
            className="sm:col-span-5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm"
          />

          <button
            onClick={handleGenerate}
            disabled={loading || !topic.trim()}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#24485F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#791E94] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Generate Quiz
          </button>
        </div>
      </div>

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#41D3BD] bg-[#E6FAF6] p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <Award className="h-10 w-10 text-[#791E94]" />
            <div>
              <div className="font-display text-xl font-extrabold text-[#24485F]">
                Score: {result.score} / {result.total} ({result.percentage}%)
              </div>
              <div className="text-xs text-slate-700">
                {result.percentage >= 70
                  ? 'Strong grasp! Added to your Strong Topics on the Dashboard.'
                  : 'Good try — review the cited explanations below. Added to Needs Revision.'}
              </div>
            </div>
          </div>
          <button
            onClick={handleGenerate}
            className="rounded-xl bg-[#24485F] px-4 py-2 text-xs font-bold text-white hover:bg-[#791E94]"
          >
            Try Another Set
          </button>
        </div>
      )}

      {questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, qIdx) => {
            const graded = result?.details.find((d) => d.question_id === q.id);
            return (
              <div key={q.id} className="rounded-2xl border border-[#24485F]/12 bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm sm:text-[15px] font-bold text-[#24485F]">
                    <span className="mr-2 rounded-md bg-[#24485F] px-2 py-0.5 text-xs text-[#41D3BD]">
                      Q{qIdx + 1}
                    </span>
                    {q.question}
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#E6FAF6] px-2 py-0.5 text-[10px] font-bold text-[#791E94]">
                    <FileText className="h-3 w-3" />
                    {q.source_file}, p.{q.page_number}
                  </span>
                </div>

                <div className="grid gap-2">
                  {q.options.map((opt, oIdx) => {
                    const chosen = answers[q.id] === oIdx;
                    let cls = 'border-slate-200 bg-slate-50/70 hover:border-[#24485F]/40 text-slate-800';
                    if (graded) {
                      if (oIdx === q.correct_index) cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                      else if (chosen && oIdx !== q.correct_index) cls = 'border-red-400 bg-red-50 text-red-900';
                    } else if (chosen) {
                      cls = 'border-[#24485F] bg-[#24485F] text-white font-semibold';
                    }
                    return (
                      <button
                        key={oIdx}
                        disabled={!!result}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-xs sm:text-sm transition ${cls}`}
                      >
                        <span>
                          <strong className="mr-2">{String.fromCharCode(65 + oIdx)}.</strong>
                          {opt}
                        </span>
                        {graded && oIdx === q.correct_index && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                        {graded && chosen && oIdx !== q.correct_index && <XCircle className="h-4 w-4 shrink-0 text-red-600" />}
                      </button>
                    );
                  })}
                </div>

                {graded && (
                  <div className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${graded.is_correct ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-[#FDF0EC] text-[#9E3721] border border-[#791E94]/25'}`}>
                    <strong>{graded.is_correct ? 'Correct! ' : 'Explanation: '}</strong>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!result && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
              <span className="text-xs text-slate-500">
                Mode: <strong className="text-[#24485F]">{mode}</strong> • Answer all {questions.length} questions to submit
              </span>
              <button
                onClick={handleSubmit}
                disabled={!allAnswered || submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#791E94] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow hover:bg-[#5A1470] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Submit Assessment
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
