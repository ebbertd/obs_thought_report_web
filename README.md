# obs_thought_report_web

A local web app for logging "thought reports" as chapter markers in OBS during recording/streaming. A browser page collects group, pseudonym, and free-text annotations, sends chapter markers to OBS via the StreamUP Chapter Marker Manager plugin, and writes a per-user CSV log with both wall-clock and video-relative timestamps.

## Requirements

### OBS setup
1. **OBS Studio** (30+ recommended) running on the same machine.
2. **[StreamUP Chapter Marker Manager](https://github.com/StreamUPTips/obs-streamup-chapter-marker-manager)** plugin installed in OBS.
3. **WebSocket server enabled** in OBS: Tools → WebSocket Server Settings → Enable WebSocket Server (default port 4455).
4. **WebSocket password** — note the password (or set one) in the WebSocket Server Settings.

### Node
- **Node.js** LTS (20+) installed on the same machine as OBS.

### `.env` file
Create a `.env` in the project root:
```
OBS_WS_PASSWORD=your-obs-websocket-password
```
Optional overrides:
```
PORT=3000
OBS_WS_URL=ws://localhost:4455
```
On WSL (where OBS runs on the Windows host), `OBS_WS_URL` defaults to the detected Windows host IP; omit it.

## Run

### Linux / WSL
```bash
./start.sh
```
Opens the browser and runs the server in the foreground. Press Ctrl+C to stop.

### Windows
Double-click `start.bat`. Opens the browser and runs the server in the foreground. Press Ctrl+C to stop.

Then open `http://localhost:3000/chaptermarker.html` if the browser doesn't launch automatically.

## Usage

1. On first open, enter your **group** and a **pseudonym** (stored in the browser's localStorage; prompted once per browser).
2. Optionally type a thought in the textarea.
3. Click **Add Thought Report** (or press Enter in the textarea; Shift+Enter inserts a newline).
4. A chapter marker (`Thought Report #N HH:MM:SS`) is created in OBS, and a row is appended to the CSV.

## CSV output

One file per browser/device, written to `data/<uuid>.csv`:
```
group_id,speaker,uuid,timestamp_user,timestamp,text
G5,bob,fe3476a2-...,2026-08-10T02:51:29.778Z,00:00:41,lets try this
G5,bob,fe3476a2-...,2026-08-10T02:51:49.737Z,00:01:01,and again
```

| column | description |
|--------|-------------|
| `group_id` | Group entered at onboarding |
| `speaker` | Pseudonym entered at onboarding |
| `uuid` | Stable per-browser UUID (auto-generated) |
| `timestamp_user` | User wall-clock time at the moment of the report (UTC ISO 8601) |
| `timestamp` | Video-relative time `HH:MM:SS` from OBS (`GetRecordStatus`/`GetStreamStatus`). `NA` when neither recording nor streaming. |
| `text` | Annotation text (empty string if none) |

## Note

A former version of this project (branch `remote_tailscale`) exposed the same thought-report page over the internet via Tailscale Funnel, allowing OBS to run on one machine and reports to be submitted from a separate device.