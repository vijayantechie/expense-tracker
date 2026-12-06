"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button, Card } from "@/components/ui";

// Shown when something on a page fails, instead of a blank screen.
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
        <TriangleAlert size={22} aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-sm text-neutral-500">
        This page couldn&apos;t load. Your data is safe. Try again, and if it keeps happening, check your database connection.
      </p>
      {error.digest && <p className="text-xs text-neutral-400">Error code: {error.digest}</p>}
      <Button onClick={reset} className="mt-2">
        Try again
      </Button>
    </Card>
  );
}
