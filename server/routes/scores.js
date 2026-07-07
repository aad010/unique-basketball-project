const express = require("express");
const router = express.Router();
const Prediction = require("../models/Prediction");

// Past days are final and never change, so cache them forever. Today's games
// are still live, so cache them briefly to smooth out repeated requests
// (date nav clicks, page refreshes) without going stale for long.
const TODAY_TTL_MS = 30 * 1000;
const TEAM_TTL_MS = 60 * 60 * 1000;
const ROSTER_TTL_MS = 6 * 60 * 60 * 1000;
// Team-strength aggregates (record, recent form, coach record, per-player
// stats) don't swing hour to hour — long TTL avoids re-running the
// expensive ~15-18-player fetch on every request. Injury status is split
// into its own short-TTL cache specifically so it can refresh independently
// (see /predict) — otherwise a same-day injury update would be stuck behind
// this longer TTL along with everything else.
const STRENGTH_TTL_MS = 12 * 60 * 60 * 1000;
const INJURY_TTL_MS = 20 * 60 * 1000;
const PREDICTION_TTL_MS = 10 * 60 * 1000;
const cache = new Map(); // key -> { data, expiresAt: number|null }

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// NBA seasons run Oct–June, labeled by their starting year (e.g. "2025-26").
function currentSeasonLabel() {
  const now = new Date();
  const startYear = now.getUTCMonth() >= 9 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.data;
}

function setCached(key, data, ttlMs) {
  cache.set(key, { data, expiresAt: ttlMs === null ? null : Date.now() + ttlMs });
}

