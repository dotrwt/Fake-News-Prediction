# TruthLens — Project Explanation, Viva Prep, Poster & Presentation Guide

This guide explains how **TruthLens** works, **which algorithms are used and why**, prepares you for teacher questions (viva/review), and provides ready-to-use copy and layouts for your **academic poster** and **presentation slides**.

---

## 1. 30-Second Explanation (Elevator Pitch for Your Teacher)

> *"TruthLens is an NLP-based Fake News Detection web application built with Python, scikit-learn, and Flask. Initially, training on a single Kaggle dataset gave ~99% accuracy due to single-source bias (Reuters vs. blogs). To make the model generalize to real-world variety, we combined three diverse datasets—ISOT, WELFake (McIntire, BuzzFeed Political, Reuters, Kaggle), and LIAR (PolitiFact claims)—totalling 25,152 unique articles and statements. We compared Logistic Regression, Random Forest, and Naive Bayes on 50,000 TF-IDF unigram and bigram features. Logistic Regression achieved the highest F1-score (0.7912, ~79.4% accuracy) and powers our interactive web UI, which explains each prediction with probabilities, style diagnostics, and word-level highlights."*

---

## 2. Algorithms Used & Why

| Component / Algorithm | Role in TruthLens | Why We Chose It |
| :--- | :--- | :--- |
| **TF-IDF (`TfidfVectorizer`)** | Feature extraction (`50,000` unigrams & bigrams) | Down-weights common filler words and highlights distinctive words/phrases (`ngram_range=(1, 2)`, `min_df=2`, `max_df=0.7`). Much more informative than raw Bag-of-Words counts. |
| **Logistic Regression** *(Best / Served)* | Primary classifier (`79.39%` accuracy, `0.7912` F1) & token explainer | Excels on sparse, high-dimensional text matrices (50,000 features), avoids overfitting on mixed sources, outputs well-calibrated probabilities (`predict_proba`), and its signed weights (`coef_`) directly explain which words pushed toward Real vs. Fake. |
| **Random Forest** | Ensemble tree benchmark (`79.17%` accuracy, `0.7861` F1) | Combines 100 decision trees to capture non-linear combinations of keywords and compare ensemble performance against linear models. |
| **Multinomial Naive Bayes** | Probabilistic baseline (`76.45%` accuracy, `0.7706` F1) | Fast generative baseline grounded in Bayes' theorem; sets a clear lower benchmark showing why discriminative models (Logistic Regression / Random Forest) perform better on diverse news. |

---

## 3. How the Project Works (End-to-End Pipeline)

### Step 1 — Multi-Source Dataset & Cleaning (`train.py`)
To avoid single-publisher bias and test true generalization across writing styles (long news articles + social/political blogs + short factual claims), `load_data()` combines:
1. **ISOT (`data/Fake.csv` + `data/True.csv`):** 5,000 sampled articles (Reuters & political blogs).
2. **WELFake (`data/welfake.parquet`):** 10,000 non-overlapping multi-outlet articles (McIntire, BuzzFeed Political, Reuters, Kaggle — label-aligned so `0 = Fake, 1 = Real`).
3. **LIAR (`data/liar/`):** 10,152 PolitiFact claims (`true`/`mostly-true` → `1` Real; `false`/`barely-true`/`pants-fire` → `0` Fake).

- **Total Deduplicated Corpus:** **25,152** items (**12,737 Real** / **12,415 Fake**).
- **Text Cleaning (`clean_text`):**
  1. Lowercases text.
  2. Strips publisher dateline prefixes like `WASHINGTON (Reuters) -` (`^.{0,60}\(reuters\)\s*-?\s*`) to **prevent source leakage**.
  3. Strips URLs, punctuation, numbers, and collapses whitespace.

### Step 2 — Train / Test Split & TF-IDF Vectorization
- **80 / 20 Stratified Split:** `20,121` training items / `5,031` test items (`2,483` Fake, `2,548` Real).
- **TF-IDF (`TfidfVectorizer`):** `stop_words="english"`, `max_df=0.7`, `min_df=2`, `ngram_range=(1, 2)`, `max_features=50000`.

### Step 3 — Model Training & Results (`train.py`)
All three classifiers are trained on `Xtr` and evaluated on `Xte`:

| Model | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: |
| **Logistic Regression** *(served)* | **0.7939** | 0.8123 | **0.7712** | **0.7912** |
| **Random Forest** | 0.7917 | **0.8189** | 0.7559 | 0.7861 |
| **Multinomial Naive Bayes** | 0.7645 | 0.7604 | 0.7810 | 0.7706 |

