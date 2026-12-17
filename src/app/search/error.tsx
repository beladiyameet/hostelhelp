"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Route error boundary for /search discovery listings.
 */
export default function SearchRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-lg rounded-2xl">
        <CardContent className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-foreground">
              Search is temporarily unavailable
            </h1>
            <p className="text-sm text-muted-foreground">
              We couldn’t load search results right now. Please try again; your
              public search URL and filters have not changed.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button type="button" onClick={reset} size="sm">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Try Again</span>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/search">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Explore all stays</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
