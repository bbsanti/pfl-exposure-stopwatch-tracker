# PFL Exposure Tracker

This is a local-first fight exposure stopwatch. It keeps each fight attached to its match-card data, restores saved work after the browser closes, supports corrections after a fight, and can continuously update a formatted Google Sheet.

## Start the tracker

Double-click `index.html` in Chrome or Edge. The older `stopwatch_v2.html` entry point remains available locally. For the most predictable browser permissions, you can instead serve this folder locally:

```powershell
python -m http.server 8765
```

Then open `http://localhost:8765/`.

On first launch, enter the event details and either:

- choose an event from the built-in **Today**, **Yesterday**, or **Upcoming** PFL schedule;
- paste one `Fighter A vs Fighter B` matchup per line;
- import a CSV, JSON, or text file; or
- paste an official `https://pflmma.com/event/...` page as a fallback.

The event browser reads the official PFL schedule through the same Apps Script bridge used for Sheets. Choosing an event fills its name, advertised date, venue, source URL, and currently published bouts. The listing is cached for five minutes; use **Refresh** for an immediate check. If a future event has no published card yet, its event details can still be used and fights can be added manually.

Refreshing the same event preserves its measured bouts. Choosing a different official event asks for confirmation; saving it starts a new session/report identity and clears event-specific issues so the previous Google report is not overwritten. If the previous event has not synced yet, download a backup before switching.

## Timing model and hotkeys

`Total eligible` is the full window in which the partner should appear. **Thomas Style** is on by default: starting On-screen also starts Total eligible, and stopping Total eligible also stops On-screen. Turn the toggle off in Settings to make the two controls start and stop independently. Starting Total alone and stopping On-screen alone remain independent. In either mode, if On-screen reaches the 100% boundary while Total eligible is paused, Total eligible starts automatically and both timers advance together, so a fight and the event total never exceed 100% exposure. `Not visible` is total minus on-screen.

| Key | Action |
| --- | --- |
| `W` | Start total and on-screen together |
| `Q` | Stop all timers |
| `1` | Toggle total eligible; Thomas Style also stops on-screen when total stops |
| `2` | Toggle on-screen; Thomas Style starts total immediately, otherwise total starts at the 100% boundary |
| `R` | Reset the selected fight after confirmation |
| `C` | Stop and save the selected fight |
| `H` | Open the press history for the selected fight |
| `Shift+C` | Stop, save, and move to the next fight |

The browser checkpoints a running timer every second and after every state change. If the page or browser closes while timing, the most recent checkpoint is restored **paused**, so time while the app was closed is never added.

## Publish as a free GitHub Pages web app

The frontend is ready for GitHub Pages. `index.html`, `stopwatch_v2.css`, and `stopwatch_v2.js` are the hosted application; `.nojekyll` disables unnecessary Jekyll processing. The supplied `.gitignore` keeps the configured Apps Script backend, reports, spreadsheets, backups, local logos, and temporary files out of a new public repository.

1. Before changing from the local file to the hosted URL, choose **Download backup**. Browser storage cannot transfer between those addresses automatically.
2. Create a new public GitHub repository and commit this folder. Review the staged files before pushing; the public app should contain `index.html`, `stopwatch_v2.css`, `stopwatch_v2.js`, `.nojekyll`, `.gitignore`, and optionally this README.
3. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, then publish the root of `main`.
4. Open `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.
5. Choose **Restore backup** to carry an earlier session across. The Apps Script URL and sync key arrive prefilled from the published defaults, so **Test connection** should succeed without typing anything. Backups still exclude the key, and a restored backup falls back to the published default.

The hosted app namespaces its browser-storage keys by hostname and repository path so multiple GitHub Pages projects do not overwrite one another. The local `file://` entry continues using the original storage key, preserving existing local sessions. Data remains specific to each browser and device; Google Sheets is currently an export/sync destination, not a source used to rebuild the stopwatch on a different device.

