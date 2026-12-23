import { NextRequest, NextResponse } from "next/server";
import { parseWorkloadFromText } from "@/lib/ai-parser";
import { aiParseRequestSchema, formatZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = aiParseRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const result = await parseWorkloadFromText(parsed.data.prompt);
  return NextResponse.json(result, { status: 200 });
}
