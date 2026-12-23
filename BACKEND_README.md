# MAXBOX SQLite backend

This local backend stores game data in SQLite and runs maintenance in a background thread.

## 10 data tables

`database.sql` creates 10 tables:

1. `pilots`
2. `pilot_profiles`
3. `pilot_sessions`
4. `game_runs`
5. `run_events`
6. `leaderboard_scores`
7. `pilot_settings`
8. `achievements`
9. `pilot_achievements`
10. `audit_log`

This is a local prototype. It does not provide production authentication or public-server security.

## Start

From this folder:

```powershell
python backend.py
```

The default database is `maxbox.db`, and the API listens on `http://127.0.0.1:8787`.

Useful endpoints:

- `GET /api/health`
- `GET /api/leaderboard?limit=10`
- `POST /api/pilot` with JSON `{"name":"Pilot"}`
- `POST /api/score` with JSON `{"pilot_id":1,"score":500}`

## Background process

The Python process is the background data/maintenance service. It can be left running in a terminal; on Windows it can be started without opening a visible terminal using:

```powershell
Start-Process python -ArgumentList 'backend.py' -WindowStyle Hidden
```

Stopping it requires the normal process stop/Task Manager method for the Python process. For a production Windows service or scheduled task, the script can be wrapped with NSSM or Windows Task Scheduler.

The browser code does not automatically call this API yet. It currently uses `localStorage`; connect `login.js` and `game.js` to these endpoints when you want server-backed accounts and scores.
