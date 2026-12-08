import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { strings } from "@/lib/strings";
import {
  isSessionBlocked,
  isSessionStale,
  summariseSessionOrders,
} from "@/lib/table-session";
import type {
  OrderStatus,
  PublicTableState,
  ServiceRequest,
  ServiceRequestSummary,
  ServiceRequestStatus,
  ServiceRequestType,
  SessionBill,
  SessionBillOrder,
  SessionSummaryOrder,
  TableSession,
} from "@/lib/types";

type PublicCafe = {
  id: string;
  name: string;
  logo_url: string | null;
  currency: string;
  is_active: boolean;
};

type PublicTable = {
  id: string;
  cafe_id: string;
  label: string;
};

type PublicTableRow = {
  id: string;
  cafe_id: string;
  label: string;
  is_active: boolean;
  cafes: PublicCafe | PublicCafe[] | null;
};

type SessionRow = TableSession;

type SessionOrderRow = {
  id: string;
  order_number: number;
  status: OrderStatus;
  customer_name: string | null;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  created_at: string;
  order_items:
    | Array<{
        id: string;
        item_name: string;
        quantity: number;
        line_total: number | string;
        created_at: string;
      }>
    | null;
};

type RequestRow = {
  id: string;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  created_at: string;
  acknowledged_at: string | null;
};

function first<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function toNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isRecentClose(value: string | null) {
  if (!value) return false;
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return false;
  return Date.now() - time >= 0 && Date.now() - time <= 15 * 60 * 1000;
}

async function loadPublicTable(
  qrToken: string,
): Promise<{ table: PublicTable; cafe: PublicCafe } | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("cafe_tables")
    .select(
      "id, cafe_id, label, is_active, cafes(id, name, logo_url, currency, is_active)",
    )
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as unknown as PublicTableRow;
  const cafe = first(row.cafes);
  if (!row.is_active || !cafe || !cafe.is_active) return null;

  return {
    table: { id: row.id, cafe_id: row.cafe_id, label: row.label },
    cafe,
  };
}

async function loadActiveRequests(
  tableId: string,
): Promise<ServiceRequestSummary[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("service_requests")
    .select("id, type, status, created_at, acknowledged_at")
    .eq("table_id", tableId)
    .in("status", ["open", "acknowledged"])
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Could not load table service requests", error);
    return [];
  }

  return ((data ?? []) as RequestRow[]).map((request) => ({
    id: request.id,
    type: request.type,
    status: request.status,
    createdAt: request.created_at,
    acknowledgedAt: request.acknowledged_at,
  }));
}

async function loadBill(session: SessionRow): Promise<SessionBill | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      "id, order_number, status, customer_name, subtotal, tax_amount, total, created_at, order_items(id, item_name, quantity, line_total, created_at)",
    )
    .eq("session_id", session.id)
    .neq("status", "cancelled")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Could not load table bill orders", error);
    return null;
  }

  const rows = (data ?? []) as unknown as SessionOrderRow[];
  const orders: SessionBillOrder[] = rows.map((row) => {
    const items = [...(row.order_items ?? [])].sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );

    return {
      id: row.id,
      orderNumber: row.order_number,
      status: row.status,
      customerName: row.customer_name,
      subtotal: toNumber(row.subtotal),
      taxAmount: toNumber(row.tax_amount),
      total: toNumber(row.total),
      createdAt: row.created_at,
      items: items.map((item) => ({
        id: item.id,
        name: item.item_name,
        quantity: item.quantity,
        lineTotal: toNumber(item.line_total),
      })),
    };
  });

  const summary = summariseSessionOrders(rows as SessionSummaryOrder[]);

  return {
    id: session.id,
    openedAt: session.opened_at,
    lastActivityAt: session.last_activity_at,
    orders,
    subtotal: summary.subtotal,
    taxAmount: summary.taxAmount,
    total: summary.total,
    itemCount: summary.itemCount,
    orderCount: summary.orderCount,
  };
}

