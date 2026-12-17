import re
import json
import joblib
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, classification_report

FAKE_PATH = Path("data/Fake.csv")
TRUE_PATH = Path("data/True.csv")
WELFAKE_PATH = Path("data/welfake.parquet")
LIAR_DIR = Path("data/liar")


def clean_text(text):
    text = str(text).lower()
    text = re.sub(r"^.{0,60}\(reuters\)\s*-?\s*", "", text)  # remove source leak
    text = re.sub(r"http\S+|www\S+", " ", text)
    text = re.sub(r"[^a-z\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def load_isot():
    fake = pd.read_csv(FAKE_PATH)
    true = pd.read_csv(TRUE_PATH)
    fake["label"] = 0
    true["label"] = 1
    df = pd.concat([fake, true], ignore_index=True)
    df["content"] = (df["title"].fillna("") + " " + df["text"].fillna("")).apply(clean_text)
    df = df[df["content"].str.len() > 0].drop_duplicates(subset="content")
    return df[["content", "label"]]


def load_welfake(exclude_contents):
    wf = pd.read_parquet(WELFAKE_PATH)
    # HuggingFace davanstrien/WELFake uses 1=fake, 0=real; align to 0=fake, 1=real
    wf["label"] = 1 - wf["label"]
    wf["content"] = (wf["title"].fillna("") + " " + wf["text"].fillna("")).apply(clean_text)
    wf = wf[wf["content"].str.len() > 0].drop_duplicates(subset="content")
    wf = wf[~wf["content"].isin(exclude_contents)]
    return wf[["content", "label"]]


def load_liar():
    parts = [pd.read_csv(LIAR_DIR / f"{split}.tsv", sep="\t", header=None) for split in ("train", "valid", "test")]
    liar = pd.concat(parts, ignore_index=True)
    liar = liar[liar[1].isin(["true", "mostly-true", "false", "barely-true", "pants-fire"])].copy()
    liar["label"] = liar[1].isin(["true", "mostly-true"]).astype(int)
    liar["content"] = (liar[3].fillna("") + " " + liar[2].fillna("")).apply(clean_text)
    liar = liar[liar["content"].str.len() > 0].drop_duplicates(subset="content")
    return liar[["content", "label"]]


def load_data():
    isot = load_isot()
    sources = [("ISOT", isot)]

    if WELFAKE_PATH.exists() and (LIAR_DIR / "train.tsv").exists():
        welfake = load_welfake(set(isot["content"]))
        liar = load_liar()
        # Balance across diverse sources (long wire/blog articles + multi-outlet news + PolitiFact claims)
        df = pd.concat([
            isot.sample(min(5000, len(isot)), random_state=42),
            welfake.sample(min(10000, len(welfake)), random_state=42),
            liar,
        ], ignore_index=True)
        sources = [("ISOT (sample)", min(5000, len(isot))),
                   ("WELFake (non-ISOT sample)", min(10000, len(welfake))),
                   ("LIAR (PolitiFact)", len(liar))]
        print("Multi-source mix:", sources)
    else:
        df = isot

    df = df.drop_duplicates(subset="content")
    return df.sample(frac=1, random_state=42).reset_index(drop=True)


def main():
    df = load_data()
    print("Dataset size:", df.shape, "| Real:", (df.label == 1).sum(), "| Fake:", (df.label == 0).sum())

    X_train, X_test, y_train, y_test = train_test_split(
        df["content"], df["label"], test_size=0.2, random_state=42, stratify=df["label"]
    )

    vectorizer = TfidfVectorizer(stop_words="english", max_df=0.7, min_df=2, ngram_range=(1, 2), max_features=50000)
    Xtr = vectorizer.fit_transform(X_train)
    Xte = vectorizer.transform(X_test)

    models = {
        "Logistic Regression": LogisticRegression(max_iter=1000),
        "Naive Bayes": MultinomialNB(),
        "Random Forest": RandomForestClassifier(n_estimators=100, n_jobs=-1, random_state=42),
    }

    results, trained = [], {}
    for name, model in models.items():
        model.fit(Xtr, y_train)
        pred = model.predict(Xte)
        trained[name] = (model, pred)
        results.append({
            "Model": name,
            "Accuracy": accuracy_score(y_test, pred),
            "Precision": precision_score(y_test, pred),
            "Recall": recall_score(y_test, pred),
            "F1": f1_score(y_test, pred),
        })
        print(f"\n=== {name} ===")
        print(classification_report(y_test, pred, target_names=["Fake", "Real"]))

    res = pd.DataFrame(results).sort_values("F1", ascending=False).round(4)
    res.to_csv("outputs/model_comparison.csv", index=False)
    print("\nModel comparison:\n", res.to_string(index=False))

    fig, axes = plt.subplots(1, 3, figsize=(15, 4))
    for ax, (name, (_, pred)) in zip(axes, trained.items()):
        sns.heatmap(confusion_matrix(y_test, pred), annot=True, fmt="d", cmap="Blues", ax=ax,
                    xticklabels=["Fake", "Real"], yticklabels=["Fake", "Real"])
        ax.set_title(name)
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    plt.tight_layout()
    plt.savefig("outputs/confusion_matrices.png", dpi=150)

    best_name = res.iloc[0]["Model"]
    joblib.dump(trained[best_name][0], "models/model.pkl")
    joblib.dump(vectorizer, "models/vectorizer.pkl")
    joblib.dump(best_name, "models/best_name.pkl")
    joblib.dump(trained["Logistic Regression"][0], "models/explainer.pkl")
    with open("outputs/meta.json", "w") as f:
        json.dump({"articles": int(len(df)), "train": int(len(X_train)), "test": int(len(X_test)),
                   "features": int(Xtr.shape[1]), "best": best_name}, f)
    print(f"\nSaved best model: {best_name}")


if __name__ == "__main__":
    main()
