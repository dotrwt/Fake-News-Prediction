# TruthLens — AI Fake News Detector

TruthLens is an end-to-end machine learning web application that classifies news articles and claims as **Real** or **Fake** and explains which words and writing patterns influenced the prediction.

## Features

- **Multi-Source Classification (~79.4% Realistic Generalization):** Trained on **25,152** balanced, deduplicated articles and claims across **ISOT**, **WELFake** (McIntire, BuzzFeed Political, Reuters, Kaggle), and **LIAR** (PolitiFact claims), avoiding single-source overfitting.
- **Interactive Analyzer UI:**
  - Paste a headline and article body (minimum 20 words) or try built-in **Formal style** and **Sensational style** samples.
  - Animated semicircular probability gauge, **Fake vs. Real** probability split bar, and confidence tier badge.
  - Top real-leaning and fake-leaning word signals with relative weights.
  - Style diagnostics (word count, sentence count, exclamation marks, ALL-CAPS words) with sensational-style alerts.
  - Highlighted article text matching both unigrams and bigrams with hover weight tooltips.
  - Local **Recent checks** history, one-click clipboard paste/copy, and dark/light theme toggle.
- **Model Insights Dashboard:** Live accuracy & F1 bar charts, full metrics comparison table, dataset split metadata, and confusion matrices visualization.

---

## Algorithms Used & Why

1. **TF-IDF Vectorizer (`TfidfVectorizer`, 50,000 unigrams & bigrams)**
   - **Why:** Raw word counts overvalue common filler words. TF-IDF weighs terms by how distinctive they are to an article relative to the full corpus (`ngram_range=(1, 2)`, `min_df=2`, `max_df=0.7`, English stopwords removed), capturing both key words (*"officials"*) and phrases (*"prime minister"*, *"breaking news"*).
2. **Logistic Regression (`LogisticRegression(max_iter=1000)`) — *(Served Model, Best F1: 0.7912)***
   - **Why:** Linear models excel on high-dimensional, sparse TF-IDF text matrices (50,000 features), train fast, generalize well without overfitting to noise, and naturally provide calibrated probabilities (`predict_proba`) plus signed feature weights (`coef_`) for word-level explainability.
3. **Random Forest (`RandomForestClassifier(n_estimators=100)`)**
   - **Why:** An ensemble of 100 decision trees captures non-linear combinations of keywords and serves as a strong tree-based comparison (`79.17%` accuracy, `0.7861` F1).
4. **Multinomial Naive Bayes (`MultinomialNB`)**
   - **Why:** Classic probabilistic baseline for text classification based on Bayes' theorem (`76.45%` accuracy, `0.7706` F1), ideal for benchmarking speed vs. accuracy against Logistic Regression and Random Forest.

---

## Model Performance

Evaluated on an 80/20 stratified split of **25,152** multi-source items (`20,121` train / `5,031` test; `12,737` Real, `12,415` Fake):

| Model | Accuracy | Precision | Recall | F1 |
| :--- | :---: | :---: | :---: | :---: |
| **Logistic Regression** *(served)* | **0.7939** | 0.8123 | **0.7712** | **0.7912** |
| Random Forest | 0.7917 | **0.8189** | 0.7559 | 0.7861 |
| Naive Bayes | 0.7645 | 0.7604 | 0.7810 | 0.7706 |

### Dataset Variety Breakdown
- **ISOT (`data/Fake.csv` & `data/True.csv`):** 5,000 sampled long-form wire & political blog articles.
- **WELFake (`data/welfake.parquet`):** 10,000 non-overlapping multi-outlet news articles (McIntire, BuzzFeed Political, Reuters, Kaggle).
- **LIAR (`data/liar/`):** 10,152 PolitiFact statements (`true`/`mostly-true` → Real; `false`/`barely-true`/`pants-fire` → Fake).

---

## Project Structure

```text
Fake News Prediction/
├── data/
│   ├── Fake.csv, True.csv        # Kaggle ISOT dataset (ignored by git)
│   ├── welfake.parquet           # WELFake multi-source dataset (ignored by git)
│   └── liar/                     # UCSB LIAR PolitiFact dataset (ignored by git)
├── models/
│   ├── model.pkl                 # Best trained classifier (Logistic Regression)
│   ├── vectorizer.pkl            # Fitted TF-IDF vectorizer (50,000 features)
│   ├── explainer.pkl             # Linear feature weights for token explanations
│   └── best_name.pkl             # Name of the selected best model
├── outputs/
│   ├── model_comparison.csv      # Accuracy, Precision, Recall, F1 per model
│   ├── confusion_matrices.png    # Side-by-side confusion matrices plot
│   └── meta.json                 # Dataset & feature count metadata
├── static/
│   ├── css/style.css             # Responsive dark/light theme styling
│   └── js/app.js                 # Frontend logic, gauge animation, highlights, history
├── templates/
│   └── index.html                # Main web interface
├── server.py                     # Flask backend & REST API
├── train.py                      # Multi-source preprocessing, training & export
├── app.py                        # Optional Streamlit interface
├── run.bat                       # Windows one-click launcher shortcut
├── run.sh                        # macOS/Linux launcher script
├── Procfile                      # Gunicorn entrypoint (web: gunicorn server:app)
└── requirements.txt              # Python dependencies
```

---

## Quick Start

### Option 1: One-Click Shortcut
- **Windows:** Double-click **`run.bat`** (or **`TruthLens.lnk`** locally) to start the Flask server and open `http://127.0.0.1:5000` automatically.
- **macOS / Linux:**
  ```bash
  chmod +x run.sh
  ./run.sh
  ```

### Option 2: Manual Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/dotrwt/Fake-News-Prediction.git
   cd Fake-News-Prediction
   ```

2. **Create and activate a virtual environment**
   - **Windows (PowerShell):**
     ```powershell
     python -m venv venv
     .\venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux:**
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```
   *(On Windows, if `gunicorn` ever fails to build, you can skip it for local development.)*

4. **Run the web app**
   Pre-trained model artifacts are already included in `models/` and `outputs/`, so you can start the server immediately:
   ```bash
   python server.py
   ```
   Open **http://127.0.0.1:5000** in your browser.

---

## Retraining the Models (Optional)

Raw datasets are excluded from Git due to file size.
- With `data/Fake.csv` and `data/True.csv`, `train.py` runs on ISOT.
- When `data/welfake.parquet` and `data/liar/` are also present, `train.py` automatically builds the 25,152-item balanced multi-source training mix:
  ```bash
  python train.py
  ```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the TruthLens web UI |
| `GET` | `/api/metrics` | Returns training status, model comparison metrics, and metadata |
| `POST` | `/api/predict` | Accepts JSON `{"title": "...", "text": "..."}` (min 20 words) and returns verdict, probabilities, top word signals, and text stats |
| `GET` | `/outputs/<file>` | Serves generated artifacts such as `confusion_matrices.png` |

---

## Tech Stack

- **Backend:** Python 3, Flask, Gunicorn
- **Machine Learning & Data:** scikit-learn, pandas, NumPy, joblib
- **Visualization:** Matplotlib, Seaborn
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
