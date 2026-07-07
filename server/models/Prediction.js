const mongoose = require("mongoose");

// One row per real (non-fantasy) game we've ever predicted, logged the
// first time /api/scores/predict is called for it. `resolved`/`actualWinner`/
// `correct` start null and get filled in later once the real game finishes
// — see GET /api/scores/accuracy, which checks pending predictions against
// real results on demand rather than needing a background job.
const predictionSchema = new mongoose.Schema(
  {
    gameId: { type: String, required: true, unique: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    season: { type: String, required: true },
    homeTeamId: { type: String, required: true },
    awayTeamId: { type: String, required: true },
    homeAbbr: { type: String, default: "" },
    awayAbbr: { type: String, default: "" },
    homeWinProbability: { type: Number, required: true },
    predictedWinner: { type: String, enum: ["home", "away"], required: true },
    resolved: { type: Boolean, default: false },
    actualWinner: { type: String, enum: ["home", "away", null], default: null },
    correct: { type: Boolean, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Prediction", predictionSchema);
