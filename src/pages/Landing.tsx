import { useState } from 'react';
import {
  Sparkles, FileText, Brain, Download,
  ArrowRight, ChevronDown, CheckCircle2, FileStack, FileOutput,
  Upload, Settings2, Wand2, ShieldAlert, Cpu, Eye,
  GraduationCap, Crown, Layers, Check, TrendingUp, Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo, ThemeToggle, LangToggle } from '../components/Brand';
import type { Language } from '../types';

interface LandingProps {
  onGetStarted: () => void;
}

const detailedLandingContent: Record<
  Language,
  {
    navFeatures: string;
    navModels: string;
    navHow: string;
    navPlans: string;
    navFaq: string;
    heroBadge: string;
    heroHeadline: string;
    heroSubheadline: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    stats: Array<{ value: string; label: string }>;
    featuresTitle: string;
    featuresSubtitle: string;
    features: Array<{ title: string; desc: string; badge?: string }>;
    modelsTitle: string;
    modelsSubtitle: string;
    models: Array<{
      name: string;
      arch: string;
      desc: string;
      metric: string;
    }>;
    formatsTitle: string;
    formatsSubtitle: string;
    workflowTitle: string;
    workflowSubtitle: string;
    steps: Array<{ title: string; desc: string }>;
    plansTitle: string;
    plansSubtitle: string;
    plans: Array<{
      name: string;
      price: string;
      sub: string;
      highlight?: boolean;
      badge?: string;
      items: string[];
      cta: string;
    }>;
    faqTitle: string;
    faqSubtitle: string;
    faqs: Array<{ q: string; a: string }>;
    ctaTitle: string;
    ctaSub: string;
    footerNote: string;
  }
