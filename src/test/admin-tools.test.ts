import {describe, expect, it} from 'vitest';
import {
  buildDailySessionBuckets,
  categorizeLog,
  checkAdminRateLimit,
  computeGameAnalytics,
  escapeCsvCell,
  filterAndSortPlayers,
  filterAndSortResults,
  filterLogs,
  flagOutlierResultIds,
  hexContrastRatio,
  isAdminAction,
  toCsv,
  validateSelfActionGuard,
} from '@/lib/verse/admin-tools';
import {initial, type Player, type Result, type State} from '@/lib/verse/cloud';

const makePlayer = (id: string, name: string, xp: number, unlocked: string[] = []): Player => ({
  id,
  name,
  avatar: '🎮',
  xp,
  unlocked,
  featuredAchievements: [],
});

const makeResult = (
  id: string,
  game: Result['game'],
  player: string,
  score: number,
  date: string,
  won = true,
): Result => ({id, game, player, score, won, perfect: false, metric: 1, date});

describe('Admin security helpers', () => {
  it('identifies admin actions accurately', () => {
    expect(isAdminAction('admin_config')).toBe(true);
    expect(isAdminAction('set_role')).toBe(true);
    expect(isAdminAction('delete_player')).toBe(true);
    expect(isAdminAction('finish')).toBe(false);
    expect(isAdminAction('settings')).toBe(false);
  });

  it('blocks self-deletion, self-reset, and self-demotion', () => {
    const selfId = '11111111-1111-4111-8111-111111111111';
    const otherId = '22222222-2222-4222-8222-222222222222';
    expect(validateSelfActionGuard({action: 'delete_player', payload: {id: selfId}}, selfId)).toContain(
      'delete',
    );
    expect(validateSelfActionGuard({action: 'reset_player', payload: {id: selfId}}, selfId)).toContain(
      'reset',
    );
    expect(
      validateSelfActionGuard({action: 'set_role', payload: {id: selfId, admin: false}}, selfId),
    ).toContain('remove');
    expect(
      validateSelfActionGuard({action: 'set_role', payload: {id: selfId, admin: true}}, selfId),
    ).toBeNull();
    expect(validateSelfActionGuard({action: 'delete_player', payload: {id: otherId}}, selfId)).toBeNull();
  });

  it('enforces stricter sliding-window limits for destructive admin actions', () => {
    const store = new Map<string, number[]>();
    const actor = 'admin-1';
    const base = 1_000_000;
    for (let i = 0; i < 8; i++) {
      expect(checkAdminRateLimit(actor, 'delete_player', base + i * 100, store).allowed).toBe(true);
    }
    const blocked = checkAdminRateLimit(actor, 'delete_player', base + 1_000, store);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    // After the 60s window expires, requests are allowed again.
    expect(checkAdminRateLimit(actor, 'delete_player', base + 61_000, store).allowed).toBe(true);
  });
});

describe('CSV export escaping', () => {
  it('neutralizes formula-injection prefixes and escapes quotes', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('-cmd')).toBe('"\'-cmd"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Nova "Ace"')).toBe('"Nova ""Ace"""');
    expect(toCsv(['Name', 'Score'], [['=cmd', 120]])).toBe('"Name","Score"\r\n"\'=cmd","120"');
  });
});

