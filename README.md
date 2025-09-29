AI Model Playground

Compare multiple LLMs side-by-side with live streaming, metrics (latency, tokens, estimated cost), persistent history, and robust error handling.
Frontend: Next.js (App Router) · Backend: NestJS · Provider: OpenRouter

✨ Features

Multi-model comparison (min 2 models, configurable via env)

Streaming outputs with per-model status badges (Live/Done/Error)

Performance & Cost panel (latency, token estimates, cost) shown above outputs

Persistent history (load, delete single, clear all)

Graceful error handling: timeouts, retries, rate-limit backoff, SSE reconnect

Cleaned markdown rendering to remove duplicated/garbled tokens

🧭 Repository Structure
ai-playground/
├─ README.md
├─ backend/                  # NestJS API
│  ├─ src/
│  │  ├─ main.ts             # CORS, bootstrap
│  │  ├─ app.module.ts
│  │  ├─ health.controller.ts
│  │  ├─ session.controller.ts
│  │  ├─ session.service.ts  # Orchestration, metrics, storage
│  │  ├─ storage.ts          # JSON file persistence
│  │  ├─ types.ts
│  │  └─ providers/
│  │     └─ openrouter.provider.ts
│  ├─ package.json
│  ├─ tsconfig.json
│  └─ .env.example
└─ frontend/                 # Next.js UI (App Router)
   ├─ app/
   │  ├─ page.tsx            # UI & logic
   │  ├─ globals.css
   │  ├─ components/ModelColumn.tsx
   │  └─ lib/ (sse, fetch retry, merging, cleaning)
   ├─ package.json
   ├─ tsconfig.json
   ├─ next.config.js
   ├─ tailwind.config.js
   └─ .env.example

⚙️ Local Development
Prerequisites

Node.js 18+

An OpenRouter API key (sk-or-v1_...) — create at https://openrouter.ai

1) Backend
cd backend
cp .env.example .env            # fill in OPENROUTER_API_KEY and CORS_ORIGIN
npm i
npm run build
npm start
# Verify health:
# open http://localhost:8080/health  -> { ok: true, ts: ... }

2) Frontend
cd frontend
cp .env.example .env.local      # set NEXT_PUBLIC_BACKEND_URL=http://localhost:8080
npm i
npm run dev
# Open http://localhost:3000


If you change any env var, restart the corresponding app.

🔐 Environment Variables
backend/.env.example
# (Railway/Render will inject PORT automatically in production)
PORT=8080

# Comma-separated list of allowed origins for CORS (no trailing slashes)
CORS_ORIGIN=http://localhost:3000,https://your-frontend.vercel.app

# At least two models (OpenRouter slugs)
MODEL_IDS=openrouter:meta-llama/llama-3.1-8b-instruct,openrouter:mistralai/mistral-7b-instruct

# Your OpenRouter API key (put the real key only in .env / platform secrets)
OPENROUTER_API_KEY=sk-or-v1_xxxxxxxxxxxxxxxxx

# Optional (display-only) pricing assumptions, USD per 1K tokens
PRICE_INPUT_USD_PER_1K=0.15
PRICE_OUTPUT_USD_PER_1K=0.60

# Provider timeout for streaming requests (ms)
OPENROUTER_REQUEST_TIMEOUT_MS=45000

# For provider attribution (optional)
FRONTEND_URL=https://your-frontend.vercel.app

frontend/.env.example
# Base URL of the backend (no trailing slash)
NEXT_PUBLIC_BACKEND_URL=http://localhost:8080


Do not commit secrets. Commit only .env.example. Keep .env, .env.local out of Git via .gitignore.

🚀 Deployment
Backend → Railway (or Render)

Push this repo to a public GitHub repository.

Railway → New Project → Deploy from GitHub → select this repo.

In the service Settings:

Root Directory (Monorepo): backend

Build Command: npm ci && npm run build (or) npm install --no-audit --no-fund && npm run build

Start Command: npm start

Variables (Service → Variables):

