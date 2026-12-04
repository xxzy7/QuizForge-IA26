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
    StackingRegressor,
    VotingClassifier,
)
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge, SGDClassifier
from sklearn.metrics import accuracy_score, f1_score, mean_squared_error, r2_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import StandardScaler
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


def train_deep_readiness_model() -> dict:
    t0 = time.time()
    df = pd.read_csv(os.path.join(DATA_DIR, "readiness_dataset.csv"))
    X = df[READINESS_FEATURES]
    y = df["readiness_pct"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)

    xgb = XGBRegressor(
        n_estimators=650,
        learning_rate=0.035,
        max_depth=8,
        subsample=0.85,
        colsample_bytree=0.85,
        tree_method="hist",
        n_jobs=-1,
        random_state=42,
    )
    lgbm = LGBMRegressor(
        n_estimators=650,
        learning_rate=0.035,
        num_leaves=95,
        subsample=0.85,
        colsample_bytree=0.85,
        n_jobs=-1,
        random_state=42,
        verbose=-1,
    )
    hgb = HistGradientBoostingRegressor(
        max_iter=500,
        learning_rate=0.035,
        max_depth=9,
        random_state=42,
    )
    mlp = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "net",
                MLPRegressor(
                    hidden_layer_sizes=(128, 64, 32),
                    activation="relu",
                    max_iter=80,
                    n_iter_no_change=8,
                    batch_size=1024,
                    early_stopping=True,
                    random_state=42,
                ),
            ),
        ]
    )

    stack = StackingRegressor(
        estimators=[("xgb", xgb), ("lgbm", lgbm), ("hgb", hgb), ("mlp", mlp)],
        final_estimator=Ridge(alpha=1.0),
        cv=3,
        n_jobs=-1,
    )

    print(f"[1/3] Training Ultra Stacking Readiness Model on {len(df):,} rows...")
    stack.fit(X_train, y_train)

    preds = stack.predict(X_test)
    rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
    r2 = float(r2_score(y_test, preds))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "readiness_model.joblib")
    joblib.dump({"model": stack, "features": READINESS_FEATURES}, out_path, compress=3)

    metrics = {"samples": len(df), "rmse": round(rmse, 3), "r2_score": round(r2, 4), "train_sec": secs}
    print(f"   -> DONE in {secs}s | RMSE={metrics['rmse']}%, R2={metrics['r2_score']}")
    return metrics


def _make_ultra_vectorizer() -> FeatureUnion:
    return FeatureUnion(
        [
            (
                "word",
                TfidfVectorizer(
                    analyzer="word",
                    ngram_range=(1, 3),
                    max_features=80000,
                    sublinear_tf=True,
                ),
            ),
            (
                "char",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    max_features=70000,
                    sublinear_tf=True,
                ),
            ),
            ("stats", TextStatsExtractor()),
        ]
    )


def _build_ultra_nlp_ensemble() -> Pipeline:
    lr = LogisticRegression(max_iter=1500, C=4.0, class_weight="balanced")
    svc = CalibratedClassifierCV(LinearSVC(C=1.5, class_weight="balanced", random_state=42), cv=3)
    sgd = SGDClassifier(loss="log_loss", alpha=5e-6, max_iter=1500, class_weight="balanced", random_state=42)

    voter = VotingClassifier(
        estimators=[("lr", lr), ("svc", svc), ("sgd", sgd)],
        voting="soft",
        weights=[2, 3, 1],
        n_jobs=-1,
    )
    return Pipeline([("vec", _make_ultra_vectorizer()), ("clf", voter)])


