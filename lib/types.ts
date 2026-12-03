import type { User } from "@supabase/supabase-js";

export type OrderStatus = "new" | "preparing" | "ready" | "served" | "cancelled";
export type MemberRole = "owner" | "staff";

export interface Cafe {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  currency: string;
  tax_percent: number;
  is_accepting_orders: boolean;
  is_active: boolean;
  plan_expires_at: string | null;
  created_at: string;
}

export interface CafeMember {
  id: string;
  cafe_id: string;
  user_id: string;
  role: MemberRole;
  created_at: string;
}

export interface StaffMember extends CafeMember {
  email: string | null;
}

export interface AdminCafeRow {
  id: string;
  name: string;
  ownerEmail: string | null;
  createdAt: string;
  orders30: number;
  isActive: boolean;
  planExpiresAt: string | null;
}

export interface CafeTable {
  id: string;
  cafe_id: string;
  label: string;
  qr_token: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  cafe_id: string;
  name: string;
  sort_order: number;
  is_visible: boolean;
  created_at: string;
}

export interface MenuItem {
  id: string;
  cafe_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_veg: boolean;
  is_available: boolean;
  sort_order: number;
  created_at: string;
}

export interface Order {
  id: string;
  cafe_id: string;
  table_id: string | null;
  order_number: number;
  status: OrderStatus;
  customer_name: string | null;
  customer_note: string | null;
  subtotal: number;
  tax_amount: number;
  total: number;
  public_token: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
}

export type OrderTableJoin =
  | { label: string }
  | { label: string }[]
  | null
  | undefined;

export type OrderWithDetails = Order & {
  cafe_tables?: OrderTableJoin;
  order_items: OrderItem[];
};

export interface PublicOrder {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  customerName: string | null;
  customerNote: string | null;
  subtotal: number;
  taxAmount: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  tableLabel: string | null;
  cafe: {
    name: string;
    logoUrl: string | null;
    currency: string;
  };
  items: Array<{
    id: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  menuUrl: string | null;
}

export interface SessionContext {
  user: User;
  membership: CafeMember | null;
  cafe: Cafe | null;
}

export interface AuthResult {
  error?: string;
  success?: string;
}


export interface PublicMenuData {
  cafe: Pick<
    Cafe,
    | "id"
    | "name"
    | "logo_url"
    | "currency"
    | "tax_percent"
    | "is_accepting_orders"
    | "is_active"
    | "plan_expires_at"
  >;
  table: Pick<CafeTable, "id" | "label" | "qr_token">;
  categories: Category[];
  items: MenuItem[];
  planExpired: boolean;
}

export function tableLabel(join: OrderTableJoin): string | null {
  if (!join) return null;
  if (Array.isArray(join)) return join[0]?.label ?? null;
  return join.label ?? null;
}
