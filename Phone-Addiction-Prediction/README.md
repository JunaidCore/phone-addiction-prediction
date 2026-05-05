# 📱 Screen Addiction Predictor

**By Akif & Junaid**

ML web app that predicts screen addiction levels (**Low / Medium / High / Severe**) using a Random Forest classifier.

## 📁 Structure

```
Phone-Addiction-Prediction/
├── frontend/          ← React + Vite
│   ├── src/App.jsx    ← Main app (form / result / dashboard)
│   ├── src/index.css  ← All styles
│   └── vite.config.js ← Dev server + API proxy
├── backend/           ← Flask API
│   ├── app.py         ← /api/predict + /api/health
│   └── requirements.txt
├── model/             ← ML pipeline
│   ├── model.py       ← Synthetic data + training
│   └── artifacts/     ← Saved .pkl files
└── README.md
```

## 🚀 Quick Start

### 1. Train Model
```bash
cd model
pip install scikit-learn pandas numpy joblib
python model.py
```

### 2. Start Backend
```bash
cd backend
pip install -r requirements.txt
python app.py          # → http://localhost:5000
```

### 3. Start Frontend
```bash
cd frontend
npm install
npm run dev            # → http://localhost:3000
```

## 🔌 API

**POST /api/predict** — Send `{age, gender, phone, laptop, sleep, study, social, internetGB, deviceType}` → get `{addiction_level, confidence, breakdown, tips}`

**GET /api/health** — `{status: "ok", model_loaded: true}`

## 🧠 Model

- **14 features**: 9 raw inputs + 5 engineered (total_screen, screen_ratio, productivity, sleep_deficit, data_intensity)
- **Random Forest**: 200 trees, trained on 10K synthetic records
- **Classes**: Low / Medium / High / Severe

## ⚠️ Disclaimer

Educational & awareness purposes only. Not a medical diagnosis.

---
*Built with ❤️ by Akif & Junaid*