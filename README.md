# TruthLens — AI Fake News Detector

TruthLens is an end-to-end machine learning web application that classifies news articles as **Real** or **Fake** and explains which words and writing patterns influenced the prediction.

## Features

- **Real vs. Fake Classification:** Benchmarks three scikit-learn classifiers (**Random Forest**, **Logistic Regression**, and **Multinomial Naive Bayes**) on 50,000 TF-IDF unigram and bigram features and automatically serves the top F1 model (**Random Forest**, 98.88% accuracy).
- **Interactive Analyzer UI:**
  - Paste a headline and article body (minimum 20 words) or try built-in **Formal style** and **Sensational style** samples.
  - Animated semicircular probability gauge, **Fake vs. Real** probability split bar, and confidence tier badge.
  - Top real-leaning and fake-leaning word signals with relative weights (powered by the Logistic Regression linear explainer).
  - Style diagnostics (word count, sentence count, exclamation marks, ALL-CAPS words) with sensational-style alerts.
  - Highlighted article text matching both unigrams and bigrams with hover weight tooltips.
  - Local **Recent checks** history, one-click clipboard paste/copy, and dark/light theme toggle.
- **Model Insights Dashboard:** Live accuracy & F1 bar charts, full metrics comparison table, dataset split metadata, and confusion matrices visualization.

---

## Model Performance

Evaluated on an 80/20 stratified split of **38,825** cleaned, deduplicated articles (`31,060` train / `7,765` test; `20,925` Real, `17,900` Fake) from the Kaggle Fake and Real News Dataset:

| Model | Accuracy | Precision | Recall | F1 |
| :--- | :---: | :---: | :---: | :---: |
| **Random Forest** *(served)* | **0.9888** | 0.9853 | **0.9940** | **0.9897** |
| Logistic Regression | 0.9885 | **0.9860** | 0.9928 | 0.9894 |
| Naive Bayes | 0.9549 | 0.9635 | 0.9524 | 0.9579 |

---

## Project Structure

```text
Fake News Prediction/
├── data/
│   ├── Fake.csv                  # Kaggle dataset (ignored by git)
│   └── True.csv                  # Kaggle dataset (ignored by git)
├── models/
│   ├── model.pkl                 # Best trained classifier (Random Forest)
│   ├── vectorizer.pkl            # Fitted TF-IDF vectorizer (50,000 features)
│   ├── explainer.pkl             # Logistic Regression weights for token explanations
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
├── train.py                      # Preprocessing, training, evaluation & artifact export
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

The raw dataset CSVs are excluded from Git due to file size. To retrain from scratch:

1. Download the **Fake and Real News Dataset** (`clmentbisaillon/fake-and-real-news-dataset`) from Kaggle.
2. Place `Fake.csv` and `True.csv` inside `data/`.
3. Run:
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
