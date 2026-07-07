import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api.js";
import Modal from "../components/Modal.jsx";

const emptyPlayer = { name: "", position: "PG", jerseyNumber: "", heightInches: "" };

export default function TeamDetailPage() {
  const { teamId } = useParams();
  const navigate = useNavigate();

  const [team, setTeam] = useState(null);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyPlayer);
  const [saving, setSaving] = useState(false);
  const [recordDraft, setRecordDraft] = useState({ wins: 0, losses: 0 });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/teams/${teamId}`);
      setTeam(res.data.team);
      setRoster(res.data.roster);
      setRecordDraft({ wins: res.data.team.wins, losses: res.data.team.losses });
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't load this team.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  async function handleAddPlayer(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api.post("/players", {
        ...form,
        team: teamId,
        jerseyNumber: form.jerseyNumber === "" ? undefined : Number(form.jerseyNumber),
        heightInches: form.heightInches === "" ? undefined : Number(form.heightInches),
      });
      setForm(emptyPlayer);
      setShowModal(false);
      load();
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't add that player.");
    } finally {
      setSaving(false);
    }
  }

  async function saveRecord() {
    try {
      const res = await api.put(`/teams/${teamId}`, recordDraft);
      setTeam(res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't update the record.");
    }
  }

  async function deleteTeam() {
    if (!window.confirm(`Remove ${team.name} and its whole roster?`)) return;
    try {
      await api.delete(`/teams/${teamId}`);
      navigate("/teams");
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't remove this team.");
    }
  }

  if (loading) return <p className="page-subtitle">Loading team…</p>;
  if (error && !team) return <div className="error-banner">{error}</div>;
  if (!team) return null;

  return (
    <>
      <div className="bg-layer bg-team" aria-hidden="true" />
      <Link to="/teams" className="back-link">
        ← All teams
      </Link>

      <div className="page-head">
        <div>
          <h1 className="page-title">{team.name}</h1>
          <p className="page-subtitle">
            {team.city || "No city set"}
            {team.conference !== "N/A" ? ` · ${team.conference} Conference` : ""}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          Add player
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card" style={{ marginBottom: 28 }}>
        <p className="section-title" style={{ marginTop: 0 }}>
          Season record
        </p>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="wins">Wins</label>
            <input
              id="wins"
              type="number"
              min="0"
              value={recordDraft.wins}
              onChange={(e) => setRecordDraft({ ...recordDraft, wins: Number(e.target.value) })}
              style={{ width: 90 }}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="losses">Losses</label>
            <input
              id="losses"
              type="number"
              min="0"
              value={recordDraft.losses}
              onChange={(e) => setRecordDraft({ ...recordDraft, losses: Number(e.target.value) })}
              style={{ width: 90 }}
            />
          </div>
          <button className="btn btn-ghost" onClick={saveRecord}>
            Update record
          </button>
        </div>
      </div>

      <p className="section-title">Roster</p>

      {roster.length === 0 ? (
        <div className="empty-state">
          <h3>No players yet</h3>
          <p>Add players to start logging their stats.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="box-score">
            <thead>
              <tr>
                <th>Player</th>
                <th>Pos</th>
                <th className="stat-num">GP</th>
                <th className="stat-num">PPG</th>
                <th className="stat-num">RPG</th>
                <th className="stat-num">APG</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((p) => (
                <tr key={p._id} onClick={() => navigate(`/players/${p._id}`)}>
                  <td>
                    <div className="player-name-cell">
                      <span className="jersey-chip">{p.jerseyNumber ?? "—"}</span>
                      {p.name}
                    </div>
                  </td>
                  <td>{p.position}</td>
                  <td className="stat-num">{p.stats.gamesPlayed}</td>
                  <td className="stat-num">{p.averages.ppg}</td>
                  <td className="stat-num">{p.averages.rpg}</td>
                  <td className="stat-num">{p.averages.apg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button className="btn btn-ghost" style={{ marginTop: 32, borderColor: "var(--loss)", color: "var(--loss)" }} onClick={deleteTeam}>
        Remove team
      </button>

      {showModal && (
        <Modal title={`Add a player to ${team.name}`} onClose={() => setShowModal(false)}>
          <form onSubmit={handleAddPlayer}>
            <div className="field">
              <label htmlFor="pname">Player name</label>
              <input
                id="pname"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus
                required
              />
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="position">Position</label>
                <select
                  id="position"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                >
                  <option value="PG">PG</option>
                  <option value="SG">SG</option>
                  <option value="SF">SF</option>
                  <option value="PF">PF</option>
                  <option value="C">C</option>
                </select>
              </div>
              <div className="field" style={{ width: 100 }}>
                <label htmlFor="jersey">Jersey #</label>
                <input
                  id="jersey"
                  type="number"
                  min="0"
                  max="99"
                  value={form.jerseyNumber}
                  onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="height">Height (inches)</label>
              <input
                id="height"
                type="number"
                min="0"
                value={form.heightInches}
                onChange={(e) => setForm({ ...form, heightInches: e.target.value })}
                placeholder="e.g. 74"
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Add player"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
