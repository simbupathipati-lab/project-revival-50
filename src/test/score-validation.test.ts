import {describe, expect, it} from 'vitest';
import {
  GAME_SCORE_BOUNDS,
  GLOBAL_MAX_METRIC,
  GLOBAL_MAX_SCORE,
  MAX_SESSION_SECONDS,
  validateGameResult,
} from '@/lib/verse/score-validation';
import {colorScore, shadowPoints} from '@/lib/verse/rules';

describe('server-side score validation', () => {
  it('accepts exact maximum legitimate Color Chaos win and rejects impossible scores', () => {
    const maxColor = colorScore(0, 10, 12, true);
    expect(maxColor).toBe(525);
    expect(
      validateGameResult('color', {score: maxColor, metric: 1, won: true, perfect: true}, 20),
    ).toEqual({ok: true});
    expect(
      validateGameResult('color', {score: 526, metric: 1, won: true, perfect: true}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('color', {score: 150, metric: 0, won: false, perfect: false}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('color', {score: 0, metric: 0, won: false, perfect: false}, 20),
    ).toEqual({ok: true});
    expect(
      validateGameResult('color', {score: 100, metric: 1, won: true, perfect: false}, 20).ok,
    ).toBe(false);
  });

  it('accepts exact maximum Shadow Detective score and rejects values above 2,900', () => {
    // 5 rooms * (4 * 125 + 50 secret) + streak 3 (50) + streak 5 (100) = 2,900
    const maxShadow = 5 * (4 * shadowPoints(true, 1, false) + 50) + 50 + 100;
    expect(maxShadow).toBe(2900);
    expect(
      validateGameResult('shadow', {score: maxShadow, metric: 20, won: true, perfect: true}, 120),
    ).toEqual({ok: true});
    expect(
      validateGameResult('shadow', {score: 2901, metric: 20, won: true, perfect: true}, 120).ok,
    ).toBe(false);
    expect(
      validateGameResult('shadow', {score: 500, metric: 21, won: true, perfect: false}, 60).ok,
    ).toBe(false);
  });

  it('rejects impossible score rates and invalid durations', () => {
    expect(
      validateGameResult('gravity', {score: 50_000, metric: 50, won: false, perfect: false}, 5).ok,
    ).toBe(false);
    expect(
      validateGameResult('gravity', {score: 1_000, metric: 10, won: false, perfect: false}, 1).ok,
    ).toBe(false);
    expect(
      validateGameResult(
        'survivor',
        {score: 500, metric: 1, won: false, perfect: false},
        MAX_SESSION_SECONDS + 10,
      ).ok,
    ).toBe(false);
    expect(
      validateGameResult('gravity', {score: 2_500, metric: 25, won: false, perfect: false}, 40),
    ).toEqual({ok: true});
  });

  it('rejects non-integers, negative scores, oversized metrics, and perfect losses', () => {
    expect(
      validateGameResult('time', {score: -10, metric: 1, won: false, perfect: false}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('time', {score: 250.5, metric: 1, won: true, perfect: false}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('time', {score: 500, metric: 6, won: true, perfect: false}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('detective', {score: 500, metric: 1, won: false, perfect: true}, 20).ok,
    ).toBe(false);
    expect(
      validateGameResult('detective', {score: 7001, metric: 7, won: true, perfect: true}, 600).ok,
    ).toBe(false);
  });

  it('derives global ceilings directly from per-game bounds', () => {
    expect(GLOBAL_MAX_SCORE).toBe(GAME_SCORE_BOUNDS.survivor.maxScore);
    expect(GLOBAL_MAX_METRIC).toBe(GAME_SCORE_BOUNDS.gravity.maxMetric);
  });
});
