import os
import re
import json
import unicodedata
from typing import List

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from transformers import AutoTokenizer, AutoModel, AutoModelForSequenceClassification

from src.exam_predictor import predict_exam_from_materials
from src.ocr_engine import extract_file_with_ocr, cross_verify_texts

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "models")
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

BLOOM_6_LOWER = ["remember", "understand", "apply", "analyze", "evaluate", "create"]
DIFF_3_LOWER = ["easy", "medium", "hard"]

BLOOM_LEXICON = [
    ["define", "list", "what is", "identify", "name", "state", "recall", "which", "when", "who", "عرف", "اذكر", "حدد", "ما هو", "من هو", "سم", "عدد"],
    ["explain", "summarize", "why", "clarify", "describe", "paraphrase", "illustrate", "interpret", "distinguish", "اشرح", "لخص", "لماذا", "وضح", "صف", "فسر"],
    ["calculate", "apply", "demonstrate", "execute", "solve", "use", "implement", "compute", "construct", "احسب", "طبق", "نفذ", "حل", "استخدم", "اوجد"],
    ["analyze", "compare", "contrast", "deconstruct", "examine", "differentiate", "investigate", "break down", "حلل", "قارن", "فكك", "ادرس", "ميز", "استنتج"],
    ["evaluate", "assess", "justify", "critique", "judge", "defend", "refute", "appraise", "validate", "قيم", "وازن", "برر", "انقد", "احكم", "دافع"],
    ["design", "formulate", "propose", "synthesize", "invent", "develop", "create", "devise", "architect", "صمم", "ابتكر", "اقترح", "ركب", "طور", "انشئ"],
]

ARABIC_DIACRITICS = re.compile(r"[\u0617-\u061A\u064B-\u0652\u0670]")


def strict_normalize_text(text: str) -> str:
    s = unicodedata.normalize("NFKC", str(text)).lower().strip()
    s = ARABIC_DIACRITICS.sub("", s)
    s = re.sub(r"[إأآا]", "ا", s)
    s = re.sub(r"ى", "ي", s)
    s = re.sub(r"[^\w\u0600-\u06FF\s]", " ", s)
    return " ".join(s.split())


def extract_cognitive_cues(texts: List[str]) -> np.ndarray:
    feats = np.zeros((len(texts), 8), dtype=np.float32)
    for i, t in enumerate(texts):
        low = strict_normalize_text(t)
        for b_idx, cues in enumerate(BLOOM_LEXICON):
            feats[i, b_idx] = sum(1.0 for c in cues if c in low)
        feats[i, 6] = min(len(low.split()), 60) / 60.0
        feats[i, 7] = 1.0 if ("?" in t or "؟" in t) else 0.0
    return feats


