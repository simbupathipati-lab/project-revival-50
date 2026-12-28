# AKHIL VERSE — Supabase migration status
- [x] Pages, six games, look and artwork brought over; images stored as optimized WebP in `public/artwork`.
- [x] Environment and Supabase project config switched to standalone Supabase (`xlumwxrqysinpdnsxdvg`).
- [x] Full admin control room tools and layered security hardening added.
- [x] Standalone idempotent SQL setup script prepared at `docs/supabase-setup.sql` (includes missing `verse_public_leaderboard`, `verse_public_profile`, `verse_profile_customize`, and `featured_achievements`).
- [ ] Owner runs `docs/supabase-setup.sql` in **Supabase Dashboard → SQL Editor**.
- [ ] Owner sets `SUPABASE_URL`, `SUPABASE_PROJECT_ID`, `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Environment Variables.
- [ ] Owner enables Email + desired OAuth providers in **Supabase → Authentication → Providers** and adds `/auth/callback` redirect URLs.
- [ ] Owner verifies email sign-up/OAuth and opens `/admin` with the owner email.
- [ ] Optional: export/import existing players and scores from the previous backend.