def train_deep_bloom_and_difficulty_models() -> dict:
    t0 = time.time()
    df = pd.read_csv(os.path.join(DATA_DIR, "bloom_questions.csv"))
    X = df["text"].astype(str)
    y_bloom = df["bloom"].astype(str)
    y_diff = df["difficulty"].astype(str)

    print(f"[2/3] Training Ultra NLP Ensemble (+Linguistic Stats) on {len(df):,} real questions...")

    X_tr, X_te, yb_tr, yb_te = train_test_split(X, y_bloom, test_size=0.15, random_state=42, stratify=y_bloom)
    bloom_pipe = _build_ultra_nlp_ensemble()
    bloom_pipe.fit(X_tr, yb_tr)
    yb_pred = bloom_pipe.predict(X_te)
    bloom_acc = float(accuracy_score(yb_te, yb_pred))
    bloom_f1 = float(f1_score(yb_te, yb_pred, average="weighted"))

    X_tr2, X_te2, yd_tr, yd_te = train_test_split(X, y_diff, test_size=0.15, random_state=42, stratify=y_diff)
    diff_pipe = _build_ultra_nlp_ensemble()
    diff_pipe.fit(X_tr2, yd_tr)
    yd_pred = diff_pipe.predict(X_te2)
    diff_acc = float(accuracy_score(yd_te, yd_pred))
    diff_f1 = float(f1_score(yd_te, yd_pred, average="weighted"))

    secs = round(time.time() - t0, 1)
    out_path = os.path.join(MODELS_DIR, "bloom_classifier.joblib")
    joblib.dump({"bloom_model": bloom_pipe, "difficulty_model": diff_pipe}, out_path, compress=3)

    metrics = {
        "samples": len(df),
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


def train_deep_anomaly_detector() -> dict:
    t0 = time.time()
    df = pd.read_csv(os.path.join(DATA_DIR, "classroom_behavior.csv"))
    X = df[ANOMALY_FEATURES]
    y = df["is_anomaly_label"].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42, stratify=y)

    xgb = XGBClassifier(
        n_estimators=450,
        learning_rate=0.05,
        max_depth=7,
        scale_pos_weight=9.0,
        tree_method="hist",
        n_jobs=-1,
        random_state=42,
    )
    lgbm = LGBMClassifier(
        n_estimators=450,
        learning_rate=0.05,
        num_leaves=63,
        class_weight="balanced",
        n_jobs=-1,
        random_state=42,
        verbose=-1,
    )
    hgb = HistGradientBoostingClassifier(
        max_iter=400,
        learning_rate=0.05,
        max_depth=7,
        class_weight="balanced",
        random_state=42,
    )

    voter = VotingClassifier(
        estimators=[("xgb", xgb), ("lgbm", lgbm), ("hgb", hgb)],
        voting="soft",
        n_jobs=-1,
    )

    print(f"[3/3] Training Ultra Anomaly Ensemble on {len(df):,} rows...")
    voter.fit(X_train, y_train)

    y_pred = voter.predict(X_test)
    y_prob = voter.predict_proba(X_test)[:, 1]
    acc = float(accuracy_score(y_test, y_pred))
    f1 = float(f1_score(y_test, y_pred))
    auc = float(roc_auc_score(y_test, y_prob))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "anomaly_detector.joblib")
    joblib.dump({"model": voter, "features": ANOMALY_FEATURES, "type": "ultra_ensemble"}, out_path, compress=3)

    metrics = {
        "samples": len(df),
        "accuracy": round(acc, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "train_sec": secs,
    }
    print(f"   -> DONE in {secs}s | Acc={metrics['accuracy']}, F1={metrics['f1_score']}, ROC-AUC={metrics['roc_auc']}")
    return metrics


if __name__ == "__main__":
    print("=== ULTRA DEEP TRAINING: QuizForge Unified ML Engine (1,000,000+ Total Rows) ===")
    report = {
        "readiness": train_deep_readiness_model(),
        "bloom_classifier": train_deep_bloom_and_difficulty_models(),
        "anomaly_detector": train_deep_anomaly_detector(),
    }
    report_path = os.path.join(MODELS_DIR, "training_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(f"=== ALL ULTRA MODELS SAVED IN {MODELS_DIR} ===")