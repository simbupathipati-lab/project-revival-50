import {describe, expect, it, vi} from 'vitest';
import {completeAuthCallback, managedOAuthRedirect} from '@/lib/verse/auth';

function auth(session: unknown | null = null) {
  return {
    getSession: vi.fn().mockResolvedValue({data: {session}, error: null}),
    exchangeCodeForSession: vi.fn().mockResolvedValue({data: {session: {user: {id: 'player'}}}, error: null}),
  };
}
describe('Authentication callback', () => {
  it('uses the persisted session without exchanging an already-consumed code', async () => {
    const client = auth({user: {id: 'player'}});
    await completeAuthCallback(client, 'https://play-hariniverse.vercel.app/auth/callback?code=already-consumed');
    expect(client.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('accepts implicit tokens restored by client initialization', async () => {
    const client = auth({user: {id: 'player'}});
    await completeAuthCallback(client, 'https://play-hariniverse.vercel.app/auth/callback#access_token=test');
    expect(client.getSession).toHaveBeenCalledOnce();
    expect(client.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('exchanges an unprocessed code before completing login', async () => {
    const client = auth();
    await completeAuthCallback(client, 'https://play-hariniverse.vercel.app/auth/callback?code=new-code');
    expect(client.exchangeCodeForSession).toHaveBeenCalledWith('new-code');
  });
  it('rejects an empty callback instead of reporting successful login', async () => {
    await expect(completeAuthCallback(auth(), 'https://play-hariniverse.vercel.app/auth/callback')).rejects.toThrow('No sign-in session');
  });
  it('rejects denied login even with an earlier session', async () => {
    const client = auth({user: {id: 'player'}});
    await expect(completeAuthCallback(client, 'https://play-hariniverse.vercel.app/auth/callback#error=access_denied')).rejects.toThrow('cancelled');
    expect(client.getSession).not.toHaveBeenCalled();
  });
  it('does not treat failed exchange as an authenticated session', async () => {
    const client = auth();
    client.exchangeCodeForSession.mockResolvedValue({data: {session: null}, error: {message: 'expired'}});
    await expect(completeAuthCallback(client, 'https://play-hariniverse.vercel.app/auth/callback?code=expired')).rejects.toThrow('Unable to complete');
  });
});

describe('Managed OAuth on Vercel', () => {
  const request = (callback = 'https://play-hariniverse.vercel.app/auth/callback', provider = 'google') => {
    const url = new URL('https://play-hariniverse.vercel.app/~oauth/initiate');
    url.searchParams.set('provider', provider);
    url.searchParams.set('state', '0123456789abcdef0123456789abcdef');
    url.searchParams.set('redirect_uri', callback);
    return url.href;
  };
  it('routes Google login to this project’s existing managed broker', () => {
    const response = managedOAuthRedirect(request());
    expect(response.status).toBe(302);
    const target = new URL(response.headers.get('Location') ?? '');
    expect(target.origin).toBe('https://akhilverseee.lovable.app');
    
    expect(target.pathname).toBe('/~oauth/initiate');
    expect(target.searchParams.get('redirect_uri')).toBe('https://play-hariniverse.vercel.app/auth/callback');
    expect(target.searchParams.get('state')).toBe('0123456789abcdef0123456789abcdef');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('preserves the existing Lovable provider as well', () => {
    expect(managedOAuthRedirect(request(undefined, 'lovable')).status).toBe(302);
  });
  it.each(['https://attacker.example/auth/callback', 'https://play-hariniverse.vercel.app/profile', 'https://play-hariniverse.vercel.app/auth/callback?next=https://attacker.example'])('rejects unsafe return address %s', (callback) => {
    expect(managedOAuthRedirect(request(callback)).status).toBe(400);
  });
  it('rejects unsupported providers and missing state', () => {
    expect(managedOAuthRedirect(request(undefined, 'github')).status).toBe(400);
    expect(managedOAuthRedirect('https://play-hariniverse.vercel.app/~oauth/initiate?provider=google').status).toBe(400);
  });
});
