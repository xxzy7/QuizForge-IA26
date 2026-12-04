import io
import os
import re
import difflib
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Tuple

import fitz  # PyMuPDF
from PIL import Image, ImageEnhance, ImageOps

# اكتشاف محركات الـ OCR المتوفرة تلقائياً
try:
    import pytesseract
    _win_tess = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    if os.name == "nt" and os.path.exists(_win_tess):
        pytesseract.pytesseract.tesseract_cmd = _win_tess
    HAS_TESSERACT = True
except Exception:
    HAS_TESSERACT = False

try:
    from rapidocr_onnxruntime import RapidOCR
    _rapid_ocr = RapidOCR()
    HAS_RAPIDOCR = True
except Exception:
    _rapid_ocr = None
    HAS_RAPIDOCR = False

# عتبة الثقة المطلوبة للاعتماد المحلي وتوفير استدعاءات الـ API
CONFIDENCE_THRESHOLD = 85.0


def _preprocess_image(img: Image.Image) -> Image.Image:
    """ضبط سريع للأبعاد والتباين دون إبطاء المعالجة"""
    img = ImageOps.exif_transpose(img).convert("RGB")
    w, h = img.size
    max_side = max(w, h)
    # تصغير الصور الضخمة جداً وتكبير الصغيرة باعتدال
    if max_side > 1600:
        scale = 1600 / max_side
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.BILINEAR)
    elif max_side < 900:
        scale = 1100 / max_side
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.BILINEAR)

    gray = ImageOps.grayscale(img)
    return ImageEnhance.Contrast(gray).enhance(1.45)


def _text_quality_score(text: str) -> float:
    """تقييم جودة النص المستخرج (0 إلى 100) لكشف الرموز المشوّهة"""
    clean = text.strip()
    if len(clean) < 15:
        return 0.0
    valid_chars = len(re.findall(r"[A-Za-z0-9\u0600-\u06FF\u00C0-\u017F\s.,;:?!()\-+=/%]", clean))
    ratio = valid_chars / max(len(clean), 1)
    words = [w for w in clean.split() if len(w) >= 2]
    word_factor = min(1.0, len(words) / 20.0)
    return round(min(100.0, (ratio * 85.0) + (word_factor * 15.0)), 1)


def ocr_pil_image(img: Image.Image, lang_hint: str = "ara+fra+eng") -> Tuple[str, float, str]:
    """
    قراءة سريعة بنظام التوقف المبكر (Short-Circuit):
    - يبدأ بمحرك Tesseract السريع (--oem 1 --psm 6).
    - إذا كانت الثقة >= 85% يعيد النتيجة فوراً دون إضاعة وقت في RapidOCR.
    """
    prep = _preprocess_image(img)
    best: Tuple[str, float, str] = ("", 0.0, "none")

    if HAS_TESSERACT:
        try:
            text = pytesseract.image_to_string(
                prep, lang=lang_hint, config="--oem 1 --psm 6"
            ).strip()
            q_score = _text_quality_score(text)
            if text:
                best = (text, q_score, "tesseract")
                if q_score >= CONFIDENCE_THRESHOLD and len(text) >= 35:
                    return best
        except Exception:
            pass

    if HAS_RAPIDOCR and _rapid_ocr is not None:
        try:
            import numpy as np
            res, _ = _rapid_ocr(np.array(img.convert("RGB")))
            if res:
                lines = [item[1].strip() for item in res if item[1].strip()]
                confs = [float(item[2]) * 100.0 for item in res if len(item) >= 3]
                text = "\n".join(lines).strip()
                avg_conf = sum(confs) / len(confs) if confs else _text_quality_score(text)
                q_score = _text_quality_score(text)
                final_conf = round(0.5 * avg_conf + 0.5 * q_score, 1)
                if final_conf > best[1]:
                    best = (text, final_conf, "rapidocr")
        except Exception:
            pass

    return best


def _ocr_png_bytes(args: Tuple[int, bytes, str]) -> Tuple[int, str, float]:
    idx, png_bytes, lang_hint = args
    img = Image.open(io.BytesIO(png_bytes))
    txt, conf, _ = ocr_pil_image(img, lang_hint=lang_hint)
    return idx, txt, conf


