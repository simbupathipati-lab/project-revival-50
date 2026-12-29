/*
  AKHIL VERSE — Standalone Supabase Setup Script
  Target project: xlumwxrqysinpdnsxdvg (https://xlumwxrqysinpdnsxdvg.supabase.co)

  How to run:
  1. Open Supabase Dashboard → SQL Editor → New query.
  2. Paste this entire file and click Run.
  3. Safe to re-run (all statements are idempotent).

  Includes:
  - Core tables, indexes, RLS, and policies
  - ensure_player, has_role, verse_snapshot, verse_action
  - profiles.featured_achievements column
  - verse_profile_customize RPC
  - verse_public_leaderboard RPC (global & weekly)
  - verse_public_profile RPC

  Note: Confirm the admin owner email in ensure_player() below before running.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typnamespace = 'public'::regnamespace AND typname = 'app_role'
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
  uid text,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT '🎮',
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  unlocked text[] NOT NULL DEFAULT '{}',
  featured_achievements text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS featured_achievements text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS uid text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_uid_format_chk'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_uid_format_chk CHECK (
        uid IS NULL OR (
          length(uid) BETWEEN 3 AND 20
          AND uid ~ '^[a-z][a-z._]*[a-z]$'
          AND (length(uid) - length(replace(uid, '.', ''))) <= 1
          AND (length(uid) - length(replace(uid, '_', ''))) <= 1
          AND position('._' IN uid) = 0
          AND position('_.' IN uid) = 0
        )
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_name_idx ON public.profiles (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS profiles_uid_idx ON public.profiles (uid) WHERE uid IS NOT NULL;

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

REVOKE ALL ON TABLE
  public.user_roles,
  public.profiles,
  public.player_settings,
  public.site_configuration,
  public.game_runs,
  public.game_results,
  public.daily_progress,
  public.activity_logs
FROM anon, authenticated;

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
DROP POLICY IF EXISTS configuration_select_admin ON public.site_configuration;
CREATE POLICY configuration_select_admin ON public.site_configuration FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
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

  -- Owner admin auto-assignment (change this email if using a different owner account).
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

CREATE OR REPLACE FUNCTION public.verse_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
        SELECT jsonb_agg(jsonb_build_object(
          'id', p.id,
          'uid', p.uid,
          'name', p.name,
          'avatar', p.avatar,
          'xp', p.xp,
          'unlocked', p.unlocked,
          'featuredAchievements', coalesce(p.featured_achievements, '{}'::text[])
        ))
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
          WHERE a
             OR player_id = u
             OR id IN (
               SELECT id FROM (
                 SELECT DISTINCT ON (player_id, game) id
                 FROM public.game_results
                 ORDER BY player_id, game, score DESC, created_at DESC
               ) best
             )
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

CREATE OR REPLACE FUNCTION public.verse_action(action text, payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
      RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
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
      UPDATE public.profiles SET xp = 0, unlocked = '{}', featured_achievements = '{}' WHERE id = tid;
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

DROP FUNCTION IF EXISTS public.verse_profile_customize(text, text, text[]);

CREATE OR REPLACE FUNCTION public.verse_profile_customize(
  player_name text,
  player_avatar text,
  featured_achievements text[],
  player_uid text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  u uuid := auth.uid();
  cleaned_name text := trim(coalesce(player_name, ''));
  cleaned_avatar text := coalesce(player_avatar, '🎮');
  cleaned_featured text[] := coalesce(featured_achievements, '{}'::text[]);
  cleaned_uid text := nullif(regexp_replace(trim(coalesce(player_uid, '')), '^@+', ''), '');
  owned text[];
  reserved text[] := ARRAY[
    'admin', 'administrator', 'owner', 'moderator', 'mod', 'system',
    'support', 'official', 'akhilverse', 'akhil.verse', 'akhil_verse',
    'null', 'undefined', 'guest', 'root', 'staff'
  ];
BEGIN
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;

  PERFORM public.ensure_player();

  IF length(cleaned_name) < 3 OR length(cleaned_name) > 24 THEN
    RAISE EXCEPTION 'Use a player name between 3 and 24 characters' USING ERRCODE = '23514';
  END IF;
  IF length(cleaned_avatar) < 1 OR length(cleaned_avatar) > 16 THEN
    RAISE EXCEPTION 'Invalid avatar' USING ERRCODE = '23514';
  END IF;
  IF cardinality(cleaned_featured) > 3 THEN
    RAISE EXCEPTION 'Choose up to 3 featured achievements' USING ERRCODE = '23514';
  END IF;

  IF cleaned_uid IS NOT NULL THEN
    IF length(cleaned_uid) < 3 OR length(cleaned_uid) > 20 THEN
      RAISE EXCEPTION 'UID must be between 3 and 20 characters' USING ERRCODE = '23514';
    END IF;
    IF cleaned_uid !~ '^[a-z][a-z._]*[a-z]$'
       OR (length(cleaned_uid) - length(replace(cleaned_uid, '.', ''))) > 1
       OR (length(cleaned_uid) - length(replace(cleaned_uid, '_', ''))) > 1
       OR position('._' IN cleaned_uid) > 0
       OR position('_.' IN cleaned_uid) > 0 THEN
      RAISE EXCEPTION 'Invalid UID format' USING ERRCODE = '23514';
    END IF;
    IF cleaned_uid = ANY(reserved) THEN
      RAISE EXCEPTION 'That UID is reserved' USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT unlocked INTO owned FROM public.profiles WHERE id = u FOR UPDATE;
  IF EXISTS (SELECT 1 FROM unnest(cleaned_featured) f WHERE NOT f = ANY(coalesce(owned, '{}'::text[]))) THEN
    RAISE EXCEPTION 'Featured achievements must be unlocked first' USING ERRCODE = '23514';
  END IF;

  UPDATE public.profiles
  SET name = cleaned_name,
      avatar = cleaned_avatar,
      featured_achievements = ARRAY(SELECT DISTINCT f FROM unnest(cleaned_featured) f),
      uid = cleaned_uid
  WHERE id = u;

  RETURN public.verse_snapshot();
END
$function$;

CREATE OR REPLACE FUNCTION public.verse_public_leaderboard(
  period text DEFAULT 'global',
  player_id uuid DEFAULT NULL,
  row_limit integer DEFAULT 50
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
WITH cfg AS (
  SELECT coalesce((config ->> 'reward')::integer, 50) AS base_reward
  FROM public.site_configuration
  WHERE id = true
),
week_bounds AS (
  SELECT date_trunc('week', timezone('UTC', now())) AT TIME ZONE 'UTC' AS week_start
),
agg AS (
  SELECT
    p.id,
    p.uid,
    p.name,
    p.avatar,
    p.xp,
    coalesce(sum(CASE WHEN r.created_at >= wb.week_start THEN cfg.base_reward + (r.score / 10) ELSE 0 END), 0)::integer AS weekly_xp,
    count(r.id)::integer AS games_played,
    count(r.id) FILTER (WHERE r.won)::integer AS wins,
    coalesce(cardinality(p.unlocked), 0)::integer AS achievement_count
  FROM public.profiles p
  CROSS JOIN cfg
  CROSS JOIN week_bounds wb
  LEFT JOIN public.game_results r ON r.player_id = p.id
  GROUP BY p.id, p.uid, p.name, p.avatar, p.xp, p.unlocked
),
ranked AS (
  SELECT
    a.*,
    row_number() OVER (
      ORDER BY
        CASE WHEN period = 'weekly' THEN a.weekly_xp ELSE a.xp END DESC,
        a.xp DESC,
        a.name ASC,
        a.id ASC
    )::integer AS rank
  FROM agg a
)
SELECT jsonb_build_object(
  'weekStartsAt', (SELECT week_start FROM week_bounds),
  'rows', coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', r.id,
      'uid', r.uid,
      'name', r.name,
      'avatar', r.avatar,
      'xp', r.xp,
      'weeklyXp', r.weekly_xp,
      'gamesPlayed', r.games_played,
      'wins', r.wins,
      'achievementCount', r.achievement_count,
      'rank', r.rank
    ) ORDER BY r.rank)
    FROM (SELECT * FROM ranked ORDER BY rank LIMIT greatest(1, least(coalesce(row_limit, 50), 100))) r
  ), '[]'::jsonb),
  'currentPlayer', (
    SELECT jsonb_build_object(
      'id', r.id,
      'uid', r.uid,
      'name', r.name,
      'avatar', r.avatar,
      'xp', r.xp,
      'weeklyXp', r.weekly_xp,
      'gamesPlayed', r.games_played,
      'wins', r.wins,
      'achievementCount', r.achievement_count,
      'rank', r.rank
    )
    FROM ranked r
    WHERE r.id = player_id
  )
);
$function$;

CREATE OR REPLACE FUNCTION public.verse_public_profile(player_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
WITH cfg AS (
  SELECT coalesce((config ->> 'reward')::integer, 50) AS base_reward
  FROM public.site_configuration
  WHERE id = true
),
week_bounds AS (
  SELECT date_trunc('week', timezone('UTC', now())) AT TIME ZONE 'UTC' AS week_start
),
agg AS (
  SELECT
    p.id,
    p.uid,
    p.name,
    p.avatar,
    p.xp,
    p.unlocked,
    coalesce(p.featured_achievements, '{}'::text[]) AS featured_achievements,
    coalesce(sum(CASE WHEN r.created_at >= wb.week_start THEN cfg.base_reward + (r.score / 10) ELSE 0 END), 0)::integer AS weekly_xp,
    count(r.id)::integer AS games_played,
    count(r.id) FILTER (WHERE r.won)::integer AS wins,
    coalesce(cardinality(p.unlocked), 0)::integer AS achievement_count
  FROM public.profiles p
  CROSS JOIN cfg
  CROSS JOIN week_bounds wb
  LEFT JOIN public.game_results r ON r.player_id = p.id
  GROUP BY p.id, p.uid, p.name, p.avatar, p.xp, p.unlocked, p.featured_achievements
),
ranked AS (
  SELECT
    a.*,
    row_number() OVER (ORDER BY a.xp DESC, a.name ASC, a.id ASC)::integer AS global_rank,
    row_number() OVER (ORDER BY a.weekly_xp DESC, a.xp DESC, a.name ASC, a.id ASC)::integer AS weekly_rank
  FROM agg a
)
SELECT jsonb_build_object(
  'id', r.id,
  'uid', r.uid,
  'name', r.name,
  'avatar', r.avatar,
  'xp', r.xp,
  'weeklyXp', r.weekly_xp,
  'gamesPlayed', r.games_played,
  'wins', r.wins,
  'achievementCount', r.achievement_count,
  'featuredAchievements', r.featured_achievements,
  'globalRank', r.global_rank,
  'weeklyRank', r.weekly_rank,
  'achievements', coalesce((
    SELECT jsonb_object_agg(u_id, NULL::text)
    FROM unnest(coalesce(r.unlocked, '{}'::text[])) AS u_id
  ), '{}'::jsonb),
  'weekStartsAt', (SELECT week_start FROM week_bounds)
)
FROM ranked r
WHERE r.id = player_id;
$function$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

REVOKE ALL ON FUNCTION public.ensure_player() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_player() TO authenticated;

REVOKE ALL ON FUNCTION public.verse_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_snapshot() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verse_action(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_action(text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.verse_profile_customize(text, text, text[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_profile_customize(text, text, text[], text) TO authenticated;

REVOKE ALL ON FUNCTION public.verse_public_leaderboard(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_public_leaderboard(text, uuid, integer) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verse_public_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_public_profile(uuid) TO anon, authenticated;
