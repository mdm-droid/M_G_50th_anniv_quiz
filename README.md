# 50th Golden Anniversary Trivia

A live Jackbox / Kahoot-style trivia web app built with **React + Vite + Tailwind CSS** and **Supabase Realtime**, designed for **50–100+ guests** playing from their phones while watching a shared TV/projector screen.

## Features
- **Host / Big Screen (`#/host`)**: Auto-generated 4-letter room code + scannable QR code, live guest lobby, countdown timer, live vote counter, animated answer reveal bar chart, top-10 leaderboard, celebratory golden podium + confetti, and Web Audio chimes.
- **Player / Phone View (`#/`)**: No logins needed — scan the QR code or enter the room code + name, tap answers on mobile, see instant speed-bonus scores, streaks, and live rank. Automatically reconnects if a phone refreshes or goes to sleep.
- **Kahoot-Style Speed Scoring**: Calculated server-side in Postgres (`1,000 pts` for an instant correct answer down to `500 pts` at the buzzer).
- **Local Preview Mode**: Works across browser tabs immediately even before Supabase keys are added.

---

## 1. Run Locally Right Now (Preview Mode)
```bash
npm install
npm run dev
```
1. Open the local URL in one tab and click **Host Screen** (default PIN: `1976`).
2. Open the local URL in 1–2 other tabs, enter the 4-letter room code + a name, and play through the sample questions!

---

## 2. Customize Your Parents' Photo & Questions
1. **Landing Page Image**: Drop your photo into `public/anniversary-photo.jpg` (or update `heroImagePath` in `src/data/questions.ts`).
2. **Names & Questions**: Edit `EVENT_CONFIG` and `QUIZ_QUESTIONS` in `src/data/questions.ts`. Each question takes a `prompt`, 4 `options`, `correctIndex` (`0`–`3`), optional `durationSec` (defaults to `20`), and optional `funFact` shown on the big screen during reveal.

---

## 3. Connect Your Supabase Project (Live Multi-Phone Mode)
1. Open your Supabase project → **SQL Editor**.
2. Paste and run the entire contents of `supabase/schema.sql`.
   - Creates `games`, `players`, `answers`, private `game_hosts` / `game_question_keys` tables, RLS policies, scoring RPC functions, and enables Realtime.
3. Copy `.env.example` to `.env` and fill in your credentials from **Project Settings → API**:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   VITE_HOST_PIN=1976
   ```
4. Restart `npm run dev` — the Local Preview banner will disappear and real phones can now join!

---

## 4. Deploy to GitHub Pages
1. Push this repo to GitHub on the `main` branch.
2. In your GitHub repo, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Go to **Settings → Secrets and variables → Actions** and add these Repository Secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_HOST_PIN` (optional, defaults to `1976`)
4. Push to `main` (or trigger **Actions → Deploy to GitHub Pages**). Your quiz will be live at `https://<your-username>.github.io/<repo-name>/`!