def extract_file_with_ocr(
    file_bytes: bytes,
    filename: str,
    max_ocr_pages: int = 10,
    lang_hint: str = "ara+fra+eng",
) -> Dict[str, Any]:
    """استخراج ذكي وسريع لملفات الصور و PDF مع بوابة ثقة 85%"""
    ext = os.path.splitext(filename.lower())[1].lstrip(".")

    if ext in ("png", "jpg", "jpeg", "webp", "bmp"):
        img = Image.open(io.BytesIO(file_bytes))
        text, conf, engine = ocr_pil_image(img, lang_hint=lang_hint)
        needs_api = conf < CONFIDENCE_THRESHOLD or len(text) < 40
        return {
            "text": text,
            "page_count": 1,
            "method": f"ocr:{engine}",
            "confidence": conf,
            "low_confidence_pages": [1] if needs_api else [],
            "needs_vision_verify": needs_api,
        }

    if ext == "pdf":
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        page_count = len(doc)
        pages_text: Dict[int, str] = {}
        pages_conf: Dict[int, float] = {}
        ocr_tasks: List[Tuple[int, bytes, str]] = []

        try:
            for idx in range(page_count):
                page = doc[idx]
                native_text = (page.get_text("text") or "").strip()
                if len(native_text) >= 35:
                    pages_text[idx] = native_text
                    pages_conf[idx] = 98.0
                elif len(ocr_tasks) < max_ocr_pages:
                    # 150 DPI أسرع بـ 2.5x من 200 DPI مع وضوح ممتاز
                    pix = page.get_pixmap(dpi=150)
                    ocr_tasks.append((idx, pix.tobytes("png"), lang_hint))
        finally:
            doc.close()

        # معالجة صفحات الـ OCR بالتوازي على عدة أنوية معالج
        if ocr_tasks:
            workers = min(4, len(ocr_tasks), os.cpu_count() or 2)
            with ThreadPoolExecutor(max_workers=workers) as pool:
                for idx, txt, c in pool.map(_ocr_png_bytes, ocr_tasks):
                    pages_text[idx] = txt
                    pages_conf[idx] = c

        ordered_text = [pages_text[i] for i in sorted(pages_text.keys()) if pages_text[i]]
        confs = [pages_conf[i] for i in sorted(pages_conf.keys())]
        low_conf_pages = [i + 1 for i, c in pages_conf.items() if c < CONFIDENCE_THRESHOLD]

        full_text = "\n\n".join(ordered_text).strip()
        avg_conf = round(sum(confs) / len(confs), 1) if confs else 0.0
        method = "hybrid_pdf_ocr" if ocr_tasks else "pdf_native"

        return {
            "text": full_text,
            "page_count": page_count,
            "method": method,
            "confidence": avg_conf,
            "low_confidence_pages": sorted(low_conf_pages),
            "needs_vision_verify": len(low_conf_pages) > 0 or avg_conf < CONFIDENCE_THRESHOLD,
        }

    raise ValueError(f"Unsupported file extension for OCR: .{ext}")


def cross_verify_texts(ocr_text: str, vision_text: str, ocr_confidence: float = 0.0) -> Dict[str, Any]:
    """التحقق المتبادل بين نص الـ OCR المحلي ونص Vision API عند الحاجة"""
    o = re.sub(r"\s+", " ", (ocr_text or "")).strip()
    v = re.sub(r"\s+", " ", (vision_text or "")).strip()

    if not o and not v:
        return {"verified_text": "", "agreement_pct": 0.0, "winner": "none", "status": "failed"}
    if not o:
        return {"verified_text": vision_text.strip(), "agreement_pct": 100.0, "winner": "vision_api", "status": "vision_only"}
    if not v:
        return {"verified_text": ocr_text.strip(), "agreement_pct": 100.0, "winner": "local_ocr", "status": "ocr_only"}

    sim = difflib.SequenceMatcher(None, o.lower(), v.lower()).ratio()
    agreement_pct = round(sim * 100.0, 1)
    o_qual = _text_quality_score(o)
    v_qual = _text_quality_score(v)

    if agreement_pct >= 85.0:
        winner = "vision_api" if (v_qual >= o_qual or len(v) >= len(o)) else "local_ocr"
        chosen = vision_text.strip() if winner == "vision_api" else ocr_text.strip()
        status = "high_confidence_verified"
    else:
        if v_qual + 5.0 >= o_qual and len(v) >= len(o) * 0.65:
            winner = "vision_api"
            chosen = vision_text.strip()
        elif ocr_confidence >= 90.0 and len(o) > len(v) * 1.25:
            winner = "local_ocr"
            chosen = ocr_text.strip()
        else:
            winner = "vision_api"
            chosen = vision_text.strip()
        status = "cross_checked_resolved"

    return {
        "verified_text": chosen,
        "agreement_pct": agreement_pct,
        "ocr_quality": o_qual,
        "vision_quality": v_qual,
        "winner": winner,
        "status": status,
    }