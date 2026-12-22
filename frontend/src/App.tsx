import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  Presentation,
  MessageSquareText,
  ClipboardCheck,
  GraduationCap,
  Award,
} from 'lucide-react';
import { api } from './api';
import type { AppView, CourseSummary, HealthResponse, LessonPayload, ProgressData } from './types';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { TeachingStudio } from './components/TeachingStudio';
import { QALabView } from './components/QALabView';
import { PracticeView } from './components/PracticeView';
import { CertificatesView } from './components/CertificatesView';

export function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active studio/quiz state
  const [studioCourseId, setStudioCourseId] = useState<string | undefined>(undefined);
  const [studioTopic, setStudioTopic] = useState<string | undefined>(undefined);
  const [activeLesson, setActiveLesson] = useState<LessonPayload | null>(null);
  const [resumeSlide, setResumeSlide] = useState(0);
  const [resumeBullet, setResumeBullet] = useState(0);
  const [quizCtx, setQuizCtx] = useState<{ courseId?: string; topic?: string; lessonId?: string | null }>({});

  const loadAll = useCallback(async () => {
    try {
      const [h, cEnv, pEnv] = await Promise.all([api.health(), api.listCourses(), api.getProgress()]);
      setHealth(h);
      setCourses(cEnv.result.courses);
      setProgress(pEnv.result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach KLH-AI Tutor backend on port 8000.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshCourses = async () => {
    const cEnv = await api.listCourses();
    setCourses(cEnv.result.courses);
  };

  const refreshProgress = async () => {
    const pEnv = await api.getProgress();
    setProgress(pEnv.result);
  };

  const openQuickStart = (courseId?: string, topic?: string) => {
    setActiveLesson(null);
    setResumeSlide(0);
    setResumeBullet(0);
    setStudioCourseId(courseId);
    setStudioTopic(topic);
    setView('studio');
  };

  const openSavedLesson = async (lessonId: string, slideIndex = 0, bulletIndex = 0) => {
    try {
      const env = await api.loadLesson(lessonId);
      setActiveLesson(env.result);
      setResumeSlide(slideIndex);
      setResumeBullet(bulletIndex);
      setView('studio');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load lesson.');
    }
  };

  const navItems: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'courses', label: 'Courses', icon: Layers },
    { id: 'studio', label: 'Teaching Studio', icon: Presentation },
    { id: 'qa', label: 'Course Q&A', icon: MessageSquareText },
    { id: 'practice', label: 'Practice Quiz', icon: ClipboardCheck },
    { id: 'certificates', label: 'Certificates', icon: Award },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFF2]">
      {/* Top Navbar — Cerulean authority with Royal Orchid & Turquoise accents */}
      <header className="sticky top-0 z-30 border-b-2 border-[#41D3BD]/50 bg-[#24485F] text-[#FFFFF2] shadow-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 py-3">
          <button onClick={() => setView('dashboard')} className="flex items-center gap-3 text-left">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#41D3BD] bg-[#791E94] shadow-inner">
              <GraduationCap className="h-5 w-5 text-[#FFFFF2]" />
            </div>
            <div>
              <div className="font-display text-base font-extrabold tracking-tight leading-none text-[#FFFFF2]">
                KLH-AI <span className="text-[#41D3BD]">TUTOR</span>
              </div>
              <div className="mt-0.5 text-[10px] font-semibold tracking-wider uppercase text-[#E6FAF6]/80">
                One Tutor, Every Course
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-xl bg-[#172A38]/40 p-1 border border-white/10">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#791E94] text-[#FFFFF2] shadow-sm ring-1 ring-[#41D3BD]/70'
                      : 'text-[#FFFFF2]/80 hover:bg-white/10 hover:text-[#FFFFF2]'
                  }`}
                >
                  <item.icon className={`h-3.5 w-3.5 ${active ? 'text-[#41D3BD]' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Live System Badge */}
          <div className="hidden sm:flex items-center gap-2">
            {health && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  health.llm.mode === 'online'
                    ? 'border-[#41D3BD] bg-[#41D3BD]/20 text-[#E6FAF6]'
                    : 'border-[#DE6449]/70 bg-[#DE6449]/25 text-[#FFFFF2]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.llm.mode === 'online' ? 'bg-[#41D3BD]' : 'bg-[#DE6449]'
                  }`}
                />
                {health.llm.mode === 'online' ? 'Online AI' : 'Demo Fallback'}
              </span>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex md:hidden overflow-x-auto gap-1 px-3 pb-2 klh-scrollbar">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                  active ? 'bg-[#791E94] text-[#FFFFF2]' : 'bg-white/10 text-[#FFFFF2]/85'
                }`}
              >
                <item.icon className={`h-3 w-3 ${active ? 'text-[#41D3BD]' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5">
        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm font-semibold text-[#407899]">
            Connecting to KLH-AI Tutor backend...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#DE6449]/40 bg-[#FDF0EC] p-6 text-sm text-[#7B2B18]">
            <strong>Backend Connection Error:</strong> {error}
            <div className="mt-2 text-xs">
              Start FastAPI with{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                uvicorn app.main:app --reload --port 8000
              </code>{' '}
              inside <code className="rounded bg-white px-1.5 py-0.5 font-mono">backend/</code>.
            </div>
          </div>
        ) : view === 'dashboard' ? (
          <DashboardView
            courses={courses}
            progress={progress}
            health={health}
            onQuickStart={openQuickStart}
            onOpenLesson={openSavedLesson}
            onGoCourses={() => setView('courses')}
          />
        ) : view === 'courses' ? (
          <CoursesView
            courses={courses}
            onRefreshCourses={refreshCourses}
            onTeachCourse={openQuickStart}
          />
        ) : view === 'studio' ? (
          <TeachingStudio
            courses={courses}
            initialCourseId={studioCourseId}
            initialTopic={studioTopic}
            activeLesson={activeLesson}
            initialSlideIndex={resumeSlide}
            initialBulletIndex={resumeBullet}
            onLessonCreated={(lesson) => {
              setActiveLesson(lesson);
              setResumeSlide(0);
              setResumeBullet(0);
              refreshProgress();
            }}
            onExit={() => {
              setActiveLesson(null);
              refreshProgress();
              setView('dashboard');
            }}
            onStartQuiz={(cid, t, lid) => {
              setQuizCtx({ courseId: cid, topic: t, lessonId: lid });
              setView('practice');
            }}
          />
        ) : view === 'qa' ? (
          <QALabView courses={courses} />
        ) : view === 'practice' ? (
          <PracticeView
            courses={courses}
            initialCourseId={quizCtx.courseId}
            initialTopic={quizCtx.topic}
            initialLessonId={quizCtx.lessonId}
            onQuizCompleted={refreshProgress}
          />
        ) : (
          <CertificatesView courses={courses} />
        )}
      </main>
    </div>
  );
}

export default App;
