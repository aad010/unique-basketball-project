import { useCallback, useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import api from "../api.js";

const courtIcon = L.divIcon({
  className: "court-marker-icon",
  html: `<svg width="26" height="34" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
    <path d="M14 0C6.3 0 0 6.3 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.3 21.7 0 14 0z" fill="#c2660c"/>
    <circle cx="14" cy="14" r="6" fill="#fff"/>
  </svg>`,
  iconSize: [26, 34],
  iconAnchor: [13, 34],
  popupAnchor: [0, -30],
});

const youIcon = L.divIcon({
  className: "you-marker-icon",
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#2f6fed;border:3px solid #fff;box-shadow:0 0 0 2px #2f6fed;"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function formatDistance(meters) {
  const miles = meters / 1609.34;
  if (miles < 0.1) return `${Math.round(meters * 3.281)} ft`;
  return `${miles.toFixed(1)} mi`;
}

function CourtListItem({ court }) {
  const [address, setAddress] = useState(court.address);
  const [loadingAddress, setLoadingAddress] = useState(false);

  function loadAddress() {
    if (address || loadingAddress) return;
    setLoadingAddress(true);
    api
      .get("/courts/reverse", { params: { lat: court.lat, lng: court.lng } })
      .then((res) => setAddress(res.data.address || "Address unavailable"))
      .catch(() => setAddress("Address unavailable"))
      .finally(() => setLoadingAddress(false));
  }

  return (
    <div className="court-list-item" onClick={loadAddress}>
      <div>
        <div className="court-list-name">{court.name}</div>
        <div className="court-list-meta">
          {court.surface || "Surface unknown"}
          {court.access === "private" ? " · Private" : ""}
        </div>
        <div className="court-list-address">
          {address ? address : loadingAddress ? "Loading address…" : "Tap for address"}
        </div>
      </div>
      <span className="court-list-distance">{formatDistance(court.distance)}</span>
    </div>
  );
}

export default function CourtsPage() {
  const [status, setStatus] = useState("idle"); // idle | locating | unsupported | denied | error | searching | searchError | ready
  const [location, setLocation] = useState(null);
  const [placeName, setPlaceName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [courts, setCourts] = useState([]);
  const [loadingCourts, setLoadingCourts] = useState(false);
  const [courtsError, setCourtsError] = useState("");

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    // Only calling getCurrentPosition here (in response to the button click)
    // means the browser's native "allow location access?" prompt only shows
    // up when the user actually asks for it, not the moment the page loads.
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlaceName("");
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus("ready");
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }, []);

  // Debounced autocomplete — refetch suggestions 300ms after the user stops
  // typing, rather than on every keystroke.
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get("/courts/suggest", { params: { q: searchQuery.trim() } })
        .then((res) => setSuggestions(res.data.results || []))
        .catch(() => setSuggestions([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  function pickSuggestion(s) {
    setPlaceName(s.displayName);
    setSearchQuery(s.displayName);
    setLocation({ lat: s.lat, lng: s.lng });
    setStatus("ready");
    setSuggestions([]);
    setShowSuggestions(false);
  }

  function handleSearch(e) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setShowSuggestions(false);
    if (suggestions.length > 0) {
      pickSuggestion(suggestions[0]);
      return;
    }
    setStatus("searching");
    api
      .get("/courts/suggest", { params: { q: searchQuery.trim() } })
      .then((res) => {
        if (res.data.results?.length > 0) {
          pickSuggestion(res.data.results[0]);
        } else {
          setStatus("searchError");
        }
      })
      .catch(() => setStatus("searchError"));
  }

  useEffect(() => {
    if (!location) return;
    setLoadingCourts(true);
    setCourtsError("");
    api
      .get("/courts/nearby", { params: { lat: location.lat, lng: location.lng, radius: 8000 } })
      .then((res) => setCourts(res.data.courts || []))
      .catch((err) => setCourtsError(err.response?.data?.error || "Couldn't load nearby courts."))
      .finally(() => setLoadingCourts(false));
  }, [location]);

  return (
    <>
      <div className="mini-hero">
        <div className="mini-hero-illustration" aria-hidden="true">
          <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice">
            <g stroke="#c7dced" strokeWidth="3" fill="none">
              <circle cx="120" cy="100" r="34" />
              <circle cx="120" cy="100" r="10" />
              <circle cx="1080" cy="100" r="34" />
              <circle cx="1080" cy="100" r="10" />
              <path d="M600 20 C548 20 510 58 510 108 C510 172 600 230 600 230 C600 230 690 172 690 108 C690 58 652 20 600 20 Z" />
              <circle cx="600" cy="105" r="24" />
            </g>
          </svg>
        </div>
        <div className="page-head">
          <div>
            <h1 className="page-title">Courts Near You</h1>
            <p className="page-subtitle">Real basketball courts around your location, from OpenStreetMap.</p>
          </div>
        </div>
      </div>

      <div className="courts-controls">
        <form className="courts-search-form" onSubmit={handleSearch}>
          <div className="courts-search-input-wrap">
            <input
              type="text"
              placeholder="Search a city or address…"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              aria-label="Search a location"
              autoComplete="off"
            />
            {showSuggestions && suggestions.length > 0 && (
              <div className="courts-suggestions">
                {suggestions.map((s, i) => (
                  <button
                    type="button"
                    key={`${s.lat},${s.lng},${i}`}
                    className="courts-suggestion"
                    onMouseDown={() => pickSuggestion(s)}
                  >
                    {s.displayName}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="submit" className="btn btn-ghost" disabled={status === "searching"}>
            {status === "searching" ? "Searching…" : "Search"}
          </button>
        </form>
        <div className="courts-controls-divider">
          <span>or</span>
        </div>
        <button
          type="button"
          className="btn btn-primary courts-locate-btn"
          onClick={locate}
          disabled={status === "locating"}
        >
          {status === "locating" ? "Locating…" : "Find Courts Near You"}
        </button>
      </div>

      {status === "ready" && placeName && (
        <p className="page-subtitle courts-place-name">Showing courts near {placeName}</p>
      )}

      {status === "idle" && (
        <div className="empty-state">
          <h3>Find a court</h3>
          <p>Search a location above, or use your current location to get started.</p>
        </div>
      )}

      {status === "unsupported" && (
        <div className="empty-state">
          <h3>Location isn't supported</h3>
          <p>Your browser doesn't support geolocation — try searching a location instead.</p>
        </div>
      )}

      {status === "denied" && (
        <div className="empty-state">
          <h3>Location access denied</h3>
          <p>
            Once you deny location access, your browser won't ask again — clicking the button
            won't bring the prompt back. To retry, click the padlock/site info icon next to the
            page's address, allow Location, then reload. Or just search a location instead.
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="empty-state">
          <h3>Couldn't get your location</h3>
          <p>Something went wrong finding where you are. Try again, or search a location instead.</p>
        </div>
      )}

      {status === "searchError" && (
        <div className="empty-state">
          <h3>Couldn't find that place</h3>
          <p>Try a different city or address.</p>
        </div>
      )}

      {status === "ready" && location && (
        <div className="courts-layout">
          <div className="courts-map">
            <MapContainer
              center={[location.lat, location.lng]}
              zoom={13}
              style={{ height: "480px", borderRadius: "12px" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[location.lat, location.lng]} icon={youIcon}>
                <Popup>You are here</Popup>
              </Marker>
              {courts.map((c) => (
                <Marker key={c.id} position={[c.lat, c.lng]} icon={courtIcon}>
                  <Popup>
                    <strong>{c.name}</strong>
                    {c.surface && <div>Surface: {c.surface}</div>}
                    {c.access === "private" && <div>Private access</div>}
                    {c.address && <div>{c.address}</div>}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          <div className="courts-list">
            {loadingCourts ? (
              <p className="page-subtitle">Looking for courts…</p>
            ) : courtsError ? (
              <div className="error-banner">{courtsError}</div>
            ) : courts.length === 0 ? (
              <div className="empty-state">
                <h3>No courts found nearby</h3>
                <p>Try again from a different location.</p>
              </div>
            ) : (
              courts.map((c) => <CourtListItem key={c.id} court={c} />)
            )}
          </div>
        </div>
      )}
    </>
  );
}