- **Best Model Saved:** **Logistic Regression** (`models/model.pkl` is ~401 KB — lightweight, instant startup, and matches `models/explainer.pkl` directly!).

### Step 4 — Prediction & Explainability (`server.py`)
When a user clicks **Analyze** (`POST /api/predict`):
1. Enforces at least **20 words** in the body (`text_stats`) and counts sentences, `!` marks, and ALL-CAPS words.
2. Vectorizes `clean_text(title + " " + text)` and computes `predict_proba(X)` → `p_real`, `p_fake`, `verdict`, `confidence`.
3. Computes per-token contributions `vals * explainer.coef_[0][idx]` to surface the top 8 **real-leaning** and top 8 **fake-leaning** words/bigrams normalized from `0–100`.

---

## 4. Code Map (What Each File Does)

| File | Purpose |
| :--- | :--- |
| `train.py` | Loads ISOT + WELFake + LIAR, cleans text, extracts TF-IDF features, trains 3 models, saves `.pkl` models, CSV metrics, JSON metadata, and confusion matrix PNG. |
| `server.py` | Flask backend serving the UI (`/`), prediction API (`/api/predict`), metrics API (`/api/metrics`), and output images (`/outputs/<name>`). |
| `app.py` | Optional standalone Streamlit UI using the same saved models. |
| `templates/index.html` | Semantic HTML layout (Hero, Analyzer, Recent Checks, Model Insights, How It Works). |
| `static/css/style.css` | Glassmorphic responsive styling, dark/light theme CSS variables, gauge & bar animations. |
| `static/js/app.js` | Frontend state management, sample loaders, API calls, gauge/split-bar rendering, unigram+bigram text highlighter, and history. |
| `run.bat` / `run.sh` | One-click launcher shortcuts for Windows (`run.bat`) and macOS/Linux (`run.sh`). |

---

## 5. Teacher Viva / Q&A Preparation

**Q1: Why is your accuracy ~79.4% instead of 99% like some Kaggle notebooks?**
> *Single-dataset Kaggle notebooks (like ISOT alone) often hit 99% because all Real articles come from Reuters and all Fake articles come from separate blogs, so the model memorizes publisher style instead of truth signals. When we mixed three genuinely diverse datasets—ISOT, WELFake (McIntire/BuzzFeed/Reuters/Kaggle), and LIAR (short PolitiFact statements)—across different lengths and writing styles, accuracy dropped to a realistic ~79.4%, reflecting true cross-source generalization.*

**Q2: Why did you remove `(Reuters)` in `clean_text()`?**
> *To prevent data leakage—otherwise the classifier would cheat by spotting the agency tag `(Reuters)` instead of learning linguistic cues.*

**Q3: Why use TF-IDF instead of Bag-of-Words?**
> *TF-IDF penalizes common words that appear everywhere and boosts discriminative words and two-word bigrams (`ngram_range=(1, 2)`).*

**Q4: Why did Logistic Regression outperform Random Forest and Naive Bayes here?**
> *With 50,000 sparse TF-IDF text features and diverse short + long texts, Logistic Regression learns smooth weights across the entire vocabulary without overfitting individual decision-tree splits, achieving the highest F1 (`0.7912`) while staying fast and ~401 KB in size.*

**Q5: How do you explain *why* an article was flagged as Real or Fake?**
> *For each active TF-IDF feature in the article, we multiply its TF-IDF value by its Logistic Regression coefficient (`vals * coef_`). Positive scores indicate real-leaning tokens; negative scores indicate fake-leaning tokens. The UI displays the top signals and highlights matching words and bigrams directly in the text.*

**Q6: Why require at least 20 words for prediction?**
> *Short 3-word snippets contain too few non-stopword TF-IDF features for reliable classification, so a 20-word floor avoids noisy verdicts.*

**Q7: What are the limitations of TruthLens?**
> *It evaluates linguistic and stylistic patterns from training data rather than checking live factual databases. A calmly written fabricated story can score Real, and breaking news written in sensational all-caps can score Fake.*

---

## 6. Poster Design Guide

Use an **A1 / A0 vertical or 3-column academic poster** layout. Match the app's palette:
- **Background:** `#090b12` (Dark Navy) or `#f4f6fb` (Light Slate for print-friendly posters)
- **Primary Accent:** `#7c5cff` (Violet) & `#22d3ee` (Cyan)
- **Status Colors:** `#2ee59d` (Real / Green) & `#ff5d73` (Fake / Crimson)
- **Fonts:** `Inter` (headings & body) + `JetBrains Mono` (metrics & code tags)

### Suggested 3-Column Poster Layout

