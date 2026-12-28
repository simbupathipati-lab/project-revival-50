import {Link} from '@tanstack/react-router';
import {ArrowRight, Play, Gamepad2, Zap, Trophy, Flame, Clock, ChevronRight, Medal, ArrowUpRight, Compass, Check} from 'lucide-react';
import {BRAND_NAME, games, achievements,levelInfo} from '@/lib/verse/data';
import {gameStyle} from '@/lib/verse/presentation';
import {useVerse, challengeConfig} from './store';
import {GameIcon, Reveal, ResetCountdown} from './universe/fx';
import {useRankings} from './player-data';

const hero = {url: '/artwork/akhil-portal.jpg'};

export function GameCards({filter = 'All games', query = '', bento = false}: {filter?: string; query?: string; bento?: boolean}) {
  const {state} = useVerse();
  const list = games.filter(g => (filter === 'All games' || g.category === filter) && g.name.toLowerCase().includes(query.toLowerCase()));
  return <div className={`game-grid ${bento ? 'bento' : ''}`}>{list.map(g => {
    const look = gameStyle[g.id], disabled = state.admin.disabled.includes(g.id), index = games.findIndex(x => x.id === g.id) + 1;
    return <article className="game-card" data-game={g.id} data-tilt="" key={g.id} style={{'--game-color': g.color} as React.CSSProperties}>
      <Link to="/games/$gameId" params={{gameId: g.id}} className="cover" aria-label={`${g.name} — open game`}>
        <img src={g.image} alt={`${g.name} original game artwork`} loading="lazy" width={768} height={512}/>
        <span className="cover-fx" aria-hidden="true"/>
        <span className="cover-tag">{g.tag}</span>
        <span className="cover-index" aria-hidden="true">0{index}</span>
        <span className="cover-glyph" aria-hidden="true"><GameIcon id={g.id} size={20}/></span>
        <span className="cover-intel"><b>Controls</b>{g.controls}</span>
      </Link>
      <div className="game-card-body">
        <span className="game-category"><i/>{g.category} · {look.skill}</span>
        <h3>{g.name}</h3>
        <p>{state.admin.descriptions[g.id] || g.description}</p>
        <div className="game-meta">
          <span className="difficulty"><em>Difficulty</em><span className="bars" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <i key={n} className={n <= look.rating ? 'on' : ''}/>)}</span><b>{look.difficulty}</b></span>
          <span className="session"><Clock size={13}/>{look.session}</span>
        </div>
        <div className="game-extra"><span><Gamepad2 size={13}/>Single player</span><span>{look.format}</span></div>
        <Link to="/games/$gameId" params={{gameId: g.id}} className="game-play">{disabled ? 'Currently disabled' : 'Play now'}<ArrowRight size={15}/></Link>
      </div>
    </article>;
  })}</div>;
}

export function ChallengeCards({all = false}: {all?: boolean}) {
  const {state, player} = useVerse();
  const selection = all ? games : games.filter(g => ['gravity', 'detective', 'survivor'].includes(g.id));
  return <div className="challenge-grid">{selection.map((g, i) => {
    const {target, reward} = challengeConfig(state.admin, g.id);
    const objective = g.id === 'gravity' ? `Collect ${target} coins` : g.id === 'survivor' ? `Complete ${target} waves` : g.id === 'shadow' ? `Identify ${target} shadows` : g.id === 'detective' ? `Solve ${target} detective ${target === 1 ? 'case' : 'cases'}` : g.id === 'color' ? `Sort ${target} color ${target === 1 ? 'puzzle' : 'puzzles'}` : `Complete ${target} time ${target === 1 ? 'chamber' : 'chambers'}`;
    const d = state.daily[`${player?.id ?? 'guest'}:${g.id}`];
    const progress = d?.date === new Date().toISOString().slice(0, 10) ? d.progress : 0, done = progress >= target;
    return <article className={`challenge-card ${done ? 'done' : progress > 0 ? 'active' : ''}`} key={g.id} style={{'--game-color': g.color} as React.CSSProperties}>
      <div className="challenge-top"><span className="challenge-icon"><GameIcon id={g.id} size={17}/></span><span className="mission-code">MISSION {String(i + 1).padStart(2, '0')}</span><span className="xp-tag">+{reward} XP</span></div>
      <h3>{objective}</h3>
      <p>{g.name}<span className="mission-status">{done ? 'Complete' : progress > 0 ? 'In progress' : 'Available'}</span></p>
      <div className="progress" role="progressbar" aria-label={`${objective} progress`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(progress, target)}><i style={{width: `${Math.min(100, progress / target * 100)}%`}}/></div>
      <div className="challenge-bottom"><span>{Math.min(progress, target)} / {target} completed</span><Link to="/games/$gameId" params={{gameId: g.id}}>{done ? <>Completed <Check size={13}/></> : <>Accept mission<ChevronRight size={13}/></>}</Link></div>
    </article>;
  })}</div>;
}

