# 📰 TruthLens — Fake News Detector

> 🎓 Machine Learning Mini Project | 🐍 Python | 🧠 NLP | 🌐 Flask + HTML/CSS/JS

## 📌 Overview
TruthLens reads a news article and predicts whether it is **Real** or **Fake**. Three models (Logistic Regression, Naive Bayes, Random Forest) are trained on TF-IDF features and compared. The best one is served through a Flask API and a responsive web UI that shows the verdict, a confidence gauge, the words that influenced the decision, and model insights.

## 🛠️ Tech Stack
- Python, Pandas, NumPy, Scikit-learn
- Flask (REST API)
- HTML5, CSS3 (custom properties, glassmorphism, dark/light theme), Vanilla JavaScript
- Matplotlib, Seaborn

## 📁 Project Structure
```
fake-news-detector/
├── data/                 # Fake.csv, True.csv (from Kaggle)
├── models/               # saved model, vectorizer, explainer
├── outputs/              # metrics CSV, confusion matrices, meta.json
├── static/
│   ├── css/style.css
│   └── js/app.js
├── templates/
│   └── index.html
├── server.py             # Flask app + /api/predict, /api/metrics
├── train.py              # training + evaluation
├── app.py                # optional Streamlit version
├── Procfile
├── requirements.txt
└── README.md
```

## ⚙️ Setup
```bash
pip install -r requirements.txt
```
Download the "Fake and Real News Dataset" from Kaggle and place `Fake.csv` and `True.csv` in `data/`.

```bash
python train.py
python server.py
```
Open http://127.0.0.1:5000

## 🚀 Deployment
Commit the `models/` and `outputs/` folders, then deploy on Render or Railway with start command `gunicorn server:app`.