The published app deliberately ships the Apps Script `/exec` URL and sync key as `DEFAULT_APPS_SCRIPT_URL` and `DEFAULT_SYNC_KEY` in `stopwatch_v2.js`, so an operator can open the page and pull a fight card with no setup. Because GitHub Pages serves that file to everyone, **both values are public**: anyone who views source can write to the deploying account's Sheets and Drive through the bridge. Rotating the key does not change this while the replacement also ships in the source — the meaningful protections are the deployment's own access settings and the Drive folder it writes into. `google_apps_script.gs` stays in `.gitignore` so the backend copy is never committed. GitHub's setup instructions are available in the [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart).

### Continue a session in another browser

Every session carries a **Session ID**, shown under **Settings > Session identity** with a **Copy** button and written to the report sheet next to `Session ID` in the header block. Paste that ID into the **Resume** field in another browser (or the same one after clearing storage) to reload the event, its match card, measured fights, press history, and issues, and to keep updating the same Google Sheet rather than starting a second workbook.

Resume reads the snapshot the bridge stored on the session's last sync, so anything measured after that sync but never synced is not part of it. Sync at least once from the original browser before moving. Resuming replaces whatever is currently in the receiving browser, so download a backup there first if it holds anything you need. The bridge keeps one `session_<hash>.json` file per session in the configured Drive folder and rewrites it in place on every sync.

### Press history and mistimed fights

Every timer press on a fight is recorded with the time it happened and the totals the fight held at that moment: starts, stops, the automatic start at the 100% boundary, saves, resets, and earlier rewinds. Open it with **Press history** or `H` for the selected fight, or **History** on any row of the results table. A picker inside the dialog switches between fights, so the history of an already saved fight stays available for the whole event.

This is the recovery path for a timer left running by accident. Choose the last press that was correct and the fight is set back to the totals it had at that instant; anything timed after that point is discarded. Correcting a saved fight leaves the running timers untouched, so a fix made mid-event does not disturb the fight currently being measured. The adjustment is itself recorded, bumps the fight revision, and syncs to Google Sheets like any other edit. Each fight keeps its most recent 50 presses, oldest dropped first, so a long event cannot grow the snapshot to a size that slows live syncing.

### Exposure alerts and pace balance

Settings includes a **Required minimum** and a higher **Warning clears at** percentage. Measured fights, the live exposure card, and the weighted event total are red below the required minimum, amber from the minimum up to the warning threshold, and green at or above the warning threshold. Unmeasured fights remain neutral. The defaults are 65% required and 72% warning, and Google Sheets receives the configured values so its exposure colors match the stopwatch.

Because future fight duration and exposure cannot be predicted, the summary reports a signed exposure-time balance instead of a final-event forecast: `on-screen − (required percentage × eligible time)`. A negative value is time behind the minimum pace; a positive value is the current cushion. Only the weighted event total determines whether the exposure requirement is met; individual fight percentages are color-coded inside the stopwatch for reference only, while the finished event report remains neutral. Whenever the event total is below the required minimum, the app uses the configured warning percentage as the next-fight recovery pace. The requirement lists **Ad Time** and **Fight Time** in `MM:SS`. If the next fight is shorter than the calculated fight time, the unmet requirement carries into later fights.

## Connect Google Sheets

A small Apps Script web app performs the authorized write, so no Google account credentials ever reach the browser. The published frontend does carry the `/exec` URL and sync key as defaults, which are public — see the GitHub Pages section above.

