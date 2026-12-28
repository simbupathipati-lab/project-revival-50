import {useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {SocialButtons} from './social';
import {settingsSchema} from '@/lib/verse/cloud';
import {Link,useNavigate} from '@tanstack/react-router';
import {Clock,Search,Medal,Settings,Gamepad2,ArrowRight,Check,Volume2,LockKeyhole} from 'lucide-react';
import {games,achievements} from '@/lib/verse/data';
import {useVerse} from './store';
import {GameCards,ChallengeCards} from './home';
import {ResetCountdown} from './universe/fx';
import {AdminPanel} from './admin';

export function PageSkeleton(){return <div className="page-content" role="status" aria-label="Loading"><div className="skeleton sk-title"/><div className="skeleton sk-banner"/><div className="sk-row"><div className="skeleton"/><div className="skeleton"/><div className="skeleton"/></div><div className="skeleton sk-block"/></div>;}
export function PageTitle({kicker,title,description}:{kicker:string;title:string;description:string}){return <div className="page-title"><span className="section-kicker">{kicker}</span><h1>{title}</h1><p>{description}</p></div>;}
export function GamesPage({category='All games',q='',onFilter}:{category?:string;q?:string;onFilter:(category:string,q:string)=>void}){return <div className="page-content"><PageTitle kicker="SIX WORLDS. YOUR CHOICE." title="Find your next obsession." description="From gravity-defying runs to mind-bending mysteries. Jump right in."/><div className="filter-row"><div className="filter-tabs" role="group" aria-label="Filter games by category">{['All games','Arcade','Mystery','Strategy','Puzzle','Observation','Action'].map(f=><button type="button" aria-pressed={category===f} className={category===f?'active':''} key={f} onClick={()=>onFilter(f,q)}>{f}</button>)}</div><label className="search-box"><Search size={16}/><input aria-label="Search games" value={q} onChange={e=>onFilter(category,e.target.value)} placeholder="Find a game…"/></label></div><GameCards filter={category} query={q}/>{!games.some(g=>(category==='All games'||g.category===category)&&g.name.toLowerCase().includes(q.toLowerCase()))&&<div className="empty-state"><Search/><h2>No games found</h2><button type="button" className="button" onClick={()=>onFilter('All games','')}>Reset filters</button></div>}</div>;}
export {LeaderboardPage} from './leaderboard';
export function AchievementsPage(){
  const {player,state}=useVerse();
  const unlockedCount=player?.unlocked.filter(id=>achievements.some(a=>a.id===id)).length??0;
  return <div className="page-content"><PageTitle kicker="COLLECT MOMENTS OF GREATNESS" title="Your trophy cabinet." description={`Unlock a badge once, earn ${state.admin.badgeReward} bonus XP, and keep pushing your limits.`}/><div className="achievement-summary panel"><Medal size={36}/><strong>{unlockedCount} / {achievements.length}</strong><span>achievements unlocked</span><div className="progress summary-progress"><i style={{width:`${unlockedCount/achievements.length*100}%`}}/></div></div><div className="achievement-grid">{achievements.map(a=><article className={`panel achievement ${player?.unlocked.includes(a.id)?'unlocked':''}`} key={a.id}><span className="achievement-icon">{a.icon}</span><h3>{a.name}</h3><p>{a.desc}</p><span className="local-tag">{player?.unlocked.includes(a.id)?'✓ UNLOCKED':'🔒 LOCKED'} · {state.admin.badgeReward} XP</span></article>)}</div>{!player&&<p className="notice">Guest play does not save online progress. <Link to="/register">Create an account</Link> to earn personal XP and badges.</p>}</div>;
}
export function ChallengesPage(){return <div className="page-content"><PageTitle kicker="TODAY'S MISSION BOARD" title="Daily missions." description="Complete each daily objective for its listed XP reward. Rewards are granted once per UTC date and reset at midnight UTC."/><p className="reset mission-reset"><Clock size={14}/><ResetCountdown/></p><ChallengeCards all/></div>;}

export function AuthPage({register=false}:{register?:boolean}){
  const v=useVerse(),navigate=useNavigate();
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[resetMode,setResetMode]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  return <div className="page-content auth-page"><div className="auth-intro"><span className="section-kicker">YOUR NEXT LEVEL STARTS HERE</span><h1>{register?'Become part of\nthe Verse.':resetMode?'Reset your\npassword.':'Welcome back,\nplayer.'}</h1><p>Find your world. Earn your badges.<br/>Write your own gaming story.</p><div className="auth-orb" aria-hidden="true"><i/><i/><i/><Gamepad2 size={54}/></div></div><form className="panel auth-form" onSubmit={async e=>{
    e.preventDefault();setError('');setMessage('');
    if(resetMode){
      setBusy(true);
      try{
        const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/auth/callback'});
        if(error)throw error;
        setMessage('If an account exists for that email, a password reset link has been sent.');
      }catch(err){setError(err instanceof Error?err.message:'Unable to send reset email. Please retry.');}
      finally{setBusy(false);}
      return;
    }
    if(register&&password!==confirm){setError('Passwords must match.');return;}
    setBusy(true);
    try{
      if(register){const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+'/auth/callback'}});if(error)throw error;if(!data.session){setMessage('Check your email to confirm your account, then log in.');return;}}
      else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;}
      await navigate({to:'/profile'});
    }catch(err){setError(err instanceof Error?err.message:'Unable to sign in. Please retry.');}
    finally{setBusy(false);}
  }}><span className="section-kicker">Akhil Verse account</span><h2>{register?'Create your account':resetMode?'Send password reset link':'Log in to your account'}</h2><p className="notice"><LockKeyhole size={16}/>Sign in to save progress across devices. Player names, avatars, XP, achievements and rankings are visible on public leaderboards and player profiles; preferences remain private.</p>{v.player&&<p className="notice">Signed in as {v.player.name}.</p>}{!resetMode&&<SocialButtons onError={setError}/>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com"/></label>{!resetMode&&<label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required autoComplete={register?'new-password':'current-password'} placeholder="At least 8 characters"/></label>}{register&&!resetMode&&<label>Confirm password<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={8} required autoComplete="new-password"/></label>}{!register&&!resetMode&&<button type="button" className="text-link auth-forgot" onClick={()=>{setResetMode(true);setError('');setMessage('');}}>Forgot password?</button>}{error&&<p role="alert" className="error-text">{error}</p>}{message&&<p role="status" className="notice">{message}</p>}<button className="button" type="submit" disabled={busy}>{busy?'Please wait…':resetMode?'Send reset link':register?'Create account':'Log in'}<ArrowRight size={16}/></button><p className="auth-switch">{resetMode?<button type="button" className="text-link" onClick={()=>{setResetMode(false);setError('');setMessage('');}}>Back to log in</button>:<>{register?'Already have an account?':'New to the universe?'} <Link to={register?'/login':'/register'}>{register?'Log in':'Join the Verse'}</Link></>}</p></form></div>;
}

