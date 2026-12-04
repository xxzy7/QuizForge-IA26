import type { Language } from './types';

export interface Translation {
  appName: string;
  tagline: string;
  nav: { features: string; howItWorks: string; faq: string; getStarted: string; dashboard: string };
  hero: {
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    badge: string;
    stat1: string; stat1Label: string;
    stat2: string; stat2Label: string;
    stat3: string; stat3Label: string;
  };
  landing: {
    featuresTitle: string; featuresSubtitle: string;
    f1Title: string; f1Desc: string;
    f2Title: string; f2Desc: string;
    f3Title: string; f3Desc: string;
    f4Title: string; f4Desc: string;
    f5Title: string; f5Desc: string;
    f6Title: string; f6Desc: string;
    formatsTitle: string; formatsSubtitle: string;
    workflowTitle: string; workflowSubtitle: string;
    step1: string; step1Desc: string;
    step2: string; step2Desc: string;
    step3: string; step3Desc: string;
    faqTitle: string; faqSubtitle: string;
    faqs: { q: string; a: string }[];
    footerNote: string;
  };
  dashboard: {
    welcome: string; welcomeSub: string;
    createNew: string; recentQuizzes: string; viewAll: string; noQuizzes: string;
    totalQuizzes: string; totalQuestions: string; totalDocuments: string;
    quickActions: string; openEditor: string; search: string;
    deleted: string; backToDashboard: string;
  };
  create: {
    title: string; subtitle: string;
    step1: string; step1Desc: string;
    step2: string; step2Desc: string;
    step3: string; step3Desc: string;
    textTab: string; uploadTab: string;
    pasteHere: string; pasteHint: string;
    pasteFromClipboard: string; clearText: string;
    charCount: string; wordCount: string;
    dropHere: string; dropHint: string; browse: string;
    supportedFormats: string; maxFileSize: string;
    extracting: string; extractingHint: string;
    extractedText: string; extractedStats: string; words: string; chars: string;
    removeFile: string; useThisContent: string;
    contentEmpty: string; contentTooShort: string;
    settings: string; settingsHint: string;
    count: string; difficulty: string; type: string; optionsCount: string;
    language: string; audience: string; style: string;
    explanations: string; answerDisplay: string; coverage: string;
    generate: string; generating: string;
    back: string; next: string;
    tooManyQuestions: string; suggestedCount: string;
  };
  settings: {
    easy: string; medium: string; hard: string; mixed: string;
    mcq: string; truefalse: string; multiselect: string; fillblank: string;
    auto: string; english: string; french: string; arabic: string;
    middleSchool: string; highSchool: string; university: string; professional: string; custom: string;
    definition: string; conceptual: string; analytical: string; application: string; exam: string;
    none: string; brief: string; detailed: string;
    immediate: string; end: string;
    concepts: string; distribute: string; sections: string;
  };
  bloom: {
    label: string;
    remember: string;
    understand: string;
    apply: string;
    analyze: string;
    evaluate: string;
    create: string;
  };
  aiInsights: {
    lessonMatch: string;
    predictedGrade20: string;
    confidenceRange: string;
    readinessTitle: string;
    ready: string;
    almost_ready: string;
    needs_practice: string;
    trustScore: string;
    suspiciousFlag: string;
    reasons: {
      normal: string;
      screenshot_or_copy_detected: string;
      excessive_tab_switching: string;
      impossibly_fast_high_score: string;
      rapid_random_guessing: string;
      anomalous_speed_score_pattern: string;
    };
  };
  editor: {
    title: string; subtitle: string;
    question: string; questionNum: string;
    options: string; correct: string; markCorrect: string;
    explanation: string; source: string; difficulty: string; type: string;
    edit: string; save: string; cancel: string;
    addOption: string; removeOption: string;
    delete: string; duplicate: string; regenerate: string;
    addQuestion: string; preview: string; export: string;
    summary: string; totalQuestions: string; typesDist: string; difficultyDist: string;
    withExplanations: string; sourceDoc: string;
    takeQuiz: string; saved: string; back: string;
    empty: string; emptyHint: string;
    optionText: string; newQuestion: string; newOption: string;
    changeType: string;
    showAnswer: string; answerRevealed: string; correctAnswer: string; incorrectAnswer: string;
    yourAnswer: string; correctAnswerLabel: string;
  };
  quiz: {
    title: string; question: string; of: string;
    previous: string; next: string; submit: string;
    progress: string; time: string; score: string;
    correct: string; incorrect: string; partial: string;
    explanations: string; review: string; retake: string; exit: string;
    unanswered: string; resultTitle: string; resultMsg: string;
    showAnswers: string; hideAnswers: string;
    showAnswer: string; answerRevealed: string; correctAnswer: string; incorrectAnswer: string;
  };
  export: {
    title: string; subtitle: string; chooseFormat: string;
    txt: string; pdf: string; json: string; docx: string;
    studentVersion: string; teacherVersion: string;
    includeAnswers: string; includeExplanations: string; includeSource: string;
    download: string; cancel: string;
  };
  common: {
    light: string; dark: string;
    saved: string; loading: string; error: string; close: string;
    confirm: string; cancel: string; delete: string;
    yes: string; no: string;
  };
}

