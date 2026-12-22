import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Sparkles, CheckCircle2, HelpCircle } from 'lucide-react';
import type { LessonPayload, SlideModel } from '../types';

interface SlideStageProps {
  lesson: LessonPayload;
  slide: SlideModel;
  slideIndex: number;
  activeBulletIndex: number;
  onSelectBullet: (bulletIndex: number) => void;
}

export const SlideStage: React.FC<SlideStageProps> = ({
  lesson,
  slide,
  slideIndex,
  activeBulletIndex,
  onSelectBullet,
}) => {
  const totalSlides = lesson.slides.length;
  const uniqueSources = Array.from(
    new Set(slide.bullets.map((b) => `${b.source_file} (p. ${b.page_number})`)),
  );

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#407899]/25 bg-[#FFFFF2] shadow-[0_18px_45px_-18px_rgba(36,72,95,0.32)]">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${lesson.lesson_id}-${slide.n}`}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="flex h-full w-full flex-col"
        >
          {slide.layout === 'title' ? (
            <div className="relative flex h-full w-full bg-[#24485F] text-[#FFFFF2]">
              {/* Right Royal Orchid panel with Turquoise rail */}
              <div className="absolute right-0 top-0 h-full w-[28%] bg-[#791E94] border-l-[4px] border-[#41D3BD] flex flex-col justify-center px-5 lg:px-7">
                <div className="absolute right-5 top-5 rounded-md border border-[#41D3BD] bg-[#172A38]/40 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#FFFFF2]">
                  KLH AI TUTOR
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[#41D3BD]">LEVEL</div>
                    <div className="text-lg font-extrabold capitalize">{lesson.level}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[#41D3BD]">DURATION</div>
                    <div className="text-lg font-extrabold">{lesson.duration} min</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[#41D3BD]">DECK</div>
                    <div className="text-lg font-extrabold">{totalSlides} Slides</div>
                  </div>
                </div>
              </div>

              <div className="flex w-[72%] flex-col justify-center px-8 lg:px-12 py-8">
                <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-[#41D3BD]/60 bg-[#407899]/50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#E6FAF6]">
                  <Sparkles className="h-3.5 w-3.5 text-[#41D3BD]" />
                  {lesson.course_title}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight text-[#FFFFF2]">
                  {slide.title}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#EBF3F7] max-w-xl">
                  {slide.subtitle || `${lesson.level} level • ${lesson.duration}-minute interactive lecture`}
                </p>
                <div className="mt-5 h-1 w-24 rounded-full bg-[#DE6449]" />
                {slide.bullets[0] && (
                  <button
                    onClick={() => onSelectBullet(0)}
                    className={`mt-6 max-w-lg rounded-xl border px-4 py-2.5 text-left text-xs transition ${
                      activeBulletIndex === 0
                        ? 'border-[#41D3BD] bg-white/15 text-[#FFFFF2] ring-2 ring-[#41D3BD]/40'
                        : 'border-white/25 bg-white/10 text-[#EBF3F7] hover:bg-white/15'
                    }`}
                  >
                    <div className="font-medium">{slide.bullets[0].text}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#41D3BD]">
                      <FileText className="h-3 w-3" />
                      {slide.bullets[0].source_file}, p. {slide.bullets[0].page_number}
                    </div>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col bg-[#FFFFF2]">
              {/* Header Strip */}
              <div className="h-1.5 w-full bg-[#407899]" />
              <div className="h-1 w-full bg-gradient-to-r from-[#791E94] via-[#41D3BD] to-[#DE6449]" />

              <div className="flex items-start justify-between px-6 sm:px-8 pt-4 pb-3 border-b border-[#407899]/20">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#791E94]">
                    {lesson.course_title} • {slide.layout.replace('_', ' ')}
                  </div>
                  <h2 className="font-display mt-0.5 text-lg sm:text-2xl font-extrabold text-[#172A38] leading-snug">
                    {slide.title}
                  </h2>
                </div>
                <span className="shrink-0 rounded-md border border-[#41D3BD] bg-[#791E94] px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-[#FFFFF2]">
                  KLH AI
                </span>
              </div>

              {/* Body by layout */}
              <div className="flex-1 overflow-y-auto klh-scrollbar px-6 sm:px-8 py-4">
                {slide.layout === 'objectives' ? (
                  <div className="grid gap-3 h-full content-center">
                    {slide.bullets.map((b, idx) => {
                      const active = idx === activeBulletIndex;
                      return (
                        <button
                          key={idx}
                          onClick={() => onSelectBullet(idx)}
                          className={`group flex w-full items-center gap-4 rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? 'border-[#41D3BD] bg-[#E6FAF6] shadow-sm ring-2 ring-[#41D3BD]/40 scale-[1.01]'
                              : 'border-[#407899]/20 bg-white hover:border-[#791E94]/40'
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${
                              active ? 'bg-[#791E94] text-[#FFFFF2]' : 'bg-[#407899] text-[#FFFFF2]'
                            }`}
                          >
                            0{idx + 1}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm sm:text-[15px] font-semibold text-[#172A38]">{b.text}</div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#791E94]">
                              <FileText className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {b.source_file} • Page {b.page_number}
                              </span>
                            </div>
                          </div>
                          {active && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#1E9E8B]" />}
                        </button>
                      );
                    })}
                  </div>
                ) : slide.layout === 'compare' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
                    {[
                      {
                        title: slide.compare_left_title || 'Core Principle',
                        accent: 'bg-[#407899]',
                        indices: slide.bullets.map((_, i) => i).slice(0, Math.ceil(slide.bullets.length / 2)),
                      },
                      {
                        title: slide.compare_right_title || 'Practical Implication',
                        accent: 'bg-[#DE6449]',
                        indices: slide.bullets.map((_, i) => i).slice(Math.ceil(slide.bullets.length / 2)),
                      },
                    ].map((col) => (
                      <div key={col.title} className="flex flex-col overflow-hidden rounded-xl border border-[#407899]/20 bg-white">
                        <div className={`${col.accent} px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#FFFFF2]`}>
                          {col.title}
                        </div>
                        <div className="flex-1 space-y-2.5 p-3">
                          {col.indices.map((bi) => {
                            const b = slide.bullets[bi];
                            const active = bi === activeBulletIndex;
                            return (
                              <button
                                key={bi}
                                onClick={() => onSelectBullet(bi)}
                                className={`w-full rounded-lg border p-2.5 text-left transition ${
                                  active
                                    ? 'border-[#41D3BD] bg-[#E6FAF6] ring-2 ring-[#41D3BD]/40'
                                    : 'border-[#407899]/10 bg-[#FFFFF2] hover:bg-[#EBF3F7]/70'
                                }`}
                              >
                                <div className="text-xs sm:text-[13px] font-medium text-[#172A38] leading-snug">
                                  {b.text}
                                </div>
                                <div className="mt-1 flex items-center gap-1 text-[10px] text-[#407899]">
                                  <FileText className="h-2.5 w-2.5" />
                                  {b.source_file}, p. {b.page_number}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-between gap-3">
                    <div
                      className={`space-y-2.5 rounded-xl border border-[#407899]/20 bg-white p-4 border-l-4 ${
                        slide.layout === 'worked_example'
                          ? 'border-l-[#41D3BD]'
                          : slide.layout === 'summary'
                            ? 'border-l-[#DE6449]'
                            : 'border-l-[#791E94]'
                      }`}
                    >
                      {slide.bullets.map((b, idx) => {
                        const active = idx === activeBulletIndex;
                        return (
                          <button
                            key={idx}
                            onClick={() => onSelectBullet(idx)}
                            className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                              active
                                ? 'border-[#41D3BD] bg-[#E6FAF6] shadow-sm ring-2 ring-[#41D3BD]/35'
                                : 'border-transparent hover:bg-[#FFFFF2]'
                            }`}
                          >
                            <span
                              className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full transition ${
                                active ? 'bg-[#791E94] scale-125' : 'bg-[#407899]/45'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs sm:text-[15px] leading-snug ${
                                  active ? 'font-bold text-[#172A38]' : 'font-medium text-[#24485F]'
                                }`}
                              >
                                {b.text}
                              </div>
                              <div className="mt-1 inline-flex items-center gap-1 rounded bg-[#F5EBF8] px-2 py-0.5 text-[10px] font-semibold text-[#791E94]">
                                <FileText className="h-2.5 w-2.5" />
                                Source: {b.source_file}, p. {b.page_number}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {slide.layout === 'summary' && slide.check_question && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-[#DE6449]/60 bg-[#FDF0EC] px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-[#172A38]">
                        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DE6449]" />
                        <span>Check Yourself: {slide.check_question}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-[#407899]/20 bg-[#F6F6E6] px-6 sm:px-8 py-2 text-[10px] sm:text-[11px] text-[#407899]">
                <span className="truncate pr-4">
                  Sources: {uniqueSources.slice(0, 3).join(', ') || 'Course notes'}
                </span>
                <span className="shrink-0 font-bold text-[#791E94]">
                  Slide {slideIndex + 1} / {totalSlides}
                </span>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
