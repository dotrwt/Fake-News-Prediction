# TruthLens — Project Explanation, Viva Prep, Poster & Presentation Guide

This guide explains how **TruthLens** works in plain language, prepares you for teacher questions (viva/review), and gives you ready-to-use copy and layouts for your **academic poster** and **presentation slides**.

---

## 1. 30-Second Explanation (Elevator Pitch for Your Teacher)

> *"TruthLens is an NLP-based Fake News Detection web application built with Python, scikit-learn, and Flask. We trained and compared three machine learning algorithms—Logistic Regression, Naive Bayes, and Random Forest—on 38,825 cleaned news articles using 50,000 TF-IDF unigram and bigram features. Random Forest achieved the highest accuracy (98.88%) and F1-score (0.9897) and serves live predictions through an interactive web interface. Beyond just saying 'Real' or 'Fake', TruthLens explains why by displaying a probability split, writing-style diagnostics, and word-level highlights showing which terms pushed the verdict each way."*

---

## 2. How the Project Works (End-to-End Pipeline)

### Step 1 — Dataset & Cleaning (`train.py` → `load_data()` & `clean_text()`)
- **Raw Data:** Kaggle *Fake and Real News Dataset*:
  - `data/Fake.csv`: **23,481** articles (`label = 0`)
  - `data/True.csv`: **21,417** articles (`label = 1`)
  - Combined raw total: **44,898** rows with columns `title`, `text`, `subject`, `date`.
- **Combining Headline & Body:** `title + " " + text` are joined into a single `content` field.
- **Text Cleaning (`clean_text`):**
  1. Converts text to lowercase.
  2. Removes publisher prefix tags like `WASHINGTON (Reuters) - ` using regex `^.{0,60}\(reuters\)\s*-?\s*` — **crucial to prevent data leakage** (otherwise the model would cheat by spotting the word `"reuters"` instead of learning writing style).
  3. Strips URLs (`http...`, `www...`).
  4. Strips punctuation, numbers, and special characters (`[^a-z\s]`), and collapses extra spaces.
- **Deduplication & Shuffling:** Drops empty or duplicate articles, leaving **38,825 unique articles** (**20,925 Real** and **17,900 Fake**), shuffled with `random_state=42`.

### Step 2 — Train / Test Split & Feature Engineering (`train.py` → `main()`)
- **Stratified Split (`80 / 20`):**
  - Training set: **31,060** articles
  - Test set: **7,765** articles (`3,580` Fake, `4,185` Real)
  - `stratify=df["label"]` keeps the Real/Fake ratio balanced in both splits.
- **TF-IDF Vectorization (`TfidfVectorizer`):**
  - `stop_words="english"`: removes common filler words (*the, is, at*).
  - `min_df=2`: ignores typos/words appearing in fewer than 2 training articles.
  - `max_df=0.7`: ignores overly common words appearing in >70% of articles.
  - `ngram_range=(1, 2)`: captures single words (**unigrams**, e.g., `minister`) and two-word phrases (**bigrams**, e.g., `prime minister`, `breaking news`).
  - `max_features=50000`: caps vocabulary at the top 50,000 weighted features.

### Step 3 — Model Training & Benchmarking (`train.py`)
All three models train on the exact same `Xtr` matrix and are evaluated on `Xte`:

| Model | Hyperparameters | Accuracy | Precision | Recall | F1-Score |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Random Forest** | `n_estimators=100, random_state=42` | **0.9888** | 0.9853 | **0.9940** | **0.9897** |
| **Logistic Regression** | `max_iter=1000` | 0.9885 | **0.9860** | 0.9928 | 0.9894 |
| **Multinomial Naive Bayes** | default | 0.9549 | 0.9635 | 0.9524 | 0.9579 |

