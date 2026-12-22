"""Real downloadable KLH-branded 16:9 PowerPoint (.pptx) generator using python-pptx.

Implements 4 distinct slide layouts:
1. Hero Title slide (navy/maroon split with gold accent & emblem)
2. Learning Objectives numbered cards
3. Two-column Compare layout
4. Teaching Content / Worked Example / Summary + Check Question layout

Includes consistent footer, slide numbers, inline source citations, and speaker notes.
"""
from __future__ import annotations

from pathlib import Path
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

from app.models.schemas import LessonPayload, SlideModel

NAVY = RGBColor(0x10, 0x20, 0x42)
NAVY_LIGHT = RGBColor(0x1A, 0x31, 0x61)
MAROON = RGBColor(0x7B, 0x12, 0x24)
MAROON_SOFT = RGBColor(0xF8, 0xEC, 0xEE)
GOLD = RGBColor(0xC5, 0x9B, 0x2B)
GOLD_SOFT = RGBColor(0xFC, 0xF7, 0xEA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
CANVAS = RGBColor(0xFA, 0xFB, 0xFD)
TEXT_DARK = RGBColor(0x1E, 0x29, 0x3B)
TEXT_MUTED = RGBColor(0x52, 0x60, 0x73)
BORDER = RGBColor(0xD8, 0xDF, 0xEA)

FONT_HEADING = "Calibri"
FONT_BODY = "Calibri"


def _add_rect(slide, left, top, width, height, fill_color=None, line_color=None, line_pt=0.75, rounded=False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, left, top, width, height)
    if rounded and shp.adjustments:
        shp.adjustments[0] = 0.04
    if fill_color is not None:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill_color
    else:
        shp.fill.background()
    if line_color is not None:
        shp.line.color.rgb = line_color
        shp.line.width = Pt(line_pt)
    else:
        shp.line.fill.background()
    return shp


def _set_text(tf, text: str, size: int = 16, bold: bool = False, color: RGBColor = TEXT_DARK, align=PP_ALIGN.LEFT, font_name: str = FONT_BODY):
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = font_name
    return p


def _add_logo_badge(slide, right_edge=Inches(12.83), top=Inches(0.32)):
    badge = _add_rect(slide, right_edge - Inches(1.45), top, Inches(1.45), Inches(0.46), fill_color=MAROON, line_color=GOLD, line_pt=1.0, rounded=True)
    badge.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    _set_text(badge.text_frame, "KLH AI TUTOR", size=10.5, bold=True, color=WHITE, align=PP_ALIGN.CENTER, font_name=FONT_HEADING)


def _add_header_and_footer(slide, lesson: LessonPayload, slide_data: SlideModel, total_slides: int):
    # Subtle canvas background
    _add_rect(slide, Inches(0), Inches(0), Inches(13.333), Inches(7.5), fill_color=CANVAS)
    # Top slim navy bar + gold rule
    _add_rect(slide, Inches(0), Inches(0), Inches(13.333), Inches(0.14), fill_color=NAVY)
    _add_rect(slide, Inches(0), Inches(0.14), Inches(13.333), Inches(0.05), fill_color=GOLD)

    # Kicker
    kicker_box = slide.shapes.add_textbox(Inches(0.65), Inches(0.35), Inches(9.8), Inches(0.32))
    kicker_label = slide_data.layout.replace("_", " ").upper()
    _set_text(kicker_box.text_frame, f"{lesson.course_title.upper()}  •  {kicker_label}", size=10, bold=True, color=MAROON)

    # Slide title
    title_box = slide.shapes.add_textbox(Inches(0.65), Inches(0.64), Inches(10.5), Inches(0.75))
    _set_text(title_box.text_frame, slide_data.title, size=26, bold=True, color=NAVY, font_name=FONT_HEADING)

    # Divider under title
    _add_rect(slide, Inches(0.65), Inches(1.36), Inches(12.03), Inches(0.03), fill_color=BORDER)
    _add_rect(slide, Inches(0.65), Inches(1.36), Inches(1.4), Inches(0.045), fill_color=GOLD)

    _add_logo_badge(slide)

    # Footer bar
    _add_rect(slide, Inches(0), Inches(7.02), Inches(13.333), Inches(0.48), fill_color=WHITE, line_color=BORDER, line_pt=0.5)
    f_left = slide.shapes.add_textbox(Inches(0.65), Inches(7.1), Inches(9.8), Inches(0.32))
    sources = sorted({f"{b.source_file} (p. {b.page_number})" for b in slide_data.bullets})
    src_text = "Sources: " + ", ".join(sources[:3]) if sources else "KLH-AI Tutor — Grounded Course Lecture"
    _set_text(f_left.text_frame, src_text, size=9.5, color=TEXT_MUTED)

    f_right = slide.shapes.add_textbox(Inches(10.8), Inches(7.1), Inches(1.9), Inches(0.32))
    _set_text(f_right.text_frame, f"Slide {slide_data.n} / {total_slides}", size=10, bold=True, color=NAVY, align=PP_ALIGN.RIGHT)


def _add_notes(slide, slide_data: SlideModel, lesson: LessonPayload):
    lines = [f"{slide_data.title} — {lesson.course_title}", ""]
    for i, b in enumerate(slide_data.bullets, start=1):
        lines.append(f"{i}. {b.text}")
        lines.append(f"   Narration: {b.narration}")
        lines.append(f"   [Source: {b.source_file}, p. {b.page_number}]")
        lines.append("")
    if slide_data.check_question:
        lines.append(f"Check Question: {slide_data.check_question}")
    slide.notes_slide.notes_text_frame.text = "\n".join(lines)


def _render_title_slide(slide, lesson: LessonPayload, slide_data: SlideModel, total_slides: int):
    _add_rect(slide, Inches(0), Inches(0), Inches(13.333), Inches(7.5), fill_color=NAVY)
    # Right decorative maroon geometric panel
    _add_rect(slide, Inches(9.6), Inches(0), Inches(3.733), Inches(7.5), fill_color=MAROON)
    _add_rect(slide, Inches(9.52), Inches(0), Inches(0.08), Inches(7.5), fill_color=GOLD)

    _add_logo_badge(slide, right_edge=Inches(12.75), top=Inches(0.42))

    # Course kicker pill
    pill = _add_rect(slide, Inches(0.85), Inches(1.65), Inches(4.8), Inches(0.42), fill_color=NAVY_LIGHT, line_color=GOLD, line_pt=1.0, rounded=True)
    pill.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    _set_text(pill.text_frame, lesson.course_title.upper(), size=11, bold=True, color=GOLD, align=PP_ALIGN.CENTER)

    # Main topic title
    t_box = slide.shapes.add_textbox(Inches(0.85), Inches(2.3), Inches(8.1), Inches(2.0))
    _set_text(t_box.text_frame, lesson.topic, size=40, bold=True, color=WHITE, font_name=FONT_HEADING)

    # Subtitle
    sub = slide_data.subtitle or f"{lesson.level.capitalize()} Level  •  {lesson.duration}-Minute Guided AI Lecture"
    s_box = slide.shapes.add_textbox(Inches(0.85), Inches(4.15), Inches(8.1), Inches(0.85))
    _set_text(s_box.text_frame, sub, size=18, color=RGBColor(0xDA, 0xE2, 0xF0))

    # Gold accent line
    _add_rect(slide, Inches(0.85), Inches(5.05), Inches(2.4), Inches(0.06), fill_color=GOLD)

    # Grounding notice
    notice_txt = lesson.disclaimer or "Generated from course-specific source documents with verified page citations."
    n_box = slide.shapes.add_textbox(Inches(0.85), Inches(6.25), Inches(8.1), Inches(0.7))
    _set_text(n_box.text_frame, notice_txt, size=10.5, color=RGBColor(0xBF, 0xC9, 0xDC))

    # Right panel stats card
    meta_box = slide.shapes.add_textbox(Inches(10.0), Inches(2.5), Inches(2.8), Inches(3.2))
    tf = meta_box.text_frame
    tf.word_wrap = True
    for idx, (label, val) in enumerate([
        ("LEVEL", lesson.level.upper()),
        ("DURATION", f"{lesson.duration} MIN"),
        ("SLIDES", f"{total_slides} SLIDES"),
    ]):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_before = Pt(14 if idx > 0 else 0)
        r1 = p.add_run()
        r1.text = f"{label}\n"
        r1.font.size = Pt(10)
        r1.font.bold = True
        r1.font.color.rgb = GOLD
        r2 = p.add_run()
        r2.text = val
        r2.font.size = Pt(20)
        r2.font.bold = True
        r2.font.color.rgb = WHITE

    _add_notes(slide, slide_data, lesson)


def _render_objectives_slide(slide, lesson: LessonPayload, slide_data: SlideModel, total_slides: int):
    _add_header_and_footer(slide, lesson, slide_data, total_slides)
    bullets = slide_data.bullets[:4] or []
    card_top = Inches(1.85)
    card_h = Inches(1.18) if len(bullets) <= 3 else Inches(0.95)
    gap = Inches(0.28)
    for idx, b in enumerate(bullets):
        y = card_top + idx * (card_h + gap)
        _add_rect(slide, Inches(0.65), y, Inches(12.03), card_h, fill_color=WHITE, line_color=BORDER, line_pt=0.8, rounded=True)
        # Number badge
        num = _add_rect(slide, Inches(0.92), y + Inches(0.22), Inches(0.68), Inches(0.68), fill_color=NAVY, rounded=True)
        num.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        _set_text(num.text_frame, f"0{idx+1}", size=18, bold=True, color=GOLD, align=PP_ALIGN.CENTER)

        tb = slide.shapes.add_textbox(Inches(1.82), y + Inches(0.18), Inches(10.55), card_h - Inches(0.32))
        tb.text_frame.word_wrap = True
        p1 = tb.text_frame.paragraphs[0]
        r = p1.add_run()
        r.text = b.text
        r.font.size = Pt(17)
        r.font.bold = True
        r.font.color.rgb = TEXT_DARK
        p2 = tb.text_frame.add_paragraph()
        p2.space_before = Pt(4)
        rc = p2.add_run()
        rc.text = f"Source: {b.source_file}, p. {b.page_number}"
        rc.font.size = Pt(10.5)
        rc.font.color.rgb = MAROON

    _add_notes(slide, slide_data, lesson)


def _render_compare_slide(slide, lesson: LessonPayload, slide_data: SlideModel, total_slides: int):
    _add_header_and_footer(slide, lesson, slide_data, total_slides)
    bullets = slide_data.bullets
    mid = max(1, (len(bullets) + 1) // 2)
    left_bullets = bullets[:mid]
    right_bullets = bullets[mid:] or bullets[:1]

    cols = [
        (Inches(0.65), slide_data.compare_left_title or "Key Concept A", NAVY, left_bullets),
        (Inches(6.83), slide_data.compare_right_title or "Key Concept B", MAROON, right_bullets),
    ]
    for x, heading, accent, items in cols:
        _add_rect(slide, x, Inches(1.78), Inches(5.85), Inches(4.85), fill_color=WHITE, line_color=BORDER, line_pt=0.9, rounded=True)
        hdr = _add_rect(slide, x, Inches(1.78), Inches(5.85), Inches(0.72), fill_color=accent, rounded=False)
        hdr.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        _set_text(hdr.text_frame, f"  {heading}", size=17, bold=True, color=WHITE)

        tb = slide.shapes.add_textbox(x + Inches(0.32), Inches(2.7), Inches(5.2), Inches(3.65))
        tf = tb.text_frame
        tf.word_wrap = True
        for i, b in enumerate(items):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.space_before = Pt(12 if i > 0 else 0)
            rb = p.add_run()
            rb.text = f"▪  {b.text}\n"
            rb.font.size = Pt(14.5)
            rb.font.bold = True
            rb.font.color.rgb = TEXT_DARK
            rs = p.add_run()
            rs.text = f"    [{b.source_file}, p. {b.page_number}]"
            rs.font.size = Pt(9.5)
            rs.font.color.rgb = TEXT_MUTED

    _add_notes(slide, slide_data, lesson)


def _render_standard_slide(slide, lesson: LessonPayload, slide_data: SlideModel, total_slides: int):
    _add_header_and_footer(slide, lesson, slide_data, total_slides)
    is_example = slide_data.layout == "worked_example"
    is_summary = slide_data.layout == "summary"

    # Main content card
    box_h = Inches(3.85) if is_summary and slide_data.check_question else Inches(4.85)
    accent = GOLD if is_example else (MAROON if is_summary else NAVY)
    _add_rect(slide, Inches(0.65), Inches(1.78), Inches(12.03), box_h, fill_color=WHITE, line_color=BORDER, line_pt=0.8, rounded=True)
    _add_rect(slide, Inches(0.65), Inches(1.78), Inches(0.14), box_h, fill_color=accent)

    tb = slide.shapes.add_textbox(Inches(1.08), Inches(2.05), Inches(11.2), box_h - Inches(0.42))
    tf = tb.text_frame
    tf.word_wrap = True
    for i, b in enumerate(slide_data.bullets):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_before = Pt(16 if i > 0 else 0)
        p.line_spacing = 1.2
        r_dot = p.add_run()
        r_dot.text = "●  "
        r_dot.font.size = Pt(13)
        r_dot.font.color.rgb = MAROON if i % 2 == 1 else NAVY
        r_txt = p.add_run()
        r_txt.text = b.text
        r_txt.font.size = Pt(17)
        r_txt.font.bold = True if is_example and i == 0 else False
        r_txt.font.color.rgb = TEXT_DARK
        r_src = p.add_run()
        r_src.text = f"\n      Source: {b.source_file}, p. {b.page_number}"
        r_src.font.size = Pt(10)
        r_src.font.color.rgb = TEXT_MUTED

    if is_summary and slide_data.check_question:
        q_box = _add_rect(slide, Inches(0.65), Inches(5.85), Inches(12.03), Inches(0.88), fill_color=GOLD_SOFT, line_color=GOLD, line_pt=1.0, rounded=True)
        q_box.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        _set_text(
            q_box.text_frame,
            f"  QUICK CHECK QUESTION:  {slide_data.check_question}",
            size=14,
            bold=True,
            color=NAVY,
        )

    _add_notes(slide, slide_data, lesson)


def generate_lesson_pptx(lesson: LessonPayload, output_path: Path) -> Path:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    total = len(lesson.slides)

    for s in lesson.slides:
        slide = prs.slides.add_slide(blank)
        if s.layout == "title":
            _render_title_slide(slide, lesson, s, total)
        elif s.layout == "objectives":
            _render_objectives_slide(slide, lesson, s, total)
        elif s.layout == "compare":
            _render_compare_slide(slide, lesson, s, total)
        else:
            _render_standard_slide(slide, lesson, s, total)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(output_path))
    return output_path
