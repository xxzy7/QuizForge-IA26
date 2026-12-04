import { useState } from 'react';
import {
  X, Download, FileText, FileType2, FileCode2, Shuffle,
  CheckCircle2, Layers, Sparkles, GraduationCap, Share2, Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  exportTxt,
  exportPdf,
  exportPrintablePdf,
  exportJson,
  exportDocx,
  exportKahootCsv,
  exportQuizizzCsv,
  exportAnkiCsv,
  exportGoogleFormsScript,
  generateExamVariants,
  type ExamHeader,
  type ExportOptions,
} from '../lib/export';
import type { Language, Quiz } from '../types';

interface Props {
  quiz: Quiz;
  onClose: () => void;
}

type ModalTab = 'standard' | 'variants' | 'platforms';
type StandardFormat = 'pdf' | 'docx' | 'txt' | 'json';

const uiText: Record<
  Language,
  {
    tabStandard: string;
    tabVariants: string;
    tabPlatforms: string;
    answersAtEnd: string;
    headerToggle: string;
    headerHint: string;
    institution: string;
    institutionPh: string;
    teacher: string;
    teacherPh: string;
    subject: string;
    subjectPh: string;
    date: string;
    duration: string;
    durationPh: string;
    studentBox: string;
    variantsTitle: string;
    variantsDesc: string;
    twoModels: string;
    threeModels: string;
    variantFormat: string;
    generateBtn: string;
    reshuffleBtn: string;
    studentCopy: string;
    answerKey: string;
    modelWord: string;
    platformsTitle: string;
    platformsDesc: string;
    kahootDesc: string;
    quizizzDesc: string;
    ankiDesc: string;
    gformsDesc: string;
    exportBtn: string;
    downloaded: string;
    unlockPro: string;
  }
