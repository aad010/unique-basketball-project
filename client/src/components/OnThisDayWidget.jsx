import { useEffect, useState } from "react";
import api from "../api.js";

function todayMonthDay() {
  const now = new Date();
  return { month: now.getMonth() + 1, day: now.getDate() };
}

export default function OnThisDayWidget() {
  const [games, setGames] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const { month, day } = todayMonthDay();
    api
      .get(`/scores/on-this-day?month=${month}&day=${day}`)
      .then((res) => setGames(res.data.games))
      .catch(() => setError("Couldn't load NBA history for today."));
  }, []);

  return (
    <section className="on-this-day">
      <h2 className="on-this-day-title">On This Day in NBA History</h2>

      {error ? (
        <p className="page-subtitle">{error}</p>
      ) : games === null ? (
        <p className="page-subtitle">Digging through the archives…</p>
      ) : games.length === 0 ? (
        <p className="page-subtitle">
          No NBA games were played on this date in league history — the season runs
          October through June, so this is probably an off-season day.
        </p>
      ) : (
        <div className="on-this-day-list">
          {games.map((g) => (
            <div
              className="on-this-day-row"
              key={`${g.year}-${g.home_team.abbreviation}-${g.visitor_team.abbreviation}`}
            >
              <span className="on-this-day-year">{g.year}</span>
              <span className="on-this-day-matchup">
                {g.visitor_team.displayName} {g.visitor_team.score} @ {g.home_team.displayName}{" "}
                {g.home_team.score}
              </span>
              {g.seasonType === "playoffs" && (
                <span className="on-this-day-badge">Playoffs</span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
