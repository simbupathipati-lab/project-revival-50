import {useEffect, useRef, useState} from 'react';
import {createFileRoute, Link, useNavigate} from '@tanstack/react-router';
import {supabase} from '@/integrations/supabase/client';
import {completeAuthCallback} from '@/lib/verse/auth';
import {meta} from '@/lib/verse/data';

export const Route = createFileRoute('/auth/callback')({
  head: () => meta('Completing sign-in', 'Finish signing in and return to your saved player profile.'),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const pending = useRef<Promise<void> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    pending.current ??= completeAuthCallback(supabase.auth, window.location.href);
    const cleanUrl = () => window.history.replaceState(window.history.state, '', '/auth/callback');
    pending.current.then(async () => {
      if (!active) return;
      cleanUrl();
      await navigate({to: '/profile', replace: true});
    }).catch(() => {
      if (!active) return;
      cleanUrl();
      setError('Unable to complete sign-in. Please try logging in again.');
    });
    return () => { active = false; };
  }, [navigate]);
  return <div className="page-content"><section className="panel empty-state">
    <h1>{error ? 'Sign-in could not be completed' : 'Completing sign-in…'}</h1>
    {error ? <><p role="alert">{error}</p><Link to="/login" className="button">Back to login</Link></> : <p role="status">Restoring your session and opening your profile.</p>}
  </section></div>;
}