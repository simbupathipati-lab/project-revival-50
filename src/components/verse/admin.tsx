import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from '@tanstack/react-router';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gamepad2,
  Lock,
  LogOut,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react';
import {supabase} from '@/integrations/supabase/client';
import {achievements, achievementRarity, BRAND_NAME, games, levelInfo} from '@/lib/verse/data';
import {initial, type Admin, type Player} from '@/lib/verse/cloud';
import {
  buildDailySessionBuckets,
  categorizeLog,
  computeGameAnalytics,
  downloadTextFile,
  filterAndSortPlayers,
  filterAndSortResults,
  filterLogs,
  flagOutlierResultIds,
  hexContrastRatio,
  toCsv,
  type LogCategory,
  type PlayerRoleFilter,
  type PlayerSort,
  type ResultSort,
} from '@/lib/verse/admin-tools';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {ConfirmDialog} from './confirm-dialog';
import {ChallengeCards} from './home';
import {PageSkeleton, PageTitle} from './sections';
import {challengeConfig, useVerse} from './store';
import {UidBadge} from './uid-badge';
import './admin.css';

const ADMIN_TABS = [
  'Overview',
  'Players',
  'Games',
  'Leaderboard',
  'Challenges',
  'Achievements',
  'Announcements',
  'Website settings',
  'Activity',
  'Security',
] as const;

type AdminTab = (typeof ADMIN_TABS)[number];

const ACCENT_PRESETS = [
  {name: 'Verse Blue', value: '#287BFF'},
  {name: 'Cyber Cyan', value: '#00C2FF'},
  {name: 'Nebula Violet', value: '#8B5CF6'},
  {name: 'Emerald Pulse', value: '#10B981'},
  {name: 'Solar Amber', value: '#F59E0B'},
  {name: 'Nova Rose', value: '#F43F5E'},
] as const;

const ANNOUNCEMENT_TEMPLATES = [
  'Welcome to Akhil Verse. Track your progress, earn badges, and climb the ranks.',
  'New weekly leaderboard competition is live! Complete daily missions for bonus XP.',
  'Scheduled maintenance soon — finish your current run so your score is saved safely.',
] as const;

const SUPABASE_SCHEMA_PROMPT = `Apply these upgrades in Supabase (SQL Editor + Authentication → MFA), keeping existing RPC role enforcement and atomic rewards intact:
1. Player suspensions/bans: add suspended_until and ban_reason columns; block 'start' and 'finish' actions inside verse_action while suspended.
2. Persistent audit log: create admin_audit_logs (id, actor_id, action, target_id, details jsonb, created_at) with RLS restricted to admins.
3. Admin RPC actions: add adjust_xp (mandatory reason), set_xp_event (multiplier, starts_at, ends_at), grant_badge, and revoke_badge.
4. Scheduled events: add start_at, end_at, and severity level for maintenance windows and homepage announcements.
5. Score-duration anomaly flags: compare run start -> finish elapsed time inside verse_action to flag impossible score rates.
6. Admin MFA: enable TOTP MFA in Supabase Authentication and require aal2 claims for admin actions.`;

const PAGE_SIZE = 25;

