require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const teamRoutes = require("./routes/teams");
const playerRoutes = require("./routes/players");
const scoreRoutes = require("./routes/scores");
const courtRoutes = require("./routes/courts");

const app = express();

app.use(cors());
app.use(express.json());
// The API layer already caches server-side (see routes/scores.js) — this
// just stops the browser's own HTTP cache from serving a stale response for
// a URL it's seen before, which would ignore in-memory cache invalidation
// (e.g. after a server restart) and any server-side logic changes.
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/teams", teamRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/scores", scoreRoutes);
app.use("/api/courts", courtRoutes);

// Fallback error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Something went wrong on the server" });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});

module.exports = app;
