import {useState} from 'react';
import {UserRound, Gamepad2, Trophy, Activity, CalendarDays, Search} from 'lucide-react';
import {games} from '@/lib/verse/data';
import {useVerse} from './store';
import {ConfirmDialog} from './confirm-dialog';

export function AdminOverview() {
  const {state} = useVerse(), p = state.platform;
  const tiles = [
    {icon: <UserRound/>, value: p?.players ?? state.players.length, label: 'Players'},
    {icon: <Gamepad2/>, value: p?.sessions ?? state.results.length, label: 'Completed sessions'},
    {icon: <CalendarDays/>, value: p?.sessionsToday ?? 0, label: 'Sessions today'},
    {icon: <Activity/>, value: p?.activeWeek ?? 0, label: 'Active players this week'},
    {icon: <Trophy/>, value: 6 - state.admin.disabled.length, label: 'Enabled games'},
  ];
  return <><div className="dash-tiles">{tiles.map(t => <div className="panel" key={t.label}>{t.icon}<strong>{t.value.toLocaleString()}</strong><span>{t.label}</span></div>)}</div>
    <div className="panel table-wrap admin-games"><table><thead><tr><th>Game</th><th>Plays</th><th>Wins</th><th>Players</th><th>Top score</th></tr></thead><tbody>{games.map(g => { const s = p?.games[g.id]; return <tr key={g.id}><td>{g.name}</td><td>{s?.plays ?? 0}</td><td>{s?.wins ?? 0}</td><td>{s?.players ?? 0}</td><td>{(s?.best ?? 0).toLocaleString()}</td></tr>; })}</tbody></table></div></>;
}

export function AdminPlayers() {
  const {state, player, act, pending} = useVerse(), [q, setQ] = useState('');
  const admins = state.platform?.admins ?? [];
  const rows = state.players.filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  return <><div className="filter-row"><span className="notice">{state.players.length} players</span><label className="search-box"><Search size={16}/><input aria-label="Search players" value={q} onChange={e => setQ(e.target.value)} placeholder="Search players…"/></label></div>
    <div className="panel table-wrap"><table><thead><tr><th>Player</th><th>Role</th><th>XP</th><th>Badges</th><th>Actions</th></tr></thead><tbody>{rows.map(p => { const isAdmin = admins.includes(p.id), self = p.id === player?.id; return <tr key={p.id}><td>{p.avatar} {p.name}{self && <span className="xp-tag">YOU</span>}</td><td>{isAdmin ? 'Administrator' : 'Player'}</td><td>{p.xp.toLocaleString()}</td><td>{p.unlocked.length}</td><td className="admin-actions">{self ? <span>—</span> : <>
      <ConfirmDialog
        trigger={<button type="button" className="text-link" disabled={pending}>{isAdmin ? 'Remove admin' : 'Make admin'}</button>}
        title={isAdmin ? `Remove admin access?` : `Grant admin access?`}
        description={isAdmin ? `Remove administrator access from ${p.name}?` : `Give ${p.name} full administrator access?`}
        confirmLabel={isAdmin ? 'Remove admin' : 'Make admin'}
        disabled={pending}
        onConfirm={() => { void act({action: 'set_role', payload: {id: p.id, admin: !isAdmin}}); }}
      />
      <ConfirmDialog
        trigger={<button type="button" className="text-link" disabled={pending}>Reset progress</button>}
        title={`Reset ${p.name}?`}
        description={`Reset all XP, badges and scores for ${p.name}? This cannot be undone.`}
        confirmLabel="Reset progress"
        danger
        disabled={pending}
        onConfirm={() => { void act({action: 'reset_player', payload: {id: p.id}}); }}
      />
      <ConfirmDialog
        trigger={<button type="button" className="text-link danger" disabled={pending}>Delete</button>}
        title={`Delete ${p.name}?`}
        description={`Delete player profile ${p.name} and all of their scores? This cannot be undone.`}
        confirmLabel="Delete player"
        danger
        disabled={pending}
        onConfirm={() => { void act({action: 'delete_player', payload: {id: p.id}}); }}
      />
    </>}</td></tr>; })}</tbody></table>{!rows.length && <p className="notice">No players found.</p>}</div></>;
}