- **Model Selection:** The models are sorted by **F1-Score** (`res.sort_values("F1", ascending=False)`). **Random Forest** wins and is saved as `models/model.pkl` (~89.77 MB).
- **Saved Artifacts:**
  - `models/model.pkl` — Best classifier (Random Forest)
  - `models/vectorizer.pkl` — Fitted TF-IDF vectorizer
  - `models/explainer.pkl` — Trained Logistic Regression model (used for word-level explanations)
  - `models/best_name.pkl` — String `"Random Forest"`
  - `outputs/model_comparison.csv` — Evaluation metrics table
  - `outputs/confusion_matrices.png` — Side-by-side confusion matrices of all 3 models
  - `outputs/meta.json` — Dataset and feature counts

### Step 4 — Prediction & Explainability (`server.py`)
When a user clicks **Analyze** in the browser (`POST /api/predict`):
1. **Validation (`text_stats`):** Requires at least **20 words** in the article body (otherwise returns HTTP `400`). Also counts sentences, exclamation marks (`!`), and ALL-CAPS words (`len >= 3`).
2. **Prediction:** Cleans `title + " " + text`, transforms with `vectorizer.pkl`, and calls `model.predict_proba(X)` to get `p_real` and `p_fake`. If `p_real >= 0.5`, verdict is `"real"`, else `"fake"`; `confidence = max(p_real, 1 - p_real) * 100`.
3. **Word-Level Explanation (`explain()`):**
   - Multiplies each present TF-IDF feature value by its Logistic Regression coefficient: `contrib = vals * explainer.coef_[0][idx]`.
   - Positive contributions push toward **Real** (`signals_real`, top 8); negative contributions push toward **Fake** (`signals_fake`, top 8).
   - Weights are normalized to `0–100` relative to the strongest token in that article.

### Step 5 — Frontend Interface (`templates/index.html`, `static/css/style.css`, `static/js/app.js`)
- Loads metrics dynamically from `GET /api/metrics` into the navbar badge, hero stat counters, comparison bar charts, metrics table, and confusion matrix image (`/outputs/confusion_matrices.png`).
- Sends articles to `POST /api/predict` and animates the semicircle gauge, Fake/Real probability split bar, signal bars, style diagnostics, and unigram/bigram text highlights.
- Stores up to 8 recent checks locally in `localStorage` and supports dark/light themes.

---

## 3. Code Map (What Each File Does)

| File | Purpose |
| :--- | :--- |
| `train.py` | Loads CSVs, cleans text, extracts TF-IDF features, trains 3 models, saves `.pkl` models, CSV metrics, JSON metadata, and confusion matrix PNG. |
| `server.py` | Flask backend serving the UI (`/`), prediction API (`/api/predict`), metrics API (`/api/metrics`), and output images (`/outputs/<name>`). |
| `app.py` | Optional standalone Streamlit UI using the same saved models. |
| `templates/index.html` | Semantic HTML layout (Hero, Analyzer, Recent Checks, Model Insights, How It Works). |
| `static/css/style.css` | Glassmorphic responsive styling, dark/light theme CSS variables, gauge & bar animations. |
| `static/js/app.js` | Frontend state management, sample loaders, API calls, gauge/split-bar rendering, unigram+bigram text highlighter, and history. |
| `run.bat` / `run.sh` | One-click launcher shortcuts for Windows (`run.bat`) and macOS/Linux (`run.sh`). |

---

## 4. Teacher Viva / Q&A Preparation

**Q1: Why did you remove `(Reuters)` in `clean_text()`?**
> *In the Kaggle dataset, almost every real article starts with a dateline like `WASHINGTON (Reuters) -`. If we kept `(Reuters)`, the models would achieve artificially high accuracy simply by memorizing the publisher tag rather than learning journalistic language patterns. Removing it prevents source leakage.*

**Q2: Why use TF-IDF instead of Bag-of-Words (CountVectorizer)?**
> *Bag-of-Words gives high importance to frequent words regardless of meaning. TF-IDF down-weights words that appear across many articles and boosts terms that are distinctive to a specific article or style. Using `ngram_range=(1, 2)` also captures meaningful two-word phrases.*

**Q3: Why train three models instead of just one?**
> *Different algorithms make different assumptions: Naive Bayes assumes word independence (fast baseline), Logistic Regression learns linear feature weights, and Random Forest captures non-linear combinations of features across 100 decision trees. Comparing them objectively on precision, recall, and F1-score justifies our final model choice.*

