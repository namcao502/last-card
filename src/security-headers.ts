// No strict CSP on purpose: it must be tuned against the live Firebase auth/RTDB/Functions endpoints first.
// Keep public/_headers (Cloudflare static assets) in sync with this list.
export const securityHeaders: Record<string, string> = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
};
