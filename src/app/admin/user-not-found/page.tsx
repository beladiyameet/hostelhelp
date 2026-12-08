import { notFound } from "next/navigation";

/**
 * Triggers a prerendered 404 response when an authenticated Admin is
 * rewritten here from Proxy for a nonexistent or invalid user ID.
 */
export default function AdminUserNotFoundPage(): never {
  notFound();
}