**Q4: Why did you choose the best model using F1-score instead of just Accuracy?**
> *Accuracy alone can hide class imbalances between false positives and false negatives. F1-score is the harmonic mean of Precision and Recall, ensuring the model both catches fake news reliably (high recall) and avoids falsely flagging real news (high precision). Random Forest led with `0.9897` F1.*

**Q5: Random Forest doesn't have linear word weights like Logistic Regression—how do you show "Pushes toward real / fake" words?**
> *We save Logistic Regression separately as `models/explainer.pkl`. During inference, Random Forest produces the final verdict and probability, while the linear explainer multiplies each token's TF-IDF score by its Logistic Regression coefficient to highlight the most influential real-leaning and fake-leaning words in the text.*

**Q6: Why require at least 20 words for prediction?**
> *TF-IDF relies on statistical vocabulary distribution. A 3-word sentence doesn't provide enough non-stopword features for a reliable classification, so enforcing a 20-word minimum prevents noisy predictions.*

**Q7: What are the limitations of TruthLens?**
> *TruthLens evaluates **linguistic and stylistic patterns** learned from a specific historical Kaggle corpus—it is not a real-time fact-checking engine connected to external knowledge bases or live search. A fabricated article written in calm, formal journalistic prose could score as Real, and true breaking news written in sensational all-caps could score as Fake.*

---

## 5. Poster Design Guide

Use an **A1 / A0 vertical or 3-column academic poster** layout. Match the app's clean modern palette:
- **Background:** `#090b12` (Dark Navy) or `#f4f6fb` (Clean Light Slate for print-friendly posters)
- **Primary Accent:** `#7c5cff` (Violet) & `#22d3ee` (Cyan)
- **Status Colors:** `#2ee59d` (Real / Green) & `#ff5d73` (Fake / Crimson)
- **Fonts:** `Inter` (headings & body) + `JetBrains Mono` (metrics & code tags)

### Suggested 3-Column Poster Layout

```text
+-------------------------------------------------------------------------+
|  HEADER BANNER                                                          |
|  TruthLens: Explainable Fake News Detection Using TF-IDF & Ensemble ML  |
|  [Your Name(s)] · [Department / College] · [Guide Name]                 |
+-----------------------+-------------------------+-----------------------+
| COLUMN 1: PROBLEM     | COLUMN 2: ARCHITECTURE  | COLUMN 3: RESULTS     |
|                       |                         |                       |
| 1. Problem Statement  | 3. NLP Pipeline         | 5. Model Comparison   |
| - Rapid spread of     |   Raw Text              |   (Table + Bar Chart) |
|   misinformation      |     ↓                   |   RF: 98.88% (Best)   |
| - Black-box detectors |   Clean + Strip Leaks   |   LR: 98.85%          |
|   lack transparency   |     ↓                   |   NB: 95.49%          |
|                       |   TF-IDF (50k features) |                       |
| 2. Dataset            |     ↓                   | 6. Confusion Matrices |
| - Kaggle Fake & Real  |   RF / LR / NB          |   [Insert PNG from    |
| - 44,898 raw →        |     ↓                   |   outputs/confusion_  |
|   38,825 unique       |   Flask API + Explainer |   matrices.png]       |
| - 20,925 Real /       |                         |                       |
|   17,900 Fake         | 4. Web App Preview      | 7. Conclusion &       |
| - 80/20 stratified    |   [Screenshot of UI     |    Future Scope       |
|   split               |   gauge + highlights]   | - Transformer models  |
|                       |                         |   (BERT/RoBERTa)      |
|                       |                         | - Live source lookup  |
+-----------------------+-------------------------+-----------------------+
```

### Architecture Flowchart (Mermaid — usable in slides/docs)

