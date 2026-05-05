import React, { useState, useEffect, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from "recharts";

/* ── Constants ── */
const LEVELS = {
  Low:    { bg:"#f0fdf4", border:"#86efac", text:"#15803d", badge:"#22c55e", gradient:"linear-gradient(135deg,#22c55e,#10b981)", emoji:"😊", label:"Low Addiction",
            tips:["Great balance! Keep it up.","Your routine is working well.","Healthy sleep — maintain it!","Share your habits with others."] },
  Medium: { bg:"#fffbeb", border:"#fcd34d", text:"#b45309", badge:"#f59e0b", gradient:"linear-gradient(135deg,#f59e0b,#f97316)", emoji:"😐", label:"Medium Addiction",
            tips:["Set a daily screen time limit.","Take 10-min breaks every hour.","Try sleeping 30 min earlier.","Swap social media with a walk."] },
  High:   { bg:"#fff7ed", border:"#fdba74", text:"#c2410c", badge:"#f97316", gradient:"linear-gradient(135deg,#f97316,#ef4444)", emoji:"😟", label:"High Addiction",
            tips:["Limit social media to 1 hr/day.","No phone in bedroom at night.","Replace 1 hr screen with a hobby.","Try no-phone during meals."] },
  Severe: { bg:"#fff1f2", border:"#fca5a5", text:"#b91c1c", badge:"#ef4444", gradient:"linear-gradient(135deg,#ef4444,#e11d48)", emoji:"😰", label:"Severe Addiction",
            tips:["Start with 1 phone-free hour/day.","Talk to someone you trust.","Delete distracting apps.","Consider speaking to a professional."] },
};
const PIE_COLORS = { Low:"#22c55e", Medium:"#f59e0b", High:"#f97316", Severe:"#ef4444" };
const GENDERS = ["M","F","Other","Prefer not"];
const GENDER_MAP = { M:0, F:1, Other:2, "Prefer not":3 };
const DEVICES = ["📱 Mobile","🖥️ Desktop","📱🖥️ Both"];
const FIELDS = [
  { key:"age",    label:"Age",             icon:"👤", min:10, max:70, unit:"years",     step:1,   def:20 },
  { key:"phone",  label:"Phone Time",      icon:"📱", min:0,  max:16, unit:"hrs/day",   step:0.5, def:4  },
  { key:"laptop", label:"Laptop/PC Time",  icon:"💻", min:0,  max:14, unit:"hrs/day",   step:0.5, def:3  },
  { key:"sleep",  label:"Sleep Hours",     icon:"😴", min:2,  max:12, unit:"hrs/night", step:0.5, def:7  },
  { key:"study",  label:"Study/Work",      icon:"📚", min:0,  max:14, unit:"hrs/day",   step:0.5, def:6  },
  { key:"social", label:"Social Media",    icon:"📲", min:0,  max:10, unit:"hrs/day",   step:0.5, def:2  },
];
const STORE_KEY = "addiction-submissions";

/* ── Helpers ── */
const avg = (arr, k) => arr.length ? (arr.reduce((s,r) => s+(r[k]||0), 0) / arr.length).toFixed(1) : "0.0";

function predictOffline(v) {
  const total = v.phone + v.laptop + v.social, sd = Math.max(0, 8 - v.sleep);
  const prod = v.study / (total + 0.1), sr = total / (v.sleep + 0.1);
  let sc = 0;
  sc += total >= 14 ? 40 : total >= 10 ? 30 : total >= 7 ? 20 : total >= 4 ? 10 : 0;
  sc += sd * 4;
  sc += prod < 0.15 ? 15 : prod < 0.3 ? 10 : prod < 0.5 ? 5 : 0;
  sc += v.social > 5 ? 12 : v.social > 3 ? 7 : v.social > 1.5 ? 3 : 0;
  sc += v.internetGB >= 12 ? 12 : v.internetGB >= 7 ? 8 : v.internetGB >= 3 ? 4 : 0;
  sc += sr > 2.5 ? 10 : sr > 1.5 ? 6 : sr > 1 ? 3 : 0;
  sc += v.age < 18 ? 5 : v.age < 23 ? 3 : 0;
  sc = Math.max(0, Math.min(100, sc));
  const level = sc >= 60 ? "Severe" : sc >= 40 ? "High" : sc >= 22 ? "Medium" : "Low";
  return {
    addiction_level: level, confidence: sc, method: "offline",
    tips: LEVELS[level].tips,
    breakdown: { total_screen_time: +total.toFixed(2), screen_to_sleep_ratio: +sr.toFixed(2),
      productivity_ratio: +prod.toFixed(2), sleep_deficit: sd, data_intensity: +(v.internetGB/(total+0.1)).toFixed(2) },
  };
}

/* ── Consent Modal ── */
function ConsentModal({ onAccept }) {
  const [read, setRead] = useState(false);
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div style={{ fontSize:40, textAlign:"center", marginBottom:6 }}>🔒</div>
        <h2>Screen Addiction Predictor</h2>
        <div className="privacy-scroll">
          <h3>📋 What We Collect</h3>
          <ul><li>Self-reported screen time, sleep & lifestyle data</li><li>Device type for better predictions</li></ul>
          <h3>🛡️ Data Protection</h3>
          <ul><li>All data stored locally in your browser</li><li>No data sent to third parties</li><li>You can clear all data anytime</li></ul>
          <h3>📊 ML Prediction</h3>
          <ul><li>Random Forest model: Low / Medium / High / Severe</li><li>Not a medical diagnosis — awareness only</li></ul>
        </div>
        <label className="consent-row">
          <input type="checkbox" checked={read} onChange={e => setRead(e.target.checked)} />
          <span>I understand and agree to use this for <strong>educational purposes only</strong>.</span>
        </label>
        <button disabled={!read} onClick={onAccept} className="submit-btn">
          {read ? "✅ Continue" : "📖 Please agree above"}
        </button>
      </div>
    </div>
  );
}

