import { NextResponse } from "next/server";
import { createPublicServiceRequest } from "@/lib/table-session-server";
import { serviceRequestSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { qrToken: string } },
) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = serviceRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  try {
    const result = await createPublicServiceRequest(
      params.qrToken,
      parsed.data.type,
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }

    return NextResponse.json(
      { request: result.request, alreadyOpen: result.alreadyOpen },
      { status: result.alreadyOpen ? 200 : 201 },
    );
  } catch (error) {
    console.error("service request failed", error);
    return NextResponse.json(
      { error: "Could not create the request" },
      { status: 500 },
    );
  }
}
