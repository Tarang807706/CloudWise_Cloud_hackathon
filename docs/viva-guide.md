# CloudWise — 3-Minute Viva Cheat Sheet

## 1. Where Every Key File Lives

| Topic | File Path | Key Function / Export |
|---|---|---|
| Single config file (parameters + rate card + rules) | `src/config/cloudwise.ts` | `SYSTEM_PARAMS`, `ABES_RATE_CARD`, `DECISION_RULES` |
| Core pricing, elasticity, mixed plan, break-even | `src/lib/engine.ts` | `computeInstancesNeeded`, `simulateElasticity`, `optimizeMixedPlan`, `computeBreakEven`, `runCloudWiseEstimate` |
| Input validation (Zod) | `src/lib/validation.ts` | `workloadInputSchema`, `saveScenarioSchema` |
| Mandatory health check | `src/app/health/route.ts` | `GET /health` returning `{ roll_no, problem, commit }` |
| Cost estimator API | `src/app/api/estimate/route.ts` | `POST /api/estimate` |
| Cloud DB CRUD | `src/lib/db.ts` + `db/schema.sql` | `listScenarios`, `createScenario`, `getScenarioById`, `deleteScenarioById` |
| Stateless Auth | `src/lib/auth.ts` | `hashPassword` (scrypt), `createSessionToken` (HMAC-SHA256 cookie) |
| AI Bonus parser | `src/lib/ai-parser.ts` | `parseWorkloadFromText` (HF API + deterministic fallback) |
| Vector PDF export | `src/lib/pdf-export.ts` | `exportScenarioPdf` (client-side `jsPDF`) |

## 2. How to Make a Live Parameter Change (Common Viva Ask!)

Example: *"Change target utilisation from 70% to 80% (or scale-up delay from 1 hour to 2 hours) and redeploy."*

1. Open `src/config/cloudwise.ts`
2. Change `targetUtilisation: 0.7` → `0.8` (or `scaleUpDelayHours: 1` → `2`)
3. Save, run `git commit -am "Update targetUtilisation to 0.80" && git push`
4. Vercel auto-redeploys in ~30 seconds; `GET /health` automatically updates to the new commit SHA, and `/`, `/how-we-decide`, `POST /api/estimate`, and PDF exports ALL reflect the new value immediately!

## 3. Core Viva Questions & Crisp Answers

- **Why is there no roll-number override formula?**  
  The official Problem 2 PDF says *"Every student builds with these same values"* (`70%`, `min 1`, `1h delay`). Roll number `2500320101231` appears in `GET /health`.
- **Why does `computeInstancesNeeded` subtract `1e-9` before `Math.ceil`?**  
  To avoid IEEE-754 floating-point bugs: `140 / (200 * 0.7)` can evaluate to `1.0000000000000002`, which naive `Math.ceil` wrongly turns into `2` instead of `1`.
- **Why do all three IaaS VMs give similar prices?**  
  ₹4/100 = ₹8/200 = ₹16/400 = **₹0.04 per req/s-hr**. Savings come from smaller rounding granularity (Small wastes less capacity per `ceil` step).
- **Explain the Mixed Plan math in one sentence.**  
  Reserved costs `0.6 × 24 = 14.4` on-demand hours per day, so reserving the `k`-th instance saves money whenever traffic demands `>= k` instances for **15 or more hours/day**.
- **Is the app truly stateless?**  
  Yes — no in-memory scenario arrays, no local disk writes. Scenarios live in Neon/Supabase Postgres; login sessions live in HMAC-signed HttpOnly cookies; PDFs are rendered inside the browser.
- **What happens if 800 students open the app at once?**  
  Vercel's Edge CDN serves static UI; stateless serverless functions auto-scale horizontally for `/api/estimate`; the first bottleneck is DB connection pooling (solved with Neon pooled URL `-pooler`) and free Hugging Face API rate limits (gracefully falls back to local NLP parser).
