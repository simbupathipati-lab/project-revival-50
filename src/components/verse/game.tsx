import {useEffect,useState,useCallback,useRef} from 'react';
import {Link} from '@tanstack/react-router';
import {ArrowLeft,Play,Pause,RotateCcw,Volume2,VolumeX,Trophy,Gamepad2,ArrowRight,Info,BookOpen,Settings2,Maximize2,Minimize2,RotateCw,LogOut,X} from 'lucide-react';
import {games,gameInstructions,achievements,levelInfo,type GameId} from '@/lib/verse/data';
import {useVerse} from './store';
import {settingsSchema} from '@/lib/verse/cloud';
import {ArcadeGame} from './arcade';
import {GameIcon} from './universe/fx';
import {gameStyle} from '@/lib/verse/presentation';
import {PuzzleGame} from './puzzles';
import {ConfirmDialog} from './confirm-dialog';
import {Dialog,DialogClose,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
import './fullscreen-game.css';
export type Outcome={score:number;won:boolean;perfect:boolean;metric:number};
export type GameCue='start'|'countdown'|'correct'|'wrong'|'bonus'|'level'|'victory'|'gameover'|'xp'|'achievement';
export type GameProps={id:GameId;difficulty:string;mode:string;paused:boolean;end:(r:Outcome)=>void;pause:()=>void;sound:(pitch?:number)=>void;cue:(event:GameCue)=>void;};
const cueNotes:Record<GameCue,readonly (readonly [number,number,number?])[]>={
 start:[[440,.1],[660,.12,.08],[880,.18,.17]],
 countdown:[[520,.07]],
 correct:[[660,.07],[880,.13,.08]],
 wrong:[[196,.1],[147,.16,.08]],
 bonus:[[784,.07],[988,.1,.07],[1174,.16,.15]],
 level:[[523,.1],[659,.1,.1],[784,.16,.2]],
 victory:[[523,.12],[659,.12,.12],[784,.14,.24],[1047,.23,.38]],
 gameover:[[392,.12],[330,.14,.13],[262,.22,.28]],
 xp:[[698,.08],[880,.15,.1]],
 achievement:[[659,.1],[831,.1,.1],[988,.14,.2],[1318,.25,.32]],
};
const isArcadeId=(id:string)=>id==='gravity'||id==='time'||id==='survivor';
type FsDocument=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>Promise<void>|void};
type FsElement=HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>|void};
type OrientationWithLock=ScreenOrientation&{lock?:(orientation:'landscape')=>Promise<void>;unlock?:()=>void};
function getFullscreenElement(){const doc=document as FsDocument;return doc.fullscreenElement??doc.webkitFullscreenElement??null;}
async function enterNativeFullscreen(lockLandscape:boolean){
 if(typeof document==='undefined')return;
 const el=document.documentElement as FsElement;
 try{
  if(!getFullscreenElement()){
   if(el.requestFullscreen)await el.requestFullscreen({navigationUI:'hide'});
   else if(el.webkitRequestFullscreen)await el.webkitRequestFullscreen();
  }
 }catch{/* iOS Safari or blocked fullscreen falls back to 100dvh immersive shell */}
 if(lockLandscape&&typeof window!=='undefined'&&window.matchMedia('(pointer:coarse)').matches){
  try{await (screen.orientation as OrientationWithLock)?.lock?.('landscape');}catch{/* orientation lock unsupported */}
 }
}
async function exitNativeFullscreen(){
 if(typeof document==='undefined')return;
 try{(screen.orientation as OrientationWithLock)?.unlock?.();}catch{/* ignore */}
 const doc=document as FsDocument;
 try{
  if(doc.fullscreenElement&&doc.exitFullscreen)await doc.exitFullscreen();
  else if(doc.webkitFullscreenElement&&doc.webkitExitFullscreen)await doc.webkitExitFullscreen();
 }catch{/* ignore */}
}
export function GamePage({id}:{id:string}){const g=games.find(g=>g.id===id);const {state,update,finish,player,begin,pending,error}=useVerse();const [phase,setPhase]=useState<'intro'|'play'|'result'>('intro'),[difficulty,setDifficulty]=useState(state.settings.difficulty),[mode,setMode]=useState('Classic'),[paused,setPaused]=useState(false),[run,setRun]=useState(0),[result,setResult]=useState<Outcome|null>(null),[isFullscreen,setIsFullscreen]=useState(false),[rotateDismissed,setRotateDismissed]=useState(false);const saved=useRef(false),audio=useRef<AudioContext|null>(null),runId=useRef<string|null>(null),rewardPlayed=useRef(false),rewardTimer=useRef<number|undefined>(undefined),lastCue=useRef({event:'',at:0});const before=useRef<{xp:number;unlocked:string[];best:number}|null>(null),playerRef=useRef(player);playerRef.current=player;const best=state.results.filter(r=>r.game===id&&(r.player===(player?.id??'guest'))).reduce((n,r)=>Math.max(n,r.score),0),bestRef=useRef(best);bestRef.current=best;
 const arcade=g?isArcadeId(g.id):false;
 const toggleFullscreen=useCallback(()=>{if(getFullscreenElement())void exitNativeFullscreen();else void enterNativeFullscreen(arcade);},[arcade]);
 useEffect(()=>{setDifficulty(state.settings.difficulty);},[state.settings.difficulty]);
 useEffect(()=>{
  const sync=()=>setIsFullscreen(!!getFullscreenElement());
  sync();
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  return()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync);};
 },[]);
 useEffect(()=>{
  if(phase==='play')document.documentElement.classList.add('is-playing');
  else document.documentElement.classList.remove('is-playing');
  return()=>{document.documentElement.classList.remove('is-playing');};
 },[phase]);
 useEffect(()=>{
  if(phase!=='play'||typeof window==='undefined')return;
  const root=document.documentElement;
  const syncViewport=()=>{
   const vv=window.visualViewport;
   const h=Math.round(vv?vv.height:window.innerHeight);
   const top=Math.round(vv?vv.offsetTop:0);
   root.style.setProperty('--fs-vh',`${h}px`);
   root.style.setProperty('--fs-top',`${top}px`);
  };
  syncViewport();
  window.addEventListener('resize',syncViewport);
  window.addEventListener('orientationchange',syncViewport);
  window.visualViewport?.addEventListener('resize',syncViewport);
  window.visualViewport?.addEventListener('scroll',syncViewport);
  return()=>{
   window.removeEventListener('resize',syncViewport);
   window.removeEventListener('orientationchange',syncViewport);
   window.visualViewport?.removeEventListener('resize',syncViewport);
   window.visualViewport?.removeEventListener('scroll',syncViewport);
   root.style.removeProperty('--fs-vh');
   root.style.removeProperty('--fs-top');
  };
 },[phase]);
 useEffect(()=>{
  const hidden=()=>{if(document.hidden&&phase==='play')setPaused(true);};
  const key=(e:KeyboardEvent)=>{
   if(phase!=='play')return;
   if(e.code==='Escape'){e.preventDefault();setPaused(p=>!p);}
   else if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)){e.preventDefault();toggleFullscreen();}
  };
  document.addEventListener('visibilitychange',hidden);window.addEventListener('keydown',key);
  return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('keydown',key);};
 },[phase,toggleFullscreen]);
 useEffect(()=>()=>{if(rewardTimer.current!==undefined)window.clearTimeout(rewardTimer.current);audio.current?.close();void exitNativeFullscreen();},[]);
 const sound=useCallback((pitch=440)=>{if(!state.settings.sound||!state.settings.volume)return;try{const ctx=audio.current??new AudioContext();audio.current=ctx;if(ctx.state==='suspended')void ctx.resume();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=pitch;gain.gain.setValueAtTime(state.settings.volume/100*.08,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.15);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.16);}catch{return;}},[state.settings.sound,state.settings.volume]);
 const cue=useCallback((event:GameCue)=>{if(!state.settings.sound||!state.settings.volume||typeof AudioContext==='undefined')return;const now=performance.now();if(lastCue.current.event===event&&now-lastCue.current.at<90)return;lastCue.current={event,at:now};try{const ctx=audio.current??new AudioContext();audio.current=ctx;if(ctx.state==='suspended')void ctx.resume();const flavor:{[key in GameId]:number}={gravity:1,time:1.12,survivor:.88,color:1.18,detective:.82,shadow:.94},waveform:{[key in GameId]:OscillatorType}={gravity:'sawtooth',time:'sine',survivor:'square',color:'triangle',detective:'sine',shadow:'triangle'};const scale=g?flavor[g.id]:1,volume=state.settings.volume/100;for(const [frequency,duration,offset=0] of cueNotes[event]){const start=ctx.currentTime+offset,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=event==='wrong'||event==='gameover'?'triangle':g?waveform[g.id]:'sine';osc.frequency.setValueAtTime(frequency*scale,start);gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(volume*.045,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+duration+.02);}}catch{return;}},[g,state.settings.sound,state.settings.volume]);
 useEffect(()=>{if(!state.settings.music||!state.settings.sound||phase!=='play'||paused)return;try{const ctx=audio.current??new AudioContext();audio.current=ctx;void ctx.resume();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=110;gain.gain.value=state.settings.volume/100*.015;osc.connect(gain);gain.connect(ctx.destination);osc.start();return()=>{osc.stop();};}catch{return;}},[state.settings.music,state.settings.sound,state.settings.volume,phase,paused]);
 const end=useCallback((r:Outcome)=>{if(saved.current||!g)return;saved.current=true;before.current={xp:playerRef.current?.xp??0,unlocked:playerRef.current?.unlocked??[],best:bestRef.current};setResult(r);setPhase('result');setPaused(false);void exitNativeFullscreen();cue(r.won?'victory':'gameover');void finish({...r,game:g.id},runId.current).catch(()=>{});},[g,finish,cue]);
 const was=before.current,settled=!!g&&!!player&&!!was&&!pending&&!error&&player.xp>was.xp;
 const fresh=settled&&was&&player?achievements.filter(a=>player.unlocked.includes(a.id)&&!was.unlocked.includes(a.id)):[];
 useEffect(()=>{if(!settled||rewardPlayed.current)return;rewardPlayed.current=true;cue('xp');if(fresh.length)rewardTimer.current=window.setTimeout(()=>cue('achievement'),180);},[settled,fresh.length,cue]);
 if(!g)return <div className="page-content empty-state"><h1>Unknown game</h1><Link to="/games" className="button">Return to games</Link></div>;
 const priorBest=was?.best??best;
 const gainedText=settled&&was&&player?`+${(player.xp-was.xp).toLocaleString()}`:pending?'Saving…':error?'—':'+0';
 const lv=levelInfo(player?.xp??0),leveled=settled&&!!was&&lv.level>levelInfo(was.xp).level;
 const start=async()=>{try{cue('start');void enterNativeFullscreen(arcade);runId.current=await begin(g.id);saved.current=false;rewardPlayed.current=false;before.current=null;setResult(null);setPaused(false);setRotateDismissed(false);setRun(n=>n+1);setPhase('play');}catch{void exitNativeFullscreen();/* surfaced via store error banner */}};
 const exitSession=()=>{setPhase('intro');setPaused(false);void exitNativeFullscreen();};
 const modeOptions=g.id==='color'?['Classic','Challenge','Timed','Daily']:g.id==='survivor'?['Classic','Wave challenge','Boss challenge']:g.id==='shadow'?['Round','Survival']:['Classic'];
 if(phase==='play'){
  return <div className="immersive-shell" data-game={g.id} data-kind={arcade?'arcade':'puzzle'} style={{'--game-color':g.color} as React.CSSProperties}>
   <div className="immersive-topbar">
    <div className="immersive-title"><i aria-hidden="true"/><span>{g.name}</span>{paused&&<em>PAUSED</em>}</div>
    <div className="immersive-actions">
     <button type="button" className="icon-button" aria-label={paused?'Resume game':'Pause game'} title={paused?'Resume (Esc)':'Pause (Esc)'} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
     <button type="button" className="icon-button" disabled={pending} aria-label="Restart game" title="Restart" onClick={start}><RotateCcw size={16}/></button>
     <button type="button" className="icon-button" aria-label={state.settings.sound?'Mute sound':'Enable sound'} title={state.settings.sound?'Mute sound':'Enable sound'} onClick={()=>update(s=>({...s,settings:{...s.settings,sound:!s.settings.sound}}))}>{state.settings.sound?<Volume2 size={16}/>:<VolumeX size={16}/>}</button>
     <button type="button" className="icon-button" aria-pressed={isFullscreen} aria-label={isFullscreen?'Exit full screen':'Enter full screen'} title={isFullscreen?'Exit full screen (F)':'Full screen (F)'} onClick={toggleFullscreen}>{isFullscreen?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
     <ConfirmDialog trigger={<button type="button" className="immersive-exit" aria-label="Exit session"><LogOut size={15}/><span>Exit</span></button>} title="Leave this session?" description="This unfinished session will not save a score or award XP." confirmLabel="Exit session" cancelLabel="Keep playing" onConfirm={exitSession}/>
    </div>
   </div>
   {arcade&&!rotateDismissed&&<div className="rotate-hint" role="status"><RotateCw size={13}/><span>Rotate phone for full-screen landscape</span><button type="button" aria-label="Dismiss rotate hint" onClick={()=>setRotateDismissed(true)}><X size={13}/></button></div>}
   <div className="immersive-stage game-stage">
    {arcade?<ArcadeGame key={run} id={g.id} difficulty={difficulty} mode={mode} paused={paused} end={end} pause={()=>setPaused(true)} sound={sound} cue={cue}/>:<PuzzleGame key={run} id={g.id} difficulty={difficulty} mode={mode} paused={paused} end={end} pause={()=>setPaused(true)} sound={sound} cue={cue}/>}
    {paused&&<div className="pause-overlay" role="dialog" aria-label="Game paused">
     <div className="immersive-pause-card">
      <span className="immersive-pause-badge" aria-hidden="true"><Pause size={28}/></span>
      <h2>Paused</h2>
      <p>{g.name} is standing by.</p>
      <p className="immersive-pause-hint"><span className="controls-desktop">{g.controls} · F full screen</span><span className="controls-touch">{g.touchControls}</span></p>
      <div className="immersive-pause-actions">
       <button type="button" className="button" onClick={()=>setPaused(false)}><Play size={16}/>Resume</button>
       <button type="button" className="button secondary" disabled={pending} onClick={start}><RotateCcw size={16}/>Restart</button>
       <button type="button" className="button secondary" onClick={toggleFullscreen}>{isFullscreen?<Minimize2 size={16}/>:<Maximize2 size={16}/>}{isFullscreen?'Windowed':'Full screen'}</button>
       <ConfirmDialog trigger={<button type="button" className="button secondary"><LogOut size={16}/>Exit</button>} title="Leave this session?" description="This unfinished session will not save a score or award XP." confirmLabel="Exit session" cancelLabel="Keep playing" onConfirm={exitSession}/>
      </div>
     </div>
    </div>}
   </div>
   <div className="immersive-footer"><span className="controls-desktop">{g.controls} · F full screen</span><span className="controls-touch">{g.touchControls}</span></div>
  </div>;
 }
 return <div className="page-content game-page" data-game={g.id} data-phase={phase} style={{'--game-color':g.color} as React.CSSProperties}><Link to="/games" className="text-link back-link"><ArrowLeft size={15}/>Return to games</Link><div className="game-page-heading"><div><span className="section-kicker" style={{color:g.color}}>{g.category.toUpperCase()} / {g.tag}</span><h1>{g.name}</h1></div><span className="best-score"><Trophy size={16}/>Personal best <strong>{best.toLocaleString()}</strong></span></div>{state.admin.disabled.includes(g.id)?<div className="empty-state panel"><h2>This game is disabled by the administrator.</h2><Link to="/games" className="button">Explore other games</Link></div>:phase==='intro'?<div className="game-intro panel"><div className="game-intro-art"><img src={g.image} alt={`${g.name} cover artwork`} fetchPriority="high" decoding="async" width={768} height={432}/><span><GameIcon id={g.id} size={40}/></span></div><div className="game-intro-copy"><span className="section-kicker">MISSION BRIEFING</span><h2>{state.admin.descriptions[g.id]??g.description}</h2><p>{g.detail}</p><ul className="brief-chips"><li><small>CATEGORY</small>{g.category}</li><li><small>SKILL</small>{gameStyle[g.id].skill}</li><li><small>DIFFICULTY</small>{gameStyle[g.id].difficulty}</li><li><small>SESSION</small>{gameStyle[g.id].session}</li></ul><div className="game-modal-actions">
<Dialog><DialogTrigger asChild><button className="game-modal-button"><BookOpen size={16}/>How to Play</button></DialogTrigger><DialogContent className="verse-dialog"><DialogHeader><DialogTitle>How to Play {g.name}</DialogTitle><DialogDescription>Rules and scoring</DialogDescription></DialogHeader><p>{gameInstructions[g.id]}</p></DialogContent></Dialog>
<Dialog><DialogTrigger asChild><button className="game-modal-button"><Info size={16}/>Game info</button></DialogTrigger><DialogContent className="verse-dialog"><DialogHeader><DialogTitle>{g.name}</DialogTitle><DialogDescription>{g.category} · {gameStyle[g.id].skill}</DialogDescription></DialogHeader><p>{g.detail}</p><div className="game-info-detail"><strong>Controls</strong><span><span className="controls-desktop">{g.controls}</span><span className="controls-touch">{g.touchControls}</span></span><strong>Typical session</strong><span>{gameStyle[g.id].session}</span><strong>Progress</strong><span>Signed-in progress saves after a finished session.</span></div></DialogContent></Dialog>
<Dialog><DialogTrigger asChild><button className="game-modal-button"><Settings2 size={16}/>Settings</button></DialogTrigger><DialogContent className="verse-dialog"><DialogHeader><DialogTitle>Game settings</DialogTitle><DialogDescription>Choose how you want to play {g.name}.</DialogDescription></DialogHeader><div className="game-options"><label>Difficulty<select aria-label="Game difficulty" value={difficulty} onChange={e=>setDifficulty(settingsSchema.shape.difficulty.parse(e.target.value))}>{['Easy','Medium','Hard','Expert'].map(d=><option key={d}>{d}</option>)}</select></label><label>Mode<select aria-label="Game mode" value={modeOptions.includes(mode)?mode:modeOptions[0]} onChange={e=>setMode(e.target.value)}>{modeOptions.map(m=><option key={m}>{m}</option>)}</select></label></div><label className="game-sound-setting"><input type="checkbox" checked={state.settings.sound} onChange={e=>update(s=>({...s,settings:{...s.settings,sound:e.target.checked}}))}/><span>Sound effects</span></label><DialogClose asChild><button className="button">Done</button></DialogClose></DialogContent></Dialog>
</div><button className="button game-start-button" disabled={pending} onClick={start}><Play size={18} fill="currentColor"/>Play Now<ArrowRight size={18}/></button><p className="notice">{player?`Playing as ${player.name}. Online XP and achievements are enabled.`:'Playing as Guest. Sign up to save scores, XP and achievements.'}</p></div></div>:result&&<div className={`result-screen panel ${result.won?'is-victory':'is-game-over'}`} data-testid="game-result">{result.won&&<div className="victory-particles" aria-hidden="true">{Array.from({length:28},(_,i)=>{const angle=(i/28)*Math.PI*2,distance=74+(i%4)*24;return <i key={i} style={{'--dx':`${Math.cos(angle)*distance}px`,'--dy':`${Math.sin(angle)*distance-55}px`,'--spin':`${i*67}deg`,'--delay':`${i%7*18}ms`} as React.CSSProperties}/>})}</div>}<span className={`result-icon ${result.won?'victory':''}`}>{result.won?<Trophy size={50}/>:<Gamepad2 size={46}/>}</span><span className="result-flag">{result.won?(g.id==='time'?'LEVEL COMPLETED':'VICTORY'):'RUN COMPLETE'}</span><span className="section-kicker result-save-state">{player?(pending?'SESSION COMPLETE · SAVING…':error?'SESSION COMPLETE · NOT SAVED':'SESSION COMPLETE · SAVED ONLINE'):'SESSION COMPLETE · GUEST PLAY'}</span><h2>{result.won?'A victory for the Verse!':'Every run makes you stronger.'}</h2><p>{result.won?'Ready for your next challenge?':'Jump back in and beat your best.'}</p><p className="result-feedback">{result.perfect?'Flawless run. A performance to remember.':result.score>priorBest?'New personal best — keep the momentum.':result.won?'You made it through. Nicely played.':'Every attempt builds the next great run.'}</p><div className="result-stats"><div><span>FINAL SCORE</span><strong>{result.score.toLocaleString()}</strong></div><div><span>PERSONAL BEST</span><strong>{Math.max(priorBest,result.score).toLocaleString()}</strong></div><div><span>{player?'XP EARNED':'PLAYING AS'}</span><strong>{player?gainedText:'Guest'}</strong></div></div>{player?<div className="reward-summary" aria-live="polite">{leveled&&<div className="reward-chip level-up"><strong>Level up!</strong><span>You reached level {lv.level} · {lv.title}</span></div>}{fresh.map(a=><div className="reward-chip" key={a.id}><span className="reward-emoji">{a.icon}</span><strong>{a.name}</strong><span>New badge · +{state.admin.badgeReward} XP</span></div>)}{(state.stats?.streak??0)>1&&settled&&<div className="reward-chip"><span className="reward-emoji">🔥</span><strong>{state.stats?.streak}-day streak</strong><span>Come back tomorrow to keep it going</span></div>}<div className="reward-level"><span>Level {lv.level} · {lv.title}</span><div className="progress"><i style={{width:`${lv.into/lv.need*100}%`}}/></div><small>{lv.into} / {lv.need} XP to level {lv.level+1}</small></div></div>:<p className="notice">Playing as Guest — this score was not saved. <Link to="/register">Create a free account</Link> to keep XP, badges and your leaderboard place.</p>}<div className="hero-actions"><button className="button" disabled={pending} onClick={start}><RotateCcw size={16}/>Play Again</button><Link to="/games" className="button secondary"><ArrowLeft size={16}/>Back to Games</Link></div></div>}</div>;
}
