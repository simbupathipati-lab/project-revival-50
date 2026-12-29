import {describe, expect, it} from 'vitest';
import {
  formatUid,
  getUidRuleChecks,
  matchesPlayerQuery,
  validateCustomUid,
} from '@/lib/verse/uid';

describe('Custom UID validation', () => {
  it('treats blank or null UID as optional (null) so existing players are unaffected', () => {
    expect(validateCustomUid(null)).toEqual({ok: true, uid: null});
    expect(validateCustomUid(undefined)).toEqual({ok: true, uid: null});
    expect(validateCustomUid('')).toEqual({ok: true, uid: null});
    expect(validateCustomUid('   ')).toEqual({ok: true, uid: null});
    expect(validateCustomUid('@')).toEqual({ok: true, uid: null});
  });

  it('accepts valid lowercase handles with optional single dot and single underscore', () => {
    expect(validateCustomUid('nova')).toEqual({ok: true, uid: 'nova'});
    expect(validateCustomUid('@nova')).toEqual({ok: true, uid: 'nova'});
    expect(validateCustomUid('nova.play')).toEqual({ok: true, uid: 'nova.play'});
    expect(validateCustomUid('nova_play')).toEqual({ok: true, uid: 'nova_play'});
    expect(validateCustomUid('nova.play_z')).toEqual({ok: true, uid: 'nova.play_z'});
    expect(validateCustomUid('a_b.c')).toEqual({ok: true, uid: 'a_b.c'});
    expect(validateCustomUid('abc')).toEqual({ok: true, uid: 'abc'});
    expect(validateCustomUid('a'.repeat(20))).toEqual({ok: true, uid: 'a'.repeat(20)});
  });

  it('rejects uppercase letters, digits, spaces, and unsupported symbols', () => {
    expect(validateCustomUid('Akhil').ok).toBe(false);
    expect(validateCustomUid('akhil1').ok).toBe(false);
    expect(validateCustomUid('akhil verse').ok).toBe(false);
    expect(validateCustomUid('akhil-verse').ok).toBe(false);
    expect(validateCustomUid('akhil!').ok).toBe(false);
  });

  it('rejects more than one full stop or more than one underscore', () => {
    expect(validateCustomUid('a.b.c').ok).toBe(false);
    expect(validateCustomUid('a_b_c').ok).toBe(false);
    expect(validateCustomUid('a..b').ok).toBe(false);
    expect(validateCustomUid('a__b').ok).toBe(false);
  });

  it('rejects leading/trailing punctuation and adjacent punctuation', () => {
    expect(validateCustomUid('.akhil').ok).toBe(false);
    expect(validateCustomUid('akhil.').ok).toBe(false);
    expect(validateCustomUid('_akhil').ok).toBe(false);
    expect(validateCustomUid('akhil_').ok).toBe(false);
    expect(validateCustomUid('akhil._v').ok).toBe(false);
    expect(validateCustomUid('akhil_.v').ok).toBe(false);
  });

  it('enforces length bounds and blocks reserved system handles', () => {
    expect(validateCustomUid('ab').ok).toBe(false);
    expect(validateCustomUid('a'.repeat(21)).ok).toBe(false);
    expect(validateCustomUid('admin').ok).toBe(false);
    expect(validateCustomUid('akhilverse').ok).toBe(false);
    expect(validateCustomUid('akhil.verse').ok).toBe(false);
    expect(validateCustomUid('akhil_verse').ok).toBe(false);
    expect(validateCustomUid('support').ok).toBe(false);
  });

  it('reports accurate per-rule checklist states', () => {
    const okChecks = getUidRuleChecks('nova.play_x');
    expect(okChecks.every(c => c.ok)).toBe(true);

    const badChecks = getUidRuleChecks('No..__');
    expect(badChecks.find(c => c.id === 'chars')?.ok).toBe(false);
    expect(badChecks.find(c => c.id === 'dots')?.ok).toBe(false);
    expect(badChecks.find(c => c.id === 'underscores')?.ok).toBe(false);
    expect(badChecks.find(c => c.id === 'edges')?.ok).toBe(false);
  });
});

describe('UID formatting and search helpers', () => {
  it('formats non-empty UIDs with @ prefix and returns null otherwise', () => {
    expect(formatUid('akhil.play')).toBe('@akhil.play');
    expect(formatUid('@akhil_play')).toBe('@akhil_play');
    expect(formatUid(null)).toBeNull();
    expect(formatUid('')).toBeNull();
  });

  it('matches players by name, @uid, uid without @, or UUID', () => {
    const target = {name: 'Nova Pilot', uid: 'nova.play_x', id: '11111111-2222-3333-4444-555555555555'};
    expect(matchesPlayerQuery('nova', target)).toBe(true);
    expect(matchesPlayerQuery('@nova.play', target)).toBe(true);
    expect(matchesPlayerQuery('play_x', target)).toBe(true);
    expect(matchesPlayerQuery('2222-3333', target)).toBe(true);
    expect(matchesPlayerQuery('missing', target)).toBe(false);
  });
});
