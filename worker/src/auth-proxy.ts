// Serves Firebase Auth's sign-in helpers from our own domain, so Google shows "continue to <our host>"
// instead of <project>.firebaseapp.com. Firebase's "redirect best practices", option 3: a transparent
// reverse proxy (never a 302) of /__/auth/* and the /__/firebase/init.json the handler reads.

const PROXIED_PREFIXES: readonly string[] = ['/__/auth/', '/__/firebase/'];

/** The firebaseapp.com URL a request should be proxied to, or null when the path is not an auth helper. */
export function authProxyTarget(requestUrl: string, projectId: string): string | null {
  const url = new URL(requestUrl);
  if (!PROXIED_PREFIXES.some((p) => url.pathname.startsWith(p))) return null;
  return `https://${projectId}.firebaseapp.com${url.pathname}${url.search}`;
}

/** Forwards the request (method, headers, body) to the project's firebaseapp.com host. */
export function proxyAuth(request: Request, target: string): Promise<Response> {
  return fetch(new Request(target, request));
}
