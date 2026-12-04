import os
import json
import time
import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import (
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    VotingClassifier,
    VotingRegressor,
)
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.metrics import accuracy_score, f1_score, mean_squared_error, r2_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC
from xgboost import XGBClassifier, XGBRegressor
from lightgbm import LGBMClassifier, LGBMRegressor

from src.nlp_features import TextStatsExtractor

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

READINESS_FEATURES = [
    "attempts_count",
    "avg_score",
    "best_score",
    "recent_trend",
    "avg_sec_per_q",
    "streak_days",
    "mistakes_ratio",
    "hard_q_ratio",
]

ANOMALY_FEATURES = [
    "total_questions",
    "percentage",
    "duration_seconds",
    "sec_per_question",
    "score_speed_ratio",
]


def train_readiness_2_5m() -> dict:
    t0 = time.time()
    df = pd.read_parquet(os.path.join(DATA_DIR, "readiness_5m.parquet"))
    X = df[READINESS_FEATURES].astype(np.float32)
    y = df["readiness_pct"].astype(np.float32)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.10, random_state=42)
    print(f"[1/3] Training Big-Data Readiness Ensemble on {len(df):,} rows (XGB + LGBM + HGB)...")

    xgb = XGBRegressor(
        n_estimators=700,
        learning_rate=0.05,
        max_depth=8,
        subsample=0.8,
        colsample_bytree=0.8,
        tree_method="hist",
        n_jobs=-1,
        random_state=42,
    )
    lgbm = LGBMRegressor(
        n_estimators=700,
        learning_rate=0.05,
        num_leaves=127,
        subsample=0.8,
        colsample_bytree=0.8,
        n_jobs=-1,
        random_state=42,
        verbose=-1,
    )
    hgb = HistGradientBoostingRegressor(
        max_iter=500,
        learning_rate=0.05,
        max_depth=9,
        random_state=42,
    )

    ensemble = VotingRegressor(estimators=[("xgb", xgb), ("lgbm", lgbm), ("hgb", hgb)], weights=[2, 2, 1])
    ensemble.fit(X_train, y_train)

    preds = ensemble.predict(X_test)
    rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
    r2 = float(r2_score(y_test, preds))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "readiness_model.joblib")
    joblib.dump({"model": ensemble, "features": READINESS_FEATURES}, out_path, compress=3)

    metrics = {"samples": int(len(df)), "rmse": round(rmse, 3), "r2_score": round(r2, 5), "train_sec": secs}
    print(f"   -> DONE in {secs}s | RMSE={metrics['rmse']}%, R2={metrics['r2_score']}")
    return metrics


def _make_bigdata_nlp_vectorizer() -> FeatureUnion:
    """HashingVectorizer بـ 524,288 ميزة (استهلاك RAM ثابت + حجم ملف نموذج صغير جداً)"""
    return FeatureUnion(
        [
            (
                "word_hash",
                HashingVectorizer(
                    analyzer="word",
                    ngram_range=(1, 3),
                    n_features=2**18,
                    alternate_sign=False,
                    norm="l2",
                ),
            ),
            (
                "char_hash",
                HashingVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    n_features=2**18,
                    alternate_sign=False,
                    norm="l2",
                ),
            ),
            ("stats", TextStatsExtractor()),
        ]
    )


def _build_bigdata_nlp_ensemble() -> Pipeline:
    svc = CalibratedClassifierCV(LinearSVC(C=1.5, class_weight="balanced", random_state=42), cv=3)
    sgd_log = SGDClassifier(
        loss="log_loss",
        alpha=3e-6,
        max_iter=1500,
        class_weight="balanced",
        random_state=42,
    )
    sgd_mod = SGDClassifier(
        loss="modified_huber",
        alpha=3e-6,
        max_iter=1500,
        class_weight="balanced",
        random_state=42,
    )

    # n_jobs=1 هنا مقصود على Windows لمنع مضاعفة استهلاك RAM أثناء التدريب
    voter = VotingClassifier(
        estimators=[("svc", svc), ("sgd_log", sgd_log), ("sgd_mod", sgd_mod)],
        voting="soft",
        weights=[3, 1, 1],
        n_jobs=1,
    )
    return Pipeline([("vec", _make_bigdata_nlp_vectorizer()), ("clf", voter)])


