type CallbackAuth = {
  getSession: () => Promise<{data: {session: unknown | null}; error: {message: string} | null}>;
  exchangeCodeForSession: (code: string) => Promise<{data: {session: unknown | null}; error: {message: string} | null}>;
};

/** The client already restores implicit tokens and automatically exchanges PKCE codes. */
export async function completeAuthCallback(auth: CallbackAuth, href: string): Promise<void> {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  if (url.searchParams.has('error') || hash.has('error')) {
    throw new Error('Sign-in was cancelled or rejected. Please try again.');
  }
  const restored = await auth.getSession();
  if (restored.error) throw new Error('Unable to complete sign-in. Please start Google login again.');
  if (restored.data.session) return;

  // Only exchange when initialization has not already produced a session.
  const code = url.searchParams.get('code');
  if (code) {
    const exchanged = await auth.exchangeCodeForSession(code);
    if (exchanged.error || !exchanged.data.session) {
      throw new Error('Unable to complete sign-in. Please start Google login again.');
    }
    return;
  }
  throw new Error('No sign-in session was received. Please try Google login again.');
}

/** Keep the SDK's managed broker, which exists on Lovable hosting, available on Vercel. */
export function managedOAuthRedirect(requestUrl: string): Response {
  const incoming = new URL(requestUrl);
  const provider = incoming.searchParams.get('provider');
  const state = incoming.searchParams.get('state');
  const redirect = incoming.searchParams.get('redirect_uri');
  if (!['google', 'lovable'].includes(provider ?? '') || !state || !/^[a-zA-Z0-9_-]{16,128}$/.test(state) || !redirect) {
    return new Response('Invalid sign-in request', {status: 400});
  }
  let callback: URL;
  try { callback = new URL(redirect); } catch { return new Response('Invalid sign-in return address', {status: 400}); }
  if (callback.origin !== incoming.origin || callback.pathname !== '/auth/callback' || callback.search || callback.hash) {
    return new Response('Invalid sign-in return address', {status: 400});
  }
  const target = new URL('https://akhilverseee.lovable.app/~oauth/initiate');
  
  for (const key of ['provider', 'state', 'redirect_uri', 'hd', 'prompt', 'login_hint', 'response_mode']) {
    const value = incoming.searchParams.get(key);
    if (value !== null) target.searchParams.set(key, value);
  }
  return new Response(null, {status: 302, headers: {Location: target.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'}});
}
