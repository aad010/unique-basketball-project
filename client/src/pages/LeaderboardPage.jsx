import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";

const STATS = [
  { key: "points", label: "Points" },
  { key: "rebounds", label: "Rebounds" },
  { key: "assists", label: "Assists" },
  { key: "steals", label: "Steals" },
  { key: "blocks", label: "Blocks" },
];

export default function LeaderboardPage() {
  const [stat, setStat] = useState("points");
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/players/leaderboard?stat=${stat}&limit=10`)
      .then((res) => setPlayers(res.data.players))
      .catch((err) => setError(err.response?.data?.error || "Couldn't load the leaderboard."))
      .finally(() => setLoading(false));
  }, [stat]);

  return (
    <>
      <div className="mini-hero">
        <div className="mini-hero-illustration" aria-hidden="true">
          <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice">
            <g stroke="#c7dced" strokeWidth="3" fill="none">
              <circle cx="120" cy="88" r="34" />
              <path d="M108 118 L100 156 M132 118 L140 156" />
              <g transform="translate(600,100)">
                <path d="M-38,-70 L38,-70 L30,-15 Q30,10 0,10 Q-30,10 -30,-15 Z" />
                <path d="M-38,-62 Q-62,-62 -62,-40 Q-62,-18 -38,-22" />
                <path d="M38,-62 Q62,-62 62,-40 Q62,-18 38,-22" />
                <line x1="0" y1="10" x2="0" y2="35" />
                <rect x="-22" y="35" width="44" height="10" rx="3" />
                <rect x="-32" y="45" width="64" height="10" rx="3" />
              </g>
              <circle cx="1080" cy="88" r="34" />
              <path d="M1068 118 L1060 156 M1092 118 L1100 156" />
            </g>
          </svg>
        </div>
        <div className="page-head">
          <div>
            <h1 className="page-title">Leaderboard</h1>
            <p className="page-subtitle">Career totals, ranked by category.</p>
          </div>
        </div>
      </div>

      <div className="stat-tabs">
        {STATS.map((s) => (
          <button
            key={s.key}
            className={`stat-tab${stat === s.key ? " active" : ""}`}
            onClick={() => setStat(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <p className="page-subtitle">Loading…</p>
      ) : players.length === 0 ? (
        <div className="empty-state">
          <h3>No stats logged yet</h3>
          <p>Log a few games for your players to populate the leaderboard.</p>
        </div>
      ) : (
        <div className="card">
          {players.map((p, i) => (
            <Link to={`/players/${p._id}`} key={p._id} className="leaderboard-row">
              <span className={`leaderboard-rank${i === 0 ? " top" : ""}`}>{i + 1}</span>
              <div>
                <div className="leaderboard-name">{p.name}</div>
                <div className="leaderboard-team">{p.team?.name}</div>
              </div>
              <span className="leaderboard-value">{p.stats[stat]}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