> = {
  ar: {
    navFeatures: 'الميزات',
    navModels: 'محركات الذكاء',
    navHow: 'كيف يعمل',
    navPlans: 'الباقات',
    navFaq: 'الأسئلة الشائعة',
    heroBadge: 'منصة اختبارات وتقييم أكاديمي مدعومة بالـ AI و ML',
    heroHeadline: 'حوّل أي درس أو صورة أو PDF إلى اختبار ذكي متكامل.',
    heroSubheadline:
      'منصة متكاملة مدعومة بـ 5 محركات ذكاء اصطناعي وتعلم آلة مستقلة: مطابقة دروسك وتمارينك لتوليد موضوع الامتحان المتوقع بالتصحيح، التنبؤ بعلاماتك (/20) مع مجال الثقة، موازنة مستويات بلوم الستة، وغرف صف مباشرة بنظام كشف غش سلوكي.',
    heroPrimaryCta: 'أنشئ اختبارك الأول',
    heroSecondaryCta: 'استكشف المحركات الـ 5',
    stats: [
      { value: '5 محركات', label: 'AI & ML مستقلة ومتخصصة' },
      { value: '100 سؤال', label: 'توليد فوري في طلب واحد' },
      { value: '(/20)', label: 'امتحان متوقع وتنبؤ بالعلامة' },
    ],
    featuresTitle: 'كل ما تحتاجه للدراسة والتدريس في منصة واحدة',
    featuresSubtitle:
      'أدوات ذكية متكاملة لتوليد موضوع الامتحان المتوقع، التنبؤ بعلاماتك، مراقبة نزاهة الاختبارات، وتحليل هرم بلوم.',
    features: [
      {
        title: 'التنبؤ بالامتحان وتوليد الموضوع المتوقع',
        desc: 'ارفع فصول الدرس، تمارين الـ TD، الحلول، والامتحانات السابقة؛ يطابقها محرك المطابقة الدلالية لتحديد الفصول المرشحة وأسلوب الأستاذ، ثم يولّد لك نموذج امتحان متوقع متكامل مع التصحيح النموذجي.',
        badge: 'MAX',
      },
      {
        title: 'التنبؤ بعلاماتك وجاهزيتك مع مجال الثقة (/20)',
        desc: 'يحلّل النظام 8 مؤشرات من أدائك (متوسطك، أعلى علامة، منحنى تطورك، سرعتك، ونسبة الأسئلة الصعبة) للتنبؤ بعلامتك من 20 مع مجال ثقة دقيق قبل يوم الامتحان.',
        badge: 'MAX',
      },
      {
        title: 'كشف الغش السلوكي وغرفة الصف المباشرة',
        desc: 'شارك رابطاً مع طلابك بدون تسجيل حساب؛ يراقب النظام العلاقة بين السرعة والدرجة مع إشارات مغادرة التبويب والنسخ ولقطات الشاشة لحساب درجة النزاهة لكل طالب.',
        badge: 'MAX',
      },
      {
        title: 'استوديو تحليل وموازنة هرم بلوم السداسي',
        desc: 'يحدّد مستوى كل سؤال في مستويات بلوم الستة (تذكّر، فهم، تطبيق، تحليل، تقييم، ابتكار) وصعوبته، مع أشرطة تحكم لإعادة صياغة الاختبار أو إكمال المستويات الناقصة.',
        badge: 'MAX',
      },
      {
        title: 'استخراج هجين من PDF والصور (Hybrid OCR + Vision)',
        desc: 'يجمع بين OCR المحلي السريع والتحقق المتبادل عبر Vision AI لقراءة المحاضرات والملفات الممسوحة ضوئياً والصور واستخراج نصوصها بدقة عالية.',
      },
      {
        title: 'وضع التدريب ووضع الامتحان الحقيقي',
        desc: 'تدرّب بحرية مع التصحيح الفوري، أو فعّل وضع الامتحان الحقيقي بمؤقت تنازلي صارم، تسليم تلقائي، ونظام التصحيح بالسالب (-0.25 / -0.5 / -1).',
        badge: 'MAX',
      },
      {
        title: 'المعلم الذكي (AI Tutor) واختبارات التقوية',
        desc: 'اطلب شرحاً مفصلاً خطوة بخطوة مع أمثلة وتفسير سبب خطأ الخيارات الأخرى، أو ولّد بضغطة واحدة اختبار تقوية مستخرجاً من أخطائك السابقة.',
      },
      {
        title: 'بروفايل تعلم ذكي وأرشيف سحابي بالمجلدات',
        desc: 'حدّد مستواك وتخصصك ليضبط الذكاء الاصطناعي عمق الأسئلة، ونظّم اختباراتك في مجلدات سحابية مع بطاقات مراجعة Study Packs لكل درس.',
      },
      {
        title: 'تصدير احترافي للطباعة والمشاركة',
        desc: 'صدّر اختباراتك ومواضيع الامتحان المتوقعة بصيغ PDF و Word (DOCX) و TXT مع أو بدون مفاتيح الإجابة والشروحات.',
      },
    ],
    modelsTitle: 'البنية الذكية والمحركات الخمسة المتخصصة',
    modelsSubtitle:
      'كل وظيفة أساسية في المنصة يخدمها محرك مستقل مصمم ومُعاير بدقة لأداء مهمته.',
    models: [
      {
        name: '1. Semantic Lesson & Exam Matcher',
        arch: 'Cross-Encoder + Bi-Encoder + Exam Synthesis',
        desc: 'يطابق دلالياً فصول الدرس مع الأسئلة وتمارين الـ TD والامتحانات السابقة لاستخراج احتمالية كل فصل وأسلوب الأستاذ، وتصفية الأسئلة غير المرتبطة بالدرس.',
        metric: 'توليد الامتحان المتوقع',
      },
      {
        name: '2. Student Grade & Readiness Predictor',
        arch: '5-Fold Ensemble Regressor + Confidence Interval',
        desc: 'يحلّل 8 متغيرات من سجل تدريبك (المتوسط، أعلى علامة، الاتجاه الزمني، السرعة، وسلسلة المراجعة) للتنبؤ بعلامتك (/20) ونسبة جاهزيتك مع مجال الثقة.',
        metric: 'تنبؤ (/20) + مجال الثقة',
      },
      {
        name: '3. Deep Behavioral Anti-Cheat Detector',
        arch: 'ResVAE Anomaly Detector + Browser Telemetry',
        desc: 'يكشف الانحرافات السلوكية الخفية (السرعة غير المنطقية مقابل الدرجة، النقر العشوائي) ويدمجها مع مغادرة التبويب، النسخ، وتصوير الشاشة.',
        metric: 'حماية غرفة الصف المباشرة',
      },
      {
        name: '4. Bloom-6 & Difficulty NLP Classifier',
        arch: 'Multi-Label Cognitive & Difficulty Classifier',
        desc: 'يصنّف كل سؤال تلقائياً ضمن مستويات بلوم الستة (تذكّر، فهم، تطبيق، تحليل، تقييم، ابتكار) ومستوى الصعوبة لإعطاء تحليل تربوي متوازن.',
        metric: 'مستويات بلوم الستة',
      },
      {
        name: '5. Hybrid Local OCR & Vision Verifier',
        arch: 'Multi-Engine OCR + Confidence Gate + Vision AI',
        desc: 'يستخرج النصوص من ملفات PDF والصور محلياً بالتوازي مع تحقق ذكي عبر نماذج الرؤية، ثم يولّد حتى 100 سؤال وملخص Study Pack.',
        metric: 'حتى 100 سؤال / طلب',
      },
    ],
    formatsTitle: 'صيغ الملفات والوسائط المدعومة',
    formatsSubtitle: 'ارفع دروسك بأي صيغة وسيتكفل النظام باستخراج المحتوى وبناء الاختبار',
    workflowTitle: 'ثلاث خطوات من المحتوى إلى الاختبار المتكامل',
    workflowSubtitle: 'سير عمل سريع مصمم للطلبة والأساتذة وصنّاع المحتوى التعليمي',
    steps: [
      {
        title: '1. أضف دروسك أو تمارينك وصورك',
        desc: 'ارفع ملفات PDF أو Word، التقط صورة لصفحة من كراسك، أو أدخل فصولك وتمارين الـ TD والامتحانات السابقة.',
      },
      {
        title: '2. خصّص الإعدادات والمستوى',
        desc: 'اختر عدد الأسئلة (حتى 100)، نوعها، مستوى الصعوبة، اللغة، أو اعتمد على بروفايلك الذكي.',
      },
      {
        title: '3. ولّد الامتحان المتوقع، تنبّأ بعلاماتك، أو شارك صفك',
        desc: 'احصل على موضوع الامتحان المتوقع بالتصحيح، راقب توقّع علامتك (/20)، أو أرسل رابطاً محمياً لطلابك.',
      },
    ],
    plansTitle: 'خطط مرنة تناسب احتياجاتك',
    plansSubtitle: 'ابدأ مجاناً كزائر أو أنشئ حساباً مجانياً، وقم بالترقية إلى Max وقتما تشاء',
    plans: [
      {
        name: 'زائر (Guest)',
        price: '0 دج',
        sub: 'تجربة فورية بدون تسجيل حساب',
        items: [
          '5 اختبارات وصور تجريبية',
          'حتى 10 أسئلة في الطلب الواحد',
          'وضع التدريب والتصحيح الفوري',
          'تخزين محلي في المتصفح (5 اختبارات)',
          'تصدير TXT و PDF',
        ],
        cta: 'جرّب الآن مجاناً',
      },
      {
        name: 'حساب مجاني (Free)',
        price: '0 دج / شهر',
        sub: 'أرشيف سحابي وبروفايل تعلم ذكي',
        items: [
          '25 اختباراً وصورة وملف PDF شهرياً',
          'حتى 20 سؤالاً في الطلب الواحد',
          'أرشيف سحابي منظم بالمجلدات وملخصات الدروس',
          'بروفايل تعلم ذكي + اختبارات تقوية الأخطاء',
          'تصدير PDF و Word (DOCX) و TXT',
        ],
        cta: 'أنشئ حساباً مجانياً',
      },
      {
        name: 'خطة Max',
        price: '3,999 دج / شهر',
        sub: 'قوة المحركات الخمسة بلا حدود',
        highlight: true,
        badge: 'الأكثر شمولاً',
        items: [
          'توليد غير محدود (حتى 100 سؤال في طلب واحد)',
          'توليد الامتحان المتوقع بالتصحيح + التنبؤ بعلاماتك (/20) ومجال الثقة',
          'استوديو هرم بلوم السداسي وموازنة الصعوبة بالذكاء الاصطناعي',
          'وضع الامتحان الحقيقي + التصحيح بالسالب',
          'المعلم الذكي + غرفة الصف بنظام كشف الغش السلوكي',
        ],
        cta: 'ابدأ مع خطة Max',
      },
    ],
    faqTitle: 'الأسئلة الشائعة',
    faqSubtitle: 'إجابات واضحة وبسيطة حول طريقة استخدام المنصة، التنبؤ بالامتحان، والخطط',
    faqs: [
      {
        q: 'كيف يتوقع النظام أسئلة الامتحان ويولّد لي موضوعاً متوقعاً؟',
        a: 'يكفي أن ترفع فصول درسك، تمارين الـ TD، الحلول، أو امتحانات السنوات السابقة. يقوم الذكاء الاصطناعي بمقارنة الدروس مع التمارين لمعرفة المواضيع التي يركز عليها أستاذك وطريقة طرحه للأسئلة، ثم يولّد لك نموذج امتحان متوقع متكامل مع الحل النموذجي.',
      },
      {
        q: 'كيف يحسب النظام علامتي المتوقعة من 20؟',
        a: 'بناءً على نتائجك في الاختبارات التي تحلّها على المنصة، سرعة إجابتك، مستواك في الأسئلة الصعبة، وتطور أدائك بمرور الوقت، يقدّر النظام علامتك المتوقعة (/20) مع مجال الثقة ونسبة جاهزيتك قبل يوم الامتحان.',
      },
      {
        q: 'كيف يمنع النظام الغش في غرفة الصف المباشرة؟',
        a: 'أثناء الاختبار المباشر، يكتشف النظام تلقائياً أي تصرف غير طبيعي مثل مغادرة صفحة الامتحان أو فتح تبويبات أخرى للبحث، أو نسخ الأسئلة وتصوير الشاشة، أو الإجابة بسرعة غير منطقية، ويعرض للأستاذ تقرير نزاهة واضح لكل طالب دون ظلم الطالب المجتهد.',
      },
      {
        q: 'هل يقرأ النظام صور الكراريس المكتوبة أو ملفات PDF الممسوحة ضوئياً؟',
        a: 'نعم، يمكنك رفع ملفات PDF، مستندات Word، أو التقاط صورة واضحة لصفحة من كراسك أو السبورة، وسيستخرج النظام النص تلقائياً ويحوّله إلى أسئلة وملخصات.',
      },
      {
        q: 'هل يمكنني التحكم في صعوبة الأسئلة ونوعها؟',
        a: 'بالتأكيد. قبل إنشاء الاختبار يمكنك اختيار عدد الأسئلة (حتى 100 سؤال)، مستوى الصعوبة (سهل، متوسط، صعب)، ونوع الأسئلة (اختيار من متعدد، صح أو خطأ، أسئلة مباشرة، أو مزيج بينها)، كما يمكنك تعديل توازن الصعوبة بعد الإنشاء.',
      },
      {
        q: 'ما الفرق بين وضع التدريب العادي ووضع الامتحان الحقيقي؟',
        a: 'في وضع التدريب تحل الأسئلة براحتك مع إمكانية رؤية التصحيح وطلب شرح مفصل من المعلم الذكي بعد كل سؤال. أما وضع الامتحان الحقيقي فيضعك في أجواء الامتحان الرسمي بمؤقت تنازلي وتسليم تلقائي عند انتهاء الوقت، مع خيار خصم نقاط عند الإجابة الخاطئة.',
      },
      {
        q: 'هل يحتاج الطلاب إلى إنشاء حساب لدخول الاختبار الذي ينشره الأستاذ؟',
        a: 'لا، يكفي أن يرسل الأستاذ رابط الاختبار لطلابه؛ يدخل الطالب بكتابة اسمه وفوجه فقط ويبدأ الحل مباشرة، وتصل علامته وتقرير أدائه إلى الأستاذ فور الانتهاء.',
      },
      {
        q: 'كيف تساعدني المنصة في مراجعة أخطائي؟',
        a: 'مع كل درس ترفعه، يجهز لك النظام بطاقة مراجعة مختصرة لأهم الأفكار والمصطلحات. وبعد إنهاء أي اختبار، يمكنك بضغطة زر إنشاء اختبار جديد يركّز فقط على الأسئلة والمفاهيم التي أخطأت فيها.',
      },
      {
        q: 'ما الفرق بين تجربة الزائر، الحساب المجاني، وخطة Max؟',
        a: 'كـ زائر يمكنك تجربة 5 اختبارات فوراً بدون تسجيل. الحساب المجاني يمنحك 25 اختباراً شهرياً مع حفظ دروسك في مجلدات سحابية. أما خطة Max فتفتح لك كل شيء بلا حدود (حتى 100 سؤال في المرة الواحدة، توليد الامتحان المتوقع بالتصحيح، توقع علامتك /20، وضع الامتحان الحقيقي، وغرفة الصف المحمية ضد الغش).',
      },
    ],
    ctaTitle: 'جاهز لتحويل دروسك إلى اختبارات ذكية؟',
    ctaSub: 'ابدأ مجاناً خلال ثوانٍ دون الحاجة لبطاقة بنكية، واكتشف قوة المحركات الذكية.',
    footerNote: '© 2026 QuizForge — منصة توليد الاختبارات والتنبؤ الأكاديمي بالـ AI و ML.',
  },

  fr: {
    navFeatures: 'Fonctionnalités',
    navModels: 'Les 5 Moteurs',
    navHow: 'Fonctionnement',
    navPlans: 'Tarifs',
    navFaq: 'FAQ',
    heroBadge: 'Plateforme d’évaluation et de quiz par IA & ML',
    heroHeadline: 'Transformez n’importe quel cours, image ou PDF en quiz intelligent.',
    heroSubheadline:
      'Propulsé par 5 moteurs IA & ML spécialisés : appariement sémantique de vos cours et TD pour générer le sujet d’examen probable corrigé, prédiction de vos notes (/20) avec intervalle de confiance, équilibrage de Bloom à 6 niveaux et classe en direct protégée contre la triche.',
    heroPrimaryCta: 'Créer mon premier quiz',
    heroSecondaryCta: 'Découvrir les 5 moteurs',
    stats: [
      { value: '5 Moteurs', label: 'IA & ML indépendants' },
      { value: '100 Qs', label: 'Générées en une requête' },
      { value: '(/20)', label: 'Examen probable & note prédite' },
    ],
    featuresTitle: 'Tout ce qu’il faut pour étudier et enseigner',
    featuresSubtitle:
      'Des outils spécialisés pour générer le sujet d’examen probable, estimer vos notes (/20) avec intervalle de confiance et surveiller l’intégrité.',
    features: [
      {
        title: 'Prédiction & Sujet d’Examen Probable',
        desc: 'Importez vos chapitres, TD, corrigés et annales : le moteur sémantique identifie les chapitres clés et le style du professeur, puis génère un sujet d’examen probable complet avec corrigé.',
        badge: 'MAX',
      },
      {
        title: 'Prédiction de Vos Notes & Intervalle de Confiance (/20)',
        desc: 'Analyse 8 indicateurs de performance (moyenne, meilleur score, tendance, vitesse, questions difficiles) pour prédire votre note sur 20 avec intervalle de confiance.',
        badge: 'MAX',
      },
      {
        title: 'Détection Anti-Triche Comportementale & Classe Live',
        desc: 'Partagez un lien public sans inscription : le système corrèle vitesse/score et signaux navigateur (onglets, copie, captures) pour évaluer l’intégrité.',
        badge: 'MAX',
      },
      {
        title: 'Studio Bloom à 6 Niveaux & Difficulté',
        desc: 'Identifie automatiquement les 6 niveaux cognitifs de Bloom (Mémoriser à Créer) et la difficulté, avec curseurs pour rééquilibrer le quiz par IA.',
        badge: 'MAX',
      },
      {
        title: 'Extraction Hybride PDF & Images (OCR + Vision)',
        desc: 'Combine OCR local rapide et vérification croisée Vision AI pour lire vos cours, documents scannés et photos avec précision.',
      },
      {
        title: 'Mode Entraînement & Mode Examen Réel',
        desc: 'Révisez librement ou simulez un vrai examen avec compte à rebours strict, soumission automatique et barème négatif (-0.25 / -0.5 / -1).',
        badge: 'MAX',
      },
      {
        title: 'Tuteur IA & Quiz de Renforcement',
        desc: 'Obtenez des explications détaillées pas à pas après chaque question ou générez un quiz ciblé sur vos erreurs récentes en un clic.',
      },
      {
        title: 'Profil IA Personnalisé & Archives Cloud',
        desc: 'Renseignez votre niveau et spécialité pour adapter les questions, et organisez vos cours dans des dossiers cloud avec fiches Study Packs.',
      },
      {
        title: 'Export Professionnel PDF, DOCX & TXT',
        desc: 'Exportez vos quiz et sujets d’examen probables prêts à imprimer avec ou sans corrigé et explications.',
      },
    ],
    modelsTitle: 'Architecture IA & 5 Moteurs Spécialisés',
    modelsSubtitle:
      'Chaque fonctionnalité clé repose sur un moteur indépendant conçu et calibré pour sa tâche.',
    models: [
      {
        name: '1. Semantic Lesson & Exam Matcher',
        arch: 'Cross-Encoder + Bi-Encoder + Exam Synthesis',
        desc: 'Apparie sémantiquement vos chapitres aux questions, TD et annales pour dégager les chapitres probables, le style du prof et filtrer le hors-sujet.',
        metric: 'Génération d’examen probable',
      },
      {
        name: '2. Student Grade & Readiness Predictor',
        arch: '5-Fold Ensemble Regressor + Confidence Range',
        desc: 'Analyse 8 variables de progression pour estimer votre note d’examen (/20), son intervalle de confiance et votre taux de préparation.',
        metric: 'Note (/20) + Intervalle',
      },
      {
        name: '3. Deep Behavioral Anti-Cheat Detector',
        arch: 'ResVAE Anomaly Detector + Browser Telemetry',
        desc: 'Détecte les anomalies comportementales (vitesse/score, réponses aléatoires) et les combine aux sorties d’onglet, copie et captures d’écran.',
        metric: 'Protection Classe Live',
      },
      {
        name: '4. Bloom-6 & Difficulty NLP Classifier',
        arch: 'Multi-Label Cognitive & Difficulty Classifier',
        desc: 'Classe chaque question selon les 6 niveaux cognitifs de Bloom (Mémoriser à Créer) et 3 niveaux de difficulté.',
        metric: '6 Niveaux de Bloom',
      },
      {
        name: '5. Hybrid Local OCR & Vision Verifier',
        arch: 'Multi-Engine OCR + Confidence Gate + Vision AI',
        desc: 'Extraction locale parallèle avec vérification croisée Vision AI avant génération de 100 questions max et Study Pack.',
        metric: 'Jusqu’à 100 Q / requête',
      },
    ],
    formatsTitle: 'Formats de fichiers supportés',
    formatsSubtitle: 'Importez vos supports dans n’importe quel format courant',
    workflowTitle: 'Trois étapes du contenu au quiz complet',
    workflowSubtitle: 'Un flux rapide conçu pour les étudiants et les enseignants',
    steps: [
      {
        title: '1. Importez vos cours, TD ou photos',
        desc: 'Téléversez un PDF, DOCX, une photo de cours ou collez vos chapitres, TD et annales.',
      },
      {
        title: '2. Configurez vos paramètres',
        desc: 'Choisissez le nombre de questions (jusqu’à 100), le type, la difficulté et la langue.',
      },
      {
        title: '3. Générez l’examen probable, prédisez ou partagez',
        desc: 'Obtenez le sujet d’examen probable corrigé, suivez votre note prédite (/20) ou lancez une classe protégée.',
      },
    ],
    plansTitle: 'Des formules adaptées à chaque besoin',
    plansSubtitle: 'Essayez sans compte, créez un compte gratuit ou passez à Max',
    plans: [
      {
        name: 'Invité (Guest)',
        price: '0 DZD',
        sub: 'Essai immédiat sans inscription',
        items: [
          '5 quiz et images d’essai',
          'Jusqu’à 10 questions par requête',
          'Mode Entraînement & correction instantanée',
          'Stockage local (5 quiz max)',
          'Export TXT et PDF',
        ],
        cta: 'Essayer maintenant',
      },
      {
        name: 'Compte Gratuit (Free)',
        price: '0 DZD / mois',
        sub: 'Archives cloud et IA personnalisée',
        items: [
          '25 quiz, images et PDF / mois',
          'Jusqu’à 20 questions par requête',
          'Archives Cloud, Dossiers & Study Packs',
          'Profil IA & quiz de renforcement des erreurs',
          'Export PDF, DOCX et TXT',
        ],
        cta: 'Créer un compte gratuit',
      },
      {
        name: 'Plan Max',
        price: '3 999 DZD / mois',
        sub: 'Toute la puissance des 5 moteurs sans limites',
        highlight: true,
        badge: 'COMPLET',
        items: [
          'Générations illimitées (jusqu’à 100 Q / requête)',
          'Génération du sujet d’examen probable + Prédiction de notes (/20)',
          'Studio Bloom à 6 niveaux & Difficulté (ML) + rééquilibrage IA',
          'Mode Examen Réel + barème négatif',
          'Tuteur IA + Classe Live avec détection anti-triche',
        ],
        cta: 'Passer à Max',
      },
    ],
    faqTitle: 'Questions fréquentes',
    faqSubtitle: 'Des réponses simples et claires sur l’utilisation de la plateforme, l’examen probable et les offres',
    faqs: [
      {
        q: 'Comment la plateforme prédit-elle les sujets d’examen et génère-t-elle un sujet probable ?',
        a: 'Importez simplement vos chapitres de cours, vos fiches de TD, les corrigés ou d’anciens examens. L’IA repère les notions sur lesquelles votre professeur insiste le plus ainsi que son style de questions, puis génère un sujet d’examen probable complet avec son corrigé.',
      },
      {
        q: 'Comment ma note sur 20 est-elle estimée ?',
        a: 'En analysant vos résultats aux quiz, votre rapidité de réponse, votre réussite sur les questions difficiles et votre progression, la plateforme estime votre note probable (/20), son intervalle de confiance et votre niveau de préparation avant le jour J.',
      },
      {
        q: 'Comment la triche est-elle détectée dans une Classe Live ?',
        a: 'Pendant l’épreuve, le système repère automatiquement les changements d’onglet, le temps passé hors de la page, les tentatives de copier-coller ou de capture d’écran, ainsi que les réponses anormalement rapides, et fournit un rapport clair à l’enseignant sans pénaliser un bon élève rapide.',
      },
      {
        q: 'La plateforme peut-elle lire une photo de cahier ou un PDF scanné ?',
        a: 'Oui, vous pouvez importer des fichiers PDF, Word (DOCX), ou prendre en photo une page de cours ou un tableau : le texte est extrait automatiquement pour créer vos quiz et fiches de révision.',
      },
      {
        q: 'Puis-je choisir la difficulté et le type de questions ?',
        a: 'Tout à fait. Avant de lancer la génération, vous choisissez le nombre de questions (jusqu’à 100), la difficulté (facile, moyen, difficile) et le format (QCM, Vrai/Faux, réponses courtes ou mixte), et vous pouvez rééquilibrer le niveau à tout moment.',
      },
      {
        q: 'Quelle est la différence entre le Mode Entraînement et le Mode Examen Réel ?',
        a: 'Le Mode Entraînement vous permet de réviser sans limite de temps avec les explications détaillées du Tuteur IA. Le Mode Examen Réel simule les conditions officielles avec un chronomètre strict, remise automatique et barème négatif en option.',
      },
      {
        q: 'Les étudiants doivent-ils créer un compte pour passer un test en Classe Live ?',
        a: 'Non. L’enseignant partage un simple lien : l’étudiant entre son nom et son groupe, passe l’épreuve directement, et sa note (/20) s’affiche instantanément chez le professeur.',
      },
      {
        q: 'Comment la plateforme m’aide-t-elle à corriger mes lacunes ?',
        a: 'Chaque quiz génère automatiquement une fiche de révision (Study Pack) résumant l’essentiel du cours. Après un test, vous pouvez aussi générer en un clic un quiz ciblé uniquement sur vos erreurs.',
      },
      {
        q: 'Quelle est la différence entre Invité, Compte Gratuit et Plan Max ?',
        a: 'En Invité, vous testez 5 quiz gratuitement sans inscription. Le Compte Gratuit offre 25 quiz par mois avec sauvegarde cloud par dossiers. Le Plan Max débloque tout sans limite (jusqu’à 100 questions par quiz, génération du sujet d’examen probable corrigé, estimation de note /20, Mode Examen Réel et Classe Live anti-triche).',
      },
    ],
    ctaTitle: 'Prêt à créer votre prochain quiz intelligent ?',
    ctaSub: 'Commencez gratuitement en quelques secondes sans carte bancaire.',
    footerNote: '© 2026 QuizForge — Plateforme de génération de quiz et d’évaluation par IA & ML.',
  },

  en: {
    navFeatures: 'Features',
    navModels: '5 Engines',
    navHow: 'How it works',
    navPlans: 'Plans',
    navFaq: 'FAQ',
    heroBadge: 'AI & ML Powered Study & Assessment Platform',
    heroHeadline: 'Turn any document, image, or PDF into a smart exam.',
    heroSubheadline:
      'Powered by 5 specialized AI & ML engines: semantic alignment of your lectures and exercises to generate expected exam papers with full solutions, forecast your student grade (/20) with confidence intervals, balance all 6 Bloom levels, and run proctored live classrooms.',
    heroPrimaryCta: 'Create Your First Quiz',
    heroSecondaryCta: 'Explore All 5 Engines',
    stats: [
      { value: '5 Engines', label: 'Specialized AI & ML Models' },
      { value: '100 Qs', label: 'Generated in a Single Request' },
      { value: '(/20)', label: 'Expected Exam & Grade Forecast' },
    ],
    featuresTitle: 'Everything you need to study & teach smarter',
    featuresSubtitle:
      'Dedicated tools for expected exam generation, student grade forecasting with confidence intervals, and behavioral anti-cheat proctoring.',
    features: [
      {
        title: 'Exam Predictor & Expected Exam Generator',
        desc: 'Upload lecture chapters, TD exercises, solutions, and past exams; semantic matching ranks high-probability chapters and teacher style, then generates a complete expected exam paper with full model solutions.',
        badge: 'MAX',
      },
      {
        title: 'Student Grade & Readiness Predictor with Confidence Range (/20)',
        desc: 'Analyzes 8 performance metrics (average score, best score, trend, speed, hard-question ratio) to forecast your grade out of 20 with a calibrated confidence interval.',
        badge: 'MAX',
      },
      {
        title: 'Behavioral Anti-Cheat Proctoring & Live Classroom',
        desc: 'Share public exam links—no signup needed. Correlates speed-vs-score anomalies with tab switches, away time, copy, and screenshots to compute an integrity score.',
        badge: 'MAX',
      },
      {
        title: "6-Level Bloom's Taxonomy & Difficulty Studio",
        desc: 'Automatically tags every question across all 6 Bloom cognitive levels (Remember to Create) and difficulty, with sliders to rewrite or rebalance your exam using AI.',
        badge: 'MAX',
      },
      {
        title: 'Hybrid PDF & Image Extraction (OCR + Vision)',
        desc: 'Combines fast local OCR with Vision AI cross-verification to parse lecture notes, scanned PDFs, and photos accurately.',
      },
      {
        title: 'Practice Mode & Real Exam Simulator',
        desc: 'Practice freely with instant feedback or simulate real exam pressure with strict countdown timers, auto-submit, and negative marking (-0.25 to -1).',
        badge: 'MAX',
      },
      {
        title: 'Step-by-Step AI Tutor & Mistake Drills',
        desc: 'Get personalized explanations with examples and distractor breakdowns after any question, or generate reinforcement quizzes from past mistakes.',
      },
      {
        title: 'AI Learning Profile & Cloud Folders',
        desc: 'Set your academic level, major, and goals to calibrate question depth, and organize quizzes in synced folders with auto-built Study Packs.',
      },
      {
        title: 'Print-Ready PDF, DOCX & TXT Exports',
        desc: 'Export clean exam sheets and generated expected exams with or without answer keys and solutions.',
      },
    ],
    modelsTitle: '5 Distinct Specialized AI & Machine Learning Engines',
    modelsSubtitle:
      'Every core capability is powered by its own dedicated engine built and calibrated for its specific task.',
    models: [
      {
        name: '1. Semantic Lesson & Exam Matcher',
        arch: 'Cross-Encoder + Bi-Encoder + Exam Synthesis',
        desc: 'Semantically aligns lecture chapters with generated questions, TD exercises, and past exams to rank probable chapters, teacher style, and filter off-topic items.',
        metric: 'Expected Exam Generator',
      },
      {
        name: '2. Student Grade & Readiness Predictor',
        arch: '5-Fold Ensemble Regressor + Confidence Range',
        desc: 'Analyzes 8 study performance features to forecast your grade (/20), confidence interval, and exam readiness before test day.',
        metric: 'Grade (/20) + Confidence Range',
      },
      {
        name: '3. Deep Behavioral Anti-Cheat Detector',
        arch: 'ResVAE Anomaly Detector + Browser Telemetry',
        desc: 'Detects subtle speed-score anomalies and fuses them with tab switches, away duration, clipboard copy, and screenshot events.',
        metric: 'Live Classroom Proctoring',
      },
      {
        name: '4. Bloom-6 & Difficulty NLP Classifier',
        arch: 'Multi-Label Cognitive & Difficulty Classifier',
        desc: 'Classifies every question across all 6 Bloom cognitive levels (Remember, Understand, Apply, Analyze, Evaluate, Create) and 3 difficulty tiers.',
        metric: '6 Bloom Cognitive Levels',
      },
      {
        name: '5. Hybrid Local OCR & Vision Verifier',
        arch: 'Multi-Engine OCR + Confidence Gate + Vision AI',
        desc: 'Parallel local OCR with Vision AI cross-checking before generating up to 100 questions and structured Study Packs.',
        metric: 'Up to 100 Qs / req',
      },
    ],
    formatsTitle: 'Supported File & Image Formats',
    formatsSubtitle: 'Upload your study material in any standard format',
    workflowTitle: 'Three steps from content to complete exam',
    workflowSubtitle: 'A streamlined workflow built for students and educators',
    steps: [
      {
        title: '1. Upload Lectures, Exercises, or Past Exams',
        desc: 'Drop PDFs, Word files, notebook photos, or input your chapters, TD exercises, and solutions.',
      },
      {
        title: '2. Customize Level & Format',
        desc: 'Pick question count (up to 100), question types, difficulty, language, or use your AI Profile.',
      },
      {
        title: '3. Generate Expected Exam, Forecast, or Share',
        desc: 'Generate a full expected exam paper with solutions, track your grade forecast (/20), or share a proctored class link.',
      },
    ],
    plansTitle: 'Simple, Transparent Plans',
    plansSubtitle: 'Try instantly as a guest, create a free account, or unlock everything with Max',
    plans: [
      {
        name: 'Guest (Local)',
        price: '$0',
        sub: 'Instant trial, no account required',
        items: [
          '5 trial quizzes & images',
          'Up to 10 questions per request',
          'Practice Mode & instant auto-grading',
          'Local browser storage (up to 5 quizzes)',
          'Export to TXT & PDF',
        ],
        cta: 'Try Free Now',
      },
      {
        name: 'Free Account',
        price: '$0 / mo',
        sub: 'Cloud archive & personalized AI',
        items: [
          '25 quizzes, images & PDFs / month',
          'Up to 20 questions per request',
          'Cloud Archive, Subject Folders & Study Packs',
          'AI Learning Profile & Mistake Reinforcement Quizzes',
          'Export to PDF, DOCX & TXT',
        ],
        cta: 'Create Free Account',
      },
      {
        name: 'Max Plan',
        price: '3,999 DZD / mo',
        sub: 'Full power of all 5 engines with zero limits',
        highlight: true,
        badge: 'ALL-IN-ONE',
        items: [
          'Unlimited generations (up to 100 Qs per request)',
          'Expected Exam Generator + Student Grade Predictor (/20)',
          "6-Level Bloom's Taxonomy & Difficulty Studio + AI Rebalancer",
          'Real Exam Mode + negative marking',
          'AI Tutor + Live Classroom with Anti-Cheat Proctoring',
        ],
        cta: 'Upgrade to Max',
      },
    ],
    faqTitle: 'Frequently Asked Questions',
    faqSubtitle: 'Clear, simple answers about how to use the platform, expected exams, and plans',
    faqs: [
      {
        q: 'How does the platform predict exam topics and generate an expected exam paper?',
        a: 'Simply upload your lecture chapters, practice exercises (TD), solutions, or past exams. The AI compares your lessons with your exercises to spot what your teacher focuses on most and how they frame questions, then generates a complete expected exam paper with full solutions.',
      },
      {
        q: 'How does the platform estimate my exam grade out of 20?',
        a: 'By tracking your quiz scores, answering speed, accuracy on harder questions, and progress over time, the system forecasts your expected grade (/20), confidence interval, and readiness level before exam day.',
      },
      {
        q: 'How does anti-cheat protection work in Live Classrooms?',
        a: 'During a live test, the system automatically flags tab switches, time spent away from the exam window, copy-paste or screenshot attempts, and unnatural answering speeds—giving teachers a clear integrity report without unfairly flagging fast, high-scoring students.',
      },
      {
        q: 'Can it read photos of handwritten notes or scanned PDFs?',
        a: 'Yes. You can upload PDFs, Word files (DOCX), or snap a clear photo of your notebook or whiteboard, and the system will extract the text automatically to build quizzes and summaries.',
      },
      {
        q: 'Can I customize the difficulty and question types?',
        a: 'Yes. Before generating, you choose the number of questions (up to 100), difficulty level (Easy, Medium, Hard), and format (Multiple Choice, True/False, Short Answer, or Mixed)—and you can rebalance difficulty anytime afterward.',
      },
      {
        q: 'What is the difference between Practice Mode and Real Exam Mode?',
        a: 'Practice Mode lets you study at your own pace with instant answers and step-by-step AI Tutor explanations. Real Exam Mode simulates official test conditions with a strict countdown timer, auto-submit, and optional negative marking.',
      },
      {
        q: 'Do students need to sign up to join a Live Classroom?',
        a: 'No. Teachers simply share a link; students enter their name and class group to start right away, and their score (/20) and integrity report appear instantly on the teacher dashboard.',
      },
      {
        q: 'How does the platform help me review my mistakes?',
        a: 'Every quiz automatically comes with a concise Study Pack summarizing key points and terms. After finishing a test, you can generate a targeted drill focusing exclusively on the questions you got wrong.',
      },
      {
        q: 'What is the difference between Guest, Free Account, and Max Plan?',
        a: 'Guest lets you try 5 quizzes immediately without signing up. Free gives you 25 quizzes per month with cloud folders. Max unlocks unlimited generations up to 100 questions at once, Expected Exam Generation with solutions, Grade Forecasting (/20), Real Exam Mode, and Anti-Cheat Live Classrooms.',
      },
    ],
    ctaTitle: 'Ready to build your next smart exam?',
    ctaSub: 'Start free in seconds—no credit card required.',
    footerNote: '© 2026 QuizForge — AI & ML Powered Assessment & Study Platform.',
  },
};

