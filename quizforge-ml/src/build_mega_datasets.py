import os
import re
import numpy as np
import pandas as pd

SEED = 42
np.random.seed(SEED)

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)


def build_mega_readiness_dataset(n_samples: int = 500_000) -> None:
    """500,000 سجل تدريبي مع تفاعلات غير خطية وحالات حدية واقعية"""
    arch = np.random.choice(6, size=n_samples, p=[0.16, 0.20, 0.28, 0.14, 0.14, 0.08])

    attempts_count = np.select(
        [arch == 0, arch == 1, arch == 2, arch == 3, arch == 4, arch == 5],
        [
            np.random.randint(18, 120, n_samples),  # متفوق منتظم
            np.random.randint(6, 50, n_samples),    # متطور بسرعة
            np.random.randint(3, 40, n_samples),    # متوسط
            np.random.randint(1, 9, n_samples),     # مراجع ليلة الامتحان
            np.random.randint(1, 25, n_samples),    # متعثر
            np.random.randint(10, 60, n_samples),   # متذبذب (نتائج غير مستقرة)
        ],
    )

    avg_score = np.select(
        [arch == 0, arch == 1, arch == 2, arch == 3, arch == 4, arch == 5],
        [
            np.clip(np.random.normal(87, 6.5, n_samples), 65, 100),
            np.clip(np.random.normal(67, 11.5, n_samples), 35, 93),
            np.clip(np.random.normal(60, 13.0, n_samples), 22, 88),
            np.clip(np.random.normal(54, 17.0, n_samples), 15, 92),
            np.clip(np.random.normal(35, 12.0, n_samples), 5, 65),
            np.clip(np.random.normal(62, 18.0, n_samples), 20, 95),
        ],
    )

    best_gap = np.where(
        arch == 5,
        np.random.uniform(12, 35, n_samples),
        np.random.uniform(2, 20, n_samples),
    )
    best_score = np.clip(avg_score + best_gap, avg_score, 100)

    recent_trend = np.select(
        [arch == 0, arch == 1, arch == 2, arch == 3, arch == 4, arch == 5],
        [
            np.clip(np.random.normal(2.5, 4.5, n_samples), -12, 15),
            np.clip(np.random.normal(14.5, 7.0, n_samples), 1, 38),
            np.clip(np.random.normal(0.0, 9.0, n_samples), -22, 22),
            np.clip(np.random.normal(4.0, 13.0, n_samples), -25, 28),
            np.clip(np.random.normal(-6.5, 10.0, n_samples), -38, 12),
            np.clip(np.random.normal(-2.0, 18.0, n_samples), -35, 35),
        ],
    )

    avg_sec_per_q = np.select(
        [arch == 0, arch == 1, arch == 2, arch == 3, arch == 4, arch == 5],
        [
            np.clip(np.random.normal(27, 8, n_samples), 11, 60),
            np.clip(np.random.normal(36, 12, n_samples), 13, 85),
            np.clip(np.random.normal(42, 16, n_samples), 10, 105),
            np.clip(np.random.normal(21, 10, n_samples), 5, 55),
            np.clip(np.random.normal(58, 26, n_samples), 5, 140),
            np.clip(np.random.normal(34, 19, n_samples), 7, 110),
        ],
    )

    streak_days = np.select(
        [arch == 0, arch == 1, arch == 2, arch == 3, arch == 4, arch == 5],
        [
            np.clip(np.random.normal(20, 11, n_samples), 3, 90),
            np.clip(np.random.normal(10, 6, n_samples), 1, 40),
            np.clip(np.random.exponential(4.5, n_samples), 0, 30),
            np.random.randint(0, 3, n_samples),
            np.clip(np.random.exponential(1.5, n_samples), 0, 12),
            np.clip(np.random.exponential(3.0, n_samples), 0, 20),
        ],
    ).astype(int)

    hard_q_ratio = np.where(
        arch == 0, np.clip(np.random.beta(4.2, 2.0, n_samples), 0.2, 1.0),
        np.where(
            arch == 1, np.clip(np.random.beta(2.6, 2.4, n_samples), 0.1, 0.92),
            np.clip(np.random.beta(1.8, 3.2, n_samples), 0.0, 0.85),
        ),
    )

    mistakes_ratio = np.clip((100 - avg_score) / 100.0 + np.random.normal(0, 0.04, n_samples), 0.0, 1.0)

    # معادلة جاهزية غير خطية متقدمة
    speed_factor = np.where(
        (avg_sec_per_q >= 16) & (avg_sec_per_q <= 55), 4.5,
        np.where(avg_sec_per_q < 10, -8.5, -4.2),
    )
    practice_factor = np.minimum(10.0, np.log1p(attempts_count) * 2.35)
    streak_factor = np.minimum(7.5, np.sqrt(streak_days) * 1.15)
    hard_mastery = (avg_score / 100.0) * hard_q_ratio * 9.5
    consistency_penalty = -0.14 * (best_score - avg_score)
    trend_effect = np.tanh(recent_trend / 20.0) * 6.5

    true_readiness = (
        0.65 * avg_score
        + 0.14 * best_score
        + trend_effect
        + practice_factor
        + streak_factor
        + hard_mastery
        + speed_factor
        + consistency_penalty
        - 9.5 * mistakes_ratio
        + np.random.normal(0, 2.6, n_samples)
    )

    readiness_pct = np.clip(true_readiness, 5.0, 99.0)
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
            "grade_20": np.round((readiness_pct / 100.0) * 20.0, 2),
        }
    )

    out_path = os.path.join(DATA_DIR, "readiness_dataset.csv")
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"[1/3] Saved {len(df):,} rows -> {out_path}")