export {ProfilePage} from './dashboard';

export function SettingsPage(){
  const {state,update}=useVerse(),s=state.settings;
  const [volume,setVolume]=useState(s.volume);
  const volumeTimer=useRef<number|undefined>(undefined);
  useEffect(()=>{setVolume(s.volume);},[s.volume]);
  useEffect(()=>()=>{if(volumeTimer.current!==undefined)window.clearTimeout(volumeTimer.current);},[]);
  const set=(key:keyof typeof s,value:typeof s[keyof typeof s])=>update(x=>({...x,settings:{...x.settings,[key]:value}}));
  const changeVolume=(next:number)=>{
    setVolume(next);
    if(volumeTimer.current!==undefined)window.clearTimeout(volumeTimer.current);
    volumeTimer.current=window.setTimeout(()=>set('volume',next),300);
  };
  return <div className="page-content"><PageTitle kicker="MAKE THE VERSE YOURS" title="Player settings." description="Sign in to save preferences across devices. Guest preferences last for this visit."/><div className="settings-grid"><section className="panel settings-panel"><h2><Volume2 size={20}/>Audio</h2>{(['sound','music'] as const).map(k=><label className="toggle-row" key={k}><span><strong>{k==='sound'?'Sound effects':'Ambient music'}</strong><small>{k==='sound'?'Interface clicks, game feedback and action tones':'A soft futuristic soundscape across the Verse (needs sound effects on)'}</small></span><input type="checkbox" checked={s[k]} onChange={e=>set(k,e.target.checked)}/></label>)}<label>Volume · {volume}%<input type="range" min="0" max="100" value={volume} onChange={e=>changeVolume(Number(e.target.value))}/></label></section><section className="panel settings-panel"><h2><Settings size={20}/>Experience</h2><label>Theme<select value={s.theme} onChange={e=>set('theme',settingsSchema.shape.theme.parse(e.target.value))}><option>Midnight</option><option>Nebula</option></select></label><label className="toggle-row"><span><strong>Animations</strong><small>Decorative motion and transitions</small></span><input type="checkbox" checked={s.animations} onChange={e=>set('animations',e.target.checked)}/></label><label>Default difficulty<select value={s.difficulty} onChange={e=>set('difficulty',settingsSchema.shape.difficulty.parse(e.target.value))}>{['Easy','Medium','Hard','Expert'].map(d=><option key={d}>{d}</option>)}</select></label><label>Control preference<select value={s.controls} onChange={e=>set('controls',settingsSchema.shape.controls.parse(e.target.value))}><option>Keyboard + touch</option><option>Touch first</option></select></label><p className="notice"><Check size={15}/> Changes save automatically.</p></section></div></div>;
}

export function AdminPage(){
  return <AdminPanel/>;
}
