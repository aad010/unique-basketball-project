import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import Modal from "../components/Modal.jsx";
import SeasonPicker from "../components/SeasonPicker.jsx";
import PredictModal from "../components/PredictModal.jsx";
import { seasonLabelForDate } from "../utils/seasons.js";
import { statusInfo } from "../utils/gameStatus.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function shiftDate(iso, days) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDateLabel(iso) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatFullDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function TeamButton({ team, onSelectTeam }) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <button
      type="button"
      className="matchup-team"
      onClick={() => onSelectTeam(team)}
      onContextMenu={(e) => {
        e.preventDefault();
        onSelectTeam(team);
      }}
    >
      {team?.logo && team?.isActive !== false && !logoFailed && (
        <img
          src={team.logo}
          alt=""
          className="team-logo"
          onError={() => setLogoFailed(true)}
        />
      )}
      <span>{team?.abbreviation}</span>
    </button>
  );
}

function GameCard({ game, onSelectTeam, onPredict }) {
  const info = statusInfo(game);
  const homeWon = info.label === "Final" && game.home_team_score > game.visitor_team_score;
  const awayWon = info.label === "Final" && game.visitor_team_score > game.home_team_score;

  return (
    <div className="game-card">
      <span className={`game-status ${info.className}`}>{info.label}</span>
      <div className={`matchup-row${awayWon ? " winner" : ""}`}>
        <TeamButton team={game.visitor_team} onSelectTeam={onSelectTeam} />
        <span className="matchup-score">{game.visitor_team_score ?? "–"}</span>
      </div>
      <div className={`matchup-row${homeWon ? " winner" : ""}`}>
        <TeamButton team={game.home_team} onSelectTeam={onSelectTeam} />
        <span className="matchup-score">{game.home_team_score ?? "–"}</span>
      </div>
      {info.className === "scheduled" && (
        <button type="button" className="game-predict-btn" onClick={() => onPredict(game)}>
          Predict winner
        </button>
      )}
    </div>
  );
}

function TeamInfoModal({ team, onClose }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setDetails(null);
    api
      .get(`/scores/teams/${team.id}`)
      .then((res) => setDetails(res.data))
      .catch(() => setDetails(null))
      .finally(() => setLoading(false));
  }, [team.id]);

  return (
    <Modal title={details?.displayName || team.abbreviation} onClose={onClose}>
      {loading ? (
        <p className="page-subtitle">Loading team info…</p>
      ) : details ? (
        <>
          <div className="team-info-head">
            {details.logo && details.isActive !== false && (
              <img src={details.logo} alt="" className="team-info-logo" />
            )}
            <span className="team-info-badge">{details.abbreviation}</span>
          </div>
          <dl className="team-info-rows">
            {details.standing && (
              <div className="team-info-row">
                <dt>Standing</dt>
                <dd>{details.standing}</dd>
              </div>
            )}
            {details.record && (
              <div className="team-info-row">
                <dt>Record</dt>
                <dd>{details.record}</dd>
              </div>
            )}
            {details.arena && (
              <div className="team-info-row">
                <dt>Arena</dt>
                <dd>{details.arena}</dd>
              </div>
            )}
          </dl>
          <Link to={`/nba/teams/${team.id}`} className="team-info-learn-more" onClick={onClose}>
            Learn more about the {details.displayName} →
          </Link>
        </>
      ) : (
        <p className="page-subtitle">Couldn't load team info.</p>
      )}
    </Modal>
  );
}

