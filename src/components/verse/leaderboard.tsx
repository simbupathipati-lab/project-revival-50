import {Link} from '@tanstack/react-router';
import {Search, Trophy, ArrowRight} from 'lucide-react';
import {games, levelInfo} from '@/lib/verse/data';
import {useVerse} from './store';
import {PageTitle} from './sections';

type Props = {game?: string; q?: string; view?: string; onFilter: (game: string, q: string, view: string) => void};

export function LeaderboardPage({game = 'all', q = '', view = 'scores', onFilter}: Props) {
  const {state, player} = useVerse();
  const name = (id: string) => state.players.find(p => p.id === id);
  const best = new Map<string, (typeof state.results)[number]>();
  state.results.filter(r => game === 'all' || r.game === game).forEach(r => {
    const key = `${r.player}:${r.game}`;
    if (r.score > (best.get(key)?.score ?? -1)) best.set(key, r);
  });
  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  const scoreRows = ranked.filter(r => (name(r.player)?.name ?? 'Player').toLowerCase().includes(q.toLowerCase()));
  const top = [...state.players].filter(p => p.xp > 0).sort((a, b) => b.xp - a.xp);
  const playerRows = top.filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  const players = view === 'players';
  const empty = players ? !playerRows.length : !scoreRows.length;
  return <div className="page-content">
    <PageTitle kicker="YOUR NAME. YOUR LEGACY." title="The hall of fame." description="Rankings shared between signed-in players. Scores are checked by the server against each game's limits, but browser play is not fully cheat-proof."/>
    <div className="filter-tabs lb-tabs" role="tablist">
      <button role="tab" aria-selected={!players} className={players ? '' : 'active'} onClick={() => onFilter(game, q, 'scores')}>Best scores</button>
      <button role="tab" aria-selected={players} className={players ? 'active' : ''} onClick={() => onFilter(game, q, 'players')}>Top players</button>
    </div>
    <div className="filter-row">
      {players ? <span/> : <select aria-label="Leaderboard game" value={game} onChange={e => onFilter(e.target.value, q, view)}><option value="all">All games</option>{games.map(g => <option value={g.id} key={g.id}>{g.name}</option>)}</select>}
      <label className="search-box"><Search size={16}/><input aria-label="Search players" value={q} onChange={e => onFilter(game, e.target.value, view)} placeholder="Search players…"/></label>
    </div>
    {empty ? <div className="empty-state panel"><Trophy size={44}/><h2>{q ? 'No matching players' : player ? 'Your legend is unwritten.' : 'Log in to see the rankings.'}</h2><p>{q ? 'Try another name.' : player ? 'Finish a game to record your first score.' : 'Rankings are shared between signed-in players.'}</p><Link to={player ? '/games' : '/login'} className="button">{player ? 'Explore games' : 'Log in'}<ArrowRight size={16}/></Link></div>
      : players ? <div className="panel table-wrap"><table><thead><tr><th>Rank</th><th>Player</th><th>Level</th><th>XP</th><th>Badges</th></tr></thead><tbody>{playerRows.map(p => { const rank = top.indexOf(p) + 1; return <tr key={p.id} className={`${p.id === player?.id ? 'current-player' : ''} rank-${rank}`}><td>#{rank}</td><td>{p.avatar} {p.name}{p.id === player?.id && <span className="xp-tag">YOU</span>}</td><td>{levelInfo(p.xp).level} · {levelInfo(p.xp).title}</td><td><strong>{p.xp.toLocaleString()}</strong></td><td>{p.unlocked.length}</td></tr>; })}</tbody></table></div>
      : <div className="panel table-wrap"><table><thead><tr><th>Rank</th><th>Player</th><th>Game</th><th>Best score</th><th>Played</th></tr></thead><tbody>{scoreRows.map(r => { const rank = ranked.indexOf(r) + 1; return <tr key={r.id} className={`${r.player === player?.id ? 'current-player' : ''} rank-${rank}`}><td>#{rank}</td><td>{name(r.player)?.avatar ?? '🎮'} {name(r.player)?.name ?? 'Player'}{r.player === player?.id && <span className="xp-tag">YOU</span>}</td><td>{games.find(g => g.id === r.game)?.name}</td><td><strong>{r.score.toLocaleString()}</strong></td><td>{new Date(r.date).toLocaleDateString()}</td></tr>; })}</tbody></table></div>}
  </div>;
}
