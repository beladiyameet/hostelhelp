import Link from "next/link";
import { ArrowLeft, MessageSquareOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function SeekerConversationNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <MessageSquareOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-foreground">
              Conversation Not Found
            </h1>
            <p className="text-sm text-muted-foreground">
              This conversation does not exist or you do not have permission to
              view it.
            </p>
          </div>
          <Button asChild>
            <Link href="/dashboard/inquiries">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to My Inquiries</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
