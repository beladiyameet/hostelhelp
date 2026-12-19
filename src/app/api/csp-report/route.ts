// CSP reports may contain callback URLs. Never retain or log their payloads.
export function POST() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
