import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

describe('Direct profile access policy', () => {
  const migration = readFileSync('drizzle/migrations/0000_create_verse_backend.sql', 'utf8');

  it('limits direct reads to the owner or an administrator', () => {
    expect(migration).toMatch(/ALTER POLICY profiles_select_visible ON public\.profiles TO authenticated/i);
    expect(migration).toMatch(/id\s*=\s*\(select auth\.uid\(\)\)/i);
    expect(migration).toMatch(/OR\s*\(select public\.has_role\(\(select auth\.uid\(\)\),\s*'admin'::public\.app_role\)\)/i);
  });
});
