# Bus Service Management System (BSMS) — Database-Free Java Prototype

Full-stack, **database-free** prototype for the **Bus Service Management System (BSMS)** built from the approved SRS v1.0 (Anand Kishor, Techno Main Salt Lake).

## Project Structure

- `src/Main.java` — Pure Java 17 `HttpServer` serving `frontend/` and all `/api/*` REST endpoints
- `src/BsmsStore.java` — Thread-safe in-memory data store & business logic (no database required)
- `src/Models.java` — Domain models (`Bus`, `Stop`, `Route`, `Staff`, `Schedule`, `Telemetry`, `Booking`, `Notification`, `Feedback`)
- `src/JsonUtil.java` — Zero-dependency JSON parser and serializer
- `frontend/` — Responsive HTML5 / CSS3 / ES6 JS UI (interactive 2×2 seat map, QR SVG e-tickets, live GPS corridor map, charts)
- `docs/` — Static database-free build for direct **GitHub Pages** hosting (`localStorage` engine)
- `Dockerfile` — Container build for hosting the Java backend directly from GitHub on Render / Railway / Fly.io
- `.vscode/` — Pre-configured VS Code Java settings, build task (`Ctrl+Shift+B`), and launch profile (`F5`)

## SRS Functional Coverage (100% Barring Registration & Login)

1. **Bus, Route & Schedule Management (`1.2–1.4`, `3.2.5`)**: Add/update/delete buses, routes with stops, schedules with driver/conductor assignment & overlap conflict checks
2. **Bus Search & View Schedule (`1.5`, `3.2.1`)**: Search by source, destination, intermediate stops, travel date, and bus type
3. **Ticket Booking & Payment (`1.6–1.7`, `3.2.2`)**: Interactive seat map, atomic seat locking, UPI/Card/NetBanking/Cash + failure test, PNR & QR e-ticket, SMS/Email logs
4. **Ticket Cancellation & Refund (`1.8`, `3.2.3`)**: PNR/Phone lookup, tiered refund policy (90% / 75% / 50%), cut-off check, seat release
5. **Live Bus Tracking (`1.9`, `3.2.4`)**: Live SVG route map, next stop & ETA, `SIGNAL_LOST` handling, live GPS & delay simulator
6. **Feedback & Complaint Management (`1.10`)**: Submit ratings (1–5), feedback & complaints by PNR, and resolve complaints
7. **Operational Reports (`3.2.6`)**: Bookings, Revenue & Refunds, Occupancy, Delays, and Bus Performance + CSV download & Print/PDF

## Run Locally (Java 17, Zero Dependencies)

```bash
javac -d out src/*.java
java -cp out Main --port 8080
```

Then open **http://127.0.0.1:8080** (or press **`Ctrl+Shift+B`** / **`F5`** in VS Code).

## Deploy Database-Free on GitHub

### Option A: GitHub Pages (Static Web Hosting)
1. Push this folder to a GitHub repository (`main` branch).
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch**.
3. Select Branch **`main`** and Folder **`/docs`**, then click **Save**.

### Option B: Live Java Backend via GitHub (Render / Railway)
Connect your GitHub repository to Render or Railway — it automatically detects the included `Dockerfile` and starts `Main`.
