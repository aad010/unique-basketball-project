import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import { seasonLabelForDate } from "../utils/seasons.js";

export default function InjuryReportPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scores/injuries?season=${seasonLabelForDate(new Date())}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.error || "Couldn't load injury report."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="mini-hero">
        <div className="mini-hero-illustration" aria-hidden="true">
          <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice">
            <line x1="600" y1="0" x2="600" y2="200" stroke="#c7dced" strokeWidth="3" />
            <circle cx="600" cy="100" r="70" stroke="#c7dced" strokeWidth="3" fill="none" />
            <circle cx="120" cy="100" r="46" stroke="#c7dced" strokeWidth="3" fill="none" />
            <circle cx="1080" cy="100" r="46" stroke="#c7dced" strokeWidth="3" fill="none" />
          </svg>
        </div>
        <Link to="/nba" className="back-link">
          ← Back
        </Link>
        <div className="page-head">
          <div>
            <h1 className="page-title">Injury Report</h1>
            <p className="page-subtitle">
              Every team's current injury list, straight from ESPN — the same data our predictions
              use.
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading injury report…</p>
      ) : data.teams.length === 0 ? (
        <div className="empty-state">
          <h3>No injuries reported</h3>
          <p>Every team is at full health right now — enjoy it while it lasts.</p>
        </div>
      ) : (
        <>
          <p className="page-subtitle">
            {data.totalPlayers} player{data.totalPlayers === 1 ? "" : "s"} across {data.teams.length}{" "}
            team{data.teams.length === 1 ? "" : "s"} currently dealing with something.
          </p>
          <div className="injury-report-grid">
            {data.teams.map(({ team, players }) => (
              <Link key={team.id} to={`/nba/teams/${team.id}`} className="injury-team-card">
                <div className="injury-team-card-head">
                  {team.logo && <img src={team.logo} alt="" className="injury-team-card-logo" />}
                  <span className="injury-team-card-name">{team.displayName}</span>
                </div>
                <ul className="injury-player-list">
                  {players.map((p) => (
                    <li key={p.id} className="injury-player-row">
                      <span className="injury-player-name">
                        {p.name}
                        {p.position && <span className="injury-player-pos"> · {p.position}</span>}
                      </span>
                      <span
                        className={`injury-status-badge${
                          p.status === "Out" ? " out" : " day-to-day"
                        }`}
                      >
                        {p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
