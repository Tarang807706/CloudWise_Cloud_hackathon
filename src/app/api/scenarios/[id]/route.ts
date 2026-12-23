import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  DatabaseNotConfiguredError,
  deleteScenarioById,
  getScenarioById,
} from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid scenario ID." }, { status: 400 });
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }
    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message, code: "DB_NOT_CONFIGURED" }, { status: 503 });
    }
    console.error("GET /api/scenarios/[id] failed:", err);
    return NextResponse.json({ error: "Failed to load scenario." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid scenario ID." }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    const existing = await getScenarioById(id);
    if (!existing) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }

    // Owned scenarios require the owner or an evaluator account to delete.
    if (existing.ownerId && (!user || (user.id !== existing.ownerId && user.role !== "evaluator"))) {
      return NextResponse.json(
        { error: "Sign in as the scenario owner or evaluator to delete this scenario." },
        { status: 403 },
      );
    }

    await deleteScenarioById(id);
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message, code: "DB_NOT_CONFIGURED" }, { status: 503 });
    }
    console.error("DELETE /api/scenarios/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete scenario." }, { status: 500 });
  }
}