const en: Translation = {
  appName: 'QuizForge',
  tagline: 'Transform Any Content into Intelligent Quizzes',
  nav: { features: 'Features', howItWorks: 'How It Works', faq: 'FAQ', getStarted: 'Get Started', dashboard: 'Dashboard' },
  hero: {
    headline: 'Turn Any Document into Your Next Great Quiz.',
    subheadline: 'Upload PDFs, Word documents, images, or paste your text. Let AI transform your learning material into accurate, personalized quizzes in seconds.',
    primaryCta: 'Create Your First Quiz',
    secondaryCta: 'Explore Features',
    badge: 'AI-Powered Quiz Platform',
    stat1: '6+', stat1Label: 'File Formats',
    stat2: '100', stat2Label: 'Questions / Request',
    stat3: '3', stat3Label: 'Languages',
  },
  landing: {
    featuresTitle: 'Everything you need to build better quizzes',
    featuresSubtitle: 'From raw text and images to personalized cloud assessments, QuizForge handles every step.',
    f1Title: 'Multi-format & Vision AI', f1Desc: 'Paste text or upload PDFs, Word docs, and images. Text and visual study materials are analyzed automatically.',
    f2Title: 'Personalized AI Generation', f2Desc: 'Our multi-model AI adapts questions to your education level, major, and goals via your AI Learning Profile.',
    f3Title: 'Cloud Archive & Full Editor', f3Desc: 'Try locally as a guest or sign in to sync your archive across devices, edit questions, and organize your work.',
    f4Title: 'Interactive Quiz Mode', f4Desc: 'Take the quiz inside QuizForge with a timer, instant scoring, and per-question explanations.',
    f5Title: 'Multilingual Support', f5Desc: 'Generate quizzes and navigate the platform in English, French, and right-to-left Arabic.',
    f6Title: 'Professional Exports', f6Desc: 'Download as plain text, PDF (student or teacher), JSON, or editable Word (.docx).',
    formatsTitle: 'Supported file formats',
    formatsSubtitle: 'Bring your content in whatever form you have it.',
    workflowTitle: 'Three steps from content to quiz',
    workflowSubtitle: 'Start instantly as a guest, or sign in for cloud sync and AI personalization.',
    step1: 'Add Your Content', step1Desc: 'Paste text or upload a document or image. We extract and prepare it automatically.',
    step2: 'Customize Your Quiz', step2Desc: 'Choose question count (up to 100 on Pro), difficulty, language, and question type.',
    step3: 'Generate, Save & Export', step3Desc: 'Review, edit, sync to your cloud archive, and export as TXT, PDF, JSON, or DOCX.',
    faqTitle: 'Frequently asked questions',
    faqSubtitle: 'Everything you might want to know before you start.',
    faqs: [
      {
        q: 'What file types can I upload?',
        a: 'PDF (text or scanned), Word (.docx), plain text (.txt), and images (PNG, JPG, WEBP). Images are analyzed directly by our AI Vision models to extract concepts and build accurate questions.',
      },
      {
        q: 'How are questions generated?',
        a: 'QuizForge uses a multi-model AI engine that analyzes your text or images, extracts the key concepts, and generates grounded questions with explanations. When signed in, it also uses your AI Learning Profile to match your study level and major.',
      },
      {
        q: 'Can I edit the generated quiz?',
        a: 'Yes. The quiz editor lets you edit question text, options, correct answers, difficulty, add or remove questions, and save changes locally or to your cloud archive.',
      },
      {
        q: 'Which languages are supported?',
        a: 'The interface and generated quizzes support English, French, and Arabic, with full right-to-left (RTL) layout support for Arabic.',
      },
      {
        q: 'What can I export?',
        a: 'Plain text (.txt), professional PDF (student or teacher version), structured JSON, and editable Word (.docx) depending on your plan.',
      },
      {
        q: 'Is my data private?',
        a: 'Yes. In Guest mode, your quizzes stay stored locally on your device. When you sign in, your quizzes and AI profile are privately synced to your secure cloud account so only you can access them across devices. Uploaded text and images are processed securely by our AI engine solely to generate your questions.',
      },
      {
        q: 'What is the difference between Guest, Free, and Pro plans?',
        a: 'Guest mode (no account) gives you 5 trial quizzes/images with up to 10 questions per request stored locally. A Free Account unlocks 25 quizzes & images per month, up to 20 questions per request, Cloud Archive sync, and your personalized AI Learning Profile. The Pro Plan removes monthly limits with unlimited quizzes & images, up to 100 questions in a single request, unlimited cloud storage, and all export & sharing features.',
      },
    ],
    footerNote: 'Built for learners, educators, and teams who turn content into knowledge.',
  },
  dashboard: {
    welcome: 'Welcome back', welcomeSub: 'Turn your documents into intelligent quizzes in minutes.',
    createNew: 'Create New Quiz', recentQuizzes: 'Recent Quizzes', viewAll: 'No quizzes yet — create your first one.', noQuizzes: 'No quizzes yet',
    totalQuizzes: 'Total Quizzes', totalQuestions: 'Total Questions', totalDocuments: 'Documents Processed',
    quickActions: 'Quick Actions', openEditor: 'Open Editor', search: 'Search quizzes…',
    deleted: 'Quiz deleted', backToDashboard: 'Back to Dashboard',
  },
  create: {
    title: 'Create a New Quiz', subtitle: 'Turn text, documents, or images into a polished quiz.',
    step1: 'Add Your Content', step1Desc: 'Paste text or upload a document or image.',
    step2: 'Customize Your Quiz', step2Desc: 'Choose the number of questions, difficulty, language, and question type.',
    step3: 'Generate and Export', step3Desc: 'Review your questions, edit them, and export your quiz.',
    textTab: 'Paste Text', uploadTab: 'Upload File',
    pasteHere: 'Paste or type your text here…', pasteHint: 'Tip: paste lecture notes, articles, textbook chapters, or any study material.',
    pasteFromClipboard: 'Paste from Clipboard', clearText: 'Clear',
    charCount: 'characters', wordCount: 'words',
    dropHere: 'Drop your file here', dropHint: 'or click to browse — PDF, DOCX, TXT, PNG, JPG, WEBP',
    browse: 'Browse Files', supportedFormats: 'PDF, DOCX, TXT, PNG, JPG, WEBP', maxFileSize: 'Max 25 MB',
    extracting: 'Processing document…', extractingHint: 'Preparing your file or image for AI analysis.',
    extractedText: 'Extracted Text', extractedStats: 'Extraction stats', words: 'words', chars: 'characters',
    removeFile: 'Remove', useThisContent: 'Use This Content',
    contentEmpty: 'Please paste some text or upload a file first.', contentTooShort: 'The text is too short to generate meaningful questions. Add at least 20 characters or upload an image.',
    settings: 'Quiz Settings', settingsHint: 'Configure how your quiz is generated.',
    count: 'Number of Questions', difficulty: 'Difficulty', type: 'Question Type', optionsCount: 'Answer Options',
    language: 'Output Language', audience: 'Target Audience', style: 'Question Style',
    explanations: 'Explanations', answerDisplay: 'Answer Display', coverage: 'Source Coverage',
    generate: 'Generate Quiz', generating: 'Generating…',
    back: 'Back', next: 'Next',
    tooManyQuestions: 'The source content may not support that many unique questions.', suggestedCount: 'We suggest around',
  },
  settings: {
    easy: 'Easy', medium: 'Medium', hard: 'Hard', mixed: 'Mixed',
    mcq: 'Multiple Choice', truefalse: 'True / False', multiselect: 'Multiple Select', fillblank: 'Fill in the Blank',
    auto: 'Auto Detect', english: 'English', french: 'French', arabic: 'Arabic',
    middleSchool: 'Middle School', highSchool: 'High School', university: 'University', professional: 'Professional', custom: 'Custom',
    definition: 'Definition', conceptual: 'Conceptual', analytical: 'Analytical', application: 'Application', exam: 'Exam-style',
    none: 'None', brief: 'Brief', detailed: 'Detailed',
    immediate: 'Show immediately', end: 'Hide until end',
    concepts: 'Key concepts', distribute: 'Distribute evenly', sections: 'By section',
  },
  bloom: {
    label: 'Bloom Level',
    remember: 'Remember',
    understand: 'Understand',
    apply: 'Apply',
    analyze: 'Analyze',
    evaluate: 'Evaluate',
    create: 'Create',
  },
  aiInsights: {
    lessonMatch: 'Lesson Relevance',
    predictedGrade20: 'Predicted Grade (/20)',
    confidenceRange: 'Expected Range',
    readinessTitle: 'Exam Readiness',
    ready: 'Exam Ready',
    almost_ready: 'Almost Ready',
    needs_practice: 'Needs More Practice',
    trustScore: 'Trust Score',
    suspiciousFlag: 'Suspicious Activity',
    reasons: {
      normal: 'Normal Behavior',
      screenshot_or_copy_detected: 'Screenshot or Copy Attempt Detected',
      excessive_tab_switching: 'Excessive Tab / App Switching',
      impossibly_fast_high_score: 'Unusually Fast High Score',
      rapid_random_guessing: 'Rapid Random Guessing',
      anomalous_speed_score_pattern: 'Anomalous Speed/Score Pattern',
    },
  },
  editor: {
    title: 'Quiz Editor', subtitle: 'Review and refine your generated quiz.',
    question: 'Question', questionNum: 'Q',
    options: 'Answer Options', correct: 'Correct', markCorrect: 'Mark as correct',
    explanation: 'Explanation', source: 'Source', difficulty: 'Difficulty', type: 'Type',
    edit: 'Edit', save: 'Save', cancel: 'Cancel',
    addOption: 'Add option', removeOption: 'Remove',
    delete: 'Delete', duplicate: 'Duplicate', regenerate: 'Regenerate',
    addQuestion: 'Add Question', preview: 'Preview', export: 'Export',
    summary: 'Summary', totalQuestions: 'Total questions', typesDist: 'Question types', difficultyDist: 'Difficulty',
    withExplanations: 'With explanations', sourceDoc: 'Source document',
    takeQuiz: 'Take Quiz', saved: 'Saved', back: 'Back',
    empty: 'No questions yet', emptyHint: 'Generate a quiz or add a question manually.',
    optionText: 'Option text', newQuestion: 'New question', newOption: 'New option',
    changeType: 'Change type',
    showAnswer: 'Show Answer', answerRevealed: 'Answer Revealed', correctAnswer: 'Correct Answer', incorrectAnswer: 'Incorrect Answer',
    yourAnswer: 'Your answer', correctAnswerLabel: 'Correct answer',
  },
  quiz: {
    title: 'Take the Quiz', question: 'Question', of: 'of',
    previous: 'Previous', next: 'Next', submit: 'Submit Quiz',
    progress: 'Progress', time: 'Time', score: 'Your Score',
    correct: 'Correct', incorrect: 'Incorrect', partial: 'Partially correct',
    explanations: 'Explanations', review: 'Review Answers', retake: 'Retake Quiz', exit: 'Exit',
    unanswered: 'Not answered', resultTitle: 'Quiz Complete', resultMsg: 'Here is how you did.',
    showAnswers: 'Show Answers', hideAnswers: 'Hide Answers',
    showAnswer: 'Show Answer', answerRevealed: 'Answer Revealed', correctAnswer: 'Correct Answer', incorrectAnswer: 'Incorrect Answer',
  },
  export: {
    title: 'Export Your Quiz', subtitle: 'Choose a format and download options.',
    chooseFormat: 'Choose a format', txt: 'Plain Text', pdf: 'PDF', json: 'JSON', docx: 'Word',
    studentVersion: 'Student Version', teacherVersion: 'Teacher Version',
    includeAnswers: 'Include answer key', includeExplanations: 'Include explanations', includeSource: 'Include source references',
    download: 'Download', cancel: 'Cancel',
  },
  common: { light: 'Light', dark: 'Dark', saved: 'Saved', loading: 'Loading…', error: 'Something went wrong', close: 'Close', confirm: 'Confirm', cancel: 'Cancel', delete: 'Delete', yes: 'Yes', no: 'No' },
};

