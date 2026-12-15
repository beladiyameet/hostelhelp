import Link from "next/link";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminSupportNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <LifeBuoy className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-foreground">
              Support Ticket Not Found
            </h1>
            <p className="text-sm text-muted-foreground">
              The requested support ticket ID does not exist or could not be
              loaded.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/admin/support">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Support Queue</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
