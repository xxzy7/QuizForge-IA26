# QuizForge IA26 — AI & ML Intelligent Assessment Platform

**QuizForge IA26** is an end-to-end educational assessment, active recall, and university exam-simulation platform combining **Multi-Provider LLM Orchestration**, **Hybrid Vision OCR**, **5 Specialized Machine Learning Engines**, **Cloud Sync**, and **Live Classroom Mode**.

---

## Key Features & Architecture

### 1. Multi-API LLM Orchestration (`Cloudflare Workers`)
- **Automatic Failover & Load Balancing**: Distributes requests across up to 10 isolated AI providers (`Groq`, `Gemini 3.8 Flash`, `GPT-6 Luna`, `DeepSeek V4.1`, `Llama 3.3 70B`, `OpenRouter`, `Mistral`, `Cerebras`, `OpenAI`) with automatic fallback on rate limits or timeouts.
- **Diverse Question Formats**: Generates **MCQ**, **True/False**, **Multiple-Select**, **Fill-in-the-Blank** (with balanced distractor shuffling), and **Mixed** assessments in **Arabic**, **French**, and **English** (with auto-detection).
- **Study Packs & AI Tutor**: Automatically generates structured study summaries (overview, key points, glossary terms) and provides step-by-step interactive AI tutoring with real-world examples and distractor analysis.

### 2. Specialized Machine Learning Engines (`quizforge-ml` — Python / FastAPI / PyTorch / CatBoost)
1. **Engine 1 — Semantic Lesson & Exam Matcher**: Cross-Encoder & Bi-Encoder architecture matching course chapters and TD exercises against exam concepts.
2. **Engine 2 — Student Grade & Readiness Predictor**: Target-conditioned ensemble regressor predicting `0–20` exam scores with confidence intervals from accuracy and solving speed.
3. **Engine 3 — Deep Behavioral Anti-Cheat Detector**: Residual Variational Autoencoder (`ResVAE`) + browser telemetry detecting anomalous solving patterns in Live Classroom mode.
4. **Engine 4 — Bloom's Taxonomy & Difficulty Classifier**: Classifies every question across all 6 cognitive levels (*Remember, Understand, Apply, Analyze, Evaluate, Create*) and 3 difficulty tiers (*Easy, Medium, Hard*), paired with an iterative AI+ML calibration loop.
5. **Engine 5 — Professor Exam Predictor**: Analyzes course lectures, TD exercises, professor solutions, and past exams to compute chapter exam probabilities and generate simulated professor-style exams with quantitative/theoretical quotas.

### 3. Hybrid Vision OCR Pipeline
- Combines fast local client-side OCR with server-side **Vision LLM Cross-Verification** to extract clean text, tables, and mathematical formulas from scanned lecture slides and PDFs.

### 4. Interactive Modes, Export & Cloud Sync
- **Practice & Strict Exam Modes**: Instant feedback or timed exam simulation with negative marking options (`-0.25`, `-0.5`, `-1`), keyboard shortcuts, and remediation quizzes built from past mistakes.
- **Flashcards & Folder Organization**: Spaced-style flip cards, subject folders, pinning, and search.
- **Firebase Auth & Firestore Sync**: Guest, Free, and Pro tiers with monthly quota tracking, personalized AI learner profiles, and real-time cloud archive sync.
- **Professional Export**: Export quizzes and predicted exams to **PDF**, **DOCX** (Word), and **TXT** with or without answer keys and explanations.

---

## Project Structure

```text
QuizForge-IA26/
├── src/                        # React 18 + TypeScript + Vite + Tailwind CSS Frontend
│   ├── components/             # Modals (Auth, Profile, Pricing, Export, Classroom) & Brand UI
│   ├── context/                # AppContext & AuthContext (Firebase + LocalStorage sync)
│   ├── lib/                    # Cloudflare API client, ML API client, OCR/PDF/DOCX extractors & exporters
│   └── pages/                  # Landing, Dashboard, CreateQuiz, QuizEditor, QuizPlayer, Flashcards, ExamPredictor
├── quizforge-api/              # Cloudflare Worker (Multi-API LLM router, Vision OCR, AI Tutor)
├── quizforge-ml/               # FastAPI + PyTorch/CatBoost ML Inference & Training Pipeline
├── functions/                  # Firebase Cloud Functions scaffolding
├── firebase.json               # Firebase Hosting & Firestore configuration
├── firestore.rules             # Firestore security rules
└── .env.example                # Frontend environment variables template