import re
from typing import List, Dict, Any, Optional
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

_EMBEDDER: Optional[Any] = None
_EMBEDDER_TRIED = False


def _get_deep_embedder():
    """تحميل كسول لنموذج Transformer متعدد اللغات للفهم الدلالي العميق (AR / FR / EN)"""
    global _EMBEDDER, _EMBEDDER_TRIED
    if _EMBEDDER_TRIED:
        return _EMBEDDER
    _EMBEDDER_TRIED = True
    try:
        from sentence_transformers import SentenceTransformer
        _EMBEDDER = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
        print("[ExamPredictor] Deep Multilingual Transformer loaded successfully!")
    except Exception as e:
        print(f"[ExamPredictor] Falling back to Hybrid TF-IDF ({e})")
        _EMBEDDER = None
    return _EMBEDDER


def _split_into_segments(text: str, min_len: int = 40) -> List[str]:
    if not text or not text.strip():
        return []
    pattern = r"(?:\n\s*\n+|(?=(?:Exercice|Exercise|Question|Problème|TD|تمرين|السؤال|مسألة)\s*\d+))"
    raw_parts = re.split(pattern, text.strip(), flags=re.IGNORECASE)
    segments = [p.strip() for p in raw_parts if len(p.strip()) >= min_len]
    if not segments and len(text.strip()) >= 15:
        return [text.strip()]
    return segments


def _extract_top_keywords(text: str, top_k: int = 8) -> List[str]:
    stop_words = {
        "the", "and", "for", "that", "with", "this", "from", "are", "was", "were",
        "have", "has", "not", "but", "what", "which", "when", "where", "how", "into",
        "can", "will", "their", "there", "about", "using", "used", "each", "more",
        "les", "des", "une", "dans", "pour", "par", "sur", "avec", "est", "sont",
        "que", "qui", "pas", "plus", "tout", "cette", "ces", "aux", "nous", "vous",
        "comme", "mais", "donc", "entre", "être", "avoir", "fait", "faire",
        "في", "من", "على", "إلى", "عن", "مع", "هذا", "هذه", "التي", "الذي",
        "كان", "كانت", "يكون", "بين", "عند", "بعد", "قبل", "حيث", "كما", "أن", "إن",
        "أو", "ثم", "كل", "غير", "ذلك", "تلك", "هو", "هي", "هم", "ما", "لا", "لم",
    }
    tokens = re.findall(r"[\u0600-\u06FFa-zA-Z]{3,}", text.lower())
    freq: Dict[str, int] = {}
    for tok in tokens:
        if tok in stop_words:
            continue
        freq[tok] = freq.get(tok, 0) + 1
    ranked = sorted(freq.items(), key=lambda x: x[1], reverse=True)
    return [w for w, _ in ranked[:top_k]]


