# AI Model Playground (NestJS + Next.js)

A side-by-side **AI model comparison** playground with **real-time streaming**, **status indicators**, and **basic metrics (latency & cost estimates)**.

## Features
- One prompt ➜ **two or more models** respond **simultaneously** (parallel requests).
- **Streaming UI** with statuses: typing → streaming → complete/error.
- **Markdown rendering**, latency timing, and simple cost estimation.
- **Persistence** to JSON file for quick local runs (`backend/data.json`).
- Clean, deploy-ready structure and clear docs.

---

## Prerequisites
- Node.js **18+**
- An **OpenAI API key** (create at https://platform.openai.com/)
- (Optional) Railway/Render for backend deployment, Vercel/Netlify for frontend

---

## Local Setup

### 1) Backend
```bash
cd backend
cp .env.example .env
# Edit .env to add your OPENAI_API_KEY and (optionally) override MODEL_IDS
npm install
npm run build
npm start
# → http://localhost:8080
```

**`.env` keys**
```
PORT=8080
CORS_ORIGIN=http://localhost:3000
OPENAI_API_KEY=sk-...           # required
MODEL_IDS=gpt-4o-mini,gpt-4o-mini-2024-07-18  # at least 2 models
PRICE_INPUT_USD_PER_1K=0.15
PRICE_OUTPUT_USD_PER_1K=0.60
```

### 2) Frontend
```bash
cd ../frontend
cp .env.example .env   # default backend URL is http://localhost:8080
npm install
npm run dev
# → http://localhost:3000
```

---

## How It Works
- `POST /session/start` starts a comparison session with your prompt (and optional model override).
- The backend fans out requests **concurrently** to configured models and **streams** tokens via **SSE** (`/session/:id/stream`).
- Frontend subscribes to the stream and renders a **column per model** with status, live markdown, and final metrics.
- Final responses are saved in `backend/data.json`.

**Endpoints**
- `POST /session/start` → `{ id }`
- `GET  /session/:id` → returns session object
- `GET  /session` → list recent sessions
- `SSE  /session/:id/stream` → streaming events per model

---

## Deployment

### Backend (Railway/Render)
- Build command: `npm run build`
- Start command: `npm start`
- Env vars: `OPENAI_API_KEY`, `MODEL_IDS`, `CORS_ORIGIN`, `PORT`

### Frontend (Vercel/Netlify)
- Set `NEXT_PUBLIC_BACKEND_URL` to your backend URL
- Build: `next build`
- Start: `next start`

---

## Troubleshooting

**1. TS error: “not a module”**  
Make sure files aren’t truncated and TypeScript can find them. This repo includes **full files**.

**2. CORS issues**  
Set `CORS_ORIGIN` in backend `.env` to the frontend origin, e.g. `http://localhost:3000` or your Vercel URL.

**3. Streaming not updating**  
Ensure the browser can reach `GET /session/:id/stream`. Corporate proxies may block SSE.

**4. JSX error in Next.js layout**  
Use the provided `app/layout.tsx` which imports `Metadata` and `globals.css`.

**5. Model errors**  
Verify your `MODEL_IDS` are valid and your OpenAI key has access. Example: `gpt-4o-mini,gpt-4o-mini-2024-07-18`.

---

## License
MIT
