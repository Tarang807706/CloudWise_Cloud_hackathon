# CloudWise — Demo Video Script (2 min 40 sec)

Target length: **2:30 – 2:50** (strictly within the official 2 to 3 minute limit).

---

### 0:00 – 0:20 · Introduction & `/health` Proof
- Show browser tab with `GET /health` returning `{ "roll_no": "2500320101231", "problem": 2, "commit": "<sha>" }`.
- Say: *"Hello, I am [Your Name], roll number 2500320101231, presenting CloudWise for Problem 2. Here is my live `/health` endpoint matching my public GitHub commit."*

### 0:20 – 0:50 · Workload Form & Plain-English AI Bonus
- Switch to `/` (Advisor Dashboard). Point out the top badge: **70% target utilisation, min 1 instance, 1-hour scale-up delay**.
- Click the plain-English box and type: *"Hospital portal for 600 users, 2 TB storage, root OS access, must stay on campus, peak 250 req/s"* → click **Auto-fill**.
- Show fields populating automatically (note honestly whether using free Hugging Face API or local rule-based NLP fallback).
- Then click the **Food Delivery** template to showcase sharp lunch and dinner peaks.

### 0:50 – 1:25 · Recommendation Engine & "How We Decide"
- Highlight the dark Recommendation Banner: **PaaS (Rule SM-4)** + **Public Cloud (Rule DM-5)** + lowest monthly TCO.
- Briefly click **How We Decide** (`/how-we-decide`) showing all Page 1 parameters, the exact ABES Cloud rate card, and every rule (`SM-1`..`SM-4`, `DM-1`..`DM-5`) with **"Try this rule"** buttons.
- Go back to Advisor and toggle **Shared With Partner Orgs** → show live instant switch to **Community Cloud (DM-1)**.

### 1:25 – 2:00 · Cost Comparison, Elasticity Simulator & Bonus Features
- Scroll to **Monthly Cost Comparison**: point out Compute, Storage (`₹2/GB-mo`), and Data Transfer Out (`₹5/GB`) stacked separately for On-Demand IaaS, Reserved IaaS, PaaS, SaaS, On-Premise, AND Mixed Plan. Mention the **Small vs Medium vs Large** granularity matrix.
- Scroll to **24-Hour Elasticity Simulator**: highlight over-provisioning waste %, money saved by scaling, red **SLA breach dots** caused by the 1-hour scale-up delay, and hard overload callouts.
- Scroll to **Bonus Features**:
  - **Mixed Plan Optimizer** (`R*` reserved base + on-demand burst curve, noting `0.6 × 24 = 14.4 hr/day` math).
  - **48-Month Break-Even Chart** showing exact crossover month.
  - Click **Export PDF** and flash the downloaded 2-page report.

### 2:00 – 2:25 · Cloud Persistence, Compare & REST API
- Click **Save & Share**, save to Neon/Supabase Postgres, open the live `/scenario/{id}` shareable URL.
- Open **Compare** (`/compare`) and compare two saved scenarios side by side.
- Open **API Docs** (`/api-docs`) and click **Run POST /api/estimate** to show live JSON response.

### 2:25 – 2:40 · Architecture & Zero-Cost Wrap-Up
- Briefly show `docs/architecture-diagram.png`: Next.js on Vercel Hobby (PaaS), Neon/Supabase Postgres (DBaaS), GitHub (SaaS), zero credit cards entered.
- Close cleanly: *"Thank you for watching. All code, tests, README, and diagram are in my public GitHub repository."*
