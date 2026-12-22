import React, { useState } from 'react';
import {
  Play,
  RefreshCw,
  Upload,
  BarChart3,
  FileText,
  X,
  CheckCircle2,
  XCircle,
  Loader2,
  FolderPlus,
} from 'lucide-react';
import { api } from '../api';
import type { CourseSummary, EvalResult } from '../types';

interface CoursesViewProps {
  courses: CourseSummary[];
  onRefreshCourses: () => void;
  onTeachCourse: (courseId: string, topic?: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  courses,
  onRefreshCourses,
  onTeachCourse,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [evalModal, setEvalModal] = useState<{ courseTitle: string; data: EvalResult } | null>(null);

  const handleIngest = async (cid: string) => {
    setBusyId(cid);
    setToast(null);
    try {
      const env = await api.ingestCourse(cid);
      setToast({
        type: 'ok',
        msg: `Re-indexed '${cid}': ${env.result.files_processed} file(s), ${env.result.chunks_indexed} chunks (${env.result.backend}).`,
      });
      onRefreshCourses();
    } catch (err) {
      setToast({ type: 'err', msg: err instanceof Error ? err.message : 'Ingest failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpload = async (cid: string, file: File | undefined) => {
    if (!file) return;
    setBusyId(cid);
    setToast(null);
    try {
      const env = await api.uploadSource(cid, file);
      setToast({
        type: 'ok',
        msg: `Uploaded '${env.result.uploaded_file}' and indexed ${env.result.chunks_indexed} total chunks for '${cid}'.`,
      });
      onRefreshCourses();
    } catch (err) {
      setToast({ type: 'err', msg: err instanceof Error ? err.message : 'Upload rejected' });
    } finally {
      setBusyId(null);
    }
  };

  const handleEval = async (course: CourseSummary) => {
    setBusyId(course.id);
    setToast(null);
    try {
      const env = await api.evalCourse(course.id);
      setEvalModal({ courseTitle: course.title, data: env.result });
    } catch (err) {
      setToast({ type: 'err', msg: err instanceof Error ? err.message : 'Evaluation failed' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F1F40]">Plug-and-Play Course Packs</h1>
          <p className="mt-1 text-sm text-slate-600">
            Every course is discovered dynamically from <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-mono">courses/&lt;id&gt;/course.yaml</code> with isolated retrieval indices.
          </p>
        </div>
        <button
          onClick={onRefreshCourses}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0F1F40] hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Rescan courses/
        </button>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((c) => {
          const isBusy = busyId === c.id;
          return (
            <div
              key={c.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#0F1F40]/12 bg-white shadow-sm"
            >
              <div className="h-2 bg-gradient-to-r from-[#0F1F40] via-[#7B1224] to-[#C59B2B]" />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-[#FCF6E3] border border-[#C59B2B]/50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#7B1224]">
                    {c.cluster}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-400">
                    {c.sdp_no ? `SDP #${c.sdp_no}` : c.id}
                  </span>
                </div>

                <h2 className="font-display mt-3 text-lg font-extrabold text-[#0F1F40]">{c.title}</h2>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">id: {c.id}</div>
                <p className="mt-2 text-xs text-slate-600 line-clamp-2">{c.persona}</p>

                {/* Metrics row */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center border border-slate-100">
                  <div>
                    <div className="text-sm font-extrabold text-[#0F1F40]">{c.topic_count}</div>
                    <div className="text-[10px] text-slate-500">Topics</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#0F1F40]">{c.source_count}</div>
                    <div className="text-[10px] text-slate-500">Sources</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#7B1224]">{c.indexed_chunks}</div>
                    <div className="text-[10px] text-slate-500">Chunks</div>
                  </div>
                </div>

                {/* Source list */}
                <div className="mt-3 space-y-1">
                  {c.sources.map((s) => (
                    <div key={s.name} className="flex items-center justify-between text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#7B1224]" />
                        <span className="truncate">{s.name}</span>
                      </span>
                      <span className="shrink-0 text-slate-400">
                        {s.pages ? `${s.pages}p` : `${Math.round(s.size_bytes / 1024)}KB`}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Topic chips */}
                <div className="mt-3 flex flex-wrap gap-1">
                  {c.topics.slice(0, 4).map((t) => (
                    <button
                      key={t}
                      onClick={() => onTeachCourse(c.id, t)}
                      className="rounded-md bg-[#0F1F40]/6 px-2 py-0.5 text-[10px] font-semibold text-[#0F1F40] hover:bg-[#7B1224] hover:text-white transition"
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {c.notice && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-800 border border-amber-200/70">
                    {c.notice}
                  </p>
                )}

                {/* Actions */}
                <div className="mt-auto pt-4 space-y-2">
                  <button
                    onClick={() => onTeachCourse(c.id, c.topics[0])}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F1F40] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7B1224]"
                  >
                    <Play className="h-3.5 w-3.5 text-[#E5C158]" />
                    Open in Teaching Studio
                  </button>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => handleIngest(c.id)}
                      disabled={isBusy}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0F1F40] hover:bg-slate-50 disabled:opacity-50"
                    >
                      {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      Ingest
                    </button>

                    <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0F1F40] hover:bg-slate-50">
                      <Upload className="h-3 w-3" />
                      Upload
                      <input
                        type="file"
                        accept=".pdf,.txt,.md,.csv,.json"
                        className="hidden"
                        onChange={(e) => handleUpload(c.id, e.target.files?.[0])}
                      />
                    </label>

                    <button
                      onClick={() => handleEval(c)}
                      disabled={isBusy || !c.has_eval}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#C59B2B]/60 bg-[#FCF6E3] px-2 py-1.5 text-[11px] font-semibold text-[#0F1F40] hover:bg-[#f7ebc4] disabled:opacity-40"
                    >
                      <BarChart3 className="h-3 w-3 text-[#7B1224]" />
                      Eval
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Surprise course instructions card */}
        <div className="flex flex-col justify-center rounded-2xl border-2 border-dashed border-[#0F1F40]/20 bg-white/60 p-6 text-center">
          <FolderPlus className="mx-auto h-9 w-9 text-[#7B1224]" />
          <h3 className="font-display mt-3 text-base font-extrabold text-[#0F1F40]">Add a Surprise Course</h3>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Create <code className="rounded bg-slate-200 px-1 py-0.5 font-mono">courses/my-course/</code> with{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5 font-mono">course.yaml</code> and{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5 font-mono">sources/*.pdf</code>, then hit{' '}
            <strong>Rescan courses/</strong>. Zero code changes!
          </p>
        </div>
      </div>

      {/* Eval Results Modal */}
      {evalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between bg-[#0F1F40] px-5 py-4 text-white">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#E5C158]">RAG Evaluation Report</div>
                <h3 className="font-display text-lg font-extrabold">{evalModal.courseTitle}</h3>
              </div>
              <button onClick={() => setEvalModal(null)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 border-b border-slate-200 bg-[#FAFBFD] p-4 text-center">
              <div className="rounded-xl bg-white p-3 border border-slate-200">
                <div className="text-2xl font-extrabold text-[#0F1F40]">
                  {(evalModal.data.hit_rate_at_5 * 100).toFixed(0)}%
                </div>
                <div className="text-[11px] font-semibold text-slate-500">Hit Rate@5</div>
              </div>
              <div className="rounded-xl bg-white p-3 border border-slate-200">
                <div className="text-2xl font-extrabold text-[#7B1224]">{evalModal.data.mrr.toFixed(3)}</div>
                <div className="text-[11px] font-semibold text-slate-500">MRR</div>
              </div>
              <div className="rounded-xl bg-white p-3 border border-slate-200">
                <div className="text-2xl font-extrabold text-emerald-700">
                  {evalModal.data.hits_at_5}/{evalModal.data.total_questions}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">Questions Hit</div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto klh-scrollbar p-4 space-y-2">
              {evalModal.data.details.map((d, i) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#142038]">{d.question}</div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Expected: {d.expected} • Top hit: {d.top_retrieved}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      d.hit ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {d.hit ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {d.hit ? `Rank #${d.rank}` : 'Miss'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
