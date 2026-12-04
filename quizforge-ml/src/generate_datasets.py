import os
import random
import numpy as np
import pandas as pd

SEED = 42
random.seed(SEED)
np.random.seed(SEED)

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
os.makedirs(DATA_DIR, exist_ok=True)


def generate_readiness_dataset(n_samples: int = 50_000) -> pd.DataFrame:
    """
    50,000 سجل محاكاة واقعية لـ 5 أنماط طلاب للتدريب على التنبؤ بالجاهزية والعلامة (/20)
    """
    archetypes = np.random.choice(
        ["high_achiever", "improving", "average", "crammer", "struggling"],
        size=n_samples,
        p=[0.18, 0.22, 0.30, 0.15, 0.15],
    )

    attempts_count = np.zeros(n_samples, dtype=int)
    avg_score = np.zeros(n_samples)
    best_score = np.zeros(n_samples)
    recent_trend = np.zeros(n_samples)
    avg_sec_per_q = np.zeros(n_samples)
    streak_days = np.zeros(n_samples, dtype=int)
    hard_q_ratio = np.zeros(n_samples)

    for idx, arch in enumerate(archetypes):
        if arch == "high_achiever":
            attempts_count[idx] = np.random.randint(15, 80)
            avg_score[idx] = np.clip(np.random.normal(86, 7), 65, 100)
            recent_trend[idx] = np.clip(np.random.normal(3, 5), -10, 15)
            avg_sec_per_q[idx] = np.clip(np.random.normal(28, 9), 12, 60)
            streak_days[idx] = int(np.clip(np.random.normal(18, 10), 3, 60))
            hard_q_ratio[idx] = np.clip(np.random.beta(4, 2), 0.2, 1.0)
        elif arch == "improving":
            attempts_count[idx] = np.random.randint(6, 40)
            avg_score[idx] = np.clip(np.random.normal(66, 12), 35, 92)
            recent_trend[idx] = np.clip(np.random.normal(14, 7), 2, 35)
            avg_sec_per_q[idx] = np.clip(np.random.normal(36, 12), 14, 80)
            streak_days[idx] = int(np.clip(np.random.normal(9, 6), 1, 35))
            hard_q_ratio[idx] = np.clip(np.random.beta(2.5, 2.5), 0.1, 0.9)
        elif arch == "average":
            attempts_count[idx] = np.random.randint(3, 30)
            avg_score[idx] = np.clip(np.random.normal(60, 13), 25, 88)
            recent_trend[idx] = np.clip(np.random.normal(0, 9), -20, 20)
            avg_sec_per_q[idx] = np.clip(np.random.normal(42, 16), 10, 100)
            streak_days[idx] = int(np.clip(np.random.exponential(4), 0, 25))
            hard_q_ratio[idx] = np.clip(np.random.beta(2, 3), 0.0, 0.8)
        elif arch == "crammer":
            attempts_count[idx] = np.random.randint(1, 8)
            avg_score[idx] = np.clip(np.random.normal(55, 16), 20, 90)
            recent_trend[idx] = np.clip(np.random.normal(5, 12), -20, 25)
            avg_sec_per_q[idx] = np.clip(np.random.normal(22, 10), 6, 55)
            streak_days[idx] = int(np.random.choice([0, 1, 2], p=[0.5, 0.35, 0.15]))
            hard_q_ratio[idx] = np.clip(np.random.beta(1.5, 3.5), 0.0, 0.7)
        else:  # struggling
            attempts_count[idx] = np.random.randint(1, 20)
            avg_score[idx] = np.clip(np.random.normal(36, 12), 5, 65)
            recent_trend[idx] = np.clip(np.random.normal(-6, 10), -35, 12)
            avg_sec_per_q[idx] = np.clip(np.random.normal(55, 25), 5, 130)
            streak_days[idx] = int(np.clip(np.random.exponential(1.5), 0, 10))
            hard_q_ratio[idx] = np.clip(np.random.beta(1.2, 4.0), 0.0, 0.6)

        best_score[idx] = np.clip(
            avg_score[idx] + np.random.uniform(2, 22), avg_score[idx], 100
        )

    mistakes_ratio = np.clip(
        (100 - avg_score) / 100.0 + np.random.normal(0, 0.045, size=n_samples), 0.0, 1.0
    )

    # تفاعلات غير خطية واقعية (تأثير الإرهاق، عائد الممارسة، ثبات المراجعة، وصعوبة الأسئلة)
    speed_factor = np.where(
        (avg_sec_per_q >= 16) & (avg_sec_per_q <= 55),
        4.5,
        np.where(avg_sec_per_q < 10, -8.0, -4.0),
    )
    practice_factor = np.minimum(9.5, np.log1p(attempts_count) * 2.3)
    streak_factor = np.minimum(7.0, np.sqrt(streak_days) * 1.15)
    hard_mastery = (avg_score / 100.0) * hard_q_ratio * 9.0
    consistency_gap = -0.12 * (best_score - avg_score)

    true_readiness = (
        0.66 * avg_score
        + 0.14 * best_score
        + 0.20 * recent_trend
        + practice_factor
        + streak_factor
        + hard_mastery
        + speed_factor
        + consistency_gap
        - 9.5 * mistakes_ratio
        + np.random.normal(0, 3.2, size=n_samples)
    )

    readiness_pct = np.clip(true_readiness, 5.0, 99.0)
    grade_20 = np.round((readiness_pct / 100.0) * 20.0, 2)

    df = pd.DataFrame(
        {
            "attempts_count": attempts_count,
            "avg_score": np.round(avg_score, 2),
            "best_score": np.round(best_score, 2),
            "recent_trend": np.round(recent_trend, 2),
            "avg_sec_per_q": np.round(avg_sec_per_q, 2),
            "streak_days": streak_days,
            "mistakes_ratio": np.round(mistakes_ratio, 3),
            "hard_q_ratio": np.round(hard_q_ratio, 3),
            "readiness_pct": np.round(readiness_pct, 2),
            "grade_20": grade_20,
        }
    )

    out_path = os.path.join(DATA_DIR, "readiness_dataset.csv")
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"[OK] Saved {len(df):,} rows -> {out_path}")
    return df


