import type {GameId} from './data';

export type GameScoreBound = {
  /** Absolute maximum legitimately achievable score in one session. */
  maxScore: number;
  /** Maximum valid metric value (coins, cases, chambers, solved, shadows, waves). */
  maxMetric: number;
  /** Minimum elapsed seconds before a result can be accepted. */
  minSeconds: number;
  /** Base points allowed on top of the time-scaled rate cap. */
  rateBase: number;
  /** Maximum points per elapsed second for rate sanity checks. */
  ratePerSecond: number;
  /** Maximum score allowed when `won` is false (undefined means same cap). */
  maxLossScore?: number;
  /** Minimum score expected when `won` is true. */
  minWinScore?: number;
  /** Maximum metric allowed when `won` is false. */
  maxLossMetric?: number;
};

/**
 * Per-game score bounds derived directly from src/lib/verse/rules.ts and each game engine.
 * Note: browser-played scores remain bounded rather than cheat-proof without server simulation.
 */
export const GAME_SCORE_BOUNDS: Record<GameId, GameScoreBound> = {
  gravity: {
    // Endless runner: 5/s + 25/coin + 50/orb + 100/milestone + 200/perfect level.
    maxScore: 150_000,
    maxMetric: 5_000,
    minSeconds: 3,
    rateBase: 600,
    ratePerSecond: 120,
  },
  detective: {
    // 7 case files: ~800-850 max per solved case (~5,950), buffered to 7,000.
    maxScore: 7_000,
    maxMetric: 7,
    minSeconds: 3,
    rateBase: 900,
    ratePerSecond: 40,
    maxLossMetric: 6,
  },
  time: {
    // 5 chambers: ~625 max per chamber (~3,125), buffered to 5,000.
    maxScore: 5_000,
    maxMetric: 5,
    minSeconds: 3,
    rateBase: 1_500,
    ratePerSecond: 150,
    minWinScore: 200,
  },
  color: {
    // colorScore = 150 + 100 (no undo) + 75 (<= target) + 200 (daily) = 525 exact max.
    maxScore: 525,
    maxMetric: 1,
    minSeconds: 2,
    rateBase: 525,
    ratePerSecond: 0,
    maxLossScore: 0,
    minWinScore: 150,
    maxLossMetric: 0,
  },
  shadow: {
    // Expert: 5 rooms * (4 * (100+25) + 50 secret) + 50 (streak 3) + 100 (streak 5) = 2,900 exact max.
    maxScore: 2_900,
    maxMetric: 20,
    minSeconds: 3,
    rateBase: 600,
    ratePerSecond: 80,
  },
  survivor: {
    // Endless waves: 20-500/enemy + 150/wave + 5/s.
    maxScore: 200_000,
    maxMetric: 200,
    minSeconds: 3,
    rateBase: 1_500,
    ratePerSecond: 300,
  },
};

export const GLOBAL_MAX_SCORE = Math.max(...Object.values(GAME_SCORE_BOUNDS).map(b => b.maxScore));
export const GLOBAL_MAX_METRIC = Math.max(...Object.values(GAME_SCORE_BOUNDS).map(b => b.maxMetric));
export const MAX_SESSION_SECONDS = 14_400; // 4 hours, matching database RPC.

export type FinishResultInput = {
  score: number;
  metric: number;
  won: boolean;
  perfect: boolean;
};

export type ValidationOutcome = {ok: true} | {ok: false; reason: string};

export function validateGameResult(
  game: GameId,
  result: FinishResultInput,
  elapsedSeconds?: number | null,
): ValidationOutcome {
  const b = GAME_SCORE_BOUNDS[game];

  if (!Number.isInteger(result.score) || !Number.isFinite(result.score) || result.score < 0) {
    return {ok: false, reason: 'Score must be a non-negative whole number.'};
  }
  if (!Number.isInteger(result.metric) || !Number.isFinite(result.metric) || result.metric < 0) {
    return {ok: false, reason: 'Session metric must be a non-negative whole number.'};
  }
  if (result.perfect && !result.won) {
    return {ok: false, reason: 'A lost session cannot be marked perfect.'};
  }
  if (result.score > b.maxScore) {
    return {ok: false, reason: `Score exceeds the maximum allowed value for ${game}.`};
  }
  if (result.metric > b.maxMetric) {
    return {ok: false, reason: `Session progress exceeds the maximum allowed value for ${game}.`};
  }
  if (!result.won && b.maxLossScore !== undefined && result.score > b.maxLossScore) {
    return {ok: false, reason: `Unfinished or lost ${game} sessions cannot award that score.`};
  }
  if (!result.won && b.maxLossMetric !== undefined && result.metric > b.maxLossMetric) {
    return {ok: false, reason: `Invalid progress reported for a lost ${game} session.`};
  }
  if (result.won && b.minWinScore !== undefined && result.score < b.minWinScore) {
    return {ok: false, reason: `Winning ${game} score is below the minimum valid value.`};
  }

  if (elapsedSeconds !== undefined && elapsedSeconds !== null) {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < b.minSeconds) {
      return {ok: false, reason: 'Session ended too quickly to be valid.'};
    }
    if (elapsedSeconds > MAX_SESSION_SECONDS) {
      return {ok: false, reason: 'Session duration exceeded the allowed limit.'};
    }
    const timeCap = Math.min(b.maxScore, b.rateBase + elapsedSeconds * b.ratePerSecond);
    if (result.score > timeCap) {
      return {ok: false, reason: 'Score rate is higher than physically possible for that duration.'};
    }
  }

  return {ok: true};
}