export default function NbaScoresPage() {
  const [date, setDate] = useState(todayISO());
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsSetup, setNeedsSetup] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [predictGame, setPredictGame] = useState(null);
  const [offseason, setOffseason] = useState(null);
  const [seasonJumping, setSeasonJumping] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    setNeedsSetup(false);
    setOffseason(null);
    api
      .get(`/scores/games?date=${date}`)
      .then((res) => {
        setGames(res.data.data || []);
        if (res.data.offseason) setOffseason(res.data);
      })
      .catch((err) => {
        if (err.response?.status === 503) {
          setNeedsSetup(true);
        } else {
          setError(err.response?.data?.error || "Couldn't load today's games.");
        }
      })
      .finally(() => setLoading(false));
  }, [date]);

  // setInterval polling is the useEffect equivalent — Angular's RxJS
  // interval()+switchMap does the same thing with an Observable instead.
  // Only polls while viewing today's date, and stops once every game is
  // final so an idle tab left open overnight doesn't keep hitting the API.
  const gamesRef = useRef(games);
  gamesRef.current = games;

  useEffect(() => {
    if (date !== todayISO()) return;

    const interval = setInterval(() => {
      const current = gamesRef.current;
      const allFinal = current.length > 0 && current.every((g) => statusInfo(g).className === "final");
      if (allFinal) return;

      api
        .get(`/scores/games?date=${date}`)
        .then((res) => {
          setGames(res.data.data || []);
          if (res.data.offseason) setOffseason(res.data);
        })
        .catch(() => {});
    }, 30000);

    return () => clearInterval(interval);
  }, [date]);

  function handleSeasonPick(season) {
    if (!season) return;
    setSeasonJumping(true);
    api
      .get(`/scores/season-start/${season}`)
      .then((res) => {
        if (res.data.startDate) setDate(res.data.startDate.slice(0, 10));
      })
      .finally(() => setSeasonJumping(false));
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
        <Link to="/" className="back-link">
          ← Back
        </Link>
        <div className="page-head">
          <div>
            <h1 className="page-title">Scores</h1>
            <p className="page-subtitle">Live NBA scores, schedules, and results.</p>
          </div>
        </div>
      </div>

      <section className="scores-section">
        <h2 className="scores-section-title">
          Live Scores
          <span className="games-season-badge">
            {seasonLabelForDate(new Date(date + "T00:00:00Z"))} season
          </span>
        </h2>

        <div className="games-date-nav">
          <div className="games-date-pager">
            <button className="btn btn-ghost" onClick={() => setDate((d) => shiftDate(d, -1))}>
              ← Prev day
            </button>
            <button
              className="btn btn-ghost"
              disabled={date >= todayISO()}
              onClick={() => setDate((d) => (d >= todayISO() ? d : shiftDate(d, 1)))}
            >
              Next day →
            </button>
          </div>
          <div className="games-date-current">
            <span className="games-date-label">{formatDateLabel(date)}</span>
            {date !== todayISO() && (
              <button className="btn btn-ghost" onClick={() => setDate(todayISO())}>
                Today
              </button>
            )}
          </div>
          <label className="date-picker" htmlFor="select-date">
            <input
              id="select-date"
              type="date"
              className="date-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Select date"
              max={todayISO()}
            />
          </label>
          <SeasonPicker disabled={seasonJumping} onPick={handleSeasonPick} />
        </div>

        {needsSetup ? (
          <div className="setup-note">
            Live scores need the local NBA data service running. In{" "}
            <code>nba-service/</code>, install requirements and run{" "}
            <code>python app.py</code> (see the README for setup steps).
          </div>
        ) : error ? (
          <div className="error-banner">{error}</div>
        ) : loading ? (
          <p className="page-subtitle">Loading games…</p>
        ) : offseason?.preseason ? (
          (() => {
            const alreadyStarted = offseason.nextSeason?.startDate?.slice(0, 10) < todayISO();
            return (
              <div className="offseason-note">
                <h3>Season {alreadyStarted ? "hadn't" : "hasn't"} tipped off yet</h3>
                <p>
                  The {offseason.nextSeason?.displayName || offseason.currentSeason} season{" "}
                  {alreadyStarted ? "began" : "begins"}{" "}
                  {offseason.nextSeason?.startDate && formatFullDate(offseason.nextSeason.startDate)}.
                </p>
              </div>
            );
          })()
        ) : offseason ? (
          <div className="offseason-note">
            <h3>Off-season</h3>
            <p>
              The {offseason.currentSeason} season{" "}
              {date < todayISO() ? "had wrapped up" : "has wrapped up"}.
              {offseason.nextSeason?.startDate && (
                <>
                  {" "}
                  The {offseason.nextSeason.displayName} season{" "}
                  {offseason.nextSeason.startDate.slice(0, 10) < todayISO() ? "began" : "begins"}{" "}
                  {formatFullDate(offseason.nextSeason.startDate)}.
                </>
              )}
            </p>
          </div>
        ) : games.length === 0 ? (
          <div className="empty-state">
            <h3>No games this day</h3>
            <p>Try a different date.</p>
          </div>
        ) : (
          <div className="games-grid">
            {games.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onSelectTeam={setSelectedTeam}
                onPredict={setPredictGame}
              />
            ))}
          </div>
        )}
      </section>

      {selectedTeam && (
        <TeamInfoModal team={selectedTeam} onClose={() => setSelectedTeam(null)} />
      )}

      {predictGame && (
        <PredictModal game={predictGame} onClose={() => setPredictGame(null)} />
      )}
    </>
  );
}
