import { notFound } from "next/navigation";

/**
 * Triggers a prerendered 404 response when an authenticated Admin is
 * rewritten here from Proxy for a nonexistent or invalid verification property ID.
 */
export default function AdminVerificationNotFoundPage(): never {
  notFound();
}