async function loadRecentlyClosedAt(tableId: string): Promise<string | null> {
  const admin = createAdminClient();
  // Stale cleanup backdates closed_at to last_activity + 6 hours, which can
  // still be inside the 15-minute window. Only a staff close should show the
  // "Table closed" state, and those rows always carry closed_by.
  const { data, error } = await admin
    .from("table_sessions")
    .select("closed_at")
    .eq("table_id", tableId)
    .not("closed_at", "is", null)
    .not("closed_by", "is", null)
    .order("closed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  const closedAt = (data as { closed_at: string | null }).closed_at;
  return isRecentClose(closedAt) ? closedAt : null;
}

export async function closeStaleSessionsForCafe(cafeId: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.rpc("close_stale_table_sessions", {
    p_cafe_id: cafeId,
  });

  if (error) {
    throw error;
  }
}

export async function getPublicTableState(
  qrToken: string,
): Promise<PublicTableState | null> {
  noStore();

  const publicTable = await loadPublicTable(qrToken);
  if (!publicTable) return null;

  const { table, cafe } = publicTable;
  const admin = createAdminClient();

  try {
    const { error: cleanupError } = await admin.rpc(
      "close_stale_table_sessions",
      { p_cafe_id: cafe.id },
    );

    if (cleanupError) {
      console.error("Could not close stale table sessions", cleanupError);
      return null;
    }
  } catch (error) {
    console.error("Could not close stale table sessions", error);
    return null;
  }

  const { data: sessionData, error: sessionError } = await admin
    .from("table_sessions")
    .select(
      "id, cafe_id, table_id, opened_at, last_activity_at, closed_at, closed_by, created_at",
    )
    .eq("table_id", table.id)
    .is("closed_at", null)
    .order("opened_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sessionError) {
    console.error("Could not load table session", sessionError);
    return null;
  }

  const session = (sessionData as SessionRow | null) ?? null;

  if (session) {
    const { count: activeOrders, error: activeError } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id)
      .in("status", ["new", "preparing", "ready"]);

    if (activeError) {
      console.error("Could not count active table orders", activeError);
      return null;
    }

    const blocked = isSessionBlocked({
      lastActivityAt: session.last_activity_at,
      activeOrders: activeOrders ?? 0,
    });

    if (blocked) {
      return {
        cafe: {
          name: cafe.name,
          logoUrl: cafe.logo_url,
          currency: cafe.currency,
        },
        table: { label: table.label },
        session: null,
        recentlyClosedAt: null,
        blocked: true,
        requests: await loadActiveRequests(table.id),
      };
    }

    if (!isSessionStale(session.last_activity_at)) {
      const bill = await loadBill(session);

      if (bill) {
        const { data: stillOpen, error: recheckError } = await admin
          .from("table_sessions")
          .select("id")
          .eq("id", session.id)
          .is("closed_at", null)
          .maybeSingle();

        if (recheckError) {
          console.error("Could not re-check table session", recheckError);
          return null;
        }

        if (stillOpen) {
          return {
            cafe: {
              name: cafe.name,
              logoUrl: cafe.logo_url,
              currency: cafe.currency,
            },
            table: { label: table.label },
            session: bill,
            recentlyClosedAt: null,
            blocked: false,
            requests: await loadActiveRequests(table.id),
          };
        }
      }
    }
  }

  return {
    cafe: {
      name: cafe.name,
      logoUrl: cafe.logo_url,
      currency: cafe.currency,
    },
    table: { label: table.label },
    session: null,
    recentlyClosedAt: await loadRecentlyClosedAt(table.id),
    blocked: false,
    requests: await loadActiveRequests(table.id),
  };
}

export type CreateServiceRequestResult =
  | { ok: true; request: ServiceRequestSummary; alreadyOpen: boolean }
  | { ok: false; status: number; error: string };

function toServiceRequestSummary(
  request: ServiceRequest,
): ServiceRequestSummary {
  return {
    id: request.id,
    type: request.type,
    status: request.status,
    createdAt: request.created_at,
    acknowledgedAt: request.acknowledged_at,
  };
}

export async function createPublicServiceRequest(
  qrToken: string,
  type: ServiceRequestType,
): Promise<CreateServiceRequestResult> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("create_service_request", {
    p_qr_token: qrToken,
    p_type: type,
  });

  if (error) {
    const message = error.message.toLowerCase();

    if (message.includes("no_open_bill")) {
      return { ok: false, status: 409, error: strings.service.noOpenBill };
    }

    if (message.includes("cooldown")) {
      return { ok: false, status: 429, error: strings.service.cooldown };
    }

    if (message.includes("too_many")) {
      return { ok: false, status: 429, error: strings.service.tooMany };
    }

    if (
      message.includes("table_not_found") ||
      message.includes("cafe_inactive")
    ) {
      return {
        ok: false,
        status: 404,
        error: "This QR code isn't valid. Please ask the staff for help.",
      };
    }

    if (message.includes("invalid_type")) {
      return { ok: false, status: 400, error: "Invalid request type" };
    }

    console.error("create_service_request failed", error);
    return {
      ok: false,
      status: 500,
      error: strings.common.somethingWrong,
    };
  }

  const payload = data as
    | {
        error?: string;
        request?: ServiceRequest;
        already_open?: boolean;
      }
    | null;

  if (payload?.error === "NO_OPEN_BILL") {
    return { ok: false, status: 409, error: strings.service.noOpenBill };
  }

  if (!payload?.request) {
    console.error("create_service_request returned no request", data);
    return {
      ok: false,
      status: 500,
      error: strings.common.somethingWrong,
    };
  }

  return {
    ok: true,
    request: toServiceRequestSummary(payload.request),
    alreadyOpen: Boolean(payload.already_open),
  };
}
