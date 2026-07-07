import { Link } from "react-router-dom";

export default function TeamCard({ team }) {
  return (
    <Link to={`/teams/${team._id}`} className="team-card">
      <div className="team-card-body">
        <p className="team-card-name">{team.name}</p>
        <p className="team-card-city">
          {team.city || "No city set"}
          {team.conference && team.conference !== "N/A" ? ` · ${team.conference}` : ""}
        </p>
        <div className="team-card-record">
          <span className="record-digits">
            {team.wins}-{team.losses}
          </span>
          <span className="record-label">record</span>
        </div>
      </div>
      <div className="team-card-footer" />
    </Link>
  );
}
