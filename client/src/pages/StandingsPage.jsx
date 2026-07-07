import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api.js";
import SeasonPicker from "../components/SeasonPicker.jsx";
import { seasonLabelForDate } from "../utils/seasons.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function StandingsPage() {
  const navigate = useNavigate();
  const [season, setSeason] = useState(seasonLabelForDate(new Date()));
  const [conferences, setConferences] = useState([]);
  const [activeConference, setActiveConference] = useState(0);
  const [activeDivision, setActiveDivision] = useState(-1); // -1 = all divisions
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOffseason, setIsOffseason] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scores/standings?season=${season}`)
      .then((res) => setConferences(res.data.conferences || []))
      .catch((err) => setError(err.response?.data?.error || "Couldn't load standings."))
      .finally(() => setLoading(false));
  }, [season]);

  // Streak only means something for a season that's actually being played
  // right now — check today's games once to know whether the NBA itself is
  // between seasons (this season label being "current" isn't enough on its
  // own, since it stays "current" through the whole summer gap too).
  useEffect(() => {
    api
      .get(`/scores/games?date=${todayISO()}`)
      .then((res) => setIsOffseason(!!res.data.offseason))
      .catch(() => {});
  }, []);

  const seasonInProgress = season === seasonLabelForDate(new Date()) && !isOffseason;

  const conference = conferences[activeConference];
  // "All Divisions" flattens every division into one conference-wide, ranked
  // list rather than showing separate Atlantic/Central/Southeast tables.
  const teamsToShow =
    activeDivision === -1
      ? conference?.divisions
          .flatMap((d) => d.teams)
          .sort((a, b) => parseFloat(b.winPercent || 0) - parseFloat(a.winPercent || 0))
      : conference?.divisions[activeDivision]?.teams;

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
            <h1 className="page-title">Standings</h1>
            <p className="page-subtitle">{season} season, by conference and division.</p>
          </div>
          <SeasonPicker
            onPick={(s) => setSeason(s)}
            triggerLabel={`${season} season`}
          />
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading standings…</p>
      ) : conferences.length === 0 ? (
        <div className="empty-state">
          <h3>No standings available</h3>
          <p>Try a different season.</p>
        </div>
      ) : (
        <>
          <div className="standings-filters">
            <div className="field">
              <label htmlFor="conference">Conference</label>
              <select
                id="conference"
                value={activeConference}
                onChange={(e) => {
                  setActiveConference(Number(e.target.value));
                  setActiveDivision(-1);
                }}
              >
                {conferences.map((c, i) => (
                  <option key={c.name} value={i}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="division">Division</label>
              <select
                id="division"
                value={activeDivision}
                onChange={(e) => setActiveDivision(Number(e.target.value))}
              >
                <option value={-1}>All Divisions</option>
                {conference?.divisions.map((d, i) => (
                  <option key={d.name} value={i}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {teamsToShow && (
            <div className="table-scroll">
              <table className="box-score">
                <thead>
                  <tr>
                    <th>Team</th>
                    <th className="stat-num">W</th>
                    <th className="stat-num">L</th>
                    <th className="stat-num">PCT</th>
                    <th className="stat-num">GB</th>
                    {seasonInProgress && <th className="stat-num">Streak</th>}
                  </tr>
                </thead>
                <tbody>
                  {teamsToShow.map((team, i) => (
                    <tr key={team.id} onClick={() => navigate(`/nba/teams/${team.id}`)}>
                      <td>
                        <div className="player-name-cell">
                          <span className="standings-rank">{i + 1}.</span>
                          {team.logo && team.isActive !== false && (
                            <img src={team.logo} alt="" className="team-logo" />
                          )}
                          {team.displayName}
                        </div>
                      </td>
                      <td className="stat-num">{team.wins ?? "–"}</td>
                      <td className="stat-num">{team.losses ?? "–"}</td>
                      <td className="stat-num">{team.winPercent ?? "–"}</td>
                      <td className="stat-num">{team.gamesBehind ?? "–"}</td>
                      {seasonInProgress && <td className="stat-num">{team.streak ?? "–"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
