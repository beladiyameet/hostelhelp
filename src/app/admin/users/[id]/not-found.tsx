import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminUserNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="max-w-md">
        <CardContent className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-semibold text-foreground">
              User Account Not Found
            </h1>
            <p className="text-sm text-muted-foreground">
              The requested account could not be found or the user ID is
              invalid.
            </p>
          </div>
          <Button asChild>
            <Link href="/admin/users">Return to User Directory</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
