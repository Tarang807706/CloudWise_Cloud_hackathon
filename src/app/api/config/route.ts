import { NextResponse } from "next/server";
import {
  ABES_RATE_CARD,
  DECISION_RULES,
  DECISION_THRESHOLDS,
  HACKATHON_META,
  SYSTEM_PARAMS,
} from "@/config/cloudwise";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      meta: HACKATHON_META,
      systemParameters: SYSTEM_PARAMS,
      rateCard: ABES_RATE_CARD,
      decisionThresholds: DECISION_THRESHOLDS,
      decisionRules: DECISION_RULES,
      capabilities: {
        databaseConfigured: isDatabaseConfigured(),
        aiMode: process.env.HF_API_TOKEN?.trim() ? "huggingface" : "rule-based-nlp",
        aiModel: process.env.HF_API_TOKEN?.trim()
          ? process.env.HF_MODEL_ID?.trim() || "Qwen/Qwen2.5-7B-Instruct"
          : "CloudWise Deterministic NLP Parser",
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
