import { jsPDF } from 'jspdf';
import { saveAs } from 'file-saver';
import type { Quiz, Question } from '../types';
import { TYPE_LABELS, DIFFICULTY_LABELS } from '../types';

export interface ExamHeader {
  enabled: boolean;
  institution?: string;
  teacher?: string;
  subject?: string;
  examDate?: string;
  duration?: string;
  includeStudentFields?: boolean; // خانة الاسم واللقب / القسم / العلامة
  variantLabel?: string; // نموذج A / B / C
}

export interface ExportOptions {
  includeAnswers: boolean;
  includeExplanations: boolean;
  includeSource: boolean;
  answersAtEnd: boolean;
  studentVersion: boolean;
  header?: ExamHeader;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function downloadBlob(content: Blob | string, filename: string, type: string) {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  saveAs(blob, filename);
}

function safeName(title: string): string {
  return (
    (title || 'quiz')
      .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'quiz'
  );
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * توليد نسخ امتحانات متعددة (نموذج A / B / C) بترتيب عشوائي للأسئلة والخيارات
 */
export function generateExamVariants(
  quiz: Quiz,
  count: 2 | 3,
): Array<{ label: string; quiz: Quiz }> {
  const labels = ['A', 'B', 'C'].slice(0, count);
  return labels.map((label) => {
    const shuffledQuestions: Question[] = shuffleArray(quiz.questions).map((q) => {
      // لا نخلط خيارات صح/خطأ أو ملء الفراغ
      if (q.type === 'truefalse' || q.type === 'fillblank') {
        return { ...q, options: [...q.options] };
      }
      return { ...q, options: shuffleArray(q.options) };
    });

    return {
      label,
      quiz: {
        ...quiz,
        title: `${quiz.title} — ${quiz.language === 'ar' ? `نموذج ${label}` : quiz.language === 'fr' ? `Sujet ${label}` : `Version ${label}`}`,
        questions: shuffledQuestions,
      },
    };
  });
}

function getCorrectLabel(q: Question): string {
  if (q.type === 'fillblank') {
    return q.options[0]?.text ?? '';
  }
  return q.options
    .filter((o) => o.correct)
    .map((o) => LETTERS[q.options.indexOf(o)])
    .join(', ');
}

function csvEscape(value: string): string {
  const s = (value ?? '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(s: string): string {
  return (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==========================================
// 1. التصدير النصي (TXT)
// ==========================================
export function exportTxt(quiz: Quiz, opts: ExportOptions) {
  const lines: string[] = [];
  const h = opts.header;

  if (h?.enabled) {
    if (h.institution) lines.push(h.institution);
    const meta = [h.subject, h.teacher, h.examDate, h.duration].filter(Boolean).join(' | ');
    if (meta) lines.push(meta);
    if (h.variantLabel) lines.push(`[ ${h.variantLabel} ]`);
    if (h.includeStudentFields) {
      lines.push(
        quiz.language === 'ar'
          ? 'الاسم واللقب: ______________________   القسم: __________   العلامة: ____ / 20'
          : quiz.language === 'fr'
            ? 'Nom & Prénom : ______________________   Classe : ________   Note : ____ / 20'
            : 'Full Name: ______________________   Class: ________   Score: ____ / 20',
      );
    }
    lines.push('------------------------------------------------------------');
  }

  lines.push(quiz.title);
  lines.push('='.repeat(Math.min(60, Math.max(10, quiz.title.length))));
  lines.push('');
  if (quiz.sourceName) lines.push(`Source: ${quiz.sourceName}`);
  lines.push(`Generated: ${new Date(quiz.createdAt).toLocaleString()}`);
  lines.push('');

  quiz.questions.forEach((q, i) => {
    lines.push(`Question ${i + 1}: ${q.text}`);
    lines.push('');

    if (q.type === 'fillblank') {
      if (opts.studentVersion || !opts.includeAnswers || opts.answersAtEnd) {
        lines.push('  Answer: ____________________________');
      } else {
        lines.push(`  Correct answer: ${q.options[0]?.text ?? ''}`);
      }
    } else {
      q.options.forEach((opt, oi) => {
        lines.push(`  ${LETTERS[oi]}. ${opt.text}`);
      });
    }

    lines.push('');

    if (!opts.studentVersion && opts.includeAnswers && !opts.answersAtEnd) {
      if (q.type !== 'fillblank') {
        lines.push(`Correct answer: ${getCorrectLabel(q)}`);
      }
      if (opts.includeExplanations && q.explanation) lines.push(`Explanation: ${q.explanation}`);
      if (opts.includeSource && q.source) lines.push(`Source: ${q.source}`);
      lines.push('');
    }
  });

  if (!opts.studentVersion && opts.includeAnswers && opts.answersAtEnd) {
    lines.push('--- ANSWER KEY ---');
    lines.push('');
    quiz.questions.forEach((q, i) => {
      lines.push(`Q${i + 1}: ${getCorrectLabel(q)}`);
      if (opts.includeExplanations && q.explanation) lines.push(`  Explanation: ${q.explanation}`);
      if (opts.includeSource && q.source) lines.push(`  Source: ${q.source}`);
    });
  }

  downloadBlob('\uFEFF' + lines.join('\n'), `${safeName(quiz.title)}.txt`, 'text/plain;charset=utf-8');
}

// ==========================================
// 2. تصدير JSON
// ==========================================
export function exportJson(quiz: Quiz) {
  const data = {
    title: quiz.title,
    language: quiz.language,
    sourceName: quiz.sourceName,
    createdAt: quiz.createdAt,
    studySummary: quiz.studySummary,
    questions: quiz.questions.map((q) => ({
      text: q.text,
      type: q.type,
      difficulty: q.difficulty,
      options: q.options.map((o) => ({ text: o.text, correct: o.correct })),
      explanation: q.explanation,
      source: q.source,
    })),
  };
  downloadBlob(JSON.stringify(data, null, 2), `${safeName(quiz.title)}.json`, 'application/json');
}

// ==========================================
// 3. تصدير PDF (يدعم العربية بالكامل عبر طباعة A4 منسّقة، أو jsPDF)
// ==========================================
export function exportPrintablePdf(quiz: Quiz, opts: ExportOptions) {
  const isRtl = quiz.language === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const h = opts.header;

  const labels = isRtl
    ? {
        name: 'الاسم واللقب',
        cls: 'القسم / الفوج',
        grade: 'العلامة',
        subject: 'المادة',
        teacher: 'الأستاذ',
        date: 'التاريخ',
        duration: 'المدة',
        q: 'السؤال',
        correct: 'الإجابة الصحيحة',
        exp: 'الشرح',
        key: 'نموذج التصحيح (مفتاح الإجابات)',
        student: 'نسخة الطالب',
        teacherVer: 'نسخة الأستاذ',
      }
    : quiz.language === 'fr'
      ? {
          name: 'Nom & Prénom',
          cls: 'Classe / Groupe',
          grade: 'Note',
          subject: 'Matière',
          teacher: 'Enseignant',
          date: 'Date',
          duration: 'Durée',
          q: 'Question',
          correct: 'Bonne réponse',
          exp: 'Explication',
          key: 'Corrigé (Clé des réponses)',
          student: 'Version Élève',
          teacherVer: 'Version Enseignant',
        }
      : {
          name: 'Full Name',
          cls: 'Class / Section',
          grade: 'Score',
          subject: 'Subject',
          teacher: 'Teacher',
          date: 'Date',
          duration: 'Duration',
          q: 'Question',
          correct: 'Correct Answer',
          exp: 'Explanation',
          key: 'Answer Key',
          student: 'Student Version',
          teacherVer: 'Teacher Version',
        };

  const headerHtml = h?.enabled
    ? `
      <div class="exam-header">
        <div class="header-top">
          <div>
            ${h.institution ? `<div class="inst">${escapeHtml(h.institution)}</div>` : ''}
            <div class="meta-line">
              ${h.subject ? `<span><b>${labels.subject}:</b> ${escapeHtml(h.subject)}</span>` : ''}
              ${h.teacher ? `<span><b>${labels.teacher}:</b> ${escapeHtml(h.teacher)}</span>` : ''}
              ${h.examDate ? `<span><b>${labels.date}:</b> ${escapeHtml(h.examDate)}</span>` : ''}
              ${h.duration ? `<span><b>${labels.duration}:</b> ${escapeHtml(h.duration)}</span>` : ''}
            </div>
          </div>
          ${h.variantLabel ? `<div class="variant-badge">${escapeHtml(h.variantLabel)}</div>` : ''}
        </div>
        ${
          h.includeStudentFields
            ? `<div class="student-fields">
                <div><b>${labels.name}:</b> __________________________</div>
                <div><b>${labels.cls}:</b> ______________</div>
                <div><b>${labels.grade}:</b> _____ / 20</div>
              </div>`
            : ''
        }
      </div>
    `
    : '';

  const questionsHtml = quiz.questions
    .map((q, i) => {
      const showInlineAns = !opts.studentVersion && opts.includeAnswers && !opts.answersAtEnd;

      const optionsHtml =
        q.type === 'fillblank'
          ? showInlineAns
            ? `<div class="ans-inline">✓ ${labels.correct}: ${escapeHtml(q.options[0]?.text ?? '')}</div>`
            : `<div class="blank-line">__________________________________________________</div>`
          : `<div class="options">
              ${q.options
                .map((opt, oi) => {
                  const isRight = showInlineAns && opt.correct;
                  return `<div class="opt ${isRight ? 'opt-correct' : ''}">
                    <span class="opt-letter">${LETTERS[oi]}</span>
                    <span>${escapeHtml(opt.text)}</span>
                    ${isRight ? ' <span class="check">✓</span>' : ''}
                  </div>`;
                })
                .join('')}
            </div>`;

      const inlineExtras = showInlineAns
        ? `
          ${q.type !== 'fillblank' ? `<div class="ans-inline">${labels.correct}: ${escapeHtml(getCorrectLabel(q))}</div>` : ''}
          ${opts.includeExplanations && q.explanation ? `<div class="exp"><b>${labels.exp}:</b> ${escapeHtml(q.explanation)}</div>` : ''}
        `
        : '';

      return `
        <div class="question-block">
          <div class="q-title"><span class="q-num">${i + 1}.</span> ${escapeHtml(q.text)}</div>
          ${optionsHtml}
          ${inlineExtras}
        </div>
      `;
    })
    .join('');

  const answerKeyHtml =
    !opts.studentVersion && opts.includeAnswers && opts.answersAtEnd
      ? `
        <div class="answer-key">
          <h2>${labels.key}</h2>
          <div class="key-grid">
            ${quiz.questions
              .map(
                (q, i) => `
              <div class="key-item">
                <b>${i + 1}:</b> ${escapeHtml(getCorrectLabel(q))}
                ${opts.includeExplanations && q.explanation ? `<div class="key-exp">${escapeHtml(q.explanation)}</div>` : ''}
              </div>`,
              )
              .join('')}
          </div>
        </div>
      `
      : '';

  const html = `<!doctype html>
<html lang="${quiz.language}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(quiz.title)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    color: #0f172a;
    line-height: 1.6;
    margin: 0;
    padding: 20px;
    background: #fff;
  }
  .exam-header {
    border: 2px solid #334155;
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 18px;
  }
  .header-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }
  .inst { font-size: 16px; font-weight: 800; color: #1e293b; margin-bottom: 4px; }
  .meta-line { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: #475569; }
  .variant-badge {
    border: 2px solid #4f46e5;
    color: #4f46e5;
    font-weight: 800;
    font-size: 14px;
    padding: 4px 12px;
    border-radius: 8px;
    white-space: nowrap;
  }
  .student-fields {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 10px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px dashed #94a3b8;
    font-size: 13px;
  }
  .title-block { text-align: center; margin-bottom: 20px; }
  .title-block h1 { margin: 0; font-size: 21px; color: #1e1b4b; }
  .title-sub { font-size: 12px; color: #64748b; margin-top: 4px; }
  .question-block {
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid #e2e8f0;
    page-break-inside: avoid;
  }
  .q-title { font-weight: 700; font-size: 14px; margin-bottom: 8px; }
  .q-num { color: #4f46e5; }
  .options { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
  .opt { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; padding: 4px 6px; border-radius: 6px; }
  .opt-letter {
    width: 20px; height: 20px; border-radius: 50%;
    border: 1px solid #94a3b8; display: inline-flex;
    align-items: center; justify-content: center;
    font-size: 11px; font-weight: 700; flex-shrink: 0;
  }
  .opt-correct { background: #ecfdf5; color: #065f46; font-weight: 700; }
  .check { color: #10b981; font-weight: 800; }
  .blank-line { margin-top: 8px; color: #94a3b8; }
  .ans-inline { margin-top: 6px; font-size: 12px; font-weight: 700; color: #059669; }
  .exp { margin-top: 4px; font-size: 12px; color: #475569; background: #f8fafc; padding: 6px 8px; border-radius: 6px; }
  .answer-key { page-break-before: always; padding-top: 10px; }
  .answer-key h2 { font-size: 18px; color: #4f46e5; border-bottom: 2px solid #4f46e5; padding-bottom: 6px; }
  .key-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; margin-top: 12px; font-size: 13px; }
  .key-item { padding: 6px 8px; border: 1px solid #e2e8f0; border-radius: 6px; page-break-inside: avoid; }
  .key-exp { font-size: 11px; color: #64748b; margin-top: 3px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  ${headerHtml}
  <div class="title-block">
    <h1>${escapeHtml(quiz.title)}</h1>
    <div class="title-sub">${quiz.questions.length} ${labels.q} · ${opts.studentVersion ? labels.student : labels.teacherVer}</div>
  </div>
  ${questionsHtml}
  ${answerKeyHtml}
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    // Fallback إذا منع المتصفح النوافذ المنبثقة
    downloadBlob('\uFEFF' + html, `${safeName(quiz.title)}.html`, 'text/html;charset=utf-8');
  }
}

export function exportPdf(quiz: Quiz, opts: ExportOptions) {
  // إذا كانت اللغة عربية أو توجد ترويسة مخصصة، نستخدم نافذة الطباعة A4 (تضمن ظهور العربية بشكل مثالي 100%)
  if (quiz.language === 'ar' || opts.header?.enabled) {
    exportPrintablePdf(quiz, opts);
    return;
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (h: number) => {
    if (y + h > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeText = (
    text: string,
    fontSize: number,
    bold: boolean,
    color: [number, number, number] = [15, 23, 42],
    gapAfter = 4,
  ) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentW) as string[];
    for (const ln of lines) {
      ensureSpace(fontSize + 4);
      doc.text(ln, margin, y);
      y += fontSize + 4;
    }
    y += gapAfter;
  };

  writeText(quiz.title, 20, true, [79, 70, 229], 6);
  writeText(
    `${quiz.questions.length} questions · ${opts.studentVersion ? 'Student Version' : 'Teacher Version'}`,
    10,
    false,
    [100, 116, 139],
    14,
  );

  quiz.questions.forEach((q, i) => {
    ensureSpace(40);
    writeText(`${i + 1}. ${q.text}`, 12, true, [15, 23, 42], 6);

    const showInline = !opts.studentVersion && opts.includeAnswers && !opts.answersAtEnd;
    if (q.type === 'fillblank') {
      writeText(
        showInline ? `Correct: ${q.options[0]?.text ?? ''}` : 'Answer: ________________________',
        11,
        false,
        showInline ? [16, 185, 129] : [100, 116, 139],
        4,
      );
    } else {
      q.options.forEach((opt, oi) => {
        const mark = showInline && opt.correct ? '✓ ' : '   ';
        writeText(
          `${mark}${LETTERS[oi]}. ${opt.text}`,
          11,
          false,
          showInline && opt.correct ? [16, 185, 129] : [51, 65, 85],
          2,
        );
      });
    }

    if (showInline) {
      if (q.type !== 'fillblank') {
        writeText(`Correct: ${getCorrectLabel(q)}`, 10, true, [16, 185, 129], 2);
      }
      if (opts.includeExplanations && q.explanation) {
        writeText(`Explanation: ${q.explanation}`, 10, false, [71, 85, 105], 2);
      }
    }
    y += 6;
  });

  if (!opts.studentVersion && opts.includeAnswers && opts.answersAtEnd) {
    doc.addPage();
    y = margin;
    writeText('Answer Key', 16, true, [79, 70, 229], 10);
    quiz.questions.forEach((q, i) => {
      writeText(`Q${i + 1}: ${getCorrectLabel(q)}`, 11, true, [16, 185, 129], 2);
      if (opts.includeExplanations && q.explanation) {
        writeText(`   ${q.explanation}`, 10, false, [71, 85, 105], 4);
      }
    });
  }

  doc.save(`${safeName(quiz.title)}.pdf`);
}

// ==========================================
// 4. تصدير Word (.docx) مع الترويسة وإصلاح التكرار وملء الفراغ
// ==========================================
export function exportDocx(quiz: Quiz, opts: ExportOptions) {
  const esc = (s: string) =>
    (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const isRtl = quiz.language === 'ar';
  const bidi = isRtl ? '<w:bidi/><w:jc w:val="right"/>' : '';

  const para = (text: string, bold = false, size = 22, color = '1E293B') =>
    `<w:p><w:pPr>${bidi}<w:rPr><w:b w:val="${bold ? '1' : '0'}"/><w:sz w:val="${size}"/><w:color w:val="${color}"/></w:rPr></w:pPr><w:r><w:rPr><w:b w:val="${bold ? '1' : '0'}"/><w:sz w:val="${size}"/><w:color w:val="${color}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;

  const body: string[] = [];
  const h = opts.header;

  if (h?.enabled) {
    if (h.institution) body.push(para(h.institution, true, 26, '1E293B'));
    const meta = [h.subject, h.teacher, h.examDate, h.duration].filter(Boolean).join('  |  ');
    if (meta) body.push(para(meta, false, 20, '475569'));
    if (h.variantLabel) body.push(para(`[ ${h.variantLabel} ]`, true, 22, '4F46E5'));
    if (h.includeStudentFields) {
      body.push(
        para(
          isRtl
            ? 'الاسم واللقب: ______________________   القسم: __________   العلامة: ____ / 20'
            : quiz.language === 'fr'
              ? 'Nom & Prénom : ______________________   Classe : ________   Note : ____ / 20'
              : 'Full Name: ______________________   Class: ________   Score: ____ / 20',
          false,
          20,
          '334155',
        ),
      );
    }
    body.push(para('________________________________________________________________', false, 16, 'CBD5E1'));
  }

  body.push(para(quiz.title, true, 32, '4F46E5'));
  if (quiz.sourceName) body.push(para(`Source: ${quiz.sourceName}`, false, 18, '64748B'));
  body.push(para('', false, 10));

  const showInline = !opts.studentVersion && opts.includeAnswers && !opts.answersAtEnd;

  quiz.questions.forEach((q, i) => {
    body.push(para(`${i + 1}. ${q.text}`, true, 22));
    if (q.type === 'fillblank') {
      body.push(
        para(
          showInline ? `✓ ${q.options[0]?.text ?? ''}` : '______________________________',
          false,
          20,
          showInline ? '10B981' : '64748B',
        ),
      );
    } else {
      q.options.forEach((opt, oi) => {
        const mark = showInline && opt.correct ? ' [✓] ' : '';
        body.push(
          para(
            `${LETTERS[oi]}. ${mark}${opt.text}`,
            showInline && opt.correct,
            20,
            showInline && opt.correct ? '10B981' : '334155',
          ),
        );
      });
    }

    if (showInline) {
      if (q.type !== 'fillblank') {
        body.push(para(`Correct: ${getCorrectLabel(q)}`, true, 18, '10B981'));
      }
      if (opts.includeExplanations && q.explanation) {
        body.push(para(`Explanation: ${q.explanation}`, false, 18, '475569'));
      }
    }
    body.push(para('', false, 10));
  });

  if (!opts.studentVersion && opts.includeAnswers && opts.answersAtEnd) {
    body.push(para(isRtl ? 'نموذج التصحيح' : 'Answer Key', true, 26, '4F46E5'));
    quiz.questions.forEach((q, i) => {
      body.push(para(`Q${i + 1}: ${getCorrectLabel(q)}`, true, 18, '10B981'));
      if (opts.includeExplanations && q.explanation) {
        body.push(para(`   ${q.explanation}`, false, 18, '475569'));
      }
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:body></w:document>`;

  downloadBlob(
    xml,
    `${safeName(quiz.title)}.docx`,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
}

// ==========================================
// 5. تصدير مباشر إلى Kahoot (CSV)
// ==========================================
export function exportKahootCsv(quiz: Quiz) {
  const header = ['Question', 'Answer 1', 'Answer 2', 'Answer 3', 'Answer 4', 'Time limit (sec)', 'Correct answer(s)'];
  const rows = [header.join(',')];

  for (const q of quiz.questions) {
    if (q.type === 'fillblank') continue;
    const opts = q.options.slice(0, 4);
    const correctIndices = opts
      .map((o, idx) => (o.correct ? idx + 1 : null))
      .filter((n): n is number => n !== null);
    if (correctIndices.length === 0) continue;

    rows.push(
      [
        csvEscape(q.text.slice(0, 120)),
        csvEscape(opts[0]?.text.slice(0, 75) ?? ''),
        csvEscape(opts[1]?.text.slice(0, 75) ?? ''),
        csvEscape(opts[2]?.text.slice(0, 75) ?? ''),
        csvEscape(opts[3]?.text.slice(0, 75) ?? ''),
        '20',
        csvEscape(correctIndices.join(',')),
      ].join(','),
    );
  }

  downloadBlob('\uFEFF' + rows.join('\n'), `${safeName(quiz.title)}_kahoot.csv`, 'text/csv;charset=utf-8');
}

// ==========================================
// 6. تصدير مباشر إلى Quizizz (CSV)
// ==========================================
export function exportQuizizzCsv(quiz: Quiz) {
  const header = [
    'Question Text',
    'Question Type',
    'Option 1',
    'Option 2',
    'Option 3',
    'Option 4',
    'Option 5',
    'Correct Answer',
    'Time in seconds',
  ];
  const rows = [header.join(',')];

  for (const q of quiz.questions) {
    const qType =
      q.type === 'multiselect'
        ? 'Checkbox'
        : q.type === 'fillblank'
          ? 'Fill-in-the-Blank'
          : 'Multiple Choice';

    const opts = q.options.slice(0, 5);
    const correctIndices =
      q.type === 'fillblank'
        ? ['1']
        : opts
            .map((o, idx) => (o.correct ? String(idx + 1) : null))
            .filter((n): n is string => n !== null);

    rows.push(
      [
        csvEscape(q.text),
        csvEscape(qType),
        csvEscape(opts[0]?.text ?? ''),
        csvEscape(opts[1]?.text ?? ''),
        csvEscape(opts[2]?.text ?? ''),
        csvEscape(opts[3]?.text ?? ''),
        csvEscape(opts[4]?.text ?? ''),
        csvEscape(correctIndices.join(',')),
        '30',
      ].join(','),
    );
  }

  downloadBlob('\uFEFF' + rows.join('\n'), `${safeName(quiz.title)}_quizizz.csv`, 'text/csv;charset=utf-8');
}

// ==========================================
// 7. تصدير مباشر إلى Anki (بطاقات CSV)
// ==========================================
export function exportAnkiCsv(quiz: Quiz) {
  const rows: string[] = [];
  for (const q of quiz.questions) {
    const correctTexts = q.options.filter((o) => o.correct).map((o) => o.text);
    const answerSide =
      (correctTexts.length > 0 ? correctTexts.join(' | ') : q.options[0]?.text ?? '') +
      (q.explanation ? ` — ${q.explanation}` : '');
    rows.push(`${csvEscape(q.text)},${csvEscape(answerSide)}`);
  }
  downloadBlob('\uFEFF' + rows.join('\n'), `${safeName(quiz.title)}_anki.csv`, 'text/csv;charset=utf-8');
}

// ==========================================
// 8. تصدير إلى Google Forms (Apps Script جاهز للتشغيل)
// ==========================================
export function exportGoogleFormsScript(quiz: Quiz) {
  const serialized = JSON.stringify(
    quiz.questions.map((q) => ({
      text: q.text,
      type: q.type,
      options: q.options.map((o) => ({ text: o.text, correct: o.correct })),
      explanation: q.explanation ?? '',
    })),
    null,
    2,
  );

  const script = `// 1. Open https://script.google.com -> New Project
// 2. Paste this code and click "Run" (createQuizForgeForm)
// 3. Open the Google Form URL printed in the Execution Log

function createQuizForgeForm() {
  var form = FormApp.create(${JSON.stringify(quiz.title)});
  form.setIsQuiz(true);
  var questions = ${serialized};

  questions.forEach(function(q) {
    if (q.type === 'fillblank') {
      var item = form.addTextItem().setTitle(q.text);
      item.setPoints(1);
    } else if (q.type === 'multiselect') {
      var cb = form.addCheckboxItem().setTitle(q.text).setPoints(1);
      cb.setChoices(q.options.map(function(o) { return cb.createChoice(o.text, o.correct); }));
    } else {
      var mc = form.addMultipleChoiceItem().setTitle(q.text).setPoints(1);
      mc.setChoices(q.options.map(function(o) { return mc.createChoice(o.text, o.correct); }));
    }
  });

  Logger.log('Form Edit URL: ' + form.getEditUrl());
  Logger.log('Student Live URL: ' + form.getPublishedUrl());
}
`;

  downloadBlob(script, `${safeName(quiz.title)}_google_forms.gs.txt`, 'text/plain;charset=utf-8');
}

export { TYPE_LABELS, DIFFICULTY_LABELS };