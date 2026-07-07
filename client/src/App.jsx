import { Routes, Route, Link, NavLink } from "react-router-dom";
import HomePage from "./pages/HomePage.jsx";
import NbaScoresPage from "./pages/NbaScoresPage.jsx";
import TeamsPage from "./pages/TeamsPage.jsx";
import TeamDetailPage from "./pages/TeamDetailPage.jsx";
import PlayerDetailPage from "./pages/PlayerDetailPage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import StandingsPage from "./pages/StandingsPage.jsx";
import NbaTeamsPage from "./pages/NbaTeamsPage.jsx";
import NbaTeamDetailPage from "./pages/NbaTeamDetailPage.jsx";
import CourtsPage from "./pages/CourtsPage.jsx";
import PredictionsPage from "./pages/PredictionsPage.jsx";
import FantasyMatchupPage from "./pages/FantasyMatchupPage.jsx";
import PredictionAccuracyPage from "./pages/PredictionAccuracyPage.jsx";
import InjuryReportPage from "./pages/InjuryReportPage.jsx";
import NavDropdown from "./components/NavDropdown.jsx";
import MobileNav from "./components/MobileNav.jsx";
import { NBA_LINKS } from "./nbaLinks.js";

export default function App() {
  return (
    <>
      <header className="scoreboard-bar">
        <Link to="/" className="brand">
          <span className="brand-mark">TBW</span>
          <span className="brand-name">
            The Basketball<span> Website</span>
          </span>
        </Link>
        <nav className="scoreboard-nav">
          <NavDropdown label="NBA" to="/nba" end items={NBA_LINKS} />
          <NavLink to="/courts" className={({ isActive }) => (isActive ? "active" : undefined)}>
            Courts Near You
          </NavLink>
        </nav>
        <MobileNav />
      </header>

      <main className="app-shell">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/nba" element={<NbaScoresPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/:teamId" element={<TeamDetailPage />} />
          <Route path="/players/:playerId" element={<PlayerDetailPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/standings" element={<StandingsPage />} />
          <Route path="/nba/teams" element={<NbaTeamsPage />} />
          <Route path="/nba/teams/:teamId" element={<NbaTeamDetailPage />} />
          <Route path="/nba/predictions" element={<PredictionsPage />} />
          <Route path="/nba/fantasy-matchup" element={<FantasyMatchupPage />} />
          <Route path="/nba/track-record" element={<PredictionAccuracyPage />} />
          <Route path="/nba/injury-report" element={<InjuryReportPage />} />
          <Route path="/courts" element={<CourtsPage />} />
        </Routes>
      </main>
    </>
  );
}