def _analyze_teacher_style(exercises_text: str, solutions_text: str) -> Dict[str, Any]:
    combined = f"{exercises_text}\n{solutions_text}".lower()
    calc_markers = [
        "calcul", "compute", "solve", "find the value", "equation", "formula",
        "احسب", "أوجد قيمة", "المعادلة", "الحساب", "تطبيق عددي", "résoudre", "calculez", "=",
    ]
    proof_markers = [
        "prove", "show that", "demonstrate", "deduce", "justify", "démontrer",
        "montrer que", "déduire", "justifier", "برهن", "أثبت", "بيّن أن", "استنتج", "علّل",
    ]
    theory_markers = [
        "define", "explain", "compare", "list", "what is", "définir", "expliquer",
        "comparer", "citer", "عرّف", "اشرح", "قارن", "اذكر", "ما هو",
    ]
    step_markers = [
        "step", "étape", "first", "then", "therefore", "thus", "donc", "ensuite",
        "أولاً", "ثانياً", "إذن", "ومنه", "بالتالي", "الخطوة", "1.", "2.", "3.",
    ]

    def count_hits(markers: List[str]) -> int:
        return sum(combined.count(m) for m in markers)

    calc_score = count_hits(calc_markers)
    proof_score = count_hits(proof_markers)
    theory_score = count_hits(theory_markers)
    step_score = count_hits(step_markers)

    total_style = max(1, calc_score + proof_score + theory_score)
    practical_ratio = round(((calc_score + proof_score) / total_style) * 100, 1)
    theory_ratio = round((theory_score / total_style) * 100, 1)

    if calc_score >= proof_score and calc_score >= theory_score:
        dominant_style = "applied_calculation"
    elif proof_score >= calc_score and proof_score >= theory_score:
        dominant_style = "analytical_proof"
    else:
        dominant_style = "conceptual_theory"

    sol_segments = _split_into_segments(solutions_text, min_len=20)
    avg_sol_words = (
        round(float(np.mean([len(s.split()) for s in sol_segments])), 1)
        if sol_segments
        else 0.0
    )
    solution_depth = (
        "detailed_step_by_step"
        if (step_score >= 4 or avg_sol_words >= 45)
        else ("concise_direct" if solutions_text.strip() else "not_provided")
    )

    return {
        "dominant_style": dominant_style,
        "practical_ratio": practical_ratio,
        "theory_ratio": theory_ratio,
        "solution_depth": solution_depth,
        "avg_solution_words": avg_sol_words,
        "top_focus_terms": _extract_top_keywords(combined, top_k=10),
    }


