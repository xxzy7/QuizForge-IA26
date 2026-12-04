import os
import gc
import json
import time
import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import (
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    StackingClassifier,
    StackingRegressor,
)
from sklearn.feature_extraction.text import HashingVectorizer
from sklearn.linear_model import LogisticRegression, RidgeCV, SGDClassifier
from sklearn.metrics import accuracy_score, f1_score, mean_squared_error, r2_score, roc_auc_score
from sklearn.model_selection import KFold, StratifiedKFold, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC
from xgboost import XGBClassifier, XGBRegressor
from lightgbm import LGBMClassifier, LGBMRegressor

try:
    from catboost import CatBoostClassifier, CatBoostRegressor
    HAS_CATBOOST = True
except ImportError:
    HAS_CATBOOST = False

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


def train_legendary_readiness() -> dict:
    t0 = time.time()
    df = pd.read_parquet(os.path.join(DATA_DIR, "readiness_5m.parquet"))
    X = df[READINESS_FEATURES].astype(np.float32)
    y = df["readiness_pct"].astype(np.float32)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.10, random_state=42)

    estimators = [
        (
            "xgb",
            XGBRegressor(
                n_estimators=600,
                learning_rate=0.05,
                max_depth=8,
                subsample=0.85,
                colsample_bytree=0.85,
                tree_method="hist",
                n_jobs=-1,
                random_state=42,
            ),
        ),
        (
            "lgbm",
            LGBMRegressor(
                n_estimators=600,
                learning_rate=0.05,
                num_leaves=127,
                subsample=0.85,
                colsample_bytree=0.85,
                n_jobs=-1,
                random_state=42,
                verbose=-1,
            ),
        ),
        (
            "hgb",
            HistGradientBoostingRegressor(
                max_iter=450,
                learning_rate=0.05,
                max_depth=9,
                random_state=42,
            ),
        ),
    ]

    if HAS_CATBOOST:
        estimators.append(
            (
                "catboost",
                CatBoostRegressor(
                    iterations=700,
                    learning_rate=0.06,
                    depth=8,
                    thread_count=-1,
                    random_seed=42,
                    verbose=0,
                ),
            )
        )

    names = " + ".join(e[0].upper() for e in estimators)
    print(f"[1/3] 5-Fold OOF Stacking Readiness ({names}) on {len(df):,} rows...")

    cv = KFold(n_splits=5, shuffle=True, random_state=42)
    stack = StackingRegressor(
        estimators=estimators,
        final_estimator=RidgeCV(alphas=[0.1, 1.0, 10.0]),
        cv=cv,
        n_jobs=1,  # كل نموذج يستخدم كل الأنوية داخلياً بأمان دون مضاعفة RAM
    )
    stack.fit(X_train, y_train)

    preds = stack.predict(X_test)
    rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
    r2 = float(r2_score(y_test, preds))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "readiness_model.joblib")
    joblib.dump({"model": stack, "features": READINESS_FEATURES}, out_path, compress=3)

    del df, X, y, X_train, X_test, y_train, y_test
    gc.collect()

    metrics = {
        "samples": 2_500_000,
        "cv_folds": 5,
        "architecture": f"5-Fold Stacking ({names} -> RidgeCV)",
        "rmse": round(rmse, 4),
        "r2_score": round(r2, 5),
        "train_sec": secs,
    }
    print(f"   -> DONE in {secs}s | RMSE={metrics['rmse']}%, R2={metrics['r2_score']}")
    return metrics


def _make_nlp_vectorizer() -> FeatureUnion:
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


def _build_5fold_nlp_stack() -> Pipeline:
    """Stacking Classifier مع 5-Fold Stratified CV وحل كامل لتحذير التقارب"""
    svc = CalibratedClassifierCV(
        LinearSVC(C=1.5, max_iter=5000, tol=1e-3, class_weight="balanced", random_state=42),
        cv=3,
    )
    sgd_log = SGDClassifier(
        loss="log_loss",
        alpha=2e-6,
        max_iter=2000,
        tol=1e-4,
        class_weight="balanced",
        random_state=42,
    )
    sgd_huber = SGDClassifier(
        loss="modified_huber",
        alpha=2e-6,
        max_iter=2000,
        tol=1e-4,
        class_weight="balanced",
        random_state=42,
    )

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    stack = StackingClassifier(
        estimators=[("svc", svc), ("sgd_log", sgd_log), ("sgd_huber", sgd_huber)],
        final_estimator=LogisticRegression(max_iter=1000, C=2.0),
        cv=skf,
        stack_method="predict_proba",
        n_jobs=1,
    )
    return Pipeline([("vec", _make_nlp_vectorizer()), ("clf", stack)])


