import { useState } from "react";
import { Link } from "react-router-dom";
import OnThisDayWidget from "../components/OnThisDayWidget.jsx";
import Modal from "../components/Modal.jsx";
import { NBA_LINKS } from "../nbaLinks.js";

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

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function HomePage() {
  const [showNbaModal, setShowNbaModal] = useState(false);

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-court-illustration" aria-hidden="true">
          <svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice">
            <line x1="600" y1="0" x2="600" y2="400" stroke="#c7dced" strokeWidth="3" />
            <circle cx="600" cy="200" r="90" stroke="#c7dced" strokeWidth="3" fill="none" />
            <rect x="0" y="120" width="190" height="160" stroke="#c7dced" strokeWidth="3" fill="none" />
            <rect x="1010" y="120" width="190" height="160" stroke="#c7dced" strokeWidth="3" fill="none" />
            <circle cx="190" cy="200" r="70" stroke="#c7dced" strokeWidth="3" fill="none" />
            <circle cx="1010" cy="200" r="70" stroke="#c7dced" strokeWidth="3" fill="none" />
          </svg>
        </div>
        <svg className="hero-ball" viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="21" stroke="var(--accent)" strokeWidth="2.5" />
          <path d="M24 3v42M3 24h42" stroke="var(--accent)" strokeWidth="2" />
          <path
            d="M8 8c6 6 6 26 0 32M40 8c-6 6-6 26 0 32"
            stroke="var(--accent)"
            strokeWidth="2"
            fill="none"
          />
        </svg>
        <h1 className="hero-title">
          Welcome to <span>The Basketball Website</span>
        </h1>
        <p className="hero-subtitle">
          Live NBA scores, schedules, and results, plus a way to find real courts to play on near
          you.
        </p>
        <div className="hero-links">
          <button
            type="button"
            className="hero-link-pill hero-link-pill-btn"
            onClick={() => setShowNbaModal(true)}
          >
            NBA
          </button>
          <Link to="/courts" className="hero-link-pill">
            Courts Near You
          </Link>
        </div>
        <div className="hero-date">{formatDateLabel(todayISO())}</div>
      </section>

      <OnThisDayWidget />

      {showNbaModal && (
        <Modal title="NBA" onClose={() => setShowNbaModal(false)}>
          <div className="nba-modal-links">
            {NBA_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="nba-modal-link"
                onClick={() => setShowNbaModal(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
