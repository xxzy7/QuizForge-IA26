import re
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin


class TextStatsExtractor(BaseEstimator, TransformerMixin):
    """استخراج خصائص لغوية وبنيوية من نص السؤال لتقوية تصنيف الصعوبة وهرم بلوم"""

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        feats = []
        for raw in X:
            text = str(raw or "")
            q = text.lower()
            words = q.split()
            n_words = len(words)
            n_chars = len(text)
            avg_word_len = (sum(len(w) for w in words) / n_words) if n_words else 0.0
            digit_ratio = sum(c.isdigit() for c in text) / max(n_chars, 1)
            has_math = 1.0 if re.search(r"(\d+\s*[\+\-\*/=\^%]|\$|\\frac|\b\d+\.\d+\b)", q) else 0.0
            has_qmark = 1.0 if ("?" in text or "؟" in text) else 0.0
            comma_count = float(text.count(",") + text.count("،") + text.count(";"))
            unique_ratio = (len(set(words)) / n_words) if n_words else 0.0
            feats.append(
                [
                    min(n_words / 50.0, 2.0),
                    min(n_chars / 300.0, 2.0),
                    min(avg_word_len / 12.0, 2.0),
                    digit_ratio * 5.0,
                    has_math,
                    has_qmark,
                    min(comma_count / 5.0, 2.0),
                    unique_ratio,
                ]
            )
        return np.array(feats, dtype=np.float32)