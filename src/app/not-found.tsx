import Link from "next/link";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <InfoPageShell badge="404" title="Page unavailable" subtitle="The link may have changed. Continue exploring stays or contact our team for help.">
    <div className="flex flex-wrap gap-3">
      <Button asChild><Link href="/search">Explore stays</Link></Button>
      <Button asChild variant="outline"><Link href="/">Home</Link></Button>
      <Button asChild variant="outline"><Link href="/contact">Contact support</Link></Button>
    </div>
  </InfoPageShell>;
}
