import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Logo />
      <p className="mt-8 font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-3 max-w-md font-display text-3xl font-bold tracking-tight sm:text-4xl">
        This page isn&apos;t on the menu.
      </h1>
      <p className="mt-3 max-w-sm text-sm text-muted-foreground">
        The link may be old or the page may have moved. If you scanned a table
        QR code, please ask the staff for help.
      </p>
      <div className="mt-7 flex gap-3">
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    </main>
  );
}