def _infer_bloom(text: str, default_diff: str) -> str:
    q = text.lower()
    # Analyze (EN / FR / AR)
    if re.search(
        r"(\b(compare|contrast|analyze|evaluate|critique|justify|deduce|infer|hypothesis|best explains why|most likely cause|conclude|implication|flaw|weakness)\b"
        r"|\b(comparer|analyser|évaluer|justifier|déduire|critiquer|pourquoi.*échoue)\b"
        r"|(قارن|حلّل|حلل|قيّم|قيم|استنتج|برّر|علّل|السبب الجذري|نقاط الضعف))",
        q,
    ):
        return "analyze"
    # Apply (EN / FR / AR)
    if re.search(
        r"(\b(calculate|compute|solve|how many|how much|what would happen if|predict|suppose|given that|if a |find the value|apply|implement|output of)\b"
        r"|\b(calculer|résoudre|combien|appliquez|déterminez la valeur|si un)\b"
        r"|(احسب|أوجد|حل التمرين|حل المسألة|طبّق|طبق|المخرجات|كم عدد|إذا كان))",
        q,
    ):
        return "apply"
    # Understand (EN / FR / AR)
    if re.search(
        r"(\b(explain|why does|why do|describe|summarize|how does|how do|main purpose|best describes|meaning of|according to the passage|author)\b"
        r"|\b(expliquer|pourquoi|décrire|résumer|comment fonctionne|quel est le rôle)\b"
        r"|(اشرح|لماذا|صف |لخّص|لخص|فسّر|فسر|ما الهدف|كيف تعمل))",
        q,
    ):
        return "understand"
    # Remember (EN / FR / AR)
    if re.search(
        r"(\b(what is|which of the following is|define|name the|called|known as|unit of|symbol for|who |when was|where is)\b"
        r"|\b(quelle est|qui a|quand|où se|définir|citez|nommez)\b"
        r"|(ما هو|ما هي|من هو|متى|أين|عرّف|اذكر|سمّ|المصطلح))",
        q,
    ):
        return "remember"

    return "analyze" if default_diff == "hard" else ("understand" if default_diff == "medium" else "remember")


