# CloudWise

**Student:** [Your Full Name] · **Roll Number:** `2500320101231` · **Problem Chosen:** `2 — CloudWise`  
Service-model advisor, ABES Cloud cost comparator, and 24-hour auto-scaling simulator for startups.

---

## System Parameters

Every official value from **Problem 2 · CloudWise (Page 1)** is centralized in one file so it can be audited or modified live during the viva: **`src/config/cloudwise.ts`**.

| Parameter | Official Value | Config Key |
|---|---|---|
| Target utilisation | `70%` per instance | `SYSTEM_PARAMS.targetUtilisation = 0.7` |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMS.minInstances = 1` |
| Scale-up delay | `1 hour` (new instance serves traffic from next hour) | `SYSTEM_PARAMS.scaleUpDelayHours = 1` |
| Billing month | `30 days` (`720 hours`) | `SYSTEM_PARAMS.daysPerMonth = 30`, `hoursPerMonth = 720` |

**Official sizing formula:**
`instances_needed(h) = max(minInstances, ceil(requests_per_second(h) / (instance_capacity × targetUtilisation)))`

**Roll number note:** The attached Problem 2 (CloudWise) PDF states *"Every student builds with these same values"* and contains no roll-number formula for parameter overrides. Roll number `2500320101231` is served directly in `GET /health`.

---

## Technical Architecture

![CloudWise Architecture Diagram](./docs/architecture-diagram.png)

| Layer | Where It Runs | Service Model | Why This Choice |
|---|---|---|---|
| **Frontend (UI)** | Vercel Hobby (Next.js 15 App Router + Edge CDN) | **PaaS** | Zero OS/server maintenance, automatic HTTPS, global CDN caching, and instant git-based previews. |
| **Backend (API)** | Vercel Serverless Functions (Next.js Route Handlers) | **PaaS (FaaS)** | Stateless request-scoped functions scale automatically on traffic spikes and scale to zero when idle. |
| **Database** | Neon Free Postgres (or Supabase Free Postgres) | **PaaS (DBaaS)** | Managed TLS PostgreSQL storing `scenarios` and `users` outside app memory/disk so redeploys lose zero data. |
| **Object Storage** | Not required (PDF reports generated client-side via `jsPDF`) | N/A | Keeps architecture lean and avoids unnecessary storage dependencies. |
| **Source Control / CI** | GitHub Public Repository | **SaaS** | Managed version control with steady commits; Vercel injects `VERCEL_GIT_COMMIT_SHA` for `GET /health`. |
| **Plain-English AI (Optional)** | Hugging Face Inference API (`HF_API_TOKEN`) | **SaaS** | Free card-free LLM extraction with transparent local rule-based NLP fallback when no token is configured. |

**Stateless design:** Nothing important lives in server memory or local disk. Sessions use HMAC-SHA256 signed HttpOnly cookies (`SESSION_SECRET`) and scenarios persist exclusively in PostgreSQL.

---

## Proof of Zero Cost

| Service | Free Tier Plan Used | Card Entered? |
|---|---|---|
| Vercel | Hobby Free (100 GB bandwidth, 100k function calls/mo) | No |
| Neon Postgres (or Supabase) | Free Tier (1 GB storage / 500 MB Postgres, scale-to-zero) | No |
| GitHub | Free Public Repository | No |
| Hugging Face (optional) | Free Inference API (`HF_API_TOKEN`, no card required) | No |

**Zero-cost confirmation:** No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan was started.

---

## Scaling to 800 Users

If all **800 students** open CloudWise at the exact same moment:

1. **What stays healthy first:** Static UI assets, CSS, JS bundles, and charts are served from **Vercel's Edge CDN** and absorb 800 concurrent visitors easily. `POST /api/estimate` is pure CPU math (<5 ms per call) with zero shared state, so serverless instances scale out horizontally.
2. **What fails first (bottleneck):** **Database connections and Neon/Supabase free-tier cold start or connection pool limits** during simultaneous `GET /scenarios` or `POST /api/scenarios` bursts, plus external `POST /api/ai-parse` rate limits on the free Hugging Face router.
3. **How elasticity handles it:**
   - Serverless backend functions auto-scale horizontally per request without manual VM provisioning.
   - Neon Serverless Postgres scales compute up from zero automatically; switching `DATABASE_URL` to a pooled endpoint (PgBouncer / Neon `-pooler` hostname) prevents connection exhaustion at 800 concurrent requests.
   - `GET /api/config` and template estimates can be cached at the CDN edge (`Cache-Control: s-maxage=60`), reducing DB load to only real saves/reads.
   - `POST /api/ai-parse` degrades gracefully to the zero-latency local NLP parser if the free LLM hits rate limits.

---

## Setup and API

### Local Setup

```bash
git clone <YOUR_PUBLIC_GITHUB_REPO_URL>
cd Cloud-Hackathon-2026
npm install
cp .env.example .env.local
# Fill DATABASE_URL (Neon or Supabase Postgres) and SESSION_SECRET in .env.local
npm run db:init
npm run db:seed    # optional: seeds evaluator account if EVALUATOR_EMAIL/PASSWORD are set
npm run dev        # http://localhost:3000
```

Run automated tests and production build verification:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

### Environment Variable Names (from `.env.example`)

- `DATABASE_URL` — Neon or Supabase Postgres connection string (`postgresql://...?sslmode=require`)
- `SESSION_SECRET` — Random 16+ char secret for HMAC-signed stateless session cookies
- `HF_API_TOKEN` — *(Optional)* Free Hugging Face token for LLM workload extraction
- `HF_MODEL_ID` — *(Optional)* Hugging Face model ID (defaults to `Qwen/Qwen2.5-7B-Instruct`)
- `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD`, `EVALUATOR_NAME` — *(Optional)* Used only by `scripts/seed.mjs`
- `GIT_COMMIT_SHA` — *(Optional)* Overrides commit SHA returned by `GET /health`
- `NEXT_PUBLIC_APP_URL` — *(Optional)* Base URL for generated `/scenario/{id}` share links

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Mandatory check returning `{ "roll_no": "2500320101231", "problem": 2, "commit": "<7-char>" }` |
| `GET` | `/api/config` | Returns `SYSTEM_PARAMS`, `ABES_RATE_CARD`, `DECISION_RULES`, and runtime capabilities |
| `POST` | `/api/estimate` | Computes recommendation, 5-model monthly costs, 24h elasticity simulation, mixed plan & break-even |
| `GET` | `/api/scenarios` | Lists saved scenarios from Postgres (supports `?q=` search and `?limit=`) |
| `POST` | `/api/scenarios` | Validates workload, recomputes authoritative estimate server-side, saves to Postgres, returns share URL |
| `GET` | `/api/scenarios/:id` | Fetches one saved scenario JSON by ID |
| `DELETE` | `/api/scenarios/:id` | Deletes a scenario (owner or evaluator auth required for owned scenarios) |
| `POST` | `/api/ai-parse` | Extracts workload form JSON from plain English (Hugging Face or deterministic NLP fallback) |
| `POST` | `/api/auth/login` | Authenticates user and sets stateless HttpOnly cookie |
| `POST` | `/api/auth/register` | Creates new user with `scrypt` salted password hash |
| `POST` | `/api/auth/logout` | Clears session cookie |
| `GET` | `/api/auth/me` | Returns authenticated user or `null` |

