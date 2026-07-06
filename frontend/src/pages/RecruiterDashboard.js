import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const TABS = ["Overview", "Post Job", "My Jobs", "Applications", "Analytics"];

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("Overview");
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [funnel, setFunnel] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [companyForm, setCompanyForm] = useState({ company_name: "", industry: "", website: "", location: "", description: "" });
  const [form, setForm] = useState({ title: "", company: "", description: "", required_skills: "", location: "", experience_required: "", expiry_date: "" });
  const [toast, setToast] = useState("");
  const [appFilter, setAppFilter] = useState("all");
  const [appSearch, setAppSearch] = useState("");
  const [jobSearch, setJobSearch] = useState("");
  const [posting, setPosting] = useState(false);
  const [showCandidateModal, setShowCandidateModal] = useState(false);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = () => {
    fetchJobs();
    fetchApplications();
    fetchAnalytics();
    fetchCompanyProfile();
  };

  const fetchJobs = async () => {
    try {
      const { data } = await api.get("/jobs/", { params: { recruiter_id: user.id, include_closed: true } });
      setJobs(data);
    } catch { }
  };

  const fetchApplications = async () => {
    try {
      const { data } = await api.get("/jobs/recruiter/applications");
      setApplications(data);
    } catch { }
  };

  const fetchAnalytics = async () => {
    try {
      const { data } = await api.get("/jobs/recruiter/analytics");
      setAnalytics(data);
    } catch { }
  };

  const fetchCompanyProfile = async () => {
    try {
      const { data } = await api.get("/enhance/company-profile");
      setCompanyProfile(data);
      setCompanyForm(data);
    } catch { }
  };

  const fetchCandidates = async (job) => {
    setSelectedJob(job);
    setShowCandidateModal(true);
    setCandidates([]);
    setFunnel(null);
    try {
      const [{ data: c }, { data: f }] = await Promise.all([
        api.get(`/match/candidates/${job.id}`),
        api.get(`/enhance/hiring-funnel/${job.id}`),
      ]);
      setCandidates(c);
      setFunnel(f);
    } catch { }
  };

  const handlePostJob = async (e) => {
    e.preventDefault();
    setPosting(true);
    try {
      await api.post("/jobs/", form);
      showToast("✅ Job posted successfully!");
      setForm({ title: "", company: "", description: "", required_skills: "", location: "", experience_required: "", expiry_date: "" });
      fetchJobs();
      fetchAnalytics();
      setTab("My Jobs");
    } catch (err) {
      showToast("❌ " + (err.response?.data?.error || "Failed to post job"));
    } finally {
      setPosting(false);
    }
  };

  const handleToggleStatus = async (jobId, current) => {
    try {
      const { data } = await api.patch(`/jobs/${jobId}/toggle-status`);
      showToast(`Job ${data.status === "open" ? "reopened ✅" : "closed 🔒"}`);
      fetchJobs();
      fetchAnalytics();
    } catch { }
  };

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm("Delete this job? This cannot be undone.")) return;
    try {
      await api.delete(`/jobs/${jobId}`);
      showToast("Job deleted.");
      fetchJobs();
      fetchAnalytics();
    } catch { }
  };

  const handleStatusUpdate = async (appId, status) => {
    try {
      await api.patch(`/jobs/applications/${appId}/status`, { status });
      showToast(`Status updated to ${status}`);
      fetchApplications();
      fetchAnalytics();
    } catch { }
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    try {
      await api.post("/enhance/company-profile", companyForm);
      showToast("✅ Company profile saved!");
      setShowCompanyForm(false);
      fetchCompanyProfile();
    } catch { }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  // Filtered applications
  const filteredApps = applications.filter(a => {
    const matchStatus = appFilter === "all" || a.status === appFilter;
    const matchSearch = !appSearch || a.job_title?.toLowerCase().includes(appSearch.toLowerCase()) || a.user_id.includes(appSearch);
    return matchStatus && matchSearch;
  });

  // Filtered jobs
  const filteredJobs = jobs.filter(j =>
    !jobSearch || j.title.toLowerCase().includes(jobSearch.toLowerCase()) || j.company.toLowerCase().includes(jobSearch.toLowerCase())
  );

  return (
    <div className="dashboard">
      {/* Toast */}
      {toast && <div className="rd-toast">{toast}</div>}

      {/* Header */}
      <div className="rd-header">
        <div>
          <h2>👔 Recruiter Dashboard</h2>
          <p className="rd-subtitle">Welcome back, <strong>{user.name}</strong></p>
        </div>
        {companyProfile?.company_name && (
          <div className="rd-company-badge">
            🏢 {companyProfile.company_name}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="rd-tabs">
        {TABS.map(t => (
          <button key={t} className={`rd-tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {TAB_ICONS[t]} {t}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ── */}
      {tab === "Overview" && (
        <>
          {/* Quick Stats */}
          {analytics && (
            <div className="rd-stats-grid">
              <StatCard icon="💼" label="Total Jobs" value={analytics.total_jobs} color="#4f8ef7" />
              <StatCard icon="🟢" label="Open Jobs" value={analytics.open_jobs} color="#48bb78" />
              <StatCard icon="📋" label="Applications" value={analytics.total_applications} color="#ed8936" />
              <StatCard icon="⭐" label="Shortlisted" value={analytics.shortlisted} color="#9f7aea" />
              <StatCard icon="❌" label="Rejected" value={analytics.rejected} color="#fc8181" />
            </div>
          )}

          {/* Company Profile */}
          <div className="dashboard-section">
            <div className="section-header">
              <h3>🏢 Company Profile</h3>
              <button className="btn-secondary" onClick={() => setShowCompanyForm(!showCompanyForm)}>
                {showCompanyForm ? "Cancel" : "✏️ Edit"}
              </button>
            </div>
            {showCompanyForm ? (
              <form className="job-form" onSubmit={handleSaveCompany}>
                <div className="rd-form-grid">
                  <input placeholder="Company Name" value={companyForm.company_name} onChange={e => setCompanyForm({ ...companyForm, company_name: e.target.value })} />
                  <input placeholder="Industry" value={companyForm.industry} onChange={e => setCompanyForm({ ...companyForm, industry: e.target.value })} />
                  <input placeholder="Website URL" value={companyForm.website} onChange={e => setCompanyForm({ ...companyForm, website: e.target.value })} />
                  <input placeholder="Location" value={companyForm.location} onChange={e => setCompanyForm({ ...companyForm, location: e.target.value })} />
                </div>
                <textarea rows={3} placeholder="Company Description" value={companyForm.description} onChange={e => setCompanyForm({ ...companyForm, description: e.target.value })} />
                <button type="submit" className="btn-primary">Save Profile</button>
              </form>
            ) : companyProfile?.company_name ? (
              <div className="rd-company-card">
                <div className="rd-company-logo">🏢</div>
                <div>
                  <h4>{companyProfile.company_name}</h4>
                  <p>{companyProfile.industry} · {companyProfile.location}</p>
                  {companyProfile.website && <a href={companyProfile.website} target="_blank" rel="noreferrer">{companyProfile.website}</a>}
                  {companyProfile.description && <p style={{ marginTop: "0.5rem", color: "#555" }}>{companyProfile.description}</p>}
                </div>
              </div>
            ) : (
              <div className="rd-empty">
                <p>🏢 No company profile yet.</p>
                <button className="btn-primary" onClick={() => setShowCompanyForm(true)}>Set Up Profile</button>
              </div>
            )}
          </div>

          {/* Recent Applications */}
          <div className="dashboard-section">
            <div className="section-header">
              <h3>📋 Recent Applications</h3>
              <button className="btn-secondary" onClick={() => setTab("Applications")}>View All</button>
            </div>
            {applications.length === 0 ? (
              <div className="rd-empty"><p>No applications yet.</p></div>
            ) : (
              <table className="app-table">
                <thead><tr><th>Candidate</th><th>Job</th><th>Score</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {applications.slice(0, 5).map(a => (
                    <tr key={a.application_id}>
                      <td>#{a.user_id.slice(-6)}</td>
                      <td>{a.job_title || `#${a.job_id.slice(-6)}`}</td>
                      <td><ScoreBadge score={a.match_score} /></td>
                      <td><span className={`status-badge ${a.status}`}>{a.status}</span></td>
                      <td>{a.applied_at ? new Date(a.applied_at).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ── POST JOB ── */}
      {tab === "Post Job" && (
        <div className="dashboard-section">
          <h3>📝 Post a New Job</h3>
          <form className="job-form" onSubmit={handlePostJob}>
            <div className="rd-form-grid">
              <input placeholder="Job Title *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
              <input placeholder="Company Name *" value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} required />
              <input placeholder="Location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
              <input placeholder="Experience Required (e.g. 2 years)" value={form.experience_required} onChange={e => setForm({ ...form, experience_required: e.target.value })} />
            </div>
            <input placeholder="Required Skills (comma-separated) *" value={form.required_skills} onChange={e => setForm({ ...form, required_skills: e.target.value })} required />
            {form.required_skills && (
              <div className="skill-tags" style={{ marginTop: "0.25rem" }}>
                {form.required_skills.split(",").filter(s => s.trim()).map((s, i) => (
                  <span key={i} className="skill-tag green">{s.trim()}</span>
                ))}
              </div>
            )}
            <div className="rd-form-grid">
              <div>
                <label style={{ fontSize: "0.8rem", color: "#666", display: "block", marginBottom: "0.25rem" }}>Expiry Date</label>
                <input type="date" value={form.expiry_date} onChange={e => setForm({ ...form, expiry_date: e.target.value })} />
              </div>
            </div>
            <textarea placeholder="Job Description *" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required rows={5} />
            <button type="submit" className="btn-primary" disabled={posting} style={{ padding: "0.75rem 2rem" }}>
              {posting ? "Posting..." : "🚀 Post Job"}
            </button>
          </form>
        </div>
      )}

      {/* ── MY JOBS ── */}
      {tab === "My Jobs" && (
        <div className="dashboard-section">
          <div className="section-header">
            <h3>💼 My Job Postings ({jobs.length})</h3>
            <input
              className="rd-search-input"
              placeholder="🔍 Search jobs..."
              value={jobSearch}
              onChange={e => setJobSearch(e.target.value)}
            />
          </div>
          {filteredJobs.length === 0 ? (
            <div className="rd-empty">
              <p>No jobs found.</p>
              <button className="btn-primary" onClick={() => setTab("Post Job")}>Post Your First Job</button>
            </div>
          ) : (
            <div className="job-list">
              {filteredJobs.map(job => (
                <div key={job.id} className="rd-job-card">
                  <div className="rd-job-top">
                    <div>
                      <h4>{job.title}</h4>
                      <p className="company">{job.company} · {job.location || "Remote"}</p>
                    </div>
                    <span className={`status-badge ${job.status}`}>{job.status}</span>
                  </div>
                  <div className="skill-tags" style={{ margin: "0.5rem 0" }}>
                    {job.required_skills.slice(0, 5).map(s => <span key={s} className="skill-tag green">{s}</span>)}
                    {job.required_skills.length > 5 && <span className="skill-tag green">+{job.required_skills.length - 5}</span>}
                  </div>
                  <div className="rd-job-meta">
                    <span>👁 {job.views} views</span>
                    {job.experience_required && <span>🎓 {job.experience_required}</span>}
                    {job.expiry_date && <span>📅 Expires {job.expiry_date}</span>}
                    <span>📅 {new Date(job.posted_at).toLocaleDateString()}</span>
                  </div>
                  <div className="rd-job-actions">
                    <button className="btn-secondary" onClick={() => fetchCandidates(job)}>🤖 AI Candidates</button>
                    <button className={job.status === "open" ? "btn-secondary" : "btn-primary"} onClick={() => handleToggleStatus(job.id, job.status)}>
                      {job.status === "open" ? "🔒 Close" : "🔓 Reopen"}
                    </button>
                    <button className="btn-delete" onClick={() => handleDeleteJob(job.id)}>🗑 Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── APPLICATIONS ── */}
      {tab === "Applications" && (
        <div className="dashboard-section">
          <div className="section-header">
            <h3>📋 Applications ({filteredApps.length})</h3>
          </div>

          {/* Filters */}
          <div className="rd-app-filters">
            <input
              className="rd-search-input"
              placeholder="🔍 Search by job or candidate..."
              value={appSearch}
              onChange={e => setAppSearch(e.target.value)}
            />
            <div className="rd-filter-btns">
              {["all", "applied", "shortlisted", "rejected"].map(f => (
                <button key={f} className={`rd-filter-btn ${appFilter === f ? "active" : ""}`} onClick={() => setAppFilter(f)}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                  <span className="rd-filter-count">
                    {f === "all" ? applications.length : applications.filter(a => a.status === f).length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {filteredApps.length === 0 ? (
            <div className="rd-empty"><p>No applications match your filter.</p></div>
          ) : (
            <table className="app-table">
              <thead>
                <tr><th>Candidate</th><th>Job</th><th>Match Score</th><th>Status</th><th>Applied</th><th>Action</th></tr>
              </thead>
              <tbody>
                {filteredApps.map(a => (
                  <tr key={a.application_id}>
                    <td><span className="rd-candidate-id">#{a.user_id.slice(-6)}</span></td>
                    <td>{a.job_title || `#${a.job_id.slice(-6)}`}</td>
                    <td><ScoreBadge score={a.match_score} /></td>
                    <td><span className={`status-badge ${a.status}`}>{a.status}</span></td>
                    <td>{a.applied_at ? new Date(a.applied_at).toLocaleDateString() : "—"}</td>
                    <td>
                      <select
                        className="rd-status-select"
                        value={a.status}
                        onChange={e => handleStatusUpdate(a.application_id, e.target.value)}
                      >
                        <option value="applied">Applied</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── ANALYTICS ── */}
      {tab === "Analytics" && analytics && (
        <>
          <div className="rd-stats-grid">
            <StatCard icon="💼" label="Total Jobs" value={analytics.total_jobs} color="#4f8ef7" />
            <StatCard icon="🟢" label="Open Jobs" value={analytics.open_jobs} color="#48bb78" />
            <StatCard icon="📋" label="Total Applications" value={analytics.total_applications} color="#ed8936" />
            <StatCard icon="⭐" label="Shortlisted" value={analytics.shortlisted} color="#9f7aea" />
            <StatCard icon="❌" label="Rejected" value={analytics.rejected} color="#fc8181" />
          </div>

          {/* Top Skills */}
          <div className="dashboard-section">
            <h3>🔥 Top Skills in Your Job Postings</h3>
            {analytics.top_skills.length === 0 ? <p>No data yet.</p> : (
              <div className="rd-skills-chart">
                {analytics.top_skills.map(({ skill, count }) => {
                  const max = analytics.top_skills[0].count;
                  return (
                    <div key={skill} className="rd-skill-bar-row">
                      <span className="rd-skill-bar-label">{skill}</span>
                      <div className="rd-skill-bar-track">
                        <div className="rd-skill-bar-fill" style={{ width: `${(count / max) * 100}%` }} />
                      </div>
                      <span className="rd-skill-bar-count">{count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Per-job stats */}
          <div className="dashboard-section">
            <h3>📊 Applications per Job</h3>
            {analytics.job_stats.length === 0 ? <p>No jobs yet.</p> : (
              <table className="app-table">
                <thead><tr><th>Job Title</th><th>Status</th><th>Applications</th><th>Views</th></tr></thead>
                <tbody>
                  {analytics.job_stats.map((j, i) => (
                    <tr key={i}>
                      <td>{j.title}</td>
                      <td><span className={`status-badge ${j.status}`}>{j.status}</span></td>
                      <td><strong>{j.applications}</strong></td>
                      <td>👁 {j.views}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ── CANDIDATE MODAL ── */}
      {showCandidateModal && selectedJob && (
        <div className="rd-modal-overlay" onClick={() => setShowCandidateModal(false)}>
          <div className="rd-modal" onClick={e => e.stopPropagation()}>
            <div className="rd-modal-header">
              <h3>🤖 AI Candidates — {selectedJob.title}</h3>
              <button className="rd-modal-close" onClick={() => setShowCandidateModal(false)}>✕</button>
            </div>

            {/* Hiring Funnel */}
            {funnel && (
              <div className="funnel" style={{ marginBottom: "1.5rem" }}>
                <div className="funnel-step applied"><span>{funnel.applied}</span><p>Applied</p></div>
                <div className="funnel-arrow">→</div>
                <div className="funnel-step shortlisted"><span>{funnel.shortlisted}</span><p>Shortlisted</p></div>
                <div className="funnel-arrow">→</div>
                <div className="funnel-step rejected"><span>{funnel.rejected}</span><p>Rejected</p></div>
              </div>
            )}

            {candidates.length === 0 ? (
              <div className="rd-empty"><p>No candidates found yet.</p></div>
            ) : (
              <div className="job-list">
                {candidates.map((c, i) => (
                  <div key={i} className="rd-candidate-card">
                    <div className="rd-candidate-top">
                      <div className="rd-candidate-avatar">{i + 1}</div>
                      <div>
                        <h4>Candidate #{c.user_id.slice(-6)}</h4>
                        <p style={{ fontSize: "0.85rem", color: "#666" }}>{c.experience || "Experience not specified"}</p>
                      </div>
                      <ScoreBadge score={c.match_score} large />
                    </div>
                    <div className="skill-tags" style={{ marginTop: "0.5rem" }}>
                      {c.skills.slice(0, 8).map(s => <span key={s} className="skill-tag green">{s}</span>)}
                      {c.skills.length > 8 && <span className="skill-tag green">+{c.skills.length - 8}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className="rd-stat-card">
      <div className="rd-stat-icon" style={{ background: color + "20", color }}>{icon}</div>
      <div>
        <div className="rd-stat-value" style={{ color }}>{value}</div>
        <div className="rd-stat-label">{label}</div>
      </div>
    </div>
  );
}

function ScoreBadge({ score, large }) {
  const color = score >= 70 ? "#276749" : score >= 40 ? "#92400e" : "#c53030";
  const bg    = score >= 70 ? "#e6ffed"  : score >= 40 ? "#fef3c7"  : "#fff5f5";
  return (
    <span style={{
      background: bg, color, padding: large ? "0.3rem 0.8rem" : "0.2rem 0.6rem",
      borderRadius: "20px", fontSize: large ? "0.95rem" : "0.8rem", fontWeight: 700
    }}>
      {score}%
    </span>
  );
}

const TAB_ICONS = {
  "Overview": "🏠", "Post Job": "➕", "My Jobs": "💼", "Applications": "📋", "Analytics": "📊"
};