def train_bloom_550k() -> dict:
    t0 = time.time()
    df = pd.read_parquet(os.path.join(DATA_DIR, "bloom_5m.parquet"))
    X = df["text"].astype(str)
    y_bloom = df["bloom"].astype(str)
    y_diff = df["difficulty"].astype(str)

    print(f"[2/3] Training Big-Data NLP Ensemble (524k features) on {len(df):,} real questions...")

    X_tr, X_te, yb_tr, yb_te = train_test_split(X, y_bloom, test_size=0.10, random_state=42, stratify=y_bloom)
    bloom_pipe = _build_bigdata_nlp_ensemble()
    bloom_pipe.fit(X_tr, yb_tr)
    yb_pred = bloom_pipe.predict(X_te)
    bloom_acc = float(accuracy_score(yb_te, yb_pred))
    bloom_f1 = float(f1_score(yb_te, yb_pred, average="weighted"))

    X_tr2, X_te2, yd_tr, yd_te = train_test_split(X, y_diff, test_size=0.10, random_state=42, stratify=y_diff)
    diff_pipe = _build_bigdata_nlp_ensemble()
    diff_pipe.fit(X_tr2, yd_tr)
    yd_pred = diff_pipe.predict(X_te2)
    diff_acc = float(accuracy_score(yd_te, yd_pred))
    diff_f1 = float(f1_score(yd_te, yd_pred, average="weighted"))

    secs = round(time.time() - t0, 1)
    out_path = os.path.join(MODELS_DIR, "bloom_classifier.joblib")
    joblib.dump({"bloom_model": bloom_pipe, "difficulty_model": diff_pipe}, out_path, compress=3)

    metrics = {
        "samples": int(len(df)),
        "bloom_accuracy": round(bloom_acc, 4),
        "bloom_f1": round(bloom_f1, 4),
        "difficulty_accuracy": round(diff_acc, 4),
        "difficulty_f1": round(diff_f1, 4),
        "train_sec": secs,
    }
    print(
        f"   -> DONE in {secs}s | Bloom Acc={metrics['bloom_accuracy']} (F1={metrics['bloom_f1']}), "
        f"Diff Acc={metrics['difficulty_accuracy']} (F1={metrics['difficulty_f1']})"
    )
    return metrics


def train_anomaly_2m() -> dict:
    t0 = time.time()
    df = pd.read_parquet(os.path.join(DATA_DIR, "classroom_5m.parquet"))
    X = df[ANOMALY_FEATURES].astype(np.float32)
    y = df["is_anomaly_label"].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.10, random_state=42, stratify=y)
    print(f"[3/3] Training Big-Data Anomaly Ensemble on {len(df):,} rows (XGB + LGBM + HGB)...")

    xgb = XGBClassifier(
        n_estimators=500,
        learning_rate=0.05,
        max_depth=8,
        scale_pos_weight=9.0,
        tree_method="hist",
        n_jobs=-1,
        random_state=42,
    )
    lgbm = LGBMClassifier(
        n_estimators=500,
        learning_rate=0.05,
        num_leaves=95,
        class_weight="balanced",
        n_jobs=-1,
        random_state=42,
        verbose=-1,
    )
    hgb = HistGradientBoostingClassifier(
        max_iter=400,
        learning_rate=0.05,
        max_depth=8,
        class_weight="balanced",
        random_state=42,
    )

    voter = VotingClassifier(estimators=[("xgb", xgb), ("lgbm", lgbm), ("hgb", hgb)], voting="soft")
    voter.fit(X_train, y_train)

    y_pred = voter.predict(X_test)
    y_prob = voter.predict_proba(X_test)[:, 1]
    acc = float(accuracy_score(y_test, y_pred))
    f1 = float(f1_score(y_test, y_pred))
    auc = float(roc_auc_score(y_test, y_prob))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "anomaly_detector.joblib")
    joblib.dump({"model": voter, "features": ANOMALY_FEATURES, "type": "bigdata_5m_ensemble"}, out_path, compress=3)

    metrics = {
        "samples": int(len(df)),
        "accuracy": round(acc, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "train_sec": secs,
    }
    print(f"   -> DONE in {secs}s | Acc={metrics['accuracy']}, F1={metrics['f1_score']}, ROC-AUC={metrics['roc_auc']}")
    return metrics


if __name__ == "__main__":
    print("=== 5,000,000+ ROW BIG-DATA DEEP TRAINING: QuizForge ML Engine ===")
    report = {
        "readiness": train_readiness_2_5m(),
        "bloom_classifier": train_bloom_550k(),
        "anomaly_detector": train_anomaly_2m(),
    }
    total_rows = sum(v["samples"] for v in report.values())
    report["total_training_rows"] = total_rows

    report_path = os.path.join(MODELS_DIR, "training_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(f"=== COMPLETE! Total trained rows: {total_rows:,} | Saved in {MODELS_DIR} ===")