/* ── Main App ── */
export default function App() {
  const initVals = { ...Object.fromEntries(FIELDS.map(f => [f.key, f.def])), internetGB: 2 };
  const [vals, setVals] = useState(initVals);
  const [gender, setGender] = useState("M");
  const [deviceType, setDevice] = useState(/Android|iPhone|iPad/i.test(navigator.userAgent) ? 0 : 1);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState("form");
  const [records, setRecords] = useState([]);
  const [showConsent, setShowConsent] = useState(!localStorage.getItem("consent-v2"));

  useEffect(() => {
    try { const s = localStorage.getItem(STORE_KEY); if (s) setRecords(JSON.parse(s)); } catch {}
  }, []);

  const totalScreen = vals.phone + vals.laptop + vals.social;
  const valid = totalScreen <= 20 && (vals.sleep + vals.study) <= 24;

  const acceptConsent = useCallback(() => { localStorage.setItem("consent-v2","1"); setShowConsent(false); }, []);

  async function handlePredict() {
    if (!consent) return alert("Please give consent first.");
    if (!valid) return alert("Hours seem unrealistic — please adjust.");
    setLoading(true);
    const payload = { age:vals.age, gender:GENDER_MAP[gender], phone:vals.phone, laptop:vals.laptop,
      sleep:vals.sleep, study:vals.study, social:vals.social, internetGB:vals.internetGB, deviceType };
    let res;
    try {
      const resp = await fetch("/api/predict", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
      if (!resp.ok) throw new Error();
      res = await resp.json();
    } catch { res = predictOffline(vals); }
    setResult(res);
    const entry = { ...vals, gender, deviceType, level:res.addiction_level, confidence:res.confidence, method:res.method, date:new Date().toLocaleDateString() };
    const updated = [...records, entry];
    setRecords(updated);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(updated)); } catch {}
    setLoading(false);
    setPage("result");
  }

  function reset() { setVals(initVals); setGender("M"); setConsent(false); setResult(null); setPage("form"); }
  function clearData() { if (confirm("Clear all data?")) { setRecords([]); localStorage.removeItem(STORE_KEY); } }

  const t = result ? LEVELS[result.addiction_level] : null;
  const levelCounts = ["Low","Medium","High","Severe"].map(l => ({ name:l, count:records.filter(r => r.level===l).length }));
  const barData = ["phone","laptop","sleep","study","social","internetGB"].map((k,i) =>
    ({ name:["Phone","Laptop","Sleep","Study","Social","Data GB"][i], avg:parseFloat(avg(records,k)) }));
  const radarData = ["phone","laptop","sleep","study","social"].map((k,i) =>
    ({ subject:["Phone","Laptop","Sleep","Study","Social"][i], value:parseFloat(avg(records,k)) }));

  return (
    <div>
      {showConsent && <ConsentModal onAccept={acceptConsent} />}

      <header className="app-header">
        <div className="emoji">📱</div>
        <h1>Screen Addiction Predictor</h1>
        <p>Screen Time · Data Usage · Lifestyle</p>
      </header>

      <nav className="nav">
        {[["form","📝 Form"],["result","📊 Result"],["dashboard","📈 Data"]].map(([p,lbl]) => (
          <button key={p} className={`nav-btn ${page===p?"active":""}`} onClick={() => setPage(p)}>
            {lbl}{p==="dashboard" && records.length > 0 && <span className="nav-badge">{records.length}</span>}
          </button>
        ))}
      </nav>

      <main className="container">

        {/* ── FORM ── */}
        {page === "form" && (
          <div className="fade-in">
            <div className="card">
              <div className="slider-lbl" style={{marginBottom:8}}>👤 Gender</div>
              <div className="pill-row">
                {GENDERS.map(g => <button key={g} className={`pill-btn ${gender===g?"active":""}`} onClick={() => setGender(g)}>{g}</button>)}
              </div>

              {FIELDS.map(f => (
                <div key={f.key} className="slider-group">
                  <div className="slider-top">
                    <label className="slider-lbl">{f.icon} {f.label}</label>
                    <span className="slider-val">{vals[f.key]} {f.unit}</span>
                  </div>
                  <input type="range" min={f.min} max={f.max} step={f.step} value={vals[f.key]}
                    onChange={e => setVals(v => ({...v, [f.key]:parseFloat(e.target.value)}))} />
                  <div className="slider-mm"><span>{f.min}</span><span>{f.max} {f.unit}</span></div>
                </div>
              ))}

              <div className="divider">
                <div className="slider-top">
                  <label className="slider-lbl">📡 Internet Data</label>
                  <span className="slider-val">{vals.internetGB} GB/day</span>
                </div>
                <input type="range" min={0} max={20} step={0.5} value={vals.internetGB}
                  onChange={e => setVals(v => ({...v, internetGB:parseFloat(e.target.value)}))} />
                <div className="slider-mm"><span>0 GB</span><span>20 GB/day</span></div>
                <div className="hint">~{(vals.internetGB*30).toFixed(0)} GB/month · {vals.internetGB<=2?"🟢 Low":vals.internetGB<=6?"🟡 Moderate":"🔴 High"}</div>
              </div>

              <div className="divider">
                <div className="slider-lbl" style={{marginBottom:8}}>🖥️ Primary Device</div>
                <div className="pill-row">
                  {DEVICES.map((dl,i) => <button key={i} className={`pill-btn blue ${deviceType===i?"active":""}`} onClick={() => setDevice(i)}>{dl}</button>)}
                </div>
              </div>

              <div className={`summary ${valid?"":"invalid"}`}>
                <div className="summary-title">📊 Summary</div>
                <div className="summary-grid">
                  {[{l:"Total Screen",v:`${totalScreen.toFixed(1)} hrs`,w:totalScreen>12},{l:"Sleep",v:`${vals.sleep} hrs`,w:vals.sleep<6},{l:"Data/Day",v:`${vals.internetGB} GB`,w:vals.internetGB>10}].map(c => (
                    <div key={c.l} className={`summary-cell ${c.w?"warn":""}`}>
                      <div className={`val ${c.w?"warn":""}`}>{c.v}</div>
                      <div className="lbl">{c.l}</div>
                    </div>
                  ))}
                </div>
                {!valid && <p style={{color:"#fca5a5",fontSize:11,textAlign:"center",marginTop:6}}>⚠️ Unrealistic hours — adjust inputs!</p>}
              </div>

              <label className="consent-row">
                <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                <span>I agree to share anonymised data for research. Not a medical diagnosis.</span>
              </label>

              <button onClick={handlePredict} disabled={loading||!consent||!valid} className="submit-btn">
                {loading ? <><span className="spinner" /> Analysing…</> : <>🔍 Predict My Addiction Level</>}
              </button>
            </div>
          </div>
        )}

        {/* ── RESULT ── */}
        {page === "result" && result && t && (
          <div className="fade-in">
            <div className="result-hero" style={{background:t.bg, border:`1px solid ${t.border}`}}>
              <div className="big-emoji">{t.emoji}</div>
              <div className="badge" style={{background:t.badge}}>{t.label}</div>
              <h2 style={{color:t.text}}>Your Addiction Level</h2>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginTop:14,color:t.text}}>
                <span>0</span><span style={{fontWeight:700}}>Confidence: {result.confidence}%</span><span>100</span>
              </div>
              <div className="bar-outer"><div className="bar-inner" style={{background:t.gradient,width:`${result.confidence}%`}} /></div>
              <div className="method-tag" style={{background:result.method==="model"?"rgba(34,197,94,0.15)":"rgba(234,179,8,0.15)",
                color:result.method==="model"?"#4ade80":"#fbbf24",border:`1px solid ${result.method==="model"?"rgba(34,197,94,0.3)":"rgba(234,179,8,0.3)"}`}}>
                {result.method==="model"?"🤖 ML Model":"📵 Offline"}
              </div>
            </div>

            {result.breakdown && (
              <div className="card">
                <div className="chart-title">🔬 Feature Breakdown</div>
                <div className="breakdown-grid">
                  {[{l:"Total Screen",v:`${result.breakdown.total_screen_time} hrs`},{l:"Screen/Sleep Ratio",v:result.breakdown.screen_to_sleep_ratio},
                    {l:"Productivity",v:result.breakdown.productivity_ratio},{l:"Sleep Deficit",v:`${result.breakdown.sleep_deficit} hrs`}].map(b => (
                    <div key={b.l} className="breakdown-item"><div className="val">{b.v}</div><div className="lbl">{b.l}</div></div>
                  ))}
                </div>
              </div>
            )}

            <div className="stats-grid">
              {[{i:"📱",l:"Phone",v:`${vals.phone} hrs`},{i:"💻",l:"Laptop",v:`${vals.laptop} hrs`},{i:"😴",l:"Sleep",v:`${vals.sleep} hrs`},
                {i:"📚",l:"Study",v:`${vals.study} hrs`},{i:"📲",l:"Social",v:`${vals.social} hrs`},{i:"📡",l:"Data",v:`${vals.internetGB} GB/day`}].map(s => (
                <div key={s.l} className="stat-card"><span className="icon">{s.i}</span><div><div className="lbl">{s.l}</div><div className="val">{s.v}</div></div></div>
              ))}
            </div>

            <div className="tips-card" style={{background:t.bg,border:`1px solid ${t.border}`}}>
              <div className="title" style={{color:t.text}}>💡 Health Tips</div>
              {(result.tips||t.tips).map((tip,i) => (
                <div key={i} className="tip-row">
                  <div className="tip-num" style={{background:t.badge}}>{i+1}</div>
                  <p className="tip-txt" style={{color:t.text}}>{tip}</p>
                </div>
              ))}
            </div>

            <div className="disclaimer">⚠️ Educational & awareness purposes only. Not a medical diagnosis.</div>
            <div className="btn-row">
              <button onClick={reset} className="btn-primary">🔄 Take Again</button>
              <button onClick={() => setPage("dashboard")} className="btn-secondary">📈 View Data</button>
            </div>
          </div>
        )}

        {page === "result" && !result && (
          <div className="empty">
            <div className="icon">📊</div><div className="title">No results yet</div>
            <p>Complete the form first.</p>
            <button onClick={() => setPage("form")} className="go-btn">Go to Form →</button>
          </div>
        )}

        {/* ── DASHBOARD ── */}
        {page === "dashboard" && (
          <div className="fade-in">
            {records.length === 0 ? (
              <div className="empty">
                <div className="icon">📭</div><div className="title">No data yet</div>
                <p>Complete the form to start.</p>
                <button onClick={() => setPage("form")} className="go-btn">Go to Form →</button>
              </div>
            ) : (<>
              <div className="dash-grid">
                {[{i:"👥",l:"Submissions",v:records.length},{i:"📡",l:"Avg Data",v:`${avg(records,"internetGB")} GB`},
                  {i:"📱",l:"Avg Phone",v:`${avg(records,"phone")} hrs`},{i:"💻",l:"Avg Laptop",v:`${avg(records,"laptop")} hrs`},
                  {i:"😴",l:"Avg Sleep",v:`${avg(records,"sleep")} hrs`},{i:"📲",l:"Avg Social",v:`${avg(records,"social")} hrs`}].map(c => (
                  <div key={c.l} className="dash-card"><span className="icon">{c.i}</span><div><div className="val">{c.v}</div><div className="lbl">{c.l}</div></div></div>
                ))}
              </div>

              <div className="chart-card">
                <div className="chart-title">🎯 Addiction Distribution</div>
                <div className="pie-wrap">
                  <PieChart width={130} height={130}>
                    <Pie data={levelCounts.filter(l=>l.count>0)} dataKey="count" cx={60} cy={60} outerRadius={55} innerRadius={32}>
                      {levelCounts.filter(l=>l.count>0).map(l => <Cell key={l.name} fill={PIE_COLORS[l.name]} />)}
                    </Pie>
                    <Tooltip contentStyle={{background:"#1e1b4b",border:"none",borderRadius:8,fontSize:12}} />
                  </PieChart>
                  <div className="pie-legend">
                    {levelCounts.map(l => (
                      <div key={l.name} className="pie-row">
                        <div><span className="pie-dot" style={{background:PIE_COLORS[l.name]}} />{l.name}</div>
                        <span style={{fontWeight:700}}>{l.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-title">📊 Average Habits</div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={barData} margin={{left:-20}}>
                    <XAxis dataKey="name" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false} />
                    <YAxis tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{background:"#1e1b4b",border:"none",borderRadius:8,fontSize:12}} />
                    <Bar dataKey="avg" radius={[6,6,0,0]}>
                      {barData.map((_,i) => <Cell key={i} fill={["#a855f7","#6366f1","#06b6d4","#22c55e","#ec4899","#f59e0b"][i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-card">
                <div className="chart-title">🕸️ Habit Radar</div>
                <ResponsiveContainer width="100%" height={180}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={65}>
                    <PolarGrid stroke="rgba(255,255,255,0.1)" />
                    <PolarAngleAxis dataKey="subject" tick={{fill:"#94a3b8",fontSize:11}} />
                    <Radar dataKey="value" stroke="#a855f7" fill="#a855f7" fillOpacity={0.3} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-card">
                <div className="chart-title">🗓️ Recent Submissions</div>
                <div style={{overflowX:"auto"}}>
                  <table>
                    <thead><tr>{["#","Date","Phone","Laptop","Sleep","Data","Level"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                    <tbody>
                      {records.slice(-8).reverse().map((r,i) => (
                        <tr key={i}>
                          <td>{records.length-i}</td><td>{r.date}</td><td>{r.phone}h</td><td>{r.laptop}h</td><td>{r.sleep}h</td>
                          <td style={{fontWeight:700,color:"#93c5fd"}}>{r.internetGB} GB</td>
                          <td><span className="level-pill" style={{background:PIE_COLORS[r.level]}}>{r.level}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <button onClick={clearData} className="clear-btn">🗑️ Clear All Data</button>
            </>)}
          </div>
        )}
      </main>

      <footer className="app-footer">
        Designed & developed by <span className="name">Akif & Junaid</span>
      </footer>
    </div>
  );
}