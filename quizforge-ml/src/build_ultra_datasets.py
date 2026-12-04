import os
import re
import numpy as np
import pandas as pd

SEED = 42
np.random.seed(SEED)

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)


def _infer_bloom_and_difficulty(text: str, source_tier: str) -> tuple[str, str]:
    """
    تصنيف متسق ودقيق يجمع بين الأفعال المعرفية (AR/FR/EN) + تعقيد السؤال + مستوى المصدر
    """
    q = text.lower()
    words = q.split()
    n_words = len(words)
    has_math = bool(re.search(r"(\d+\s*[\+\-\*/=\^%]|\$|\\frac|\b\d+\.\d+\b)", q))

    # 1. تحديد مستوى بلوم
    if re.search(
        r"(\b(compare|contrast|analyze|analyse|evaluate|critique|justify|deduce|infer|hypothesis|best explains why|most likely cause|conclude|implication|flaw|weakness|advantage|disadvantage|differentiate|distinguish)\b"
        r"|\b(comparer|analyser|évaluer|justifier|déduire|critiquer|différencier|distinguer)\b"
        r"|(قارن|حلّل|حلل|قيّم|قيم|استنتج|برّر|علّل|السبب الجذري|نقاط الضعف|الفرق بين|ميّز))",
        q,
    ):
        bloom = "analyze"
    elif has_math or re.search(
        r"(\b(calculate|compute|solve|how many|how much|what would happen if|predict|suppose|given that|if a |find the value|apply|implement|output of|patient presents with|diagnosis|treatment|velocity|probability)\b"
        r"|\b(calculer|résoudre|combien|appliquez|déterminez|si un|trouver la valeur)\b"
        r"|(احسب|أوجد|حل التمرين|حل المسألة|طبّق|طبق|المخرجات|كم عدد|إذا كان|بافتراض))",
        q,
    ):
        bloom = "apply"
    elif re.search(
        r"(\b(explain|why does|why do|why is|describe|summarize|how does|how do|main purpose|best describes|meaning of|according to|author|primarily|represents|indicates)\b"
        r"|\b(expliquer|pourquoi|décrire|résumer|comment|quel est le rôle|selon le texte)\b"
        r"|(اشرح|لماذا|صف |لخّص|لخص|فسّر|فسر|ما الهدف|كيف تعمل|وضّح|وفقاً ل))",
        q,
    ):
        bloom = "understand"
    elif re.search(
        r"(\b(what is|which of the following is|define|name the|called|known as|unit of|symbol for|who |when was|where is|capital of|stands for)\b"
        r"|\b(quelle est|quel est|qui a|quand|où se|définir|citez|nommez)\b"
        r"|(ما هو|ما هي|من هو|متى|أين|عرّف|اذكر|سمّ|المصطلح|يُطلق على))",
        q,
    ):
        bloom = "remember"
    else:
        if source_tier == "university" or n_words >= 28:
            bloom = "analyze"
        elif n_words >= 15:
            bloom = "understand"
        else:
            bloom = "remember"

    # 2. تحديد الصعوبة بشكل متسق مع النص والمستوى المعرفي (يمنع تضارب التسميات)
    complexity_score = 0.0
    if bloom == "analyze":
        complexity_score += 2.2
    elif bloom == "apply":
        complexity_score += 1.6
    elif bloom == "understand":
        complexity_score += 0.9
    else:
        complexity_score += 0.2

    if source_tier == "university":
        complexity_score += 0.9
    elif source_tier == "high":
        complexity_score += 0.5
    elif source_tier == "easy":
        complexity_score -= 0.4

    if n_words >= 26:
        complexity_score += 0.6
    elif n_words <= 10:
        complexity_score -= 0.4

    if has_math:
        complexity_score += 0.5

    if complexity_score >= 2.2:
        diff = "hard"
    elif complexity_score >= 1.0:
        diff = "medium"
    else:
        diff = "easy"

    return bloom, diff


