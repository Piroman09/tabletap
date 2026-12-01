import { NextResponse } from "next/server";
import { getPublicOrderByToken } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { publicToken: string } },
) {
  try {
    const order = await getPublicOrderByToken(params.publicToken);
    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(order, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("public order lookup failed", error);
    return NextResponse.json(
      { error: "Could not load the order" },
      { status: 500 },
    );
  }
}
