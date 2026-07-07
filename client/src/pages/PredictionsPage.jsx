import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import PredictModal from "../components/PredictModal.jsx";
import { statusInfo } from "../utils/gameStatus.js";

function formatDateHeading(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function groupByDate(games) {
  const groups = new Map();
  for (const game of games) {
    if (!groups.has(game.date)) groups.set(game.date, []);
    groups.get(game.date).push(game);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function UpcomingGameRow({ game, onPredict }) {
  const tipoff = statusInfo(game).label;

  return (
    <div className="upcoming-game-row">
      <div className="upcoming-game-matchup">
        <span className="upcoming-game-team">
          {game.visitor_team?.logo && game.visitor_team?.isActive !== false && (
            <img src={game.visitor_team.logo} alt="" className="team-logo" />
          )}
          {game.visitor_team?.abbreviation}
        </span>
        <span className="upcoming-game-at">@</span>
        <span className="upcoming-game-team">
          {game.home_team?.logo && game.home_team?.isActive !== false && (
            <img src={game.home_team.logo} alt="" className="team-logo" />
          )}
          {game.home_team?.abbreviation}
        </span>
      </div>
      <span className="upcoming-game-time">{tipoff}</span>
      <button type="button" className="btn btn-primary upcoming-predict-btn" onClick={() => onPredict(game)}>
        Predict
      </button>
    </div>
  );
}

export default function PredictionsPage() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [predictGame, setPredictGame] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get("/scores/games/upcoming", { params: { days: 7 } })
      .then((res) => {
        const upcoming = (res.data.data || []).filter(
          (game) => statusInfo(game).className === "scheduled"
        );
        setGames(upcoming);
      })
      .catch((err) => setError(err.response?.data?.error || "Couldn't load upcoming games."))
      .finally(() => setLoading(false));
  }, []);

  const grouped = groupByDate(games);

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
            <h1 className="page-title">Predictions</h1>
            <p className="page-subtitle">Upcoming games over the next week, with a win-probability breakdown for each.</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading upcoming games…</p>
      ) : grouped.length === 0 ? (
        <div className="empty-state">
          <h3>No upcoming games in the next week</h3>
          <p>Check back closer to the next scheduled games, or browse Scores for past results.</p>
        </div>
      ) : (
        grouped.map(([date, dateGames]) => (
          <section className="upcoming-date-group" key={date}>
            <h2 className="section-title">{formatDateHeading(date)}</h2>
            <div className="upcoming-game-list">
              {dateGames.map((game) => (
                <UpcomingGameRow key={game.id} game={game} onPredict={setPredictGame} />
              ))}
            </div>
          </section>
        ))
      )}

      {predictGame && (
        <PredictModal game={predictGame} onClose={() => setPredictGame(null)} />
      )}
    </>
  );
}
