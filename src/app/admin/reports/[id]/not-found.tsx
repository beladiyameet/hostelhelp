import Link from "next/link";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminReportNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="max-w-md">
        <CardContent className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Flag className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-semibold text-foreground">
              Report Not Found
            </h1>
            <p className="text-sm text-muted-foreground">
              The requested listing report could not be found or the report ID
              is invalid.
            </p>
          </div>
          <Button asChild>
            <Link href="/admin/reports">Return to Listing Reports</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
