import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import { seasonLabelForDate } from "../utils/seasons.js";

export default function NbaTeamsPage() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scores/standings?season=${seasonLabelForDate(new Date())}`)
      .then((res) => {
        const all = (res.data.conferences || [])
          .flatMap((c) => c.divisions)
          .flatMap((d) => d.teams)
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setTeams(all);
      })
      .catch((err) => setError(err.response?.data?.error || "Couldn't load teams."))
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
        <div className="page-head">
          <div>
            <h1 className="page-title">NBA Teams</h1>
            <p className="page-subtitle">All 30 teams — pick one to learn more.</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading teams…</p>
      ) : (
        <div className="card-grid">
          {teams.map((team) => (
            <Link key={team.id} to={`/nba/teams/${team.id}`} className="nba-team-card">
              {team.logo && team.isActive !== false && (
                <img src={team.logo} alt="" className="nba-team-card-logo" />
              )}
              <span className="nba-team-card-name">{team.displayName}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
