"""
Screen Addiction Prediction — Flask API
POST /api/predict  → addiction level prediction
GET  /api/health   → liveness check
"""
import os, logging, joblib, numpy as np
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-8s %(message)s")
log = logging.getLogger(__name__)

# ── Load model ──
BASE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(BASE, "..", "model", "artifacts")
try:
    model  = joblib.load(os.path.join(ART, "random_forest_model.pkl"))
    scaler = joblib.load(os.path.join(ART, "scaler.pkl"))
    le     = joblib.load(os.path.join(ART, "label_encoder.pkl"))
    LABELS = list(le.classes_)
    log.info("✅ Model loaded")
except Exception as e:
    log.error("❌ Model load failed: %s", e)
    model = scaler = le = None
    LABELS = ["High", "Low", "Medium", "Severe"]

# ── Tips ──
TIPS = {
    "Low":    ["Great balance! Keep it up.", "Your routine is working well!", "Healthy sleep — maintain it!"],
    "Medium": ["Set a daily screen time limit.", "Take 10-min breaks every hour.", "Try sleeping 30 min earlier."],
    "High":   ["Limit social media to 1 hr/day.", "No phone in bedroom at night.", "Replace 1 hr screen with a hobby."],
    "Severe": ["Start with 1 phone-free hour/day.", "Talk to someone you trust.", "Consider speaking to a professional."],
}

RANGES = {"age":(10,70),"gender":(0,3),"phone":(0,16),"laptop":(0,14),"sleep":(2,12),"study":(0,14),"social":(0,10),"internetGB":(0,25),"deviceType":(0,2)}

def _validate(d):
    errs = []
    for k,(lo,hi) in RANGES.items():
        v = d.get(k)
        if v is None: errs.append(f"Missing: {k}")
        elif not (lo <= v <= hi): errs.append(f"{k} must be {lo}–{hi}, got {v}")
    return errs

def _engineer(d):
    p, l, soc, sl, st, inet = d["phone"], d["laptop"], d["social"], d["sleep"], d["study"], d["internetGB"]
    ts = p + l + soc
    sr = ts / (sl + 0.1)
    prod = st / (ts + 0.1)
    sd = max(0, 8 - sl)
    di = inet / (ts + 0.1)
    feats = np.array([[d["age"], d["gender"], p, l, sl, st, soc, inet, d["deviceType"], ts, sr, prod, sd, di]])
    breakdown = {"total_screen_time":round(ts,2), "screen_to_sleep_ratio":round(sr,2),
                 "productivity_ratio":round(prod,2), "sleep_deficit":round(sd,2), "data_intensity":round(di,2)}
    return feats, breakdown

def _heuristic(d):
    p, l, soc, sl, st, inet = d["phone"], d["laptop"], d["social"], d["sleep"], d["study"], d["internetGB"]
    ts = p + l + soc; sc = 0
    sc += 40 if ts>=14 else 30 if ts>=10 else 20 if ts>=7 else 10 if ts>=4 else 0
    sc += max(0, 8-sl) * 4
    prod = st / (ts+0.1)
    sc += 15 if prod<0.15 else 10 if prod<0.3 else 5 if prod<0.5 else 0
    sc += 12 if soc>5 else 7 if soc>3 else 3 if soc>1.5 else 0
    sc += 12 if inet>=12 else 8 if inet>=7 else 4 if inet>=3 else 0
    sr = ts / (sl+0.1)
    sc += 10 if sr>2.5 else 6 if sr>1.5 else 3 if sr>1 else 0
    sc += 5 if d["age"]<18 else 3 if d["age"]<23 else 0
    sc = max(0, min(100, sc))
    lv = "Severe" if sc>=60 else "High" if sc>=40 else "Medium" if sc>=22 else "Low"
    return lv, round(sc, 1)

@app.route("/api/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True) or {}
    errs = _validate(data)
    if errs:
        return jsonify({"error": "Validation failed", "details": errs}), 400
    feats, breakdown = _engineer(data)
    if model and scaler:
        scaled = scaler.transform(feats)
        idx = model.predict(scaled)[0]
        proba = model.predict_proba(scaled)[0]
        level, conf, method = LABELS[idx], round(float(max(proba))*100, 1), "model"
    else:
        level, conf = _heuristic(data)
        method = "heuristic"
    return jsonify({"addiction_level":level, "confidence":conf, "breakdown":breakdown,
                    "tips":TIPS.get(level,[]), "method":method, "timestamp":datetime.utcnow().isoformat()+"Z"})

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status":"ok", "model_loaded":model is not None})

if __name__ == "__main__":
    app.run(debug=True, port=5000)