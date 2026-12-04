import { Logo } from "@/components/logo";
import { strings } from "@/lib/strings";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <aside className="relative hidden overflow-hidden bg-brand p-10 text-brand-foreground lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full border border-brand-foreground/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full border border-brand-foreground/10" />
        <div className="pointer-events-none absolute right-10 top-1/2 grid grid-cols-4 gap-2 opacity-20">
          {Array.from({ length: 16 }).map((_, index) => (
            <span
              key={index}
              className="h-3 w-3 rounded-[2px] bg-brand-foreground"
              style={{ opacity: index % 3 === 0 ? 0.3 : 1 }}
            />
          ))}
        </div>

        <Logo inverted />

        <div className="relative max-w-lg">
          <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] xl:text-5xl">
            {strings.auth.asideTitle}
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-brand-foreground/70">
            {strings.auth.asideBody}
          </p>
          <ul className="mt-8 space-y-3">
            {strings.auth.asidePoints.map((point) => (
              <li
                key={point}
                className="flex items-center gap-3 text-sm font-medium text-brand-foreground/90"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-brand-foreground/60" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-brand-foreground/70">
          {strings.brand} · {strings.tagline}
        </p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