1. Go to [Google Apps Script](https://script.google.com/) and create a project.
2. Replace the starter code with the full contents of `google_apps_script.gs`.
3. Change `CONFIG.SYNC_KEY` to a long, private random value. Leave `CONFIG.SPREADSHEET_ID` blank to let the script create one report workbook per tracker session, or set it to an existing workbook ID. To keep reports in a specific Drive folder, set `CONFIG.FOLDER_ID` to the ID after `/folders/` in that folder's URL; leave it blank to use My Drive. Existing remembered reports move there on their next sync.
4. Choose **Deploy > New deployment > Web app**.
5. Set **Execute as** to yourself and grant access only to the intended users. Deploy and authorize the requested Sheets/Drive and external-request access.
6. Copy the deployed URL ending in `/exec`.
7. In the tracker, open **Settings**, paste the URL and the same sync key, then choose **Test connection** and **Save settings**. Skip this when `DEFAULT_APPS_SCRIPT_URL` and `DEFAULT_SYNC_KEY` in `stopwatch_v2.js` already point at your deployment; update those constants instead and both fields prefill on every fresh load.

If adding `FOLDER_ID` to an existing deployment produces a Drive authorization error, select `authorizeDriveAccess` in the Apps Script function dropdown and run it using the same Google account that deployed the web app. On the permission screen, allow the requested Google Drive access, then run the helper again if the first execution stopped at the permission prompt. The helper creates a temporary test file, verifies it can move that file into the configured folder, and immediately trashes it. After it logs `Full Drive access authorized`, retry **Sync now** in the tracker. The authorization grant alone does not require a new deployment; publish a new deployment version only when the web-app code itself changed.

Every explicit fight save, edit, match-card change, or issue change sends an idempotent full snapshot. The script updates the same exposure, issues, and email-copy tabs instead of appending duplicates. Production notes can optionally be attached to the current fight; their matchup is retained in backups, displayed in the finished report, and written to the `Matchup` column on the `Issues` tab. The app shows pending, verified, and error states, and retries a queued update when connectivity returns.

Report workbooks use the name `MM.DD.YY_PFL_EventName_Exposure_Report` (for example, `06.27.26_PFL_SanDiego_Exposure_Report`). Their three tabs are named exactly `Exposure_Report`, `Issues`, and `Email_Copy`. `Email_Copy` contains a ready-to-paste event exposure summary in column A, with blank rows between measured fights. Previously created app-owned workbooks and recognizable legacy report tabs are migrated on their next successful sync. If a remembered workbook contains an incompatible legacy tab, the app leaves it untouched, forgets its saved ID, and creates a fresh report instead. Moving a remembered report workbook to Trash has the same reset effect. Because those tab names are fixed, leave `CONFIG.SPREADSHEET_ID` blank when tracking separate events unless the configured workbook is dedicated to one event.

The `/exec` URL and sync key are public whenever they ship in the published frontend; keep them private only if you remove those defaults. If you edit the Apps Script code later, create a new deployment version so the public `/exec` endpoint receives the update. This is especially important when adding the event browser to an older deployment: the existing `/exec` URL will not expose the new `events` action until a new version is published.

## Finished output and backups

- **View report** opens a neutral, exposure-only finished report with the configured **Partner** and no threshold color coding, missing-time, eligible-time, or production-issue sections. Per-fight exposure time is shown as `MM:SS`, while total exposure is shown as `HH:MM:SS`.
- **Save PDF + Drive** generates the report once, downloads it locally, and uploads the same file to `CONFIG.FOLDER_ID` using the `MM.DD.YY_PFL_EventName_Exposure_Report.pdf` naming convention. A later upload for the same event replaces the prior app-uploaded PDF. If `FOLDER_ID` is blank, the PDF is placed in My Drive; if the connection is unavailable—or the PDF exceeds the 5 MB upload limit—the local download is preserved.

PDF generation and upload run only when **Save PDF + Drive** is clicked. They are not included in autosave or routine Google Sheets sync, so normal stopwatch performance is unchanged; the explicit PDF action may take a few seconds while the browser renders and uploads the file.
- **Download CSV** exports raw seconds, missing time, per-fight exposure, and a weighted event total.
- **Download backup** saves the entire local event as JSON without the private sync key.
- **Restore backup** reloads an earlier JSON backup for review; it does not automatically overwrite the Google Sheet.
- Fight times and notes remain editable from the results table.

The overall percentage is always `sum(on-screen) / sum(total)`, not an average of the fight percentages.

## Files

- `index.html` — GitHub Pages and canonical application entry point
- `stopwatch_v2.html` — legacy local entry point
- `stopwatch_v2.css` — responsive tracker and report design
- `stopwatch_v2.js` — timers, persistence, imports, editing, exports, and sync client
- `google_apps_script.gs` — Google Sheets bridge, official PFL schedule browser, and card importer
- `.gitignore` — prevents private configuration and generated event files from entering a new public repository
- `.nojekyll` — publishes the static application directly on GitHub Pages
