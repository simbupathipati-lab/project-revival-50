import {useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {SocialButtons} from './social';
import {settingsSchema,type Admin} from '@/lib/verse/cloud';
import {Link,useNavigate} from '@tanstack/react-router';
import {Clock,Search,Medal,Settings,Shield,Gamepad2,ArrowRight,Check,Volume2,LockKeyhole} from 'lucide-react';
import {games,achievements} from '@/lib/verse/data';
import {useVerse,challengeConfig} from './store';
import {GameCards,ChallengeCards} from './home';
import {ResetCountdown} from './universe/fx';
import {AdminOverview,AdminPlayers} from './admin';
import {ConfirmDialog} from './confirm-dialog';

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
  const {state,update,player,ready,pending}=useVerse();
  const [entered,setEntered]=useState(true),[tab,setTab]=useState('Overview');
  const [draft,setDraft]=useState<Admin>(state.admin);
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{if(!dirty)setDraft(state.admin);},[state.admin,dirty]);
  const tabs=['Overview','Players','Games','Leaderboard','Challenges','Achievements','Announcements','Website settings','Activity'];
  const adminImmediate=(key:keyof Admin,value:unknown)=>update(s=>({...s,admin:{...s.admin,[key]:value}}));
  const editDraft=<K extends keyof Admin>(key:K,value:Admin[K])=>{setDraft(d=>({...d,[key]:value}));setDirty(true);};
  const saveDraft=()=>{
    const merged:Admin={...draft,maintenance:state.admin.maintenance,disabled:state.admin.disabled};
    update(s=>({...s,admin:merged}));
    setDirty(false);
  };
  const revertDraft=()=>{setDraft(state.admin);setDirty(false);};
  if(!ready)return <PageSkeleton/>;
  if(!state.isAdmin||!entered)return <div className="page-content"><PageTitle kicker="OWNER CONTROL ROOM" title="Administration." description="Only administrator accounts can manage the Verse."/><div className="empty-state panel"><Shield size={44}/><h2>Administrator access required</h2><p>{player?"This account does not have administrator access.":"Log in with an administrator account to continue."}</p>{state.isAdmin?<button type="button" className="button" onClick={()=>setEntered(true)}>Enter dashboard</button>:<Link to="/games" className="button">Back to the games</Link>}</div></div>;
  return <div className="page-content">
    <PageTitle kicker="OWNER CONTROL ROOM" title="Your universe. Your controls." description="Manage shared settings, player profiles and submitted scores. Latest and best 1,000 sessions shown."/>
    <div className="filter-tabs admin-tabs">{tabs.map(t=><button type="button" key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}<button type="button" onClick={()=>setEntered(false)}>Exit admin</button></div>
    {dirty&&<div className="panel admin-save-bar" role="status"><span>You have unsaved configuration changes.</span><div className="hero-actions"><button type="button" className="button secondary small" onClick={revertDraft}>Discard</button><button type="button" className="button small" disabled={pending} onClick={saveDraft}>{pending?'Saving…':'Save changes'}</button></div></div>}
    {tab==='Overview'&&<><AdminOverview/><section className="panel settings-panel"><h2>Website status</h2><label className="toggle-row"><span>Maintenance mode</span><input type="checkbox" checked={state.admin.maintenance} onChange={e=>adminImmediate('maintenance',e.target.checked)}/></label><label>XP per completed session<input type="number" min="0" max="1000" value={draft.reward} onChange={e=>editDraft('reward',Math.max(0,Math.min(1000,Number(e.target.value))))}/></label></section></>}
    {tab==='Players'&&<AdminPlayers/>}
    {tab==='Games'&&<div className="settings-grid">{games.map(g=><section className="panel settings-panel" key={g.id}><h2>{g.name}</h2><label className="toggle-row"><span>Game enabled</span><input type="checkbox" checked={!state.admin.disabled.includes(g.id)} onChange={e=>adminImmediate('disabled',e.target.checked?state.admin.disabled.filter(id=>id!==g.id):[...state.admin.disabled,g.id])}/></label><label>Description<textarea value={draft.descriptions[g.id]??g.description} onChange={e=>editDraft('descriptions',{...draft.descriptions,[g.id]:e.target.value})}/></label></section>)}</div>}
    {tab==='Leaderboard'&&<div className="panel activity">{state.results.length?state.results.map(r=><div key={r.id}><span>{games.find(g=>g.id===r.game)?.name} · {state.players.find(p=>p.id===r.player)?.name??'Guest'}</span><strong>{r.score}</strong><button type="button" onClick={()=>update(s=>({...s,results:s.results.filter(x=>x.id!==r.id)}))}>Remove score</button></div>):<p>No submitted scores.</p>}</div>}
    {tab==='Challenges'&&<><div className="settings-grid">{games.map(g=>{const config=challengeConfig(draft,g.id);return <section className="panel settings-panel" key={g.id}><h2>{g.name}</h2><label>Daily target<input aria-label={`${g.name} daily target`} type="number" min="1" max="100" value={config.target} onChange={e=>editDraft('challenges',{...draft.challenges,[g.id]:{...config,target:Math.max(1,Math.min(100,Number(e.target.value)))}})}/></label><label>Daily reward XP<input aria-label={`${g.name} daily reward`} type="number" min="0" max="1000" value={config.reward} onChange={e=>editDraft('challenges',{...draft.challenges,[g.id]:{...config,reward:Math.max(0,Math.min(1000,Number(e.target.value)))}})}/></label></section>;})}</div><ChallengeCards all/><ConfirmDialog trigger={<button type="button" className="button secondary">Reset daily progress</button>} title="Reset all daily progress?" description="This clears progress for everyone while preserving today’s reward claims to prevent duplicate XP." confirmLabel="Reset progress" danger onConfirm={()=>update(s=>({...s,daily:Object.fromEntries(Object.entries(s.daily).map(([key,d])=>[key,{...d,progress:0,claimed:d.date===new Date().toISOString().slice(0,10)&&d.claimed}]))}))}/><p className="notice">Save changes above after editing targets or rewards.</p></>}
    {tab==='Achievements'&&<div className="panel activity"><label>XP per new achievement<input aria-label="Achievement reward XP" type="number" min="0" max="1000" value={draft.badgeReward} onChange={e=>editDraft('badgeReward',Math.max(0,Math.min(1000,Number(e.target.value))))}/></label>{achievements.map(a=><div key={a.id}><span>{a.icon} {a.name}</span><span>{a.desc}</span><strong>{draft.badgeReward} XP</strong></div>)}</div>}
    {tab==='Announcements'&&<section className="panel settings-panel"><h2>Homepage announcement</h2><label>Announcement<textarea value={draft.announcement} onChange={e=>editDraft('announcement',e.target.value)} maxLength={240}/></label><p className="notice">Click “Save changes” to publish this announcement on the homepage.</p></section>}
    {tab==='Website settings'&&<section className="panel settings-panel"><label>Website name<input value={draft.brand} onChange={e=>editDraft('brand',e.target.value)} maxLength={30}/></label><label>Tagline<input value={draft.tagline} onChange={e=>editDraft('tagline',e.target.value)} maxLength={100}/></label><label>Accent color<input type="color" value={draft.accent} onChange={e=>editDraft('accent',e.target.value)}/></label><label>XP per completed session<input type="number" min="0" max="1000" value={draft.reward} onChange={e=>editDraft('reward',Math.max(0,Math.min(1000,Number(e.target.value))))}/></label></section>}
    {tab==='Activity'&&<div className="panel activity">{state.logs.length?state.logs.map((l,i)=><div key={`${i}-${l}`}><span>{l}</span></div>):<p>No activity yet.</p>}</div>}
  </div>;
}