export function AdminOverview() {
  const {state} = useVerse();
  const p = state.platform;
  const flaggedIds = useMemo(() => flagOutlierResultIds(state.results), [state.results]);
  const analytics = useMemo(() => computeGameAnalytics(state, flaggedIds), [state, flaggedIds]);
  const buckets = useMemo(() => buildDailySessionBuckets(state.results, 14), [state.results]);
  const maxBucket = Math.max(1, ...buckets.map(b => b.count));

  const today = new Date().toISOString().slice(0, 10);
  const completedToday = Object.values(state.daily).filter(
    d => d.date === today && d.claimed,
  ).length;
  const topPlayers = useMemo(
    () => [...state.players].sort((a, b) => b.xp - a.xp).slice(0, 5),
    [state.players],
  );

  const tiles = [
    {icon: <UserRound/>, value: p?.players ?? state.players.length, label: 'Players'},
    {icon: <Gamepad2/>, value: p?.sessions ?? state.results.length, label: 'Completed sessions'},
    {icon: <CalendarDays/>, value: p?.sessionsToday ?? 0, label: 'Sessions today'},
    {icon: <Activity/>, value: p?.activeWeek ?? 0, label: 'Active this week'},
    {icon: <Zap/>, value: completedToday, label: 'Daily claims today'},
    {icon: <Trophy/>, value: `${6 - state.admin.disabled.length}/6`, label: 'Enabled games'},
    {icon: <ShieldAlert/>, value: flaggedIds.size, label: 'Flagged scores'},
  ];

  const exportSnapshot = () => {
    downloadTextFile(
      `akhil-verse-admin-snapshot-${today}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          adminConfig: state.admin,
          platform: state.platform,
          playerCount: state.players.length,
          resultCount: state.results.length,
          flaggedResultIds: [...flaggedIds],
          gameAnalytics: analytics,
        },
        null,
        2,
      ),
      'application/json',
    );
  };

  return (
    <>
      <div className="dash-tiles">
        {tiles.map(t => (
          <div className="panel" key={t.label}>
            {t.icon}
            <strong>{typeof t.value === 'number' ? t.value.toLocaleString() : t.value}</strong>
            <span>{t.label}</span>
          </div>
        ))}
      </div>

      <div className="admin-split-grid">
        <section className="panel admin-chart-card">
          <header>
            <h2>
              <BarChart3 size={18}/> Last 14 days
            </h2>
            <span className="notice">
              {buckets.reduce((s, b) => s + b.count, 0).toLocaleString()} sessions in snapshot
            </span>
          </header>
          <div className="admin-bars" role="img" aria-label="Daily completed sessions over the last 14 days">
            {buckets.map(b => (
              <div className="admin-bar-col" key={b.date} title={`${b.date}: ${b.count} sessions`}>
                <div className="admin-bar-track">
                  <div
                    className={`admin-bar-fill ${b.count === 0 ? 'empty' : ''}`}
                    style={{height: `${b.count === 0 ? 4 : Math.max(8, (b.count / maxBucket) * 100)}%`}}
                  />
                </div>
                <small>{b.label}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="panel admin-chart-card">
          <header>
            <h2>
              <Trophy size={18}/> Top players
            </h2>
            <button type="button" className="button secondary small" onClick={exportSnapshot}>
              <Download size={14}/> Export JSON
            </button>
          </header>
          {topPlayers.length ? (
            <div className="admin-top-list">
              {topPlayers.map((entry, idx) => (
                <div className="admin-top-row" key={entry.id}>
                  <b>#{idx + 1}</b>
                  <strong>
                    <span>{entry.avatar}</span>
                    {entry.name}
                  </strong>
                  <span>{entry.xp.toLocaleString()} XP</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="notice">No player profiles loaded yet.</p>
          )}
        </section>
      </div>

      <div className="panel table-wrap admin-games">
        <table>
          <thead>
            <tr>
              <th>Game</th>
              <th>Status</th>
              <th>Plays</th>
              <th>Wins</th>
              <th>Win rate</th>
              <th>Players</th>
              <th>Avg score</th>
              <th>Top score</th>
              <th>Flagged</th>
            </tr>
          </thead>
          <tbody>
            {analytics.map(row => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>
                  <span className={`admin-pill ${row.disabled ? 'warn' : 'ok'}`}>
                    {row.disabled ? 'Disabled' : 'Live'}
                  </span>
                </td>
                <td>{row.plays.toLocaleString()}</td>
                <td>{row.wins.toLocaleString()}</td>
                <td>{row.winRate}%</td>
                <td>{row.players.toLocaleString()}</td>
                <td>{row.avgScore.toLocaleString()}</td>
                <td>{row.best.toLocaleString()}</td>
                <td>
                  {row.flaggedCount > 0 ? (
                    <span className="admin-pill danger">{row.flaggedCount}</span>
                  ) : (
                    '0'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function AdminPlayers() {
  const {state, player, act, pending} = useVerse();
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<PlayerRoleFilter>('all');
  const [sort, setSort] = useState<PlayerSort>('xp');
  const [inspected, setInspected] = useState<Player | null>(null);
  const admins = useMemo(() => state.platform?.admins ?? [], [state.platform?.admins]);

  const rows = useMemo(
    () => filterAndSortPlayers(state.players, admins, state.results, {query: q, role: roleFilter, sort}),
    [state.players, admins, state.results, q, roleFilter, sort],
  );

  const sessionCountMap = useMemo(() => {
    const map = new Map<string, {plays: number; wins: number}>();
    for (const r of state.results) {
      const prev = map.get(r.player) ?? {plays: 0, wins: 0};
      map.set(r.player, {plays: prev.plays + 1, wins: prev.wins + (r.won ? 1 : 0)});
    }
    return map;
  }, [state.results]);

  const exportPlayers = (format: 'csv' | 'json') => {
    const today = new Date().toISOString().slice(0, 10);
    if (format === 'json') {
      downloadTextFile(
        `akhil-verse-players-${today}.json`,
        JSON.stringify(
          rows.map(p => ({
            ...p,
            isAdmin: admins.includes(p.id),
            sessions: sessionCountMap.get(p.id)?.plays ?? 0,
            wins: sessionCountMap.get(p.id)?.wins ?? 0,
          })),
          null,
          2,
        ),
        'application/json',
      );
      return;
    }
    const csv = toCsv(
      ['ID', 'UID', 'Name', 'Role', 'Level', 'XP', 'Badges', 'Sessions', 'Wins'],
      rows.map(p => {
        const s = sessionCountMap.get(p.id);
        return [
          p.id,
          p.uid ? `@${p.uid}` : '',
          p.name,
          admins.includes(p.id) ? 'Administrator' : 'Player',
          levelInfo(p.xp).level,
          p.xp,
          p.unlocked.length,
          s?.plays ?? 0,
          s?.wins ?? 0,
        ];
      }),
    );
    downloadTextFile(`akhil-verse-players-${today}.csv`, csv, 'text/csv');
  };

  const inspectedRuns = inspected
    ? state.results.filter(r => r.player === inspected.id).slice(0, 12)
    : [];
  const inspectedStats = inspected ? sessionCountMap.get(inspected.id) ?? {plays: 0, wins: 0} : null;

  return (
    <>
      <div className="admin-toolbar-row">
        <div className="admin-controls-bar">
          <div className="filter-tabs" role="group" aria-label="Filter players by role">
            {([
              ['all', `All (${state.players.length})`],
              ['admin', `Admins (${admins.length})`],
              ['player', `Players (${Math.max(0, state.players.length - admins.length)})`],
            ] as const).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={roleFilter === key}
                className={roleFilter === key ? 'active' : ''}
                onClick={() => setRoleFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label="Sort players"
            value={sort}
            onChange={e => setSort(e.target.value as PlayerSort)}
          >
            <option value="xp">Sort: Highest XP</option>
            <option value="badges">Sort: Most badges</option>
            <option value="sessions">Sort: Most sessions</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
          <label className="search-box">
            <Search size={16}/>
            <input
              aria-label="Search players"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search name, @uid, or ID…"
            />
          </label>
        </div>
        <div className="admin-export-group">
          <button type="button" className="button secondary small" onClick={() => exportPlayers('csv')}>
            <Download size={14}/> CSV
          </button>
          <button type="button" className="button secondary small" onClick={() => exportPlayers('json')}>
            <Download size={14}/> JSON
          </button>
        </div>
      </div>

      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Player</th>
              <th>UID</th>
              <th>Role</th>
              <th>Level / XP</th>
              <th>Sessions</th>
              <th>Badges</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(p => {
              const isAdmin = admins.includes(p.id);
              const self = p.id === player?.id;
              const s = sessionCountMap.get(p.id) ?? {plays: 0, wins: 0};
              const lv = levelInfo(p.xp);
              return (
                <tr key={p.id}>
                  <td>
                    <button
                      type="button"
                      className="admin-player-trigger"
                      onClick={() => setInspected(p)}
                    >
                      <span>{p.avatar}</span>
                      <strong>{p.name}</strong>
                    </button>
                    {self && <span className="xp-tag">YOU</span>}
                  </td>
                  <td>
                    <UidBadge uid={p.uid} subtle fallbackText="—"/>
                  </td>
                  <td>
                    <span className={`admin-pill ${isAdmin ? 'ok' : ''}`}>
                      {isAdmin ? 'Admin' : 'Player'}
                    </span>
                  </td>
                  <td>
                    LV {lv.level} · {p.xp.toLocaleString()} XP
                  </td>
                  <td>
                    {s.plays} ({s.wins}W)
                  </td>
                  <td>{p.unlocked.length}</td>
                  <td className="admin-actions">
                    {self ? (
                      <span className="notice">Protected (self)</span>
                    ) : (
                      <>
                        <ConfirmDialog
                          trigger={
                            <button type="button" className="text-link" disabled={pending}>
                              {isAdmin ? 'Remove admin' : 'Make admin'}
                            </button>
                          }
                          title={isAdmin ? 'Remove admin access?' : 'Grant admin access?'}
                          description={
                            isAdmin
                              ? `Remove administrator access from ${p.name}?`
                              : `Give ${p.name} full administrator access to this platform?`
                          }
                          confirmLabel={isAdmin ? 'Remove admin' : 'Make admin'}
                          danger={isAdmin}
                          requireText={isAdmin ? p.name : undefined}
                          requireLabel={`Type "${p.name}" to revoke admin access`}
                          disabled={pending}
                          onConfirm={() => {
                            void act({action: 'set_role', payload: {id: p.id, admin: !isAdmin}});
                          }}
                        />
                        <ConfirmDialog
                          trigger={
                            <button type="button" className="text-link" disabled={pending}>
                              Reset progress
                            </button>
                          }
                          title={`Reset ${p.name}?`}
                          description={`Reset all XP, badges and scores for ${p.name}? This cannot be undone.`}
                          confirmLabel="Reset progress"
                          danger
                          requireText={p.name}
                          requireLabel={`Type "${p.name}" to confirm progress reset`}
                          disabled={pending}
                          onConfirm={() => {
                            void act({action: 'reset_player', payload: {id: p.id}});
                          }}
                        />
                        <ConfirmDialog
                          trigger={
                            <button type="button" className="text-link danger" disabled={pending}>
                              Delete
                            </button>
                          }
                          title={`Delete ${p.name}?`}
                          description={`Permanently delete player profile ${p.name} and all of their scores. This cannot be undone.`}
                          confirmLabel="Delete player"
                          danger
                          requireText={p.name}
                          requireLabel={`Type "${p.name}" to permanently delete`}
                          disabled={pending}
                          onConfirm={() => {
                            void act({action: 'delete_player', payload: {id: p.id}});
                          }}
                        />
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="notice">No players match your filters.</p>}
      </div>

      <Dialog open={inspected !== null} onOpenChange={open => { if (!open) setInspected(null); }}>
        <DialogContent className="verse-dialog">
          {inspected && (
            <>
              <DialogHeader>
                <DialogTitle className="profile-name-row">
                  <span>{inspected.avatar} {inspected.name}</span>
                  <UidBadge uid={inspected.uid} copyable fallbackText="No UID set"/>
                </DialogTitle>
                <DialogDescription>
                  {admins.includes(inspected.id) ? 'Administrator' : 'Player'} · ID {inspected.id}
                </DialogDescription>
              </DialogHeader>
              <div className="admin-detail-grid">
                <div className="admin-detail-stat">
                  <small>Level / Title</small>
                  <strong>
                    LV {levelInfo(inspected.xp).level} · {levelInfo(inspected.xp).title}
                  </strong>
                </div>
                <div className="admin-detail-stat">
                  <small>Lifetime XP</small>
                  <strong>{inspected.xp.toLocaleString()}</strong>
                </div>
                <div className="admin-detail-stat">
                  <small>Snapshot runs / Wins</small>
                  <strong>
                    {inspectedStats?.plays ?? 0} / {inspectedStats?.wins ?? 0}
                  </strong>
                </div>
                <div className="admin-detail-stat">
                  <small>Win rate</small>
                  <strong>
                    {inspectedStats?.plays
                      ? `${Math.round((inspectedStats.wins / inspectedStats.plays) * 100)}%`
                      : '—'}
                  </strong>
                </div>
              </div>
              <div>
                <h3 style={{fontSize: 13, marginBottom: 8}}>Unlocked badges ({inspected.unlocked.length})</h3>
                <div className="admin-detail-badges">
                  {inspected.unlocked.length ? (
                    inspected.unlocked.map(id => {
                      const badge = achievements.find(a => a.id === id);
                      return (
                        <span className="admin-pill ok" key={id}>
                          {badge ? `${badge.icon} ${badge.name}` : id}
                        </span>
                      );
                    })
                  ) : (
                    <span className="notice">No badges yet.</span>
                  )}
                </div>
              </div>
              <div>
                <h3 style={{fontSize: 13, marginBottom: 8}}>Recent sessions</h3>
                <div className="admin-detail-runs">
                  {inspectedRuns.length ? (
                    inspectedRuns.map(run => (
                      <div key={run.id}>
                        <span>
                          {games.find(g => g.id === run.game)?.name ?? run.game} ·{' '}
                          {new Date(run.date).toLocaleDateString()}
                        </span>
                        <strong>
                          {run.score.toLocaleString()} {run.won ? '✓' : ''}
                        </strong>
                      </div>
                    ))
                  ) : (
                    <span className="notice">No sessions in current snapshot.</span>
                  )}
                </div>
              </div>
              <div className="hero-actions" style={{marginTop: 8}}>
                <Link to="/players/$playerId" params={{playerId: inspected.id}} className="button secondary small">
                  Open public profile <ExternalLink size={14}/>
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AdminLeaderboard() {
  const {state, update, pending} = useVerse();
  const [gameFilter, setGameFilter] = useState('all');
  const [q, setQ] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sort, setSort] = useState<ResultSort>('newest');
  const [page, setPage] = useState(1);

  const flaggedIds = useMemo(() => flagOutlierResultIds(state.results), [state.results]);
  const playerMap = useMemo(() => new Map(state.players.map(p => [p.id, p])), [state.players]);

  const filtered = useMemo(
    () =>
      filterAndSortResults(state.results, state.players, flaggedIds, {
        game: gameFilter,
        query: q,
        flaggedOnly,
        sort,
      }),
    [state.results, state.players, flaggedIds, gameFilter, q, flaggedOnly, sort],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const exportScores = (format: 'csv' | 'json') => {
    const today = new Date().toISOString().slice(0, 10);
    if (format === 'json') {
      downloadTextFile(
        `akhil-verse-scores-${today}.json`,
        JSON.stringify(
          filtered.map(r => ({
            ...r,
            playerName: playerMap.get(r.player)?.name ?? 'Guest',
            flagged: flaggedIds.has(r.id),
          })),
          null,
          2,
        ),
        'application/json',
      );
      return;
    }
    const csv = toCsv(
      ['Run ID', 'Game', 'Player', 'Score', 'Won', 'Perfect', 'Metric', 'Date', 'Flagged'],
      filtered.map(r => [
        r.id,
        games.find(g => g.id === r.game)?.name ?? r.game,
        playerMap.get(r.player)?.name ?? 'Guest',
        r.score,
        r.won ? 'Yes' : 'No',
        r.perfect ? 'Yes' : 'No',
        r.metric,
        r.date,
        flaggedIds.has(r.id) ? 'Yes' : 'No',
      ]),
    );
    downloadTextFile(`akhil-verse-scores-${today}.csv`, csv, 'text/csv');
  };

  return (
    <>
      <div className="admin-toolbar-row">
        <div className="admin-controls-bar">
          <select
            aria-label="Filter scores by game"
            value={gameFilter}
            onChange={e => {
              setGameFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All games</option>
            {games.map(g => (
              <option value={g.id} key={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort scores"
            value={sort}
            onChange={e => {
              setSort(e.target.value as ResultSort);
              setPage(1);
            }}
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="highest">Sort: Highest score</option>
            <option value="lowest">Sort: Lowest score</option>
          </select>
          <label className="search-box">
            <Search size={16}/>
            <input
              aria-label="Search scores"
              value={q}
              onChange={e => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search player or run ID…"
            />
          </label>
          <button
            type="button"
            aria-pressed={flaggedOnly}
            className={`button secondary small ${flaggedOnly ? 'active' : ''}`}
            onClick={() => {
              setFlaggedOnly(v => !v);
              setPage(1);
            }}
          >
            <AlertTriangle size={14}/> Flagged ({flaggedIds.size})
          </button>
        </div>
        <div className="admin-export-group">
          <button type="button" className="button secondary small" onClick={() => exportScores('csv')}>
            <Download size={14}/> CSV
          </button>
          <button type="button" className="button secondary small" onClick={() => exportScores('json')}>
            <Download size={14}/> JSON
          </button>
        </div>
      </div>

      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Game</th>
              <th>Player</th>
              <th>Score</th>
              <th>Outcome</th>
              <th>Date</th>
              <th>Review</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(r => {
              const p = playerMap.get(r.player);
              const flagged = flaggedIds.has(r.id);
              return (
                <tr key={r.id}>
                  <td>{games.find(g => g.id === r.game)?.name ?? r.game}</td>
                  <td>
                    {p ? (
                      <Link to="/players/$playerId" params={{playerId: p.id}}>
                        {p.avatar} {p.name}
                      </Link>
                    ) : (
                      'Guest'
                    )}
                  </td>
                  <td>
                    <strong>{r.score.toLocaleString()}</strong>
                  </td>
                  <td>
                    {r.perfect ? (
                      <span className="admin-pill ok">Perfect</span>
                    ) : r.won ? (
                      <span className="admin-pill ok">Win</span>
                    ) : (
                      <span className="admin-pill">Run</span>
                    )}
                  </td>
                  <td>{new Date(r.date).toLocaleString()}</td>
                  <td>
                    {flagged ? (
                      <span className="admin-pill danger">
                        <AlertTriangle size={12}/> Outlier
                      </span>
                    ) : (
                      <span className="notice">OK</span>
                    )}
                  </td>
                  <td>
                    <ConfirmDialog
                      trigger={
                        <button type="button" className="text-link danger" disabled={pending}>
                          Remove
                        </button>
                      }
                      title="Remove submitted score?"
                      description={`Delete ${p?.name ?? 'Guest'}'s score of ${r.score.toLocaleString()} in ${games.find(g => g.id === r.game)?.name ?? r.game}?`}
                      confirmLabel="Remove score"
                      danger
                      disabled={pending}
                      onConfirm={() =>
                        update(s => ({...s, results: s.results.filter(x => x.id !== r.id)}))
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="notice">No submitted scores match your filters.</p>}
        {filtered.length > PAGE_SIZE && (
          <div className="admin-pagination">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
              {filtered.length}
            </span>
            <div className="admin-export-group">
              <button
                type="button"
                className="button secondary small"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="button secondary small"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function AdminActivity() {
  const {state} = useVerse();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<LogCategory>('all');

  const visible = useMemo(() => filterLogs(state.logs, q, category), [state.logs, q, category]);

  const exportLogs = (format: 'csv' | 'json') => {
    const today = new Date().toISOString().slice(0, 10);
    if (format === 'json') {
      downloadTextFile(
        `akhil-verse-activity-${today}.json`,
        JSON.stringify(visible, null, 2),
        'application/json',
      );
      return;
    }
    const csv = toCsv(
      ['Category', 'Entry'],
      visible.map(entry => [categorizeLog(entry), entry]),
    );
    downloadTextFile(`akhil-verse-activity-${today}.csv`, csv, 'text/csv');
  };

  return (
    <>
      <div className="admin-toolbar-row">
        <div className="admin-controls-bar">
          <div className="filter-tabs" role="group" aria-label="Filter activity by category">
            {([
              ['all', 'All'],
              ['roles', 'Roles'],
              ['config', 'Config'],
              ['scores', 'Scores'],
              ['players', 'Players'],
            ] as const).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={category === key}
                className={category === key ? 'active' : ''}
                onClick={() => setCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="search-box">
            <Search size={16}/>
            <input
              aria-label="Search activity log"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search activity…"
            />
          </label>
        </div>
        <div className="admin-export-group">
          <button type="button" className="button secondary small" onClick={() => exportLogs('csv')}>
            <Download size={14}/> CSV
          </button>
          <button type="button" className="button secondary small" onClick={() => exportLogs('json')}>
            <Download size={14}/> JSON
          </button>
        </div>
      </div>

      <div className="panel activity">
        {visible.length ? (
          visible.map((entry, i) => (
            <div key={`${i}-${entry}`}>
              <span>
                <span className="admin-log-chip">{categorizeLog(entry)}</span>
                {entry}
              </span>
            </div>
          ))
        ) : (
          <p className="notice">{state.logs.length ? 'No matching activity entries.' : 'No activity yet.'}</p>
        )}
      </div>
    </>
  );
}

function AdminSecurity({
  idleMinutes,
  onIdleMinutesChange,
  onLockNow,
}: {
  idleMinutes: number;
  onIdleMinutesChange: (minutes: number) => void;
  onLockNow: () => void;
}) {
  const {state, player} = useVerse();
  const [copied, setCopied] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [securityMsg, setSecurityMsg] = useState('');
  const admins = state.platform?.admins ?? [];
  const flaggedCount = useMemo(() => flagOutlierResultIds(state.results).size, [state.results]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_PROMPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setSecurityMsg('Unable to copy automatically. Select and copy the text manually.');
    }
  };

  const signOutEverywhere = async () => {
    setSigningOutAll(true);
    setSecurityMsg('');
    const {error} = await supabase.auth.signOut({scope: 'global'});
    setSigningOutAll(false);
    if (error) setSecurityMsg('Unable to revoke all sessions. Please retry.');
  };

  return (
    <div className="admin-room">
      <div className="admin-split-grid">
        <section className="panel settings-panel">
          <h2>
            <ShieldCheck size={20}/> Active controls
          </h2>
          <label>
            Auto-lock idle timeout
            <select
              aria-label="Admin auto-lock timeout"
              value={idleMinutes}
              onChange={e => onIdleMinutesChange(Number(e.target.value))}
            >
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes (recommended)</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </label>
          <div className="hero-actions" style={{marginTop: 6}}>
            <button type="button" className="button secondary small" onClick={onLockNow}>
              <Lock size={14}/> Lock console now
            </button>
            <ConfirmDialog
              trigger={
                <button type="button" className="button secondary small" disabled={signingOutAll}>
                  <LogOut size={14}/> Sign out all devices
                </button>
              }
              title="Sign out of all devices?"
              description="Revokes every active Supabase Auth session for your administrator account across all browsers and devices."
              confirmLabel="Sign out everywhere"
              danger
              requireText="SIGN OUT"
              onConfirm={() => {
                void signOutEverywhere();
              }}
            />
          </div>
          {securityMsg && <p role="status" className="notice">{securityMsg}</p>}
        </section>

        <section className="panel settings-panel">
          <h2>
            <ShieldAlert size={20}/> Security posture
          </h2>
          <div className="admin-security-list">
            <div className="admin-security-item">
              <div>
                <strong>Administrator accounts ({admins.length})</strong>
                <small>
                  {admins.length <= 1
                    ? 'Warning: only one administrator exists. Keep recovery email access secure.'
                    : 'Multiple administrators configured; self-demotion and self-deletion are blocked.'}
                </small>
              </div>
              <span className={`admin-pill ${admins.length <= 1 ? 'warn' : 'ok'}`}>
                {admins.length <= 1 ? 'Single' : 'Healthy'}
              </span>
            </div>
            <div className="admin-security-item">
              <div>
                <strong>Outlier score review</strong>
                <small>
                  {flaggedCount
                    ? `${flaggedCount} run(s) exceed normal bounds — review in the Leaderboard tab.`
                    : 'No statistical score anomalies in the current 1,000-run snapshot.'}
                </small>
              </div>
              <span className={`admin-pill ${flaggedCount ? 'danger' : 'ok'}`}>
                {flaggedCount ? `${flaggedCount} Flagged` : 'Clear'}
              </span>
            </div>
            <div className="admin-security-item">
              <div>
                <strong>Server enforcement</strong>
                <small>
                  JWT claim check + server self-action guard + sliding-window rate limiter + structured audit logs + Postgres RPC role enforcement.
                </small>
              </div>
              <span className="admin-pill ok">Active</span>
            </div>
            <div className="admin-security-item">
              <div>
                <strong>Export &amp; UI hardening</strong>
                <small>
                  Typed confirmations on destructive actions, CSV formula-injection escaping, noindex/noarchive/no-referrer headers, and idle auto-lock.
                </small>
              </div>
              <span className="admin-pill ok">Active</span>
            </div>
          </div>
        </section>
      </div>

      <section className="panel settings-panel">
        <h2>Current administrators</h2>
        <div className="admin-top-list">
          {admins.map(id => {
            const p = state.players.find(c => c.id === id);
            const self = id === player?.id;
            return (
              <div className="admin-top-row" key={id}>
                <b>
                  <Shield size={15}/>
                </b>
                <strong>
                  {p?.avatar ?? '🛡️'} {p?.name ?? id} {self && <span className="xp-tag">YOU</span>}
                </strong>
                <span className="notice">{id.slice(0, 8)}…</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="admin-toolbar-row">
          <div>
            <h2>Database &amp; Auth upgrades (via Supabase)</h2>
            <p className="notice">
              Apply schema and RPC upgrades in your Supabase Dashboard (SQL Editor + Authentication → MFA) to add bans, persistent audit logs, double-XP events, manual badge grants, and MFA enforcement.
            </p>
          </div>
          <button type="button" className="button secondary small" onClick={() => { void copyPrompt(); }}>
            {copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? 'Copied' : 'Copy checklist'}
          </button>
        </div>
        <textarea className="admin-supabase-prompt" readOnly value={SUPABASE_SCHEMA_PROMPT} aria-label="Supabase schema upgrade checklist"/>
      </section>
    </div>
  );
}

export function AdminPanel() {
  const {state, update, player, ready, pending} = useVerse();
  const [locked, setLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [idleMinutes, setIdleMinutes] = useState(15);
  const [tab, setTab] = useState<AdminTab>('Overview');
  const [draft, setDraft] = useState<Admin>(state.admin);
  const [dirty, setDirty] = useState(false);
  const lastActiveRef = useRef(Date.now());

  useEffect(() => {
    if (!dirty) setDraft(state.admin);
  }, [state.admin, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!state.isAdmin || locked) return;
    const touch = () => {
      lastActiveRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    for (const ev of events) window.addEventListener(ev, touch, {passive: true});
    const timer = window.setInterval(() => {
      if (Date.now() - lastActiveRef.current >= idleMinutes * 60_000) {
        setLocked(true);
      }
    }, 15_000);
    return () => {
      for (const ev of events) window.removeEventListener(ev, touch);
      window.clearInterval(timer);
    };
  }, [state.isAdmin, locked, idleMinutes]);

  const adminImmediate = (key: keyof Admin, value: unknown) =>
    update(s => ({...s, admin: {...s.admin, [key]: value}}));

  const editDraft = <K extends keyof Admin>(key: K, value: Admin[K]) => {
    setDraft(d => ({...d, [key]: value}));
    setDirty(true);
  };

  const saveDraft = () => {
    const merged: Admin = {
      ...draft,
      brand: draft.brand.trim() || BRAND_NAME,
      tagline: draft.tagline.trim() || initial.admin.tagline,
      maintenance: state.admin.maintenance,
      disabled: state.admin.disabled,
    };
    update(s => ({...s, admin: merged}));
    setDirty(false);
  };

  const revertDraft = () => {
    setDraft(state.admin);
    setDirty(false);
  };

  const unlockConsole = async () => {
    setUnlocking(true);
    setUnlockError('');
    try {
      const {data, error} = await supabase.auth.getUser();
      if (error || !data.user) {
        setUnlockError('Your session expired. Please log in again.');
        return;
      }
      lastActiveRef.current = Date.now();
      setLocked(false);
    } catch {
      setUnlockError('Unable to verify your session. Please retry.');
    } finally {
      setUnlocking(false);
    }
  };

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const nextIdx =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? ADMIN_TABS.length - 1
          : (idx + (e.key === 'ArrowRight' ? 1 : -1) + ADMIN_TABS.length) % ADMIN_TABS.length;
    const nextTab = ADMIN_TABS[nextIdx];
    if (nextTab) {
      setTab(nextTab);
      document.getElementById(`admin-tab-${nextTab}`)?.focus();
    }
  };

  const contrastVsDark = hexContrastRatio(draft.accent, '#04050d');
  const flaggedCount = useMemo(() => flagOutlierResultIds(state.results).size, [state.results]);

  if (!ready) return <PageSkeleton/>;

  if (!state.isAdmin) {
    return (
      <div className="page-content">
        <PageTitle
          kicker="OWNER CONTROL ROOM"
          title="Administration."
          description="Only administrator accounts can manage the Verse."
        />
        <div className="empty-state panel">
          <Shield size={44}/>
          <h2>Administrator access required</h2>
          <p>
            {player
              ? 'This account does not have administrator access.'
              : 'Log in with an administrator account to continue.'}
          </p>
          <Link to="/games" className="button">
            Back to the games
          </Link>
        </div>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="page-content">
        <PageTitle
          kicker="SECURITY LOCK"
          title="Admin console locked."
          description="Verify your active Supabase Auth session to resume managing the Verse."
        />
        <div className="panel empty-state admin-lock-screen">
          <Lock size={44}/>
          <h2>Session re-verification</h2>
          <p>
            Locked automatically or manually to protect administrator actions on unattended devices.
          </p>
          {unlockError && (
            <p role="alert" className="error-text">
              {unlockError}
            </p>
          )}
          <div className="hero-actions">
            <button type="button" className="button" disabled={unlocking} onClick={() => { void unlockConsole(); }}>
              {unlocking ? 'Verifying…' : 'Verify session & unlock'}
            </button>
            <Link to="/games" className="button secondary">
              Return to games
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content admin-room">
      <div className="admin-toolbar-row">
        <PageTitle
          kicker="OWNER CONTROL ROOM"
          title="Your universe. Your controls."
          description="Manage every platform setting, player, game, mission, score, and security policy from one place. Latest and best 1,000 sessions shown."
        />
        <div className="admin-header-badges">
          <span className={`admin-pill ${state.admin.maintenance ? 'warn' : 'ok'}`}>
            {state.admin.maintenance ? 'Maintenance ON' : 'Site Live'}
          </span>
          {flaggedCount > 0 && (
            <span className="admin-pill danger">{flaggedCount} Flagged</span>
          )}
          <button
            type="button"
            className="button secondary small"
            onClick={() => setLocked(true)}
          >
            <Lock size={14}/> Lock
          </button>
        </div>
      </div>

      <div className="filter-tabs admin-tabs" role="tablist" aria-label="Administration sections">
        {ADMIN_TABS.map((t, idx) => (
          <button
            type="button"
            id={`admin-tab-${t}`}
            key={t}
            role="tab"
            aria-selected={tab === t}
            tabIndex={tab === t ? 0 : -1}
            className={tab === t ? 'active' : ''}
            onClick={() => setTab(t)}
            onKeyDown={e => onTabKeyDown(e, idx)}
          >
            {t}
          </button>
        ))}
      </div>

      {dirty && (
        <div className="panel admin-save-bar" role="status">
          <span>You have unsaved configuration changes.</span>
          <div className="hero-actions">
            <button type="button" className="button secondary small" onClick={revertDraft}>
              Discard
            </button>
            <button type="button" className="button small" disabled={pending} onClick={saveDraft}>
              {pending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      )}

      {tab === 'Overview' && (
        <>
          <AdminOverview/>
          <section className="panel settings-panel">
            <h2>Website status</h2>
            <label className="toggle-row">
              <span>
                <strong>Maintenance mode</strong>
                <small>Temporarily pauses non-admin access while keeping player progress safe</small>
              </span>
              <input
                type="checkbox"
                checked={state.admin.maintenance}
                onChange={e => adminImmediate('maintenance', e.target.checked)}
              />
            </label>
            <label>
              XP per completed session
              <input
                type="number"
                min="0"
                max="1000"
                value={draft.reward}
                onChange={e =>
                  editDraft('reward', Math.max(0, Math.min(1000, Number(e.target.value))))
                }
              />
            </label>
          </section>
        </>
      )}

      {tab === 'Players' && <AdminPlayers/>}

      {tab === 'Games' && (
        <div className="settings-grid">
          {games.map(g => {
            const desc = draft.descriptions[g.id] ?? g.description;
            return (
              <section className="panel settings-panel" key={g.id}>
                <div className="admin-toolbar-row">
                  <h2>{g.name}</h2>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      editDraft('descriptions', {...draft.descriptions, [g.id]: g.description})
                    }
                  >
                    <RotateCcw size={13}/> Reset default
                  </button>
                </div>
                <label className="toggle-row">
                  <span>Game enabled</span>
                  <input
                    type="checkbox"
                    checked={!state.admin.disabled.includes(g.id)}
                    onChange={e =>
                      adminImmediate(
                        'disabled',
                        e.target.checked
                          ? state.admin.disabled.filter(id => id !== g.id)
                          : [...state.admin.disabled, g.id],
                      )
                    }
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={desc}
                    maxLength={1000}
                    onChange={e =>
                      editDraft('descriptions', {...draft.descriptions, [g.id]: e.target.value})
                    }
                  />
                  <span className="admin-field-meta">
                    <span>{g.category}</span>
                    <span>{desc.length}/1000</span>
                  </span>
                </label>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'Leaderboard' && <AdminLeaderboard/>}

      {tab === 'Challenges' && (
        <>
          <div className="settings-grid">
            {games.map(g => {
              const config = challengeConfig(draft, g.id);
              return (
                <section className="panel settings-panel" key={g.id}>
                  <h2>{g.name}</h2>
                  <label>
                    Daily target
                    <input
                      aria-label={`${g.name} daily target`}
                      type="number"
                      min="1"
                      max="100"
                      value={config.target}
                      onChange={e =>
                        editDraft('challenges', {
                          ...draft.challenges,
                          [g.id]: {
                            ...config,
                            target: Math.max(1, Math.min(100, Number(e.target.value))),
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Daily reward XP
                    <input
                      aria-label={`${g.name} daily reward`}
                      type="number"
                      min="0"
                      max="1000"
                      value={config.reward}
                      onChange={e =>
                        editDraft('challenges', {
                          ...draft.challenges,
                          [g.id]: {
                            ...config,
                            reward: Math.max(0, Math.min(1000, Number(e.target.value))),
                          },
                        })
                      }
                    />
                  </label>
                </section>
              );
            })}
          </div>
          <ChallengeCards all/>
          <div className="admin-toolbar-row">
            <ConfirmDialog
              trigger={
                <button type="button" className="button secondary">
                  Reset daily progress
                </button>
              }
              title="Reset all daily progress?"
              description="Clears daily progress for all players while preserving today’s reward claims to prevent duplicate XP."
              confirmLabel="Reset progress"
              danger
              requireText="RESET"
              requireLabel='Type "RESET" to confirm'
              onConfirm={() =>
                update(s => ({
                  ...s,
                  daily: Object.fromEntries(
                    Object.entries(s.daily).map(([key, d]) => [
                      key,
                      {
                        ...d,
                        progress: 0,
                        claimed: d.date === new Date().toISOString().slice(0, 10) && d.claimed,
                      },
                    ]),
                  ),
                }))
              }
            />
            <p className="notice">Save changes above after editing targets or rewards.</p>
          </div>
        </>
      )}

      {tab === 'Achievements' && (
        <div className="panel activity">
          <label>
            XP per new achievement
            <input
              aria-label="Achievement reward XP"
              type="number"
              min="0"
              max="1000"
              value={draft.badgeReward}
              onChange={e =>
                editDraft('badgeReward', Math.max(0, Math.min(1000, Number(e.target.value))))
              }
            />
          </label>
          {achievements.map(a => {
            const count = state.players.filter(p => p.unlocked.includes(a.id)).length;
            return (
              <div key={a.id}>
                <span>
                  {a.icon} {a.name} · <span className="admin-log-chip">{achievementRarity(a.id)}</span>
                </span>
                <span>{a.desc}</span>
                <span>{count} unlocked</span>
                <strong>{draft.badgeReward} XP</strong>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'Announcements' && (
        <div className="admin-split-grid">
          <section className="panel settings-panel">
            <h2>Homepage announcement</h2>
            <label>
              Announcement text
              <textarea
                value={draft.announcement}
                onChange={e => editDraft('announcement', e.target.value)}
                maxLength={240}
              />
              <span className="admin-field-meta">
                <span>Click “Save changes” to publish</span>
                <span>{draft.announcement.length}/240</span>
              </span>
            </label>
            <div className="admin-presets">
              {ANNOUNCEMENT_TEMPLATES.map((tpl, i) => (
                <button
                  type="button"
                  key={tpl}
                  className="admin-swatch"
                  onClick={() => editDraft('announcement', tpl)}
                >
                  Template {i + 1}
                </button>
              ))}
            </div>
          </section>
          <section className="panel settings-panel">
            <h2>Live homepage preview</h2>
            <div className="admin-preview-card">
              <span className="section-kicker">TRANSMISSION FROM THE VERSE</span>
              <h3 style={{margin: 0, lineHeight: 1.45}}>
                {draft.announcement.trim() || 'No announcement set.'}
              </h3>
            </div>
          </section>
        </div>
      )}

      {tab === 'Website settings' && (
        <div className="admin-split-grid">
          <section className="panel settings-panel">
            <div className="admin-toolbar-row">
              <h2>Brand &amp; rewards</h2>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  editDraft('brand', initial.admin.brand);
                  editDraft('tagline', initial.admin.tagline);
                  editDraft('accent', initial.admin.accent);
                  editDraft('reward', initial.admin.reward);
                }}
              >
                <RotateCcw size={13}/> Reset defaults
              </button>
            </div>
            <label>
              Website name
              <input
                value={draft.brand}
                onChange={e => editDraft('brand', e.target.value)}
                maxLength={30}
              />
            </label>
            <label>
              Tagline
              <input
                value={draft.tagline}
                onChange={e => editDraft('tagline', e.target.value)}
                maxLength={100}
              />
            </label>
            <label>
              Accent color
              <input
                type="color"
                value={draft.accent}
                onChange={e => editDraft('accent', e.target.value)}
              />
              <span className="admin-field-meta">
                <span>Contrast on dark background: {contrastVsDark ?? '—'}:1</span>
                <span className={`admin-pill ${(contrastVsDark ?? 0) >= 4.5 ? 'ok' : 'warn'}`}>
                  {(contrastVsDark ?? 0) >= 4.5 ? 'AA Pass' : 'Low Contrast'}
                </span>
              </span>
            </label>
            <div className="admin-presets">
              {ACCENT_PRESETS.map(preset => (
                <button
                  type="button"
                  key={preset.value}
                  className={`admin-swatch ${draft.accent.toLowerCase() === preset.value.toLowerCase() ? 'active' : ''}`}
                  onClick={() => editDraft('accent', preset.value)}
                >
                  <i style={{background: preset.value}}/>
                  {preset.name}
                </button>
              ))}
            </div>
            <label>
              XP per completed session
              <input
                type="number"
                min="0"
                max="1000"
                value={draft.reward}
                onChange={e =>
                  editDraft('reward', Math.max(0, Math.min(1000, Number(e.target.value))))
                }
              />
            </label>
          </section>

          <section className="panel settings-panel">
            <h2>Live brand preview</h2>
            <div className="admin-preview-card" style={{borderColor: draft.accent}}>
              <span className="section-kicker" style={{color: draft.accent}}>
                {(draft.brand.trim() || BRAND_NAME).toUpperCase()}
              </span>
              <h3 style={{margin: 0}}>{draft.tagline.trim() || initial.admin.tagline}</h3>
              <button type="button" className="button small" style={{background: draft.accent, width: 'fit-content'}}>
                Start Playing
              </button>
            </div>
          </section>
        </div>
      )}

      {tab === 'Activity' && <AdminActivity/>}

      {tab === 'Security' && (
        <AdminSecurity
          idleMinutes={idleMinutes}
          onIdleMinutesChange={setIdleMinutes}
          onLockNow={() => setLocked(true)}
        />
      )}
    </div>
  );
}
