import os
import re
import numpy as np
import pandas as pd

SEED = 42
np.random.seed(SEED)

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)


def build_large_readiness_dataset(n_samples: int = 150_000) -> None:
    """توليد 150,000 سجل واقعي وسريع (Vectorized NumPy) لتدريب نموذج الجاهزية"""
    arch = np.random.choice(5, size=n_samples, p=[0.18, 0.22, 0.30, 0.15, 0.15])

    attempts_count = np.where(
        arch == 0, np.random.randint(15, 90, n_samples),
        np.where(
            arch == 1, np.random.randint(6, 45, n_samples),
            np.where(
                arch == 2, np.random.randint(3, 35, n_samples),
                np.where(arch == 3, np.random.randint(1, 9, n_samples), np.random.randint(1, 22, n_samples)),
            ),
        ),
    )

    avg_score = np.where(
        arch == 0, np.clip(np.random.normal(86, 7, n_samples), 65, 100),
        np.where(
            arch == 1, np.clip(np.random.normal(66, 12, n_samples), 35, 92),
            np.where(
                arch == 2, np.clip(np.random.normal(60, 13, n_samples), 25, 88),
                np.where(
                    arch == 3, np.clip(np.random.normal(55, 16, n_samples), 20, 90),
                    np.clip(np.random.normal(36, 12, n_samples), 5, 65),
                ),
            ),
        ),
    )

    best_score = np.clip(avg_score + np.random.uniform(2, 22, n_samples), avg_score, 100)

    recent_trend = np.where(
        arch == 0, np.clip(np.random.normal(3, 5, n_samples), -10, 15),
        np.where(
            arch == 1, np.clip(np.random.normal(14, 7, n_samples), 2, 35),
            np.where(
                arch == 2, np.clip(np.random.normal(0, 9, n_samples), -20, 20),
                np.where(
                    arch == 3, np.clip(np.random.normal(5, 12, n_samples), -20, 25),
                    np.clip(np.random.normal(-6, 10, n_samples), -35, 12),
                ),
            ),
        ),
    )

    avg_sec_per_q = np.where(
        arch == 0, np.clip(np.random.normal(28, 9, n_samples), 12, 60),
        np.where(
            arch == 1, np.clip(np.random.normal(36, 12, n_samples), 14, 80),
            np.where(
                arch == 2, np.clip(np.random.normal(42, 16, n_samples), 10, 100),
                np.where(
                    arch == 3, np.clip(np.random.normal(22, 10, n_samples), 6, 55),
                    np.clip(np.random.normal(55, 25, n_samples), 5, 130),
                ),
            ),
        ),
    )

    streak_days = np.where(
        arch == 0, np.clip(np.random.normal(18, 10, n_samples), 3, 60),
        np.where(
            arch == 1, np.clip(np.random.normal(9, 6, n_samples), 1, 35),
            np.where(
                arch == 2, np.clip(np.random.exponential(4, n_samples), 0, 25),
                np.where(arch == 3, np.random.randint(0, 3, n_samples), np.clip(np.random.exponential(1.5, n_samples), 0, 10)),
            ),
        ),
    ).astype(int)

    hard_q_ratio = np.where(
        arch == 0, np.clip(np.random.beta(4, 2, n_samples), 0.2, 1.0),
        np.where(
            arch == 1, np.clip(np.random.beta(2.5, 2.5, n_samples), 0.1, 0.9),
            np.clip(np.random.beta(1.8, 3.2, n_samples), 0.0, 0.8),
        ),
    )

    mistakes_ratio = np.clip((100 - avg_score) / 100.0 + np.random.normal(0, 0.04, n_samples), 0.0, 1.0)

    speed_factor = np.where(
        (avg_sec_per_q >= 16) & (avg_sec_per_q <= 55), 4.5,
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
        + np.random.normal(0, 2.8, n_samples)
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


def _infer_bloom_from_real_question(text: str, default_diff: str) -> str:
    """تصنيف مبدئي ذكي لمستوى بلوم للأسئلة الحقيقية المستوردة من ARC و SciQ"""
    q = text.lower()
    if re.search(r"\b(compare|contrast|analyze|evaluate|best explains why|conclusion|infer|deduce|hypothesis|evidence|most likely cause)\b", q):
        return "analyze"
    if re.search(r"\b(calculate|compute|how many|how much|what would happen if|predict|if a |suppose|given that|experiment|result in)\b", q):
        return "apply"
    if re.search(r"\b(explain|why does|why do|describe|summarize|how does|how do|main purpose|best describes)\b", q):
        return "understand"
    if re.search(r"\b(what is|which of the following is|define|name the|called|known as|unit of|symbol for|who )\b", q):
        return "remember"
    return "analyze" if default_diff == "hard" else ("understand" if default_diff == "medium" else "remember")


def enrich_bloom_with_real_datasets() -> None:
    """جلب أسئلة امتحانات حقيقية من Hugging Face (AI2 ARC + SciQ) ودمجها مع البيانات متعددة اللغات"""
    existing_path = os.path.join(DATA_DIR, "bloom_questions.csv")
    frames = []

    if os.path.exists(existing_path):
        base_df = pd.read_csv(existing_path)
        frames.append(base_df[["text", "bloom", "difficulty", "lang"]])
        print(f"    Loaded {len(base_df):,} existing multilingual questions.")

    try:
        from datasets import load_dataset

        real_rows = []

        print("    Downloading real exam questions: AI2 ARC (Easy & Challenge)...")
        for subset, diff_label in [("ARC-Easy", "easy"), ("ARC-Challenge", "hard")]:
            ds = load_dataset("allenai/ai2_arc", subset, split="train+validation+test")
            for item in ds:
                q_text = str(item.get("question", "")).strip()
                if len(q_text) < 12:
                    continue
                real_rows.append(
                    {
                        "text": q_text,
                        "bloom": _infer_bloom_from_real_question(q_text, diff_label),
                        "difficulty": diff_label,
                        "lang": "en",
                    }
                )

        print("    Downloading real science exam questions: SciQ...")
        sciq = load_dataset("allenai/sciq", split="train+validation+test")
        for item in sciq:
            q_text = str(item.get("question", "")).strip()
            if len(q_text) < 12:
                continue
            bloom = _infer_bloom_from_real_question(q_text, "medium")
            diff = "easy" if bloom == "remember" else ("hard" if bloom == "analyze" else "medium")
            real_rows.append(
                {
                    "text": q_text,
                    "bloom": bloom,
                    "difficulty": diff,
                    "lang": "en",
                }
            )

        real_df = pd.DataFrame(real_rows)
        frames.append(real_df)
        print(f"    Fetched {len(real_df):,} REAL human-written exam questions!")
    except Exception as e:
        print(f"    [WARN] Could not download Hugging Face datasets ({e}). Keeping existing dataset.")

    merged = (
        pd.concat(frames, ignore_index=True)
        .dropna(subset=["text", "bloom", "difficulty"])
        .drop_duplicates(subset=["text"])
        .sample(frac=1, random_state=SEED)
        .reset_index(drop=True)
    )
    merged.to_csv(existing_path, index=False, encoding="utf-8-sig")
    print(f"[2/3] Saved {len(merged):,} total unique questions -> {existing_path}")


def build_large_classroom_dataset(n_normal: int = 92_000, n_anomalies: int = 8_000) -> None:
    """توليد 100,000 محاولة في غرفة الصف مع فصل دقيق بين الطالب المتفوق والغشاش"""
    # 1. طبيعي
    n_total_q = np.random.choice([5, 10, 15, 20, 25, 30, 40, 50], size=n_normal)
    prof = np.random.choice(3, size=n_normal, p=[0.22, 0.58, 0.20])
    n_sec = np.where(
        prof == 0, np.clip(np.random.normal(17, 4, n_normal), 9.5, 30),
        np.where(
            prof == 1, np.clip(np.random.normal(38, 12, n_normal), 14, 75),
            np.clip(np.random.normal(68, 16, n_normal), 40, 125),
        ),
    )
    n_pct = np.where(
        prof == 0, np.clip(np.random.normal(89, 7, n_normal), 70, 100),
        np.where(
            prof == 1, np.clip(np.random.normal(64, 17, n_normal), 15, 98),
            np.clip(np.random.normal(58, 19, n_normal), 10, 95),
        ),
    )
    n_dur = np.maximum(5, (n_total_q * n_sec).astype(int))
    n_ratio = n_pct / np.maximum(n_sec, 1.0)

    df_norm = pd.DataFrame(
        {
            "total_questions": n_total_q,
            "percentage": np.round(n_pct, 2),
            "duration_seconds": n_dur,
            "sec_per_question": np.round(n_sec, 2),
            "score_speed_ratio": np.round(n_ratio, 3),
            "is_anomaly_label": 0,
        }
    )

    # 2. حالات غش وشذوذ (نسخ سريع، نقر عشوائي، تسريب إجابات)
    a_total_q = np.random.choice([10, 15, 20, 25, 30, 40], size=n_anomalies)
    kind = np.random.choice(3, size=n_anomalies, p=[0.55, 0.25, 0.20])
    a_sec = np.where(
        kind == 0, np.random.uniform(0.8, 4.8, n_anomalies),
        np.where(kind == 1, np.random.uniform(0.5, 2.9, n_anomalies), np.random.uniform(2.2, 6.2, n_anomalies)),
    )
    a_pct = np.where(
        kind == 0, np.random.uniform(86, 100, n_anomalies),
        np.where(kind == 1, np.random.uniform(0, 28, n_anomalies), np.random.uniform(76, 96, n_anomalies)),
    )
    a_dur = np.maximum(3, (a_total_q * a_sec).astype(int))
    a_ratio = a_pct / np.maximum(a_sec, 0.5)

    df_anom = pd.DataFrame(
        {
            "total_questions": a_total_q,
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
    print("=== Building Pro-Scale & Real Datasets (285,000+ rows) ===")
    build_large_readiness_dataset()
    enrich_bloom_with_real_datasets()
    build_large_classroom_dataset()
    print("=== All Datasets Ready! ===")