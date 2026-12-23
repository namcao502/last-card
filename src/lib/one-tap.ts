// Google One Tap ("Continue as ...") via Google Identity Services; Chrome shows it through FedCM.
// The returned Google ID token is exchanged for a Firebase session by the caller.

const GIS_SRC = 'https://accounts.google.com/gsi/client';

interface GisCredentialResponse { credential: string }
interface GisId {
  initialize: (config: {
    client_id: string;
    callback: (response: GisCredentialResponse) => void;
    auto_select: boolean;
    cancel_on_tap_outside: boolean;
    context: 'signin';
  }) => void;
  prompt: () => void;
  cancel: () => void;
}
interface GisWindow { google?: { accounts?: { id?: GisId } } }

let scriptPromise: Promise<GisId> | null = null;

/** Load the GIS script once; resolves with `google.accounts.id`. */
function loadGis(): Promise<GisId> {
  scriptPromise ??= new Promise<GisId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => {
      const id = (window as GisWindow).google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error('Google Identity Services did not load'));
    };
    script.onerror = () => reject(new Error('Could not load Google Identity Services'));
    document.head.append(script);
  }).catch((e: unknown) => {
    scriptPromise = null; // allow a retry on the next page visit
    throw e;
  });
  return scriptPromise;
}

/** Show One Tap; `onIdToken` gets the Google ID token. Returns a function that closes the prompt. */
export function startOneTap(clientId: string, onIdToken: (idToken: string) => void): () => void {
  let stopped = false;
  let gis: GisId | null = null;
  loadGis()
    .then((id) => {
      if (stopped) return;
      gis = id;
      id.initialize({
        client_id: clientId,
        callback: (response) => onIdToken(response.credential),
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin',
      });
      id.prompt();
    })
    .catch((e: unknown) => console.warn('One Tap unavailable', e));
  return () => {
    stopped = true;
    gis?.cancel();
  };
}

/** Test hook: forget the loaded script. */
export function resetOneTapForTests(): void {
  scriptPromise = null;
}
