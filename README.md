# RailGuide AI

An Indian Railways route analysis, seat availability, waitlist guidance, PNR status, and live running status web application built around [prompt.txt](./prompt.txt), powered by [RailKit](https://railkit.in/) and Google Gemini (`@google/genai`).

## Features

- **AI Concierge:** Natural language assistant following all RailGuide AI rules (live RailKit tool calls, multi-station city handling, Top Recommendation + comparison tables, `GNWL`/`RLWL`/`PQWL`/`TQWL` explanations, alternate date checks, and IRCTC booking disclaimers).
- **Trains & Seats:** Direct train search between stations with class (`1A`, `2A`, `3A`, `3E`, `SL`, `CC`, `EC`, `2S`) and quota (`GN`, `TQ`, `LD`, `SS`) availability, fare breakdowns, alternate date lookups, and 3-month punctuality delay history.
- **PNR & Waitlist Advisor:** 10-digit PNR status lookup with chart preparation status, passenger booking vs. current status, and waitlist confirmation likelihood decoding.
- **Live Status:** Real-time train running status timeline, live station arrival/departure boards (2/4/8 hours), and full train route schedules.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure API keys either in `.env` (see `.env.example`) or directly in the web app via **Setup Keys / Settings**:
   ```env
   RAILKIT_API_KEY=your_railkit_api_key
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.8-flash
   PORT=3001
   ```

3. Run in development (starts Express backend on `:3001` and Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```

4. Or build and serve in production:
   ```bash
   npm run build
   npm start
   ```
