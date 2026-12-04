import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChefHat,
  MonitorSmartphone,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { VegMark } from "@/components/menu/veg-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";
import { formatCurrency } from "@/lib/format";

const featureIcons = [QrCode, MonitorSmartphone, UtensilsCrossed, ChefHat];

const phoneItems = [
  { name: "Masala Chai", price: 40, veg: true },
  { name: "Cappuccino", price: 120, veg: true },
  { name: "Paneer Tikka Wrap", price: 150, veg: true },
  { name: "Chicken Croissant", price: 180, veg: false },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="TableTap home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <a href="#pricing" className="transition-colors hover:text-foreground">
              Pricing
            </a>
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/login">{strings.nav.login}</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">
                {strings.landing.primaryCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(26,91,63,0.07),transparent_38%)]" />
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:py-24">
            <div className="relative z-10">
              <p className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-primary">
                <span className="h-2 w-2 rounded-full bg-primary" />
                {strings.landing.eyebrow}
              </p>
              <h1 className="max-w-xl font-display text-[2.9rem] font-bold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-6xl lg:text-[4.4rem]">
                {strings.landing.headline}
              </h1>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                {strings.landing.subhead}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href="/signup">{strings.landing.primaryCta}</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#how">{strings.landing.secondaryCta}</a>
                </Button>
              </div>
              <p className="mt-6 text-sm text-muted-foreground">
                No app for customers. No commission on orders. Set up in an
                afternoon.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-[30rem] lg:max-w-none">
              <div className="relative overflow-hidden rounded-[2rem] bg-brand px-5 pb-8 pt-9 sm:px-8">
                <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full border border-brand-foreground/10" />
                <div className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full border border-brand-foreground/10" />
                <div className="theme-light relative mx-auto w-[16.5rem] rounded-[2.25rem] border-[7px] border-stone-950 bg-white text-foreground shadow-2xl">
                  <div className="mx-auto mt-1 h-1.5 w-16 rounded-full bg-stone-950/20" />
                  <div className="px-4 pb-5 pt-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-display text-lg font-bold leading-tight">
                          Demo Cafe
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Table 7 · Dine in
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
                        Open
                      </span>
                    </div>
                    <div className="mt-3 flex h-8 items-center rounded-lg border bg-stone-50 px-2.5 text-[11px] text-muted-foreground">
                      Search the menu
                    </div>
                    <div className="mt-3 flex gap-1.5">
                      {["All", "Coffee", "Snacks"].map((chip, index) => (
                        <span
                          key={chip}
                          className={
                            index === 0
                              ? "rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold text-white"
                              : "rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-medium text-stone-500"
                          }
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 space-y-3">
                      {phoneItems.slice(0, 3).map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center gap-2.5 border-b border-dashed pb-3 last:border-0"
                        >
                          <div className="h-11 w-11 shrink-0 rounded-lg bg-gradient-to-br from-stone-200 to-stone-100" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <VegMark isVeg={item.veg} size={11} />
                              <p className="truncate text-[11px] font-semibold">
                                {item.name}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              {formatCurrency(item.price)}
                            </p>
                          </div>
                          <span className="rounded-md border border-primary/30 px-2 py-1 text-[9px] font-bold text-primary">
                            Add
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex h-9 items-center justify-between rounded-lg bg-primary px-3 text-[10px] font-semibold text-white">
                      <span>2 items</span>
                      <span>₹160 · View cart</span>
                    </div>
                  </div>
                </div>

                <div className="theme-light absolute -bottom-3 left-3 w-[13.5rem] rounded-xl border bg-card p-3 text-foreground shadow-xl sm:left-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-muted-foreground">
                      New order
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-bold text-primary">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      Live
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <p className="font-display text-2xl font-bold leading-none">
                      #104
                    </p>
                    <p className="text-[10px] text-muted-foreground">Table 7</p>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    1 × Cappuccino · 2 × Masala Chai
                  </p>
                </div>
              </div>
              <p className="mt-5 text-center text-xs font-medium text-muted-foreground">
                The customer view — no download, no login.
              </p>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="border-t border-border bg-muted/40 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {strings.landing.featuresTitle}
              </h2>
              <p className="mt-3 text-muted-foreground">
                Everything a small cafe needs to take orders at the table, without
                a commission or an app store.
              </p>
            </div>
            <div className="mt-10 grid gap-x-10 gap-y-0 sm:grid-cols-2">
              {strings.landing.features.map((feature, index) => {
                const Icon = featureIcons[index] ?? QrCode;
                return (
                  <div
                    key={feature.title}
                    className="border-t border-border py-7 sm:py-8"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-semibold">
                          {feature.title}
                        </h3>
                        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                          {feature.body}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="how" className="bg-brand py-16 text-brand-foreground sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <div>
                <h2 className="max-w-md font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                  {strings.landing.howTitle}
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-foreground/70">
                  No new hardware. No installer. If you can print a QR code and
                  open a browser, you can run TableTap.
                </p>
                <Button
                  asChild
                  size="lg"
                  className="mt-8 bg-brand-foreground text-brand hover:bg-brand-foreground/90"
                >
                  <Link href="/signup">
                    {strings.landing.primaryCta}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <ol className="space-y-0">
                {strings.landing.steps.map((step, index) => (
                  <li
                    key={step}
                    className="flex items-start gap-5 border-t border-brand-foreground/15 py-5 first:border-t-0 first:pt-0"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-foreground/25 font-display text-sm font-bold">
                      {index + 1}
                    </span>
                    <p className="pt-1.5 text-base font-medium sm:text-lg">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="pricing" className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  {strings.landing.pricingTitle}
                </h2>
                <p className="mt-4 max-w-md text-muted-foreground">
                  {strings.landing.pricingBody}
                </p>
                <p className="mt-6 text-sm text-muted-foreground">
                  Prefer to talk first?{" "}
                  <a
                    className="font-medium text-primary underline underline-offset-4"
                    href="mailto:hello@tabletap.app"
                  >
                    {strings.landing.contact}
                  </a>
                  .
                </p>
              </div>
              <div className="relative rounded-2xl border-2 border-primary/15 bg-card p-6 shadow-[0_20px_60px_-30px_rgba(26,91,63,0.35)] sm:p-8">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-5xl font-bold tracking-tight sm:text-6xl">
                    {strings.landing.price}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {strings.landing.perMonth}
                  </span>
                </div>
                <div className="my-6 border-t border-dashed" />
                <ul className="space-y-3">
                  {strings.landing.pricingPoints.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild size="lg" className="mt-7 w-full">
                  <Link href="/signup">{strings.landing.primaryCta}</Link>
                </Button>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Pay by UPI or bank transfer. We activate your cafe manually.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo />
            <p className="mt-2 text-sm text-muted-foreground">
              {strings.landing.footerNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <Link href="/login" className="hover:text-foreground">
              {strings.nav.login}
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              {strings.nav.signup}
            </Link>
            <a href="mailto:hello@tabletap.app" className="hover:text-foreground">
              hello@tabletap.app
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
