export type CartQuantities = Record<string, number>;

const MAX_QUANTITY = 20;

export function cartKey(qrToken: string) {
  return `tabletap-cart:${qrToken}`;
}

export function loadCart(qrToken: string): CartQuantities {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(cartKey(qrToken));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    const clean: CartQuantities = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value > 0 &&
        value <= MAX_QUANTITY
      ) {
        clean[id] = value;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCart(qrToken: string, quantities: CartQuantities) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(cartKey(qrToken), JSON.stringify(quantities));
  } catch {
    // Private mode or storage full: keep the in-memory cart.
  }
}

export function clearCart(qrToken: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(cartKey(qrToken));
  } catch {
    // Ignore storage failures.
  }
}

export function cartCount(quantities: CartQuantities) {
  return Object.values(quantities).reduce((sum, value) => sum + value, 0);
}
