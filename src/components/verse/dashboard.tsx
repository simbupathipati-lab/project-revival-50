import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {Trophy, Medal, Flame, Gamepad2, UserRound, Crown, Target, Star} from 'lucide-react';
import {games, achievements, levelInfo} from '@/lib/verse/data';
import {useVerse} from './store';
import {ChallengeCards} from './home';
import {PageTitle, PageSkeleton} from './sections';
import {CountUp} from './universe/fx';

const avatars = ['🎮', '👨‍🚀', '🤖', '🦊', '🐱', '🐉', '👾', '🦉', '🧙', '🥷', '🦁', '🐺', '🚀', '⚡', '🌙', '💎'];

export function ProfilePage() {
  const {player, state, update, ready} = useVerse();
  const [editing, setEditing] = useState(false), [name, setName] = useState(''), [avatar, setAvatar] = useState(''), [error, setError] = useState(''), [more, setMore] = useState(false);
  if (!ready) return <PageSkeleton/>;
  if (!player) return <div className="page-content"><PageTitle kicker="YOUR PERSONAL COMMAND CENTER" title="Every legend needs a name." description="Create an account to earn XP, save achievements and track your journey."/><div className="empty-state panel"><UserRound size={44}/><Link to="/register" className="button">Create your profile</Link><Link to="/login" className="text-link">Already registered? Log in</Link></div></div>;
  const results = state.results.filter(r => r.player === player.id), lv = levelInfo(player.xp), stats = state.stats;
  const sessions = stats?.sessions ?? results.length, wins = stats?.wins ?? results.filter(r => r.won).length;
  const best = stats?.best ?? results.reduce((n, r) => Math.max(n, r.score), 0);
  const earned = achievements.filter(a => player.unlocked.includes(a.id));
  const tiles = [
    {icon: <Star/>, value: `${lv.level}`, count: lv.level, label: lv.title},
    {icon: <Flame/>, value: `${stats?.streak ?? 0}`, count: stats?.streak ?? 0, label: `Day streak · best ${stats?.longest ?? 0}`},
    {icon: <Crown/>, value: stats ? `#${stats.rank}` : '—', label: stats ? `of ${stats.ranked} players` : 'Global rank'},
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
      <div><span className="section-kicker">LEVEL {lv.level} {lv.title.toUpperCase()}</span><h2>{player.name}</h2><p>{player.xp.toLocaleString()} XP · {sessions} sessions played</p><div className="progress" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuemax={lv.need} aria-valuenow={lv.into}><i style={{width: `${lv.into / lv.need * 100}%`}}/></div><small>{lv.into} / {lv.need} XP to level {lv.level + 1}</small></div>
      <button className="button secondary" onClick={() => { setName(player.name); setAvatar(player.avatar); setEditing(!editing); }}>Edit profile</button>
    </div>
    {editing && <form className="panel edit-profile" onSubmit={e => { e.preventDefault(); if (name.trim().length < 3) { setError('Use at least 3 characters.'); return; } if (state.players.some(p => p.id !== player.id && p.name.toLowerCase() === name.trim().toLowerCase())) { setError('That player name is already taken.'); return; } update(s => ({...s, players: s.players.map(p => p.id === player.id ? {...p, name: name.trim(), avatar} : p)})); setEditing(false); setError(''); }}>
      <label>Player name<input aria-label="Player name" value={name} onChange={e => setName(e.target.value)} required maxLength={24}/></label>
      <div className="avatar-picker">{avatars.map(a => <button type="button" key={a} aria-label={`Choose avatar ${a}`} aria-pressed={avatar === a} className={avatar === a ? 'selected' : ''} onClick={() => setAvatar(a)}>{a}</button>)}</div>
      {error && <p role="alert" className="error-text">{error}</p>}<button className="button">Save profile</button>
    </form>}
    <div className="dash-tiles">{tiles.map(t => <div className="panel" key={t.label}>{t.icon}<strong>{'count' in t && typeof t.count === 'number' ? <CountUp value={t.count}/> : t.value}</strong><span>{t.label}</span></div>)}</div>
    <h2 className="section-heading">Today's missions</h2><ChallengeCards all/>
    <h2 className="section-heading">Unlocked rewards <Link to="/achievements" className="text-link">View all</Link></h2>
    <div className="panel dash-badges">{earned.length ? earned.map(a => <span key={a.id} title={a.desc}><i>{a.icon}</i>{a.name}</span>) : <p>No badges yet. Win a game to earn your first.</p>}</div>
    <h2 className="section-heading">Game-wise statistics</h2>
    <div className="panel table-wrap"><table><thead><tr><th>Game</th><th>Sessions</th><th>Wins</th><th>Best score</th><th>Last played</th></tr></thead><tbody>{games.map(g => { const rs = results.filter(r => r.game === g.id); return <tr key={g.id}><td><Link to="/games/$gameId" params={{gameId: g.id}}>{g.name}</Link></td><td>{rs.length}</td><td>{rs.filter(r => r.won).length}</td><td>{rs.reduce((n, r) => Math.max(n, r.score), 0).toLocaleString()}</td><td>{rs[0] ? new Date(rs[0].date).toLocaleDateString() : '—'}</td></tr>; })}</tbody></table></div>
    <h2 className="section-heading">Recent activity</h2>
    <div className="panel activity">{results.length ? results.slice(0, more ? 50 : 8).map(r => <div key={r.id}><Gamepad2 size={18}/><span>{games.find(g => g.id === r.game)?.name}<small>{new Date(r.date).toLocaleString()}</small></span><strong>{r.score.toLocaleString()} pts</strong><span className="xp-tag">{r.won ? 'Victory' : 'Completed'}</span></div>) : <p>No sessions yet. Your first adventure awaits.</p>}{results.length > 8 && <button className="text-link" onClick={() => setMore(!more)}>{more ? 'Show fewer' : 'Show more'}</button>}</div>
  </div>;
}
