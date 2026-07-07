import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import { pct } from "../components/PredictModal.jsx";

export default function PredictionAccuracyPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get("/scores/accuracy")
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.error || "Couldn't load accuracy data."))
      .finally(() => setLoading(false));
  }, []);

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
            <h1 className="page-title">Track Record</h1>
            <p className="page-subtitle">
              Every prediction we've made, checked against what actually happened — no cherry-picking.
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="error-banner">{error}</div>
      ) : loading ? (
        <p className="page-subtitle">Loading track record…</p>
      ) : data.totalResolved === 0 ? (
        <div className="empty-state">
          <h3>No resolved predictions yet</h3>
          <p>
            Predictions get logged the moment you check one on a real scheduled game, and show up here
            once that game finishes. {data.totalPending > 0 && `${data.totalPending} still pending.`}
          </p>
        </div>
      ) : (
        <>
          <div className="accuracy-summary">
            <div className="accuracy-stat">
              <span className="accuracy-stat-value">{pct(data.overallAccuracy)}</span>
              <span className="accuracy-stat-label">Overall accuracy</span>
            </div>
            <div className="accuracy-stat">
              <span className="accuracy-stat-value">{data.totalResolved}</span>
              <span className="accuracy-stat-label">Predictions checked</span>
            </div>
            <div className="accuracy-stat">
              <span className="accuracy-stat-value">{data.totalPending}</span>
              <span className="accuracy-stat-label">Awaiting result</span>
            </div>
          </div>

          <h2 className="section-title">Confidence calibration</h2>
          <p className="page-subtitle">
            When we say we're X% confident, are we actually right that often? A well-calibrated model's
            bars should roughly track its labels.
          </p>
          <div className="calibration-list">
            {data.buckets.map((bucket) => (
              <div className="calibration-row" key={bucket.label}>
                <span className="calibration-label">{bucket.label}</span>
                <div className="calibration-bar-track">
                  {bucket.accuracy !== null && (
                    <div className="calibration-bar-fill" style={{ width: pct(bucket.accuracy) }} />
                  )}
                </div>
                <span className="calibration-value">
                  {bucket.accuracy !== null ? `${pct(bucket.accuracy)} (${bucket.count})` : "—"}
                </span>
              </div>
            ))}
          </div>

          <h2 className="section-title">Recent predictions</h2>
          <div className="table-scroll">
            <table className="box-score">
              <thead>
                <tr>
                  <th>Matchup</th>
                  <th>Predicted</th>
                  <th>Actual</th>
                  <th className="stat-num">Result</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((p) => (
                  <tr key={p.gameId}>
                    <td>
                      {p.awayAbbr} @ {p.homeAbbr}
                    </td>
                    <td>{p.predictedWinner === "home" ? p.homeAbbr : p.awayAbbr}</td>
                    <td>{p.actualWinner === "home" ? p.homeAbbr : p.awayAbbr}</td>
                    <td className={`stat-num accuracy-result${p.correct ? " correct" : " incorrect"}`}>
                      {p.correct ? "✓" : "✗"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
