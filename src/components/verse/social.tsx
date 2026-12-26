import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export function SocialButtons({
  onError,
}: {
  onError: (error: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function signIn() {
    setBusy(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Unable to sign in. Please retry.');
      setBusy(false);
    }
  }

  return (
    <div className="social-buttons">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={signIn}
      >
        Continue with GitHub
      </Button>
    </div>
  );
}
