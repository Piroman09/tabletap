import { istDateKey } from "./format";

export type PlanStatus = "none" | "active" | "last_day" | "expired";

export type OrderingBlock = "inactive" | "plan_expired" | "paused" | null;

function parsePlanDate(
  planExpiresAt: string | null | undefined,
): Date | null {
  if (!planExpiresAt) return null;
  const expires = new Date(planExpiresAt);
  return Number.isNaN(expires.getTime()) ? null : expires;
}

export function isPlanExpired(
  planExpiresAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const expires = parsePlanDate(planExpiresAt);
  if (!expires) return false;
  return expires.getTime() <= now.getTime();
}

export function planStatus(
  planExpiresAt: string | null | undefined,
  now: Date = new Date(),
): PlanStatus {
  const expires = parsePlanDate(planExpiresAt);
  if (!expires) return "none";
  if (expires.getTime() <= now.getTime()) return "expired";
  if (istDateKey(expires) === istDateKey(now)) return "last_day";
  return "active";
}

export function orderingBlockReason(input: {
  isActive: boolean;
  isAcceptingOrders: boolean;
  planExpired: boolean;
}): OrderingBlock {
  if (!input.isActive) return "inactive";
  if (input.planExpired) return "plan_expired";
  if (!input.isAcceptingOrders) return "paused";
  return null;
}