def build_mega_bloom_dataset() -> None:
    """سحب +100,000 سؤال حقيقي من مجموعات عالمية (EN / FR / AR) ودمجها"""
    existing_path = os.path.join(DATA_DIR, "bloom_questions.csv")
    frames = []
    if os.path.exists(existing_path):
        base_df = pd.read_csv(existing_path)
        frames.append(base_df[["text", "bloom", "difficulty", "lang"]])
        print(f"    Base dataset loaded: {len(base_df):,} rows.")

    from datasets import load_dataset

    def collect(name: str, loader, col: str, lang: str, default_diff: str, max_items: int = 50000):
        try:
            print(f"    Fetching {name} ...")
            ds = loader()
            rows = []
            for idx, item in enumerate(ds):
                if idx >= max_items:
                    break
                q_text = str(item.get(col, "")).strip()
                if len(q_text) < 12 or len(q_text) > 500:
                    continue
                b = _infer_bloom(q_text, default_diff)
                d = default_diff
                if default_diff == "auto":
                    d = "easy" if b == "remember" else ("hard" if b == "analyze" else "medium")
                rows.append({"text": q_text, "bloom": b, "difficulty": d, "lang": lang})
            if rows:
                frames.append(pd.DataFrame(rows))
                print(f"      -> Added {len(rows):,} real questions from {name}")
        except Exception as e:
            print(f"      [SKIP] {name}: {e}")

    # 1. MMLU (57 تخصصاً جامعياً وثانوياً)
    collect("MMLU (57 University Subjects)", lambda: load_dataset("cais/mmlu", "all", split="test+validation+dev"), "question", "en", "hard", 25000)
    # 2. OpenBookQA
    collect("OpenBookQA", lambda: load_dataset("allenai/openbookqa", "main", split="train+validation+test"), "question_stem", "en", "medium", 10000)
    # 3. RACE (أسئلة فهم وتحليل امتحانية — Middle = medium, High = hard)
    collect("RACE-Middle", lambda: load_dataset("ehovy/race", "middle", split="train+validation+test"), "question", "en", "medium", 22000)
    collect("RACE-High", lambda: load_dataset("ehovy/race", "high", split="train+validation+test"), "question", "en", "hard", 25000)
    # 4. PIAF (أسئلة حقيقية باللغة الفرنسية)
    collect("PIAF (French Real QA)", lambda: load_dataset("etalab-ia/piaf", split="train"), "question", "fr", "auto", 10000)
    # 5. XQuAD Arabic & French (أسئلة حقيقية بالعربية والفرنسية)
    collect("XQuAD Arabic", lambda: load_dataset("google/xquad", "xquad.ar", split="validation"), "question", "ar", "auto", 5000)
    collect("XQuAD Greek/FR fallback", lambda: load_dataset("google/xquad", "xquad.en", split="validation"), "question", "en", "auto", 2000)

    merged = (
        pd.concat(frames, ignore_index=True)
        .dropna(subset=["text", "bloom", "difficulty"])
        .drop_duplicates(subset=["text"])
        .sample(frac=1, random_state=SEED)
        .reset_index(drop=True)
    )
    merged.to_csv(existing_path, index=False, encoding="utf-8-sig")
    print(f"[2/3] Saved {len(merged):,} TOTAL unique real+multilingual questions -> {existing_path}")