export function Home() {
  const {state, player, ready} = useVerse();
  const rankings=useRankings(player?.id??null,state.players,ready,{enableWeekly:false}),topPlayers=rankings.global.data?.rows.slice(0,3)??[];
  const level=levelInfo(player?.xp??0);
  const best = state.results.reduce((n, r) => Math.max(n, r.score), 0);
  const [first, ...rest] = (state.admin.brand.trim() || BRAND_NAME).split(' ');
  return <div className="home-content">
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow"><span/> DIMENSION AV—01 · PORTAL OPEN</span>
        <h1>{first}{rest.length ? <> <b>{rest.join(' ')}</b></> : null}</h1>
        <p className="hero-tagline">{state.admin.tagline}</p>
        <p className="hero-intro">Step through the portal into six original worlds. Play instantly in your browser, earn XP, take on daily missions and write your name across the universe.</p>
        <div className="hero-actions">
          <Link to="/games" className="button" data-magnetic=""><Play size={17} fill="currentColor"/>Start Playing<ArrowRight size={17}/></Link>
          <a href="#worlds" className="button secondary" data-magnetic=""><Compass size={17}/>Explore Universe</a>
        </div>
        <div className="hero-bottom"><span><i/>06 WORLDS ONLINE</span><span><i/>NO DOWNLOADS</span><span><i/>FREE TO EXPLORE</span></div>
      </div>
      <div className="hero-core" data-core-anchor="">
        <div className="core-fallback" aria-hidden="true"><img src={hero.url} alt="" fetchPriority="high" width={1536} height={1024}/><i/><i/><i/></div>
        <span className="hero-readout top">AV—01 / ENERGY CORE</span>
        <span className="hero-readout bottom">SIX WORLDS · ONE UNIVERSE</span>
      </div>
    </section>
    <Reveal><div className="stats-strip"><div><span className="stat-icon cyan"><Gamepad2/></span><span><strong>6 <small>unique worlds</small></strong><p>One for every kind of player</p></span></div><div><span className="stat-icon purple"><Zap/></span><span><strong>Play. Earn. Level up.</strong><p>Your next achievement awaits</p></span></div><div><span className="stat-icon amber"><Trophy/></span><span><strong>{best ? best.toLocaleString() : 'Your name. Your legacy.'}</strong><p>{best ? 'Highest submitted score' : 'Make your mark on the leaderboard'}</p></span></div></div></Reveal>
    {player&&<Reveal><section className="player-home-card panel"><span className="player-home-avatar">{player.avatar}</span><div className="player-home-copy"><span className="section-kicker">YOUR PLAYER ID</span><strong>{player.name} <em>LV {level.level}</em></strong><span>{player.xp.toLocaleString()} lifetime XP · {level.into}/{level.need} XP to level {level.level+1}</span><div className="progress" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={level.need} aria-valuenow={level.into}><i style={{width:`${level.into/level.need*100}%`}}/></div></div><Link to="/profile" className="button secondary">My Profile<ArrowRight size={15}/></Link></section></Reveal>}
    <section className="section" id="worlds">
      <Reveal><div className="section-header"><div><span className="section-kicker">CHOOSE YOUR WORLD</span><h2><Gamepad2 size={24}/>The six worlds<span className="count">06</span></h2></div><Link to="/games" className="text-link">Explore all games<ArrowRight size={15}/></Link></div></Reveal>
      <Reveal><GameCards bento/></Reveal>
    </section>
    <section className="section">
      <Reveal><div className="section-header"><div><span className="section-kicker amber-text">TODAY'S MISSION BOARD</span><h2><Flame size={24} className="amber-text"/>Daily missions</h2></div><span className="reset"><Clock size={14}/><ResetCountdown/></span></div></Reveal>
      <Reveal><ChallengeCards/></Reveal>
    </section>
    <Reveal><div className="home-bottom-grid">
      <section className="panel leaderboard-preview"><div className="section-header"><h2><Trophy size={21} className="amber-text"/>Hall of fame</h2><Link to="/leaderboard" className="text-link">View all<ArrowUpRight size={14}/></Link></div><span className="local-caption">ALL-TIME TOP PLAYERS</span>{rankings.global.isPending?<div className="mini-ranks loading-ranks" role="status" aria-label="Loading player rankings"><i/><i/><i/></div>:rankings.global.isError?<p role="alert" className="notice">Sign in to see rankings from saved player profiles.</p>:topPlayers.length?<div className="mini-ranks">{topPlayers.map((entry,i)=><Link to="/players/$playerId" params={{playerId:entry.id}} key={entry.id}><span>0{i+1}</span><strong><i>{entry.avatar}</i>{entry.name}</strong><b>{entry.xp.toLocaleString()} XP</b></Link>)}</div>:<div className="mini-empty"><Trophy size={32}/><h3>A legend starts with you.</h3><p>No ranked players yet. Play games to claim a place.</p><Link to="/games">Make your first move<ArrowRight size={14}/></Link></div>}</section>
      <section className="panel"><div className="section-header"><h2><Medal size={21} className="purple-text"/>Chase greatness</h2><Link to="/achievements" className="text-link">All badges<ArrowUpRight size={14}/></Link></div><p className="panel-subtitle">Small wins. Legendary achievements.</p><div className="badge-row">{achievements.slice(0, 3).map(a => <div key={a.id} className={player?.unlocked.includes(a.id) ? 'badge earned' : 'badge'}><span>{a.icon}</span><strong>{a.name}</strong><small>{player?.unlocked.includes(a.id) ? 'UNLOCKED' : 'LOCKED'}</small></div>)}</div><Link to="/achievements" className="badge-note">Your next milestone is just one game away<ChevronRight size={14}/></Link></section>
    </div></Reveal>
    <Reveal><section className="announcement"><span className="announcement-icon"><Zap size={22}/></span><div><span className="section-kicker">TRANSMISSION FROM THE VERSE</span><h3>{state.admin.announcement}</h3></div><Link to={player ? '/profile' : '/register'} className="button secondary">{player ? 'Your journey' : 'Join the adventure'}<ArrowUpRight size={15}/></Link></section></Reveal>
  </div>;
}
