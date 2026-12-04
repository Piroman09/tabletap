"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="font-mono text-sm text-primary">Something went wrong</p>
      <h1 className="mt-3 max-w-md font-display text-3xl font-bold tracking-tight">
        We couldn&apos;t load this page.
      </h1>
      <p className="mt-3 max-w-sm text-sm text-muted-foreground">
        Try again. If it keeps happening, check the server logs or contact
        support.
      </p>
      <Button onClick={reset} className="mt-7">
        Try again
      </Button>
    </main>
  );
}