# ==============================
# معماريات النماذج الجديدة (V18 / V11)
# ==============================
class TargetConditionedScorePredictorV18(nn.Module):
    def __init__(self, step_dim=15, target_dim=7, d_model=224, nhead=4, num_layers=3, max_steps=20, dropout=0.18):
        super().__init__()
        self.step_proj = nn.Sequential(nn.Linear(step_dim, d_model), nn.LayerNorm(d_model), nn.GELU())
        self.pos_emb = nn.Parameter(torch.randn(1, max_steps, d_model) * 0.02)
        enc_layer = nn.TransformerEncoderLayer(
            d_model=d_model, nhead=nhead, dim_feedforward=d_model * 3,
            dropout=dropout, activation="gelu", batch_first=True
        )
        self.transformer = nn.TransformerEncoder(enc_layer, num_layers=num_layers)
        self.bigru = nn.GRU(d_model, d_model // 2, num_layers=2, batch_first=True, bidirectional=True, dropout=dropout * 0.5)
        self.attn_pool = nn.Sequential(nn.Linear(d_model * 2, 64), nn.Tanh(), nn.Linear(64, 1))
        self.target_proj = nn.Sequential(nn.Linear(target_dim, 80), nn.LayerNorm(80), nn.GELU())
        self.delta_head = nn.Sequential(
            nn.Linear(d_model * 4 + 80, 256), nn.LayerNorm(256), nn.GELU(),
            nn.Dropout(dropout), nn.Linear(256, 80), nn.GELU(), nn.Linear(80, 3)
        )

    def forward(self, seq_x, seq_mask, target_x, base_score):
        _, T, _ = seq_x.shape
        safe_mask = seq_mask.clone()
        empty_rows = ~safe_mask.any(dim=1)
        if empty_rows.any():
            safe_mask[empty_rows, -1] = True

        h = self.step_proj(seq_x) + self.pos_emb[:, :T, :]
        pad_mask = ~safe_mask
        t_out = self.transformer(h, src_key_padding_mask=pad_mask)
        g_out, _ = self.bigru(h)

        combined_seq = torch.cat([t_out, g_out], dim=-1)
        attn_w = self.attn_pool(combined_seq).squeeze(-1).masked_fill(pad_mask, -1e4)
        attn_probs = F.softmax(attn_w, dim=-1).unsqueeze(-1)
        attn_repr = (combined_seq * attn_probs).sum(dim=1)

        out3 = self.delta_head(torch.cat([attn_repr, t_out[:, -1, :], g_out[:, -1, :], self.target_proj(target_x)], dim=-1))
        pred_mean = torch.clamp(base_score + out3[:, 0], 0.0, 20.0)
        pred_q10 = torch.clamp(pred_mean - F.softplus(out3[:, 1]), 0.0, 20.0)
        pred_q90 = torch.clamp(pred_mean + F.softplus(out3[:, 2]), 0.0, 20.0)
        return pred_mean, pred_q10, pred_q90


class BehavioralResVAE(nn.Module):
    def __init__(self, input_dim: int = 8, latent_dim: int = 8):
        super().__init__()
        self.enc = nn.Sequential(
            nn.Linear(input_dim, 64), nn.LayerNorm(64), nn.GELU(),
            nn.Linear(64, 32), nn.LayerNorm(32), nn.GELU()
        )
        self.mu = nn.Linear(32, latent_dim)
        self.logvar = nn.Linear(32, latent_dim)
        self.dec = nn.Sequential(
            nn.Linear(latent_dim, 32), nn.LayerNorm(32), nn.GELU(),
            nn.Linear(32, 64), nn.LayerNorm(64), nn.GELU(),
            nn.Linear(64, input_dim)
        )

    def forward(self, x):
        h = self.enc(x)
        mu, logvar = self.mu(h), self.logvar(h)
        std = torch.exp(0.5 * logvar)
        z = mu + std * torch.randn_like(std) if self.training else mu
        return self.dec(z), mu, logvar


class BloomDifficultySotaNetV18(nn.Module):
    def __init__(self, backbone_name="xlm-roberta-base", cue_dim=8, dropout=0.25):
        super().__init__()
        self.encoder = AutoModel.from_pretrained(backbone_name)
        h = self.encoder.config.hidden_size
        self.attn_pool = nn.Sequential(nn.Linear(h, 128), nn.Tanh(), nn.Linear(128, 1))
        self.cue_proj = nn.Sequential(nn.Linear(cue_dim, 64), nn.LayerNorm(64), nn.GELU())
        self.shared_fc = nn.Sequential(
            nn.Linear(h * 2 + 64, 256), nn.LayerNorm(256), nn.GELU(),
            nn.Dropout(dropout), nn.Linear(256, 160), nn.LayerNorm(160), nn.GELU()
        )
        self.bloom_head = nn.Linear(160, 6)
        self.diff_head = nn.Linear(160, 3)

    def forward(self, input_ids, attention_mask, cue_feats):
        seq = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        mf = attention_mask.unsqueeze(-1).to(seq.dtype)
        mean_r = (seq * mf).sum(1) / mf.sum(1).clamp(min=1.0)
        w = self.attn_pool(seq).squeeze(-1).masked_fill(attention_mask == 0, -1e4)
        attn_r = (seq * F.softmax(w, dim=-1).unsqueeze(-1)).sum(1)
        feat = self.shared_fc(torch.cat([mean_r, attn_r, self.cue_proj(cue_feats)], dim=-1))
        return self.bloom_head(feat), self.diff_head(feat)


app = FastAPI(
    title="QuizForge Unified ML Engine",
    version="2.0.0-V18",
    description="Unified Deep Learning API (PyTorch V18/V11): Readiness Prediction, Bloom/Difficulty Classifier, Hybrid Proctoring Anomaly Detection, Lesson-Question Matcher, Exam Predictor & OCR.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_json(filename: str) -> dict:
    p = os.path.join(MODELS_DIR, filename)
    if os.path.exists(p):
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


# ==============================
# تحميل النماذج الجديدة عند التشغيل
# ==============================
# 1) Engine 1: Cross-Encoder Matcher
e1_meta = _load_json("engine1_sota_cross_encoder_v11_metadata.json")
e1_backbone = e1_meta.get("backbone", "xlm-roberta-base")
e1_threshold = float(e1_meta.get("calibrated_threshold", 0.5))
e1_tokenizer = AutoTokenizer.from_pretrained(e1_backbone)
e1_model = AutoModelForSequenceClassification.from_pretrained(e1_backbone, num_labels=1).to(DEVICE)
e1_state = torch.load(os.path.join(MODELS_DIR, "engine1_sota_cross_encoder_v11_weights.pt"), map_location=DEVICE, weights_only=True)
if isinstance(e1_state, dict) and "state_dict" in e1_state:
    e1_state = e1_state["state_dict"]
e1_model.load_state_dict(e1_state, strict=False)
e1_model.eval()

# 2) Engine 2: Readiness Predictor V18
e2_meta = _load_json("engine2_target_cond_v18_metadata.json")
cfg2 = e2_meta.get("config", {})
e2_model = TargetConditionedScorePredictorV18(
    step_dim=cfg2.get("step_dim", 15),
    target_dim=cfg2.get("target_dim", 7),
    d_model=cfg2.get("d_model", 224),
    nhead=cfg2.get("nhead", 4),
    num_layers=cfg2.get("num_layers", 3),
    max_steps=cfg2.get("max_steps", 20),
).to(DEVICE)
e2_model.load_state_dict(torch.load(os.path.join(MODELS_DIR, "engine2_target_cond_v18_weights.pt"), map_location=DEVICE, weights_only=True))
e2_model.eval()

# 3) Engine 3: Behavioral Anomaly ResVAE V11
e3_meta = _load_json("engine3_sota_resvae_v11_metadata.json")
e3_in_dim = int(e3_meta.get("input_dim", 8))
e3_model = BehavioralResVAE(input_dim=e3_in_dim, latent_dim=int(e3_meta.get("latent_dim", 8))).to(DEVICE)
e3_state = torch.load(os.path.join(MODELS_DIR, "engine3_sota_resvae_v11_weights.pt"), map_location=DEVICE, weights_only=True)
if isinstance(e3_state, dict) and "state_dict" in e3_state:
    e3_state = e3_state["state_dict"]
e3_model.load_state_dict(e3_state, strict=False)
e3_model.eval()

# 4) Engine 4: Multilingual Bloom & Difficulty Classifier V18
e4_meta = _load_json("engine4_sota_bloom_v18_metadata.json")
e4_backbone = e4_meta.get("backbone", "xlm-roberta-base")
e4_max_len = int(e4_meta.get("max_seq_len", 96))
e4_tokenizer = AutoTokenizer.from_pretrained(e4_backbone)
e4_model = BloomDifficultySotaNetV18(backbone_name=e4_backbone, cue_dim=int(e4_meta.get("cue_dim", 8))).to(DEVICE)
e4_model.load_state_dict(torch.load(os.path.join(MODELS_DIR, "engine4_sota_bloom_v18_weights.pt"), map_location=DEVICE, weights_only=True))
e4_model.eval()

training_report = _load_json("quizforge_v11_sota_production_report.json") or _load_json("training_report.json")


# ==============================
# نماذج الطلبات (Pydantic Schemas)
# ==============================
class ReadinessRequest(BaseModel):
    attempts_count: int = Field(ge=0, default=1)
    avg_score: float = Field(ge=0, le=100)
    best_score: float = Field(ge=0, le=100)
    recent_trend: float = Field(ge=-100, le=100, default=0.0)
    avg_sec_per_q: float = Field(ge=1, le=300, default=35.0)
    streak_days: int = Field(ge=0, default=0)
    mistakes_ratio: float = Field(ge=0, le=1, default=0.3)
    hard_q_ratio: float = Field(ge=0, le=1, default=0.3)


class ClassifyQuestionsRequest(BaseModel):
    questions: List[str] = Field(min_length=1)


class MatchLessonQuestionRequest(BaseModel):
    lesson_text: str = Field(min_length=2)
    question_text: str = Field(min_length=3)


class SubmissionItem(BaseModel):
    id: str
    student_name: str
    total_questions: int = Field(ge=1)
    percentage: float = Field(ge=0, le=100)
    duration_seconds: float = Field(ge=1)
    tab_switches: int = Field(ge=0, default=0)
    away_seconds: float = Field(ge=0, default=0.0)
    screenshot_attempts: int = Field(ge=0, default=0)
    copy_attempts: int = Field(ge=0, default=0)


class DetectAnomaliesRequest(BaseModel):
    submissions: List[SubmissionItem]


class ChapterInput(BaseModel):
    title: str
    content: str


class ExamPredictRequest(BaseModel):
    chapters: List[ChapterInput] = Field(min_length=1)
    exercises_text: str = ""
    solutions_text: str = ""
    past_exams_text: str = ""


class VerifyOcrRequest(BaseModel):
    ocr_text: str = ""
    vision_text: str = ""
    ocr_confidence: float = 0.0


# ==============================
# نقاط النهاية (Endpoints)
# ==============================
@app.get("/health")
def health():
    return {
        "status": "running",
        "service": "QuizForge Unified ML Engine (V18/V11 PyTorch)",
        "device": str(DEVICE),
        "models_loaded": [
            "engine1_sota_cross_encoder_v11",
            "engine2_target_cond_v18",
            "engine3_sota_resvae_v11",
            "engine4_sota_bloom_v18",
            "exam_predictor",
            "ocr_engine",
        ],
        "training_metrics": training_report,
    }


@app.post("/match-lesson-question")
def match_lesson_question(req: MatchLessonQuestionRequest):
    enc = e1_tokenizer(
        req.lesson_text,
        req.question_text,
        padding=True,
        truncation=True,
        max_length=192,
        return_tensors="pt",
    )
    with torch.no_grad():
        logits = e1_model(enc["input_ids"].to(DEVICE), enc["attention_mask"].to(DEVICE)).logits.squeeze(-1)
        prob = float(torch.sigmoid(logits).item())
    return {
        "match_probability": round(prob, 4),
        "match_percentage": round(prob * 100.0, 1),
        "is_matched": bool(prob >= e1_threshold),
    }


@app.post("/predict-readiness")
def predict_readiness(req: ReadinessRequest):
    max_steps = int(cfg2.get("max_steps", 20))
    step_dim = int(cfg2.get("step_dim", 15))
    target_dim = int(cfg2.get("target_dim", 7))

    # تحويل إحصائيات الطالب القادمة من المنصة إلى تمثيل V18 الزمني
    avg_20 = (req.avg_score / 100.0) * 20.0
    best_20 = (max(req.best_score, req.avg_score) / 100.0) * 20.0
    trend_20 = (req.recent_trend / 100.0) * 20.0
    base_score_20 = float(np.clip(avg_20 + 0.35 * trend_20, 0.0, 20.0))

    n_blocks = int(np.clip(max(2, req.attempts_count), 2, max_steps))
    padded = np.zeros((max_steps, step_dim), dtype=np.float32)
    mask = np.zeros(max_steps, dtype=bool)

    q_acc_est = float(np.clip(1.0 - req.mistakes_ratio, 0.05, 0.98))
    irt_diff_est = float(-np.log(q_acc_est / (1.0 - q_acc_est)))
    conf_med = float(e2_meta.get("calibration_conf_median", 0.0))

    for b in range(n_blocks):
        prog = (b + 1) / float(n_blocks)
        sc_b = float(np.clip(avg_20 + (prog - 0.5) * trend_20, 0.0, 20.0))
        res_b = (sc_b / 20.0) - q_acc_est
        pos = max_steps - n_blocks + b
        padded[pos, :11] = [
            sc_b, res_b, 0.15, irt_diff_est, req.hard_q_ratio,
            q_acc_est, 1.0, req.avg_sec_per_q, conf_med, 0.0,
            1.0 if req.streak_days > 0 else 4.0
        ]
        padded[pos, 11] = prog
        padded[pos, 12] = avg_20
        padded[pos, 13] = res_b
        padded[pos, 14] = trend_20 / 20.0
        mask[pos] = True

    if e2_meta.get("scaler_seq_mean") and e2_meta.get("scaler_seq_scale"):
        s_mean = np.array(e2_meta["scaler_seq_mean"], dtype=np.float32)
        s_scale = np.clip(np.array(e2_meta["scaler_seq_scale"], dtype=np.float32), 1e-6, None)
        if len(s_mean) == step_dim:
            padded[mask] = (padded[mask] - s_mean) / s_scale

    tgt = np.array([
        irt_diff_est, 0.35, req.hard_q_ratio, q_acc_est, 1.0,
        0.5 if req.streak_days > 0 else 3.0, min(req.attempts_count * 10, 200) / 200.0
    ][:target_dim], dtype=np.float32)

    if e2_meta.get("scaler_tgt_mean") and e2_meta.get("scaler_tgt_scale"):
        t_mean = np.array(e2_meta["scaler_tgt_mean"], dtype=np.float32)
        t_scale = np.clip(np.array(e2_meta["scaler_tgt_scale"], dtype=np.float32), 1e-6, None)
        if len(t_mean) == target_dim:
            tgt = (tgt - t_mean) / t_scale

    with torch.no_grad():
        pm, pq10, pq90 = e2_model(
            torch.from_numpy(padded).unsqueeze(0).to(DEVICE),
            torch.from_numpy(mask).unsqueeze(0).to(DEVICE),
            torch.from_numpy(tgt).unsqueeze(0).to(DEVICE),
            torch.tensor([base_score_20], dtype=torch.float32, device=DEVICE),
        )

    grade_20 = round(float(np.clip(pm.item(), 1.0, 19.8)), 1)
    pred_pct = round((grade_20 / 20.0) * 100.0, 1)

    if pred_pct >= 80:
        level = "ready"
        recommended_difficulty = "hard"
    elif pred_pct >= 58:
        level = "almost_ready"
        recommended_difficulty = "medium"
    else:
        level = "needs_practice"
        recommended_difficulty = "easy"

    return {
        "readiness_pct": pred_pct,
        "predicted_grade_20": grade_20,
        "confidence_range_20": [round(float(pq10.item()), 1), round(float(pq90.item()), 1)],
        "level": level,
        "recommended_difficulty": recommended_difficulty,
    }


@app.post("/classify-questions")
def classify_questions(req: ClassifyQuestionsRequest):
    texts = [q.strip() for q in req.questions if q.strip()]
    if not texts:
        raise HTTPException(status_code=400, detail="No valid question texts provided.")

    enc = e4_tokenizer(texts, padding=True, truncation=True, max_length=e4_max_len, return_tensors="pt")
    cues = torch.tensor(extract_cognitive_cues(texts), dtype=torch.float32, device=DEVICE)

    with torch.no_grad():
        ob, od = e4_model(enc["input_ids"].to(DEVICE), enc["attention_mask"].to(DEVICE), cues)
        bloom_probs = F.softmax(ob, dim=-1).cpu().numpy()
        diff_probs = F.softmax(od, dim=-1).cpu().numpy()

    items = []
    bloom_dist = {k: 0 for k in BLOOM_6_LOWER}
    diff_dist = {k: 0 for k in DIFF_3_LOWER}

    for i in range(len(texts)):
        b_idx = int(np.argmax(bloom_probs[i]))
        d_idx = int(np.argmax(diff_probs[i]))
        b = BLOOM_6_LOWER[b_idx]
        d = DIFF_3_LOWER[d_idx]
        conf = round(float(bloom_probs[i][b_idx]) * 100, 1)

        bloom_dist[b] = bloom_dist.get(b, 0) + 1
        diff_dist[d] = diff_dist.get(d, 0) + 1
        items.append(
            {
                "index": i,
                "bloom": b,
                "difficulty": d,
                "confidence": conf,
            }
        )

    return {
        "total": len(items),
        "bloom_distribution": bloom_dist,
        "difficulty_distribution": diff_dist,
        "items": items,
    }


@app.post("/detect-anomalies")
def detect_anomalies(req: DetectAnomaliesRequest):
    if not req.submissions:
        return {"results": [], "flagged_count": 0}

    p95_thresh = float(e3_meta.get("p95_threshold", 2.5))
    s_mean = e3_meta.get("scaler_mean")
    s_scale = e3_meta.get("scaler_scale")

    feat_rows = []
    raw_sec_list = []
    for s in req.submissions:
        total_q = max(s.total_questions, 1)
        sec_per_q = s.duration_seconds / total_q
        raw_sec_list.append(round(sec_per_q, 2))

        acc_ratio = s.percentage / 100.0
        away_ratio = s.away_seconds / max(s.duration_seconds, 1.0)
        speed_norm = float(np.clip(sec_per_q / 60.0, 0.01, 5.0))
        row_vec = [
            acc_ratio,
            speed_norm,
            float(np.log1p(sec_per_q)),
            acc_ratio / max(speed_norm, 0.05),
            float(s.tab_switches),
            away_ratio,
            float(s.screenshot_attempts),
            float(s.copy_attempts),
        ]
        # ضبط الطول ليتوافق مع input_dim المحفوظ في metadata
        if len(row_vec) < e3_in_dim:
            row_vec.extend([0.0] * (e3_in_dim - len(row_vec)))
        feat_rows.append(row_vec[:e3_in_dim])

    X = np.array(feat_rows, dtype=np.float32)
    if s_mean and s_scale and len(s_mean) == e3_in_dim:
        X = (X - np.array(s_mean, dtype=np.float32)) / np.clip(np.array(s_scale, dtype=np.float32), 1e-6, None)

    with torch.no_grad():
        xt = torch.from_numpy(X).to(DEVICE)
        recon, _, _ = e3_model(xt)
        energies = F.mse_loss(recon, xt, reduction="none").mean(dim=1).cpu().numpy()

    results = []
    flagged_count = 0

    for i, s in enumerate(req.submissions):
        sec_per_q = raw_sec_list[i]
        ml_prob = float(np.clip(energies[i] / max(p95_thresh * 1.4, 1e-3), 0.0, 0.99))

        # 1. طبقة حماية هجينة للحالات السلوكية الواضحة (السرعة مقابل الدرجة)
        rule_prob = 0.0
        if sec_per_q < 5.0 and s.percentage >= 75:
            rule_prob = max(rule_prob, 0.92)
        elif sec_per_q < 3.5 and s.percentage <= 35:
            rule_prob = max(rule_prob, 0.88)
        elif sec_per_q < 2.0:
            rule_prob = max(rule_prob, 0.85)

        # 2. دمج إشارات مراقبة المتصفح
        away_ratio = s.away_seconds / max(s.duration_seconds, 1.0)
        telemetry_prob = 0.0
        if s.screenshot_attempts >= 1:
            telemetry_prob = max(telemetry_prob, min(0.98, 0.78 + 0.06 * s.screenshot_attempts))
        if s.tab_switches >= 3 or (s.tab_switches >= 2 and away_ratio >= 0.25):
            telemetry_prob = max(telemetry_prob, min(0.96, 0.65 + 0.07 * s.tab_switches))
        if s.copy_attempts >= 2:
            telemetry_prob = max(telemetry_prob, 0.80)

        prob = max(ml_prob, rule_prob, telemetry_prob)
        is_suspicious = prob >= 0.60

        reason = "normal"
        if is_suspicious:
            flagged_count += 1
            if s.screenshot_attempts >= 1 or s.copy_attempts >= 2:
                reason = "screenshot_or_copy_detected"
            elif s.tab_switches >= 3 or (s.tab_switches >= 2 and away_ratio >= 0.25):
                reason = "excessive_tab_switching"
            elif sec_per_q < 5.5 and s.percentage >= 75:
                reason = "impossibly_fast_high_score"
            elif sec_per_q < 3.5 and s.percentage <= 35:
                reason = "rapid_random_guessing"
            else:
                reason = "anomalous_speed_score_pattern"

        trust_score = int(np.clip(round((1.0 - prob) * 100), 5, 99))

        results.append(
            {
                "id": s.id,
                "student_name": s.student_name,
                "is_suspicious": is_suspicious,
                "reason": reason,
                "sec_per_question": sec_per_q,
                "trust_score": trust_score,
            }
        )

    return {"results": results, "flagged_count": flagged_count}


@app.post("/predict-exam")
def predict_exam(req: ExamPredictRequest):
    try:
        chapters_data = [{"title": c.title, "content": c.content} for c in req.chapters]
        return predict_exam_from_materials(
            chapters=chapters_data,
            exercises_text=req.exercises_text,
            solutions_text=req.solutions_text,
            past_exams_text=req.past_exams_text,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/extract-ocr")
async def extract_ocr_endpoint(
    file: UploadFile = File(...),
    lang_hint: str = Form("ara+fra+eng"),
):
    try:
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="Empty file uploaded.")
        return extract_file_with_ocr(data, file.filename or "file.png", lang_hint=lang_hint)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR extraction failed: {e}")


@app.post("/verify-ocr")
def verify_ocr_endpoint(req: VerifyOcrRequest):
    return cross_verify_texts(req.ocr_text, req.vision_text, req.ocr_confidence)