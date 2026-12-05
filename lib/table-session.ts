import { roundMoney } from "./format";
import type {
  OrderStatus,
  SessionSummary,
  SessionSummaryOrder,
} from "./types";

const activeStatuses: OrderStatus[] = ["new", "preparing", "ready"];

export function isActiveOrderStatus(status: OrderStatus) {
  return activeStatuses.includes(status);
}

export function summariseSessionOrders(
  orders: SessionSummaryOrder[],
): SessionSummary {
  const billable = orders.filter((order) => order.status !== "cancelled");

  return {
    subtotal: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.subtotal), 0),
    ),
    taxAmount: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.tax_amount), 0),
    ),
    total: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.total), 0),
    ),
    itemCount: billable.reduce(
      (sum, order) =>
        sum +
        order.order_items.reduce(
          (lineSum, item) => lineSum + Number(item.quantity),
          0,
        ),
      0,
    ),
    orderCount: billable.length,
  };
}

export function isSessionStale(
  lastActivityAt: string | Date,
  now: Date = new Date(),
  maxHours = 6,
) {
  const last =
    lastActivityAt instanceof Date
      ? lastActivityAt.getTime()
      : new Date(lastActivityAt).getTime();
  if (Number.isNaN(last)) return false;
  return now.getTime() - last >= maxHours * 60 * 60 * 1000;
}

export function isSessionBlocked(input: {
  lastActivityAt: string | Date;
  activeOrders: number;
  now?: Date;
}) {
  return (
    input.activeOrders > 0 &&
    isSessionStale(input.lastActivityAt, input.now)
  );
}