export function Landing({ onGetStarted }: LandingProps) {
  const { lang, openPricingModal } = useApp();
  const c = detailedLandingContent[lang] ?? detailedLandingContent.en;
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const featureIcons = [
    Target,
    TrendingUp,
    ShieldAlert,
    Brain,
    FileStack,
    GraduationCap,
    Sparkles,
    Layers,
    Download,
  ];

  const modelIcons = [Target, TrendingUp, ShieldAlert, Cpu, Eye];
  const formats = ['PDF', 'DOCX', 'TXT', 'PNG', 'JPG', 'WEBP'];
  const stepIcons = [Upload, Settings2, Wand2];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Logo />
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              {c.navFeatures}
            </a>
            <a href="#models" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              {c.navModels}
            </a>
            <a href="#how" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              {c.navHow}
            </a>
            <a href="#plans" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              {c.navPlans}
            </a>
            <a href="#faq" className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              {c.navFaq}
            </a>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <LangToggle />
            <ThemeToggle />
            <button onClick={onGetStarted} className="btn-primary h-9 px-4 text-xs sm:text-sm">
              {c.heroPrimaryCta}
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-60 dark:opacity-30" />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-violet-500/20 rounded-full blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-20 lg:pt-20 lg:pb-28">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-up">
              <span className="chip-primary mb-5">
                <Sparkles size={14} /> {c.heroBadge}
              </span>
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                {c.heroHeadline}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                {c.heroSubheadline}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button onClick={onGetStarted} className="btn-primary h-12 px-6 text-sm sm:text-base">
                  {c.heroPrimaryCta} <ArrowRight size={18} />
                </button>
                <a href="#models" className="btn-secondary h-12 px-6 text-sm sm:text-base">
                  {c.heroSecondaryCta}
                </a>
              </div>
              <div className="mt-10 grid grid-cols-3 gap-4 sm:gap-6 max-w-lg">
                {c.stats.map((st, idx) => (
                  <div key={idx}>
                    <div className="text-xl sm:text-2xl font-extrabold text-primary-600 dark:text-primary-400" dir="ltr">
                      {st.value}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{st.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Complete Product Preview Card */}
            <div className="animate-fade-up [animation-delay:120ms]">
              <ProductPreview lang={lang} />
            </div>
          </div>
        </div>
      </section>

      {/* Features (9 Detailed Platform Capabilities) */}
      <section id="features" className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {c.featuresTitle}
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">{c.featuresSubtitle}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {c.features.map((f, i) => {
              const Icon = featureIcons[i % featureIcons.length];
              return (
                <div
                  key={i}
                  className="card-hover p-6 animate-fade-up relative"
                  style={{ animationDelay: `${i * 45}ms` }}
                >
                  {f.badge && (
                    <span className="absolute top-5 end-5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                      {f.badge}
                    </span>
                  )}
                  <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-900/30 grid place-items-center text-primary-600 dark:text-primary-400 mb-4">
                    <Icon size={22} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white pe-12">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5 Specialized AI & ML Engines Showcase */}
      <section
        id="models"
        className="py-20 lg:py-24 bg-white dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="chip-primary mb-3">
              <Cpu size={14} /> 5 Specialized AI & ML Engines
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {c.modelsTitle}
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">{c.modelsSubtitle}</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {c.models.map((m, i) => {
              const Icon = modelIcons[i % modelIcons.length];
              return (
                <div
                  key={i}
                  className={`card p-6 border-violet-200/70 dark:border-violet-800/50 bg-gradient-to-br from-white via-white to-violet-500/5 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/20 ${
                    i === 4 ? 'md:col-span-2 lg:col-span-1' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 grid place-items-center shrink-0">
                        <Icon size={20} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate" dir="ltr">
                          {m.name}
                        </h3>
                        <p className="text-[11px] font-mono text-primary-600 dark:text-primary-400 mt-0.5 truncate" dir="ltr">
                          {m.arch}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="chip-primary text-[11px]">{m.metric}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{m.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Formats */}
      <section className="py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {c.formatsTitle}
          </h3>
          <p className="text-xs text-slate-400 mt-1 mb-6">{c.formatsSubtitle}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {formats.map((f) => (
              <span key={f} className="chip-slate text-sm px-4 py-2 font-bold">
                {f}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="how" className="py-20 lg:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {c.workflowTitle}
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">{c.workflowSubtitle}</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 relative">
            {c.steps.map((s, i) => {
              const Icon = stepIcons[i % stepIcons.length];
              return (
                <div key={i} className="relative card p-7 text-center">
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-primary-600 text-white text-sm font-bold grid place-items-center shadow-glow">
                    {i + 1}
                  </div>
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-primary-100 to-violet-100 dark:from-primary-900/40 dark:to-violet-900/40 grid place-items-center text-primary-600 dark:text-primary-400 mb-4 mt-2">
                    <Icon size={26} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Plans Comparison (Guest / Free / Max) */}
      <section
        id="plans"
        className="py-20 lg:py-24 bg-white dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {c.plansTitle}
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">{c.plansSubtitle}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 items-stretch">
            {c.plans.map((p, idx) => (
              <div
                key={idx}
                className={`card p-6 sm:p-7 flex flex-col justify-between relative ${
                  p.highlight
                    ? 'border-2 border-primary-600 shadow-glow bg-gradient-to-b from-primary-500/5 to-transparent'
                    : ''
                }`}
              >
                {p.badge && (
                  <span className="absolute -top-3.5 end-5 px-3 py-1 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                    {p.badge}
                  </span>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    {p.highlight && <Crown size={18} className="text-amber-500" />}
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{p.name}</h3>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3" dir="ltr">
                    {p.price}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{p.sub}</p>

                  <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {p.items.map((item, j) => (
                      <li key={j} className="flex items-start gap-2">
                        <Check size={16} className="text-success-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={p.highlight ? openPricingModal : onGetStarted}
                  className={`${p.highlight ? 'btn-primary' : 'btn-secondary'} w-full h-11 text-sm mt-7`}
                >
                  {p.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ (9 Clear, User-Friendly Questions) */}
      <section id="faq" className="py-20 lg:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {c.faqTitle}
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">{c.faqSubtitle}</p>
          </div>
          <div className="space-y-3">
            {c.faqs.map((f, i) => (
              <div key={i} className="card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-start gap-3"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">{f.q}</span>
                  <ChevronDown
                    size={18}
                    className={`text-slate-400 shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed animate-fade-in">
                    {f.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="relative rounded-3xl bg-gradient-to-br from-primary-600 to-violet-600 p-10 sm:p-14 text-center overflow-hidden shadow-glow">
            <div className="absolute inset-0 bg-grid opacity-20" />
            <div className="relative">
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white">{c.ctaTitle}</h2>
              <p className="mt-4 text-primary-100 max-w-xl mx-auto text-sm sm:text-base">{c.ctaSub}</p>
              <button
                onClick={onGetStarted}
                className="mt-8 btn h-12 px-8 text-sm sm:text-base bg-white text-primary-700 hover:bg-primary-50 active:scale-[0.98] shadow-soft"
              >
                {c.heroPrimaryCta} <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center">{c.footerNote}</p>
          <div className="flex items-center gap-2">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}

function ProductPreview({ lang }: { lang: Language }) {
  return (
    <div className="relative mx-auto max-w-lg lg:max-w-none pt-4 pb-6 px-2 sm:px-4">
      <div
        dir="ltr"
        className="card p-5 shadow-soft-lg rotate-1 hover:rotate-0 transition-transform duration-500 text-left"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-error-500/80" />
            <div className="w-3 h-3 rounded-full bg-warning-500/80" />
            <div className="w-3 h-3 rounded-full bg-success-500/80" />
            <span className="ml-2 text-xs text-slate-400 font-medium">quizforge.app</span>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-400">
            Expected Exam · Ch.3 (94%)
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-primary-600 dark:text-primary-400 mb-2.5">
            <span className="inline-flex items-center gap-1.5">
              <FileText size={14} /> biology_chapter_3.pdf
            </span>
            <span className="text-[10px] text-emerald-600 font-bold">Hybrid OCR ✓</span>
          </div>
          <div className="space-y-2">
            <div className="h-2 rounded bg-slate-200 dark:bg-slate-700 w-full" />
            <div className="h-2 rounded bg-slate-200 dark:bg-slate-700 w-5/6" />
          </div>
        </div>

        <div className="mt-3.5 space-y-3">
          {/* Q1 Complete */}
          <div className="rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50/50 dark:bg-primary-900/20 p-3.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">Q1 · MCQ</span>
              <span className="text-[10px] font-bold text-amber-600">Bloom: Analyze · Med</span>
            </div>
            <div className="text-sm font-medium text-slate-900 dark:text-white mb-2.5">
              Which organelle is responsible for energy production in eukaryotic cells?
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 grid place-items-center text-[10px]">
                  A
                </span>
                Nucleus
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-success-600 bg-success-500/10 rounded-lg px-2 py-1">
                <span className="w-5 h-5 rounded-full bg-success-500 text-white grid place-items-center text-[10px]">
                  B
                </span>
                Mitochondria <CheckCircle2 size={12} />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 grid place-items-center text-[10px]">
                  C
                </span>
                Ribosome
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 grid place-items-center text-[10px]">
                  D
                </span>
                Golgi apparatus
              </div>
            </div>
          </div>

          {/* Q2 Complete */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">Q2 · MCQ</span>
              <span className="text-[10px] font-bold text-emerald-600">Bloom: Remember · Easy</span>
            </div>
            <div className="text-sm font-medium text-slate-900 dark:text-white mb-2.5">
              Photosynthesis primarily occurs in which structure?
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 grid place-items-center text-[10px]">
                  A
                </span>
                Cell wall
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 grid place-items-center text-[10px]">
                  B
                </span>
                Vacuole
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-success-600 bg-success-500/10 rounded-lg px-2 py-1">
                <span className="w-5 h-5 rounded-full bg-success-500 text-white grid place-items-center text-[10px]">
                  C
                </span>
                Chloroplast <CheckCircle2 size={12} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Badge 1: Student Grade Predictor with Confidence Range */}
      <div className="absolute -bottom-2 -left-1 sm:-left-4 card p-3 shadow-soft-lg animate-float z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-violet-500/15 text-violet-600 grid place-items-center shrink-0">
            <TrendingUp size={18} />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white" dir="ltr">
              16.5 ± 1.1 / 20 · Ready
            </div>
            <div className="text-[10px] text-slate-500">
              {lang === 'ar'
                ? 'التنبؤ بالعلامة ومجال الثقة'
                : lang === 'fr'
                  ? 'Note prédite & intervalle de confiance'
                  : 'Grade Forecast + Confidence Range'}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Badge 2: Expected Exam Generator & Anti-Cheat */}
      <div className="absolute -top-2 -right-1 sm:-right-4 card p-3 shadow-soft-lg animate-float [animation-delay:1s] z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-primary-500/15 text-primary-600 grid place-items-center shrink-0">
            <FileOutput size={18} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white" dir="ltr">
              Expected Exam · Anti-Cheat
            </div>
            <div className="text-[10px] text-slate-500">
              {lang === 'ar'
                ? 'توليد الامتحان المتوقع وكشف الغش'
                : lang === 'fr'
                  ? 'Examen probable & Anti-triche'
                  : 'Expected Exam & Proctoring'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}