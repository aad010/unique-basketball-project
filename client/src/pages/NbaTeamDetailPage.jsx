import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api.js";
import Modal from "../components/Modal.jsx";

function PlayerInfoModal({ player, onClose }) {
  const [bio, setBio] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setBio(null);
    api
      .get(`/scores/players/bio`, { params: { name: player.name } })
      .then((res) => setBio(res.data?.extract ? res.data : null))
      .catch(() => setBio(null))
      .finally(() => setLoading(false));
  }, [player.name]);

  return (
    <Modal title={player.name} onClose={onClose}>
      <div className="team-info-head">
        {player.headshot ? (
          <img src={player.headshot} alt="" className="team-info-logo" />
        ) : null}
        <span className="team-info-badge">{player.position || "—"}</span>
      </div>
      <dl className="team-info-rows">
        {player.height && (
          <div className="team-info-row">
            <dt>Height</dt>
            <dd>{player.height}</dd>
          </div>
        )}
        {player.weight && (
          <div className="team-info-row">
            <dt>Weight</dt>
            <dd>{player.weight}</dd>
          </div>
        )}
        {player.jersey && (
          <div className="team-info-row">
            <dt>Number</dt>
            <dd>#{player.jersey}</dd>
          </div>
        )}
      </dl>
      {loading ? (
        <p className="page-subtitle">Loading bio…</p>
      ) : bio ? (
        <div className="nba-team-bio">
          <p>{bio.extract}</p>
          {bio.wikipediaUrl && (
            <a href={bio.wikipediaUrl} target="_blank" rel="noreferrer">
              Read more on Wikipedia
            </a>
          )}
        </div>
      ) : (
        <p className="page-subtitle">No bio available.</p>
      )}
    </Modal>
  );
}

export default function NbaTeamDetailPage() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roster, setRoster] = useState(null);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scores/teams/${teamId}/profile`)
      .then((res) => setTeam(res.data))
      .catch((err) => setError(err.response?.data?.error || "Couldn't load this team."))
      .finally(() => setLoading(false));
  }, [teamId]);

  useEffect(() => {
    setRosterLoading(true);
    setRoster(null);
    api
      .get(`/scores/teams/${teamId}/roster`)
      .then((res) => setRoster(res.data.players || []))
      .catch(() => setRoster(null))
      .finally(() => setRosterLoading(false));
  }, [teamId]);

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
        <button type="button" className="back-link" onClick={() => navigate(-1)}>
          ← Back
        </button>

        {team && (
          <div className="nba-team-head" style={{ borderColor: team.color || "var(--line)" }}>
            {team.logo && team.isActive !== false && (
              <img src={team.logo} alt="" className="nba-team-head-logo" />
            )}
            <div>
              <h1 className="page-title">{team.displayName}</h1>
            </div>
          </div>
        )}
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading team…</p>
      ) : (
        team && (
          <>
            <dl className="team-info-rows">
              {team.arena && (
                <div className="team-info-row">
                  <dt>Arena</dt>
                  <dd>{team.arena}</dd>
                </div>
              )}
              {team.website && team.isActive !== false && (
                <div className="team-info-row">
                  <dt>Website</dt>
                  <dd>
                    <a href={team.website} target="_blank" rel="noreferrer">
                      {team.website.replace(/^https:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </dd>
                </div>
              )}
            </dl>

            {team.bio?.extract && (
              <div className="nba-team-bio">
                <h2 className="section-title">About</h2>
                <p>{team.bio.extract}</p>
                {team.bio.wikipediaUrl && (
                  <a href={team.bio.wikipediaUrl} target="_blank" rel="noreferrer">
                    Read more on Wikipedia
                  </a>
                )}
              </div>
            )}

            <h2 className="section-title">Current Roster</h2>
            {rosterLoading ? (
              <p className="page-subtitle">Loading roster…</p>
            ) : roster && roster.length > 0 ? (
              <div className="table-scroll">
                <table className="box-score">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Pos</th>
                      <th className="stat-num">Height</th>
                      <th className="stat-num">Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((player) => (
                      <tr key={player.id} onClick={() => setSelectedPlayer(player)}>
                        <td>
                          <div className="player-name-cell">
                            {player.headshot ? (
                              <img src={player.headshot} alt="" className="jersey-chip" />
                            ) : (
                              <span className="jersey-chip">{player.jersey ?? "—"}</span>
                            )}
                            {player.name}
                          </div>
                        </td>
                        <td>{player.position || "—"}</td>
                        <td className="stat-num">{player.height || "—"}</td>
                        <td className="stat-num">{player.weight || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="page-subtitle">Roster unavailable right now.</p>
            )}
          </>
        )
      )}

      {selectedPlayer && (
        <PlayerInfoModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
      )}
    </>
  );
}
