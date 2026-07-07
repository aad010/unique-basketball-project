const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    city: { type: String, trim: true },
    conference: { type: String, enum: ["East", "West", "N/A"], default: "N/A" },
    logoUrl: { type: String, default: "" },
    wins: { type: Number, default: 0, min: 0 },
    losses: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

teamSchema.virtual("winPct").get(function () {
  const totalGames = this.wins + this.losses;
  return totalGames === 0 ? 0 : Number((this.wins / totalGames).toFixed(3));
});

teamSchema.set("toJSON", { virtuals: true });
teamSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Team", teamSchema);
