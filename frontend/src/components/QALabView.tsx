import React, { useState } from 'react';
import { Send, FileText, ShieldCheck, ShieldAlert, Loader2, BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../api';
import type { CourseSummary, EvalResult, QAResult } from '../types';

interface QALabViewProps {
  courses: CourseSummary[];
}

export const QALabView: React.FC<QALabViewProps> = ({ courses }) => {
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<{
    data: QAResult;
    mode: string;
    model: string;
    latency: number;
    error: string | null;
  } | null>(null);
  const [showChunks, setShowChunks] = useState(true);
  const [evalData, setEvalData] = useState<EvalResult | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);

  const selectedCourse = courses.find((c) => c.id === courseId) || courses[0];

  const handleAsk = async (qOverride?: string) => {
    const q = (qOverride ?? question).trim();
    if (!selectedCourse || !q) return;
    if (qOverride) setQuestion(qOverride);
    setLoading(true);
    try {
      const env = await api.askQuestion(selectedCourse.id, q);
      setResponse({
        data: env.result,
        mode: env.model.mode,
        model: `${env.model.provider}/${env.model.name}`,
        latency: env.metrics.latency_ms,
        error: env.error,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEval = async () => {
    if (!selectedCourse) return;
    setEvalLoading(true);
    try {
      const env = await api.evalCourse(selectedCourse.id);
      setEvalData(env.result);
    } finally {
      setEvalLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <div className="rounded-2xl border border-[#24485F]/12 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#24485F]">Course-Isolated Q&amp;A Lab</h1>
            <p className="mt-1 text-sm text-slate-600">
              Retrieves top 5 passages strictly from the selected course. Unsupported questions return{' '}
              <code className="rounded bg-[#FDF0EC] px-1.5 py-0.5 text-xs font-semibold text-[#791E94]">
                Not found in this course&apos;s sources
              </code>
              .
            </p>
          </div>
          <button
            onClick={handleEval}
            disabled={evalLoading || !selectedCourse?.has_eval}
            className="inline-flex items-center gap-2 rounded-xl border border-[#41D3BD] bg-[#E6FAF6] px-4 py-2 text-xs font-bold text-[#24485F] hover:bg-[#CEF5EE] disabled:opacity-50"
          >
            {evalLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5 text-[#791E94]" />}
            Run Eval (Hit Rate@5 &amp; MRR)
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-12">
          <select
            value={selectedCourse?.id || ''}
            onChange={(e) => {
              setCourseId(e.target.value);
              setResponse(null);
              setEvalData(null);
            }}
            className="sm:col-span-4 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#24485F]"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="sm:col-span-8 flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a grounded question about this course..."
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#791E94] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#5A1470] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Ask
            </button>
          </form>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {selectedCourse?.topics.slice(0, 3).map((t) => (
            <button
              key={t}
              onClick={() => handleAsk(`Explain ${t}`)}
              className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:border-[#24485F]/40"
            >
              Explain {t}
            </button>
          ))}
          <button
            onClick={() => handleAsk('What is the campus hostel fee and bus timing?')}
            className="rounded-full border border-[#DE6449]/50 bg-[#FDF0EC] px-3 py-1 text-xs font-semibold text-[#C44B31] hover:bg-[#F9DFD6]"
          >
            Test Out-of-Scope Refusal
          </button>
        </div>
      </div>

      {response && (
        <div className="rounded-2xl border border-[#24485F]/12 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                response.data.grounded
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-[#FDF0EC] text-[#C44B31]'
              }`}
            >
              {response.data.grounded ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              {response.data.grounded ? 'Strictly Grounded' : 'Refused — Out of Scope'}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {response.model} • {response.mode} • {response.latency}ms
            </span>
          </div>

          <p className={`text-sm sm:text-base leading-relaxed ${response.data.grounded ? 'text-[#172A38]' : 'font-bold text-[#C44B31]'}`}>
            {response.data.answer}
          </p>

          {!response.data.grounded && response.data.suggested_topic && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              Nearest covered topic in this course: <strong>{response.data.suggested_topic}</strong>
            </div>
          )}

          {response.data.citations.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {response.data.citations.map((c, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#41D3BD]/50 bg-[#E6FAF6] px-3 py-1 text-xs font-bold text-[#24485F]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#791E94]" />
                  {c.source_file} • Page {c.page_number}
                </span>
              ))}
            </div>
          )}

          {/* Transparency: retrieved chunks */}
          <div className="border-t border-slate-200 pt-3">
            <button
              onClick={() => setShowChunks((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#24485F]"
            >
              {showChunks ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              Retrieved Passages ({response.data.retrieved_chunks.length})
            </button>
            {showChunks && (
              <div className="mt-3 space-y-2">
                {response.data.retrieved_chunks.map((ch) => (
                  <div key={ch.chunk_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between font-semibold text-[#791E94]">
                      <span>
                        {ch.source_file} • Page {ch.page_number}
                      </span>
                      <span className="font-mono text-[#24485F]">score: {ch.score.toFixed(4)}</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{ch.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {evalData && (
        <div className="rounded-2xl border border-[#41D3BD]/50 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-base font-extrabold text-[#24485F]">
              Evaluation Metrics — {selectedCourse?.title}
            </h2>
            <div className="flex gap-3">
              <div className="rounded-xl bg-[#24485F] px-4 py-1.5 text-center text-white">
                <span className="text-sm font-extrabold text-[#E6FAF6]">
                  {(evalData.hit_rate_at_5 * 100).toFixed(0)}%
                </span>{' '}
                <span className="text-[11px]">Hit Rate@5</span>
              </div>
              <div className="rounded-xl bg-[#791E94] px-4 py-1.5 text-center text-white">
                <span className="text-sm font-extrabold text-[#E6FAF6]">{evalData.mrr.toFixed(3)}</span>{' '}
                <span className="text-[11px]">MRR</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
