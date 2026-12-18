export function publicRead(error: { code?: string } | null, found: boolean) {
  if (error) return error.code === "42501" ? "missing" : "failed";
  return found ? "ready" : "missing";
}

export function inventory(error: unknown, length: number) {
  return error ? "unavailable" : length ? "ready" : "empty";
}

export function unread(result: { count: number; hasError: boolean }) {
  return result.hasError ? null : result.count;
}
