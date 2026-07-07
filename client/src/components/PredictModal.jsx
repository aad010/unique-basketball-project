import { useEffect, useState } from "react";
import api from "../api.js";
import Modal from "./Modal.jsx";
import { seasonLabelForDate } from "../utils/seasons.js";

export function pct(value) {
  return `${Math.round((value ?? 0) * 100)}%`;
}

// Shared by NbaScoresPage.jsx (inline "Predict Winner" on a game card),
// PredictionsPage.jsx (dedicated upcoming-games hub), and
// FantasyMatchupPage.jsx (any team/season vs any other) — all just need a
// `game` object shaped like the backend's /games response
// ({ id, date, home_team: { id, abbreviation }, visitor_team: { ... } }).
// homeSeason/awaySeason are optional overrides for cross-era matchups —
// when omitted, both default to the season implied by `game.date` (a real
// scheduled game only ever has one season).
export default function PredictModal({ game, homeSeason, awaySeason, onClose }) {
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    setPrediction(null);
    const dateSeason = seasonLabelForDate(new Date(game.date + "T00:00:00Z"));
    api
      .get("/scores/predict", {
        params: {
          home: game.home_team.id,
          away: game.visitor_team.id,
          homeSeason: homeSeason || dateSeason,
          awaySeason: awaySeason || dateSeason,
          // Only used server-side to log real predictions for the accuracy
          // tracker — gameId is the real numeric ESPN id for an actual
          // scheduled game, or the Fantasy Matchup page's synthetic
          // "id-vs-id" string, which the backend recognizes and skips.
          gameId: game.id,
          date: game.date,
          homeAbbr: game.home_team.abbreviation,
          awayAbbr: game.visitor_team.abbreviation,
        },
      })
      .then((res) => setPrediction(res.data))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
    // Re-fetch when the matchup itself changes (game identity, or either
    // side's season for the Fantasy Matchup case) — not on a parent page's
    // own unrelated polling/refresh of its games list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, homeSeason, awaySeason]);

  const homeFavored = prediction?.predictedWinner === "home";

  return (
    <Modal title="Who wins?" onClose={onClose}>
      {loading ? (
        <p className="page-subtitle">Crunching the numbers…</p>
      ) : failed || !prediction ? (
        <p className="page-subtitle">Couldn't generate a prediction right now.</p>
      ) : (
        <>
          <div className="predict-matchup">
            <div className={`predict-team${homeFavored ? "" : " favored"}`}>
              <span className="predict-team-abbr">{game.visitor_team.abbreviation}</span>
              <span className="predict-team-pct">{pct(prediction.awayWinProbability)}</span>
            </div>
            <span className="predict-vs">@</span>
            <div className={`predict-team${homeFavored ? " favored" : ""}`}>
              <span className="predict-team-abbr">{game.home_team.abbreviation}</span>
              <span className="predict-team-pct">{pct(prediction.homeWinProbability)}</span>
            </div>
          </div>
          <p className="predict-summary">
            <strong>{homeFavored ? game.home_team.abbreviation : game.visitor_team.abbreviation}</strong>{" "}
            favored to win.
          </p>
          <dl className="team-info-rows predict-factors">
            <div className="team-info-row">
              <dt>Season record</dt>
              <dd>
                {pct(prediction.factors.away.winPercent)} vs {pct(prediction.factors.home.winPercent)}
              </dd>
            </div>
            <div className="team-info-row">
              <dt>Last 10 games</dt>
              <dd>
                {pct(prediction.factors.away.recentForm)} vs {pct(prediction.factors.home.recentForm)}
              </dd>
            </div>
            <div className="team-info-row">
              <dt>Roster strength</dt>
              <dd>
                {pct(prediction.factors.away.roster)} vs {pct(prediction.factors.home.roster)}
              </dd>
            </div>
            <div className="team-info-row">
              <dt>Coach record</dt>
              <dd>
                {pct(prediction.factors.away.coachWinPercent)} vs {pct(prediction.factors.home.coachWinPercent)}
              </dd>
            </div>
          </dl>
          <p className="predict-disclaimer">
            A transparent estimate from public season stats — not betting advice.
          </p>
        </>
      )}
    </Modal>
  );
}
