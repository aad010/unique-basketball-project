# The Basketball Website

Live NBA scores, schedules, and results, plus a whole lot more I kept adding
because it was fun. There's a prediction engine that guesses who wins upcoming
games, a fantasy tool for simulating matchups between teams from completely
different eras, a tracker that checks those predictions against what actually
happened, a league wide injury report, a "this day in NBA history" widget,
a courts near you finder using real map data, and (where this project
started) a simple MERN app for tracking your own teams, rosters, and player
stats.

## Demo

Video walkthough: https://youtu.be/T35S1tbbBdA

## Features

- **Live NBA scores** for any date, with auto refreshing live clocks during
  games in progress.
- **Standings**, by conference and division, for any season back to 1970.
- **NBA team pages**, real rosters pulled from ESPN, with clickable player
  bios sourced from Wikipedia.
- **Game predictions**, a transparent weighted formula (not a black box model)
  that factors in team record, roster and player performance, recent form,
  coach record, and whether the team made the playoffs last year. It updates
  live as injuries and trades happen since it always reads current data
  instead of a cached, stale snapshot.
- **Fantasy matchups**, run that same prediction engine on any two teams from
  any two seasons. Curious what the '96 Bulls would do against last year's
  Nuggets? Now you can check.
- **Track record**, every prediction gets logged and checked against the real
  result once the game finishes, with a confidence calibration chart so the
  model's honesty is out in the open.
- **Injury report**, every current injury across the whole league in one
  place.
- **On this day in NBA history**, every completed game ever played on
  today's date, going back over 50 years.
- **Courts near you**, find real basketball courts nearby using OpenStreetMap
  data, no account or API key needed.
- **Your own team tracker**, add your own teams and players, log games, and
  watch a leaderboard update automatically from career totals.

## Stack

- **Server:** Node, Express, Mongoose, MongoDB
- **NBA data service:** Python, Flask, ESPN's public API (no key needed)
- **Client:** React (Vite), React Router, Axios

## Project structure

```
server/              Express API
  config/db.js        MongoDB connection
  models/              Team.js, Player.js, Prediction.js
  routes/              teams.js, players.js, scores.js, courts.js
  server.js            app entry point
nba-service/         Python/Flask service wrapping ESPN's API
  app.py               scores, standings, rosters, predictions data, history
  requirements.txt
client/              React frontend (Vite)
  src/
    api.js               axios instance
    App.jsx              nav + routes
    nbaLinks.js          shared NBA menu links
    pages/               HomePage, NbaScoresPage, StandingsPage,
                          NbaTeamsPage, NbaTeamDetailPage, PredictionsPage,
                          FantasyMatchupPage, PredictionAccuracyPage,
                          InjuryReportPage, CourtsPage, TeamsPage,
                          TeamDetailPage, PlayerDetailPage, LeaderboardPage
    components/          Modal, PredictModal, NavDropdown, MobileNav,
                          OnThisDayWidget, TeamCard, SeasonPicker
```

## How to run it

### 1. MongoDB

Needed for the team and player tracker (not the NBA data pages). Either run
`mongod` locally, or use a free [MongoDB Atlas](https://www.mongodb.com/atlas)
cluster.

### 2. NBA data service (for scores, standings, predictions, and history)

Requires Python 3.10 or newer.

```bash
cd nba-service
python -m venv venv
venv\Scripts\activate    # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py             # http://localhost:5001
```

No API key needed. If this isn't running, the NBA pages show a setup notice
instead of erroring out. The team and player tracker doesn't need this
service at all.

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

Open http://localhost:5173 and you're in. The NBA tab covers scores,
standings, predictions, and everything else NBA related. Use Teams to build
out your own rosters and log stats, and those roll up automatically into the
Leaderboard.

## API reference

| Method | Route | Description |
| ------ | ----- | ------------ |
| GET | `/api/scores/games?date=` | NBA games for a date (defaults to today) |
| GET | `/api/scores/games/upcoming?days=` | Upcoming scheduled games over the next N days |
| GET | `/api/scores/standings?season=` | NBA standings for a season |
| GET | `/api/scores/teams/:id` | Basic NBA team info |
| GET | `/api/scores/teams/:id/profile` | Team bio, arena, colors |
| GET | `/api/scores/teams/:id/roster` | Current roster |
| GET | `/api/scores/teams/:id/strength` | Record, recent form, coach record, per player stats |
| GET | `/api/scores/teams/:id/injuries` | Current injuries for one team |
| GET | `/api/scores/injuries` | League wide injury report |
| GET | `/api/scores/on-this-day?month=&day=` | Every completed game ever played on that date |
| GET | `/api/scores/predict?home=&away=` | Predicted winner and win probability for a matchup |
| GET | `/api/scores/accuracy` | Prediction track record and confidence calibration |
| GET | `/api/scores/players/bio?name=` | Wikipedia summary for a player |
| GET | `/api/teams` | List all your tracked teams |
| GET | `/api/teams/:id` | Team and its roster |
| POST | `/api/teams` | Create a team |
| PUT | `/api/teams/:id` | Update a team (name, city, W/L, etc) |
| DELETE | `/api/teams/:id` | Delete a team and its roster |
| GET | `/api/players` | List players (optionally `?team=id`) |
| GET | `/api/players/leaderboard` | Top players by `?stat=` (defaults to points) |
| GET | `/api/players/:id` | Single player |
| POST | `/api/players` | Add a player to a team |
| PUT | `/api/players/:id` | Update player bio info |
| PATCH | `/api/players/:id/stats` | Log a game (adds to career totals) |
| DELETE | `/api/players/:id` | Remove a player |
| GET | `/api/courts/nearby?lat=&lng=` | Real basketball courts near a location |
| GET | `/api/courts/suggest?q=` | Location search for the courts page |
| GET | `/api/courts/reverse?lat=&lng=` | Reverse geocode a coordinate to an address |

## Notes

- Live and historical NBA data comes from ESPN's public, undocumented API via
  the local `nba-service/` Flask app. No account or API key needed. It's an
  unofficial source, so its response shape could change without notice. The
  Express server caches responses to keep repeat loads fast and to avoid
  hammering ESPN.
  - I originally tried [nba_api](https://github.com/swar/nba_api)
    (stats.nba.com), but that endpoint silently blocks requests from some
    networks (connects, then never responds), a known issue with its anti bot
    protection. ESPN's API has been reliable in testing here.
- The prediction engine is a weighted heuristic, not a trained machine
  learning model. Every factor and weight is documented and readable in
  `server/routes/scores.js`, and it recomputes from live data on every
  request rather than relying on a stale cached score. That's a deliberate
  choice: it means an injury update shows up immediately without needing to
  retrain anything.
- Courts near you uses OpenStreetMap's Overpass, Nominatim, and Photon
  services. All free, no key needed.
- Player averages (PPG, RPG, etc.) in the team tracker are computed on the
  fly from career totals and games played. Nothing to keep in sync manually.
- Player bios pull a short summary and thumbnail from Wikipedia's REST API,
  used under Wikipedia's CC BY SA license, with attribution linked back to
  the source article.
