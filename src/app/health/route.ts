import { NextResponse } from "next/server";
import { HACKATHON_META } from "@/config/cloudwise";
import { resolveCommitSha } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Mandatory Hackathon Health Endpoint.
 * Exact required schema from Problem 2 PDF Page 2:
 * { "roll_no": "2500320101231", "problem": 2, "commit": "<7-char-sha>" }
 */
export async function GET() {
  return NextResponse.json(
    {
      roll_no: HACKATHON_META.rollNo,
      problem: HACKATHON_META.problemNumber,
      commit: resolveCommitSha(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