> = {
  en: {
    tabStandard: 'PDF / Word / TXT',
    tabVariants: 'Models A / B / C',
    tabPlatforms: 'Kahoot / Forms / Anki',
    answersAtEnd: 'Put answer key on a separate page at the end',
    headerToggle: 'Add Custom Exam Header (School, Teacher, Student Box)',
    headerHint: 'Prints a formal exam header at the top of PDF, Word, and TXT files.',
    institution: 'Institution / School',
    institutionPh: 'e.g., University of Guelma',
    teacher: 'Teacher Name',
    teacherPh: 'e.g., Prof. Ahmed',
    subject: 'Subject / Module',
    subjectPh: 'e.g., Algorithms & Data Structures',
    date: 'Exam Date',
    duration: 'Duration',
    durationPh: 'e.g., 1h 30min',
    studentBox: 'Include Student Info Box (Full Name / Class / Score)',
    variantsTitle: 'Multi-Version Exam Generator (Anti-Cheating)',
    variantsDesc: 'Creates 2 or 3 shuffled versions of this quiz (questions + options) with an independent answer key for each model.',
    twoModels: '2 Models (A & B)',
    threeModels: '3 Models (A, B & C)',
    variantFormat: 'Export Format',
    generateBtn: 'Generate Shuffled Models',
    reshuffleBtn: 'Reshuffle Models',
    studentCopy: 'Student Exam',
    answerKey: 'Answer Key',
    modelWord: 'Model',
    platformsTitle: 'Export Directly to External Platforms',
    platformsDesc: 'Ready-to-import templates formatted for your favorite classroom and study tools.',
    kahootDesc: 'Spreadsheet CSV ready to upload directly into Kahoot! quiz creator.',
    quizizzDesc: 'CSV template formatted for instant import into Quizizz.',
    ankiDesc: 'Front/Back flashcard CSV ready to import into Anki desktop or mobile.',
    gformsDesc: 'Google Apps Script — paste in script.google.com and click Run to build a graded Google Form.',
    exportBtn: 'Download',
    downloaded: 'Downloaded!',
    unlockPro: 'Upgrade to Max to Unlock',
  },
  fr: {
    tabStandard: 'PDF / Word / TXT',
    tabVariants: 'Sujets A / B / C',
    tabPlatforms: 'Kahoot / Forms / Anki',
    answersAtEnd: 'Placer le corrigé sur une page séparée à la fin',
    headerToggle: 'Ajouter une en-tête d’examen personnalisée',
    headerHint: 'Ajoute l’établissement, l’enseignant et le cadre élève en haut du PDF ou Word.',
    institution: 'Établissement / Université',
    institutionPh: 'ex. Université de Guelma',
    teacher: 'Enseignant',
    teacherPh: 'ex. Prof. Ahmed',
    subject: 'Matière / Module',
    subjectPh: 'ex. Algorithmique',
    date: 'Date',
    duration: 'Durée',
    durationPh: 'ex. 1h 30',
    studentBox: 'Inclure le cadre élève (Nom & Prénom / Classe / Note)',
    variantsTitle: 'Générateur de sujets multiples (Anti-triche)',
    variantsDesc: 'Crée 2 ou 3 versions mélangées (questions + choix) avec un corrigé indépendant pour chaque sujet.',
    twoModels: '2 Sujets (A & B)',
    threeModels: '3 Sujets (A, B & C)',
    variantFormat: 'Format d’export',
    generateBtn: 'Générer les sujets',
    reshuffleBtn: 'Remélanger',
    studentCopy: 'Sujet Élève',
    answerKey: 'Corrigé',
    modelWord: 'Sujet',
    platformsTitle: 'Exporter vers d’autres plateformes',
    platformsDesc: 'Modèles prêts à importer dans vos outils pédagogiques préférés.',
    kahootDesc: 'Fichier CSV prêt à être importé directement dans Kahoot!.',
    quizizzDesc: 'Modèle CSV formaté pour un import instantané dans Quizizz.',
    ankiDesc: 'Cartes Recto/Verso CSV prêtes pour Anki.',
    gformsDesc: 'Script Google Apps — collez sur script.google.com et cliquez Exécuter pour créer le Google Form.',
    exportBtn: 'Télécharger',
    downloaded: 'Téléchargé !',
    unlockPro: 'Passer à Max pour débloquer',
  },
  ar: {
    tabStandard: 'PDF / Word / نص',
    tabVariants: 'نماذج A / B / C',
    tabPlatforms: 'Kahoot / Forms / Anki',
    answersAtEnd: 'وضع نموذج التصحيح في صفحة مستقلة بنهاية الملف',
    headerToggle: 'تضمين ترويسة الامتحان الرسمية (المؤسسة، الأستاذ، خانة الطالب)',
    headerHint: 'تضيف ترويسة احترافية جاهزة للطباعة في أعلى ملفات PDF و Word.',
    institution: 'اسم المؤسسة / الجامعة',
    institutionPh: 'مثال: جامعة 8 ماي 1945 قالمة',
    teacher: 'اسم الأستاذ',
    teacherPh: 'مثال: أ. أحمد',
    subject: 'المادة / المقياس',
    subjectPh: 'مثال: الخوارزميات وبنى المعطيات',
    date: 'التاريخ',
    duration: 'المدة',
    durationPh: 'مثال: ساعة ونصف',
    studentBox: 'إضافة خانة (الاسم واللقب / القسم / العلامة)',
    variantsTitle: 'مولّد نماذج الامتحانات المتعددة (لمنع الغش)',
    variantsDesc: 'يُنشئ نسختين أو ثلاث نسخ من نفس الاختبار بترتيب عشوائي للأسئلة والخيارات، مع نموذج تصحيح مستقل لكل نسخة.',
    twoModels: 'نموذجان (A و B)',
    threeModels: '3 نماذج (A و B و C)',
    variantFormat: 'صيغة التنزيل',
    generateBtn: 'توليد النماذج العشوائية',
    reshuffleBtn: 'إعادة الخلط',
    studentCopy: 'ورقة الطالب',
    answerKey: 'نموذج التصحيح',
    modelWord: 'نموذج',
    platformsTitle: 'التصدير المباشر لمنصات التعليم الأخرى',
    platformsDesc: 'قوالب جاهزة للاستيراد الفوري دون إعادة كتابة الأسئلة.',
    kahootDesc: 'ملف CSV جاهز للرفع المباشر داخل منصة Kahoot!.',
    quizizzDesc: 'قالب CSV منسّق للاستيراد الفوري في Quizizz.',
    ankiDesc: 'بطاقات مراجعة (سؤال / جواب) جاهزة للاستيراد في تطبيق Anki.',
    gformsDesc: 'كود Google Apps Script — الصقه في script.google.com واضغط تشغيل لإنشاء نموذج Google Forms مصحّح تلقائياً.',
    exportBtn: 'تنزيل',
    downloaded: 'تم التنزيل!',
    unlockPro: 'الترقية إلى Max لفتح الميزة',
  },
};

