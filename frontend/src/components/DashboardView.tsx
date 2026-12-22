import React from 'react';
import {
  Play,
  BookOpen,
  Award,
  TrendingUp,
  AlertCircle,
  Download,
  Clock,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type { CourseSummary, HealthResponse, ProgressData } from '../types';

interface DashboardViewProps {
  courses: CourseSummary[];
  progress: ProgressData | null;
  health: HealthResponse | null;
  onQuickStart: (courseId?: string, topic?: string) => void;
  onOpenLesson: (lessonId: string, slideIndex?: number, bulletIndex?: number) => void;
  onGoCourses: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  courses,
  progress,
  health,
  onQuickStart,
  onOpenLesson,
  onGoCourses,
}) => {
  return (
    <div className="space-y-6 pb-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#407899] via-[#24485F] to-[#791E94] p-7 sm:p-9 text-white shadow-xl border border-[#41D3BD]/30">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#41D3BD]/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#41D3BD]/60 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E6FAF6]">
                <Sparkles className="h-3.5 w-3.5" />
                KLH-AI Tutor • One Tutor, Every Course
              </span>
              {health && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                    health.llm.mode === 'online'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                      : 'bg-amber-400/20 text-amber-100 border border-amber-300/40'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      health.llm.mode === 'online' ? 'bg-emerald-400' : 'bg-amber-300'
                    }`}
                  />
                  {health.llm.mode === 'online' ? `Gemini Live (${health.llm.model})` : 'Demo Fallback Ready (Add Key in .env)'}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Welcome back to your AI University Classroom
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-200 leading-relaxed">
              Generate grounded 16:9 lectures from any plugged-in course pack, listen to live narration with synchronized bullet highlighting, raise your hand to ask questions, and download real PowerPoint decks.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => onQuickStart(courses[0]?.id, courses[0]?.topics[0])}
                className="inline-flex items-center gap-2 rounded-xl bg-[#41D3BD] px-5 py-2.5 text-sm font-extrabold text-[#172A38] shadow-md transition hover:bg-[#33BFA9]"
              >
                <Play className="h-4 w-4 fill-current" />
                Quick-Start Teaching
              </button>
              <button
                onClick={onGoCourses}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Layers className="h-4 w-4" />
                Explore {courses.length} Course Packs
              </button>
            </div>
          </div>

          {/* KPI strip inside hero */}
          <div className="grid grid-cols-2 gap-3 lg:w-72 shrink-0">
            {[
              { label: 'Courses Live', value: courses.length, icon: BookOpen },
              { label: (progress?.lessons_generated ?? 0) === 1 ? 'Lecture Built' : 'Lectures Built', value: progress?.lessons_generated ?? 0, icon: Play },
              { label: 'Completed', value: progress?.lessons_completed ?? 0, icon: CheckCircle2 },
              { label: 'Avg Quiz Score', value: `${progress?.average_score ?? 0}%`, icon: Award },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm"
              >
                <kpi.icon className="h-4 w-4 text-[#E6FAF6]" />
                <div className="font-display mt-2 text-2xl font-extrabold">{kpi.value}</div>
                <div className="text-[11px] font-medium text-slate-200">{kpi.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Available courses preview */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#24485F]">Available Courses</h2>
            <button onClick={onGoCourses} className="inline-flex items-center gap-1 text-xs font-bold text-[#791E94] hover:underline">
              Manage all packs <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((c) => (
              <div
                key={c.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#24485F]/10 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#41D3BD]/60 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#24485F]/8 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#24485F]">
                      {c.cluster}
                    </span>
                    {c.sdp_no && (
                      <span className="text-[10px] font-bold text-[#791E94]">SDP #{c.sdp_no}</span>
                    )}
                  </div>
                  <h3 className="font-display mt-2.5 text-sm font-extrabold text-[#24485F] leading-snug">
                    {c.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {c.topic_count} topics • {c.source_count} source{c.source_count === 1 ? '' : 's'} • {c.indexed_chunks} chunks
                  </p>
                </div>
                <button
                  onClick={() => onQuickStart(c.id, c.topics[0])}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#24485F] px-3 py-2 text-xs font-bold text-white transition group-hover:bg-[#791E94]"
                >
                  <Play className="h-3.5 w-3.5 text-[#41D3BD]" />
                  Teach Now
                </button>
              </div>
            ))}
          </div>

          {/* Recent Lectures */}
          <div className="rounded-2xl border border-[#24485F]/10 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#24485F]">Recently Generated Lectures</h2>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            {progress && progress.recent_lessons.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {progress.recent_lessons.map((l) => (
                  <div key={l.lesson_id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#24485F]">{l.topic}</div>
                      <div className="text-xs text-slate-500">
                        {l.course_title} • {l.slide_count} slides • {l.level} •{' '}
                        <span className={l.mode === 'online' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                          {l.mode}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {l.pptx_url && (
                        <a
                          href={l.pptx_url}
                          download
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#24485F] hover:bg-slate-100"
                        >
                          <Download className="inline h-3.5 w-3.5 mr-1 text-[#791E94]" />
                          PPTX
                        </a>
                      )}
                      <button
                        onClick={() => onOpenLesson(l.lesson_id)}
                        className="rounded-lg bg-[#24485F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#791E94]"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No lectures generated yet. Click <strong>Quick-Start Teaching</strong> to create your first grounded deck!
              </div>
            )}
          </div>
        </div>

        {/* Right column: Continue learning + Strong/Weak topics */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#24485F]/10 bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-[#24485F]">Continue Learning</h2>
            <div className="mt-3 space-y-2.5">
              {progress && progress.continue_learning.length > 0 ? (
                progress.continue_learning.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() =>
                      item.lesson_id
                        ? onOpenLesson(item.lesson_id, item.slide_index, item.bullet_index)
                        : onQuickStart(item.course_id, item.topic)
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#41D3BD] hover:bg-[#E6FAF6]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#24485F]">{item.topic}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.course_id} • Slide {item.slide_index + 1}, Bullet {item.bullet_index + 1}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#DE6449] px-2.5 py-1 text-[10px] font-bold text-[#FFFFF2]">
                      {item.completed ? 'Review' : 'Resume'}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-xs text-slate-500">Your paused lecture positions appear here so you can resume instantly.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#24485F]/10 bg-white p-5 shadow-sm space-y-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                <TrendingUp className="h-4 w-4" />
                Strong Topics
              </div>
              <div className="mt-2 space-y-1.5">
                {progress && progress.strong_topics.length > 0 ? (
                  progress.strong_topics.map((t) => (
                    <div key={t.label} className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-xs">
                      <span className="truncate pr-2 font-medium text-emerald-950">{t.label}</span>
                      <span className="font-bold text-emerald-700">{t.avg_score}%</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">Complete a 3-question quiz to unlock mastery stats.</p>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#DE6449]">
                <AlertCircle className="h-4 w-4" />
                Needs Revision
              </div>
              <div className="mt-2 space-y-1.5">
                {progress && progress.weak_topics.length > 0 ? (
                  progress.weak_topics.map((t) => (
                    <div key={t.label} className="flex items-center justify-between rounded-lg bg-[#FDF0EC] px-3 py-1.5 text-xs">
                      <span className="truncate pr-2 font-medium text-[#9E3721]">{t.label}</span>
                      <span className="font-bold text-[#791E94]">{t.avg_score}%</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No weak topics detected yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Demo material notice */}
      <div className="rounded-xl border border-[#41D3BD]/40 bg-[#E6FAF6] px-4 py-2.5 text-xs text-[#24485F]">
        <strong>Note:</strong> Bundled sample course PDFs are original <em>demonstration content</em> created for hackathon testing — not official KLH University syllabus material. Drop any new folder into <code className="rounded bg-white/70 px-1 py-0.5 font-mono">courses/</code> with a <code className="rounded bg-white/70 px-1 py-0.5 font-mono">course.yaml</code> and <code className="rounded bg-white/70 px-1 py-0.5 font-mono">sources/</code> folder to load a new course with zero code changes.
      </div>
    </div>
  );
};
