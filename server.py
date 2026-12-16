import re
import json
import joblib
import numpy as np
import pandas as pd
from pathlib import Path
from flask import Flask, render_template, request, jsonify, send_from_directory

BASE = Path(__file__).parent
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024

_cache = {}


def clean_text(text):
    text = str(text).lower()
    text = re.sub(r"^.{0,60}\(reuters\)\s*-?\s*", "", text)
    text = re.sub(r"http\S+|www\S+", " ", text)
    text = re.sub(r"[^a-z\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def artifacts():
    if not _cache:
        m = BASE / "models"
        if not (m / "model.pkl").exists():
            return None
        _cache["model"] = joblib.load(m / "model.pkl")
        _cache["vectorizer"] = joblib.load(m / "vectorizer.pkl")
        _cache["explainer"] = joblib.load(m / "explainer.pkl")
        _cache["best"] = joblib.load(m / "best_name.pkl")
        _cache["features"] = _cache["vectorizer"].get_feature_names_out()
    return _cache


def text_stats(text):
    words = re.findall(r"[A-Za-z0-9']+", text)
    return {
        "words": len(words),
        "sentences": max(1, len(re.findall(r"[.!?]+(?:\s|$)", text))),
        "exclamations": text.count("!"),
        "caps_words": sum(1 for w in words if len(w) >= 3 and w.isalpha() and w.isupper()),
    }


def explain(art, X, top=8):
    row = X.tocsr()
    idx, vals = row.indices, row.data
    if len(idx) == 0:
        return [], []
    contrib = vals * art["explainer"].coef_[0][idx]
    order = np.argsort(contrib)
    scale = float(np.abs(contrib).max()) or 1.0
    feats = art["features"]
    fake = [{"word": feats[idx[i]], "weight": round(float(abs(contrib[i]) / scale) * 100, 1)}
            for i in order[:top] if contrib[i] < 0]
    real = [{"word": feats[idx[i]], "weight": round(float(abs(contrib[i]) / scale) * 100, 1)}
            for i in order[::-1][:top] if contrib[i] > 0]
    return real, fake


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/predict", methods=["POST"])
def predict():
    art = artifacts()
    if art is None:
        return jsonify(error="Model not trained yet. Run `python train.py` first."), 503

    data = request.get_json(silent=True) or {}
    title = str(data.get("title", ""))[:300]
    text = str(data.get("text", ""))[:20000]
    stats = text_stats(text)
    if stats["words"] < 20:
        return jsonify(error="Please paste at least 20 words for a reliable result."), 400

    X = art["vectorizer"].transform([clean_text(title + " " + text)])
    proba = art["model"].predict_proba(X)[0]
    p_real = float(proba[1])
    real, fake = explain(art, X)

    return jsonify(
        verdict="real" if p_real >= 0.5 else "fake",
        p_real=round(p_real, 4),
        p_fake=round(1 - p_real, 4),
        confidence=round(max(p_real, 1 - p_real) * 100, 1),
        model=art["best"],
        signals_real=real,
        signals_fake=fake,
        stats=stats,
    )


@app.route("/api/metrics")
def metrics():
    csv = BASE / "outputs" / "model_comparison.csv"
    meta = BASE / "outputs" / "meta.json"
    if not csv.exists():
        return jsonify(ready=False)
    return jsonify(
        ready=True,
        models=pd.read_csv(csv).to_dict(orient="records"),
        meta=json.loads(meta.read_text()) if meta.exists() else {},
        confusion=(BASE / "outputs" / "confusion_matrices.png").exists(),
    )


@app.route("/outputs/<path:name>")
def outputs(name):
    return send_from_directory(BASE / "outputs", name)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
