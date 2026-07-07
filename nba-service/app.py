import concurrent.futures
from datetime import datetime, timedelta

import requests
from flask import Flask, jsonify, request

app = Flask(__name__)

REQUEST_TIMEOUT = 10
SCOREBOARD_URL = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard"
STANDINGS_URL = "https://site.api.espn.com/apis/v2/sports/basketball/nba/standings"
TEAM_URL = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams"
WIKIPEDIA_SUMMARY_URL = "https://en.wikipedia.org/api/rest_v1/page/summary"
# ESPN's "core" API — separate from the simpler "site" API used everywhere
# else in this file. Needed for per-player season stats and coach records,
# neither of which the site API exposes.
CORE_API_URL = "https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba"


def game_status(status, event_date):
    state = status["type"]["state"]
    if state == "post":
        return "Final"
    if state == "in":
        return status.get("displayClock") or status["type"]["shortDetail"]
    return event_date  # "pre" — already an ISO tipoff datetime


def fetch_scoreboard(date_str):
    """date_str: 'YYYYMMDD'. Returns (events, season_block)."""
    resp = requests.get(
        SCOREBOARD_URL,
        params={"dates": date_str},
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    body = resp.json()
    season = body.get("leagues", [{}])[0].get("season", {})
    return body.get("events", []), season


REGULAR_SEASON_TYPE = 2
PLAYOFFS_SEASON_TYPE = 3
# Kept in sync with client/src/utils/seasons.js's EARLIEST_SEASON_YEAR — 1970
# is the first year with a full, reliable season of real ESPN box-score data.
EARLIEST_SEASON_YEAR = 1970


def find_regular_season_opener(start_year):
    """Find the real regular-season opener for the season starting in
    calendar year `start_year` (e.g. 2024 for the '2024-25' season).

    The window has to be wide: most seasons open in October, but the
    pandemic-shortened 2020-21 season didn't start until Dec 22, 2020 — so a
    narrow "safely mid-season" probe date can land in the wrong season
    entirely. Query Sept 1 through the following Feb 28 (covers every season
    in NBA history) and derive both the opener and the display name straight
    from real, regular-season-tagged games rather than guessing a date."""
    resp = requests.get(
        SCOREBOARD_URL,
        # ESPN silently caps results at 100 per page with no error/indicator
        # — a 6-month range easily exceeds that once preseason is included,
        # which was truncating the response before any regular-season game
        # appeared. Request a limit generous enough to cover a full window.
        params={"dates": f"{start_year}0901-{start_year + 1}0228", "limit": 1000},
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    events = resp.json().get("events", [])

    regular_season = sorted(
        (event["date"], event.get("season", {}).get("year"))
        for event in events
        if event.get("season", {}).get("type") == REGULAR_SEASON_TYPE
    )

    if regular_season:
        opener_date, season_year = regular_season[0]
        display_name = (
            f"{season_year - 1}-{str(season_year)[-2:]}" if season_year else None
        )
        return {"displayName": display_name, "startDate": opener_date}

    # Schedule not published yet (e.g. probing a season that hasn't been
    # announced) — fall back to a nominal date from pure date math.
    _, season_block = fetch_scoreboard(f"{start_year}1101")
    return {
        "displayName": season_block.get("displayName"),
        "startDate": season_block.get("startDate"),
    }


@app.get("/games")
def games():
    date = request.args.get("date")
    if not date:
        return jsonify({"error": "date query param is required"}), 400

    try:
        events, season = fetch_scoreboard(date.replace("-", ""))
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    if not events and season.get("startDate") and season.get("endDate"):
        start, end = season["startDate"][:10], season["endDate"][:10]
        if date < start or date > end:
            # Genuinely between seasons, not just a quiet day within one —
            # find the next season's real regular-season opener.
            end_year = int(end[:4])
            try:
                next_season = find_regular_season_opener(end_year)
            except requests.RequestException:
                next_season = {}
            return jsonify(
                {
                    "data": [],
                    "offseason": True,
                    "currentSeason": season.get("displayName"),
                    "nextSeason": next_season,
                }
            )

        # Within ESPN's nominal season boundaries, but that boundary usually
        # starts in preseason — weeks before the real regular-season opener.
        # A date in that narrow gap would otherwise look like a plain "no
        # games" rest day. Only check this for dates reasonably close to the
        # nominal start (avoids an extra request on every ordinary empty day
        # deep into the season, e.g. a genuine rest day in January).
        near_start = datetime.strptime(date, "%Y-%m-%d") - datetime.strptime(
            start, "%Y-%m-%d"
        ) < timedelta(days=45)
        if near_start:
            try:
                opener = find_regular_season_opener(int(start[:4]))
            except requests.RequestException:
                opener = {}
            real_start = (opener.get("startDate") or "")[:10]
            if real_start and date < real_start:
                return jsonify(
                    {
                        "data": [],
                        "offseason": True,
                        "preseason": True,
                        "currentSeason": season.get("displayName"),
                        "nextSeason": opener,
                    }
                )

    data = []
    for event in events:
        competition = event["competitions"][0]
        status = competition["status"]
        teams = {c["homeAway"]: c for c in competition["competitors"]}
        home, visitor = teams.get("home", {}), teams.get("away", {})

        data.append(
            {
                "id": event["id"],
                "date": date,
                "status": game_status(status, event["date"]),
                "period": status.get("period", 0),
                "home_team_score": int(home["score"]) if home.get("score") else None,
                "visitor_team_score": int(visitor["score"]) if visitor.get("score") else None,
                "home_team": {
                    "id": home.get("team", {}).get("id"),
                    "abbreviation": home.get("team", {}).get("abbreviation"),
                    "logo": home.get("team", {}).get("logo"),
                    "isActive": home.get("team", {}).get("isActive", True),
                },
                "visitor_team": {
                    "id": visitor.get("team", {}).get("id"),
                    "abbreviation": visitor.get("team", {}).get("abbreviation"),
                    "logo": visitor.get("team", {}).get("logo"),
                    "isActive": visitor.get("team", {}).get("isActive", True),
                },
            }
        )

    return jsonify({"data": data})


def fetch_on_this_day_year(year, month, day):
    """One scoreboard call for a single past year's month/day, returning
    only the games that actually finished (guards against an event that's
    scheduled but was postponed/rescheduled off this exact date in ESPN's
    data)."""
    try:
        events, _ = fetch_scoreboard(f"{year}{month}{day}")
    except requests.RequestException:
        return []

    results = []
    for event in events:
        competition = event["competitions"][0]
        status = competition["status"]
        if status["type"]["state"] != "post":
            continue

        teams = {c["homeAway"]: c for c in competition["competitors"]}
        home, visitor = teams.get("home", {}), teams.get("away", {})

        results.append(
            {
                "year": year,
                "seasonType": "playoffs"
                if event.get("season", {}).get("type") == PLAYOFFS_SEASON_TYPE
                else "regular",
                "home_team": {
                    "abbreviation": home.get("team", {}).get("abbreviation"),
                    "displayName": home.get("team", {}).get("displayName"),
                    "logo": home.get("team", {}).get("logo"),
                    "score": int(home["score"]) if home.get("score") else None,
                },
                "visitor_team": {
                    "abbreviation": visitor.get("team", {}).get("abbreviation"),
                    "displayName": visitor.get("team", {}).get("displayName"),
                    "logo": visitor.get("team", {}).get("logo"),
                    "score": int(visitor["score"]) if visitor.get("score") else None,
                },
            }
        )
    return results


@app.get("/on-this-day")
def on_this_day():
    """Every completed game ever played on this exact month/day, across
    every past NBA season back to EARLIEST_SEASON_YEAR. One ESPN scoreboard
    call per past year (~55 of them) — fanned out concurrently since most
    of that time is just waiting on ESPN, not local work."""
    month = request.args.get("month")
    day = request.args.get("day")
    if not month or not day:
        return jsonify({"error": "month and day query params are required"}), 400

    try:
        month_i, day_i = int(month), int(day)
        if not (1 <= month_i <= 12 and 1 <= day_i <= 31):
            raise ValueError
    except ValueError:
        return jsonify({"error": "month and day must be valid numbers"}), 400

    month_str, day_str = f"{month_i:02d}", f"{day_i:02d}"
    current_year = datetime.utcnow().year
    years = range(EARLIEST_SEASON_YEAR, current_year)  # strictly past years

    games = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
        for year_games in executor.map(
            lambda y: fetch_on_this_day_year(y, month_str, day_str), years
        ):
            games.extend(year_games)

    games.sort(key=lambda g: g["year"], reverse=True)
    return jsonify({"games": games})


def stat_value(entry, name, field="displayValue"):
    return next(
        (s.get(field) for s in entry.get("stats", []) if s.get("name") == name),
        None,
    )


def season_end_year(season_label):
    """'2024-25' -> 2025. ESPN's "season" param is always the season's *end*
    year — this convention is shared by /standings, /season-start, and every
    new prediction-related endpoint that needs a specific season's data."""
    return int(season_label.split("-")[0]) + 1


def fetch_standings(season_label):
    """Returns the same {conferences: [...]} shape /standings responds with.
    Extracted so the made-playoffs-last-year lookup can reuse it instead of
    duplicating the ESPN call + parsing."""
    end_year = season_end_year(season_label)
    resp = requests.get(
        STANDINGS_URL,
        params={"season": end_year, "level": 3},
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    raw = resp.json()

    conferences = []
    for conference in raw.get("children", []):
        divisions = []
        for division in conference.get("children", []):
            entries = division.get("standings", {}).get("entries", [])
            teams = []
            for entry in entries:
                team = entry.get("team", {})
                logos = team.get("logos", [])
                teams.append(
                    {
                        "id": team.get("id"),
                        "displayName": team.get("displayName"),
                        "abbreviation": team.get("abbreviation"),
                        "logo": logos[0]["href"] if logos else None,
                        "isActive": team.get("isActive", True),
                        "wins": stat_value(entry, "wins"),
                        "losses": stat_value(entry, "losses"),
                        "winPercent": stat_value(entry, "winPercent"),
                        "gamesBehind": stat_value(entry, "gamesBehind"),
                        "streak": stat_value(entry, "streak"),
                        "playoffSeed": stat_value(entry, "playoffSeed"),
                    }
                )
            # ESPN's entries aren't win-sorted — rank by win percentage
            # (falls back to 0 for any team missing the stat) so the table
            # reads like an actual standings order.
            teams.sort(key=lambda t: float(t["winPercent"] or 0), reverse=True)
            divisions.append({"name": division.get("name"), "teams": teams})
        conferences.append({"name": conference.get("name"), "divisions": divisions})

    return {"conferences": conferences}


@app.get("/standings")
def standings():
    season = request.args.get("season")
    if not season:
        return jsonify({"error": "season query param is required"}), 400

    try:
        season_end_year(season)  # validates the format before hitting ESPN
    except (ValueError, IndexError):
        return jsonify({"error": "season must look like '2024-25'"}), 400

    try:
        result = fetch_standings(season)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    return jsonify(result)


# ESPN doesn't expose each team's official nba.com URL, and its slugs don't
# always match (e.g. Portland's ESPN slug is "trail-blazers" but the real
# site is nba.com/blazers/) — this is a small, essentially permanent lookup
# since franchise URLs don't change, so a hardcoded map is simpler and more
# reliable than trying to derive it.
NBA_WEBSITE_SLUGS = {
    "ATL": "hawks",
    "BOS": "celtics",
    "BKN": "nets",
    "CHA": "hornets",
    "CHI": "bulls",
    "CLE": "cavaliers",
    "DAL": "mavericks",
    "DEN": "nuggets",
    "DET": "pistons",
    "GS": "warriors",
    "HOU": "rockets",
    "IND": "pacers",
    "LAC": "clippers",
    "LAL": "lakers",
    "MEM": "grizzlies",
    "MIA": "heat",
    "MIL": "bucks",
    "MIN": "timberwolves",
    "NO": "pelicans",
    "NY": "knicks",
    "OKC": "thunder",
    "ORL": "magic",
    "PHI": "sixers",
    "PHX": "suns",
    "POR": "blazers",
    "SAC": "kings",
    "SA": "spurs",
    "TOR": "raptors",
    "UTAH": "jazz",
    "WSH": "wizards",
}


def fetch_espn_team(team_id):
    resp = requests.get(f"{TEAM_URL}/{team_id}", timeout=REQUEST_TIMEOUT)
    resp.raise_for_status()
    return resp.json().get("team", {})


def basic_team_fields(team):
    logos = team.get("logos", [])
    record_items = team.get("record", {}).get("items", [])
    total_record = next((r for r in record_items if r.get("type") == "total"), None)

    return {
        "id": team.get("id"),
        "displayName": team.get("displayName"),
        "abbreviation": team.get("abbreviation"),
        "logo": logos[0]["href"] if logos else None,
        "isActive": team.get("isActive", True),
        "standing": team.get("standingSummary"),
        "record": total_record.get("summary") if total_record else None,
        "arena": team.get("franchise", {}).get("venue", {}).get("fullName"),
    }


@app.get("/teams/<team_id>")
def team_detail(team_id):
    try:
        team = fetch_espn_team(team_id)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    return jsonify(basic_team_fields(team))


WIKIPEDIA_HEADERS = {
    # Required by Wikimedia's API etiquette policy — requests without a
    # descriptive User-Agent get a 403, even to this public REST endpoint.
    "User-Agent": "TheBasketballProject/1.0 (personal project; contact: none)"
}


def fetch_wikipedia_bio(display_name):
    """Official Wikipedia REST summary API — a short, pre-condensed extract,
    not a scrape. A 404 genuinely means "no page under this title", which is
    a legitimate empty result. Any other failure (rate limit, timeout, 5xx)
    is transient and propagates to the caller instead of being swallowed —
    treating those the same as a real 404 was caching "no bio" forever for
    players who got caught in a brief Wikipedia rate-limit window."""
    title = display_name.replace(" ", "_")
    resp = requests.get(
        f"{WIKIPEDIA_SUMMARY_URL}/{title}",
        headers=WIKIPEDIA_HEADERS,
        timeout=REQUEST_TIMEOUT,
    )
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    data = resp.json()
    return {
        "extract": data.get("extract"),
        "thumbnailUrl": data.get("thumbnail", {}).get("source"),
        "wikipediaUrl": data.get("content_urls", {}).get("desktop", {}).get("page"),
    }


@app.get("/teams/<team_id>/profile")
def team_profile(team_id):
    try:
        team = fetch_espn_team(team_id)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    fields = basic_team_fields(team)
    fields["color"] = f"#{team['color']}" if team.get("color") else None
    fields["location"] = team.get("location")
    fields["mascot"] = team.get("name")
    try:
        fields["bio"] = fetch_wikipedia_bio(fields["displayName"]) if fields["displayName"] else None
    except requests.RequestException:
        # A Wikipedia hiccup shouldn't take down the rest of the team profile
        # (arena, logo, colors are still perfectly valid) — just omit the bio.
        fields["bio"] = None
    slug = NBA_WEBSITE_SLUGS.get(team.get("abbreviation"))
    fields["website"] = f"https://www.nba.com/{slug}/" if slug else None

    return jsonify(fields)


def fetch_espn_roster(team_id):
    """Returns the raw ESPN athletes[] list for a team's current roster.
    Shared by /teams/<id>/roster, /teams/<id>/injuries, and the prediction
    feature's roster-impact calculation — all three need the same fetch."""
    resp = requests.get(f"{TEAM_URL}/{team_id}/roster", timeout=REQUEST_TIMEOUT)
    resp.raise_for_status()
    return resp.json().get("athletes", [])


@app.get("/teams/<team_id>/roster")
def team_roster(team_id):
    try:
        athletes = fetch_espn_roster(team_id)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    players = [
        {
            "id": a.get("id"),
            "name": a.get("displayName"),
            "position": a.get("position", {}).get("abbreviation"),
            "height": a.get("displayHeight"),
            "weight": a.get("displayWeight"),
            "jersey": a.get("jersey"),
            "headshot": a.get("headshot", {}).get("href"),
        }
        for a in athletes
    ]

    return jsonify({"players": players})


@app.get("/teams/<team_id>/injuries")
def team_injuries(team_id):
    """Cheap, frequently-refreshable companion to /teams/<id>/strength — an
    athlete's current injury status is already on the roster payload
    (`athlete.injuries`), it just isn't extracted by /teams/<id>/roster.
    Split into its own endpoint (rather than folded into the expensive,
    long-cached /strength response) so a fresh injury report doesn't have to
    wait for that longer cache to expire — see plan notes on why "live"
    depends on this separation."""
    try:
        athletes = fetch_espn_roster(team_id)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    players = []
    for a in athletes:
        current = a.get("injuries") or []
        status = current[0].get("status") if current else "Active"
        players.append(
            {
                "id": a.get("id"),
                "name": a.get("displayName"),
                "position": a.get("position", {}).get("abbreviation"),
                "status": status,
            }
        )

    return jsonify({"players": players})


def flatten_stat_categories(payload):
    """The core API's per-player statistics response nests stats under
    multiple categories (defensive/general/offensive) — flatten into one
    {"stats": [...]} shape so the existing stat_value() helper works on it
    unchanged."""
    stats = []
    for category in payload.get("splits", {}).get("categories", []):
        stats.extend(category.get("stats", []))
    return {"stats": stats}


def fetch_player_stat_block(athlete_id, end_year):
    """One call to ESPN's core API for one player's season averages — PER,
    plus/minus, games played, minutes, etc. Confirmed via direct testing;
    not available from the simpler 'site' API used elsewhere in this file."""
    resp = requests.get(
        f"{CORE_API_URL}/seasons/{end_year}/types/{REGULAR_SEASON_TYPE}/athletes/{athlete_id}/statistics/0",
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    return flatten_stat_categories(resp.json())


def roster_impact_raw(team_id, end_year):
    """Raw per-player {id, name, per, avgMinutes, gamesPlayed} for every
    roster player with recorded stats this season — no averaging or injury
    weighting here, that happens at request time in the Express layer (see
    plan notes) so an injury update doesn't have to wait for this
    endpoint's long cache TTL to expire.

    Fetches concurrently: a sequential loop over a full 15-18 man roster at
    REQUEST_TIMEOUT=10s each would risk multi-minute latency on a cold
    cache."""
    athletes = fetch_espn_roster(team_id)

    def one_player(athlete):
        athlete_id = athlete.get("id")
        try:
            stats = fetch_player_stat_block(athlete_id, end_year)
        except requests.RequestException:
            # No stats yet this season (just signed, two-way call-up, etc.)
            # — exclude rather than fail the whole team's profile.
            return None
        games_played = stat_value(stats, "gamesPlayed", field="value")
        per = stat_value(stats, "PER", field="value")
        avg_minutes = stat_value(stats, "avgMinutes", field="value")
        if not games_played or per is None:
            return None
        return {
            "id": athlete_id,
            "name": athlete.get("displayName"),
            "per": per,
            "avgMinutes": avg_minutes or 0,
            "gamesPlayed": games_played,
        }

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        results = list(executor.map(one_player, athletes))

    return [r for r in results if r is not None]


def recent_form(team_id, end_year, n=10):
    """Win% over this team's last n *completed* games this season, from its
    full ESPN schedule (each competitor has a 'winner' bool once a game is
    marked completed)."""
    resp = requests.get(
        f"{TEAM_URL}/{team_id}/schedule",
        params={"season": end_year},
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    events = resp.json().get("events", [])

    completed = []
    for event in events:
        competition = event["competitions"][0]
        if not competition["status"]["type"].get("completed"):
            continue
        this_team = next(
            (
                c
                for c in competition["competitors"]
                if c.get("team", {}).get("id") == team_id
            ),
            None,
        )
        if this_team is not None:
            completed.append((event["date"], bool(this_team.get("winner"))))

    completed.sort(key=lambda pair: pair[0])
    last_n = completed[-n:]
    if not last_n:
        return None
    wins = sum(1 for _, won in last_n if won)
    return wins / len(last_n)


def coach_record(team_id, end_year):
    """3-hop chain: team's coaches list -> coach detail -> regular-season
    record. Confirmed via direct testing that the record ref URL contains
    "/types/2/" for regular season vs "/types/3/" for playoffs — matches
    this file's own REGULAR_SEASON_TYPE convention. Returns None if any hop
    comes up empty (e.g. a brand-new expansion team with no coach history
    yet) rather than raising, since a missing coach record shouldn't fail
    the whole strength profile."""
    resp = requests.get(
        f"{CORE_API_URL}/seasons/{end_year}/teams/{team_id}/coaches",
        timeout=REQUEST_TIMEOUT,
    )
    resp.raise_for_status()
    items = resp.json().get("items", [])
    if not items:
        return None

    coach_resp = requests.get(items[0]["$ref"], timeout=REQUEST_TIMEOUT)
    coach_resp.raise_for_status()
    coach = coach_resp.json()

    regular_season_ref = next(
        (
            entry["record"]["$ref"]
            for entry in coach.get("records", [])
            if f"/types/{REGULAR_SEASON_TYPE}/" in entry.get("record", {}).get("$ref", "")
        ),
        None,
    )
    if not regular_season_ref:
        return None

    record_resp = requests.get(regular_season_ref, timeout=REQUEST_TIMEOUT)
    record_resp.raise_for_status()
    return record_resp.json().get("value")


def find_team_in_standings(standings_data, team_id):
    for conference in standings_data["conferences"]:
        for division in conference["divisions"]:
            for team in division["teams"]:
                if team["id"] == team_id:
                    return team
    return None


def made_playoffs_last_year(team_id, season_label):
    """Whether this team made the playoffs in the season before
    `season_label`. Uses playoffSeed <= 8 as a documented simplification —
    playoffSeed is a full 1-15 conference rank (every team gets one), not a
    playoffs-only flag, so it can't perfectly distinguish play-in winners
    (seeds 9-10 who won in) from play-in losers. Acceptable for a small,
    low-weight bonus factor."""
    start_year = int(season_label.split("-")[0]) - 1
    prev_label = f"{start_year}-{str(start_year + 1)[-2:]}"

    standings_data = fetch_standings(prev_label)
    team = find_team_in_standings(standings_data, team_id)
    if team is None or team.get("playoffSeed") is None:
        return False
    return int(team["playoffSeed"]) <= 8


@app.get("/teams/<team_id>/strength")
def team_strength(team_id):
    """The expensive, long-cacheable half of the prediction feature — team
    win%, recent form, coach record, made-playoffs-last-year, and raw
    per-player roster stats. Deliberately excludes injury status (see
    /teams/<id>/injuries) so that volatile data can refresh independently
    of this endpoint's long cache TTL."""
    season = request.args.get("season")
    if not season:
        return jsonify({"error": "season query param is required"}), 400
    try:
        end_year = season_end_year(season)
    except (ValueError, IndexError):
        return jsonify({"error": "season must look like '2024-25'"}), 400

    try:
        # fetch_espn_team()'s record is always *today's* record regardless of
        # which season is requested (confirmed: it ignores season entirely) —
        # fetch_standings(season) is the season-aware source of truth for a
        # team's win% in a specific season, already used for
        # made_playoffs_last_year below.
        standings_data = fetch_standings(season)
        team_standing = find_team_in_standings(standings_data, team_id)
        win_percent = float(team_standing["winPercent"]) if team_standing and team_standing.get("winPercent") else None

        roster = roster_impact_raw(team_id, end_year)
        recent = recent_form(team_id, end_year)
        coach_win_pct = coach_record(team_id, end_year)
        made_playoffs = made_playoffs_last_year(team_id, season)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    return jsonify(
        {
            "winPercent": win_percent,
            "recentFormWinPercent": recent,
            "coachWinPercent": coach_win_pct,
            "madePlayoffsLastYear": made_playoffs,
            "roster": roster,
        }
    )


@app.get("/players/bio")
def player_bio():
    name = request.args.get("name")
    if not name:
        return jsonify({"error": "name query param is required"}), 400
    try:
        bio = fetch_wikipedia_bio(name)
    except requests.RequestException as exc:
        # Surface transient failures (rate limit, timeout) as an error
        # instead of {} — the proxy layer only caches successful responses,
        # so this keeps a blip from being remembered as "no bio" forever.
        return jsonify({"error": f"Wikipedia request failed: {exc}"}), 502
    return jsonify(bio or {})


@app.get("/season-start/<season>")
def season_start(season):
    try:
        start_year = int(season.split("-")[0])
    except (ValueError, IndexError):
        return jsonify({"error": "season must look like '2024-25'"}), 400

    try:
        result = find_regular_season_opener(start_year)
    except requests.RequestException as exc:
        return jsonify({"error": f"ESPN request failed: {exc}"}), 502

    return jsonify(result)


if __name__ == "__main__":
    app.run(port=5001)