### Sample `POST /api/estimate` Request

```bash
curl -X POST https://<YOUR_DEPLOYED_URL>/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CampusBite Food Delivery",
    "users": 1200,
    "trafficCurve": [40,25,15,10,10,18,35,70,95,110,160,290,420,380,210,130,160,250,390,520,490,340,180,85],
    "storageGb": 350,
    "dataOutGb": 900,
    "osControlNeeded": false,
    "dataMustStayOnCampus": false
  }'
```

---

## Important Links

- **Live Demo (Frontend):** `<DEPLOY_ON_VERCEL_AND_PASTE_URL>`
- **Health Check Endpoint:** `<DEPLOY_ON_VERCEL_AND_PASTE_URL>/health`
- **Public GitHub Repository:** `<PUSH_TO_GITHUB_AND_PASTE_URL>`
- **Demo Video (2–3 min):** `<RECORD_UNLISTED_YOUTUBE_OR_DRIVE_URL>`
- **Architecture Diagram:** [`docs/architecture-diagram.png`](./docs/architecture-diagram.png)

---

## Declaration

I declare that this project is my own individual work submitted for ABES Cloud Hackathon 2026 (Problem 2: CloudWise, Roll No. `2500320101231`), and that I understand and can explain every file and make live changes during the viva.

**AI tools used and what for:** Google Antigravity AI coding assistant was used for architecture scaffolding, code generation, automated test writing, and documentation drafting. All system parameters, ABES Cloud rate card values, calculations, and outputs were verified locally against the official Problem 2 specification.
