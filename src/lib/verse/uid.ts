export const UID_MIN_LENGTH = 3;
export const UID_MAX_LENGTH = 20;

const RESERVED_UIDS = new Set([
  'admin',
  'administrator',
  'owner',
  'moderator',
  'mod',
  'system',
  'support',
  'official',
  'akhilverse',
  'akhil.verse',
  'akhil_verse',
  'null',
  'undefined',
  'guest',
  'root',
  'staff',
]);

export type UidValidationResult =
  | {ok: true; uid: string | null}
  | {ok: false; reason: string};

export type UidRuleCheck = {
  id: string;
  label: string;
  ok: boolean;
};

/** Strips leading whitespace and optional leading '@' without altering case so invalid uppercase is caught explicitly. */
export function normalizeUidInput(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

export function countChar(value: string, char: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === char) count++;
  }
  return count;
}

/**
 * Evaluates every custom UID rule individually for live UI feedback.
 * Rules:
 * - Lowercase letters (a-z) only
 * - Optional: at most one full stop (.) and at most one underscore (_)
 * - Must start and end with a lowercase letter (a-z), no adjacent ._ or _.
 * - Length 3–20 characters
 * - Cannot match reserved system handles
 */
export function getUidRuleChecks(raw: string): UidRuleCheck[] {
  const uid = normalizeUidInput(raw);
  const dots = countChar(uid, '.');
  const underscores = countChar(uid, '_');
  const onlyAllowedChars = /^[a-z._]+$/.test(uid);
  const edgesOk = /^[a-z].*[a-z]$/.test(uid) && !uid.includes('._') && !uid.includes('_.');
  return [
    {
      id: 'length',
      label: `${UID_MIN_LENGTH}–${UID_MAX_LENGTH} characters`,
      ok: uid.length >= UID_MIN_LENGTH && uid.length <= UID_MAX_LENGTH,
    },
    {
      id: 'chars',
      label: 'Lowercase letters (a–z) only',
      ok: uid.length > 0 && onlyAllowedChars,
    },
    {
      id: 'dots',
      label: 'At most one full stop (.)',
      ok: dots <= 1,
    },
    {
      id: 'underscores',
      label: 'At most one underscore (_)',
      ok: underscores <= 1,
    },
    {
      id: 'edges',
      label: 'Starts & ends with a letter',
      ok: uid.length >= 2 && edgesOk,
    },
  ];
}

/**
 * Validates an optional custom UID. Blank input returns `{ ok: true, uid: null }`
 * so existing players without a UID are never blocked or forced to pick one.
 */
export function validateCustomUid(raw: string | null | undefined): UidValidationResult {
  if (raw === null || raw === undefined) return {ok: true, uid: null};
  const uid = normalizeUidInput(raw);
  if (!uid) return {ok: true, uid: null};

  if (uid.length < UID_MIN_LENGTH || uid.length > UID_MAX_LENGTH) {
    return {
      ok: false,
      reason: `UID must be between ${UID_MIN_LENGTH} and ${UID_MAX_LENGTH} characters.`,
    };
  }
  if (!/^[a-z._]+$/.test(uid)) {
    return {
      ok: false,
      reason: 'UID can only use lowercase letters (a–z), one full stop (.), and one underscore (_).',
    };
  }
  if (countChar(uid, '.') > 1) {
    return {ok: false, reason: 'UID can contain at most one full stop (.).'};
  }
  if (countChar(uid, '_') > 1) {
    return {ok: false, reason: 'UID can contain at most one underscore (_).'};
  }
  if (!/^[a-z]/.test(uid) || !/[a-z]$/.test(uid)) {
    return {ok: false, reason: 'UID must start and end with a lowercase letter (a–z).'};
  }
  if (uid.includes('._') || uid.includes('_.')) {
    return {ok: false, reason: 'Full stop (.) and underscore (_) cannot be next to each other.'};
  }
  if (RESERVED_UIDS.has(uid)) {
    return {ok: false, reason: 'That UID is reserved. Please choose another one.'};
  }
  return {ok: true, uid};
}

export function formatUid(uid: string | null | undefined): string | null {
  const cleaned = uid ? normalizeUidInput(uid) : '';
  return cleaned ? `@${cleaned}` : null;
}

/** Case-insensitive search across player name, custom @uid, and optional UUID. */
export function matchesPlayerQuery(
  query: string,
  player: {name: string; uid?: string | null | undefined; id?: string | undefined},
): boolean {
  const raw = query.trim().toLowerCase();
  if (!raw) return true;
  const withoutAt = raw.replace(/^@+/, '');
  if (player.name.toLowerCase().includes(raw) || (withoutAt && player.name.toLowerCase().includes(withoutAt))) {
    return true;
  }
  if (player.uid && withoutAt && player.uid.toLowerCase().includes(withoutAt)) {
    return true;
  }
  if (player.id && player.id.toLowerCase().includes(raw)) {
    return true;
  }
  return false;
}