const fr: Translation = {
  appName: 'QuizForge',
  tagline: 'Transformez tout contenu en quiz intelligents',
  nav: { features: 'Fonctionnalités', howItWorks: 'Comment ça marche', faq: 'FAQ', getStarted: 'Commencer', dashboard: 'Tableau de bord' },
  hero: {
    headline: 'Transformez tout document en votre prochain grand quiz.',
    subheadline: 'Importez des PDF, documents Word, images, ou collez votre texte. L’IA transforme votre matériel en quiz précis et personnalisés en quelques secondes.',
    primaryCta: 'Créer votre premier quiz',
    secondaryCta: 'Explorer les fonctionnalités',
    badge: 'Plateforme de quiz par IA',
    stat1: '6+', stat1Label: 'Formats de fichiers',
    stat2: '100', stat2Label: 'Questions / Requête',
    stat3: '3', stat3Label: 'Langues',
  },
  landing: {
    featuresTitle: 'Tout ce qu’il faut pour de meilleurs quiz',
    featuresSubtitle: 'Du texte brut et des images aux évaluations synchronisées dans le cloud, QuizForge gère chaque étape.',
    f1Title: 'Multi-formats & Vision IA', f1Desc: 'Collez du texte ou importez PDF, Word et images. Les textes et supports visuels sont analysés automatiquement.',
    f2Title: 'Génération IA personnalisée', f2Desc: 'Notre moteur IA adapte les questions à votre niveau, filière et objectifs grâce à votre profil d’apprentissage IA.',
    f3Title: 'Archives Cloud & Éditeur complet', f3Desc: 'Essayez en local ou connectez-vous pour synchroniser vos quiz sur tous vos appareils et les modifier librement.',
    f4Title: 'Mode quiz interactif', f4Desc: 'Passez le quiz dans QuizForge avec chrono, score instantané et explications par question.',
    f5Title: 'Multilingue', f5Desc: 'Générez des quiz et naviguez en anglais, français et arabe de droite à gauche.',
    f6Title: 'Exports professionnels', f6Desc: 'Téléchargez en texte, PDF (élève ou enseignant), JSON ou Word (.docx) modifiable.',
    formatsTitle: 'Formats de fichiers pris en charge',
    formatsSubtitle: 'Apportez votre contenu sous la forme que vous avez.',
    workflowTitle: 'Trois étapes du contenu au quiz',
    workflowSubtitle: 'Essayez instantanément en invité ou connectez-vous pour la synchro cloud et l’IA personnalisée.',
    step1: 'Ajoutez votre contenu', step1Desc: 'Collez du texte ou importez un document ou une image. Nous préparons le contenu automatiquement.',
    step2: 'Personnalisez votre quiz', step2Desc: 'Choisissez le nombre de questions (jusqu’à 100 en Pro), la difficulté, la langue et le type.',
    step3: 'Générez, sauvegardez et exportez', step3Desc: 'Révisez, modifiez, synchronisez dans le cloud et exportez en TXT, PDF, JSON ou DOCX.',
    faqTitle: 'Questions fréquentes',
    faqSubtitle: 'Tout ce que vous voulez savoir avant de commencer.',
    faqs: [
      {
        q: 'Quels types de fichiers puis-je importer ?',
        a: 'PDF (texte ou scanné), Word (.docx), texte (.txt) et images (PNG, JPG, WEBP). Les images sont analysées directement par nos modèles IA Vision pour en extraire les concepts et créer des questions précises.',
      },
      {
        q: 'Comment les questions sont-elles générées ?',
        a: 'QuizForge utilise un moteur IA multi-modèles qui analyse vos textes ou images, identifie les notions clés et génère des questions fiables avec explications. Une fois connecté, il utilise aussi votre profil d’apprentissage IA pour s’adapter à votre niveau réel.',
      },
      {
        q: 'Puis-je modifier le quiz généré ?',
        a: 'Oui. L’éditeur permet de modifier le texte, les options, les réponses correctes, la difficulté, d’ajouter ou supprimer des questions et de sauvegarder en local ou dans le cloud.',
      },
      {
        q: 'Quelles langues sont prises en charge ?',
        a: 'L’interface et les quiz générés prennent en charge l’anglais, le français et l’arabe avec mise en page complète de droite à gauche (RTL).',
      },
      {
        q: 'Que puis-je exporter ?',
        a: 'Texte (.txt), PDF professionnel (version élève ou enseignant), JSON structuré et Word (.docx) modifiable selon votre formule.',
      },
      {
        q: 'Mes données sont-elles privées ?',
        a: 'Oui. En mode Invité, vos quiz restent stockés localement sur votre appareil. Lorsque vous vous connectez, vos quiz et votre profil IA sont synchronisés de manière privée sur votre compte cloud sécurisé, accessible uniquement par vous. Vos textes et images sont traités de façon sécurisée par notre moteur IA uniquement pour générer vos questions.',
      },
      {
        q: 'Quelle est la différence entre Invité, Gratuit et Pro ?',
        a: 'Le mode Invité (sans compte) offre 5 essais (quiz/images) jusqu’à 10 questions par requête en stockage local. Le Compte Gratuit débloque 25 quiz et images/mois, jusqu’à 20 questions par requête, les archives Cloud synchronisées et le profil IA personnalisé. Le Plan Pro supprime les limites mensuelles avec générations et images illimitées, jusqu’à 100 questions en une seule requête, archives cloud illimitées et tous les exports.',
      },
    ],
    footerNote: 'Conçu pour les apprenants, les enseignants et les équipes qui transforment le contenu en connaissances.',
  },
  dashboard: {
    welcome: 'Bon retour', welcomeSub: 'Transformez vos documents en quiz intelligents en minutes.',
    createNew: 'Créer un nouveau quiz', recentQuizzes: 'Quiz récents', viewAll: 'Pas encore de quiz — créez le premier.', noQuizzes: 'Aucun quiz',
    totalQuizzes: 'Total des quiz', totalQuestions: 'Total des questions', totalDocuments: 'Documents traités',
    quickActions: 'Actions rapides', openEditor: 'Ouvrir l’éditeur', search: 'Rechercher des quiz…',
    deleted: 'Quiz supprimé', backToDashboard: 'Retour au tableau de bord',
  },
  create: {
    title: 'Créer un nouveau quiz', subtitle: 'Transformez texte, documents ou images en quiz soigné.',
    step1: 'Ajoutez votre contenu', step1Desc: 'Collez du texte ou importez un document ou une image.',
    step2: 'Personnalisez votre quiz', step2Desc: 'Choisissez le nombre de questions, la difficulté, la langue et le type.',
    step3: 'Générez et exportez', step3Desc: 'Révisez vos questions, modifiez-les et exportez votre quiz.',
    textTab: 'Coller du texte', uploadTab: 'Importer un fichier',
    pasteHere: 'Collez ou tapez votre texte ici…', pasteHint: 'Astuce : collez notes de cours, articles, chapitres ou tout matériel d’étude.',
    pasteFromClipboard: 'Coller depuis le presse-papiers', clearText: 'Effacer',
    charCount: 'caractères', wordCount: 'mots',
    dropHere: 'Déposez votre fichier ici', dropHint: 'ou cliquez pour parcourir — PDF, DOCX, TXT, PNG, JPG, WEBP',
    browse: 'Parcourir les fichiers', supportedFormats: 'PDF, DOCX, TXT, PNG, JPG, WEBP', maxFileSize: 'Max 25 Mo',
    extracting: 'Traitement du document…', extractingHint: 'Préparation de votre fichier ou image pour l’analyse IA.',
    extractedText: 'Texte extrait', extractedStats: 'Statistiques d’extraction', words: 'mots', chars: 'caractères',
    removeFile: 'Retirer', useThisContent: 'Utiliser ce contenu',
    contentEmpty: 'Veuillez d’abord coller du texte ou importer un fichier.', contentTooShort: 'Le texte est trop court pour générer des questions pertinentes. Ajoutez au moins 20 caractères ou importez une image.',
    settings: 'Paramètres du quiz', settingsHint: 'Configurez la génération de votre quiz.',
    count: 'Nombre de questions', difficulty: 'Difficulté', type: 'Type de question', optionsCount: 'Options de réponse',
    language: 'Langue de sortie', audience: 'Public cible', style: 'Style de question',
    explanations: 'Explications', answerDisplay: 'Affichage des réponses', coverage: 'Couverture source',
    generate: 'Générer le quiz', generating: 'Génération…',
    back: 'Retour', next: 'Suivant',
    tooManyQuestions: 'Le contenu source peut ne pas supporter autant de questions uniques.', suggestedCount: 'Nous suggérons environ',
  },
  settings: {
    easy: 'Facile', medium: 'Moyen', hard: 'Difficile', mixed: 'Mixte',
    mcq: 'Choix multiple', truefalse: 'Vrai / Faux', multiselect: 'Sélection multiple', fillblank: 'Texte à trous',
    auto: 'Détection auto', english: 'Anglais', french: 'Français', arabic: 'Arabe',
    middleSchool: 'Collège', highSchool: 'Lycée', university: 'Université', professional: 'Professionnel', custom: 'Personnalisé',
    definition: 'Définition', conceptual: 'Conceptuel', analytical: 'Analytique', application: 'Application', exam: 'Style examen',
    none: 'Aucune', brief: 'Brèves', detailed: 'Détaillées',
    immediate: 'Afficher immédiatement', end: 'Cacher jusqu’à la fin',
    concepts: 'Concepts clés', distribute: 'Répartir uniformément', sections: 'Par section',
  },
  bloom: {
    label: 'Niveau de Bloom',
    remember: 'Mémoriser',
    understand: 'Comprendre',
    apply: 'Appliquer',
    analyze: 'Analyser',
    evaluate: 'Évaluer',
    create: 'Créer',
  },
  aiInsights: {
    lessonMatch: 'Pertinence avec le cours',
    predictedGrade20: 'Note estimée (/20)',
    confidenceRange: 'Intervalle prévu',
    readinessTitle: 'Préparation à l’examen',
    ready: 'Prêt pour l’examen',
    almost_ready: 'Presque prêt',
    needs_practice: 'Besoin de pratique',
    trustScore: 'Score de confiance',
    suspiciousFlag: 'Activité suspecte',
    reasons: {
      normal: 'Comportement normal',
      screenshot_or_copy_detected: 'Capture d’écran ou copie détectée',
      excessive_tab_switching: 'Changements d’onglet excessifs',
      impossibly_fast_high_score: 'Score élevé anormalement rapide',
      rapid_random_guessing: 'Réponses aléatoires rapides',
      anomalous_speed_score_pattern: 'Schéma vitesse/score inhabituel',
    },
  },
  editor: {
    title: 'Éditeur de quiz', subtitle: 'Révisez et affinez votre quiz généré.',
    question: 'Question', questionNum: 'Q',
    options: 'Options de réponse', correct: 'Correct', markCorrect: 'Marquer comme correct',
    explanation: 'Explication', source: 'Source', difficulty: 'Difficulté', type: 'Type',
    edit: 'Modifier', save: 'Enregistrer', cancel: 'Annuler',
    addOption: 'Ajouter une option', removeOption: 'Retirer',
    delete: 'Supprimer', duplicate: 'Dupliquer', regenerate: 'Régénérer',
    addQuestion: 'Ajouter une question', preview: 'Aperçu', export: 'Exporter',
    summary: 'Résumé', totalQuestions: 'Total des questions', typesDist: 'Types de questions', difficultyDist: 'Difficulté',
    withExplanations: 'Avec explications', sourceDoc: 'Document source',
    takeQuiz: 'Passer le quiz', saved: 'Enregistré', back: 'Retour',
    empty: 'Pas encore de questions', emptyHint: 'Générez un quiz ou ajoutez une question manuellement.',
    optionText: 'Texte de l’option', newQuestion: 'Nouvelle question', newOption: 'Nouvelle option',
    changeType: 'Changer le type',
    showAnswer: 'Afficher la réponse', answerRevealed: 'Réponse révélée', correctAnswer: 'Bonne réponse', incorrectAnswer: 'Mauvaise réponse',
    yourAnswer: 'Votre réponse', correctAnswerLabel: 'Réponse correcte',
  },
  quiz: {
    title: 'Passer le quiz', question: 'Question', of: 'sur',
    previous: 'Précédent', next: 'Suivant', submit: 'Soumettre le quiz',
    progress: 'Progression', time: 'Temps', score: 'Votre score',
    correct: 'Correct', incorrect: 'Incorrect', partial: 'Partiellement correct',
    explanations: 'Explications', review: 'Revoir les réponses', retake: 'Repasser', exit: 'Quitter',
    unanswered: 'Non répondu', resultTitle: 'Quiz terminé', resultMsg: 'Voici votre résultat.',
    showAnswers: 'Afficher les réponses', hideAnswers: 'Masquer les réponses',
    showAnswer: 'Afficher la réponse', answerRevealed: 'Réponse révélée', correctAnswer: 'Bonne réponse', incorrectAnswer: 'Mauvaise réponse',
  },
  export: {
    title: 'Exporter votre quiz', subtitle: 'Choisissez un format et les options de téléchargement.',
    chooseFormat: 'Choisir un format', txt: 'Texte', pdf: 'PDF', json: 'JSON', docx: 'Word',
    studentVersion: 'Version élève', teacherVersion: 'Version enseignant',
    includeAnswers: 'Inclure le corrigé', includeExplanations: 'Inclure les explications', includeSource: 'Inclure les références source',
    download: 'Télécharger', cancel: 'Annuler',
  },
  common: { light: 'Clair', dark: 'Sombre', saved: 'Enregistré', loading: 'Chargement…', error: 'Une erreur est survenue', close: 'Fermer', confirm: 'Confirmer', cancel: 'Annuler', delete: 'Supprimer', yes: 'Oui', no: 'Non' },
};

