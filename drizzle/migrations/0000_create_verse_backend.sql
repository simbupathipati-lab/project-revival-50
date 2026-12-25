/*
# Create the Hariniverse Play backend

1. New tables
- `user_roles`: authenticated user roles used by the administration area.
- `profiles`: player identity, XP, avatar, and unlocked achievement identifiers.
- `player_settings`: private per-player preferences.
- `site_configuration`: the shared brand, game, reward, and challenge configuration.
- `game_runs`: server-created game sessions used to validate submitted results.
- `game_results`: completed game scores and achievement inputs.
- `daily_progress`: per-player progress and one-time claim state for daily challenges.
- `activity_logs`: administrator-visible activity history.

2. Database behavior
- New players are created automatically after authentication through `ensure_player`.
- XP, achievement unlocks, daily progress, and score validation are calculated in `verse_action`.
- `verse_snapshot` returns the exact state shape expected by the imported frontend.
- The confirmed owner email is granted administrator access on first authenticated load.

3. Security
- Row-level security is enabled on every table.
- Direct table access is denied to browser roles; the frontend uses the existing controlled RPC functions.
- RPC execute permissions are limited to the roles that need them.
- Security-definer functions use a fixed `public` search path and derive the acting user from `auth.uid()`.
- XP, achievement data, roles, session ownership, and audit fields cannot be changed through direct client writes.

4. Important notes
- This migration is additive and safe to re-run on an empty or partially initialized database.
- Achievements are represented by identifiers in `profiles.unlocked`, matching the existing frontend data model; no unused standalone achievements table is introduced.
- Daily challenge definitions remain in `site_configuration.config.challenges`, while player progress is stored in `daily_progress`.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'app_role'
  ) THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'user');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT '🎮',
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  unlocked text[] NOT NULL DEFAULT '{}'
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_name_idx ON public.profiles (lower(name));

CREATE TABLE IF NOT EXISTS public.player_settings (
  player_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.site_configuration (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  config jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.game_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game IN ('gravity', 'detective', 'time', 'color', 'shadow', 'survivor')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS game_runs_player_idx ON public.game_runs (player_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.game_results (
  id uuid PRIMARY KEY REFERENCES public.game_runs(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game IN ('gravity', 'detective', 'time', 'color', 'shadow', 'survivor')),
  score integer NOT NULL CHECK (score >= 0),
  won boolean NOT NULL,
  perfect boolean NOT NULL,
  metric integer NOT NULL CHECK (metric >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS results_player_idx ON public.game_results (player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS results_rank_idx ON public.game_results (game, score DESC, id);

CREATE TABLE IF NOT EXISTS public.daily_progress (
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game IN ('gravity', 'detective', 'time', 'color', 'shadow', 'survivor')),
  day date NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  claimed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (player_id, game, day)
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.site_configuration (config)
VALUES ('{"brand":"AKHIL VERSE","tagline":"ENTER THE GAME. OWN THE UNIVERSE.","announcement":"Welcome to the Verse. Six worlds. Endless possibilities. Your next adventure starts here.","disabled":[],"descriptions":{},"reward":50,"maintenance":false,"accent":"#287BFF","badgeReward":50,"challenges":{}}'::jsonb)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_configuration ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_roles, public.profiles, public.player_settings, public.site_configuration, public.game_runs, public.game_results, public.daily_progress, public.activity_logs FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

DROP POLICY IF EXISTS roles_select_own ON public.user_roles;
CREATE POLICY roles_select_own ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS roles_insert_denied ON public.user_roles;
CREATE POLICY roles_insert_denied ON public.user_roles FOR INSERT TO authenticated WITH CHECK (false);
DROP POLICY IF EXISTS roles_update_denied ON public.user_roles;
CREATE POLICY roles_update_denied ON public.user_roles FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS roles_delete_denied ON public.user_roles;
CREATE POLICY roles_delete_denied ON public.user_roles FOR DELETE TO authenticated USING (false);

DROP POLICY IF EXISTS profiles_select_visible ON public.profiles;
CREATE POLICY profiles_select_visible ON public.profiles FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS profiles_delete_own ON public.profiles;
CREATE POLICY profiles_delete_own ON public.profiles FOR DELETE TO authenticated USING (id = auth.uid());

DROP POLICY IF EXISTS settings_select_own ON public.player_settings;
CREATE POLICY settings_select_own ON public.player_settings FOR SELECT TO authenticated USING (player_id = auth.uid());
DROP POLICY IF EXISTS settings_insert_own ON public.player_settings;
CREATE POLICY settings_insert_own ON public.player_settings FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS settings_update_own ON public.player_settings;
CREATE POLICY settings_update_own ON public.player_settings FOR UPDATE TO authenticated USING (player_id = auth.uid()) WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS settings_delete_own ON public.player_settings;
CREATE POLICY settings_delete_own ON public.player_settings FOR DELETE TO authenticated USING (player_id = auth.uid());

DROP POLICY IF EXISTS configuration_select_public ON public.site_configuration;
CREATE POLICY configuration_select_public ON public.site_configuration FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS configuration_insert_denied ON public.site_configuration;
CREATE POLICY configuration_insert_denied ON public.site_configuration FOR INSERT TO authenticated WITH CHECK (false);
DROP POLICY IF EXISTS configuration_update_denied ON public.site_configuration;
CREATE POLICY configuration_update_denied ON public.site_configuration FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS configuration_delete_denied ON public.site_configuration;
CREATE POLICY configuration_delete_denied ON public.site_configuration FOR DELETE TO authenticated USING (false);

DROP POLICY IF EXISTS runs_select_own ON public.game_runs;
CREATE POLICY runs_select_own ON public.game_runs FOR SELECT TO authenticated USING (player_id = auth.uid());
DROP POLICY IF EXISTS runs_insert_own ON public.game_runs;
CREATE POLICY runs_insert_own ON public.game_runs FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS runs_update_own ON public.game_runs;
CREATE POLICY runs_update_own ON public.game_runs FOR UPDATE TO authenticated USING (player_id = auth.uid()) WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS runs_delete_own ON public.game_runs;
CREATE POLICY runs_delete_own ON public.game_runs FOR DELETE TO authenticated USING (player_id = auth.uid());

DROP POLICY IF EXISTS results_select_visible ON public.game_results;
CREATE POLICY results_select_visible ON public.game_results FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS results_insert_own ON public.game_results;
CREATE POLICY results_insert_own ON public.game_results FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS results_update_own ON public.game_results;
CREATE POLICY results_update_own ON public.game_results FOR UPDATE TO authenticated USING (player_id = auth.uid()) WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS results_delete_own ON public.game_results;
CREATE POLICY results_delete_own ON public.game_results FOR DELETE TO authenticated USING (player_id = auth.uid());

DROP POLICY IF EXISTS daily_select_own ON public.daily_progress;
CREATE POLICY daily_select_own ON public.daily_progress FOR SELECT TO authenticated USING (player_id = auth.uid());
DROP POLICY IF EXISTS daily_insert_own ON public.daily_progress;
CREATE POLICY daily_insert_own ON public.daily_progress FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS daily_update_own ON public.daily_progress;
CREATE POLICY daily_update_own ON public.daily_progress FOR UPDATE TO authenticated USING (player_id = auth.uid()) WITH CHECK (player_id = auth.uid());
DROP POLICY IF EXISTS daily_delete_own ON public.daily_progress;
CREATE POLICY daily_delete_own ON public.daily_progress FOR DELETE TO authenticated USING (player_id = auth.uid());

DROP POLICY IF EXISTS activity_select_admin ON public.activity_logs;
CREATE POLICY activity_select_admin ON public.activity_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS activity_insert_admin ON public.activity_logs;
CREATE POLICY activity_insert_admin ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS activity_update_admin ON public.activity_logs;
CREATE POLICY activity_update_admin ON public.activity_logs FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS activity_delete_admin ON public.activity_logs;
CREATE POLICY activity_delete_admin ON public.activity_logs FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.ensure_player()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  INSERT INTO public.profiles (id, name)
  VALUES (auth.uid(), 'Player-' || replace(auth.uid()::text, '-', ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.player_settings (player_id)
  VALUES (auth.uid())
  ON CONFLICT (player_id) DO NOTHING;

  IF EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
      AND lower(coalesce(email, '')) = 'akhilchowdarypathipati@gmail.com'
      AND email_confirmed_at IS NOT NULL
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (auth.uid(), 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.verse_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u uuid := auth.uid();
  a boolean := false;
  output jsonb;
BEGIN
  IF u IS NOT NULL THEN
    PERFORM public.ensure_player();
    a := public.has_role(u, 'admin');
  END IF;

  SELECT jsonb_build_object(
    'admin', config,
    'session', u,
    'isAdmin', a,
    'players', CASE
      WHEN u IS NULL THEN '[]'::jsonb
      ELSE coalesce((
        SELECT jsonb_agg(to_jsonb(p))
        FROM public.profiles p
        WHERE p.id = u OR p.id IN (SELECT player_id FROM public.game_results)
      ), '[]'::jsonb)
    END,
    'settings', coalesce((SELECT preferences FROM public.player_settings WHERE player_id = u), '{}'::jsonb),
    'results', CASE
      WHEN u IS NULL THEN '[]'::jsonb
      ELSE coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', r.id,
          'player', r.player_id,
          'game', r.game,
          'score', r.score,
          'won', r.won,
          'perfect', r.perfect,
          'metric', r.metric,
          'date', r.created_at
        ))
        FROM (
          SELECT *
          FROM public.game_results
          WHERE id IN (
            SELECT id FROM (
              SELECT DISTINCT ON (player_id, game) id
              FROM public.game_results
              ORDER BY player_id, game, score DESC, created_at DESC
            ) best
          ) OR player_id = u
          ORDER BY created_at DESC
          LIMIT 1000
        ) r
      ), '[]'::jsonb)
    END,
    'daily', coalesce((
      SELECT jsonb_object_agg(
        player_id::text || ':' || game,
        jsonb_build_object('date', day, 'progress', progress, 'claimed', claimed)
      )
      FROM public.daily_progress
      WHERE player_id = u AND day = current_date
    ), '{}'::jsonb),
    'logs', CASE
      WHEN a THEN coalesce((
        SELECT jsonb_agg(description)
        FROM (
          SELECT description
          FROM public.activity_logs
          ORDER BY created_at DESC, id DESC
          LIMIT 100
        ) recent_logs
      ), '[]'::jsonb)
      ELSE '[]'::jsonb
    END
  )
  INTO output
  FROM public.site_configuration
  WHERE id = true;

  RETURN output;
END
$$;

CREATE OR REPLACE FUNCTION public.verse_action(action text, payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u uuid := auth.uid();
  c jsonb;
  p public.profiles;
  r public.game_runs;
  rid uuid;
  g text;
  sc integer;
  met integer;
  w boolean;
  perf boolean;
  elapsed numeric;
  target integer;
  bonus integer := 0;
  earned text[];
  dp public.daily_progress;
  amount integer;
  v text;
BEGIN
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  PERFORM public.ensure_player();
  SELECT config INTO c FROM public.site_configuration WHERE id = true;

  IF action = 'profile' THEN
    v := trim(payload ->> 'name');
    IF length(v) < 3 OR length(v) > 24 OR length(payload ->> 'avatar') > 16 THEN
      RAISE EXCEPTION 'Use a player name between 3 and 24 characters';
    END IF;
    UPDATE public.profiles SET name = v, avatar = payload ->> 'avatar' WHERE id = u;

  ELSIF action = 'settings' THEN
    UPDATE public.player_settings SET preferences = payload WHERE player_id = u;

  ELSIF action = 'start' THEN
    g := payload ->> 'game';
    IF g IS NULL OR g NOT IN ('gravity', 'detective', 'time', 'color', 'shadow', 'survivor') THEN
      RAISE EXCEPTION 'Invalid game';
    END IF;
    IF coalesce((c ->> 'maintenance')::boolean, false) OR (c -> 'disabled') ? g THEN
      RAISE EXCEPTION 'Game unavailable';
    END IF;
    INSERT INTO public.game_runs (player_id, game) VALUES (u, g) RETURNING id INTO rid;
    RETURN jsonb_build_object('runId', rid);

  ELSIF action = 'finish' THEN
    rid := (payload ->> 'runId')::uuid;
    SELECT * INTO r FROM public.game_runs WHERE id = rid AND player_id = u FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Session not found';
    END IF;
    IF r.finished THEN
      RETURN public.verse_snapshot();
    END IF;

    elapsed := extract(epoch FROM now() - r.started_at);
    IF elapsed < 3 OR elapsed > 14400 THEN
      RAISE EXCEPTION 'Session duration is invalid';
    END IF;

    sc := (payload ->> 'score')::integer;
    met := (payload ->> 'metric')::integer;
    w := (payload ->> 'won')::boolean;
    perf := (payload ->> 'perfect')::boolean;
    IF sc < 0 OR sc > least(1000000, 1000 + elapsed * 1000) OR met < 0 OR met > 10000 THEN
      RAISE EXCEPTION 'Invalid session result';
    END IF;

    g := r.game;
    SELECT * INTO p FROM public.profiles WHERE id = u FOR UPDATE;
    INSERT INTO public.game_results (id, player_id, game, score, won, perfect, metric)
    VALUES (rid, u, g, sc, w, perf, met);
    UPDATE public.game_runs SET finished = true WHERE id = rid;

    target := coalesce((c -> 'challenges' -> g ->> 'target')::integer,
      CASE g WHEN 'gravity' THEN 10 WHEN 'survivor' THEN 3 WHEN 'shadow' THEN 5 ELSE 1 END);
    amount := CASE WHEN g IN ('gravity', 'survivor', 'shadow', 'time') THEN met WHEN w THEN greatest(1, met) ELSE 0 END;
    INSERT INTO public.daily_progress (player_id, game, day) VALUES (u, g, current_date) ON CONFLICT DO NOTHING;
    SELECT * INTO dp FROM public.daily_progress WHERE player_id = u AND game = g AND day = current_date FOR UPDATE;
    dp.progress := dp.progress + amount;
    IF dp.progress >= target AND NOT dp.claimed THEN
      bonus := coalesce((c -> 'challenges' -> g ->> 'reward')::integer, 150);
      dp.claimed := true;
    END IF;
    UPDATE public.daily_progress SET progress = dp.progress, claimed = dp.claimed WHERE player_id = u AND game = g AND day = current_date;

    earned := CASE WHEN w THEN ARRAY['first', g] ELSE ARRAY[]::text[] END;
    IF sc >= 1000 THEN earned := earned || ARRAY['score']; END IF;
    IF w AND perf THEN earned := earned || ARRAY['perfect']; END IF;
    IF dp.progress >= target THEN earned := earned || ARRAY['daily']; END IF;
    bonus := bonus + (SELECT count(DISTINCT x)::integer FROM unnest(earned) x WHERE NOT x = ANY(p.unlocked)) * coalesce((c ->> 'badgeReward')::integer, 50);
    UPDATE public.profiles
    SET xp = xp + coalesce((c ->> 'reward')::integer, 50) + sc / 10 + bonus,
        unlocked = ARRAY(SELECT DISTINCT x FROM unnest(p.unlocked || earned) x)
    WHERE id = u;
    INSERT INTO public.activity_logs (actor_id, description) VALUES (u, p.name || ' finished ' || g || ': ' || sc);

  ELSIF action IN ('admin_config', 'delete_player', 'delete_result', 'reset_daily') THEN
    IF NOT public.has_role(u, 'admin') THEN
      RAISE EXCEPTION 'Administrator access required';
    END IF;
    IF action = 'admin_config' THEN
      UPDATE public.site_configuration SET config = c || payload WHERE id = true;
    ELSIF action = 'delete_player' THEN
      IF (payload ->> 'id')::uuid = u THEN
        RAISE EXCEPTION 'Cannot delete your own profile';
      END IF;
      DELETE FROM public.profiles WHERE id = (payload ->> 'id')::uuid;
    ELSIF action = 'delete_result' THEN
      DELETE FROM public.game_results WHERE id = (payload ->> 'id')::uuid;
    ELSE
      UPDATE public.daily_progress SET progress = 0, claimed = false WHERE day = current_date;
    END IF;
    INSERT INTO public.activity_logs (actor_id, description) VALUES (u, 'Administrator action: ' || action);

  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;

  RETURN public.verse_snapshot();
END
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE ALL ON FUNCTION public.ensure_player() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_player() TO authenticated;
REVOKE ALL ON FUNCTION public.verse_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_snapshot() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.verse_action(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_action(text, jsonb) TO authenticated;


REVOKE ALL ON FUNCTION public.ensure_player() FROM PUBLIC, anon, authenticated;

ALTER POLICY profiles_select_visible ON public.profiles TO authenticated USING (id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY results_select_visible ON public.game_results TO authenticated
USING (player_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY configuration_select_public ON public.site_configuration TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
ALTER POLICY configuration_select_public ON public.site_configuration RENAME TO configuration_select_admin;

CREATE OR REPLACE FUNCTION public.ensure_player()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  hex text;
  given text;
  candidate text;
BEGIN
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = u) THEN
    hex := replace(u::text, '-', '');
    SELECT trim(coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', ''))
      INTO given FROM auth.users WHERE id = u;
    given := left(regexp_replace(coalesce(given, ''), '[^[:alnum:] _.-]', '', 'g'), 24);
    FOREACH candidate IN ARRAY ARRAY[given, 'Player-' || left(hex, 8), 'Player-' || left(hex, 16)] LOOP
      CONTINUE WHEN length(trim(candidate)) < 3;
      BEGIN
        INSERT INTO public.profiles (id, name) VALUES (u, trim(candidate)) ON CONFLICT (id) DO NOTHING;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        NULL;
      END;
    END LOOP;
  END IF;

  INSERT INTO public.player_settings (player_id)
  VALUES (u)
  ON CONFLICT (player_id) DO NOTHING;

  IF EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = u
      AND lower(coalesce(email, '')) = 'akhilchowdarypathipati@gmail.com'
      AND email_confirmed_at IS NOT NULL
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (u, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END
$function$;

UPDATE public.profiles p
SET name = 'Player-' || left(replace(p.id::text, '-', ''), 8)
WHERE p.name = 'Player-' || replace(p.id::text, '-', '')
  AND NOT EXISTS (SELECT 1 FROM public.profiles o WHERE lower(o.name) = lower('Player-' || left(replace(p.id::text, '-', ''), 8)));

CREATE OR REPLACE FUNCTION public.verse_action(action text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  c jsonb;
  p public.profiles;
  r public.game_runs;
  rid uuid;
  tid uuid;
  g text;
  sc integer;
  met integer;
  w boolean;
  perf boolean;
  elapsed numeric;
  cap numeric;
  target integer;
  bonus integer := 0;
  streak integer := 0;
  first_today boolean;
  earned text[];
  dp public.daily_progress;
  amount integer;
  v text;
BEGIN
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  PERFORM public.ensure_player();
  SELECT config INTO c FROM public.site_configuration WHERE id = true;

  IF action = 'profile' THEN
    v := trim(payload ->> 'name');
    IF length(v) < 3 OR length(v) > 24 OR length(payload ->> 'avatar') > 16 THEN
      RAISE EXCEPTION 'Use a player name between 3 and 24 characters';
    END IF;
    UPDATE public.profiles SET name = v, avatar = payload ->> 'avatar' WHERE id = u;

  ELSIF action = 'settings' THEN
    UPDATE public.player_settings SET preferences = payload WHERE player_id = u;

  ELSIF action = 'start' THEN
    g := payload ->> 'game';
    IF g IS NULL OR g NOT IN ('gravity', 'detective', 'time', 'color', 'shadow', 'survivor') THEN
      RAISE EXCEPTION 'Invalid game';
    END IF;
    IF coalesce((c ->> 'maintenance')::boolean, false) OR (c -> 'disabled') ? g THEN
      RAISE EXCEPTION 'Game unavailable';
    END IF;
    INSERT INTO public.game_runs (player_id, game) VALUES (u, g) RETURNING id INTO rid;
    RETURN jsonb_build_object('runId', rid);

  ELSIF action = 'finish' THEN
    rid := (payload ->> 'runId')::uuid;
    SELECT * INTO r FROM public.game_runs WHERE id = rid AND player_id = u FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Session not found';
    END IF;
    IF r.finished THEN
      RETURN public.verse_snapshot();
    END IF;

    elapsed := extract(epoch FROM now() - r.started_at);
    IF elapsed < 3 OR elapsed > 14400 THEN
      RAISE EXCEPTION 'Session duration is invalid';
    END IF;

    g := r.game;
    sc := (payload ->> 'score')::integer;
    met := (payload ->> 'metric')::integer;
    w := (payload ->> 'won')::boolean;
    perf := (payload ->> 'perfect')::boolean;
    -- The most a session of this length can honestly score in each game.
    cap := CASE g
      WHEN 'gravity' THEN 600 + elapsed * 120
      WHEN 'survivor' THEN 1500 + elapsed * 300
      WHEN 'time' THEN least(6000, 1500 + elapsed * 150)
      WHEN 'color' THEN 600
      WHEN 'detective' THEN least(8000, 900 + elapsed * 40)
      ELSE 600 + elapsed * 80
    END;
    IF sc < 0 OR sc > least(1000000, cap) OR met < 0 OR met > 10000 THEN
      RAISE EXCEPTION 'Invalid session result';
    END IF;

    SELECT * INTO p FROM public.profiles WHERE id = u FOR UPDATE;
    first_today := NOT EXISTS (SELECT 1 FROM public.game_results WHERE player_id = u AND created_at >= current_date);
    INSERT INTO public.game_results (id, player_id, game, score, won, perfect, metric)
    VALUES (rid, u, g, sc, w, perf, met);
    UPDATE public.game_runs SET finished = true WHERE id = rid;

    target := coalesce((c -> 'challenges' -> g ->> 'target')::integer,
      CASE g WHEN 'gravity' THEN 10 WHEN 'survivor' THEN 3 WHEN 'shadow' THEN 5 ELSE 1 END);
    amount := CASE WHEN g IN ('gravity', 'survivor', 'shadow', 'time') THEN met WHEN w THEN greatest(1, met) ELSE 0 END;
    INSERT INTO public.daily_progress (player_id, game, day) VALUES (u, g, current_date) ON CONFLICT DO NOTHING;
    SELECT * INTO dp FROM public.daily_progress WHERE player_id = u AND game = g AND day = current_date FOR UPDATE;
    dp.progress := dp.progress + amount;
    IF dp.progress >= target AND NOT dp.claimed THEN
      bonus := coalesce((c -> 'challenges' -> g ->> 'reward')::integer, 150);
      dp.claimed := true;
    END IF;
    UPDATE public.daily_progress SET progress = dp.progress, claimed = dp.claimed WHERE player_id = u AND game = g AND day = current_date;

    -- Days played in a row, ending today.
    SELECT coalesce(max(n) FILTER (WHERE last_day = current_date), 0) INTO streak
    FROM (
      SELECT count(*)::integer AS n, max(day) AS last_day
      FROM (
        SELECT day, day - (row_number() OVER (ORDER BY day))::integer AS grp
        FROM (SELECT DISTINCT created_at::date AS day FROM public.game_results WHERE player_id = u) days
      ) runs
      GROUP BY grp
    ) islands;
    IF first_today THEN
      bonus := bonus + least(streak, 7) * 10;
    END IF;

    earned := CASE WHEN w THEN ARRAY['first', g] ELSE ARRAY[]::text[] END;
    IF sc >= 1000 THEN earned := earned || ARRAY['score']; END IF;
    IF w AND perf THEN earned := earned || ARRAY['perfect']; END IF;
    IF dp.progress >= target THEN earned := earned || ARRAY['daily']; END IF;
    IF streak >= 3 THEN earned := earned || ARRAY['streak3']; END IF;
    IF streak >= 7 THEN earned := earned || ARRAY['streak7']; END IF;
    IF (SELECT count(*) FROM public.game_results WHERE player_id = u) >= 25 THEN earned := earned || ARRAY['veteran']; END IF;
    IF (SELECT count(DISTINCT game) FROM public.game_results WHERE player_id = u AND won) >= 6 THEN earned := earned || ARRAY['explorer']; END IF;
    IF p.xp + coalesce((c ->> 'reward')::integer, 50) + sc / 10 + bonus >= 2000 THEN earned := earned || ARRAY['level5']; END IF;
    bonus := bonus + (SELECT count(DISTINCT x)::integer FROM unnest(earned) x WHERE NOT x = ANY(p.unlocked)) * coalesce((c ->> 'badgeReward')::integer, 50);
    UPDATE public.profiles
    SET xp = xp + coalesce((c ->> 'reward')::integer, 50) + sc / 10 + bonus,
        unlocked = ARRAY(SELECT DISTINCT x FROM unnest(p.unlocked || earned) x)
    WHERE id = u;
    INSERT INTO public.activity_logs (actor_id, description) VALUES (u, p.name || ' finished ' || g || ': ' || sc);

  ELSIF action IN ('admin_config', 'delete_player', 'delete_result', 'reset_daily', 'set_role', 'reset_player') THEN
    IF NOT public.has_role(u, 'admin') THEN
      RAISE EXCEPTION 'Administrator access required';
    END IF;
    IF action = 'admin_config' THEN
      UPDATE public.site_configuration SET config = c || payload WHERE id = true;
    ELSIF action = 'delete_player' THEN
      IF (payload ->> 'id')::uuid = u THEN
        RAISE EXCEPTION 'Cannot delete your own profile';
      END IF;
      DELETE FROM public.profiles WHERE id = (payload ->> 'id')::uuid;
    ELSIF action = 'delete_result' THEN
      DELETE FROM public.game_results WHERE id = (payload ->> 'id')::uuid;
    ELSIF action = 'set_role' THEN
      tid := (payload ->> 'id')::uuid;
      IF tid = u THEN
        RAISE EXCEPTION 'You cannot change your own role';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = tid) THEN
        RAISE EXCEPTION 'Player not found';
      END IF;
      IF (payload ->> 'admin')::boolean THEN
        INSERT INTO public.user_roles (user_id, role) VALUES (tid, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
      ELSE
        DELETE FROM public.user_roles WHERE user_id = tid AND role = 'admin';
      END IF;
    ELSIF action = 'reset_player' THEN
      tid := (payload ->> 'id')::uuid;
      DELETE FROM public.game_results WHERE player_id = tid;
      DELETE FROM public.daily_progress WHERE player_id = tid;
      UPDATE public.profiles SET xp = 0, unlocked = '{}' WHERE id = tid;
    ELSE
      UPDATE public.daily_progress SET progress = 0 WHERE day = current_date;
    END IF;
    INSERT INTO public.activity_logs (actor_id, description) VALUES (u, 'Administrator action: ' || action);

  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;

  RETURN public.verse_snapshot();
END
$function$;

CREATE OR REPLACE FUNCTION public.verse_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  a boolean := false;
  output jsonb;
  stats jsonb := NULL;
  platform jsonb := NULL;
BEGIN
  IF u IS NOT NULL THEN
    PERFORM public.ensure_player();
    a := public.has_role(u, 'admin');

    SELECT jsonb_build_object(
      'sessions', (SELECT count(*) FROM public.game_results WHERE player_id = u),
      'wins', (SELECT count(*) FROM public.game_results WHERE player_id = u AND won),
      'best', coalesce((SELECT max(score) FROM public.game_results WHERE player_id = u), 0),
      'streak', coalesce(max(n) FILTER (WHERE last_day >= current_date - 1), 0),
      'longest', coalesce(max(n), 0),
      'rank', (SELECT count(*) + 1 FROM public.profiles o WHERE o.xp > (SELECT xp FROM public.profiles WHERE id = u)),
      'ranked', (SELECT count(*) FROM public.profiles)
    ) INTO stats
    FROM (
      SELECT count(*)::integer AS n, max(day) AS last_day
      FROM (
        SELECT day, day - (row_number() OVER (ORDER BY day))::integer AS grp
        FROM (SELECT DISTINCT created_at::date AS day FROM public.game_results WHERE player_id = u) days
      ) runs
      GROUP BY grp
    ) islands;
  END IF;

  IF a THEN
    SELECT jsonb_build_object(
      'players', (SELECT count(*) FROM public.profiles),
      'sessions', (SELECT count(*) FROM public.game_results),
      'sessionsToday', (SELECT count(*) FROM public.game_results WHERE created_at >= current_date),
      'activeWeek', (SELECT count(DISTINCT player_id) FROM public.game_results WHERE created_at >= current_date - 6),
      'admins', coalesce((SELECT jsonb_agg(user_id) FROM public.user_roles WHERE role = 'admin'), '[]'::jsonb),
      'games', coalesce((
        SELECT jsonb_object_agg(game, jsonb_build_object('plays', plays, 'wins', wins, 'best', best, 'players', players))
        FROM (
          SELECT game, count(*) AS plays, count(*) FILTER (WHERE won) AS wins, max(score) AS best, count(DISTINCT player_id) AS players
          FROM public.game_results GROUP BY game
        ) per_game
      ), '{}'::jsonb)
    ) INTO platform;
  END IF;

  SELECT jsonb_build_object(
    'admin', config,
    'session', u,
    'isAdmin', a,
    'stats', stats,
    'platform', platform,
    'players', CASE
      WHEN u IS NULL THEN '[]'::jsonb
      ELSE coalesce((
        SELECT jsonb_agg(to_jsonb(p))
        FROM (
          SELECT * FROM public.profiles q
          WHERE a OR q.id = u OR q.id IN (SELECT player_id FROM public.game_results)
          ORDER BY (q.id = u) DESC, q.xp DESC, q.id
          LIMIT 1000
        ) p
      ), '[]'::jsonb)
    END,
    'settings', coalesce((SELECT preferences FROM public.player_settings WHERE player_id = u), '{}'::jsonb),
    'results', CASE
      WHEN u IS NULL THEN '[]'::jsonb
      ELSE coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', r.id,
          'player', r.player_id,
          'game', r.game,
          'score', r.score,
          'won', r.won,
          'perfect', r.perfect,
          'metric', r.metric,
          'date', r.created_at
        ))
        FROM (
          SELECT *
          FROM public.game_results
          WHERE id IN (
            SELECT id FROM (
              SELECT DISTINCT ON (player_id, game) id
              FROM public.game_results
              ORDER BY player_id, game, score DESC, created_at DESC
            ) best
          ) OR player_id = u
          ORDER BY created_at DESC
          LIMIT 1000
        ) r
      ), '[]'::jsonb)
    END,
    'daily', coalesce((
      SELECT jsonb_object_agg(
        player_id::text || ':' || game,
        jsonb_build_object('date', day, 'progress', progress, 'claimed', claimed)
      )
      FROM public.daily_progress
      WHERE player_id = u AND day = current_date
    ), '{}'::jsonb),
    'logs', CASE
      WHEN a THEN coalesce((
        SELECT jsonb_agg(description)
        FROM (
          SELECT description
          FROM public.activity_logs
          ORDER BY created_at DESC, id DESC
          LIMIT 100
        ) recent_logs
      ), '[]'::jsonb)
      ELSE '[]'::jsonb
    END
  )
  INTO output
  FROM public.site_configuration
  WHERE id = true;

  RETURN output;
END
$function$;

