import {useState} from 'react';
import {useNavigate} from '@tanstack/react-router';
import {lovable} from '@/integrations/lovable';
import {LovableMark} from '@lovable.dev/cloud-auth-js/react';
import {Button} from '@/components/ui/button';
export function SocialButtons({onError}:{onError:(error:string)=>void}){
 const [busy,setBusy]=useState(false),navigate=useNavigate();
 async function signIn(provider:'google'|'lovable'){setBusy(true);try{const result=await lovable.auth.signInWithOAuth(provider,{redirect_uri:window.location.origin+'/auth/callback'});if(result.error)throw result.error;if(!result.redirected)await navigate({to:'/profile'});}catch(e){const message=e instanceof Error?e.message:'';onError(message==='Sign in was cancelled'?'The sign-in window closed before its result reached this page. If you finished signing in, open the website in its own browser tab and sign in there.':message||'Unable to sign in. Please retry.');}finally{setBusy(false);}}
 return <div className="social-buttons"><Button type="button" className="google-sign-in" variant="outline" disabled={busy} onClick={()=>signIn('google')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button><Button type="button" className="lovable-sign-in" variant="outline" disabled={busy} onClick={()=>signIn('lovable')}><LovableMark/>Continue with Lovable</Button></div>;
}
