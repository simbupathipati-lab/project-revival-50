import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export function SocialButtons({ onError }: { onError: (error: string) => void }) {
  const [busy, setBusy] = useState(false);

  async function signIn(provider: 'github' | 'google' | 'facebook') {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      onError(error.message);
      setBusy(false);
    }
  }

  return (
    <div className="social-buttons">
      <Button type="button" variant="outline" disabled={busy} onClick={() => signIn('google')}>
        Continue with Google
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => signIn('github')}>
        Continue with GitHub
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => signIn('facebook')}>
        Continue with Facebook
      </Button>
    </div>
  );
}
