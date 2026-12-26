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
