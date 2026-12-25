import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';

describe('Direct site settings access policy', () => {
  const migration = readFileSync('drizzle/migrations/0000_create_verse_backend.sql', 'utf8');

  it('limits direct reads to administrators and drops signed-out access', () => {
    expect(migration).toMatch(/ALTER POLICY configuration_select_public ON public\.site_configuration TO authenticated/i);
    expect(migration).toMatch(/USING\s*\(\(select public\.has_role\(\(select auth\.uid\(\)\),\s*'admin'::public\.app_role\)\)\)/i);
  });
});
