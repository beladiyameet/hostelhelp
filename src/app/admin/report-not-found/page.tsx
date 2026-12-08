import { notFound } from "next/navigation";

/**
 * Triggers a prerendered not-found response when an authenticated Admin is
 * rewritten here from Proxy for a nonexistent or invalid report ID.
 */
export default function AdminReportNotFoundPage(): never {
  notFound();
}
