const mongoose = require("mongoose");

const statsSchema = new mongoose.Schema(
  {
    gamesPlayed: { type: Number, default: 0, min: 0 },
    points: { type: Number, default: 0, min: 0 },
    rebounds: { type: Number, default: 0, min: 0 },
    assists: { type: Number, default: 0, min: 0 },
    steals: { type: Number, default: 0, min: 0 },
    blocks: { type: Number, default: 0, min: 0 },
    turnovers: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    position: {
      type: String,
      enum: ["PG", "SG", "SF", "PF", "C"],
      required: true,
    },
    jerseyNumber: { type: Number, min: 0, max: 99 },
    heightInches: { type: Number },
    stats: { type: statsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

// Per-game averages computed on the fly from career totals
playerSchema.virtual("averages").get(function () {
  const gp = this.stats.gamesPlayed;
  if (!gp) {
    return { ppg: 0, rpg: 0, apg: 0, spg: 0, bpg: 0 };
  }
  const round = (n) => Number((n / gp).toFixed(1));
  return {
    ppg: round(this.stats.points),
    rpg: round(this.stats.rebounds),
    apg: round(this.stats.assists),
    spg: round(this.stats.steals),
    bpg: round(this.stats.blocks),
  };
});

playerSchema.set("toJSON", { virtuals: true });
playerSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Player", playerSchema);
