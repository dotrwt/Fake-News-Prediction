import re
import joblib
import pandas as pd
import streamlit as st
from pathlib import Path

st.set_page_config(page_title="Fake News Detector", page_icon="📰")


def clean_text(text):
    text = str(text).lower()
    text = re.sub(r"^.{0,60}\(reuters\)\s*-?\s*", "", text)
    text = re.sub(r"http\S+|www\S+", " ", text)
    text = re.sub(r"[^a-z\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


@st.cache_resource
def load():
    return (joblib.load("models/model.pkl"),
            joblib.load("models/vectorizer.pkl"),
            joblib.load("models/best_name.pkl"))


st.title("📰 Fake News Detector")
st.caption("Paste a news article and the model predicts whether it is Real or Fake.")

if not Path("models/model.pkl").exists():
    st.error("Model not found. Run `python train.py` first.")
    st.stop()

model, vectorizer, best_name = load()

tab1, tab2 = st.tabs(["Check an article", "Model comparison"])

with tab1:
    title = st.text_input("Headline (optional)")
    body = st.text_area("Article text", height=250)
    if st.button("Analyze", type="primary"):
        if len(body.split()) < 20:
            st.warning("Please paste a longer article (at least 20 words).")
        else:
            X = vectorizer.transform([clean_text(title + " " + body)])
            pred = model.predict(X)[0]
            prob = model.predict_proba(X)[0]
            conf = prob[pred] * 100
            if pred == 1:
                st.success(f"✅ Looks REAL ({conf:.1f}% confidence)")
            else:
                st.error(f"🚨 Looks FAKE ({conf:.1f}% confidence)")
            st.progress(float(prob[1]), text=f"Real probability: {prob[1]*100:.1f}%")
            st.caption(f"Model used: {best_name}")

with tab2:
    if Path("outputs/model_comparison.csv").exists():
        st.dataframe(pd.read_csv("outputs/model_comparison.csv"), hide_index=True)
    if Path("outputs/confusion_matrices.png").exists():
        st.image("outputs/confusion_matrices.png")