```mermaid
flowchart LR
    A["Input Headline + Article"] --> B["clean_text()<br/>Lowercase, Strip URLs & Reuters Tag"]
    B --> C["TfidfVectorizer<br/>50,000 Unigrams & Bigrams"]
    C --> D["Random Forest<br/>model.pkl (100 trees)"]
    C --> E["Logistic Regression<br/>explainer.pkl (weights)"]
    D --> F["Verdict + Confidence<br/>p_real / p_fake"]
    E --> G["Top Real & Fake Signals<br/>+ Text Highlights"]
    F --> H["TruthLens Web UI<br/>Gauge, Split Bar & Stats"]
    G --> H
```

---

## 6. Presentation Slide Deck Blueprint (9 Slides)

1. **Slide 1 — Title Slide**
   - *Title:* **TruthLens: Explainable AI Fake News Detector**
   - *Subtitle:* Machine Learning & NLP Mini Project
   - *Visual:* Logo + Hero screenshot of TruthLens UI.
2. **Slide 2 — Problem Statement & Motivation**
   - Why misinformation spreads faster than manual fact-checking.
   - Problem with "black-box" classifiers: users don't trust a label without knowing *why*.
   - Goal: High-accuracy classification **plus** word-level explainability in a clean web UI.
3. **Slide 3 — Dataset & Leakage Prevention**
   - Kaggle Fake and Real News Dataset (`23,481` Fake + `21,417` Real = `44,898` raw).
   - Deduplication → `38,825` unique articles (`20,925` Real, `17,900` Fake).
   - **Highlight:** Stripping `(Reuters)` tags so the model learns linguistic patterns instead of publisher names.
4. **Slide 4 — Preprocessing & Feature Extraction**
   - Text normalization pipeline (`clean_text`).
   - TF-IDF Vectorizer (`50,000` features, `ngram_range=(1, 2)`, English stopwords removed, `min_df=2`, `max_df=0.7`).
   - Show example tokens: `"committee"`, `"officials"` vs `"shocking"`, `"secret"`.
5. **Slide 5 — Models Compared**
   - **Multinomial Naive Bayes** (probabilistic baseline)
   - **Logistic Regression** (linear hyperplane + interpretable feature coefficients)
   - **Random Forest** (ensemble of 100 decision trees)
6. **Slide 6 — Experimental Results**
   - Full comparison table (`98.88%` RF, `98.85%` LR, `95.49%` NB).
   - Embed `outputs/confusion_matrices.png` directly on the slide!
   - Highlight: Random Forest achieved `0.9897` F1 and `0.9940` Recall.
7. **Slide 7 — System Architecture & Explainability**
   - Flask REST API (`server.py` with `/api/predict`, `/api/metrics`).
   - Dual-model inference: Random Forest predicts probability; Logistic Regression (`explainer.pkl`) computes per-word contributions (`tfidf * coef`).
8. **Slide 8 — Live Demo / UI Walkthrough**
   - Show screenshots of:
     1. Formal news sample → **Looks real** verdict, gauge, green highlights.
     2. Sensational sample → **Looks fake** verdict, style alert (ALL-CAPS / `!`), red highlights.
     3. Model Insights dashboard + Dark/Light theme.
9. **Slide 9 — Limitations & Future Scope**
   - *Limitation:* Classifies writing style & vocabulary patterns, not real-world factual truth.
   - *Future Scope:* Fine-tuned Transformers (BERT/DeBERTa), multi-source datasets, live URL scraping, and fact-check API integration.

---

## 7. Live Demo Checklist (Before Presenting)

1. Double-click **`run.bat`** (or **`TruthLens.lnk`**) — the server starts and opens `http://127.0.0.1:5000`.
2. Show the **Hero stats** (`98.9%` accuracy, `38,825` articles, `3` models).
3. Click **Formal style** → point out the animated gauge, probability split bar, real-leaning signals, and highlighted words.
4. Click **Sensational style** → point out the fake verdict, exclamation/ALL-CAPS **Style alert**, and fake-leaning highlights.
5. Scroll to **Model insights** → show the comparison table, bar charts, and confusion matrices (`outputs/confusion_matrices.png`).
6. Toggle **Dark / Light mode** to showcase UI polish.