```text
+-------------------------------------------------------------------------+
|  HEADER BANNER                                                          |
|  TruthLens: Explainable Multi-Source Fake News Detection (NLP & ML)     |
|  [Your Name(s)] · [Department / College] · [Guide Name]                 |
+-----------------------+-------------------------+-----------------------+
| COLUMN 1: PROBLEM     | COLUMN 2: ARCHITECTURE  | COLUMN 3: RESULTS     |
|                       |                         |                       |
| 1. Problem Statement  | 3. NLP & ML Pipeline    | 5. Model Comparison   |
| - Rapid spread of     |   Raw Text (3 Sources)  |   LR: 79.39% (F1 .791)|
|   misinformation      |     ↓                   |   RF: 79.17% (F1 .786)|
| - Single-source data  |   Clean + Strip Leaks   |   NB: 76.45% (F1 .771)|
|   causes 99% bias     |     ↓                   |                       |
|                       |   TF-IDF (50k features) | 6. Confusion Matrices |
| 2. Diverse Dataset    |     ↓                   |   [Insert PNG from    |
| - ISOT (5,000)        |   LR / RF / NB          |   outputs/confusion_  |
| - WELFake (10,000)    |     ↓                   |   matrices.png]       |
| - LIAR (10,152)       |   Flask API + Token     |                       |
| - Total: 25,152 items |   Weight Explainer      | 7. Future Scope       |
|   (12,737 Real /      |                         | - Fine-tuned BERT /   |
|    12,415 Fake)       | 4. Web App Preview      |   RoBERTa             |
| - 80/20 split         |   [Screenshot of UI     | - Live fact-check API |
|                       |   gauge + highlights]   |   integration         |
+-----------------------+-------------------------+-----------------------+
```

### Architecture Flowchart (Mermaid)

```mermaid
flowchart LR
    A["Input Headline + Article"] --> B["clean_text()<br/>Lowercase, Strip URLs & Reuters Tag"]
    B --> C["TfidfVectorizer<br/>50,000 Unigrams & Bigrams"]
    C --> D["Logistic Regression<br/>model.pkl (Best F1: 0.7912)"]
    D --> E["Verdict + Confidence<br/>p_real / p_fake"]
    D --> F["Top Real & Fake Signals<br/>coef_ * tfidf weights"]
    E --> G["TruthLens Web UI<br/>Gauge, Split Bar & Highlights"]
    F --> G
```

---

## 7. Presentation Slide Deck Blueprint (9 Slides)

1. **Slide 1 — Title Slide:** *TruthLens: Explainable Multi-Source Fake News Detector* + Hero screenshot.
2. **Slide 2 — Problem Statement & Motivation:** Why misinformation spreads fast, why single-dataset 99% accuracy is misleading, and why explainability matters.
3. **Slide 3 — Multi-Source Dataset:** Combining ISOT (`5,000`) + WELFake (`10,000`) + LIAR (`10,152`) = `25,152` balanced items (`12,737` Real / `12,415` Fake), plus `(Reuters)` leak removal.
4. **Slide 4 — Preprocessing & TF-IDF:** `clean_text()` + `TfidfVectorizer` (`50,000` unigrams & bigrams).
5. **Slide 5 — Algorithms Used & Why:** Logistic Regression (linear weights + calibrated probabilities), Random Forest (100-tree ensemble), Multinomial Naive Bayes (probabilistic baseline).
6. **Slide 6 — Experimental Results:** Metrics table (`LR 79.39%`, `RF 79.17%`, `NB 76.45%`) + embedded `outputs/confusion_matrices.png`.
7. **Slide 7 — System Architecture & Explainability:** Flask REST API (`/api/predict`, `/api/metrics`) + token-level weight highlights.
8. **Slide 8 — Live Demo / UI Walkthrough:** Screenshots of Formal (`Looks real`), Sensational (`Looks fake` + style alert), Model Insights, and Dark/Light theme.
9. **Slide 9 — Limitations & Future Scope:** Writing-style vs. factual verification; Transformers (BERT/RoBERTa) and live fact-check APIs.

---

## 8. Live Demo Checklist (Before Presenting)

1. Double-click **`run.bat`** (or **`TruthLens.lnk`**) — starts `server.py` and opens `http://127.0.0.1:5000`.
2. Show the **Hero stats** (`79.4%` accuracy, `25,152` articles, `3` models).
3. Click **Formal style** → point out the animated gauge, Fake/Real probability split bar, real-leaning signals, and highlighted words.
4. Click **Sensational style** → point out the fake verdict, exclamation/ALL-CAPS **Style alert**, and fake-leaning highlights.
5. Scroll to **Model insights** → show the comparison table, bar charts, and confusion matrices (`outputs/confusion_matrices.png`).
6. Toggle **Dark / Light mode** to showcase UI polish.