def generate_bloom_questions_dataset(target_size: int = 20_000) -> pd.DataFrame:
    """
    20,000 سؤال متنوع عبر 8 مجالات أكاديمية و 3 لغات (عربي، فرنسي، إنجليزي)
    مع تنويع المقدمات والسياقات والقيود لضمان التعميم الحقيقي
    """
    topics = {
        "en": [
            "binary search trees", "dynamic programming", "TCP congestion control", "SQL normalization",
            "RESTful APIs", "hash collision resolution", "deadlock prevention", "garbage collection",
            "photosynthesis", "DNA transcription", "mitochondrial respiration", "enzyme kinetics",
            "immune response", "action potentials", "cardiac cycle", "renal filtration",
            "Newton's laws", "entropy and enthalpy", "electromagnetic induction", "quantum tunneling",
            "Laplace transforms", "eigenvalues and eigenvectors", "Bayes' theorem", "gradient descent",
            "monetary policy", "price elasticity", "game theory equilibria", "market failure",
            "constitutional law", "contract liability", "thermal conductivity", "signal modulation",
            "neural network backpropagation", "compiler lexical analysis", "cryptographic hashing",
        ],
        "fr": [
            "les arbres binaires de recherche", "la programmation dynamique", "le protocole TCP/IP",
            "la normalisation SQL", "les tables de hachage", "la gestion des interblocages",
            "la photosynthèse", "la réplication de l'ADN", "la respiration cellulaire",
            "la cinétique enzymatique", "le potentiel d'action", "le cycle cardiaque",
            "les lois de Newton", "la deuxième loi de la thermodynamique", "l'induction électromagnétique",
            "les transformées de Laplace", "les valeurs propres", "le théorème de Bayes",
            "la descente de gradient", "la politique monétaire", "l'élasticité-prix",
            "la théorie des jeux", "le droit constitutionnel", "la responsabilité contractuelle",
            "la conductivité thermique", "la rétropropagation du gradient", "le chiffrement RSA",
            "les réseaux de neurones convolutifs", "les systèmes d'exploitation temps réel",
        ],
        "ar": [
            "الأشجار الثنائية للبحث", "البرمجة الديناميكية", "بروتوكول TCP/IP", "تطبيع قواعد البيانات SQL",
            "جداول التجزئة", "منع الجمود في أنظمة التشغيل", "التركيب الضوئي", "تضاعف الحمض النووي",
            "التنفس الخلوي", "حركية الإنزيمات", "الاستجابة المناعية", "كمون العمل العصبي",
            "الدورة القلبية", "الترشيح الكلوي", "قوانين نيوتن", "القانون الثاني للديناميكا الحرارية",
            "التحريض الكهرومغناطيسي", "تحويل لابلاس", "القيم الذاتية للمصفوفات", "مبرهنة بايز",
            "خوارزمية الانحدار التدريجي", "السياسة النقدية", "مرونة الطلب السعرية", "نظرية الألعاب",
            "القانون الدستوري", "المسؤولية العقدية", "الناقلية الحرارية", "تشفير البيانات غير المتماثل",
            "الشبكات العصبية العميقة", "تحليل الخوارزميات والتعقيد الزمني",
        ],
    }

    prefixes = {
        "en": [
            "", "", "",
            "In the context of this chapter, ",
            "Based on standard theory, ",
            "Consider a practical system: ",
            "During a laboratory experiment, ",
            "According to the lecture notes, ",
            "In an advanced scenario, ",
        ],
        "fr": [
            "", "", "",
            "Dans le cadre de ce chapitre, ",
            "Selon le cours, ",
            "Dans un cas pratique, ",
            "Lors d'une expérience, ",
            "En considérant les hypothèses de base, ",
            "Dans un contexte industriel, ",
        ],
        "ar": [
            "", "", "",
            "في إطار هذا الفصل، ",
            "بناءً على ما ورد في الدرس، ",
            "في حالة تطبيقية واقعية، ",
            "أثناء تجربة مخبرية، ",
            "وفقاً للنظرية الأساسية، ",
            "عند دراسة نظام متكامل، ",
        ],
    }

    suffixes = {
        "en": [
            "", "", "",
            " under ideal conditions.",
            " for a large-scale input.",
            " when resources are strictly limited.",
            " compared to the baseline model.",
            " with clear justification.",
        ],
        "fr": [
            "", "", "",
            " dans des conditions idéales.",
            " pour un grand volume de données.",
            " lorsque les ressources sont limitées.",
            " par rapport au modèle classique.",
            " en justifiant votre réponse.",
        ],
        "ar": [
            "", "", "",
            " في الظروف المثالية.",
            " عند التعامل مع بيانات ضخمة.",
            " في حال محدودية الموارد المتاحة.",
            " مقارنةً بالطريقة التقليدية.",
            " مع تعليل الإجابة.",
        ],
    }

    templates = {
        "remember": {
            "en": [
                "What is the exact definition of {t}?",
                "Which term best corresponds to {t}?",
                "List the primary components involved in {t}.",
                "Identify the standard symbol or unit associated with {t}.",
                "Name the main phases of {t}.",
                "State the fundamental rule governing {t}.",
                "Which of the following accurately defines {t}?",
                "Recall the core property that characterizes {t}.",
            ],
            "fr": [
                "Quelle est la définition exacte de {t} ?",
                "Quel terme correspond précisément à {t} ?",
                "Citez les composants principaux de {t}.",
                "Identifiez l'unité ou le symbole associé à {t}.",
                "Nommez les étapes essentielles de {t}.",
                "Rappelez la règle fondamentale qui régit {t}.",
                "Laquelle des propositions suivantes définit correctement {t} ?",
            ],
            "ar": [
                "ما هو التعريف الدقيق لمفهوم {t}؟",
                "ما المصطلح العلمي الذي يعبّر عن {t}؟",
                "اذكر المكونات الأساسية التي تدخل في {t}.",
                "حدّد الرمز أو الوحدة القياسية المرتبطة بـ {t}.",
                "سمِّ المراحل الرئيسية التي يمر بها {t}.",
                "اختر العبارة التي تعرّف {t} بشكل صحيح.",
                "ما هي الخاصية الأولية التي تميز {t}؟",
            ],
        },
        "understand": {
            "en": [
                "Explain in clear terms how {t} operates.",
                "Summarize the underlying principle behind {t}.",
                "Why is {t} considered essential in this discipline?",
                "Describe how {t} relates to overall system stability.",
                "Interpret the main takeaway illustrated by {t}.",
                "Distinguish the general role of {t} from related concepts.",
                "What does {t} imply about the behavior of the process?",
                "Paraphrase the core mechanism of {t}.",
            ],
            "fr": [
                "Expliquez clairement le mécanisme de fonctionnement de {t}.",
                "Résumez le principe fondamental derrière {t}.",
                "Pourquoi {t} est-il indispensable dans ce domaine ?",
                "Décrivez la relation entre {t} et la stabilité globale.",
                "Interprétez l'idée principale illustrée par {t}.",
                "Quelle affirmation explique le mieux le rôle de {t} ?",
                "Que signifie {t} concernant l'évolution du phénomène ?",
            ],
            "ar": [
                "اشرح بأسلوب واضح كيف تعمل آلية {t}.",
                "لخّص المبدأ الأساسي الذي يقوم عليه {t}.",
                "لماذا يُعد {t} عنصراً جوهرياً في هذا التخصص؟",
                "صف العلاقة بين {t} واستقرار النظام العام.",
                "فسّر الفكرة الرئيسية التي يوضحها مفهوم {t}.",
                "أي العبارات التالية توضّح بشكل أفضل الهدف من {t}؟",
                "ماذا نستنتج من دور {t} في سلوك العملية؟",
            ],
        },
        "apply": {
            "en": [
                "Calculate the exact output when applying {t} to the given values.",
                "Solve the following numerical exercise using {t}.",
                "Demonstrate how to implement {t} to resolve this fault.",
                "Compute the final state after executing {t} for three iterations.",
                "Use {t} to determine the required parameter in this scenario.",
                "Apply the equations of {t} to predict the measured result.",
                "Construct a valid step-by-step solution utilizing {t}.",
                "Given the input table, execute {t} and find the resulting value.",
            ],
            "fr": [
                "Calculez le résultat exact en appliquant {t} aux valeurs données.",
                "Résolvez l'exercice numérique suivant à l'aide de {t}.",
                "Montrez comment implémenter {t} pour corriger cette anomalie.",
                "Déterminez l'état final après avoir exécuté {t} sur cet exemple.",
                "Utilisez {t} pour trouver le paramètre manquant dans ce scénario.",
                "Appliquez les formules de {t} afin d'obtenir la valeur attendue.",
                "Construisez une solution étape par étape en utilisant {t}.",
            ],
            "ar": [
                "احسب القيمة الناتجة بدقة عند تطبيق {t} على المعطيات التالية.",
                "حل التمرين الحسابي التالي باستخدام قواعد {t}.",
                "طبّق خطوات {t} لإيجاد الحل العملي لهذه المشكلة.",
                "أوجد الحالة النهائية بعد تنفيذ {t} على المثال المعطى.",
                "استخدم مبادئ {t} لتحديد المعامل المطلوب في هذه الوضعية.",
                "احسب المخرجات المتوقعة بعد إجراء عملية {t} على الجدول التالي.",
                "نفّذ خوارزمية أو قاعدة {t} للوصول إلى النتيجة الصحيحة.",
            ],
        },
        "analyze": {
            "en": [
                "Compare and contrast {t} with competing approaches regarding time-space trade-offs.",
                "Analyze why {t} degrades under extreme boundary conditions and diagnose the cause.",
                "Evaluate the architectural consequences of replacing {t} in production.",
                "Critically examine the hidden assumptions and bottlenecks of {t}.",
                "Deduce what would happen if the core invariant of {t} were violated.",
                "Investigate the root cause of failure when {t} encounters noisy inputs.",
                "Justify which variant of {t} yields optimal reliability under strict constraints.",
                "Deconstruct the interaction between {t} and concurrent bottlenecks.",
            ],
            "fr": [
                "Comparez {t} aux approches concurrentes en termes de compromis et de complexité.",
                "Analysez pourquoi {t} échoue dans les cas limites et identifiez la cause racine.",
                "Évaluez les conséquences critiques du remplacement de {t} dans un système réel.",
                "Examinez de manière critique les hypothèses cachées et les limites de {t}.",
                "Déduisez ce qui se produirait si l'invariant principal de {t} était violé.",
                "Diagnostiquez l'origine du dysfonctionnement de {t} face à des données bruitées.",
                "Justifiez quelle variante de {t} offre la meilleure fiabilité sous contrainte.",
            ],
            "ar": [
                "قارن بين {t} والبدائل المنافسة من حيث التعقيد والمزايا والقيود.",
                "حلّل سبب تدهور أداء {t} في الحالات الحدية واستنتج السبب الجذري.",
                "قيّم الأثر البنيوي لاستبدال {t} داخل نظام حقيقي واسع النطاق.",
                "افحص بشكل نقدي الافتراضات الخفية ونقاط الاختناق في {t}.",
                "استنتج ما الذي سيحدث إذا اختلّ الشرط الجوهري لعمل {t}.",
                "شخّص مصدر الخطأ عند تعرّض {t} لمدخلات مشوّشة أو غير متوازنة.",
                "برّر أي نسخة من {t} تحقق أعلى كفاءة وموثوقية تحت القيود المفروضة.",
            ],
        },
    }

    bloom_levels = ["remember", "understand", "apply", "analyze"]
    langs = ["en", "fr", "ar"]
    rows = []

    for _ in range(target_size):
        lang = random.choice(langs)
        bloom = random.choice(bloom_levels)
        topic = random.choice(topics[lang])
        tpl = random.choice(templates[bloom][lang])
        pref = random.choice(prefixes[lang])
        suff = random.choice(suffixes[lang])

        core = tpl.format(t=topic)
        if suff:
            # إزالة علامة الترقيم النهائية قبل إضافة اللاحقة ثم إعادتها
            end_char = core[-1] if core[-1] in ".?؟" else ""
            body = core[:-1] if end_char else core
            text = f"{pref}{body}{suff[:-1]}{end_char}"
        else:
            text = f"{pref}{core}"

        # تحديد الصعوبة بشكل واقعي مرتبط بمستوى بلوم وطول/تعقيد السؤال
        if bloom == "remember":
            diff = "medium" if (suff and random.random() < 0.15) else "easy"
        elif bloom == "understand":
            r = random.random()
            diff = "easy" if r < 0.2 else ("hard" if r > 0.88 else "medium")
        elif bloom == "apply":
            diff = "hard" if (suff or random.random() < 0.35) else "medium"
        else:  # analyze
            diff = "medium" if random.random() < 0.12 else "hard"

        rows.append({"text": text.strip(), "bloom": bloom, "difficulty": diff, "lang": lang})

    df = pd.DataFrame(rows).drop_duplicates(subset=["text"]).reset_index(drop=True)
    out_path = os.path.join(DATA_DIR, "bloom_questions.csv")
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"[OK] Saved {len(df):,} unique rows -> {out_path}")
    return df