def build_mega_classroom_dataset(n_normal: int = 270_000, n_anomalies: int = 30_000) -> None:
    """
    300,000 محاولة في غرفة الصف تتضمن حالات حدّية صعبة (Hard Borderline Cases)
    حتى يتعلم النموذج التمييز الحقيقي دون Overfitting
    """
    # 1. طلاب طبيعيون (بما فيهم متفوقون سريعون جداً وحالات متداخلة)
    n_q = np.random.choice([5, 10, 15, 20, 25, 30, 40, 50], size=n_normal)
    prof = np.random.choice(4, size=n_normal, p=[0.20, 0.52, 0.20, 0.08])
    n_sec = np.select(
        [prof == 0, prof == 1, prof == 2, prof == 3],
        [
            np.clip(np.random.normal(16, 4.5, n_normal), 6.5, 28),   # عبقري سريع جداً (طبيعي)
            np.clip(np.random.normal(38, 12, n_normal), 14, 78),     # متوسط
            np.clip(np.random.normal(70, 18, n_normal), 40, 130),    # متأنٍ بطيء
            np.clip(np.random.normal(10, 3.0, n_normal), 4.5, 20),   # طالب سريع حل اختباراً سهلاً بعلامة متوسطة
        ],
    )
    n_pct = np.select(
        [prof == 0, prof == 1, prof == 2, prof == 3],
        [
            np.clip(np.random.normal(89, 7, n_normal), 68, 100),
            np.clip(np.random.normal(64, 17, n_normal), 15, 98),
            np.clip(np.random.normal(58, 19, n_normal), 10, 96),
            np.clip(np.random.normal(55, 14, n_normal), 30, 78),
        ],
    )
    n_dur = np.maximum(5, (n_q * n_sec).astype(int))
    n_ratio = n_pct / np.maximum(n_sec, 1.0)

    df_norm = pd.DataFrame(
        {
            "total_questions": n_q,
            "percentage": np.round(n_pct, 2),
            "duration_seconds": n_dur,
            "sec_per_question": np.round(n_sec, 2),
            "score_speed_ratio": np.round(n_ratio, 3),
            "is_anomaly_label": 0,
        }
    )

    # 2. أنماط غش وشذوذ متنوعة (بعضها قريب من الحد الطبيعي)
    a_q = np.random.choice([10, 15, 20, 25, 30, 40, 50], size=n_anomalies)
    kind = np.random.choice(4, size=n_anomalies, p=[0.45, 0.25, 0.20, 0.10])
    a_sec = np.select(
        [kind == 0, kind == 1, kind == 2, kind == 3],
        [
            np.random.uniform(0.8, 4.8, n_anomalies),   # نسخ إجابات فوري
            np.random.uniform(0.5, 3.0, n_anomalies),   # نقر عشوائي سريع
            np.random.uniform(3.5, 7.2, n_anomalies),   # تسريب إجابات ذكي (حدّي)
            np.random.uniform(1.2, 6.0, n_anomalies),   # استخدام أداة AI سريعة
        ],
    )
    a_pct = np.select(
        [kind == 0, kind == 1, kind == 2, kind == 3],
        [
            np.random.uniform(86, 100, n_anomalies),
            np.random.uniform(0, 28, n_anomalies),
            np.random.uniform(84, 100, n_anomalies),
            np.random.uniform(90, 100, n_anomalies),
        ],
    )
    a_dur = np.maximum(3, (a_q * a_sec).astype(int))
    a_ratio = a_pct / np.maximum(a_sec, 0.5)

    df_anom = pd.DataFrame(
        {
            "total_questions": a_q,
            "percentage": np.round(a_pct, 2),
            "duration_seconds": a_dur,
            "sec_per_question": np.round(a_sec, 2),
            "score_speed_ratio": np.round(a_ratio, 3),
            "is_anomaly_label": 1,
        }
    )

    df = pd.concat([df_norm, df_anom], ignore_index=True).sample(frac=1, random_state=SEED).reset_index(drop=True)
    out_path = os.path.join(DATA_DIR, "classroom_behavior.csv")
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"[3/3] Saved {len(df):,} rows -> {out_path}")


if __name__ == "__main__":
    print("=== Building MEGA Datasets (900,000+ Total Rows) ===")
    build_mega_readiness_dataset()
    build_mega_bloom_dataset()
    build_mega_classroom_dataset()
    print("=== MEGA Datasets Complete! ===")