export function ExportModal({ quiz, onClose }: Props) {
  const { t, lang, openPricingModal } = useApp();
  const { tier } = useAuth();
  const isPro = tier === 'pro';
  const u = uiText[lang] ?? uiText.en;

  const [activeTab, setActiveTab] = useState<ModalTab>('standard');
  const [format, setFormat] = useState<StandardFormat>('pdf');
  const [studentVersion, setStudentVersion] = useState(true);
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [answersAtEnd, setAnswersAtEnd] = useState(true);
  const [includeExplanations, setIncludeExplanations] = useState(true);
  const [includeSource, setIncludeSource] = useState(false);

  const [header, setHeader] = useState<ExamHeader>({
    enabled: false,
    institution: '',
    teacher: '',
    subject: '',
    examDate: new Date().toISOString().slice(0, 10),
    duration: '',
    includeStudentFields: true,
  });

  const [variantCount, setVariantCount] = useState<2 | 3>(2);
  const [variantFormat, setVariantFormat] = useState<'pdf' | 'docx' | 'txt'>('pdf');
  const [variants, setVariants] = useState<Array<{ label: string; quiz: Quiz }>>([]);
  const [flashPlatform, setFlashPlatform] = useState<string | null>(null);

  const promptProUpgrade = () => {
    onClose();
    openPricingModal();
  };

  const buildOpts = (override?: Partial<ExportOptions>, variantLabel?: string): ExportOptions => ({
    studentVersion,
    includeAnswers,
    answersAtEnd,
    includeExplanations,
    includeSource,
    header:
      isPro && (header.enabled || variantLabel)
        ? {
            ...header,
            enabled: true,
            ...(variantLabel ? { variantLabel } : {}),
          }
        : undefined,
    ...override,
  });

  const handleStandardDownload = () => {
    const opts = buildOpts();
    if (format === 'pdf') exportPdf(quiz, opts);
    else if (format === 'docx') exportDocx(quiz, opts);
    else if (format === 'txt') exportTxt(quiz, opts);
    else exportJson(quiz);
  };

  const handleGenerateVariants = () => {
    if (!isPro) {
      promptProUpgrade();
      return;
    }
    setVariants(generateExamVariants(quiz, variantCount));
  };

  const downloadVariant = (item: { label: string; quiz: Quiz }, isAnswerKey: boolean) => {
    if (!isPro) {
      promptProUpgrade();
      return;
    }
    const variantBadge = `${u.modelWord} ${item.label}`;
    const opts = buildOpts(
      isAnswerKey
        ? { studentVersion: false, includeAnswers: true, answersAtEnd: false }
        : { studentVersion: true, includeAnswers: false },
      variantBadge,
    );

    if (variantFormat === 'pdf') {
      exportPrintablePdf(item.quiz, opts);
    } else if (variantFormat === 'docx') {
      exportDocx(item.quiz, opts);
    } else {
      exportTxt(item.quiz, opts);
    }
  };

  const triggerPlatformExport = (id: string, fn: () => void) => {
    if (!isPro) {
      promptProUpgrade();
      return;
    }
    fn();
    setFlashPlatform(id);
    setTimeout(() => setFlashPlatform(null), 1800);
  };

  const headerChecked = isPro && header.enabled;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {t.export.title}
            </h2>
            <p className="text-xs text-slate-500 truncate">{quiz.title}</p>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 !p-0 shrink-0">
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-5 pt-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            {(
              [
                ['standard', u.tabStandard, FileText, false],
                ['variants', u.tabVariants, Shuffle, !isPro],
                ['platforms', u.tabPlatforms, Share2, !isPro],
              ] as const
            ).map(([id, label, Icon, locked]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === id
                    ? 'bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-soft'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon size={14} className="shrink-0" />
                <span className="truncate">{label}</span>
                {locked && <Lock size={11} className="text-primary-500 dark:text-violet-400 shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {/* TAB 1: STANDARD EXPORT + EXAM HEADER */}
          {activeTab === 'standard' && (
            <>
              <div>
                <label className="label text-xs">{t.export.chooseFormat}</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['pdf', t.export.pdf, FileType2],
                      ['docx', t.export.docx, FileText],
                      ['txt', t.export.txt, FileCode2],
                      ['json', t.export.json, Layers],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFormat(id)}
                      className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 text-xs font-bold transition-all ${
                        format === id
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon size={18} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {format !== 'json' && (
                <>
                  {/* Student vs Teacher */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStudentVersion(true)}
                      className={`py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition-all ${
                        studentVersion
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.export.studentVersion}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentVersion(false)}
                      className={`py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition-all ${
                        !studentVersion
                          ? 'border-success-500 bg-success-500/10 text-success-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.export.teacherVersion}
                    </button>
                  </div>

                  {!studentVersion && (
                    <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeAnswers}
                          onChange={(e) => setIncludeAnswers(e.target.checked)}
                          className="rounded border-slate-300 text-primary-600"
                        />
                        {t.export.includeAnswers}
                      </label>
                      {includeAnswers && (
                        <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={answersAtEnd}
                            onChange={(e) => setAnswersAtEnd(e.target.checked)}
                            className="rounded border-slate-300 text-primary-600"
                          />
                          {u.answersAtEnd}
                        </label>
                      )}
                      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeExplanations}
                          onChange={(e) => setIncludeExplanations(e.target.checked)}
                          className="rounded border-slate-300 text-primary-600"
                        />
                        {t.export.includeExplanations}
                      </label>
                      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeSource}
                          onChange={(e) => setIncludeSource(e.target.checked)}
                          className="rounded border-slate-300 text-primary-600"
                        />
                        {t.export.includeSource}
                      </label>
                    </div>
                  )}

                  {/* Custom Exam Header Section (Primary / Violet Brand Identity) */}
                  <div
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      headerChecked
                        ? 'border-primary-500 bg-primary-50/75 shadow-sm dark:border-violet-500/60 dark:bg-primary-950/30'
                        : 'border-primary-200/80 bg-gradient-to-r from-primary-50/60 via-white to-violet-50/60 hover:border-primary-400/70 dark:border-violet-500/25 dark:from-primary-950/25 dark:via-slate-900 dark:to-violet-950/25'
                    }`}
                  >
                    <label
                      className="flex items-start gap-3 cursor-pointer"
                      onClick={(e) => {
                        if (!isPro) {
                          e.preventDefault();
                          promptProUpgrade();
                        }
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={headerChecked}
                        onChange={(e) => {
                          if (!isPro) {
                            promptProUpgrade();
                            return;
                          }
                          setHeader({ ...header, enabled: e.target.checked });
                        }}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-700"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                          <GraduationCap size={16} className="text-primary-600 dark:text-violet-400 shrink-0" />
                          <span>{u.headerToggle}</span>
                          {!isPro && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                              <Lock size={10} className="text-amber-300" />
                              MAX
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {u.headerHint}
                        </p>
                      </div>
                    </label>

                    {headerChecked && (
                      <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-primary-200/60 dark:border-violet-500/20 animate-fade-in">
                        <div>
                          <label className="label text-[11px]">{u.institution}</label>
                          <input
                            value={header.institution ?? ''}
                            onChange={(e) => setHeader({ ...header, institution: e.target.value })}
                            placeholder={u.institutionPh}
                            className="input h-9 text-xs"
                          />
                        </div>
                        <div>
                          <label className="label text-[11px]">{u.teacher}</label>
                          <input
                            value={header.teacher ?? ''}
                            onChange={(e) => setHeader({ ...header, teacher: e.target.value })}
                            placeholder={u.teacherPh}
                            className="input h-9 text-xs"
                          />
                        </div>
                        <div>
                          <label className="label text-[11px]">{u.subject}</label>
                          <input
                            value={header.subject ?? ''}
                            onChange={(e) => setHeader({ ...header, subject: e.target.value })}
                            placeholder={u.subjectPh}
                            className="input h-9 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="label text-[11px]">{u.date}</label>
                            <input
                              type="date"
                              value={header.examDate ?? ''}
                              onChange={(e) => setHeader({ ...header, examDate: e.target.value })}
                              className="input h-9 text-xs"
                            />
                          </div>
                          <div>
                            <label className="label text-[11px]">{u.duration}</label>
                            <input
                              value={header.duration ?? ''}
                              onChange={(e) => setHeader({ ...header, duration: e.target.value })}
                              placeholder={u.durationPh}
                              className="input h-9 text-xs"
                            />
                          </div>
                        </div>
                        <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={Boolean(header.includeStudentFields)}
                            onChange={(e) =>
                              setHeader({ ...header, includeStudentFields: e.target.checked })
                            }
                            className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                          />
                          {u.studentBox}
                        </label>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button onClick={onClose} className="btn-secondary h-10 px-4 text-sm">
                  {t.export.cancel}
                </button>
                <button onClick={handleStandardDownload} className="btn-primary h-10 px-6 text-sm">
                  <Download size={16} /> {t.export.download}
                </button>
              </div>
            </>
          )}

          {/* TAB 2: MULTI-VERSION EXAM GENERATOR (A / B / C) */}
          {activeTab === 'variants' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-primary-50/70 via-white to-violet-50/70 dark:from-primary-950/30 dark:via-slate-900 dark:to-violet-950/30 border border-primary-200/70 dark:border-violet-500/25">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white flex-wrap">
                  <Shuffle size={16} className="text-primary-600 dark:text-violet-400" />
                  <span>{u.variantsTitle}</span>
                  {!isPro && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                      <Lock size={10} className="text-amber-300" />
                      MAX
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {u.variantsDesc}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">{u.tabVariants}</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVariantCount(2)}
                      className={`py-2 px-3 rounded-xl border-2 text-xs font-bold transition-all ${
                        variantCount === 2
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {u.twoModels}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVariantCount(3)}
                      className={`py-2 px-3 rounded-xl border-2 text-xs font-bold transition-all ${
                        variantCount === 3
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {u.threeModels}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label text-xs">{u.variantFormat}</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['pdf', 'docx', 'txt'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setVariantFormat(fmt)}
                        className={`py-2 px-2 rounded-xl border-2 text-xs font-bold uppercase transition-all ${
                          variantFormat === fmt
                            ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateVariants}
                className="btn-primary w-full h-11 text-sm"
              >
                {!isPro ? (
                  <>
                    <Lock size={15} /> {u.unlockPro}
                  </>
                ) : (
                  <>
                    <Shuffle size={16} /> {variants.length > 0 ? u.reshuffleBtn : u.generateBtn}
                  </>
                )}
              </button>

              {isPro && variants.length > 0 && (
                <div className="space-y-2.5 pt-2 animate-fade-up">
                  {variants.map((item) => (
                    <div
                      key={item.label}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-primary-600 text-white grid place-items-center font-extrabold text-sm shrink-0">
                          {item.label}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {u.modelWord} {item.label}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.quiz.questions.length} {t.editor.questionNum}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          onClick={() => downloadVariant(item, false)}
                          className="btn-secondary h-9 px-3 text-xs"
                        >
                          <Download size={13} /> {u.studentCopy}
                        </button>
                        <button
                          onClick={() => downloadVariant(item, true)}
                          className="btn-primary h-9 px-3 text-xs bg-success-500 hover:bg-success-600"
                        >
                          <CheckCircle2 size={13} /> {u.answerKey}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EXTERNAL PLATFORMS */}
          {activeTab === 'platforms' && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white flex-wrap">
                  <Sparkles size={16} className="text-violet-600 dark:text-violet-400" />
                  <span>{u.platformsTitle}</span>
                  {!isPro && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                      <Lock size={10} className="text-amber-300" />
                      MAX
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{u.platformsDesc}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'kahoot',
                    name: 'Kahoot! (CSV)',
                    desc: u.kahootDesc,
                    color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/50',
                    action: () => exportKahootCsv(quiz),
                  },
                  {
                    id: 'quizizz',
                    name: 'Quizizz (CSV)',
                    desc: u.quizizzDesc,
                    color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-800/50',
                    action: () => exportQuizizzCsv(quiz),
                  },
                  {
                    id: 'anki',
                    name: 'Anki Flashcards (CSV)',
                    desc: u.ankiDesc,
                    color: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50',
                    action: () => exportAnkiCsv(quiz),
                  },
                  {
                    id: 'gforms',
                    name: 'Google Forms (Script)',
                    desc: u.gformsDesc,
                    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50',
                    action: () => exportGoogleFormsScript(quiz),
                  },
                ].map((plat) => (
                  <div
                    key={plat.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg border ${plat.color}`}>
                        {plat.name}
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                        {plat.desc}
                      </p>
                    </div>
                    <button
                      onClick={() => triggerPlatformExport(plat.id, plat.action)}
                      className="btn-secondary w-full h-9 text-xs justify-center"
                    >
                      {!isPro ? (
                        <>
                          <Lock size={13} className="text-primary-500 dark:text-violet-400" /> MAX
                        </>
                      ) : flashPlatform === plat.id ? (
                        <>
                          <CheckCircle2 size={14} className="text-success-500" /> {u.downloaded}
                        </>
                      ) : (
                        <>
                          <Download size={14} /> {u.exportBtn}
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}