async function nbaService(path, params = {}) {
  const baseUrl = process.env.NBA_SERVICE_URL || "http://localhost:5001";
  const url = new URL(`${baseUrl}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  });

  let res;
  try {
    res = await fetch(url);
  } catch {
    const err = new Error(
      "NBA data service isn't reachable — start it with `python app.py` in nba-service/"
    );
    err.status = 503;
    throw err;
  }

  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`NBA service error (${res.status}): ${body}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// Shared cache-or-fetch: `ttl` can be a fixed ms value (or null for
// forever), or a function of the fetched data for cases where the right
// TTL depends on what came back (e.g. /players/bio below).
async function getOrFetch(cacheKey, ttl, path, params = {}) {
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await nbaService(path, params);
  const ttlMs = typeof ttl === "function" ? ttl(data) : ttl;
  setCached(cacheKey, data, ttlMs);
  return data;
}

// GET /api/scores/games?date=YYYY-MM-DD  (defaults to today)
router.get("/games", async (req, res) => {
  try {
    const today = todayISO();
    const date = req.query.date || today;
    const data = await getOrFetch(
      `games:${date}`,
      date === today ? TODAY_TTL_MS : null,
      "/games",
      { date }
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/games/upcoming?days=7 — aggregates games across the next
// N days for the Predictions page (today's /games only takes one date at a
// time). Reuses the exact same per-date cache entries as /games above — no
// duplicate ESPN calls if a date was already fetched via the date picker.
router.get("/games/upcoming", async (req, res) => {
  try {
    const days = Math.min(parseInt(req.query.days, 10) || 7, 30);
    const today = todayISO();

    const dates = Array.from({ length: days }, (_, i) => {
      const d = new Date(`${today}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });

    const results = await Promise.all(
      dates.map((date) =>
        getOrFetch(`games:${date}`, date === today ? TODAY_TTL_MS : null, "/games", { date }).catch(
          () => ({ data: [] })
        )
      )
    );

    res.json({ data: results.flatMap((r) => r.data || []) });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/standings?season=2024-25
router.get("/standings", async (req, res) => {
  try {
    const season = req.query.season || currentSeasonLabel();
    // Standings shift as games get played, so keep a short TTL rather than caching forever.
    const data = await getOrFetch(`standings:${season}`, TODAY_TTL_MS, "/standings", { season });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/teams/:id
router.get("/teams/:id", async (req, res) => {
  try {
    const data = await getOrFetch(`team:${req.params.id}`, TEAM_TTL_MS, `/teams/${req.params.id}`);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/teams/:id/profile
router.get("/teams/:id/profile", async (req, res) => {
  try {
    // Colors/location/arena/bio essentially never change — cache forever.
    const data = await getOrFetch(
      `team-profile:${req.params.id}`,
      null,
      `/teams/${req.params.id}/profile`
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/teams/:id/roster
router.get("/teams/:id/roster", async (req, res) => {
  try {
    // Rosters shift via trades/signings — moderate TTL, not forever.
    const data = await getOrFetch(
      `team-roster:${req.params.id}`,
      ROSTER_TTL_MS,
      `/teams/${req.params.id}/roster`
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/teams/:id/strength?season=2024-25 — the expensive,
// long-cacheable half of a game prediction (record, recent form, coach
// record, made-playoffs-last-year, raw per-player PER/minutes/games).
router.get("/teams/:id/strength", async (req, res) => {
  try {
    const season = req.query.season || currentSeasonLabel();
    const data = await getOrFetch(
      `team-strength:${req.params.id}:${season}`,
      STRENGTH_TTL_MS,
      `/teams/${req.params.id}/strength`,
      { season }
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/teams/:id/injuries — cheap, short-TTL companion to
// /strength, kept separate specifically so an injury update doesn't have to
// wait behind /strength's much longer cache window.
router.get("/teams/:id/injuries", async (req, res) => {
  try {
    const data = await getOrFetch(
      `team-injuries:${req.params.id}`,
      INJURY_TTL_MS,
      `/teams/${req.params.id}/injuries`
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/injuries?season=2024-25 — league-wide injury report.
// Loops over every current team (via the same standings cache /standings
// uses) and reuses each team's existing short-TTL injury cache entry, so
// this doesn't add any new ESPN load beyond what /teams/:id/injuries
// already costs on its own.
router.get("/injuries", async (req, res) => {
  try {
    const season = req.query.season || currentSeasonLabel();
    const standings = await getOrFetch(`standings:${season}`, TODAY_TTL_MS, "/standings", {
      season,
    });
    const teams = (standings.conferences || []).flatMap((c) =>
      c.divisions.flatMap((d) => d.teams)
    );

    const results = await Promise.all(
      teams.map(async (team) => {
        try {
          const data = await getOrFetch(
            `team-injuries:${team.id}`,
            INJURY_TTL_MS,
            `/teams/${team.id}/injuries`
          );
          const players = (data.players || []).filter((p) => p.status !== "Active");
          return { team, players };
        } catch {
          return { team, players: [] };
        }
      })
    );

    const teamsWithInjuries = results.filter((r) => r.players.length > 0);
    const totalPlayers = teamsWithInjuries.reduce((sum, r) => sum + r.players.length, 0);
    res.json({ teams: teamsWithInjuries, totalPlayers });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/on-this-day?month=6&day=5 — every completed game ever
// played on this exact month/day across NBA history. The result for a given
// month/day never changes (it's all completed history), so cache forever
// like /teams/:id/profile — no reason to re-run ~55 ESPN calls more than
// once per calendar day across all visitors.
router.get("/on-this-day", async (req, res) => {
  try {
    const { month, day } = req.query;
    if (!month || !day) {
      return res.status(400).json({ error: "month and day query params are required" });
    }
    const data = await getOrFetch(`on-this-day:${month}:${day}`, null, "/on-this-day", {
      month,
      day,
    });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/players/bio?name=Player Name
router.get("/players/bio", async (req, res) => {
  try {
    const name = req.query.name;
    if (!name) return res.status(400).json({ error: "name query param is required" });

    // A real bio essentially never changes — cache forever. A confirmed
    // "no Wikipedia page" result gets a moderate TTL instead, since a
    // rookie/two-way player may get a page written later in the season.
    const data = await getOrFetch(
      `player-bio:${name}`,
      (result) => (result.extract ? null : ROSTER_TTL_MS),
      "/players/bio",
      { name }
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/season-start/:season  (e.g. 2024-25)
router.get("/season-start/:season", async (req, res) => {
  try {
    // Season opening nights are historical fact once played — cache forever.
    const data = await getOrFetch(
      `season-start:${req.params.season}`,
      null,
      `/season-start/${req.params.season}`
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

const PLAYER_WEIGHT_CAP_GAMES = 10; // credibility ramps up to full weight by this many games played
const PER_FLOOR = 10; // ~replacement level
const PER_CEILING = 30; // ~MVP tier
const HOME_COURT_BONUS = 0.13; // additive nudge tuned so two identical profiles land ~57-60% (see comment below)
const BLEND_K = 2.5; // logistic steepness — a maximal +/-1 blended diff lands ~90-95%

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizePER(per) {
  return clamp((per - PER_FLOOR) / (PER_CEILING - PER_FLOOR), 0, 1);
}

// Minutes-and-credibility-weighted average of normalized PER, discounted
// for current injury status. A hard "ignore below N games" cutoff would
// double-penalize an established player who's only played a handful of
// games *this season* due to injury — the same way it (correctly) discounts
// a genuinely unproven rookie. This ramp does both without needing to
// detect "is this a rookie" at all.
function rosterScore(roster, injuriesById) {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const player of roster) {
    const status = injuriesById.get(player.id) || "Active";
    const injuryMultiplier = status === "Out" ? 0 : status === "Active" ? 1 : 0.5; // Day-To-Day / Questionable / etc.
    if (injuryMultiplier === 0) continue;

    const sampleWeight = Math.min(player.gamesPlayed, PLAYER_WEIGHT_CAP_GAMES) / PLAYER_WEIGHT_CAP_GAMES;
    const minutesWeight = Math.max(player.avgMinutes, 0);
    const weight = sampleWeight * minutesWeight * injuryMultiplier;

    weightedSum += normalizePER(player.per) * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 0.5; // no eligible players — neutral, not zero
}

function teamBlendedScore(strength, injuriesById) {
  const winPercent = strength.winPercent ?? 0.5;
  const recentForm = strength.recentFormWinPercent ?? winPercent; // no schedule yet this season — fall back to record
  const coachWinPercent = strength.coachWinPercent ?? 0.5;
  const roster = rosterScore(strength.roster || [], injuriesById);
  const playoffsBonus = strength.madePlayoffsLastYear ? 1 : 0;

  return {
    winPercent,
    recentForm,
    coachWinPercent,
    roster,
    playoffsBonus,
    // Weights: team record 35%, recent form 20%, roster impact 25%, coach
    // record 10%, made-playoffs-last-year 5% (small — this factor "varies",
    // per the user). Every input here is already 0-1, so no unit-mismatch
    // between e.g. win% and raw PER (that was a real bug caught in review).
    blended:
      0.35 * winPercent +
      0.2 * recentForm +
      0.25 * roster +
      0.1 * coachWinPercent +
      0.05 * playoffsBonus,
  };
}

function injuriesToMap(injuriesResponse) {
  const map = new Map();
  for (const player of injuriesResponse.players || []) {
    map.set(player.id, player.status);
  }
  return map;
}

// Exported for the pure-math sanity check in scripts/ — combining two
// identical profiles should land the home team at ~57-60% (home court
// only), decoupled from any live ESPN data.
function combinePrediction(homeStrength, homeInjuries, awayStrength, awayInjuries) {
  const home = teamBlendedScore(homeStrength, injuriesToMap(homeInjuries));
  const away = teamBlendedScore(awayStrength, injuriesToMap(awayInjuries));

  // Diff normalized to roughly [-1, 1] (each blended score is already 0-1,
  // so their difference is already within [-1, 1] — no further scaling
  // needed) before the home-court bonus nudges it.
  const diff = home.blended - away.blended + HOME_COURT_BONUS;
  const homeWinProbability = 1 / (1 + Math.exp(-BLEND_K * diff));

  return {
    homeWinProbability,
    awayWinProbability: 1 - homeWinProbability,
    predictedWinner: homeWinProbability >= 0.5 ? "home" : "away",
    factors: { home, away },
  };
}

// Injury status is inherently "right now" data — it doesn't mean anything
// for a historical season being replayed (we can't know who was day-to-day
// in 2008), so only fetch/apply it for a team whose requested season is the
// *current* one. A historical team is treated as fully healthy.
async function strengthAndInjuries(teamId, season) {
  const [strength, injuries] = await Promise.all([
    getOrFetch(`team-strength:${teamId}:${season}`, STRENGTH_TTL_MS, `/teams/${teamId}/strength`, {
      season,
    }),
    season === currentSeasonLabel()
      ? getOrFetch(`team-injuries:${teamId}`, INJURY_TTL_MS, `/teams/${teamId}/injuries`)
      : Promise.resolve({ players: [] }),
  ]);
  return { strength, injuries };
}

// GET /api/scores/predict?home=<teamId>&away=<teamId>&season=2024-25
// homeSeason/awaySeason override `season` independently per side — this is
// what makes the Fantasy Matchup feature (any team/season vs any other)
// possible without a separate endpoint: a real upcoming game just passes
// the same `season` for both, a cross-era matchup passes different ones.
router.get("/predict", async (req, res) => {
  try {
    const { home, away } = req.query;
    if (!home || !away) {
      return res.status(400).json({ error: "home and away query params are required" });
    }
    const defaultSeason = req.query.season || currentSeasonLabel();
    const homeSeason = req.query.homeSeason || defaultSeason;
    const awaySeason = req.query.awaySeason || defaultSeason;
    const cacheKey = `predict:${home}:${homeSeason}:${away}:${awaySeason}`;

    // Log real (non-fantasy) predictions for the accuracy tracker — a real
    // ESPN game id is purely numeric; the Fantasy Matchup page's synthetic
    // id contains "-vs-"/season strings, so this reliably tells them apart
    // without the client needing to explicitly flag "this is real". Called
    // on BOTH the cache-hit and cache-miss paths below — two different real
    // games between the same two teams in the same season (which happens
    // several times a year) share this cache key, so logging only on a miss
    // would silently skip every game after the first. `$setOnInsert` +
    // upsert keyed on gameId makes repeat calls for the same game a no-op.
    function logIfReal(prediction) {
      const { gameId, date, homeAbbr, awayAbbr } = req.query;
      if (!gameId || !/^\d+$/.test(gameId)) return;
      Prediction.findOneAndUpdate(
        { gameId },
        {
          $setOnInsert: {
            gameId,
            date: date || todayISO(),
            season: homeSeason,
            homeTeamId: home,
            awayTeamId: away,
            homeAbbr: homeAbbr || "",
            awayAbbr: awayAbbr || "",
            homeWinProbability: prediction.homeWinProbability,
            predictedWinner: prediction.predictedWinner,
          },
        },
        { upsert: true }
      ).catch(() => {});
    }

    const cached = getCached(cacheKey);
    if (cached) {
      res.json(cached);
      logIfReal(cached);
      return;
    }

    // Reuses the exact same per-team cache entries as the standalone
    // /teams/:id/strength and /teams/:id/injuries routes above — a team's
    // expensive aggregation is computed once and shared across every
    // matchup it appears in that week, not recomputed per matchup pair.
    const [{ strength: homeStrength, injuries: homeInjuries }, { strength: awayStrength, injuries: awayInjuries }] =
      await Promise.all([strengthAndInjuries(home, homeSeason), strengthAndInjuries(away, awaySeason)]);

    const prediction = combinePrediction(homeStrength, homeInjuries, awayStrength, awayInjuries);
    setCached(cacheKey, prediction, PREDICTION_TTL_MS);
    res.json(prediction);
    logIfReal(prediction);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// GET /api/scores/accuracy — resolves any pending logged predictions whose
// game has since finished (checked on demand, no background job needed),
// then reports overall + confidence-bucketed accuracy. The bucketing is the
// actual point: "when we said 80%+ confident, were we right ~80%+ of the
// time" is the honest way to audit a heuristic instead of a single vague
// accuracy number.
router.get("/accuracy", async (req, res) => {
  try {
    const today = todayISO();
    const pending = await Prediction.find({ resolved: false, date: { $lte: today } });

    const byDate = new Map();
    for (const p of pending) {
      if (!byDate.has(p.date)) byDate.set(p.date, []);
      byDate.get(p.date).push(p);
    }

    for (const [date, predictionsForDate] of byDate) {
      let gamesForDate;
      try {
        gamesForDate = await getOrFetch(
          `games:${date}`,
          date === today ? TODAY_TTL_MS : null,
          "/games",
          { date }
        );
      } catch {
        continue; // can't check right now — leave pending, try again next time
      }
      const gamesById = new Map((gamesForDate.data || []).map((g) => [g.id, g]));

      for (const p of predictionsForDate) {
        const game = gamesById.get(p.gameId);
        if (!game) continue;
        const isFinal = game.status === "Final" || game.status?.startsWith("Final");
        if (!isFinal) continue;

        p.resolved = true;
        p.actualWinner = game.home_team_score > game.visitor_team_score ? "home" : "away";
        p.correct = p.actualWinner === p.predictedWinner;
        await p.save();
      }
    }

    const resolved = await Prediction.find({ resolved: true }).sort({ date: -1 });
    const totalPending = await Prediction.countDocuments({ resolved: false });
    const correctCount = resolved.filter((p) => p.correct).length;

    const bucketRanges = [
      { label: "50-60%", min: 0.5, max: 0.6 },
      { label: "60-70%", min: 0.6, max: 0.7 },
      { label: "70-80%", min: 0.7, max: 0.8 },
      { label: "80-90%", min: 0.8, max: 0.9 },
      { label: "90-100%", min: 0.9, max: 1.01 },
    ];
    const buckets = bucketRanges.map((range) => {
      const inBucket = resolved.filter((p) => {
        const confidence = p.predictedWinner === "home" ? p.homeWinProbability : 1 - p.homeWinProbability;
        return confidence >= range.min && confidence < range.max;
      });
      const correct = inBucket.filter((p) => p.correct).length;
      return {
        label: range.label,
        count: inBucket.length,
        accuracy: inBucket.length > 0 ? correct / inBucket.length : null,
      };
    });

    res.json({
      totalResolved: resolved.length,
      totalPending,
      overallAccuracy: resolved.length > 0 ? correctCount / resolved.length : null,
      buckets,
      recent: resolved.slice(0, 20).map((p) => ({
        gameId: p.gameId,
        date: p.date,
        homeAbbr: p.homeAbbr,
        awayAbbr: p.awayAbbr,
        homeWinProbability: p.homeWinProbability,
        predictedWinner: p.predictedWinner,
        actualWinner: p.actualWinner,
        correct: p.correct,
      })),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.combinePrediction = combinePrediction;
