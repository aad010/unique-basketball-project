# Basketball Project

Live NBA scores as the main event, plus a MERN app for tracking your own
teams, rosters, and player stats on the side.

## Stack

- **Server:** Node, Express, Mongoose, MongoDB
- **NBA data service:** Python, Flask, ESPN's public scoreboard API (live NBA data, no key required)
- **Client:** React (Vite), React Router, Axios

## Project structure

```
server/            Express API
  config/db.js      MongoDB connection
  models/           Team.js, Player.js
  routes/           teams.js, players.js, scores.js
  server.js         app entry point
nba-service/       Python/Flask service wrapping ESPN's scoreboard API (live NBA data)
  app.py             /games and /standings endpoints
  requirements.txt
client/            React frontend (Vite)
  src/
    api.js           axios instance
    App.jsx           nav + routes
    pages/            ScoresPage (home), TeamsPage, TeamDetailPage, PlayerDetailPage, LeaderboardPage
    components/       TeamCard, Modal
```

## Getting started

### 1. MongoDB

Needed for the team/player tracker (not the scores page). Either run `mongod`
locally, or use a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

### 2. NBA data service (for live scores)

Requires Python 3.10+.

```bash
cd nba-service
python -m venv venv
venv\Scripts\activate    # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py             # http://localhost:5001
```

No API key needed. The scores page still works without this running — it'll
show a setup notice instead of erroring out. The team/player tracker doesn't
need this service at all.

### 3. Server

```bash
cd server
cp .env.example .env   # fill in MONGO_URI; NBA_SERVICE_URL defaults to localhost:5001
npm install
npm run dev             # nodemon, http://localhost:5000
```

### 4. Client

```bash
cd client
cp .env.example .env   # edit VITE_API_URL if the API isn't on localhost:5000
npm install
npm run dev             # http://localhost:5173
```

Open http://localhost:5173 — you'll land on the Scores page with today's NBA
games. Use **Teams** to build out your own rosters and log stats; games you
log there roll up automatically into the **Leaderboard**.

## API reference

| Method | Route                        | Description                          |
| ------ | ----------------------------- | ------------------------------------- |
| GET    | `/api/scores/games?date=`      | NBA games for a date (default today) |
| GET    | `/api/scores/standings`        | NBA standings for a season           |
| GET    | `/api/teams`                  | List all teams                       |
| GET    | `/api/teams/:id`               | Team + its roster                    |
| POST   | `/api/teams`                  | Create a team                        |
| PUT    | `/api/teams/:id`               | Update a team (name, city, W/L, etc) |
| DELETE | `/api/teams/:id`               | Delete a team and its roster         |
| GET    | `/api/players`                | List players (optionally `?team=id`) |
| GET    | `/api/players/leaderboard`     | Top players by `?stat=` (default points) |
| GET    | `/api/players/:id`             | Single player                        |
| POST   | `/api/players`                | Add a player to a team               |
| PUT    | `/api/players/:id`             | Update player bio info               |
| PATCH  | `/api/players/:id/stats`       | Log a game (adds to career totals)   |
| DELETE | `/api/players/:id`             | Remove a player                      |

## Notes

- Live scores come from ESPN's public (undocumented) scoreboard API via the
  local `nba-service/` Flask app. No account or API key needed. It's an
  unofficial data source, so its response shape could change without notice —
  the Express server caches responses per date/season to keep repeat loads
  fast and to minimize how often it's hit.
  - We originally tried [nba_api](https://github.com/swar/nba_api)
    (stats.nba.com), but that endpoint silently blocks requests from some
    networks (connects, then never responds) — a known issue with its
    anti-bot protection. ESPN's API has been reliable in testing here.
- Player averages (PPG, RPG, etc.) in the tracker are computed on the fly from
  career totals and games played — nothing to keep in sync manually.
- Each page has its own full-bleed photo background (Scores/Teams: aerial
  court, Team detail: empty hardwood court, Player: hoop at sunset,
  Leaderboard: arena). All hotlinked from Unsplash under the
  [Unsplash License](https://unsplash.com/license) — swap the URLs in
  `client/src/index.css` under "Per-page photo backgrounds" for different shots.
