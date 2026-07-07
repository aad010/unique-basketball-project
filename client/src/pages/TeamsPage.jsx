import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import TeamCard from "../components/TeamCard.jsx";
import Modal from "../components/Modal.jsx";

const emptyForm = { name: "", city: "", conference: "N/A" };

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function loadTeams() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/teams");
      setTeams(res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't load teams. Is the API running?");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTeams();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api.post("/teams", form);
      setForm(emptyForm);
      setShowModal(false);
      loadTeams();
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't create the team.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="mini-hero">
        <div className="mini-hero-illustration" aria-hidden="true">
          <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice">
            <g transform="translate(120,100)" stroke="#c7dced" strokeWidth="3" fill="none">
              <path d="M-35-50 L-15-50 L-8-60 L8-60 L15-50 L35-50 L35-30 L22-35 L22 55 L-22 55 L-22-35 L-35-30 Z" />
              <circle cy="-8" r="11" />
            </g>
            <rect x="530" y="20" width="140" height="160" rx="10" stroke="#c7dced" strokeWidth="3" fill="none" />
            <rect x="575" y="8" width="50" height="20" rx="6" stroke="#c7dced" strokeWidth="3" fill="none" />
            <line x1="550" y1="55" x2="650" y2="55" stroke="#c7dced" strokeWidth="3" />
            <line x1="550" y1="80" x2="650" y2="80" stroke="#c7dced" strokeWidth="3" />
            <line x1="550" y1="105" x2="650" y2="105" stroke="#c7dced" strokeWidth="3" />
            <line x1="550" y1="130" x2="650" y2="130" stroke="#c7dced" strokeWidth="3" />
            <g transform="translate(1080,100)" stroke="#c7dced" strokeWidth="3" fill="none">
              <path d="M-35-50 L-15-50 L-8-60 L8-60 L15-50 L35-50 L35-30 L22-35 L22 55 L-22 55 L-22-35 L-35-30 Z" />
              <circle cy="-8" r="11" />
            </g>
          </svg>
        </div>
        <div className="page-head">
          <div>
            <h1 className="page-title">Teams</h1>
            <p className="page-subtitle">Every roster you're tracking, at a glance.</p>
          </div>
          <div className="page-head-actions">
            <Link to="/leaderboard" className="btn btn-ghost">
              Leaderboard
            </Link>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              Add team
            </button>
          </div>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <p className="page-subtitle">Loading teams…</p>
      ) : teams.length === 0 ? (
        <div className="empty-state">
          <h3>No teams yet</h3>
          <p>Add your first team to start tracking players and stats.</p>
        </div>
      ) : (
        <div className="card-grid">
          {teams.map((team) => (
            <TeamCard key={team._id} team={team} />
          ))}
        </div>
      )}

      {showModal && (
        <Modal title="Add a team" onClose={() => setShowModal(false)}>
          <form onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="name">Team name</label>
              <input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Riverside Hawks"
                autoFocus
                required
              />
            </div>
            <div className="field">
              <label htmlFor="city">City</label>
              <input
                id="city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Riverside"
              />
            </div>
            <div className="field">
              <label htmlFor="conference">Conference</label>
              <select
                id="conference"
                value={form.conference}
                onChange={(e) => setForm({ ...form, conference: e.target.value })}
              >
                <option value="N/A">Not set</option>
                <option value="East">East</option>
                <option value="West">West</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Create team"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
