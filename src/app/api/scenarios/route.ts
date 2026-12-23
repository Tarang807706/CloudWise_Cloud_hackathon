import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createScenario,
  DatabaseNotConfiguredError,
  listScenarios,
} from "@/lib/db";
import { runCloudWiseEstimate } from "@/lib/engine";
import { formatZodError, saveScenarioSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("q") ?? undefined;
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(limitParam) ? limitParam : 50;
    const scenarios = await listScenarios(search, limit);
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message, code: "DB_NOT_CONFIGURED" }, { status: 503 });
    }
    console.error("GET /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Unable to load saved scenarios from database." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = saveScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error), issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const { description, ...workload } = parsed.data;
    // Always compute the estimate authoritatively on the server so clients cannot tamper with prices.
    const estimate = runCloudWiseEstimate(workload);
    const user = await getCurrentUser();
    const scenario = await createScenario({
      name: workload.name,
      description: description ?? null,
      workload,
      estimate,
      owner: user,
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
      request.nextUrl.origin;

    return NextResponse.json(
      {
        id: scenario.id,
        sharePath: `/scenario/${scenario.id}`,
        shareUrl: `${origin}/scenario/${scenario.id}`,
        scenario,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message, code: "DB_NOT_CONFIGURED" }, { status: 503 });
    }
    console.error("POST /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Failed to save scenario to database." },
      { status: 500 },
    );
  }
}
