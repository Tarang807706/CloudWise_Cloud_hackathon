# CloudWise — Google Form Submission Checklist

Use this checklist when filling the official CSE 3 Google Form before Hour 48.
**Never fabricate URLs** — fill the `<...>` placeholders ONLY after deploying and verifying!

| Form Field | Value to Enter |
|---|---|
| University roll number | `2500320101231` |
| Full name | `<YOUR_FULL_NAME>` |
| Section | `CSE 3` |
| Problem chosen | `2 CloudWise` |
| Deployed frontend URL | `<https://your-project.vercel.app>` |
| Backend /health URL | `<https://your-project.vercel.app/health>` |
| Public GitHub repository URL | `<https://github.com/Tarang807706/your-repo-name>` |
| Demo video link (2 to 3 min) | `<unlisted YouTube or Google Drive link with Anyone with link = Viewer>` |
| Architecture diagram | Upload `docs/architecture-diagram.png` |
| Cloud services used for each layer | `Frontend (UI): Vercel Hobby Free (PaaS / Edge CDN). Backend (API): Vercel Serverless Functions via Next.js Route Handlers (PaaS/FaaS, stateless). Database: Neon Free Serverless Postgres (or Supabase Free Postgres) (PaaS/DBaaS). Object storage: Not required (PDF exported client-side via jsPDF). Code & CI: GitHub Free Public Repo (SaaS). Optional AI: Hugging Face free Inference API with local rule-based NLP fallback (SaaS). Zero paid plans, no credit/debit card entered.` |
| Test login for evaluators | `<EMAIL / PASSWORD seeded via scripts/seed.mjs — keep out of GitHub repo>` |
| AI tools used and what for | `Google Antigravity AI assistant used for Next.js scaffolding, cost/elasticity engine implementation, Vitest test suite, UI polish, and documentation drafting. All formulas, Page 1 parameters, and ABES Cloud rate card values were manually reviewed and verified.` |
| Declaration checkbox | Check ☑ after verifying you can explain every file and make a live parameter change |

## Final Pre-Submit Verification

- [ ] `GET /health` returns HTTP 200 with `{ "roll_no": "2500320101231", "problem": 2, "commit": "<matches GitHub HEAD>" }`
- [ ] `POST /api/estimate` returns HTTP 200 JSON on the live URL
- [ ] Saved a scenario on the live URL, copied `/scenario/{id}`, opened in Incognito window — persists across refresh!
- [ ] Compared two saved scenarios on `/compare`
- [ ] Exported a PDF report on the live URL
- [ ] GitHub repository is **Public** and contains NO `.env`, `.env.local`, API keys, or passwords
- [ ] Demo video is 2–3 minutes and accessible without requesting permission
- [ ] Do **NOT** push or redeploy after the deadline (keep `/health` commit timestamp before Hour 48!)
- [ ] Open the live app once a day for 7 days so free-tier DB does not pause
