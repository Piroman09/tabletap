import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";

export function InvalidQr() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Logo />
      <h1 className="mt-8 max-w-md font-display text-3xl font-bold tracking-tight">
        {strings.menu.invalidQrTitle}
      </h1>
      <p className="mt-3 max-w-sm text-sm text-muted-foreground">
        {strings.menu.invalidQrBody}
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/">{strings.common.back}</Link>
      </Button>
    </main>
  );
}

export function MenuSetupMissing() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Logo />
      <h1 className="mt-8 font-display text-2xl font-bold">Menu unavailable</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {strings.common.notConfigured}
      </p>
    </main>
  );
}
