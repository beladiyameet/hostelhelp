import Link from "next/link";
import { ArrowLeft, FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminVerificationNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <FileSearch className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground">
              Property Verification Not Found
            </h1>
            <p className="text-sm text-muted-foreground">
              The requested property ID is invalid or no matching property exists
              for verification review.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/admin/properties?tab=queue">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to Verification Queue</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
