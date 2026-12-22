import React, { useEffect, useState } from 'react';
import {
  Award,
  Mic,
  Sparkles,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Brain,
  KeyRound,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api';
import type { CertificateEvalResult, CertificateRecord, CourseSummary } from '../types';

interface CertificatesViewProps {
  courses: CourseSummary[];
}

export const CertificatesView: React.FC<CertificatesViewProps> = ({ courses }) => {
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [studentName, setStudentName] = useState('KLH Student');
  const [answer, setAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CertificateEvalResult | null>(null);
  const [earned, setEarned] = useState<CertificateRecord[]>([]);
  const [listening, setListening] = useState(false);

  const selectedCourse = courses.find((c) => c.id === courseId) || courses[0];
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  const loadEarned = async () => {
    try {
      const env = await api.listCertificates();
      setEarned(env.result.certificates);
    } catch {
      // ignore initial empty load
    }
  };

  useEffect(() => {
    loadEarned();
  }, []);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || answer.trim().length < 10) {
      setError('Please write at least a sentence explaining what you know about this course.');
      return;
    }
    setEvaluating(true);
    setError(null);
    try {
      const env = await api.evaluateCertificate({
        course_id: selectedCourse.id,
        student_name: studentName.trim() || 'KLH Student',
        answer: answer.trim(),
      });
      setResult(env.result);
      if (env.result.certificate) {
        loadEarned();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleMic = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setError('Voice dictation is not available in this browser — please type your response.');
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-IN';
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) setAnswer((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#407899] via-[#24485F] to-[#791E94] p-7 text-[#FFFFF2] shadow-xl border border-[#41D3BD]/35">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#41D3BD]/60 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E6FAF6]">
          <Award className="h-3.5 w-3.5 text-[#41D3BD]" />
          Open-Recall Mastery Certificate
        </div>
        <h1 className="font-display mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
          Prove Mastery in Your Own Words
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#EBF3F7] leading-relaxed">
          No spoon-fed topic hints or multiple-choice guessing. Tell KLH-AI Tutor <strong>everything you know about the course</strong> — our hybrid engine grades your recall using both <strong>Semantic Similarity</strong> and <strong>Keyword Coverage</strong> against the course material. Score <strong>65%+</strong> to unlock a downloadable PDF certificate.
        </p>

        <form onSubmit={handleEvaluate} className="mt-6 rounded-2xl bg-[#FFFFF2] p-5 text-[#172A38] shadow-lg space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">Select Course</span>
              <select
                value={selectedCourse?.id || ''}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setResult(null);
                  setError(null);
                }}
                className="w-full rounded-xl border border-[#407899]/30 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">
                Name on Certificate
              </span>
              <input
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-[#407899]/30 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#41D3BD]/60 bg-[#E6FAF6] px-4 py-3 text-sm font-bold text-[#172A38]">
            Prompt: &ldquo;Tell me whatever you know about{' '}
            <span className="text-[#791E94]">{selectedCourse?.title || 'this course'}</span>.&rdquo;
            <span className="block mt-0.5 text-xs font-normal text-[#24485F]">
              Explain definitions, formulas, differences, and examples naturally in your own words (aim for 50+ words — topic hints stay hidden until after grading!).
            </span>
          </div>

          <div className="space-y-1.5">
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={6}
              placeholder="Start typing everything you remember about this course..."
              className="w-full rounded-xl border border-[#407899]/30 bg-white px-4 py-3 text-sm leading-relaxed focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={wordCount >= 35 ? 'font-semibold text-[#1E9E8B]' : 'text-[#407899]'}>
                {wordCount} word{wordCount === 1 ? '' : 's'} written{' '}
                {wordCount < 35 ? '(write 35+ words for full depth credit)' : '✓ Great depth'}
              </span>
              <button
                type="button"
                onClick={handleMic}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition ${
                  listening
                    ? 'border-[#DE6449] bg-[#DE6449] text-[#FFFFF2] animate-pulse'
                    : 'border-[#407899]/30 bg-white text-[#24485F] hover:bg-[#EBF3F7]'
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                {listening ? 'Listening...' : 'Dictate Answer'}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-[#DE6449]/50 bg-[#FDF0EC] px-3.5 py-2.5 text-xs font-semibold text-[#C44B31]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={evaluating || answer.trim().length < 10}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#791E94] px-6 py-3 text-sm font-bold text-[#FFFFF2] shadow-md transition hover:bg-[#5A1470] disabled:opacity-60"
          >
            {evaluating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running Semantic + Keyword Evaluation...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#41D3BD]" />
                Evaluate My Knowledge &amp; Check Certificate Eligibility
              </>
            )}
          </button>
        </form>
      </section>

      {/* Evaluation Results */}
      {result && (
        <div className="space-y-5">
          {/* Scoreboard + Unlocked Banner */}
          <div
            className={`rounded-3xl border-2 bg-white p-6 shadow-md ${
              result.passed ? 'border-[#41D3BD]' : 'border-[#DE6449]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    result.passed
                      ? 'bg-[#E6FAF6] text-[#146D60] border border-[#41D3BD]'
                      : 'bg-[#FDF0EC] text-[#C44B31] border border-[#DE6449]'
                  }`}
                >
                  {result.passed ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                  {result.passed
                    ? 'Certificate Unlocked!'
                    : `Keep Going — Need ${result.pass_threshold}% to Unlock`}
                </span>
                <h2 className="font-display mt-2 text-2xl font-extrabold text-[#172A38]">
                  Overall Mastery: <span className={result.passed ? 'text-[#791E94]' : 'text-[#DE6449]'}>{result.overall_score}%</span>
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-[#24485F] leading-relaxed">{result.feedback}</p>
              </div>

              {result.certificate?.pdf_url ? (
                <a
                  href={result.certificate.pdf_url}
                  download
                  className="inline-flex items-center gap-2 rounded-xl bg-[#41D3BD] px-5 py-3 text-sm font-extrabold text-[#172A38] shadow-md transition hover:bg-[#33BFA9]"
                >
                  <Download className="h-4 w-4" />
                  Download Certificate PDF
                </a>
              ) : (
                <button
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#DE6449] px-4 py-2.5 text-xs font-bold text-[#FFFFF2] hover:bg-[#C44B31]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Expand &amp; Retry
                </button>
              )}
            </div>

            {/* Dual Engine Bars: Semantic vs Keyword */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#407899]/25 bg-[#EBF3F7]/60 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#24485F]">
                  <span className="inline-flex items-center gap-1.5">
                    <Brain className="h-4 w-4 text-[#407899]" />
                    Semantic Similarity (55% weight)
                  </span>
                  <span className="text-base text-[#407899]">{result.semantic_score}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#407899] transition-all duration-500"
                    style={{ width: `${result.semantic_score}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[10px] font-mono text-[#407899]">Engine: {result.semantic_engine}</div>
              </div>

              <div className="rounded-2xl border border-[#791E94]/25 bg-[#F5EBF8]/60 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#24485F]">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 text-[#791E94]" />
                    Keyword Coverage (45% weight)
                  </span>
                  <span className="text-base text-[#791E94]">{result.keyword_score}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#791E94] transition-all duration-500"
                    style={{ width: `${result.keyword_score}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[10px] text-[#791E94]">
                  {result.matched_keywords.length} key concepts recalled • Depth factor: {result.depth_factor}x
                </div>
              </div>
            </div>

            {/* In-page Certificate Preview when unlocked */}
            {result.certificate && (
              <div className="mt-5 rounded-2xl border-4 border-[#24485F] bg-[#FFFFF2] p-6 text-center shadow-inner relative overflow-hidden">
                <div className="absolute left-0 top-0 bottom-0 w-3 bg-[#791E94]" />
                <div className="absolute left-3 top-0 bottom-0 w-1.5 bg-[#DE6449]" />
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#407899]">
                  KLH-AI Tutor • Verified Open-Recall Certificate
                </div>
                <div className="font-display mt-2 text-2xl sm:text-3xl font-extrabold text-[#791E94]">
                  {result.certificate.student_name}
                </div>
                <div className="mt-1 text-xs text-[#24485F]">
                  mastered <strong className="text-[#172A38]">{result.certificate.course_title}</strong> with{' '}
                  <strong className="text-[#1E9E8B]">{result.certificate.overall_score}%</strong> overall recall
                </div>
                <div className="mt-2 text-[11px] font-mono text-[#407899]">
                  ID: {result.certificate.cert_id} • Semantic {result.certificate.semantic_score}% • Keyword{' '}
                  {result.certificate.keyword_score}%
                </div>
              </div>
            )}
          </div>

          {/* Per-Topic Breakdown */}
          <div className="rounded-2xl border border-[#407899]/20 bg-white p-6 shadow-sm">
            <h3 className="font-display text-lg font-extrabold text-[#172A38]">Topic-by-Topic Recall Breakdown</h3>
            <p className="mt-0.5 text-xs text-[#407899]">
              Revealed after evaluation so you can see exactly which parts of the course were strong and which need revision.
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {result.topic_breakdown.map((t) => (
                <div key={t.topic} className="rounded-xl border border-[#407899]/20 bg-[#FFFFF2] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-extrabold text-[#172A38]">{t.topic}</div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === 'mastered'
                          ? 'bg-[#E6FAF6] text-[#146D60] border border-[#41D3BD]'
                          : t.status === 'partial'
                            ? 'bg-[#EBF3F7] text-[#24485F] border border-[#407899]/40'
                            : 'bg-[#FDF0EC] text-[#C44B31] border border-[#DE6449]/60'
                      }`}
                    >
                      {t.status} • {t.combined_score}%
                    </span>
                  </div>
                  <div className="flex gap-3 text-[11px] font-semibold">
                    <span className="text-[#407899]">Semantic: {t.semantic_score}%</span>
                    <span className="text-[#791E94]">Keyword: {t.keyword_score}%</span>
                    <span className="ml-auto inline-flex items-center gap-1 text-[#407899] font-normal">
                      <FileText className="h-3 w-3" />
                      p.{t.page_number}
                    </span>
                  </div>
                  {t.matched_keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {t.matched_keywords.map((kw) => (
                        <span key={kw} className="rounded bg-[#E6FAF6] px-1.5 py-0.5 text-[10px] font-semibold text-[#146D60]">
                          ✓ {kw}
                        </span>
                      ))}
                    </div>
                  )}
                  {t.missing_keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {t.missing_keywords.map((kw) => (
                        <span key={kw} className="rounded bg-[#FDF0EC] px-1.5 py-0.5 text-[10px] font-medium text-[#C44B31]">
                          + {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Earned Certificates Gallery */}
      <div className="rounded-2xl border border-[#407899]/20 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[#791E94]" />
          <h2 className="font-display text-base font-extrabold text-[#172A38]">My Earned Certificates ({earned.length})</h2>
        </div>
        {earned.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {earned.map((c) => (
              <div
                key={c.cert_id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#41D3BD]/60 bg-[#FFFFF2] p-4"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-[#791E94]">{c.course_title}</div>
                  <div className="text-xs text-[#24485F]">
                    {c.student_name} • <strong>{c.overall_score}%</strong> (Sem {c.semantic_score}% / KW {c.keyword_score}%)
                  </div>
                  <div className="mt-0.5 text-[10px] font-mono text-[#407899]">{c.cert_id}</div>
                </div>
                {c.pdf_url && (
                  <a
                    href={c.pdf_url}
                    download
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#24485F] px-3 py-2 text-xs font-bold text-[#FFFFF2] hover:bg-[#791E94]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#41D3BD]" />
                    PDF
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#407899]">
            No certificates earned yet. Complete an open-recall assessment above with 65%+ to unlock your first verified PDF certificate!
          </p>
        )}
      </div>
    </div>
  );
};
