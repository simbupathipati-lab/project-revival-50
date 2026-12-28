import {games, type GameId} from './data';
import type {CloudAction, Player, Result, State} from './cloud';

export const ADMIN_ACTIONS = [
  'admin_config',
  'delete_player',
  'delete_result',
  'reset_daily',
  'set_role',
  'reset_player',
] as const;

export type AdminAction = (typeof ADMIN_ACTIONS)[number];

const DESTRUCTIVE_ADMIN_ACTIONS = new Set<AdminAction>([
  'delete_player',
  'reset_player',
  'reset_daily',
  'set_role',
]);

export function isAdminAction(action: CloudAction['action']): action is AdminAction {
  return (ADMIN_ACTIONS as readonly string[]).includes(action);
}

/** Prevents administrators from locking themselves out or deleting their own profile. */
export function validateSelfActionGuard(input: CloudAction, actorId: string): string | null {
  if (input.action === 'delete_player' && input.payload.id === actorId) {
    return 'You cannot delete your own administrator account.';
  }
  if (input.action === 'reset_player' && input.payload.id === actorId) {
    return 'You cannot reset your own administrator progress.';
  }
  if (input.action === 'set_role' && input.payload.id === actorId && !input.payload.admin) {
    return 'You cannot remove your own administrator access.';
  }
  return null;
}

const rateBuckets = new Map<string, number[]>();

/**
 * Best-effort sliding-window limiter for server function admin calls (per runtime isolate).
 * Database RPCs remain the authoritative access-control boundary.
 */
export function checkAdminRateLimit(
  actorId: string,
  action: AdminAction,
  now = Date.now(),
  store: Map<string, number[]> = rateBuckets,
): {allowed: boolean; retryAfterMs: number} {
  const destructive = DESTRUCTIVE_ADMIN_ACTIONS.has(action);
  const windowMs = 60_000;
  const maxRequests = destructive ? 8 : 40;
  const key = `${actorId}:${destructive ? 'destructive' : 'standard'}`;
  const recent = (store.get(key) ?? []).filter(ts => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now;
    store.set(key, recent);
    return {allowed: false, retryAfterMs: Math.max(1_000, windowMs - (now - oldest))};
  }
  recent.push(now);
  store.set(key, recent);
  return {allowed: true, retryAfterMs: 0};
}