describe('Admin analytics & moderation helpers', () => {
  it('flags near-cap and statistical outlier scores', () => {
    const results: Result[] = [
      makeResult('r1', 'gravity', 'p1', 100, '2026-12-27T01:00:00Z'),
      makeResult('r2', 'gravity', 'p1', 110, '2026-12-27T02:00:00Z'),
      makeResult('r3', 'gravity', 'p2', 95, '2026-12-27T03:00:00Z'),
      makeResult('r4', 'gravity', 'p2', 105, '2026-12-27T04:00:00Z'),
      makeResult('r5', 'gravity', 'p2', 100, '2026-12-27T05:00:00Z'),
      makeResult('r6', 'gravity', 'p2', 102, '2026-12-27T06:00:00Z'),
      makeResult('r7', 'gravity', 'p2', 98, '2026-12-27T07:00:00Z'),
      makeResult('r8', 'gravity', 'p2', 100, '2026-12-27T08:00:00Z'),
      makeResult('r9', 'gravity', 'p2', 100, '2026-12-27T09:00:00Z'),
      makeResult('r10', 'gravity', 'p2', 100, '2026-12-27T10:00:00Z'),
      makeResult('r11', 'gravity', 'p3', 5000, '2026-12-27T11:00:00Z'),
      makeResult('r-cap', 'color', 'p3', 950_000, '2026-12-27T12:00:00Z'),
    ];
    const flagged = flagOutlierResultIds(results);
    expect(flagged.has('r11')).toBe(true);
    expect(flagged.has('r-cap')).toBe(true);
    expect(flagged.has('r1')).toBe(false);
  });

  it('computes per-game analytics and 14-day buckets', () => {
    const state: State = {
      ...initial,
      results: [
        makeResult('a', 'gravity', 'p1', 200, '2026-12-28T01:00:00Z', true),
        makeResult('b', 'gravity', 'p2', 400, '2026-12-28T02:00:00Z', false),
      ],
    };
    const rows = computeGameAnalytics(state);
    const gravity = rows.find(r => r.id === 'gravity');
    expect(gravity?.plays).toBe(2);
    expect(gravity?.wins).toBe(1);
    expect(gravity?.winRate).toBe(50);
    expect(gravity?.avgScore).toBe(300);
    expect(gravity?.best).toBe(400);

    const buckets = buildDailySessionBuckets(state.results, 14, new Date('2026-12-28T07:00:00Z'));
    expect(buckets).toHaveLength(14);
    expect(buckets.at(-1)?.date).toBe('2026-12-28');
    expect(buckets.at(-1)?.count).toBe(2);
  });

  it('filters and sorts players, results, and logs', () => {
    const players = [
      makePlayer('p1', 'Nova', 900, ['first']),
      makePlayer('p2', 'Astra', 500, ['first', 'score']),
    ];
    const results = [
      makeResult('r1', 'gravity', 'p1', 100, '2026-12-26T00:00:00Z'),
      makeResult('r2', 'color', 'p2', 900_000, '2026-12-27T00:00:00Z'),
    ];
    expect(
      filterAndSortPlayers(players, ['p1'], results, {query: '', role: 'admin', sort: 'xp'}).map(
        p => p.id,
      ),
    ).toEqual(['p1']);
    expect(
      filterAndSortPlayers(players, ['p1'], results, {query: '', role: 'all', sort: 'badges'}).map(
        p => p.id,
      ),
    ).toEqual(['p2', 'p1']);

    const flagged = flagOutlierResultIds(results);
    expect(
      filterAndSortResults(results, players, flagged, {
        game: 'all',
        query: '',
        flaggedOnly: true,
        sort: 'highest',
      }).map(r => r.id),
    ).toEqual(['r2']);

    const logs = [
      'Updated admin role for Nova',
      'Removed score r1',
      'Changed accent color',
      'Deleted player guest2',
    ];
    expect(categorizeLog(logs[0]!)).toBe('roles');
    expect(categorizeLog(logs[1]!)).toBe('scores');
    expect(categorizeLog(logs[2]!)).toBe('config');
    expect(categorizeLog(logs[3]!)).toBe('players');
    expect(filterLogs(logs, 'nova', 'roles')).toHaveLength(1);
  });

  it('computes WCAG hex contrast ratio accurately', () => {
    expect(hexContrastRatio('#ffffff', '#000000')).toBe(21);
    expect(hexContrastRatio('#287BFF', '#04050d')).toBeGreaterThan(4.5);
    expect(hexContrastRatio('invalid', '#04050d')).toBeNull();
  });
});
