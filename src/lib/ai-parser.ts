import { z } from "zod";
import { workloadInputSchema } from "@/lib/validation";
import type { WorkloadInput, WorkloadType } from "@/lib/types";

export interface AiParseResult {
  workload: WorkloadInput;
  engine: "huggingface" | "rule-based-nlp";
  model: string;
  explanation: string;
}

const partialOutputSchema = z.object({
  name: z.string().optional(),
  users: z.number().optional(),
  trafficCurve: z.array(z.number()).length(24).optional(),
  storageGb: z.number().optional(),
  dataOutGb: z.number().optional(),
  osControlNeeded: z.boolean().optional(),
  dataMustStayOnCampus: z.boolean().optional(),
  sharedWithPartnerOrgs: z.boolean().optional(),
  workloadType: z.enum(["custom", "erp-crm", "web-api", "legacy-os"]).optional(),
});

function extractNumber(prompt: string, pattern: RegExp): number | null {
  const match = prompt.match(pattern);
  if (!match) return null;
  const raw = match[1].replace(/,/g, "");
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function buildCurveFromHints(lower: string, explicitPeak: number | null): number[] {
  const peak = explicitPeak ?? (lower.includes("huge") || lower.includes("viral") ? 600 : lower.includes("small") || lower.includes("mvp") ? 60 : 300);

  let shape: number[];
  if (lower.includes("food") || lower.includes("delivery") || lower.includes("lunch") || lower.includes("dinner")) {
    shape = [0.08, 0.05, 0.03, 0.02, 0.02, 0.04, 0.08, 0.15, 0.2, 0.24, 0.35, 0.62, 0.9, 0.8, 0.42, 0.25, 0.32, 0.52, 0.78, 1.0, 0.94, 0.65, 0.35, 0.16];
  } else if (lower.includes("flash") || lower.includes("sale") || lower.includes("spike") || lower.includes("burst")) {
    shape = [0.05, 0.04, 0.03, 0.03, 0.04, 0.06, 0.1, 0.14, 0.2, 0.28, 0.4, 0.85, 1.0, 0.7, 0.38, 0.26, 0.22, 0.28, 0.4, 0.55, 0.48, 0.28, 0.15, 0.08];
  } else if (lower.includes("steady") || lower.includes("24x7") || lower.includes("24/7") || lower.includes("iot") || lower.includes("telemetry") || lower.includes("flat")) {
    shape = [0.88, 0.86, 0.85, 0.85, 0.86, 0.88, 0.91, 0.94, 0.97, 1.0, 0.99, 0.97, 0.95, 0.97, 0.99, 1.0, 0.97, 0.95, 0.93, 0.92, 0.91, 0.9, 0.89, 0.88];
  } else {
    // Office / college daytime curve (9 to 5)
    shape = [0.05, 0.04, 0.03, 0.03, 0.04, 0.08, 0.15, 0.32, 0.72, 0.95, 1.0, 0.88, 0.68, 0.78, 0.92, 0.84, 0.58, 0.36, 0.25, 0.2, 0.16, 0.12, 0.08, 0.06];
  }

  return shape.map((factor) => Math.max(1, Math.round(factor * peak)));
}

export function parseWorkloadRuleBased(prompt: string): AiParseResult {
  const lower = prompt.toLowerCase();

  const users =
    extractNumber(prompt, /(\d[\d,]*)\s*(?:users|students|employees|customers|people|staff|seats)/i) ??
    (lower.includes("startup") || lower.includes("small team") ? 25 : lower.includes("college") || lower.includes("campus") ? 800 : 300);

  let storageGb =
    extractNumber(prompt, /(\d+(?:\.\d+)?)\s*tb\s*(?:of\s*)?(?:storage|disk|data|database|db|files)/i);
  if (storageGb !== null) {
    storageGb = Math.round(storageGb * 1000);
  } else {
    storageGb =
      extractNumber(prompt, /(\d[\d,]*(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:storage|disk|database|db|files|videos|images)?/i) ??
      (lower.includes("hospital") || lower.includes("video") || lower.includes("media") ? 1500 : 250);
  }

  let dataOutGb =
    extractNumber(prompt, /(\d+(?:\.\d+)?)\s*tb\s*(?:egress|bandwidth|transfer|data[\s-]?out|outbound)/i);
  if (dataOutGb !== null) {
    dataOutGb = Math.round(dataOutGb * 1000);
  } else {
    dataOutGb =
      extractNumber(prompt, /(\d[\d,]*(?:\.\d+)?)\s*gb\s*(?:egress|bandwidth|transfer|data[\s-]?out|outbound)/i) ??
      Math.round(Math.max(50, storageGb * 0.6));
  }

  const explicitPeak =
    extractNumber(prompt, /(\d[\d,]*)\s*(?:req\/s|rps|requests?\s*per\s*sec(?:ond)?)/i);

  const osControlNeeded =
    /\b(root|kernel|os[\s-]level|custom os|legacy|docker daemon|vm control|drivers|windows server|custom runtime|ssh)\b/i.test(
      lower,
    ) && !/\bno os\b|\bno root\b|\bdon'?t need os\b/i.test(lower);

  const dataMustStayOnCampus =
    /\b(on[\s-]?campus|on[\s-]?prem|in[\s-]?house|local campus|stay local|residency|hipaa|confidential|sensitive patient|regulated|never leave campus|private campus)\b/i.test(
      lower,
    ) && !/\bno residency\b|\bpublic cloud ok\b/i.test(lower);

  const sharedWithPartnerOrgs =
    /\b(partner|consortium|aktu|other colleges|affiliated|multi[\s-]?college|universities|shared across|inter[\s-]?college)\b/i.test(
      lower,
    );

  let workloadType: WorkloadType = "custom";
  if (/\b(erp|crm|hrms|payroll|lms|office suite|turnkey)\b/i.test(lower)) {
    workloadType = "erp-crm";
  } else if (osControlNeeded || /\b(legacy|mainframe|custom kernel)\b/i.test(lower)) {
    workloadType = "legacy-os";
  } else if (/\b(api|web app|delivery|e[\s-]?commerce|marketplace|portal|app)\b/i.test(lower)) {
    workloadType = "web-api";
  }

  const trafficCurve = buildCurveFromHints(lower, explicitPeak);
  const titleWords = prompt
    .replace(/[^\w\s-]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(" ");

  const workload: WorkloadInput = {
    name: titleWords ? `${titleWords.charAt(0).toUpperCase() + titleWords.slice(1)}` : "AI Draft Workload",
    users: Math.max(1, Math.round(users)),
    trafficCurve,
    storageGb: Math.max(0, Math.round(storageGb)),
    dataOutGb: Math.max(0, Math.round(dataOutGb)),
    osControlNeeded,
    dataMustStayOnCampus,
    sharedWithPartnerOrgs,
    workloadType,
    selectedVmSize: "auto",
  };

  const detectedFlags: string[] = [];
  if (osControlNeeded) detectedFlags.push("OS control required");
  if (dataMustStayOnCampus) detectedFlags.push("on-campus residency");
  if (sharedWithPartnerOrgs) detectedFlags.push("partner consortium sharing");
  if (explicitPeak) detectedFlags.push(`peak ${explicitPeak} req/s`);

  return {
    workload,
    engine: "rule-based-nlp",
    model: "CloudWise Deterministic NLP Parser",
    explanation: `Parsed ${workload.users} users, ${workload.storageGb} GB storage, ${workload.dataOutGb} GB egress, peak ${Math.max(...trafficCurve)} req/s${
      detectedFlags.length > 0 ? ` (${detectedFlags.join(", ")})` : ""
    }. Add a free HF_API_TOKEN to switch to Hugging Face LLM extraction.`,
  };
}

/**
 * Calls free Hugging Face Inference API when HF_API_TOKEN is configured.
 * Falls back cleanly and transparently to the deterministic NLP parser if unavailable.
 */
export async function parseWorkloadFromText(prompt: string): Promise<AiParseResult> {
  const token = process.env.HF_API_TOKEN?.trim();
  const model = process.env.HF_MODEL_ID?.trim() || "Qwen/Qwen2.5-7B-Instruct";

  if (!token) {
    return parseWorkloadRuleBased(prompt);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    const systemPrompt =
      "Extract cloud workload parameters from the user description and return ONLY valid JSON with keys: " +
      'name (string), users (int >= 1), trafficCurve (array of 24 non-negative ints for hours 0-23 in req/s), ' +
      'storageGb (number >= 0), dataOutGb (number >= 0), osControlNeeded (bool), dataMustStayOnCampus (bool), ' +
      'sharedWithPartnerOrgs (bool), workloadType ("custom"|"erp-crm"|"web-api"|"legacy-os"). No markdown fences.';

    const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
        temperature: 0.1,
        max_tokens: 450,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const fallback = parseWorkloadRuleBased(prompt);
      fallback.explanation = `Hugging Face returned HTTP ${response.status}; used local deterministic NLP parser instead.`;
      return fallback;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content ?? "";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return parseWorkloadRuleBased(prompt);
    }

    const parsedJson = JSON.parse(jsonMatch[0]);
    const partial = partialOutputSchema.safeParse(parsedJson);
    if (!partial.success) {
      return parseWorkloadRuleBased(prompt);
    }

    const base = parseWorkloadRuleBased(prompt).workload;
    const mergedCandidate = workloadInputSchema.safeParse({
      ...base,
      ...partial.data,
      selectedVmSize: "auto",
    });

    if (!mergedCandidate.success) {
      return parseWorkloadRuleBased(prompt);
    }

    return {
      workload: mergedCandidate.data,
      engine: "huggingface",
      model,
      explanation: `Extracted parameters using free Hugging Face model (${model}). Review values before running or saving.`,
    };
  } catch {
    const fallback = parseWorkloadRuleBased(prompt);
    fallback.explanation =
      "Hugging Face API timed out or could not be reached; used local deterministic NLP parser instead.";
    return fallback;
  }
}
