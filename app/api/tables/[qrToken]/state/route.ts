import { NextResponse } from "next/server";
import { getPublicTableState } from "@/lib/table-session-server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { qrToken: string } },
) {
  try {
    const state = await getPublicTableState(params.qrToken);
    if (!state) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("public table state failed", error);
    return NextResponse.json(
      { error: "Could not load the table" },
      { status: 500 },
    );
  }
}
