const express = require("express");
const router = express.Router();

// The main instance (overpass-api.de) is a shared free resource that
// regularly returns 504s under load. These mirrors serve the same OSM data
// from separate servers, so a timeout on one doesn't have to fail the
// request — see fetchOverpass below.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];
const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const PHOTON_URL = "https://photon.komoot.io/api/";
// Overpass and Nominatim are OpenStreetMap services that require an
// identifiable User-Agent per their usage policy.
const OSM_HEADERS = { "User-Agent": "TheBasketballProject/1.0 (personal project)" };
// Court/address lookups don't change — cache a rounded coordinate bucket for
// an hour so panning/reloading the map doesn't re-hit these services.
const CACHE_TTL_MS = 60 * 60 * 1000;
const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.data;
}

function setCached(key, data) {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Most OSM basketball courts aren't tagged with a street address at all
// (only ~1-2% are, in practice) — build one from addr:* tags when present,
// null otherwise, so the client can fall back to on-demand reverse geocoding.
function buildAddressFromTags(tags) {
  if (!tags) return null;
  const parts = [];
  if (tags["addr:housenumber"] && tags["addr:street"]) {
    parts.push(`${tags["addr:housenumber"]} ${tags["addr:street"]}`);
  } else if (tags["addr:street"]) {
    parts.push(tags["addr:street"]);
  }
  if (tags["addr:city"]) parts.push(tags["addr:city"]);
  if (tags["addr:state"]) parts.push(tags["addr:state"]);
  return parts.length ? parts.join(", ") : null;
}

function formatPhotonResult(props) {
  const parts = [];
  if (props.name) parts.push(props.name);
  if (props.state && props.state !== props.name) parts.push(props.state);
  if (props.country) parts.push(props.country);
  return parts.join(", ");
}

// Tries each Overpass mirror in turn, returning the first one that answers
// successfully. Only moves on to the next mirror on a failed response or a
// network error — not on a slow-but-eventually-successful one.
async function fetchOverpass(query) {
  let lastError;
  for (const url of OVERPASS_URLS) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        // Overpass returns 406 without an explicit Accept header.
        headers: { "Content-Type": "text/plain", Accept: "*/*", ...OSM_HEADERS },
        body: query,
      });
      if (!resp.ok) {
        lastError = new Error(`Overpass request failed (${resp.status})`);
        continue;
      }
      return await resp.json();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

// GET /api/courts/nearby?lat=&lng=&radius=  (radius in meters, defaults to 8000, capped at 20000)
router.get("/nearby", async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radius = Math.min(parseInt(req.query.radius, 10) || 8000, 20000);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: "lat and lng query params are required" });
  }

  // Round to ~1km buckets so nearby requests share a cache entry.
  const cacheKey = `nearby:${lat.toFixed(2)},${lng.toFixed(2)},${radius}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  const query = `[out:json][timeout:25];(node["sport"="basketball"](around:${radius},${lat},${lng});way["sport"="basketball"](around:${radius},${lat},${lng}););out center;`;

  try {
    const raw = await fetchOverpass(query);
    const courts = (raw.elements || [])
      .map((el) => ({
        id: el.id,
        name: el.tags?.name || "Basketball Court",
        lat: el.lat ?? el.center?.lat,
        lng: el.lon ?? el.center?.lon,
        surface: el.tags?.surface || null,
        access: el.tags?.access || null,
        indoor: el.tags?.indoor === "yes",
        address: buildAddressFromTags(el.tags),
      }))
      .filter((c) => c.lat != null && c.lng != null)
      .map((c) => ({ ...c, distance: Math.round(distanceMeters(lat, lng, c.lat, c.lng)) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 40);

    const data = { courts };
    setCached(cacheKey, data);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /api/courts/suggest?q=partial place name — live autocomplete as the
// user types. Photon (built on OSM data, same as Nominatim/Overpass) is
// specifically designed for prefix search; Nominatim's own /search endpoint
// is a full-text engine and returns poor/irrelevant results for short
// fragments like "edi", so this uses Photon instead.
router.get("/suggest", async (req, res) => {
  const q = req.query.q;
  if (!q || q.trim().length < 2) return res.json({ results: [] });

  const cacheKey = `suggest:${q.trim().toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const url = new URL(PHOTON_URL);
    url.searchParams.set("q", q.trim());
    url.searchParams.set("limit", "6");

    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`Photon request failed (${resp.status})`);
    }
    const raw = await resp.json();
    const results = (raw.features || [])
      .filter((f) => f.geometry?.coordinates)
      .map((f) => ({
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
        displayName: formatPhotonResult(f.properties || {}),
      }))
      .filter((r) => r.displayName);

    const data = { results };
    setCached(cacheKey, data);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /api/courts/reverse?lat=&lng= — on-demand street address for a single
// court (most courts have no addr:* tags in OSM, so this is only called when
// the user actually asks for one, not batched across every result).
router.get("/reverse", async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: "lat and lng query params are required" });
  }

  const cacheKey = `reverse:${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const url = new URL(NOMINATIM_REVERSE_URL);
    url.searchParams.set("lat", lat);
    url.searchParams.set("lon", lng);
    url.searchParams.set("format", "json");

    const resp = await fetch(url, { headers: OSM_HEADERS });
    if (!resp.ok) {
      throw new Error(`Nominatim reverse request failed (${resp.status})`);
    }
    const result = await resp.json();
    const data = { address: result.display_name || null };
    setCached(cacheKey, data);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

module.exports = router;
