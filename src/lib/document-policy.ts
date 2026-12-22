// Exact React shell scripts emitted before request-time nonces are available.
// These are the frame scheduler, boundary bootstrap variants and two boundary
// completions. Recheck on framework upgrades. Never hash arbitrary response HTML.
const shellScripts = [
  "7mu4H06fwDCjmnxxr/xNHyuQC6pLTHr4M2E4jXw5WZs=",
  "RfUHpVn03nF0I9+3LjqkO1sQd+skDqhVcZoazqF+liA=",
  "kyaKBybsHvqmdq5RcfhCZ+crfD0hW2GQeUy0Bp1fWNg=",
  "D9S5KXsSSajKKVF3Jf+B22EHGKgFWMmaLff5rY6FNZc=",
  "fk0hq8vVCEr/mxFfq2UBOsX/0g+NyYZ3M0/b0lAh0gs=",
].map((hash) => "'sha256-" + hash + "'").join(" ");

export function documentPolicy(endpoint?: string) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const dev = process.env.NODE_ENV === "development";

  const origin = endpoint ? new URL(endpoint).origin : "";
  const turnstile="https://challenges.cloudflare.com";
  const realtime = origin.replace(/^http/, "ws");
  return [
    "default-src 'self'", "base-uri 'self'", "object-src 'none'",
    "frame-ancestors 'none'", "form-action 'self'",
    "script-src 'self' 'nonce-" + nonce + "' " + shellScripts + " " + turnstile + (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
    "img-src 'self' data: blob: https://maps.geoapify.com " + origin,
    "frame-src 'self' " + turnstile,
    "connect-src 'self' " + origin + " " + realtime + " " + turnstile,
    "report-uri /api/csp-report",
  ].join("; ");
}
