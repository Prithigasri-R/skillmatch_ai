import { useState, useEffect, useRef } from "react";
import api from "../api";

const GRADE_COLOR = { A: "#276749", B: "#2b6cb0", C: "#92400e", D: "#c05621", F: "#c53030" };
const GRADE_BG   = { A: "#e6ffed", B: "#e8f4fd", C: "#fef3c7", D: "#feebc8", F: "#fff5f5" };
const SKILL_ICONS = {
  python: "🐍", "machine learning": "🤖", react: "⚛️", sql: "🗄️",
  javascript: "🟨", java: "☕", aws: "☁️", docker: "🐳",
};

const HISTORY_KEY = "ip_history";

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
}
function saveHistory(entry) {
  const h = loadHistory();
  h.unshift(entry);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, 10)));
}

export default function InterviewPrep() {
  const [availableSkills, setAvailableSkills] = useState([]);
  const [selectedSkill, setSelectedSkill]     = useState("");
  const [questions, setQuestions]             = useState([]);
  const [skillsCovered, setSkillsCovered]     = useState([]);
  const [answers, setAnswers]                 = useState({});
  const [answerMode, setAnswerMode]           = useState({}); // {idx: "text"|"voice"}
  const [loading, setLoading]                 = useState(false);
  const [submitting, setSubmitting]           = useState(false);
  const [results, setResults]                 = useState(null);
  const [error, setError]                     = useState("");
  const [step, setStep]                       = useState("select");
  const [timer, setTimer]                     = useState(0);
  const [timerActive, setTimerActive]         = useState(false);
  const [history, setHistory]                 = useState(loadHistory);
  const [showHistory, setShowHistory]         = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    api.get("/enhance/interview-prep")
      .then(({ data }) => {
        setAvailableSkills(data.available_skills || []);
        if (data.skills_covered.length > 0) {
          setSkillsCovered(data.skills_covered);
          setQuestions(data.questions);
          setSelectedSkill(data.skills_covered[0]);
        }
      })
      .catch(() => setAvailableSkills(["python","machine learning","react","sql","javascript","java","aws","docker"]));
  }, []);

  // Timer
  useEffect(() => {
    if (timerActive) {
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [timerActive]);

  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const loadQuestions = async () => {
    if (!selectedSkill) { setError("Please select a skill."); return; }
    setLoading(true); setError(""); setAnswers({}); setResults(null); setAnswerMode({});
    try {
      const { data } = await api.get("/enhance/interview-prep", { params: { skill: selectedSkill } });
      setQuestions(data.questions);
      setSkillsCovered(data.skills_covered);
      setTimer(0); setTimerActive(true);
      setStep("practice");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load questions.");
    } finally { setLoading(false); }
  };

  const handleSubmit = async () => {
    const answered = Object.values(answers).filter(a => a?.trim());
    if (!answered.length) { setError("Please answer at least one question."); return; }
    setSubmitting(true); setError(""); setTimerActive(false);
    try {
      const submissions = questions.map((q, i) => ({ question: q, answer: answers[i] || "", skill: selectedSkill }));
      const { data } = await api.post("/enhance/interview-evaluate", { submissions });
      setResults(data);
      // Save to history
      const entry = {
        skill: selectedSkill,
        date: new Date().toLocaleDateString(),
        score: data.overall_score,
        grade: data.overall_grade,
        duration: fmtTime(timer),
        answered: data.answered,
        total: data.total_questions,
      };
      saveHistory(entry);
      setHistory(loadHistory());
      setStep("results");
    } catch (err) {
      setError(err.response?.data?.error || "Evaluation failed.");
    } finally { setSubmitting(false); }
  };

  const restart = () => {
    setStep("select"); setAnswers({}); setResults(null);
    setQuestions([]); setError(""); setTimer(0); setTimerActive(false); setAnswerMode({});
  };

  const setMode = (idx, mode) => setAnswerMode(prev => ({ ...prev, [idx]: mode }));
  const setAnswer = useRef((idx, val) => setAnswers(prev => ({ ...prev, [idx]: val }))).current;

  return (
    <div className="dashboard">
      <div className="ip-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h2>🎯 Interview Preparation</h2>
            <p className="ip-subtitle">Practice with text or voice — get instant AI feedback</p>
          </div>
          <button className="btn-secondary" style={{ fontSize: "0.85rem" }} onClick={() => setShowHistory(!showHistory)}>
            📜 History ({history.length})
          </button>
        </div>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="dashboard-section" style={{ marginBottom: "1.5rem" }}>
          <div className="section-header">
            <h3>📜 Practice History</h3>
            <button className="btn-secondary" style={{ fontSize: "0.8rem" }} onClick={() => { localStorage.removeItem(HISTORY_KEY); setHistory([]); }}>Clear</button>
          </div>
          {history.length === 0 ? <p style={{ color: "#888" }}>No history yet.</p> : (
            <table className="app-table">
              <thead><tr><th>Skill</th><th>Date</th><th>Score</th><th>Grade</th><th>Answered</th><th>Duration</th></tr></thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i}>
                    <td><span className="ip-skill-badge" style={{ fontSize: "0.75rem" }}>{h.skill}</span></td>
                    <td>{h.date}</td>
                    <td><strong style={{ color: GRADE_COLOR[h.grade] }}>{h.score}</strong></td>
                    <td><span style={{ background: GRADE_BG[h.grade], color: GRADE_COLOR[h.grade], padding: "0.15rem 0.5rem", borderRadius: "10px", fontWeight: 700, fontSize: "0.8rem" }}>{h.grade}</span></td>
                    <td>{h.answered}/{h.total}</td>
                    <td>⏱ {h.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {error && <div className="ip-error">{error}</div>}

      {/* STEP 1: Select Skill */}
      {step === "select" && (
        <div className="dashboard-section">
          <h3>Select a Skill to Practice</h3>
          <p style={{ color: "#666", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Choose a skill to get targeted technical + HR questions
          </p>
          <div className="ip-skill-grid">
            {availableSkills.map(skill => (
              <button key={skill} className={`ip-skill-btn ${selectedSkill === skill ? "active" : ""}`} onClick={() => setSelectedSkill(skill)}>
                {SKILL_ICONS[skill] || "💡"} {skill.charAt(0).toUpperCase() + skill.slice(1)}
              </button>
            ))}
          </div>
          {skillsCovered.length > 0 && (
            <div className="ip-resume-hint">
              📄 Resume detected: {skillsCovered.map(s => <span key={s} className="skill-tag green" style={{ marginLeft: "0.4rem" }}>{s}</span>)}
            </div>
          )}
          <button className="btn-primary" style={{ marginTop: "1.5rem", padding: "0.7rem 2rem" }} onClick={loadQuestions} disabled={loading || !selectedSkill}>
            {loading ? "Loading..." : "Start Practice →"}
          </button>
        </div>
      )}

      {/* STEP 2: Practice */}
      {step === "practice" && (
        <>
          <div className="ip-practice-header">
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <span className="ip-skill-badge">{selectedSkill.toUpperCase()}</span>
              <span style={{ color: "#666", fontSize: "0.9rem" }}>{questions.length} questions</span>
              <div className="ip-timer" style={{ background: timer > 1800 ? "#fff5f5" : "#f0f6ff", color: timer > 1800 ? "#c53030" : "#2b6cb0" }}>
                ⏱ {fmtTime(timer)}
                <button className="ip-timer-btn" onClick={() => setTimerActive(a => !a)}>{timerActive ? "⏸" : "▶"}</button>
                <button className="ip-timer-btn" onClick={() => { setTimer(0); setTimerActive(false); }}>↺</button>
              </div>
            </div>
            <button className="btn-secondary" onClick={restart}>← Change Skill</button>
          </div>

          {/* Answer mode legend */}
          <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem", fontSize: "0.85rem", color: "#666" }}>
            <span>⌨️ Text mode</span><span>🎤 Voice mode — click mic to record, speech is transcribed automatically</span>
          </div>

          {/* HR Section */}
          <div className="dashboard-section">
            <h3>🧑‍💼 HR / Behavioural Questions</h3>
            <div className="question-list">
              {questions.slice(0, 5).map((q, i) => (
                <QuestionCard key={i} index={i} question={q} answer={answers[i] || ""} mode={answerMode[i] || "text"}
                  onModeChange={m => setMode(i, m)} onChange={val => setAnswer(i, val)} />
              ))}
            </div>
          </div>

          {/* Technical Section */}
          {questions.length > 5 && (
            <div className="dashboard-section">
              <h3>⚙️ Technical Questions — {selectedSkill.charAt(0).toUpperCase() + selectedSkill.slice(1)}</h3>
              <div className="question-list">
                {questions.slice(5).map((q, i) => (
                  <QuestionCard key={i + 5} index={i + 5} question={q} answer={answers[i + 5] || ""} mode={answerMode[i + 5] || "text"}
                    onModeChange={m => setMode(i + 5, m)} onChange={val => setAnswer(i + 5, val)} />
                ))}
              </div>
            </div>
          )}

          <div className="ip-submit-bar">
            <span style={{ color: "#666", fontSize: "0.9rem" }}>
              {Object.values(answers).filter(a => a?.trim()).length} / {questions.length} answered · ⏱ {fmtTime(timer)}
            </span>
            <button className="btn-primary" style={{ padding: "0.75rem 2.5rem", fontSize: "1rem" }} onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Evaluating..." : "Submit & Get Feedback 🚀"}
            </button>
          </div>
        </>
      )}

      {/* STEP 3: Results */}
      {step === "results" && results && (
        <>
          <div className="ip-score-card">
            <div className="ip-score-circle" style={{ borderColor: GRADE_COLOR[results.overall_grade] }}>
              <span className="ip-score-num" style={{ color: GRADE_COLOR[results.overall_grade] }}>{results.overall_score}</span>
              <span className="ip-score-label">/ 100</span>
            </div>
            <div className="ip-score-info">
              <h3>Overall Grade:&nbsp;
                <span className="ip-grade-badge" style={{ background: GRADE_BG[results.overall_grade], color: GRADE_COLOR[results.overall_grade] }}>
                  {results.overall_grade}
                </span>
              </h3>
              <p>{results.answered} of {results.total_questions} answered · ⏱ {fmtTime(timer)}</p>
              <p style={{ marginTop: "0.5rem", color: "#555" }}>{getOverallFeedback(results.overall_score)}</p>
              {/* Score out of 10 */}
              <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.3rem" }}>
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} style={{
                    width: 22, height: 22, borderRadius: "50%",
                    background: i < Math.round(results.overall_score / 10) ? GRADE_COLOR[results.overall_grade] : "#e2e8f0",
                    transition: "background 0.2s"
                  }} />
                ))}
                <span style={{ marginLeft: "0.5rem", fontWeight: 700, color: GRADE_COLOR[results.overall_grade] }}>
                  {Math.round(results.overall_score / 10)}/10
                </span>
              </div>
            </div>
          </div>

          <div className="dashboard-section">
            <h3>📋 Detailed Feedback</h3>
            <div className="question-list">
              {results.results.map((r, i) => (
                <div key={i} className="ip-result-card">
                  <div className="ip-result-header">
                    <p className="question-text"><strong>Q{i + 1}.</strong> {r.question}</p>
                    <div className="ip-result-score" style={{ background: GRADE_BG[r.grade], color: GRADE_COLOR[r.grade] }}>
                      {r.grade} — {r.score}%
                    </div>
                  </div>
                  {answers[i] && <div className="ip-your-answer"><strong>Your answer:</strong> {answers[i]}</div>}
                  <div className="ip-feedback">💬 {r.feedback}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="ip-submit-bar">
            <button className="btn-secondary" onClick={() => { setStep("practice"); setResults(null); setTimerActive(true); }}>← Revise Answers</button>
            <button className="btn-primary" onClick={restart}>Practice Another Skill 🔄</button>
          </div>
        </>
      )}
    </div>
  );
}

/* ── Question Card with Text + Voice modes ── */
function QuestionCard({ index, question, answer, mode, onModeChange, onChange }) {
  const [recording, setRecording]   = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [interim, setInterim]       = useState("");
  const recRef    = useRef(null);
  const finalRef  = useRef("");
  const activeRef = useRef(false);
  const wordCount = (answer || "").trim().split(/\s+/).filter(Boolean).length;

  useEffect(() => () => { activeRef.current = false; try { recRef.current?.abort(); } catch(_){} }, []);

  const startRecording = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setVoiceError("Use Chrome or Edge for voice."); return; }

    try { recRef.current?.abort(); } catch(_){}
    setVoiceError("");
    setInterim("");
    finalRef.current = "";
    activeRef.current = true;

    const rec = new SR();
    rec.continuous     = true;
    rec.interimResults = true;
    rec.lang           = "en-US";
    recRef.current     = rec;

    rec.onstart = () => setRecording(true);

    rec.onresult = (e) => {
      let fin = "";
      let intr = "";
      for (let i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) fin += e.results[i][0].transcript + " ";
        else intr += e.results[i][0].transcript;
      }
      finalRef.current = fin;
      setInterim(intr);
      onChange(fin + intr);
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      if (e.error === "not-allowed") {
        setVoiceError("Microphone blocked — allow mic in browser settings.");
        activeRef.current = false;
        setRecording(false);
      } else {
        setVoiceError("Error: " + e.error);
      }
    };

    rec.onend = () => {
      if (activeRef.current) {
        // restart to keep recording continuously
        setTimeout(() => { try { rec.start(); } catch(_){} }, 100);
      } else {
        setRecording(false);
        setInterim("");
      }
    };

    try { rec.start(); } catch(e) { setVoiceError("Cannot start mic: " + e.message); }
  };

  const stopRecording = () => {
    activeRef.current = false;
    try { recRef.current?.stop(); } catch(_){}
    setRecording(false);
    setInterim("");
  };

  const clearAll = () => {
    stopRecording();
    finalRef.current = "";
    onChange("");
    setVoiceError("");
  };

  return (
    <div className="question-card">
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"0.75rem" }}>
        <p className="question-text"><strong>Q{index + 1}.</strong> {question}</p>
        <div className="ip-mode-toggle">
          <button className={`ip-mode-btn ${mode==="text"?"active":""}`}
            onClick={() => { stopRecording(); onModeChange("text"); }}>⌨️ Text</button>
          <button className={`ip-mode-btn ${mode==="voice"?"active":""}`}
            onClick={() => onModeChange("voice")}>🎤 Voice</button>
        </div>
      </div>

      {/* TEXT MODE */}
      {mode === "text" && (
        <>
          <textarea
            placeholder="Type your answer here... (aim for 40+ words)"
            value={answer} onChange={e => onChange(e.target.value)} rows={4}
          />
          <div className="ip-word-count" style={{ color: wordCount>=40?"#276749":wordCount>=15?"#92400e":"#c53030" }}>
            {wordCount} words {wordCount>=40?"✓":wordCount>=15?"— add more":"— too short"}
          </div>
        </>
      )}

      {/* VOICE MODE */}
      {mode === "voice" && (
        <div className="ip-voice-box">

          {/* Buttons */}
          <div className="ip-voice-controls">
            {!recording ? (
              <button className="ip-record-btn" onClick={startRecording}>🎤 Start Recording</button>
            ) : (
              <button className="ip-record-btn recording" onClick={stopRecording}>⏹ Stop</button>
            )}
            {answer && !recording && (
              <button className="ip-record-btn" style={{background:"#718096"}} onClick={startRecording}>🔄 Re-record</button>
            )}
            {answer && (
              <button className="btn-secondary" style={{fontSize:"0.8rem",padding:"0.4rem 0.9rem"}} onClick={clearAll}>✕ Clear</button>
            )}
          </div>

          {/* Recording indicator */}
          {recording && (
            <div className="ip-recording-indicator">
              <span className="ip-rec-dot" /> Recording... speak clearly
            </div>
          )}

          {/* Error */}
          {voiceError && (
            <div style={{color:"#c53030",background:"#fff5f5",padding:"0.5rem 0.75rem",borderRadius:"6px",fontSize:"0.85rem",marginTop:"0.5rem"}}>
              ⚠️ {voiceError}
            </div>
          )}

          {/* Live transcript box */}
          {(answer || recording) ? (
            <div className="ip-transcript">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"0.4rem"}}>
                <strong style={{fontSize:"0.8rem",color:"#666"}}>Transcribed text:</strong>
                <span className="ip-word-count" style={{color:wordCount>=40?"#276749":wordCount>=15?"#92400e":"#c53030"}}>
                  {wordCount} words {wordCount>=40?"✓ Good":recording?"keep speaking...":"add more"}
                </span>
              </div>
              {/* Show live interim text while recording */}
              {recording && interim && (
                <div style={{color:"#888",fontStyle:"italic",fontSize:"0.85rem",marginBottom:"0.4rem",padding:"0.4rem",background:"#f0f6ff",borderRadius:"4px"}}>
                  {interim}
                </div>
              )}
              {/* Editable final transcript */}
              <textarea
                rows={4}
                style={{width:"100%",padding:"0.6rem",border:"1px solid #ddd",borderRadius:"6px",fontSize:"0.9rem",fontFamily:"inherit",resize:"vertical",lineHeight:1.5}}
                value={answer}
                onChange={e => { finalRef.current = e.target.value; onChange(e.target.value); }}
                placeholder="Your speech will appear here..."
              />
            </div>
          ) : (
            <div style={{textAlign:"center",padding:"2rem",color:"#aaa",border:"1px dashed #ddd",borderRadius:"6px",marginTop:"0.5rem"}}>
              🎤 Click <strong>Start Recording</strong> and speak your answer
            </div>
          )}
        </div>
      )}
    </div>
  );
}

  return (
    <div className="question-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
        <p className="question-text"><strong>Q{index + 1}.</strong> {question}</p>
        <div className="ip-mode-toggle">
          <button className={`ip-mode-btn ${mode === "text" ? "active" : ""}`}
            onClick={() => { stopVoice(); onModeChange("text"); }}>⌨️ Text</button>
          <button className={`ip-mode-btn ${mode === "voice" ? "active" : ""}`}
            onClick={() => onModeChange("voice")}>🎤 Voice</button>
        </div>
      </div>

      {mode === "text" ? (
        <>
          <textarea placeholder="Type your answer here... (aim for 40+ words)" value={answer} onChange={e => onChange(e.target.value)} rows={4} />
          <div className="ip-word-count" style={{ color: wordCount >= 40 ? "#276749" : wordCount >= 15 ? "#92400e" : "#c53030" }}>
            {wordCount} words {wordCount >= 40 ? "✓" : wordCount >= 15 ? "— try to add more" : "— too short"}
          </div>
        </>
      ) : (
        <div className="ip-voice-box">
          <div className="ip-voice-controls">
            {!recording ? (
              <button className="ip-record-btn" onClick={startVoice}>🎤 Start Recording</button>
            ) : (
              <button className="ip-record-btn recording" onClick={stopVoice}>⏹ Stop Recording</button>
            )}
            {answer && !recording && (
              <button className="ip-record-btn" style={{ background: "#4a5568" }} onClick={startVoice}>🔄 Re-record</button>
            )}
            {answer && (
              <button className="btn-secondary" style={{ fontSize: "0.8rem", padding: "0.4rem 0.9rem" }} onClick={clearVoice}>✕ Clear</button>
            )}
          </div>

          {recording && (
            <div className="ip-recording-indicator">
              <span className="ip-rec-dot" />{status}
            </div>
          )}
          {!recording && status && (
            <div style={{ fontSize: "0.82rem", color: "#276749", marginTop: "0.4rem" }}>✅ {status}</div>
          )}
          {voiceError && (
            <div style={{ color: "#c53030", fontSize: "0.85rem", marginTop: "0.5rem", background: "#fff5f5", padding: "0.5rem 0.75rem", borderRadius: "6px" }}>
              ⚠️ {voiceError}
            </div>
          )}

          {answer ? (
            <div className="ip-transcript">
              <strong style={{ fontSize: "0.8rem", color: "#666" }}>Transcribed text:</strong>
              <div className="ip-word-count" style={{ color: wordCount >= 40 ? "#276749" : wordCount >= 15 ? "#92400e" : "#c53030", marginTop: "0.25rem" }}>
                {wordCount} words {wordCount >= 40 ? "✓ Good length" : recording ? "— keep speaking..." : "— try to add more"}
              </div>
              <textarea
                style={{ marginTop: "0.5rem", width: "100%", padding: "0.6rem", border: "1px solid #ddd", borderRadius: "6px", fontSize: "0.9rem", fontFamily: "inherit", resize: "vertical", lineHeight: 1.5 }}
                rows={4}
                value={answer}
                onChange={e => { finalRef.current = e.target.value; onChangeRef.current(e.target.value); }}
                placeholder="Edit transcription if needed..."
              />
            </div>
          ) : (
            <div style={{ color: "#aaa", fontSize: "0.85rem", marginTop: "0.75rem", textAlign: "center", padding: "1.5rem", border: "1px dashed #ddd", borderRadius: "6px" }}>
              🎤 Press <strong>Start Recording</strong> and speak your answer clearly
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function getOverallFeedback(score) {
  if (score >= 85) return "Excellent! You're well-prepared for interviews. Keep it up!";
  if (score >= 70) return "Good performance! Review the feedback and strengthen weak areas.";
  if (score >= 50) return "Fair attempt. Focus on using more keywords and elaborating your answers.";
  if (score >= 30) return "Needs improvement. Practice more and aim for detailed, structured answers.";
  return "Keep practicing! Try to answer all questions with at least 40 words each.";
}
