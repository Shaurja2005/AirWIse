# Deployment & Local Startup Guide — AirWise

AirWise is a full-stack **Node.js 22 + Express** application that serves both the `/api/*` endpoints and the static frontend from `public/`.

---

## 1. Environment Variables & API Keys

| Variable | Required? | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | **No** (optional) | `""` | Get a key from [Google AI Studio](https://aistudio.google.com/apikey). When unset, AirWise uses the deterministic rules-based fallback (`source: "rules-fallback"`). |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Flash model used when `GEMINI_API_KEY` is set. |
| `PORT` | No | `8080` | HTTP port for the Express server. |
| `NODE_ENV` | No | `development` | Set to `production` when deploying. |

> Open-Meteo (geocoding and air-quality data) requires **no API key**.
> Never commit `.env` to git (it is git-ignored). Use `.env.example` as a template.

---

## 2. Local Server Startup

### Prerequisites
- Node.js `>= 22`
- `npm ci` (run once to install dependencies)

### Option A — Development mode (hot reload)
```powershell
cd e:\projects\airWise
npm ci
copy .env.example .env   # optional: add GEMINI_API_KEY inside .env
npm run dev
```
Open **http://localhost:8080**.

### Option B — Production build locally
```powershell
cd e:\projects\airWise
npm run build
```
Start **without** `.env` (rules-based fallback mode):
```powershell
npm start
```
Start **with** `.env` loaded (AI-personalised mode when `GEMINI_API_KEY` is set):
```powershell
node --env-file=.env dist/server/index.js
```

### Verify local server health
```powershell
Invoke-RestMethod http://localhost:8080/api/health
Invoke-RestMethod http://localhost:8080/api/ready
```
- `/api/health` returns `{"status":"ok","version":"1.0.0","uptimeS":...}`.
- `/api/ready` returns `{"llm":"configured","cache":{"size":0}}` (or `"llm":"absent"` without a key).

### Full verification suite
```powershell
npm run verify   # lint + typecheck + test:cov + build + audit:ci
npm run eval     # offline 12-scenario prompt/fallback evaluation
```

---

## 3. Run Locally with Docker

```bash
docker build -t airwise:local .
docker run --rm -p 8080:8080 -e PORT=8080 airwise:local
```
To pass a Gemini key into the container:
```bash
docker run --rm -p 8080:8080 -e PORT=8080 -e GEMINI_API_KEY="your-key" airwise:local
```

---

## 4. Deploy to Google Cloud Run (Recommended)

### One-time project & secret setup
```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com

# Store GEMINI_API_KEY in Secret Manager (never commit it)
printf "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=-
```

### Deploy using `scripts/deploy.sh` (or run directly)
```bash
bash scripts/deploy.sh
```
Or run the exact `gcloud` command directly:
```bash
gcloud run deploy airwise \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,GEMINI_MODEL=gemini-3.8-flash \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --memory 256Mi \
  --cpu 1 \
  --concurrency 80 \
  --min-instances 0 \
  --max-instances 5
```

### Post-deploy smoke test
Replace `<SERVICE_URL>` with the URL printed by Cloud Run:
```bash
curl -fsS "<SERVICE_URL>/api/health"
curl -fsS "<SERVICE_URL>/api/ready"
curl -fsS "<SERVICE_URL>/" | head -n 5
```

---

## 5. Deploy to Vercel

AirWise includes [vercel.json](file:///e:/projects/airWise/vercel.json) and [api/index.ts](file:///e:/projects/airWise/api/index.ts) so Vercel serves `public/` from its CDN and routes `/api/*` to the Express serverless function.

### Dashboard settings ("Build and Output Settings")
When importing the GitHub repo in Vercel:
- **Framework Preset:** `Other`
- **Build Command:** `npm run build` *(override toggle ON)*
- **Output Directory:** `public` *(override toggle ON)*
- **Install Command:** `npm ci` *(override toggle ON)*

### Environment Variables in Vercel
Add these under **Project Settings → Environment Variables**:
- `NODE_ENV` = `production`
- `GEMINI_MODEL` = `gemini-3.8-flash`
- `GEMINI_API_KEY` = `<your-key>` *(optional — omit to use rules-based fallback)*

### Or deploy via Vercel CLI
```bash
npm i -g vercel
vercel --prod
```

> **Note on serverless state:** On Vercel, each serverless invocation may run in a separate stateless instance, so the in-memory LRU cache (`airCache` / `planCache`) and per-instance rate limiter do not share state across cold starts. For full persistent in-memory caching and single-container execution, use **Google Cloud Run** (§4).

---

## 6. Other Node PaaS Panels (Render / Railway)

If deploying to a persistent Node.js container host (Render, Railway, Fly.io):
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** `NODE_ENV=production`, `GEMINI_MODEL=gemini-3.8-flash`, `GEMINI_API_KEY=<your-key>` *(optional)*
