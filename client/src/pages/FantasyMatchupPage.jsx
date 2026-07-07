import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import PredictModal from "../components/PredictModal.jsx";
import { seasonLabelForDate, allSeasons } from "../utils/seasons.js";

const SEASONS = allSeasons();

function TeamSeasonPicker({ label, teams, teamId, onTeamChange, season, onSeasonChange }) {
  return (
    <div className="fantasy-picker">
      <h3 className="fantasy-picker-label">{label}</h3>
      <div className="field">
        <label htmlFor={`${label}-team`}>Team</label>
        <select id={`${label}-team`} value={teamId} onChange={(e) => onTeamChange(e.target.value)}>
          <option value="">Choose a team…</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.displayName}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${label}-season`}>Season</label>
        <select id={`${label}-season`} value={season} onChange={(e) => onSeasonChange(e.target.value)}>
          {SEASONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function FantasyMatchupPage() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentSeason = seasonLabelForDate(new Date());
  const [homeTeamId, setHomeTeamId] = useState("");
  const [homeSeason, setHomeSeason] = useState(currentSeason);
  const [awayTeamId, setAwayTeamId] = useState("");
  const [awaySeason, setAwaySeason] = useState(currentSeason);
  const [matchup, setMatchup] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scores/standings?season=${currentSeason}`)
      .then((res) => {
        const all = (res.data.conferences || [])
          .flatMap((c) => c.divisions)
          .flatMap((d) => d.teams)
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setTeams(all);
      })
      .catch((err) => setError(err.response?.data?.error || "Couldn't load teams."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function simulate() {
    if (!homeTeamId || !awayTeamId) return;
    const homeTeam = teams.find((t) => t.id === homeTeamId);
    const awayTeam = teams.find((t) => t.id === awayTeamId);
    setMatchup({
      // Synthetic "game" shaped like a real one, for PredictModal to reuse —
      // homeSeason/awaySeason (passed separately below) are what actually
      // drive the prediction; this date is just a harmless fallback.
      id: `${homeTeamId}-${homeSeason}-vs-${awayTeamId}-${awaySeason}`,
      date: new Date().toISOString().slice(0, 10),
      home_team: { id: homeTeamId, abbreviation: homeTeam?.abbreviation },
      visitor_team: { id: awayTeamId, abbreviation: awayTeam?.abbreviation },
    });
  }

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
            <h1 className="page-title">Fantasy Matchup</h1>
            <p className="page-subtitle">Any team, any season, head to head — even across eras.</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading teams…</p>
      ) : (
        <>
          <div className="fantasy-pickers">
            <TeamSeasonPicker
              label="Home"
              teams={teams}
              teamId={homeTeamId}
              onTeamChange={setHomeTeamId}
              season={homeSeason}
              onSeasonChange={setHomeSeason}
            />
            <span className="fantasy-vs">VS</span>
            <TeamSeasonPicker
              label="Away"
              teams={teams}
              teamId={awayTeamId}
              onTeamChange={setAwayTeamId}
              season={awaySeason}
              onSeasonChange={setAwaySeason}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary fantasy-simulate-btn"
            disabled={!homeTeamId || !awayTeamId}
            onClick={simulate}
          >
            Simulate Matchup
          </button>
        </>
      )}

      {matchup && (
        <PredictModal
          game={matchup}
          homeSeason={homeSeason}
          awaySeason={awaySeason}
          onClose={() => setMatchup(null)}
        />
      )}
    </>
  );
}
