import Link from "next/link";
import { ArrowLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AdminUpcomingNoticeProps {
  phaseLabel: string;
  summary: string;
}

/**
 * Temporary Phase 1 placeholder notice for Admin routes scheduled in Phases 2-4.
 */
export function AdminUpcomingNotice({
  phaseLabel,
  summary,
}: AdminUpcomingNoticeProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{phaseLabel}</span>
        </span>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {summary}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Overview</span>
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
