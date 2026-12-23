import { NextRequest, NextResponse } from "next/server";
import { runCloudWiseEstimate } from "@/lib/engine";
import { formatZodError, workloadInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/estimate
 * Accepts workload JSON and returns full cost breakdown, recommendation,
 * 24-hour elasticity simulation, mixed plan optimizer, and break-even series.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Send a JSON object matching the workload schema." },
      { status: 400 },
    );
  }

  const parsed = workloadInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: formatZodError(parsed.error),
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const estimate = runCloudWiseEstimate(parsed.data);
    return NextResponse.json(estimate, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute estimate.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
