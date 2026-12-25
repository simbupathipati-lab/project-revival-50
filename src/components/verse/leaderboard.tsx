import {Link} from '@tanstack/react-router';
import {Search, Trophy, ArrowRight, Crown, Target} from 'lucide-react';
import {games, achievements, levelInfo} from '@/lib/verse/data';
import {useVerse} from './store';
import {PageTitle} from './sections';

type Props = {game?: string; q?: string; view?: string; onFilter: (game: string, q: string, view: string) => void};
type Entry = {key: string; rank: number; id: string; avatar: string; name: string; xp: number; badges: string[]; score?: number; game?: string; date?: string};

export function LeaderboardPage({game = 'all', q = '', view = 'scores', onFilter}: Props) {
  const {state, player} = useVerse();
  const find = (id: string) => state.players.find(p => p.id === id);
  const players = view === 'players';
  // Everything below is computed from saved results and player records; nothing is sample data.
  const best = new Map<string, (typeof state.results)[number]>();
  state.results.filter(r => game === 'all' || r.game === game).forEach(r => {
    const key = `${r.player}:${r.game}`;
    if (r.score > (best.get(key)?.score ?? -1)) best.set(key, r);
  });
  const all: Entry[] = players
    ? [...state.players].filter(p => p.xp > 0).sort((a, b) => b.xp - a.xp).map((p, i) => ({key: p.id, rank: i + 1, id: p.id, avatar: p.avatar, name: p.name, xp: p.xp, badges: p.unlocked}))
    : [...best.values()].sort((a, b) => b.score - a.score).map((r, i) => { const p = find(r.player); return {key: r.id, rank: i + 1, id: r.player, avatar: p?.avatar ?? '🎮', name: p?.name ?? 'Player', xp: p?.xp ?? 0, badges: p?.unlocked ?? [], score: r.score, game: games.find(g => g.id === r.game)?.name ?? r.game, date: r.date}; });
  const rows = all.filter(e => e.name.toLowerCase().includes(q.toLowerCase()));
  const podium = rows.filter(e => e.rank <= 3), rest = rows.filter(e => e.rank > 3);
  const mine = player ? all.find(e => e.id === player.id) : undefined;
  const icons = (ids: string[]) => achievements.filter(a => ids.includes(a.id));
  const badgeStrip = (ids: string[]) => { const earned = icons(ids); return earned.length ? <span className="badge-strip" title={earned.map(a => a.name).join(', ')}>{earned.slice(0, 4).map(a => <i key={a.id}>{a.icon}</i>)}{earned.length > 4 && <em>+{earned.length - 4}</em>}</span> : <span className="badge-strip none">—</span>; };
  return <div className="page-content">
    <PageTitle kicker="YOUR NAME. YOUR LEGACY." title="The hall of fame." description="Global rankings shared between signed-in players. Scores are checked by the server against each game's limits, but browser play is not fully cheat-proof."/>
    <div className="filter-tabs lb-tabs" role="tablist">
      <button role="tab" aria-selected={!players} className={players ? '' : 'active'} onClick={() => onFilter(game, q, 'scores')}>Best scores</button>
      <button role="tab" aria-selected={players} className={players ? 'active' : ''} onClick={() => onFilter(game, q, 'players')}>Top players</button>
    </div>
    <div className="filter-row">
      {players ? <span/> : <select aria-label="Leaderboard game" value={game} onChange={e => onFilter(e.target.value, q, view)}><option value="all">All games</option>{games.map(g => <option value={g.id} key={g.id}>{g.name}</option>)}</select>}
      <label className="search-box"><Search size={16}/><input aria-label="Search players" value={q} onChange={e => onFilter(game, e.target.value, view)} placeholder="Search players…"/></label>
    </div>
    {player && <div className="your-rank panel" aria-live="polite">
      <span className="your-rank-avatar">{player.avatar}</span>
      <div><span className="section-kicker">YOUR POSITION</span><strong>{mine ? `#${mine.rank}` : 'Unranked'}<small>{mine ? ` of ${all.length}` : ''}</small></strong></div>
      <p>{mine ? players ? `${player.xp.toLocaleString()} XP · Level ${levelInfo(player.xp).level} ${levelInfo(player.xp).title}` : `${mine.score?.toLocaleString()} points in ${mine.game}` : players ? 'Earn XP in any game to enter the player rankings.' : 'Finish a game to record your first score.'}</p>
      {!mine && <Link to="/games" className="button small">Play now<ArrowRight size={14}/></Link>}
    </div>}
    {!rows.length ? <div className="empty-state panel"><Trophy size={44}/><h2>{q ? 'No matching players' : player ? 'Your legend is unwritten.' : 'Log in to see the rankings.'}</h2><p>{q ? 'Try another name.' : player ? 'Finish a game to record your first score.' : 'Rankings are shared between signed-in players.'}</p><Link to={player ? '/games' : '/login'} className="button">{player ? 'Explore games' : 'Log in'}<ArrowRight size={16}/></Link></div> : <>
      {podium.length > 0 && <ol className="podium" aria-label="Top three">{podium.map(e => <li key={e.key} className={`podium-card place-${e.rank} ${e.id === player?.id ? 'current-player' : ''}`}>
        <span className="podium-rank">{e.rank === 1 ? <Crown size={20}/> : <Target size={18}/>}#{e.rank}</span>
        <span className="podium-avatar">{e.avatar}</span>
        <strong>{e.name}{e.id === player?.id && <span className="xp-tag">YOU</span>}</strong>
        <span className="podium-level">Level {levelInfo(e.xp).level} · {levelInfo(e.xp).title}</span>
        <b className="podium-score">{players ? `${e.xp.toLocaleString()} XP` : e.score?.toLocaleString()}</b>
        <span className="podium-meta">{players ? badgeStrip(e.badges) : <>{e.game} · {e.xp.toLocaleString()} XP</>}</span>
      </li>)}</ol>}
      {rest.length > 0 && <div className="panel table-wrap">{players
        ? <table><thead><tr><th>Rank</th><th>Player</th><th>Level</th><th>XP</th><th>Badges</th></tr></thead><tbody>{rest.map(e => <tr key={e.key} className={e.id === player?.id ? 'current-player' : ''}><td>#{e.rank}</td><td>{e.avatar} {e.name}{e.id === player?.id && <span className="xp-tag">YOU</span>}</td><td>{levelInfo(e.xp).level} · {levelInfo(e.xp).title}</td><td><strong>{e.xp.toLocaleString()}</strong></td><td>{badgeStrip(e.badges)}</td></tr>)}</tbody></table>
        : <table><thead><tr><th>Rank</th><th>Player</th><th>Level</th><th>Game</th><th>Best score</th><th>XP</th><th>Played</th></tr></thead><tbody>{rest.map(e => <tr key={e.key} className={e.id === player?.id ? 'current-player' : ''}><td>#{e.rank}</td><td>{e.avatar} {e.name}{e.id === player?.id && <span className="xp-tag">YOU</span>}</td><td>{levelInfo(e.xp).level}</td><td>{e.game}</td><td><strong>{e.score?.toLocaleString()}</strong></td><td>{e.xp.toLocaleString()}</td><td>{e.date ? new Date(e.date).toLocaleDateString() : '—'}</td></tr>)}</tbody></table>}</div>}
    </>}
  </div>;
}
