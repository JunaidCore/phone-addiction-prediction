"""
Screen Addiction Predictor — Model Training
Generates synthetic data, trains Random Forest, saves artifacts.
Run: cd model && pip install scikit-learn pandas numpy joblib && python model.py
"""
import os, warnings, numpy as np, pandas as pd, joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import classification_report, accuracy_score

warnings.filterwarnings("ignore")
np.random.seed(42)

N = 10_000
SAVE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts")
FEATURES = ["age","gender","phone","laptop","sleep","study","social","internetGB","device_type",
            "total_screen","screen_ratio","productivity","sleep_deficit","data_intensity"]

def generate(n=N):
    ages = np.clip(np.random.normal(25,8,n).astype(int), 13, 65)
    genders = np.random.choice([0,1,2,3], n, p=[.42,.42,.08,.08])
    devices = np.random.choice([0,1,2], n, p=[.5,.3,.2])
    phone = np.zeros(n); laptop = np.zeros(n); social = np.zeros(n); sleep = np.zeros(n); study = np.zeros(n)
    for i in range(n):
        a = ages[i]
        if a <= 22:
            phone[i]=np.clip(np.random.lognormal(1.2,.5),.5,16); laptop[i]=np.clip(np.random.lognormal(.8,.6),0,14)
            social[i]=np.clip(np.random.lognormal(.8,.5),0,10); sleep[i]=np.clip(np.random.normal(6.5,1.5),3,11); study[i]=np.clip(np.random.normal(4,2),0,14)
        elif a <= 40:
            phone[i]=np.clip(np.random.lognormal(1,.5),.5,14); laptop[i]=np.clip(np.random.lognormal(1.2,.5),.5,14)
            social[i]=np.clip(np.random.lognormal(.5,.5),0,8); sleep[i]=np.clip(np.random.normal(7,1.2),3,10); study[i]=np.clip(np.random.normal(6,2.5),0,14)
        else:
            phone[i]=np.clip(np.random.lognormal(.6,.5),0,10); laptop[i]=np.clip(np.random.lognormal(.8,.5),0,10)
            social[i]=np.clip(np.random.lognormal(.2,.5),0,5); sleep[i]=np.clip(np.random.normal(7.5,1),4,10); study[i]=np.clip(np.random.normal(5,2),0,12)
    total = phone + laptop + social
    inet = np.clip(total * np.random.uniform(.3,1.2,n) + np.random.normal(0,1,n), .1, 25)
    return pd.DataFrame({"age":ages,"gender":genders,"phone":np.round(phone,1),"laptop":np.round(laptop,1),
        "sleep":np.round(sleep,1),"study":np.round(study,1),"social":np.round(social,1),"internetGB":np.round(inet,1),"device_type":devices})

def add_features(df):
    df = df.copy()
    df["total_screen"] = df["phone"]+df["laptop"]+df["social"]
    df["screen_ratio"] = df["total_screen"]/(df["sleep"]+.1)
    df["productivity"] = df["study"]/(df["total_screen"]+.1)
    df["sleep_deficit"] = np.maximum(0, 8-df["sleep"])
    df["data_intensity"] = df["internetGB"]/(df["total_screen"]+.1)
    return df

def label(df):
    sc = np.zeros(len(df))
    ts = df["total_screen"].values
    sc += np.where(ts>=14,40,np.where(ts>=10,30,np.where(ts>=7,20,np.where(ts>=4,10,3))))
    sc += df["sleep_deficit"].values * 4
    p = df["productivity"].values
    sc += np.where(p<.15,15,np.where(p<.3,10,np.where(p<.5,5,0)))
    s = df["social"].values
    sc += np.where(s>5,12,np.where(s>3,7,np.where(s>1.5,3,0)))
    d = df["internetGB"].values
    sc += np.where(d>=12,12,np.where(d>=7,8,np.where(d>=3,4,0)))
    sr = df["screen_ratio"].values
    sc += np.where(sr>2.5,10,np.where(sr>1.5,6,np.where(sr>1,3,0)))
    a = df["age"].values
    sc += np.where(a<18,5,np.where(a<23,3,0))
    sc = np.clip(sc + np.random.normal(0,3,len(df)), 0, 100)
    return np.where(sc>=60,"Severe",np.where(sc>=40,"High",np.where(sc>=22,"Medium","Low")))

def main():
    print("="*50 + "\n  📱 Screen Addiction — Model Training\n" + "="*50)
    df = add_features(generate())
    df["addiction_level"] = label(df)
    print(f"\n✅ Dataset: {len(df):,} rows")
    print(f"\n📊 Distribution:\n{df['addiction_level'].value_counts().to_string()}\n")

    le = LabelEncoder()
    df["label"] = le.fit_transform(df["addiction_level"])
    X_train, X_test, y_train, y_test = train_test_split(df[FEATURES], df["label"], test_size=.2, random_state=42, stratify=df["label"])
    print(f"Train: {len(X_train):,} | Test: {len(X_test):,}")

    scaler = StandardScaler()
    X_tr = scaler.fit_transform(X_train)
    X_te = scaler.transform(X_test)

    model = RandomForestClassifier(n_estimators=200, max_depth=18, min_samples_split=5, min_samples_leaf=2, random_state=42, n_jobs=-1)
    model.fit(X_tr, y_train)
    y_pred = model.predict(X_te)

    print(f"\n🎯 Accuracy: {accuracy_score(y_test, y_pred):.4f}")
    print("\n" + classification_report(y_test, y_pred, target_names=list(le.classes_)))

    os.makedirs(SAVE_DIR, exist_ok=True)
    joblib.dump(model, os.path.join(SAVE_DIR, "random_forest_model.pkl"))
    joblib.dump(scaler, os.path.join(SAVE_DIR, "scaler.pkl"))
    joblib.dump(le, os.path.join(SAVE_DIR, "label_encoder.pkl"))
    print(f"✅ Saved to {SAVE_DIR}/")

if __name__ == "__main__":
    main()