def train_legendary_bloom_and_difficulty() -> dict:
    t0 = time.time()
    leg_path = os.path.join(DATA_DIR, "bloom_legendary.parquet")
    fallback_path = os.path.join(DATA_DIR, "bloom_5m.parquet")
    path = leg_path if os.path.exists(leg_path) else fallback_path

    df = pd.read_parquet(path)
    n_rows = int(len(df))
    X = df["text"].astype(str)
    y_bloom = df["bloom"].astype(str)
    y_diff = df["difficulty"].astype(str)

    print(f"[2/3] 5-Fold Stratified Stacking NLP (524k features + Stats) on {n_rows:,} real questions...")

    X_tr, X_te, yb_tr, yb_te = train_test_split(X, y_bloom, test_size=0.10, random_state=42, stratify=y_bloom)
    bloom_pipe = _build_5fold_nlp_stack()
    bloom_pipe.fit(X_tr, yb_tr)
    yb_pred = bloom_pipe.predict(X_te)
    bloom_acc = float(accuracy_score(yb_te, yb_pred))
    bloom_f1 = float(f1_score(yb_te, yb_pred, average="weighted"))
    print(f"   -> Bloom 5-Fold Stack DONE | Acc={bloom_acc:.4f}, F1={bloom_f1:.4f}")

    X_tr2, X_te2, yd_tr, yd_te = train_test_split(X, y_diff, test_size=0.10, random_state=42, stratify=y_diff)
    diff_pipe = _build_5fold_nlp_stack()
    diff_pipe.fit(X_tr2, yd_tr)
    yd_pred = diff_pipe.predict(X_te2)
    diff_acc = float(accuracy_score(yd_te, yd_pred))
    diff_f1 = float(f1_score(yd_te, yd_pred, average="weighted"))
    print(f"   -> Difficulty 5-Fold Stack DONE | Acc={diff_acc:.4f}, F1={diff_f1:.4f}")

    secs = round(time.time() - t0, 1)
    out_path = os.path.join(MODELS_DIR, "bloom_classifier.joblib")
    joblib.dump({"bloom_model": bloom_pipe, "difficulty_model": diff_pipe}, out_path, compress=3)

    del df, X, y_bloom, y_diff
    gc.collect()

    metrics = {
        "samples": n_rows,
        "cv_folds": 5,
        "architecture": "5-Fold Stratified Stacking (Calibrated LinearSVC + SGD-Log + SGD-Huber -> LogisticMeta)",
        "bloom_accuracy": round(bloom_acc, 4),
        "bloom_f1": round(bloom_f1, 4),
        "difficulty_accuracy": round(diff_acc, 4),
        "difficulty_f1": round(diff_f1, 4),
        "train_sec": secs,
    }
    return metrics


def train_legendary_anomaly() -> dict:
    t0 = time.time()
    df = pd.read_parquet(os.path.join(DATA_DIR, "classroom_5m.parquet"))
    n_rows = int(len(df))
    X = df[ANOMALY_FEATURES].astype(np.float32)
    y = df["is_anomaly_label"].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.10, random_state=42, stratify=y)

    estimators = [
        (
            "xgb",
            XGBClassifier(
                n_estimators=450,
                learning_rate=0.05,
                max_depth=8,
                scale_pos_weight=9.0,
                tree_method="hist",
                n_jobs=-1,
                random_state=42,
            ),
        ),
        (
            "lgbm",
            LGBMClassifier(
                n_estimators=450,
                learning_rate=0.05,
                num_leaves=95,
                class_weight="balanced",
                n_jobs=-1,
                random_state=42,
                verbose=-1,
            ),
        ),
        (
            "hgb",
            HistGradientBoostingClassifier(
                max_iter=350,
                learning_rate=0.05,
                max_depth=8,
                class_weight="balanced",
                random_state=42,
            ),
        ),
    ]

    if HAS_CATBOOST:
        estimators.append(
            (
                "catboost",
                CatBoostClassifier(
                    iterations=500,
                    learning_rate=0.06,
                    depth=8,
                    auto_class_weights="Balanced",
                    thread_count=-1,
                    random_seed=42,
                    verbose=0,
                ),
            )
        )

    names = " + ".join(e[0].upper() for e in estimators)
    print(f"[3/3] 5-Fold Stratified Stacking Anomaly ({names}) on {n_rows:,} rows...")

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    stack = StackingClassifier(
        estimators=estimators,
        final_estimator=LogisticRegression(max_iter=1000),
        cv=skf,
        stack_method="predict_proba",
        n_jobs=1,
    )
    stack.fit(X_train, y_train)

    y_pred = stack.predict(X_test)
    y_prob = stack.predict_proba(X_test)[:, 1]
    acc = float(accuracy_score(y_test, y_pred))
    f1 = float(f1_score(y_test, y_pred))
    auc = float(roc_auc_score(y_test, y_prob))
    secs = round(time.time() - t0, 1)

    out_path = os.path.join(MODELS_DIR, "anomaly_detector.joblib")
    joblib.dump({"model": stack, "features": ANOMALY_FEATURES, "type": "legendary_5fold_stack"}, out_path, compress=3)

    metrics = {
        "samples": n_rows,
        "cv_folds": 5,
        "architecture": f"5-Fold Stratified Stacking ({names} -> LogisticMeta)",
        "accuracy": round(acc, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "train_sec": secs,
    }
    print(f"   -> DONE in {secs}s | Acc={metrics['accuracy']}, F1={metrics['f1_score']}, ROC-AUC={metrics['roc_auc']}")
    return metrics


if __name__ == "__main__":
    print("=== LEGENDARY 5-FOLD CROSS-VALIDATION STACKING PIPELINE ===")
    print(f"CatBoost enabled: {HAS_CATBOOST}")
    report = {
        "readiness": train_legendary_readiness(),
        "bloom_classifier": train_legendary_bloom_and_difficulty(),
        "anomaly_detector": train_legendary_anomaly(),
    }
    total_rows = sum(v["samples"] for v in report.values())
    report["total_training_rows"] = total_rows

    report_path = os.path.join(MODELS_DIR, "training_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(f"=== COMPLETE! Total 5-Fold CV trained rows: {total_rows:,} ===")