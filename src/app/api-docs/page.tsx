"use client";

import { useState } from "react";
import { Play, Loader2, Code2, Copy, Check } from "lucide-react";

const SAMPLE_PAYLOAD = JSON.stringify(
  {
    name: "CampusBite Food Delivery",
    users: 1200,
    trafficCurve: [
      40, 25, 15, 10, 10, 18, 35, 70, 95, 110, 160, 290, 420, 380, 210, 130,
      160, 250, 390, 520, 490, 340, 180, 85,
    ],
    storageGb: 350,
    dataOutGb: 900,
    osControlNeeded: false,
    dataMustStayOnCampus: false,
    sharedWithPartnerOrgs: false,
    workloadType: "web-api",
    selectedVmSize: "auto",
  },
  null,
  2,
);

const ENDPOINTS = [
  { method: "GET", path: "/health", desc: "Mandatory hackathon verification endpoint returning roll_no, problem, and commit SHA." },
  { method: "GET", path: "/api/config", desc: "Active system parameters, ABES Cloud rate card, decision rules, and runtime capabilities." },
  { method: "POST", path: "/api/estimate", desc: "Full recommendation, 5-model monthly cost breakdown, 24h elasticity simulation, mixed plan, and break-even analysis." },
  { method: "GET", path: "/api/scenarios", desc: "List saved scenarios from Postgres (supports ?q= search and ?limit=)." },
  { method: "POST", path: "/api/scenarios", desc: "Validate workload, compute authoritative estimate server-side, save to Postgres, return shareable URL." },
  { method: "GET", path: "/api/scenarios/:id", desc: "Fetch a saved scenario JSON by its share ID." },
  { method: "DELETE", path: "/api/scenarios/:id", desc: "Delete a saved scenario (owner or evaluator auth enforced for owned records)." },
  { method: "POST", path: "/api/ai-parse", desc: "Plain-English workload parser (free Hugging Face LLM when HF_API_TOKEN is set, else local NLP parser)." },
  { method: "POST", path: "/api/auth/login", desc: "Sign in with email/password; sets stateless HMAC-signed HttpOnly session cookie." },
  { method: "POST", path: "/api/auth/register", desc: "Create a new user account hashed with scrypt + random salt." },
  { method: "POST", path: "/api/auth/logout", desc: "Clear session cookie." },
  { method: "GET", path: "/api/auth/me", desc: "Return currently authenticated user profile or null." },
];

export default function ApiDocsPage() {
  const [payload, setPayload] = useState(SAMPLE_PAYLOAD);
  const [responseText, setResponseText] = useState<string>("");
  const [status, setStatus] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [copiedHealth, setCopiedHealth] = useState(false);

  async function runEstimate() {
    setRunning(true);
    setResponseText("");
    setStatus(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      setStatus(res.status);
      const data = await res.json();
      setResponseText(JSON.stringify(data, null, 2));
    } catch (err) {
      setResponseText(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setRunning(false);
    }
  }

  async function testHealth() {
    setRunning(true);
    try {
      const res = await fetch("/health", { cache: "no-store" });
      setStatus(res.status);
      const data = await res.json();
      setResponseText(JSON.stringify(data, null, 2));
    } finally {
      setRunning(false);
    }
  }

  async function copyHealthCurl() {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    try {
      await navigator.clipboard.writeText(`curl ${origin}/health`);
      setCopiedHealth(true);
      setTimeout(() => setCopiedHealth(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
          <Code2 className="w-4 h-4" />
          REST API Reference &amp; Live Console
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
          API Documentation
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Try <code className="font-mono text-xs bg-slate-200/80 px-1.5 py-0.5 rounded">POST /api/estimate</code> and <code className="font-mono text-xs bg-slate-200/80 px-1.5 py-0.5 rounded">GET /health</code> live against this deployment.
        </p>
      </div>

      {/* Endpoints table */}
      <div className="cw-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-4 w-24">Method</th>
                <th className="py-2.5 px-4 w-56">Endpoint</th>
                <th className="py-2.5 px-4">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ENDPOINTS.map((ep) => (
                <tr key={`${ep.method}-${ep.path}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4">
                    <span
                      className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                        ep.method === "GET"
                          ? "bg-emerald-100 text-emerald-800"
                          : ep.method === "POST"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {ep.method}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-900 font-semibold">
                    {ep.path}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{ep.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Playground */}
      <section className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Live Playground</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyHealthCurl()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
            >
              {copiedHealth ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Copy /health cURL
            </button>
            <button
              type="button"
              onClick={() => void testHealth()}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              Test GET /health
            </button>
            <button
              type="button"
              onClick={() => void runEstimate()}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Run POST /api/estimate
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600">Request JSON Body</label>
            <textarea
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              rows={18}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 bg-slate-950 text-slate-100 p-3.5 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600">Response JSON</label>
              {status !== null && (
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                    status >= 200 && status < 300
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  HTTP {status}
                </span>
              )}
            </div>
            <pre className="w-full h-[358px] overflow-auto rounded-xl border border-slate-300 bg-slate-950 text-emerald-200 p-3.5 text-xs font-mono leading-relaxed">
              {responseText || "// Click \"Run POST /api/estimate\" or \"Test GET /health\" to inspect live JSON."}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
