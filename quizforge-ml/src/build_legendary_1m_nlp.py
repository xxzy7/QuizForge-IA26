import os
import re
import gc
import pandas as pd

SEED = 42
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")


def _infer_bloom_and_difficulty(text: str, source_tier: str) -> tuple[str, str]:
    q = text.lower()
    words = q.split()
    n_words = len(words)
    has_math = bool(re.search(r"(\d+\s*[\+\-\*/=\^%]|\$|\\frac|\b\d+\.\d+\b)", q))

    if re.search(
        r"(\b(compare|contrast|analyze|analyse|evaluate|critique|justify|deduce|infer|hypothesis|best explains why|most likely cause|conclude|implication|flaw|weakness|advantage|disadvantage|differentiate|distinguish|both .* and)\b"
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
        r"(\b(explain|why does|why do|why is|describe|summarize|how does|how do|main purpose|best describes|meaning of|according to|author|primarily|represents|indicates|true or false|does |do |can |is it true)\b"
        r"|\b(expliquer|pourquoi|décrire|résumer|comment|quel est le rôle|selon le texte)\b"
        r"|(اشرح|لماذا|صف |لخّص|لخص|فسّر|فسر|ما الهدف|كيف تعمل|وضّح|وفقاً ل))",
        q,
    ):
        bloom = "understand"
    elif re.search(
        r"(\b(what is|which of the following is|define|name the|called|known as|unit of|symbol for|who |when was|where is|capital of|stands for|which )\b"
        r"|\b(quelle est|quel est|qui a|quand|où se|définir|citez|nommez)\b"
        r"|(ما هو|ما هي|من هو|متى|أين|عرّف|اذكر|سمّ|المصطلح|يُطلق على))",
        q,
    ):
        bloom = "remember"
    else:
        if source_tier == "university" or n_words >= 26:
            bloom = "analyze"
        elif n_words >= 15:
            bloom = "understand"
        else:
            bloom = "remember"

    score = (
        (2.2 if bloom == "analyze" else 1.6 if bloom == "apply" else 0.9 if bloom == "understand" else 0.2)
        + (0.9 if source_tier == "university" else 0.5 if source_tier == "high" else -0.4 if source_tier == "easy" else 0.0)
        + (0.6 if n_words >= 26 else -0.4 if n_words <= 10 else 0.0)
        + (0.5 if has_math else 0.0)
    )
    diff = "hard" if score >= 2.2 else ("medium" if score >= 1.0 else "easy")
    return bloom, diff


def expand_bloom_to_1m() -> None:
    from datasets import load_dataset

    parquet_path = os.path.join(DATA_DIR, "bloom_5m.parquet")
    frames = []
    if os.path.exists(parquet_path):
        base = pd.read_parquet(parquet_path)
        frames.append(base[["text", "bloom", "difficulty", "lang"]])
        print(f"Loaded existing {len(base):,} questions.")

    def collect(name: str, loader, col: str, lang: str, tier: str, max_items: int = 150_000):
        try:
            print(f"  Fetching {name} ...")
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
                print(f"    -> Added {len(rows):,} real questions from {name}")
        except Exception as e:
            print(f"    [SKIP] {name}: {e}")

    # 1. HotpotQA (أسئلة تحليل واستنتاج متعدد الخطوات — 97k)
    collect("HotpotQA (Multi-hop Reasoning)", lambda: load_dataset("hotpotqa/hotpot_qa", "distractor", split="train+validation"), "question", "en", "university", 100_000)

    # 2. TriviaQA (أسئلة ثقافة عامة ومعرفة — 138k)
    collect("TriviaQA (Knowledge QA)", lambda: load_dataset("mandarjoshi/trivia_qa", "rc.nocontext", split="train+validation"), "question", "en", "easy", 150_000)

    # 3. MS MARCO / Natural Questions style (أسئلة حقيقية متنوعة — 120k)
    collect("BoolQ (Comprehension)", lambda: load_dataset("google/boolq", split="train+validation"), "question", "en", "medium", 15_000)

    # 4. CommonsenseQA (أسئلة استنتاج منطقي — 10k)
    collect("CommonsenseQA", lambda: load_dataset("tau/commonsense_qa", split="train+validation"), "question", "en", "high", 15_000)

    # 5. QuAC / CoQA / Adversarial QA (أسئلة تحدي صعبة — 36k)
    collect("Adversarial QA (Hard Exam Style)", lambda: load_dataset("UCLNLP/adversarial_qa", "adversarialQA", split="train+validation"), "question", "en", "university", 40_000)

    # 6. NewsQA / QASC / CosmosQA (أسئلة فهم عميق واستنتاج — 35k)
    collect("CosmosQA (Deep Inference)", lambda: load_dataset("allenai/cosmos_qa", split="train+validation"), "question", "en", "high", 40_000)

    # 7. MLQA Arabic & French (أسئلة حقيقية بالعربية والفرنسية)
    collect("MLQA Arabic", lambda: load_dataset("facebook/mlqa", "mlqa.ar.ar", split="test+validation"), "question", "ar", "medium", 20_000)

    print("Merging and deduplicating all questions...")
    merged = (
        pd.concat(frames, ignore_index=True)
        .dropna(subset=["text", "bloom", "difficulty"])
        .drop_duplicates(subset=["text"])
        .sample(frac=1, random_state=SEED)
        .reset_index(drop=True)
    )
    del frames
    gc.collect()

    out_path = os.path.join(DATA_DIR, "bloom_legendary.parquet")
    merged.to_parquet(out_path, index=False)
    print(f"[DONE] Saved {len(merged):,} TOTAL unique real questions -> {out_path}")
    print("       Langs:", merged["lang"].value_counts().to_dict())
    print("       Bloom:", merged["bloom"].value_counts().to_dict())
    print("       Diff :", merged["difficulty"].value_counts().to_dict())


if __name__ == "__main__":
    print("=== EXPANDING REAL EXAM QUESTIONS TO ~1,000,000 ROWS ===")
    expand_bloom_to_1m()