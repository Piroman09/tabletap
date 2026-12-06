import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validations";
import { roundMoney } from "@/lib/format";
import { isPlanExpired, orderingBlockReason } from "@/lib/plan";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type TableRow = {
  id: string;
  cafe_id: string;
  is_active: boolean;
};

type CafeRow = {
  id: string;
  is_active: boolean;
  is_accepting_orders: boolean;
  plan_expires_at: string | null;
  tax_percent: number | string;
  currency: string;
};

type MenuRow = {
  id: string;
  name: string;
  price: number | string;
  is_available: boolean;
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid order" },
      { status: 400 },
    );
  }

  try {
    const admin = createAdminClient();
    const { qrToken, items, customerName, customerNote } = parsed.data;

    const { data: tableData } = await admin
      .from("cafe_tables")
      .select("id, cafe_id, is_active")
      .eq("qr_token", qrToken)
      .maybeSingle();

    const table = tableData as TableRow | null;
    if (!table || !table.is_active) {
      return NextResponse.json(
        { error: "This QR code isn't valid. Please ask the staff for help." },
        { status: 404 },
      );
    }

    const { data: cafeData } = await admin
      .from("cafes")
      .select(
        "id, is_active, is_accepting_orders, plan_expires_at, tax_percent, currency",
      )
      .eq("id", table.cafe_id)
      .maybeSingle();

    const cafe = cafeData as CafeRow | null;
    if (!cafe) {
      return NextResponse.json(
        { error: strings.menu.orderingPaused },
        { status: 409 },
      );
    }

    const block = orderingBlockReason({
      isActive: cafe.is_active,
      isAcceptingOrders: cafe.is_accepting_orders,
      planExpired: isPlanExpired(cafe.plan_expires_at),
    });

    if (block) {
      return NextResponse.json(
        {
          error:
            block === "plan_expired"
              ? strings.plan.menuPaused
              : strings.menu.orderingPaused,
        },
        { status: 409 },
      );
    }

    const { count } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("table_id", table.id)
      .gte("created_at", new Date(Date.now() - 60_000).toISOString());

    if ((count ?? 0) >= 5) {
      return NextResponse.json(
        {
          error:
            "Too many orders from this table in a minute. Please wait a moment and try again.",
        },
        { status: 429 },
      );
    }

    const ids = items.map((item) => item.menuItemId);
    const { data: menuData } = await admin
      .from("menu_items")
      .select("id, name, price, is_available")
      .in("id", ids)
      .eq("cafe_id", cafe.id);

    const menuItems = (menuData as MenuRow[] | null) ?? [];
    if (menuItems.length !== ids.length) {
      return NextResponse.json(
        {
          error:
            "One or more items are no longer on this menu. Please go back and update your order.",
        },
        { status: 409 },
      );
    }

    const menuById = new Map(menuItems.map((item) => [item.id, item]));
    const lines = [];

    for (const item of items) {
      const menuItem = menuById.get(item.menuItemId);
      if (!menuItem || !menuItem.is_available) {
        return NextResponse.json(
          {
            error: `${menuItem?.name ?? "An item"} is out of stock. Please update your order.`,
          },
          { status: 409 },
        );
      }

      const unitPrice = Number(menuItem.price);
      lines.push({
        menu_item_id: menuItem.id,
        item_name: menuItem.name,
        unit_price: unitPrice,
        quantity: item.quantity,
        line_total: roundMoney(unitPrice * item.quantity),
      });
    }

    const subtotal = roundMoney(
      lines.reduce((sum, line) => sum + line.line_total, 0),
    );
    const taxAmount = roundMoney(
      (subtotal * Number(cafe.tax_percent)) / 100,
    );
    const total = roundMoney(subtotal + taxAmount);

    const { data: rpcData, error: rpcError } = await admin.rpc("create_order", {
      p_cafe_id: cafe.id,
      p_table_id: table.id,
      p_customer_name: customerName?.trim() || null,
      p_customer_note: customerNote?.trim() || null,
      p_subtotal: subtotal,
      p_tax_amount: taxAmount,
      p_total: total,
      p_items: lines,
    });

    if (rpcError) {
      if (rpcError.message.toLowerCase().includes("rate_limit")) {
        return NextResponse.json(
          {
            error:
              "Too many orders from this table in a minute. Please wait a moment and try again.",
          },
          { status: 429 },
        );
      }

      if (rpcError.message.toLowerCase().includes("table_needs_attention")) {
        return NextResponse.json(
          { error: strings.menu.tableNeedsAttention },
          { status: 409 },
        );
      }

      console.error("create_order failed", rpcError);
      return NextResponse.json(
        { error: "Could not place the order. Please try again." },
        { status: 500 },
      );
    }

    const result = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!result?.public_token) {
      console.error("create_order returned no token", rpcData);
      return NextResponse.json(
        { error: "Could not place the order. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        publicToken: result.public_token,
        orderNumber: result.order_number,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("order creation failed", error);
    return NextResponse.json(
      { error: "Could not place the order. Please try again." },
      { status: 500 },
    );
  }
}