const ar: Translation = {
  appName: 'كويز فورج',
  tagline: 'حوّل أي محتوى إلى اختبارات ذكية',
  nav: { features: 'المميزات', howItWorks: 'كيف يعمل', faq: 'الأسئلة الشائعة', getStarted: 'ابدأ الآن', dashboard: 'لوحة التحكم' },
  hero: {
    headline: 'حوّل أي مستند إلى اختبارك القادم المميز.',
    subheadline: 'ارفع ملفات PDF أو مستندات Word أو صورًا، أو الصق نصك. دع الذكاء الاصطناعي يحوّل مادة تعلمك إلى اختبارات دقيقة ومخصصة لمستواك في ثوانٍ.',
    primaryCta: 'أنشئ اختبارك الأول',
    secondaryCta: 'استكشف المميزات',
    badge: 'منصة اختبارات مدعومة بالذكاء الاصطناعي',
    stat1: '+6', stat1Label: 'صيغ ملفات',
    stat2: '100', stat2Label: 'سؤال / طلب',
    stat3: '3', stat3Label: 'لغات',
  },
  landing: {
    featuresTitle: 'كل ما تحتاجه لبناء اختبارات أفضل',
    featuresSubtitle: 'من النصوص والصور إلى أرشيف سحابي منظم واختبارات مخصصة لمستواك، يتعامل كويز فورج مع كل خطوة.',
    f1Title: 'إدخال متعدد الصيغ ورؤية ذكية', f1Desc: 'الصق نصًا أو ارفع PDF أو Word أو صورًا. تُحلّل النصوص والصور التعليمية تلقائيًا بدقة عالية.',
    f2Title: 'توليد ذكي مخصص لمستواك', f2Desc: 'محرك ذكاء اصطناعي متعدد النماذج يكيّف الأسئلة حسب مستواك الدراسي وتخصصك عبر ملف التعلم الذكي.',
    f3Title: 'أرشيف سحابي ومحرر متكامل', f3Desc: 'جرّب محليًا كزائر أو سجّل دخولك لمزامنة اختباراتك سحابيًا عبر أجهزتك وتحريرها وتنظيمها بسهولة.',
    f4Title: 'وضع الاختبار التفاعلي', f4Desc: 'أدِّ الاختبار داخل كويز فورج مع مؤقت وتقييم فوري وشرح مفصل لكل سؤال.',
    f5Title: 'دعم متعدد اللغات', f5Desc: 'أنشئ اختبارات وتنقّل بالإنجليزية والفرنسية والعربية بتخطيط كامل من اليمين لليسار.',
    f6Title: 'تصدير احترافي', f6Desc: 'نزّل اختباراتك بصيغ TXT أو PDF (نسخة طالب أو معلم) أو JSON أو Word (.docx) قابل للتعديل.',
    formatsTitle: 'صيغ الملفات المدعومة',
    formatsSubtitle: 'أدخل محتواك بأي شكل متوفر لديك.',
    workflowTitle: 'ثلاث خطوات من المحتوى إلى الاختبار',
    workflowSubtitle: 'ابدأ فورًا كزائر، أو سجّل دخولك للاستفادة من الأرشيف السحابي والذكاء الاصطناعي المخصص.',
    step1: 'أضف محتواك', step1Desc: 'الصق نصًا أو ارفع مستندًا أو صورة. نقوم باستخراج المحتوى وتجهيزه تلقائيًا.',
    step2: 'خصّص اختبارك', step2Desc: 'اختر عدد الأسئلة (حتى 100 سؤال في Pro) والصعوبة واللغة ونوع السؤال.',
    step3: 'ولّد واحفظ وصدّر', step3Desc: 'راجع وحرّر اختباراتك، احفظها في أرشيفك السحابي، وصدّرها بصيغ TXT أو PDF أو JSON أو DOCX.',
    faqTitle: 'الأسئلة الشائعة',
    faqSubtitle: 'كل ما تريد معرفته قبل البدء.',
    faqs: [
      {
        q: 'ما أنواع الملفات التي يمكنني رفعها؟',
        a: 'ملفات PDF (نصية أو ممسوحة ضوئيًا)، وWord (.docx)، والملفات النصية (.txt)، والصور (PNG، JPG، WEBP). تُحلَّل الصور مباشرة عبر نماذج الرؤية الذكية (AI Vision) لاستخراج المفاهيم وتوليد أسئلة دقيقة.',
      },
      {
        q: 'كيف تُولّد الأسئلة؟',
        a: 'يعتمد كويز فورج على محرك ذكاء اصطناعي متعدد النماذج يحلّل نصوصك أو صورك ويستخرج المفاهيم الأساسية لبناء أسئلة دقيقة مع شروحاتها، ويتحقق من ارتباطها بالدرس ومستواها المعرفي تلقائيًا.',
      },
      {
        q: 'هل يمكنني تعديل الاختبار المولّد؟',
        a: 'نعم. يتيح لك المحرر تعديل نص السؤال والخيارات والإجابات الصحيحة والصعوبة، وإضافة أو حذف الأسئلة، وحفظ التعديلات محليًا أو في أرشيفك السحابي.',
      },
      {
        q: 'ما اللغات المدعومة؟',
        a: 'تدعم الواجهة والاختبارات المولّدة العربية والإنجليزية والفرنسية، مع دعم كامل لتخطيط اللغة العربية من اليمين إلى اليسار (RTL).',
      },
      {
        q: 'ما الذي يمكنني تصديره؟',
        a: 'ملفات نصية (.txt)، وملفات PDF احترافية (نسخة طالب أو معلم)، وملفات JSON منظمة، ومستندات Word (.docx) قابلة للتعديل حسب خطتك.',
      },
      {
        q: 'هل بياناتي خاصة؟',
        a: 'نعم. في وضع الزائر تُحفظ اختباراتك محليًا على جهازك فقط. وعند تسجيل الدخول، تتم مزامنة اختباراتك وملف التعلم الذكي بشكل خاص وآمن في حسابك السحابي بحيث لا يستطيع أحد غيرك الوصول إليها من أي جهاز. كما تُعالَج النصوص والصور بأمان عبر محرك الذكاء الاصطناعي لغرض توليد الأسئلة فقط.',
      },
      {
        q: 'ما الفرق بين وضع الزائر والحساب المجاني وخطة Pro؟',
        a: 'يمنحك وضع الزائر (بدون حساب) 5 تجارب للاختبارات والصور بحد أقصى 10 أسئلة في الطلب مع حفظ محلي. ويمنحك الحساب المجاني 25 اختبارًا وصورة شهريًا، وحتى 20 سؤالًا في الطلب الواحد، مع أرشيف سحابي متزامن وملف التعلم الذكي (AI Profile). أما خطة Pro فتمنحك عملاً بلا حدود شهرية للاختبارات والصور، وحتى 100 سؤال في طلب واحد، وأرشيفًا سحابيًا وملفات خاصة غير محدودة مع جميع مزايا التصدير والمشاركة.',
      },
    ],
    footerNote: 'صُمم للمتعلمين والمعلمين والفرق التي تحوّل المحتوى إلى معرفة.',
  },
  dashboard: {
    welcome: 'مرحبًا بعودتك', welcomeSub: 'حوّل مستنداتك إلى اختبارات ذكية في دقائق.',
    createNew: 'أنشئ اختبارًا جديدًا', recentQuizzes: 'الاختبارات الأخيرة', viewAll: 'لا اختبارات بعد — أنشئ أول اختبار.', noQuizzes: 'لا اختبارات',
    totalQuizzes: 'إجمالي الاختبارات', totalQuestions: 'إجمالي الأسئلة', totalDocuments: 'المستندات المعالجة',
    quickActions: 'إجراءات سريعة', openEditor: 'افتح المحرر', search: 'ابحث في الاختبارات…',
    deleted: 'حُذف الاختبار', backToDashboard: 'العودة إلى لوحة التحكم',
  },
  create: {
    title: 'أنشئ اختبارًا جديدًا', subtitle: 'حوّل النص أو المستندات أو الصور إلى اختبار متقن.',
    step1: 'أضف محتواك', step1Desc: 'الصق نصًا أو ارفع مستندًا أو صورة.',
    step2: 'خصّص اختبارك', step2Desc: 'اختر عدد الأسئلة والصعوبة واللغة ونوع السؤال.',
    step3: 'ولّد وصدّر', step3Desc: 'راجع أسئلتك وحررها وصدّر اختبارك.',
    textTab: 'الصق نصًا', uploadTab: 'ارفع ملفًا',
    pasteHere: 'الصق أو اكتب نصك هنا…', pasteHint: 'نصيحة: الصق ملاحظات المحاضرات أو المقالات أو فصول الكتب أو أي مادة دراسية.',
    pasteFromClipboard: 'الصق من الحافظة', clearText: 'مسح',
    charCount: 'حرف', wordCount: 'كلمة',
    dropHere: 'أفلت ملفك هنا', dropHint: 'أو انقر للتصفح — PDF، DOCX، TXT، PNG، JPG، WEBP',
    browse: 'تصفح الملفات', supportedFormats: 'PDF، DOCX، TXT، PNG، JPG، WEBP', maxFileSize: 'الحد الأقصى 25 ميجابايت',
    extracting: 'جاري معالجة المستند…', extractingHint: 'جاري تجهيز ملفك أو صورتك للتحليل بالذكاء الاصطناعي.',
    extractedText: 'النص المستخرج', extractedStats: 'إحصائيات الاستخراج', words: 'كلمات', chars: 'أحرف',
    removeFile: 'إزالة', useThisContent: 'استخدم هذا المحتوى',
    contentEmpty: 'يرجى لصق نص أو رفع ملف أولاً.', contentTooShort: 'النص قصير جدًا لتوليد أسئلة مفيدة. أضف 20 حرفًا على الأقل أو ارفع صورة.',
    settings: 'إعدادات الاختبار', settingsHint: 'اضبط طريقة توليد اختبارك.',
    count: 'عدد الأسئلة', difficulty: 'الصعوبة', type: 'نوع السؤال', optionsCount: 'خيارات الإجابة',
    language: 'لغة الإخراج', audience: 'الجمهور المستهدف', style: 'أسلوب السؤال',
    explanations: 'الشروح', answerDisplay: 'عرض الإجابات', coverage: 'تغطية المصدر',
    generate: 'ولّد الاختبار', generating: 'جاري التوليد…',
    back: 'رجوع', next: 'التالي',
    tooManyQuestions: 'قد لا يدعم المحتوى المصدر هذا العدد من الأسئلة الفريدة.', suggestedCount: 'نقترح حوالي',
  },
  settings: {
    easy: 'سهل', medium: 'متوسط', hard: 'صعب', mixed: 'مختلط',
    mcq: 'اختيار متعدد', truefalse: 'صحيح / خطأ', multiselect: 'تحديد متعدد', fillblank: 'ملء الفراغ',
    auto: 'كشف تلقائي', english: 'الإنجليزية', french: 'الفرنسية', arabic: 'العربية',
    middleSchool: 'الإعدادية', highSchool: 'الثانوية', university: 'الجامعة', professional: 'احترافي', custom: 'مخصص',
    definition: 'تعريفي', conceptual: 'مفاهيمي', analytical: 'تحليلي', application: 'تطبيقي', exam: 'أسلوب امتحان',
    none: 'بدون', brief: 'موجز', detailed: 'تفصيلي',
    immediate: 'إظهار فورًا', end: 'إخفاء حتى النهاية',
    concepts: 'المفاهيم الرئيسية', distribute: 'توزيع متساوٍ', sections: 'حسب القسم',
  },
  bloom: {
    label: 'مستوى بلوم',
    remember: 'تذكّر',
    understand: 'فهم',
    apply: 'تطبيق',
    analyze: 'تحليل',
    evaluate: 'تقييم',
    create: 'ابتكار',
  },
  aiInsights: {
    lessonMatch: 'نسبة الارتباط بالدرس',
    predictedGrade20: 'العلامة المتوقعة (/20)',
    confidenceRange: 'نطاق التوقع',
    readinessTitle: 'الجاهزية للامتحان',
    ready: 'جاهز للامتحان',
    almost_ready: 'جاهز تقريبًا',
    needs_practice: 'يحتاج إلى تدريب إضافي',
    trustScore: 'مؤشر النزاهة',
    suspiciousFlag: 'نشاط مشبوه',
    reasons: {
      normal: 'سلوك طبيعي',
      screenshot_or_copy_detected: 'تم رصد محاولة نسخ أو تصوير الشاشة',
      excessive_tab_switching: 'تكرار الخروج من نافذة الاختبار',
      impossibly_fast_high_score: 'إجابة سريعة جدًا مع علامة مرتفعة',
      rapid_random_guessing: 'نقر عشوائي سريع',
      anomalous_speed_score_pattern: 'نمط غير طبيعي بين السرعة والنتيجة',
    },
  },
  editor: {
    title: 'محرر الاختبار', subtitle: 'راجع وحسّن اختبارك المولّد.',
    question: 'سؤال', questionNum: 'س',
    options: 'خيارات الإجابة', correct: 'صحيح', markCorrect: 'حدد كصحيح',
    explanation: 'الشرح', source: 'المصدر', difficulty: 'الصعوبة', type: 'النوع',
    edit: 'تحرير', save: 'حفظ', cancel: 'إلغاء',
    addOption: 'إضافة خيار', removeOption: 'إزالة',
    delete: 'حذف', duplicate: 'نسخ', regenerate: 'إعادة التوليد',
    addQuestion: 'إضافة سؤال', preview: 'معاينة', export: 'تصدير',
    summary: 'ملخص', totalQuestions: 'إجمالي الأسئلة', typesDist: 'أنواع الأسئلة', difficultyDist: 'الصعوبة',
    withExplanations: 'مع الشروح', sourceDoc: 'المستند المصدر',
    takeQuiz: 'أدِّ الاختبار', saved: 'حُفظ', back: 'رجوع',
    empty: 'لا أسئلة بعد', emptyHint: 'ولّد اختبارًا أو أضف سؤالاً يدويًا.',
    optionText: 'نص الخيار', newQuestion: 'سؤال جديد', newOption: 'خيار جديد',
    changeType: 'تغيير النوع',
    showAnswer: 'إظهار الإجابة', answerRevealed: 'تم إظهار الإجابة', correctAnswer: 'إجابة صحيحة', incorrectAnswer: 'إجابة خاطئة',
    yourAnswer: 'إجابتك', correctAnswerLabel: 'الإجابة الصحيحة',
  },
  quiz: {
    title: 'أدِّ الاختبار', question: 'سؤال', of: 'من',
    previous: 'السابق', next: 'التالي', submit: 'إرسال الاختبار',
    progress: 'التقدم', time: 'الوقت', score: 'نتيجتك',
    correct: 'صحيح', incorrect: 'خطأ', partial: 'صحيح جزئيًا',
    explanations: 'الشروح', review: 'مراجعة الإجابات', retake: 'إعادة', exit: 'خروج',
    unanswered: 'لم يُجب', resultTitle: 'اكتمل الاختبار', resultMsg: 'إليك نتيجتك.',
    showAnswers: 'إظهار الإجابات', hideAnswers: 'إخفاء الإجابات',
    showAnswer: 'إظهار الإجابة', answerRevealed: 'تم إظهار الإجابة', correctAnswer: 'إجابة صحيحة', incorrectAnswer: 'إجابة خاطئة',
  },
  export: {
    title: 'صدّر اختبارك', subtitle: 'اختر صيغة وخيارات التنزيل.',
    chooseFormat: 'اختر صيغة', txt: 'نص', pdf: 'PDF', json: 'JSON', docx: 'Word',
    studentVersion: 'نسخة الطالب', teacherVersion: 'نسخة المعلم',
    includeAnswers: 'تضمين مفتاح الإجابات', includeExplanations: 'تضمين الشروح', includeSource: 'تضمين مراجع المصدر',
    download: 'تنزيل', cancel: 'إلغاء',
  },
  common: { light: 'فاتح', dark: 'داكن', saved: 'حُفظ', loading: 'جاري التحميل…', error: 'حدث خطأ', close: 'إغلاق', confirm: 'تأكيد', cancel: 'إلغاء', delete: 'حذف', yes: 'نعم', no: 'لا' },
};

export const translations: Record<Language, Translation> = { en, fr, ar };
export const isRtl = (lang: Language) => lang === 'ar';