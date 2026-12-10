"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center px-4">
      <div className="flex max-w-sm flex-col items-center text-center">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-muted">Nothing you entered was lost. Check your connection and try again.</p>
        <Button onClick={reset} className="mt-6">
          <RotateCcw className="size-4" aria-hidden /> Try again
        </Button>
      </div>
    </main>
  );
}