def generate_classroom_behavior_dataset(n_normal: int = 23_125, n_anomalies: int = 1_875) -> pd.DataFrame:
    """
    25,000 محاولة في غرفة الصف: طلاب طبيعيون (بما فيهم المتفوق السريع) + 4 أنماط غش/شذوذ
    """
    rows = []

    # 1. طلاب طبيعيون (عاديون + متفوقون سريعون + متأنّون بطيئون)
    for _ in range(n_normal):
        total_q = int(np.random.choice([5, 10, 15, 20, 25, 30, 40, 50]))
        profile = random.random()
        if profile < 0.20:
            # طالب متفوق وسريع بشكل معقول (طبيعي وليس غشاشاً)
            sec_per_q = float(np.clip(np.random.normal(18, 4), 10, 30))
            percentage = float(np.clip(np.random.normal(88, 7), 70, 100))
        elif profile < 0.80:
            # طالب متوسط
            sec_per_q = float(np.clip(np.random.normal(38, 12), 14, 75))
            percentage = float(np.clip(np.random.normal(64, 17), 15, 98))
        else:
            # طالب بطيء ومتأنٍّ
            sec_per_q = float(np.clip(np.random.normal(68, 16), 40, 120))
            percentage = float(np.clip(np.random.normal(58, 19), 10, 95))

        duration_sec = int(total_q * sec_per_q)
        score_speed_ratio = percentage / max(sec_per_q, 1.0)
        rows.append(
            {
                "total_questions": total_q,
                "percentage": round(percentage, 2),
                "duration_seconds": duration_sec,
                "sec_per_question": round(sec_per_q, 2),
                "score_speed_ratio": round(score_speed_ratio, 3),
                "is_anomaly_label": 0,
            }
        )

    # 2. أنماط الشذوذ والغش
    for _ in range(n_anomalies):
        total_q = int(np.random.choice([10, 15, 20, 25, 30, 40]))
        kind = random.random()
        if kind < 0.55:
            # نسخ إجابات جاهزة / بوت: علامة عالية جداً في وقت خارق
            sec_per_q = float(np.random.uniform(0.9, 4.5))
            percentage = float(np.random.uniform(88, 100))
        elif kind < 0.80:
            # نقر عشوائي سريع لإنهاء الاختبار فوراً
            sec_per_q = float(np.random.uniform(0.6, 2.8))
            percentage = float(np.random.uniform(0, 28))
        else:
            # تسريب إجابات جزئي (سريع جداً مع علامة فوق 75%)
            sec_per_q = float(np.random.uniform(2.0, 5.5))
            percentage = float(np.random.uniform(76, 95))

        duration_sec = max(3, int(total_q * sec_per_q))
        score_speed_ratio = percentage / max(sec_per_q, 0.5)
        rows.append(
            {
                "total_questions": total_q,
                "percentage": round(percentage, 2),
                "duration_seconds": duration_sec,
                "sec_per_question": round(sec_per_q, 2),
                "score_speed_ratio": round(score_speed_ratio, 3),
                "is_anomaly_label": 1,
            }
        )

    df = pd.DataFrame(rows).sample(frac=1, random_state=SEED).reset_index(drop=True)
    out_path = os.path.join(DATA_DIR, "classroom_behavior.csv")
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"[OK] Saved {len(df):,} rows -> {out_path}")
    return df


if __name__ == "__main__":
    print("=== Generating Large-Scale QuizForge ML Datasets (95,000+ rows) ===")
    generate_readiness_dataset()
    generate_bloom_questions_dataset()
    generate_classroom_behavior_dataset()
    print("=== Done! ===")