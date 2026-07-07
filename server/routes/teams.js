const express = require("express");
const router = express.Router();
const Team = require("../models/Team");
const Player = require("../models/Player");

// GET /api/teams - list all teams
router.get("/", async (req, res) => {
  try {
    const teams = await Team.find().sort({ name: 1 });
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/teams/:id - single team + its roster
router.get("/:id", async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ error: "Team not found" });

    const roster = await Player.find({ team: team._id }).sort({ jerseyNumber: 1 });
    res.json({ team, roster });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/teams - create a team
router.post("/", async (req, res) => {
  try {
    const { name, city, conference, logoUrl } = req.body;
    const team = await Team.create({ name, city, conference, logoUrl });
    res.status(201).json(team);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "A team with that name already exists" });
    }
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/teams/:id - update team info (including wins/losses)
router.put("/:id", async (req, res) => {
  try {
    const team = await Team.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!team) return res.status(404).json({ error: "Team not found" });
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/teams/:id - remove a team (and unassign its players)
router.delete("/:id", async (req, res) => {
  try {
    const team = await Team.findByIdAndDelete(req.params.id);
    if (!team) return res.status(404).json({ error: "Team not found" });
    await Player.deleteMany({ team: team._id });
    res.json({ message: "Team and its roster removed" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
