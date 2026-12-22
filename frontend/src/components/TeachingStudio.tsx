import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Hand,
  Download,
  RotateCcw,
  Volume2,
  VolumeX,
  LogOut,
  Send,
  FileText,
  Sparkles,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  ClipboardCheck,
  Mic,
} from 'lucide-react';
import { api } from '../api';
import type { CourseSummary, LessonPayload, QAResult } from '../types';
import { RobotLecturer, type RobotStatus } from './RobotLecturer';
import { SlideStage } from './SlideStage';

interface TeachingStudioProps {
  courses: CourseSummary[];
  initialCourseId?: string;
  initialTopic?: string;
  activeLesson: LessonPayload | null;
  initialSlideIndex?: number;
  initialBulletIndex?: number;
  onLessonCreated: (lesson: LessonPayload) => void;
  onExit: () => void;
  onStartQuiz: (courseId: string, topic: string, lessonId: string) => void;
}

export const TeachingStudio: React.FC<TeachingStudioProps> = ({
  courses,
  initialCourseId,
  initialTopic,
  activeLesson,
  initialSlideIndex = 0,
  initialBulletIndex = 0,
  onLessonCreated,
  onExit,
  onStartQuiz,
}) => {
  // Setup form state
  const [courseId, setCourseId] = useState<string>(initialCourseId || courses[0]?.id || '');
  const selectedCourse = useMemo(() => courses.find((c) => c.id === courseId), [courses, courseId]);
  const [topic, setTopic] = useState<string>(initialTopic || selectedCourse?.topics[0] || '');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'exam'>('beginner');
  const [duration, setDuration] = useState<5 | 10>(5);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Playback state
  const [slideIdx, setSlideIdx] = useState(initialSlideIndex);
  const [bulletIdx, setBulletIdx] = useState(initialBulletIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speed, setSpeed] = useState<number>(1.0);
  const [lessonEnded, setLessonEnded] = useState(false);

  // Raise Hand state (exact position saved!)
  const [handRaised, setHandRaised] = useState(false);
  const [savedPos, setSavedPos] = useState<{ slide: number; bullet: number } | null>(null);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaReply, setQaReply] = useState<{ data: QAResult; mode: string; latency: number } | null>(null);
  const [qaError, setQaError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const synthRef = useRef<SpeechSynthesis | null>(typeof window !== 'undefined' ? window.speechSynthesis : null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialCourseId) setCourseId(initialCourseId);
  }, [initialCourseId]);

  useEffect(() => {
    if (!courseId && courses.length > 0) {
      setCourseId(courses[0].id);
    }
  }, [courses, courseId]);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    } else if (selectedCourse && !selectedCourse.topics.includes(topic)) {
      setTopic(selectedCourse.topics[0] || '');
    }
  }, [selectedCourse, initialTopic]);

  // Reset cursor when a new lesson loads
  useEffect(() => {
    if (activeLesson) {
      setSlideIdx(Math.min(initialSlideIndex, Math.max(0, activeLesson.slides.length - 1)));
      const sl = activeLesson.slides[Math.min(initialSlideIndex, Math.max(0, activeLesson.slides.length - 1))];
      setBulletIdx(Math.min(initialBulletIndex, Math.max(0, (sl?.bullets.length || 1) - 1)));
      setIsPlaying(false);
      setLessonEnded(false);
      setHandRaised(false);
      setQaReply(null);
      setSavedPos(null);
    }
  }, [activeLesson?.lesson_id, initialSlideIndex, initialBulletIndex]);

  const stopSpeech = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      synthRef.current?.cancel();
    } catch {
      // ignore speech synthesis cancellation errors
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  const currentSlide = activeLesson?.slides[slideIdx];
  const currentBullet = currentSlide?.bullets[bulletIdx];

  const flatPosition = useMemo(() => {
    if (!activeLesson) return { done: 0, total: 1 };
    let total = 0;
    let done = 0;
    activeLesson.slides.forEach((sl, sI) => {
      sl.bullets.forEach((_, bI) => {
        total += 1;
        if (sI < slideIdx || (sI === slideIdx && bI <= bulletIdx)) done += 1;
      });
    });
    return { done, total: Math.max(1, total) };
  }, [activeLesson, slideIdx, bulletIdx]);

  const persistCursor = useCallback(
    (sI: number, bI: number, completed = false) => {
      if (!activeLesson) return;
      api
        .saveProgress({
          course_id: activeLesson.course_id,
          topic: activeLesson.topic,
          lesson_id: activeLesson.lesson_id,
          slide_index: sI,
          bullet_index: bI,
          completed,
        })
        .catch(() => {});
    },
    [activeLesson],
  );

  const advanceNextBullet = useCallback(() => {
    if (!activeLesson || !currentSlide) return false;
    if (bulletIdx < currentSlide.bullets.length - 1) {
      const nextB = bulletIdx + 1;
      setBulletIdx(nextB);
      persistCursor(slideIdx, nextB, false);
      return true;
    }
    if (slideIdx < activeLesson.slides.length - 1) {
      const nextS = slideIdx + 1;
      setSlideIdx(nextS);
      setBulletIdx(0);
      persistCursor(nextS, 0, false);
      return true;
    }
    setIsPlaying(false);
    setLessonEnded(true);
    persistCursor(slideIdx, bulletIdx, true);
    return false;
  }, [activeLesson, currentSlide, bulletIdx, slideIdx, persistCursor]);

  const speakText = useCallback(
    (text: string, onEnd?: () => void) => {
      stopSpeech();
      if (!text) {
        onEnd?.();
        return;
      }
      if (voiceEnabled && synthRef.current && typeof SpeechSynthesisUtterance !== 'undefined') {
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = speed;
        utter.lang = 'en-IN';
        const voices = synthRef.current.getVoices();
        const preferred =
          voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (preferred) utter.voice = preferred;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => {
          setIsSpeaking(false);
          onEnd?.();
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          // Fallback timer so progression still works if browser blocks audio
          const ms = Math.max(2500, Math.min(8000, (text.split(' ').length * 290) / speed));
          timerRef.current = window.setTimeout(() => onEnd?.(), ms);
        };
        synthRef.current.speak(utter);
        setIsSpeaking(true);
      } else {
        setIsSpeaking(true);
        const ms = Math.max(2400, Math.min(7500, (text.split(' ').length * 260) / speed));
        timerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
          onEnd?.();
        }, ms);
      }
    },
    [stopSpeech, voiceEnabled, speed],
  );

  // Auto-narrate whenever playing and cursor changes
  useEffect(() => {
    if (!isPlaying || handRaised || !currentBullet) return;
    speakText(currentBullet.narration, () => {
      timerRef.current = window.setTimeout(() => {
        advanceNextBullet();
      }, 350);
    });
    return () => stopSpeech();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, handRaised, slideIdx, bulletIdx, activeLesson?.lesson_id]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !topic.trim()) return;
    setGenerating(true);
    setGenError(null);
    try {
      const env = await api.generateLecture({ course_id: courseId, topic: topic.trim(), level, duration });
      onLessonCreated(env.result);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate lecture.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRaiseHand = () => {
    stopSpeech();
    setIsPlaying(false);
    setSavedPos({ slide: slideIdx, bullet: bulletIdx });
    setHandRaised(true);
    setQaError(null);
    setQaReply(null);
  };

  const handleResume = () => {
    stopSpeech();
    setHandRaised(false);
    if (savedPos) {
      setSlideIdx(savedPos.slide);
      setBulletIdx(savedPos.bullet);
    }
    setIsPlaying(true);
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !question.trim()) return;
    setAsking(true);
    setQaError(null);
    try {
      const env = await api.askQuestion(activeLesson.course_id, question.trim());
      setQaReply({ data: env.result, mode: env.model.mode, latency: env.metrics.latency_ms });
      if (voiceEnabled) {
        speakText(env.result.answer);
      }
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Question failed.');
    } finally {
      setAsking(false);
    }
  };

  const handleVoiceQuestion = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (ev: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setQaError('Browser speech recognition is unavailable here — please type your question.');
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-IN';
    setListening(true);
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text) setQuestion(text);
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const robotStatus: RobotStatus = handRaised
    ? 'answering'
    : isPlaying
      ? 'teaching'
      : activeLesson
        ? 'paused'
        : 'idle';

  // Lesson Launcher view when no active lesson
  if (!activeLesson) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-3xl bg-gradient-to-br from-[#24485F] via-[#407899] to-[#791E94] p-7 sm:p-9 text-white shadow-xl border border-[#41D3BD]/30">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#41D3BD]/50 bg-white/10 px-3 py-1 text-xs font-semibold text-[#E6FAF6]">
            <Sparkles className="h-3.5 w-3.5" />
            Interactive AI Classroom
          </div>
          <h2 className="font-display mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
            Launch a Grounded AI Lecture
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            Pick any discovered course pack, choose a topic, and KLH-AI Tutor will retrieve strictly from that course&apos;s sources to build a narrated 16:9 deck and downloadable PowerPoint.
          </p>

          <form onSubmit={handleGenerate} className="mt-6 grid gap-4 rounded-2xl bg-white p-5 text-[#172A38] shadow-lg">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">Course</span>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.source_count} sources)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">Topic</span>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Enter a course topic..."
                  list="klh-topics"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
                />
                <datalist id="klh-topics">
                  {selectedCourse?.topics.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </label>
            </div>

            {selectedCourse && selectedCourse.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedCourse.topics.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setTopic(t)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      topic === t
                        ? 'border-[#791E94] bg-[#791E94] text-white'
                        : 'border-slate-200 bg-slate-100 text-slate-700 hover:border-[#24485F]/40'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">Learning Level</span>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'beginner', label: 'Beginner' },
                    { id: 'intermediate', label: 'Intermediate' },
                    { id: 'exam', label: 'Exam Prep' },
                  ] as const).map((lv) => (
                    <button
                      type="button"
                      key={lv.id}
                      onClick={() => setLevel(lv.id)}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        level === lv.id
                          ? 'border-[#24485F] bg-[#24485F] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {lv.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#24485F]">Lesson Duration</span>
                <div className="grid grid-cols-2 gap-2">
                  {([5, 10] as const).map((d) => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => setDuration(d)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        duration === d
                          ? 'border-[#791E94] bg-[#791E94] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {d} Minutes ({d === 5 ? '6 Slides' : '7–8 Slides'})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {genError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {genError}
              </div>
            )}

            <button
              type="submit"
              disabled={generating || !courseId || !topic.trim()}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#791E94] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#5A1470] disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrieving course sources &amp; building slides + PPTX...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#41D3BD]" />
                  Generate Lecture &amp; Open Teaching Studio
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Top classroom strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#24485F]/10 bg-white px-4 py-3 shadow-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#24485F] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E6FAF6]">
              {activeLesson.course_title}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
              {activeLesson.level} • {activeLesson.duration} min
            </span>
            {activeLesson.is_demo_fallback && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                Demo Fallback (No Gemini Key)
              </span>
            )}
          </div>
          <h1 className="font-display mt-1 truncate text-base sm:text-lg font-extrabold text-[#24485F]">
            {activeLesson.topic}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={activeLesson.pptx_url}
            download
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#41D3BD] bg-[#E6FAF6] px-3.5 py-2 text-xs font-bold text-[#24485F] transition hover:bg-[#CEF5EE]"
          >
            <Download className="h-3.5 w-3.5 text-[#791E94]" />
            Download .pptx
          </a>
          <button
            onClick={() => onStartQuiz(activeLesson.course_id, activeLesson.topic, activeLesson.lesson_id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#24485F] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1E3C50]"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-[#41D3BD]" />
            3-Q Quiz
          </button>
        </div>
      </div>

      {/* Main split screen */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: 16:9 Slide Presentation */}
        <div className="xl:col-span-8 space-y-3">
          {currentSlide && (
            <SlideStage
              lesson={activeLesson}
              slide={currentSlide}
              slideIndex={slideIdx}
              activeBulletIndex={bulletIdx}
              onSelectBullet={(bI) => {
                setBulletIdx(bI);
                setLessonEnded(false);
                if (isPlaying) stopSpeech();
              }}
            />
          )}

          {/* Slide outline quick strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {activeLesson.slides.map((sl, i) => (
              <button
                key={sl.n}
                onClick={() => {
                  stopSpeech();
                  setSlideIdx(i);
                  setBulletIdx(0);
                  setLessonEnded(false);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  i === slideIdx
                    ? 'border-[#791E94] bg-[#791E94] text-white shadow-sm'
                    : i < slideIdx
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#24485F]/30'
                }`}
              >
                {i < slideIdx && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                {i + 1}. {sl.title.slice(0, 20)}
                {sl.title.length > 20 ? '…' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT: Animated AI Robot Lecturer OR Raise-Hand Q&A Panel */}
        <div className="xl:col-span-4 space-y-3">
          <div className="rounded-2xl border border-[#24485F]/12 bg-white p-4 shadow-sm">
            <RobotLecturer status={robotStatus} isSpeaking={isSpeaking} />

            {/* Live captions */}
            <div className="mt-2 rounded-xl bg-[#24485F] p-3.5 text-white">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#41D3BD]">
                <span>Live Narration Captions</span>
                <span>
                  Bullet {bulletIdx + 1}/{currentSlide?.bullets.length || 1}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-slate-100">
                {handRaised
                  ? savedPos
                    ? `Paused on Slide ${savedPos.slide + 1}, Bullet ${savedPos.bullet + 1}. Ask your question below and I'll resume from this exact point.`
                    : 'Paused to answer your question.'
                  : currentBullet?.narration || 'Press Play to begin your guided lecture.'}
              </p>
            </div>

            {/* Voice & Speed controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) stopSpeech();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  voiceEnabled
                    ? 'border-[#24485F]/20 bg-[#24485F]/5 text-[#24485F]'
                    : 'border-slate-200 bg-slate-100 text-slate-500'
                }`}
              >
                {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {voiceEnabled ? 'Voice On' : 'Muted'}
              </button>

              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {[0.75, 1.0, 1.25, 1.5].map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setSpeed(sp)}
                    className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                      speed === sp ? 'bg-[#24485F] text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <button
                onClick={() => currentBullet && speakText(currentBullet.narration)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#24485F] hover:bg-slate-50"
                title="Replay current bullet narration"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay
              </button>
            </div>
          </div>

          {/* Raise Hand Q&A Drawer */}
          {handRaised && (
            <div className="rounded-2xl border-2 border-[#DE6449]/60 bg-white p-4 shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#DE6449]">
                  <Hand className="h-4 w-4" />
                  Raise Hand — Course Q&amp;A
                </div>
                {savedPos && (
                  <span className="rounded-full bg-[#E6FAF6] border border-[#41D3BD]/60 px-2.5 py-0.5 text-[10px] font-bold text-[#24485F]">
                    Saved: S{savedPos.slide + 1} • B{savedPos.bullet + 1}
                  </span>
                )}
              </div>

              <form onSubmit={handleAsk} className="mt-3 flex gap-2">
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={`Ask about ${activeLesson.course_title}...`}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm focus:border-[#791E94] focus:outline-none focus:ring-2 focus:ring-[#791E94]/20"
                />
                <button
                  type="button"
                  onClick={handleVoiceQuestion}
                  className={`rounded-xl border px-2.5 py-2 transition ${
                    listening ? 'border-[#791E94] bg-[#791E94] text-white animate-pulse' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  title="Ask by voice"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#791E94] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5A1470] disabled:opacity-60"
                >
                  {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>

              {qaError && (
                <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{qaError}</div>
              )}

              {qaReply && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                    <span>{qaReply.data.grounded ? 'Grounded Answer' : 'Out of Scope'}</span>
                    <span>
                      {qaReply.mode} • {qaReply.latency}ms
                    </span>
                  </div>
                  <p className={`text-xs sm:text-[13px] leading-relaxed ${qaReply.data.grounded ? 'text-[#172A38]' : 'font-semibold text-[#791E94]'}`}>
                    {qaReply.data.answer}
                  </p>
                  {!qaReply.data.grounded && qaReply.data.suggested_topic && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      Nearest covered topic: <strong>{qaReply.data.suggested_topic}</strong>
                    </div>
                  )}
                  {qaReply.data.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {qaReply.data.citations.map((c, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-md border border-[#24485F]/15 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#791E94]"
                        >
                          <FileText className="h-3 w-3" />
                          {c.source_file}, p. {c.page_number}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={handleResume}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#24485F] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1E3C50]"
              >
                <Play className="h-3.5 w-3.5 text-[#41D3BD]" />
                Resume from Slide {(savedPos?.slide ?? slideIdx) + 1} • Bullet {(savedPos?.bullet ?? bulletIdx) + 1}
              </button>
            </div>
          )}

          {lessonEnded && !handRaised && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-center shadow-sm">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
              <div className="mt-1.5 text-sm font-extrabold text-emerald-900">Lesson Complete!</div>
              <p className="mt-0.5 text-xs text-emerald-800">
                Ready to test what you learned with a grounded 3-question check?
              </p>
              <button
                onClick={() => onStartQuiz(activeLesson.course_id, activeLesson.topic, activeLesson.lesson_id)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#791E94] px-4 py-2 text-xs font-bold text-white hover:bg-[#5A1470]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Start 3-Question Assessment
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM: Classroom Control Dock */}
      <div className="rounded-2xl border border-[#24485F]/15 bg-white px-4 py-3 shadow-sm">
        {/* Progress bar */}
        <div className="mb-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#24485F]/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#24485F] via-[#791E94] to-[#41D3BD] transition-all duration-300"
              style={{ width: `${Math.round((flatPosition.done / flatPosition.total) * 100)}%` }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-bold text-[#24485F]">
            {flatPosition.done}/{flatPosition.total} pts
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                stopSpeech();
                if (bulletIdx > 0) setBulletIdx(bulletIdx - 1);
                else if (slideIdx > 0) {
                  const prevS = slideIdx - 1;
                  setSlideIdx(prevS);
                  setBulletIdx(activeLesson.slides[prevS].bullets.length - 1);
                }
                setLessonEnded(false);
              }}
              disabled={slideIdx === 0 && bulletIdx === 0}
              className="rounded-xl border border-slate-300 bg-white p-2 text-[#24485F] hover:bg-slate-50 disabled:opacity-40"
              title="Previous bullet"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => {
                if (handRaised) {
                  handleResume();
                  return;
                }
                if (isPlaying) {
                  stopSpeech();
                  setIsPlaying(false);
                } else {
                  setLessonEnded(false);
                  setIsPlaying(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#24485F] px-5 py-2 text-xs sm:text-sm font-bold text-white shadow hover:bg-[#1E3C50]"
            >
              {isPlaying ? <Pause className="h-4 w-4 text-[#41D3BD]" /> : <Play className="h-4 w-4 text-[#41D3BD]" />}
              {isPlaying ? 'Pause' : handRaised ? 'Resume' : 'Play Lecture'}
            </button>

            <button
              onClick={() => {
                stopSpeech();
                advanceNextBullet();
              }}
              className="rounded-xl border border-slate-300 bg-white p-2 text-[#24485F] hover:bg-slate-50"
              title="Next bullet"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handRaised ? handleResume : handleRaiseHand}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold shadow transition ${
                handRaised
                  ? 'border border-[#24485F] bg-[#E6FAF6] text-[#24485F]'
                  : 'bg-[#DE6449] text-[#FFFFF2] hover:bg-[#C44B31]'
              }`}
            >
              <Hand className="h-4 w-4 text-[#41D3BD]" />
              {handRaised ? 'Lower Hand & Resume' : 'Raise Hand'}
            </button>

            <button
              onClick={() => {
                stopSpeech();
                onExit();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Exit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