def build_ultra_bloom_dataset() -> None:
    """بناء قاعدة ضخمة تتجاوز 260,000 سؤال حقيقي متعدد اللغات والتخصصات"""
    existing_path = os.path.join(DATA_DIR, "bloom_questions.csv")
    frames = []

    if os.path.exists(existing_path):
        base_df = pd.read_csv(existing_path)
        # إعادة توحيد التسميات للبيانات السابقة لإزالة التضارب
        relabelled = [
            _infer_bloom_and_difficulty(str(t), "high" if d == "hard" else ("easy" if d == "easy" else "medium"))
            for t, d in zip(base_df["text"], base_df["difficulty"])
        ]
        base_df["bloom"] = [r[0] for r in relabelled]
        base_df["difficulty"] = [r[1] for r in relabelled]
        frames.append(base_df[["text", "bloom", "difficulty", "lang"]])
        print(f"    Cleaned & kept {len(base_df):,} existing questions.")

    from datasets import load_dataset

    def collect(name: str, loader, col: str, lang: str, tier: str, max_items: int):
        try:
            print(f"    Fetching {name} ...")
            ds = loader()
            rows = []
            for idx, item in enumerate(ds):
                if idx >= max_items:
                    break
                q_text = str(item.get(col, "")).strip()
                if len(q_text) < 12 or len(q_text) > 550:
                    continue
                b, d = _infer_bloom_and_difficulty(q_text, tier)
                rows.append({"text": q_text, "bloom": b, "difficulty": d, "lang": lang})
            if rows:
                frames.append(pd.DataFrame(rows))
                print(f"      -> Added {len(rows):,} real questions from {name}")
        except Exception as e:
            print(f"      [SKIP] {name}: {e}")

    # 1. MMLU Auxiliary Train (99,842 سؤالاً جامعياً مخزّنة أصلاً على جهازك!)
    collect("MMLU Auxiliary (University)", lambda: load_dataset("cais/mmlu", "all", split="auxiliary_train"), "question", "en", "university", 65000)

    # 2. MedMCQA (أسئلة امتحانات كلية الطب الحقيقية)
    collect("MedMCQA (Medical Exams)", lambda: load_dataset("openlifescienceai/medmcqa", split="train"), "question", "en", "university", 45000)

    # 3. GSM8K (مسائل رياضيات تطبيقية حقيقية)
    collect("GSM8K (Math Problems)", lambda: load_dataset("openai/gsm8k", "main", split="train+test"), "question", "en", "university", 10000)

    # 4. SQuAD v2 (أسئلة فهم وتذكّر حقيقية)
    collect("SQuAD v2 (Reading QA)", lambda: load_dataset("rajpurkar/squad_v2", split="train"), "question", "en", "easy", 45000)

    # 5. RACE High (الباقي المخزّن على جهازك)
    collect("RACE-High Full", lambda: load_dataset("ehovy/race", "high", split="train"), "question", "en", "high", 45000)

    # 6. أسئلة عربية حقيقية من TyDiQA
    def load_tydi_ar():
        ds = load_dataset("google-research-datasets/tydiqa", "secondary_task", split="train+validation")
        return [x for x in ds if str(x.get("id", "")).startswith("arabic")]

    collect("TyDiQA Arabic (Real AR QA)", load_tydi_ar, "question", "ar", "medium", 18000)

    # 7. أسئلة فرنسية حقيقية (FQuAD / SQuAD-fr)
    collect("SQuAD-FR (Real French QA)", lambda: load_dataset("qanastek/squad-fr", split="train"), "question", "fr", "medium", 25000)

    merged = (
        pd.concat(frames, ignore_index=True)
        .dropna(subset=["text", "bloom", "difficulty"])
        .drop_duplicates(subset=["text"])
        .sample(frac=1, random_state=SEED)
        .reset_index(drop=True)
    )
    merged.to_csv(existing_path, index=False, encoding="utf-8-sig")
    print(f"[DONE] Saved {len(merged):,} TOTAL unique real exam questions -> {existing_path}")
    print("       Language distribution:", merged["lang"].value_counts().to_dict())
    print("       Bloom distribution:", merged["bloom"].value_counts().to_dict())
    print("       Difficulty distribution:", merged["difficulty"].value_counts().to_dict())


if __name__ == "__main__":
    print("=== Building ULTRA Real Exam Dataset (260,000+ Questions) ===")
    build_ultra_bloom_dataset()