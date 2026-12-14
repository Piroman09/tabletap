import type { User } from "@supabase/supabase-js";
import type { AccentPreset } from "./branding";

export type OrderStatus = "new" | "preparing" | "ready" | "served" | "cancelled";
export type MemberRole = "owner" | "manager" | "staff" | "kitchen";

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
  accent_preset: AccentPreset;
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
    accentPreset: AccentPreset;
  };
  items: Array<{
    id: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  menuUrl: string | null;
  tableBillUrl: string | null;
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
    | "accent_preset"
    | "is_accepting_orders"
    | "is_active"
    | "plan_expires_at"
  >;
  table: Pick<CafeTable, "id" | "label" | "qr_token">;
  categories: Category[];
  items: MenuItem[];
  planExpired: boolean;
}

export type ServiceRequestType = "waiter" | "bill";
export type ServiceRequestStatus = "open" | "acknowledged" | "resolved";

export interface TableSession {
  id: string;
  cafe_id: string;
  table_id: string;
  opened_at: string;
  last_activity_at: string;
  closed_at: string | null;
  closed_by: string | null;
  created_at: string;
}

export interface ServiceRequest {
  id: string;
  cafe_id: string;
  table_id: string;
  session_id: string | null;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
}

export interface SessionSummaryOrder {
  status: OrderStatus;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  order_items: Array<{ quantity: number }>;
}

export interface SessionSummary {
  subtotal: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  orderCount: number;
}

export interface SessionBillItem {
  id: string;
  name: string;
  quantity: number;
  lineTotal: number;
}

export interface SessionBillOrder {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  customerName: string | null;
  subtotal: number;
  taxAmount: number;
  total: number;
  createdAt: string;
  items: SessionBillItem[];
}

export interface SessionBill {
  id: string;
  openedAt: string;
  lastActivityAt: string;
  orders: SessionBillOrder[];
  subtotal: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  orderCount: number;
}

export interface ServiceRequestSummary {
  id: string;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  createdAt: string;
  acknowledgedAt: string | null;
}

export interface PublicTableState {
  cafe: {
    name: string;
    logoUrl: string | null;
    currency: string;
  };
  table: {
    label: string;
  };
  session: SessionBill | null;
  recentlyClosedAt: string | null;
  blocked: boolean;
  requests: ServiceRequestSummary[];
}

export type ServiceRequestTableJoin = OrderTableJoin;

export type ServiceRequestWithTable = ServiceRequest & {
  cafe_tables?: ServiceRequestTableJoin;
};

export type TableSessionWithDetails = TableSession & {
  cafe_tables?: ServiceRequestTableJoin;
  orders: OrderWithDetails[];
};

export type ExpenseCategory =
  | "ingredients"
  | "supplies"
  | "salaries"
  | "rent"
  | "utilities"
  | "marketing"
  | "other";

export interface Expense {
  id: string;
  cafe_id: string;
  category: ExpenseCategory;
  amount: number;
  spent_on: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type ExpenseRow = Omit<Expense, "amount"> & {
  amount: number | string;
};

export interface ReportSummary {
  sales: number;
  netSales: number;
  tax: number;
  orders: number;
  average: number;
  expenses: number;
  expenseCount: number;
  profit: number;
}

export interface ReportDailyRow {
  date: string;
  orders: number;
  sales: number;
  netSales: number;
  expenses: number;
  profit: number;
}

export interface ReportTopItem {
  name: string;
  quantity: number;
  revenue: number;
}

export interface ReportHourRow {
  hour: number;
  orders: number;
  sales: number;
}

export interface ReportTableRow {
  label: string;
  orders: number;
  sales: number;
}

export interface ReportExpenseCategoryRow {
  category: ExpenseCategory;
  total: number;
}

export interface ReportData {
  summary: ReportSummary;
  daily: ReportDailyRow[];
  topItems: ReportTopItem[];
  hours: ReportHourRow[];
  tables: ReportTableRow[];
  expenseCategories: ReportExpenseCategoryRow[];
}

export type ReportChartPeriod = "day" | "week" | "month";

export interface ReportChartBucket {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  orders: number;
  sales: number;
  expenses: number;
  profit: number;
}

export function tableLabel(join: OrderTableJoin): string | null {
  if (!join) return null;
  if (Array.isArray(join)) return join[0]?.label ?? null;
  return join.label ?? null;
}
