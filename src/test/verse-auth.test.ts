import {describe, expect, it, vi} from 'vitest';
import {completeAuthCallback} from '@/lib/verse/auth';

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
