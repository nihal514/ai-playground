# 🚀 AI Model Playground

A simple app to compare multiple AI models side-by-side with live streaming, performance metrics, and history.

---

## 🔧 Setup

### Clone the repo
```bash
git clone https://github.com/nihal514/ai-playground
cd ai-playground
Backend setup
bash
Copy code
cd backend
cp .env.example .env
npm install
npm run build
npm start
Backend runs at: http://localhost:8080
Test: http://localhost:8080/health

Frontend setup
bash
Copy code
cd frontend
cp .env.example .env.local
npm install
npm run dev
Frontend runs at: http://localhost:3000

🌍 Deployment
Backend → Railway (set env vars, expose service, root directory = backend)

Frontend → Vercel (set NEXT_PUBLIC_BACKEND_URL to your backend URL, root directory = frontend)

🔐 Environment Variables
backend/.env.example
env
Copy code
OPENROUTER_API_KEY=sk-or-v1_xxxxx
MODEL_IDS=openrouter:meta-llama/llama-3.1-8b-instruct,openrouter:mistralai/mistral-7b-instruct
CORS_ORIGIN=http://localhost:3000,https://ai-playground-tau-seven.vercel.app/
PRICE_INPUT_USD_PER_1K=0.15
PRICE_OUTPUT_USD_PER_1K=0.60
OPENROUTER_REQUEST_TIMEOUT_MS=45000
FRONTEND_URL=https://ai-playground-tau-seven.vercel.app/
frontend/.env.example
env
Copy code
NEXT_PUBLIC_BACKEND_URL=http://localhost:8080
✅ Quick Test
Run both frontend and backend locally.

Open http://localhost:3000.

Enter a prompt and compare outputs from different models.
```

---

## 📘 Project Explanation

The **AI Model Playground** is a web app that lets you compare responses from multiple AI models side-by-side.  

- You enter a prompt once → see outputs from all models at the same time.  
- Responses are **streamed in real-time**, so you can watch them generate.  
- Above each result, you see **metrics** (latency, tokens used, estimated cost).  
- All prompts and responses are **saved as history**, with options to delete or clear.  
- Built with **Next.js (frontend)** and **NestJS (backend)**, using **OpenRouter** for models.  
- Deployable with **Railway** (backend) and **Vercel** (frontend).  


Application link:- https://ai-playground-tau-seven.vercel.app/
