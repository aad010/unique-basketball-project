import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../api.js";
import Modal from "../components/Modal.jsx";

const emptyGame = { points: "", rebounds: "", assists: "", steals: "", blocks: "", turnovers: "" };

export default function PlayerDetailPage() {
  const { playerId } = useParams();
  const navigate = useNavigate();

  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyGame);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/players/${playerId}`);
      setPlayer(res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't load this player.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId]);

  async function handleLogGame(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v === "" ? 0 : Number(v)])
      );
      const res = await api.patch(`/players/${playerId}/stats`, payload);
      setPlayer(res.data);
      setForm(emptyGame);
      setShowModal(false);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't log that game.");
    } finally {
      setSaving(false);
    }
  }

  async function deletePlayer() {
    if (!window.confirm(`Remove ${player.name} from the roster?`)) return;
    try {
      await api.delete(`/players/${playerId}`);
      navigate(`/teams/${player.team._id}`);
    } catch (err) {
      setError(err.response?.data?.error || "Couldn't remove this player.");
    }
  }

  if (loading) return <p className="page-subtitle">Loading player…</p>;
  if (error && !player) return <div className="error-banner">{error}</div>;
  if (!player) return null;

  return (
    <>
      <div className="bg-layer bg-player" aria-hidden="true" />
      <Link to={`/teams/${player.team._id}`} className="back-link">
        ← {player.team.name}
      </Link>

      {error && <div className="error-banner">{error}</div>}

      <div className="page-head">
        <div className="player-head">
          <span className="jersey-chip">{player.jerseyNumber ?? "—"}</span>
          <div>
            <h1 className="player-head-name">{player.name}</h1>
            <p className="player-head-meta">
              {player.position} · {player.team.name}
              {player.heightInches ? ` · ${Math.floor(player.heightInches / 12)}'${player.heightInches % 12}"` : ""}
            </p>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          Log a game
        </button>
      </div>

      <div className="averages-strip">
        <div>
          <span className="avg-value">{player.averages.ppg}</span>
          <span className="avg-label">PPG</span>
        </div>
        <div>
          <span className="avg-value">{player.averages.rpg}</span>
          <span className="avg-label">RPG</span>
        </div>
        <div>
          <span className="avg-value">{player.averages.apg}</span>
          <span className="avg-label">APG</span>
        </div>
        <div>
          <span className="avg-value">{player.averages.spg}</span>
          <span className="avg-label">SPG</span>
        </div>
        <div>
          <span className="avg-value">{player.averages.bpg}</span>
          <span className="avg-label">BPG</span>
        </div>
      </div>

      <p className="section-title" style={{ marginTop: 0 }}>
        Career totals · {player.stats.gamesPlayed} games played
      </p>
      <div className="table-scroll">
        <table className="box-score">
          <thead>
            <tr>
              <th className="stat-num">PTS</th>
              <th className="stat-num">REB</th>
              <th className="stat-num">AST</th>
              <th className="stat-num">STL</th>
              <th className="stat-num">BLK</th>
              <th className="stat-num">TOV</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="stat-num">{player.stats.points}</td>
              <td className="stat-num">{player.stats.rebounds}</td>
              <td className="stat-num">{player.stats.assists}</td>
              <td className="stat-num">{player.stats.steals}</td>
              <td className="stat-num">{player.stats.blocks}</td>
              <td className="stat-num">{player.stats.turnovers}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <button
        className="btn btn-ghost"
        style={{ marginTop: 32, borderColor: "var(--loss)", color: "var(--loss)" }}
        onClick={deletePlayer}
      >
        Remove player
      </button>

      {showModal && (
        <Modal title={`Log a game for ${player.name}`} onClose={() => setShowModal(false)}>
          <form onSubmit={handleLogGame}>
            {Object.keys(emptyGame).map((stat) => (
              <div className="field" key={stat}>
                <label htmlFor={stat}>{stat}</label>
                <input
                  id={stat}
                  type="number"
                  min="0"
                  value={form[stat]}
                  onChange={(e) => setForm({ ...form, [stat]: e.target.value })}
                  placeholder="0"
                  autoFocus={stat === "points"}
                />
              </div>
            ))}
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save game"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