def predict_exam_from_materials(
    chapters: List[Dict[str, str]],
    exercises_text: str,
    solutions_text: str = "",
    past_exams_text: str = "",
) -> Dict[str, Any]:
    clean_chapters = [
        {"title": c.get("title", f"Chapter {i+1}").strip(), "content": c.get("content", "").strip()}
        for i, c in enumerate(chapters)
        if c.get("content", "").strip()
    ]
    if not clean_chapters:
        raise ValueError("At least one chapter with content is required.")

    td_segments = _split_into_segments(exercises_text)
    sol_segments = _split_into_segments(solutions_text)
    past_segments = _split_into_segments(past_exams_text)

    weighted_refs: List[tuple[str, float]] = []
    for seg in td_segments:
        weighted_refs.append((seg, 1.0))
    for seg in sol_segments:
        weighted_refs.append((seg, 0.85))
    for seg in past_segments:
        weighted_refs.append((seg, 1.4))

    chapter_texts = [c["content"] for c in clean_chapters]
    teacher_style = _analyze_teacher_style(exercises_text, solutions_text)
    engine_used = "hybrid_tfidf"

    if not weighted_refs:
        lengths = np.array([len(t.split()) for t in chapter_texts], dtype=float)
        probs = (lengths / max(lengths.sum(), 1.0)) * 100.0
        chapter_results = []
        for idx, ch in enumerate(clean_chapters):
            p = round(float(np.clip(probs[idx], 10, 95)), 1)
            chapter_results.append(
                {
                    "title": ch["title"],
                    "probability": p,
                    "priority": "high" if p >= 65 else ("medium" if p >= 40 else "low"),
                    "matched_exercises_count": 0,
                    "key_concepts": _extract_top_keywords(ch["content"], top_k=6),
                }
            )
    else:
        ref_texts = [r[0] for r in weighted_refs]
        ref_weights = np.array([r[1] for r in weighted_refs], dtype=float)
        corpus = chapter_texts + ref_texts
        n_ch = len(chapter_texts)

        # 1. حساب التشابه المعجمي الهجين (Word + Char TF-IDF)
        word_vec = TfidfVectorizer(ngram_range=(1, 2), max_features=20000, sublinear_tf=True)
        char_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=25000, sublinear_tf=True)
        w_mat = word_vec.fit_transform(corpus)
        c_mat = char_vec.fit_transform(corpus)
        lexical_sim = 0.55 * cosine_similarity(w_mat[:n_ch], w_mat[n_ch:]) + 0.45 * cosine_similarity(c_mat[:n_ch], c_mat[n_ch:])

        # 2. دمج الفهم الدلالي العميق (Deep Multilingual Transformer) إذا كان متوفراً
        embedder = _get_deep_embedder()
        if embedder is not None:
            ch_emb = embedder.encode([t[:2500] for t in chapter_texts], normalize_embeddings=True)
            ref_emb = embedder.encode([t[:1200] for t in ref_texts], normalize_embeddings=True)
            semantic_sim = np.clip(np.matmul(ch_emb, ref_emb.T), 0.0, 1.0)
            sim_matrix = 0.65 * semantic_sim + 0.35 * lexical_sim
            match_threshold = 0.38
            engine_used = "deep_multilingual_transformer_hybrid"
        else:
            sim_matrix = lexical_sim
            match_threshold = 0.14

        raw_scores = []
        matched_counts = []
        for i in range(n_ch):
            row = sim_matrix[i]
            strong_matches = int(np.sum(row >= match_threshold))
            matched_counts.append(strong_matches)
            weighted_sim = float(np.sum(row * ref_weights) / max(np.sum(ref_weights), 1.0))
            peak_sim = float(np.max(row)) if len(row) else 0.0
            raw_scores.append(0.65 * weighted_sim + 0.35 * peak_sim + 0.025 * strong_matches)

        scores_arr = np.array(raw_scores, dtype=float)
        max_s = float(np.max(scores_arr)) if len(scores_arr) else 1.0
        min_s = float(np.min(scores_arr)) if len(scores_arr) else 0.0

        chapter_results = []
        for i, ch in enumerate(clean_chapters):
            if max_s - min_s > 1e-6:
                norm = (scores_arr[i] - min_s) / (max_s - min_s)
                prob = 28.0 + norm * 67.0
            else:
                prob = 60.0
            prob = round(float(np.clip(prob, 15.0, 96.0)), 1)
            chapter_results.append(
                {
                    "title": ch["title"],
                    "probability": prob,
                    "priority": "high" if prob >= 70 else ("medium" if prob >= 45 else "low"),
                    "matched_exercises_count": matched_counts[i],
                    "key_concepts": _extract_top_keywords(ch["content"], top_k=6),
                }
            )

    chapter_results.sort(key=lambda x: x["probability"], reverse=True)

    top_chapters_text = "\n".join(
        [
            f"- {c['title']} ({c['probability']}% probability, focus concepts: {', '.join(c['key_concepts'][:5])})"
            for c in chapter_results[:5]
        ]
    )

    llm_prompt_context = (
        f"PREDICTED EXAM BLUEPRINT (Generated by QuizForge ML Engine - {engine_used}):\n"
        f"1. CHAPTER WEIGHTS & PROBABILITIES:\n{top_chapters_text}\n\n"
        f"2. TEACHER STYLE PROFILE:\n"
        f"- Dominant style: {teacher_style['dominant_style']}\n"
        f"- Practical/Calculation ratio: {teacher_style['practical_ratio']}%, Theory ratio: {teacher_style['theory_ratio']}%\n"
        f"- Solution depth: {teacher_style['solution_depth']}\n"
        f"- Recurring focus terms: {', '.join(teacher_style['top_focus_terms'][:8])}\n\n"
        f"INSTRUCTIONS: Generate exam-level questions heavily weighted toward the highest-probability chapters above, "
        f"strictly mimicking the teacher's style and solution methodology."
    )

    return {
        "engine_used": engine_used,
        "chapters_ranking": chapter_results,
        "teacher_style": teacher_style,
        "total_exercises_analyzed": len(td_segments) + len(past_segments),
        "total_solutions_analyzed": len(sol_segments),
        "llm_prompt_context": llm_prompt_context,
    }