OPENROUTER_API_KEY=sk-or-v1_...
MODEL_IDS=openrouter:meta-llama/llama-3.1-8b-instruct,openrouter:mistralai/mistral-7b-instruct
CORS_ORIGIN=https://your-frontend.vercel.app,http://localhost:3000
PRICE_INPUT_USD_PER_1K=0.15
PRICE_OUTPUT_USD_PER_1K=0.60
OPENROUTER_REQUEST_TIMEOUT_MS=45000
FRONTEND_URL=https://your-frontend.vercel.app


Don’t set PORT on Railway; it injects one automatically.

Expose service to the web (Networking → Generate Domain).

Test health: https://<your-app>.up.railway.app/health → { ok: true }

Frontend → Vercel (or Netlify)

Vercel → New Project → Import Git Repository

Root Directory: frontend

Environment Variable:

NEXT_PUBLIC_BACKEND_URL=https://<your-backend>.up.railway.app


Deploy → you’ll get https://your-frontend.vercel.app

Back in Railway, ensure CORS_ORIGIN includes that exact Vercel URL (no trailing slash), then redeploy backend.

🔌 API Reference (Backend)

GET /health → { ok: true, ts } (probe)

POST /session/start → { id } (body: { prompt: string, models?: string[] })

GET /session/:id → session object (prompt, models, responses + metrics)

GET /session → list of recent sessions

DELETE /session/:id → { ok: boolean }

DELETE /session → { ok: true } (clear all)

GET /session/:id/stream → SSE stream of tokens & status events

Response metrics (per model): latencyMs, tokensInputEst, tokensOutputEst, costUSD, error (if any).

🧪 How Token/Cost Estimates Work

Token estimate: simple heuristic ≈ chars/4 for both input and output.

Cost estimate:

costUSD = (inputTokens * PRICE_INPUT_USD_PER_1K + outputTokens * PRICE_OUTPUT_USD_PER_1K) / 1000


Use env vars to match your chosen models’ public pricing (approximate).

🧹 Data Storage

The backend persists sessions to data.json (simple file store).

On ephemeral hosts (like Railway without volumes), history may reset on redeploy.

For production-grade persistence, swap storage.ts to a DB (SQLite/Postgres).

🛡️ Error Handling & Resilience

Backend: Retries on 429/5xx with exponential backoff; SSE parsing guarded.

Frontend: fetchWithRetry on network/429/5xx; SSE auto-reconnect (bounded).

CORS: Strict allow-list via CORS_ORIGIN (comma-separated, no trailing slashes).

🧰 Troubleshooting

“Failed to fetch” (frontend)

Ensure NEXT_PUBLIC_BACKEND_URL points to your https Railway URL (no trailing slash).

Add your Vercel domain to backend CORS_ORIGIN.

Redeploy both after env changes.

CORS error / Preflight blocked

Exact origin match is required; include:

CORS_ORIGIN=https://your-frontend.vercel.app,https://<preview>.vercel.app,http://localhost:3000


In main.ts, allowed methods/headers are enabled.

401 / “OPENROUTER_API_KEY missing”

Set OPENROUTER_API_KEY on Railway service Variables (no quotes, no spaces).

Redeploy and check logs.

404 model

The model slug may not be available to your key; swap to known-good slugs (e.g., Meta Llama 3.1 8B instruct + Mistral 7B instruct).

405 in browser

You opened a POST endpoint (e.g., /session/start) via GET. Only /health is GET-testable.

Railway build error (EBUSY)

Use npm install --no-audit --no-fund && npm run build as Build Command, or ensure package-lock.json exists if you keep npm ci.

✅ Submission Checklist

Live Demo

Frontend (Vercel) URL

Backend Health URL (/health)

Public GitHub Repo

Clean code, no secrets, with .env.example files

Documentation

This README with setup, env vars, and explanation

Deployment Targets

Frontend on Vercel (or Netlify)

Backend on Railway (or Render)

📄 License

MIT