/** Neutralizes spreadsheet formula injection when exporting untrusted user text to CSV. */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^\s+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedStart) || /^[\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(row => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function hexLuminance(hex: string): number | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function hexContrastRatio(hexA: string, hexB: string): number | null {
  const a = hexLuminance(hexA);
  const b = hexLuminance(hexB);
  if (a === null || b === null) return null;
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export type GameStatRow = {
  id: GameId;
  name: string;
  plays: number;
  wins: number;
  winRate: number;
  players: number;
  best: number;
  avgScore: number;
  flaggedCount: number;
  disabled: boolean;
};

export type DailyBucket = {
  date: string;
  label: string;
  count: number;
};

export function flagOutlierResultIds(results: readonly Result[]): Set<string> {
  const flagged = new Set<string>();
  const byGame = new Map<string, number[]>();
  for (const r of results) {
    if (r.score >= 900_000) flagged.add(r.id);
    const list = byGame.get(r.game) ?? [];
    list.push(r.score);
    byGame.set(r.game, list);
  }
  for (const r of results) {
    if (flagged.has(r.id)) continue;
    const scores = byGame.get(r.game) ?? [];
    if (scores.length < 5) continue;
    const mean = scores.reduce((sum, n) => sum + n, 0) / scores.length;
    const variance = scores.reduce((sum, n) => sum + (n - mean) ** 2, 0) / scores.length;
    const std = Math.sqrt(variance);
    if (std > 0 && r.score > mean + std * 3 && r.score >= 500) {
      flagged.add(r.id);
    }
  }
  return flagged;
}

export function computeGameAnalytics(state: State, flaggedIds?: Set<string>): GameStatRow[] {
  const flagged = flaggedIds ?? flagOutlierResultIds(state.results);
  const platformGames = state.platform?.games;
  return games.map(g => {
    const runs = state.results.filter(r => r.game === g.id);
    const pStats = platformGames?.[g.id];
    const plays = pStats?.plays ?? runs.length;
    const wins = pStats?.wins ?? runs.filter(r => r.won).length;
    const uniquePlayers = pStats?.players ?? new Set(runs.map(r => r.player)).size;
    const best = pStats?.best ?? runs.reduce((m, r) => Math.max(m, r.score), 0);
    const avgScore = runs.length
      ? Math.round(runs.reduce((sum, r) => sum + r.score, 0) / runs.length)
      : 0;
    const winRate = plays > 0 ? Math.round((wins / plays) * 100) : 0;
    const flaggedCount = runs.filter(r => flagged.has(r.id)).length;
    return {
      id: g.id,
      name: g.name,
      plays,
      wins,
      winRate,
      players: uniquePlayers,
      best,
      avgScore,
      flaggedCount,
      disabled: state.admin.disabled.includes(g.id),
    };
  });
}

export function buildDailySessionBuckets(
  results: readonly Result[],
  days = 14,
  now = new Date(),
): DailyBucket[] {
  const counts = new Map<string, number>();
  for (const r of results) {
    const day = r.date.slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const buckets: DailyBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    const label = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    buckets.push({date: key, label, count: counts.get(key) ?? 0});
  }
  return buckets;
}

export type PlayerRoleFilter = 'all' | 'admin' | 'player';
export type PlayerSort = 'xp' | 'badges' | 'name' | 'sessions';

export function filterAndSortPlayers(
  players: readonly Player[],
  admins: readonly string[],
  results: readonly Result[],
  options: {query: string; role: PlayerRoleFilter; sort: PlayerSort},
): Player[] {
  const q = options.query.trim().toLowerCase();
  const adminSet = new Set(admins);
  const sessionCounts = new Map<string, number>();
  for (const r of results) {
    sessionCounts.set(r.player, (sessionCounts.get(r.player) ?? 0) + 1);
  }
  return players
    .filter(p => {
      if (q && !p.name.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q)) return false;
      const isAdmin = adminSet.has(p.id);
      if (options.role === 'admin' && !isAdmin) return false;
      if (options.role === 'player' && isAdmin) return false;
      return true;
    })
    .sort((a, b) => {
      if (options.sort === 'name') return a.name.localeCompare(b.name);
      if (options.sort === 'badges') return b.unlocked.length - a.unlocked.length || b.xp - a.xp;
      if (options.sort === 'sessions') {
        return (sessionCounts.get(b.id) ?? 0) - (sessionCounts.get(a.id) ?? 0) || b.xp - a.xp;
      }
      return b.xp - a.xp || a.name.localeCompare(b.name);
    });
}

export type ResultSort = 'newest' | 'oldest' | 'highest' | 'lowest';

export function filterAndSortResults(
  results: readonly Result[],
  players: readonly Player[],
  flaggedIds: Set<string>,
  options: {game: string; query: string; flaggedOnly: boolean; sort: ResultSort},
): Result[] {
  const q = options.query.trim().toLowerCase();
  const nameMap = new Map(players.map(p => [p.id, p.name.toLowerCase()]));
  return results
    .filter(r => {
      if (options.game !== 'all' && r.game !== options.game) return false;
      if (options.flaggedOnly && !flaggedIds.has(r.id)) return false;
      if (q) {
        const playerName = nameMap.get(r.player) ?? 'guest';
        if (!playerName.includes(q) && !r.game.includes(q) && !r.id.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (options.sort === 'oldest') return a.date.localeCompare(b.date);
      if (options.sort === 'highest') return b.score - a.score;
      if (options.sort === 'lowest') return a.score - b.score;
      return b.date.localeCompare(a.date);
    });
}

export type LogCategory = 'all' | 'roles' | 'config' | 'scores' | 'players';

export function categorizeLog(entry: string): Exclude<LogCategory, 'all'> | 'other' {
  const lower = entry.toLowerCase();
  if (/admin|role|permission|grant|revoke/.test(lower)) return 'roles';
  if (/config|setting|announcement|maintenance|challenge|brand|accent|reward|tagline|description|enable|disable/.test(lower)) {
    return 'config';
  }
  if (/score|result|leaderboard|reset daily|daily/.test(lower)) return 'scores';
  if (/player|profile|delete|reset/.test(lower)) return 'players';
  return 'other';
}

export function filterLogs(
  logs: readonly string[],
  query: string,
  category: LogCategory,
): string[] {
  const q = query.trim().toLowerCase();
  return logs.filter(entry => {
    if (category !== 'all' && categorizeLog(entry) !== category) return false;
    if (q && !entry.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: `${mimeType};charset=utf-8`});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
