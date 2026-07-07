const express = require("express");
const router = express.Router();
const Player = require("../models/Player");

// GET /api/players - list all players (optionally filter by ?team=teamId)
router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.team) filter.team = req.query.team;

    const players = await Player.find(filter).populate("team", "name city").sort({ name: 1 });
    res.json(players);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/leaderboard?stat=points&limit=10
router.get("/leaderboard", async (req, res) => {
  try {
    const allowedStats = ["points", "rebounds", "assists", "steals", "blocks"];
    const stat = allowedStats.includes(req.query.stat) ? req.query.stat : "points";
    const limit = Math.min(Number(req.query.limit) || 10, 50);

    const players = await Player.find()
      .populate("team", "name")
      .sort({ [`stats.${stat}`]: -1 })
      .limit(limit);

    res.json({ stat, players });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/players/:id
router.get("/:id", async (req, res) => {
  try {
    const player = await Player.findById(req.params.id).populate("team", "name city");
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json(player);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/players - create a player
router.post("/", async (req, res) => {
  try {
    const { name, team, position, jerseyNumber, heightInches } = req.body;
    const player = await Player.create({ name, team, position, jerseyNumber, heightInches });
    res.status(201).json(player);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/players/:id - update player bio info
router.put("/:id", async (req, res) => {
  try {
    const player = await Player.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json(player);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/players/:id/stats - log a game's stat line (adds to career totals)
router.patch("/:id/stats", async (req, res) => {
  try {
    const { points = 0, rebounds = 0, assists = 0, steals = 0, blocks = 0, turnovers = 0 } = req.body;

    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: "Player not found" });

    player.stats.gamesPlayed += 1;
    player.stats.points += points;
    player.stats.rebounds += rebounds;
    player.stats.assists += assists;
    player.stats.steals += steals;
    player.stats.blocks += blocks;
    player.stats.turnovers += turnovers;

    await player.save();
    res.json(player);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/players/:id
router.delete("/:id", async (req, res) => {
  try {
    const player = await Player.findByIdAndDelete(req.params.id);
    if (!player) return res.status(404).json({ error: "Player not found" });
    res.json({ message: "Player removed" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
