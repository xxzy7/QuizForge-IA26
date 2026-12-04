FROM python:3.11-slim

WORKDIR /app

# تثبيت مكتبات النظام اللازمة لـ LightGBM / CatBoost
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# تحميل نموذج الـ Transformer مسبقاً أثناء البناء لتسريع بدء التشغيل
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2')"

# نسخ الكود والنماذج المدرّبة فقط (بدون مجلد data الضخم)
COPY src/ ./src/
COPY models/ ./models/

# المنفذ الافتراضي لـ Hugging Face Spaces هو 7860
EXPOSE 7860

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "7860"]