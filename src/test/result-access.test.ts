import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

describe('Direct game result access policy', () => {
  const migration = readFileSync('drizzle/migrations/0000_create_verse_backend.sql', 'utf8');

  it('limits direct reads to the owning player or an administrator', () => {
    expect(migration).toMatch(/ALTER POLICY results_select_visible ON public\.game_results TO authenticated/i);
    expect(migration).toMatch(/player_id\s*=\s*\(select auth\.uid\(\)\)/i);
    expect(migration).toMatch(/OR\s*\(select public\.has_role\(\(select auth\.uid\(\)\),\s*'admin'::public\.app_role\)\)/i);
  });
});
