"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ReceiptText,
  Settings,
  ShieldCheck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { roleHome } from "@/lib/permissions";
import { strings } from "@/lib/strings";
import type { MemberRole } from "@/lib/types";

const ownerNav = [
  { href: "/dashboard", label: strings.nav.dashboard, icon: LayoutDashboard },
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
  { href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText },
  {
    href: "/dashboard/orders/history",
    label: strings.nav.history,
    icon: History,
  },
  { href: "/dashboard/reports", label: strings.nav.reports, icon: BarChart3 },
  { href: "/dashboard/menu", label: strings.nav.menu, icon: UtensilsCrossed },
  { href: "/dashboard/tables", label: strings.nav.tables, icon: QrCode },
  { href: "/dashboard/staff", label: strings.nav.staff, icon: Users },
  { href: "/dashboard/settings", label: strings.nav.settings, icon: Settings },
];

const managerNav = [
  { href: "/dashboard", label: strings.nav.dashboard, icon: LayoutDashboard },
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
  { href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText },
  {
    href: "/dashboard/orders/history",
    label: strings.nav.history,
    icon: History,
  },
  { href: "/dashboard/menu", label: strings.nav.menu, icon: UtensilsCrossed },
  { href: "/dashboard/tables", label: strings.nav.tables, icon: QrCode },
];

const staffNav = [
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
  { href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText },
];

const kitchenNav = [
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
];

const navByRole: Record<MemberRole, typeof ownerNav> = {
  owner: ownerNav,
  manager: managerNav,
  staff: staffNav,
  kitchen: kitchenNav,
};

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  if (href === "/dashboard/orders") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({
  items,
  pathname,
  onNavigate,
}: {
  items: typeof ownerNav;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardShell({
  children,
  cafeName,
  userEmail,
  role,
  isSuperAdmin,
}: {
  children: React.ReactNode;
  cafeName: string;
  userEmail: string;
  role: MemberRole;
  isSuperAdmin: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = navByRole[role] ?? staffNav;
  const wide = pathname === "/dashboard/orders";

  return (
    <div className="min-h-screen bg-background print:bg-white">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-card print:hidden",
          wide ? "xl:flex" : "lg:flex",
        )}
      >
        <div className="flex h-16 items-center border-b px-5">
          <Link href={roleHome(role)} aria-label="Dashboard home">
            <Logo />
          </Link>
        </div>
        <div className="border-b px-5 py-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Cafe
          </p>
          <p className="mt-0.5 truncate font-display text-base font-semibold">
            {cafeName}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <NavLinks items={nav} pathname={pathname} />
          {isSuperAdmin && (
            <div className="mt-4 border-t pt-4">
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <ShieldCheck className="h-[18px] w-[18px]" />
                {strings.nav.admin}
              </Link>
            </div>
          )}
        </div>
        <div className="border-t p-3">
          <div className="mb-1 flex items-center justify-between px-2">
            <span className="text-xs font-medium text-muted-foreground">
              {strings.theme.label}
            </span>
            <ThemeToggle />
          </div>
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {initials(cafeName) || "T"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{cafeName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {userEmail}
              </p>
            </div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              {strings.nav.logout}
            </button>
          </form>
        </div>
      </aside>

      <header
        className={cn(
          "sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur print:hidden",
          wide ? "xl:hidden" : "lg:hidden",
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <p className="truncate font-display text-base font-semibold">
            {cafeName}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary"
                aria-label="Account menu"
              >
                {initials(userEmail) || "U"}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="font-normal">
                <p className="text-xs text-muted-foreground">Signed in as</p>
                <p className="truncate text-sm font-medium">{userEmail}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {isSuperAdmin && (
                <DropdownMenuItem asChild>
                  <Link href="/admin">
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    {strings.nav.admin}
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <form action={logoutAction} className="w-full">
                  <button type="submit" className="flex w-full items-center">
                    <LogOut className="mr-2 h-4 w-4" />
                    {strings.nav.logout}
                  </button>
                </form>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="left-0 top-0 flex h-full w-[19rem] max-w-[88vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-r p-0">
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          <div className="flex h-16 items-center border-b px-5">
            <Link
              href={roleHome(role)}
              aria-label="Dashboard home"
              onClick={() => setMobileOpen(false)}
            >
              <Logo />
            </Link>
          </div>
          <div className="border-b px-5 py-4">
            <p className="truncate font-display text-base font-semibold">
              {cafeName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4">
            <NavLinks
              items={nav}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
            {isSuperAdmin && (
              <div className="mt-4 border-t pt-4">
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <ShieldCheck className="h-[18px] w-[18px]" />
                  {strings.nav.admin}
                </Link>
              </div>
            )}
          </div>
          <div className="border-t p-3">
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="w-full justify-start text-muted-foreground"
              >
                <LogOut className="h-4 w-4" />
                {strings.nav.logout}
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      <main className={cn("print:pl-0", wide ? "xl:pl-64" : "lg:pl-64")}>
        <div
          className={cn(
            "mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0",
            wide ? "max-w-[1400px]" : "max-w-6xl",
          )}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
