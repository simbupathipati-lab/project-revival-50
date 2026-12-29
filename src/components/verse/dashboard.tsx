import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {useQuery} from '@tanstack/react-query';
import {Trophy, Medal, Flame, Gamepad2, UserRound, Crown, Target, Star, Check} from 'lucide-react';
import {games, achievements, achievementRarity,levelInfo,gamingAvatars} from '@/lib/verse/data';
import {publicPlayerProfile} from '@/lib/verse/public.functions';
import {getUidRuleChecks, normalizeUidInput, UID_MAX_LENGTH, validateCustomUid} from '@/lib/verse/uid';
import {useVerse} from './store';
import {ChallengeCards} from './home';
import {PageTitle, PageSkeleton} from './sections';
import {CountUp} from './universe/fx';
import {useRankings} from './player-data';
import {UidBadge} from './uid-badge';

export function ProfilePage() {
  const {player, state, customizeProfile, ready} = useVerse();
  const rankings=useRankings(player?.id??null,state.players,ready);
  const profileQuery=useQuery({queryKey:['public-player-profile',player?.id],queryFn:()=>player?publicPlayerProfile({data:{playerId:player.id}}):Promise.reject(new Error('Sign in to view profile data.')),enabled:!!player,staleTime:60_000});
  const [editing, setEditing] = useState(false), [name, setName] = useState(''), [uid, setUid] = useState(''), [avatar, setAvatar] = useState(''), [featured,setFeatured]=useState<string[]>([]),[saving,setSaving]=useState(false),[error, setError] = useState(''), [more, setMore] = useState(false);
  if (!ready) return <PageSkeleton/>;
  if (!player) return <div className="page-content"><PageTitle kicker="YOUR PERSONAL COMMAND CENTER" title="Every legend needs a name." description="Create an account to earn XP, save achievements and track your journey."/><div className="empty-state panel"><UserRound size={44}/><Link to="/register" className="button">Create your profile</Link><Link to="/login" className="text-link">Already registered? Log in</Link></div></div>;
  const results = state.results.filter(r => r.player === player.id), lv = levelInfo(player.xp), stats = state.stats;
  const sessions = stats?.sessions ?? results.length, wins = stats?.wins ?? results.filter(r => r.won).length;
  const best = stats?.best ?? results.reduce((n, r) => Math.max(n, r.score), 0);
  const earned = achievements.filter(a => player.unlocked.includes(a.id));
  const uidRules = getUidRuleChecks(uid);
  const uidClean = normalizeUidInput(uid);
  const tiles = [
    {icon: <Star/>, value: `${lv.level}`, count: lv.level, label: lv.title},
    {icon: <Flame/>, value: `${stats?.streak ?? 0}`, count: stats?.streak ?? 0, label: `Day streak · best ${stats?.longest ?? 0}`},
    {icon: <Crown/>, value: stats ? `#${stats.rank}` : '—', label: stats ? `of ${stats.ranked} players` : 'Global rank'},
    {icon: <Flame/>, value: rankings.weekly.data?.currentPlayer?`#${rankings.weekly.data.currentPlayer.rank}`:rankings.weekly.isPending?'…':'—', label: `${(rankings.weekly.data?.currentPlayer?.weeklyXp??0).toLocaleString()} weekly XP`},
    {icon: <Trophy/>, value: `${wins}`, count: wins, label: 'Victories'},
    {icon: <Gamepad2/>, value: `${sessions}`, count: sessions, label: 'Sessions played'},
    {icon: <Target/>, value: sessions ? `${Math.round(wins / sessions * 100)}%` : '—', label: 'Win rate'},
    {icon: <Medal/>, value: `${earned.length}/${achievements.length}`, label: 'Badges'},
    {icon: <Trophy/>, value: best.toLocaleString(), count: best, label: 'Personal best'},
  ];
  return <div className="page-content">
    <PageTitle kicker="YOUR PERSONAL COMMAND CENTER" title={`Welcome, ${player.name}.`} description="Your level, streak, badges and game history, saved to your account and available on every device."/>
    <div className="profile-banner panel">
      <span className="profile-avatar" style={{'--p': `${Math.round(lv.into / lv.need * 100)}%`} as React.CSSProperties}><span>{player.avatar}</span><em>LV {lv.level}</em></span>
      <div><span className="section-kicker">LEVEL {lv.level} {lv.title.toUpperCase()}</span><div className="profile-name-row"><h2>{player.name}</h2><UidBadge uid={player.uid} copyable fallbackText="No UID set"/></div><p>{player.xp.toLocaleString()} XP · {sessions} sessions played</p><div className="progress" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={lv.need} aria-valuenow={lv.into}><i style={{width: `${lv.into / lv.need * 100}%`}}/></div><small>{lv.into} / {lv.need} XP to level {lv.level + 1}</small></div>
      <button className="button secondary" onClick={() => { setName(player.name); setUid(player.uid ?? ''); setAvatar(player.avatar); setFeatured(player.featuredAchievements); setError(''); setEditing(!editing); }}>Edit profile</button>
    </div>
    {editing && <form className="panel edit-profile" onSubmit={async e => { e.preventDefault(); setError(''); if (name.trim().length < 3) { setError('Use at least 3 characters.'); return; } if (state.players.some(p => p.id !== player.id && p.name.toLowerCase() === name.trim().toLowerCase())) { setError('That player name is already taken.'); return; } const uidCheck = validateCustomUid(uid); if (!uidCheck.ok) { setError(uidCheck.reason); return; } if (uidCheck.uid && state.players.some(p => p.id !== player.id && p.uid?.toLowerCase() === uidCheck.uid?.toLowerCase())) { setError('That UID is already taken.'); return; } setSaving(true);try{await customizeProfile(name.trim(),avatar,featured,uidCheck.uid);setEditing(false);}catch(err){setError(err instanceof Error?err.message:'Unable to save your profile.');}finally{setSaving(false);}}}>
      <label>Player name<input aria-label="Player name" value={name} onChange={e => setName(e.target.value)} required maxLength={24}/></label>
      <div className="uid-field">
        <label>Custom UID <small>(optional)</small><div className="uid-input-wrap"><span aria-hidden="true">@</span><input aria-label="Custom UID" value={uid} onChange={e => setUid(e.target.value.replace(/^@+/, ''))} maxLength={UID_MAX_LENGTH} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="nova.play_z"/></div></label>
        <ul className="uid-rule-list" aria-label="Custom UID rules">{uidRules.map(rule => <li key={rule.id} className={!uidClean ? '' : rule.ok ? 'ok' : 'bad'}>{rule.ok && uidClean ? <Check size={12} aria-hidden="true"/> : <i aria-hidden="true"/>}{rule.label}</li>)}</ul>
      </div>
      <div className="avatar-preview"><span>{avatar}</span><strong>{name.trim()||player.name}</strong>{uidClean&&<UidBadge uid={uidClean} subtle/>}<small>AVATAR PREVIEW</small></div>
      <div className="avatar-picker">{gamingAvatars.map(a => <button type="button" key={a} aria-label={`Choose avatar ${a}`} aria-pressed={avatar === a} className={avatar === a ? 'selected' : ''} onClick={() => setAvatar(a)}>{a}</button>)}</div>
      <fieldset className="featured-picker"><legend>Featured achievements <small>Choose up to 3 unlocked badges.</small></legend><div>{achievements.filter(a=>player.unlocked.includes(a.id)).map(a=><button type="button" key={a.id} aria-pressed={featured.includes(a.id)} className={featured.includes(a.id)?'selected':''} onClick={()=>setFeatured(ids=>ids.includes(a.id)?ids.filter(id=>id!==a.id):ids.length<3?[...ids,a.id]:ids)}><i>{a.icon}</i>{a.name}</button>)}</div>{!player.unlocked.length&&<small>Unlock achievements in games to feature them.</small>}</fieldset>
      {error && <p role="alert" className="error-text">{error}</p>}<button className="button" disabled={saving}>{saving?'Saving…':'Save profile'}</button>
    </form>}
    {player.featuredAchievements.length>0&&<section className="featured-showcase"><div className="section-header"><h2>Featured achievements</h2></div><div className="featured-showcase-list">{player.featuredAchievements.map(id=>{const badge=achievements.find(a=>a.id===id);return badge&&<article className={`panel featured-badge rarity-${achievementRarity(id).toLowerCase()}`} key={id}><span>{badge.icon}</span><div><strong>{badge.name}</strong><small>{badge.desc}</small></div></article>;})}</div></section>}
    <div className="dash-tiles">{tiles.map(t => <div className="panel" key={t.label}>{t.icon}<strong>{'count' in t && typeof t.count === 'number' ? <CountUp value={t.count}/> : t.value}</strong><span>{t.label}</span></div>)}</div>
    <h2 className="section-heading">Today's missions</h2><ChallengeCards all/>
    <h2 className="section-heading">Achievement showcase <Link to="/achievements" className="text-link">View all</Link></h2>
    <div className="achievement-grid profile-achievement-grid">{achievements.map(a=>{const unlocked=player.unlocked.includes(a.id),unlockedAt=profileQuery.data?.achievements[a.id],rarity=achievementRarity(a.id);return <article key={a.id} className={`panel achievement ${unlocked?'unlocked':'locked'} rarity-${rarity.toLowerCase()}`}><span className="achievement-icon">{a.icon}</span><span className="achievement-rarity">{rarity}</span><h3>{a.name}</h3><p>{a.desc}</p><span className="local-tag">{unlocked?(unlockedAt?`UNLOCKED · ${new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(unlockedAt))}`:'UNLOCKED'):'LOCKED'} · {state.admin.badgeReward} XP</span></article>;})}</div>
    <h2 className="section-heading">Game-wise statistics</h2>
    <div className="panel table-wrap"><table><thead><tr><th>Game</th><th>Sessions</th><th>Wins</th><th>Best score</th><th>Last played</th></tr></thead><tbody>{games.map(g => { const rs = results.filter(r => r.game === g.id); return <tr key={g.id}><td><Link to="/games/$gameId" params={{gameId: g.id}}>{g.name}</Link></td><td>{rs.length}</td><td>{rs.filter(r => r.won).length}</td><td>{rs.reduce((n, r) => Math.max(n, r.score), 0).toLocaleString()}</td><td>{rs[0] ? new Date(rs[0].date).toLocaleDateString() : '—'}</td></tr>; })}</tbody></table></div>
    <h2 className="section-heading">Recent activity</h2>
    <div className="panel activity">{results.length ? results.slice(0, more ? 50 : 8).map(r => <div key={r.id}><Gamepad2 size={18}/><span>{games.find(g => g.id === r.game)?.name}<small>{new Date(r.date).toLocaleString()}</small></span><strong>{r.score.toLocaleString()} pts</strong><span className="xp-tag">{r.won ? 'Victory' : 'Completed'}</span></div>) : <p>No sessions yet. Your first adventure awaits.</p>}{results.length > 8 && <button className="text-link" onClick={() => setMore(!more)}>{more ? 'Show fewer' : 'Show more'}</button>}</div>
  </div>;
}
