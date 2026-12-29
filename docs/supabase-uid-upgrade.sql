/*
  AKHIL VERSE — Optional Custom UID Upgrade (Zero-Breakage Migration)
  Target project: xlumwxrqysinpdnsxdvg

  Run this once in Supabase Dashboard → SQL Editor → New query.
  - Safe to re-run (idempotent).
  - Keeps profiles.id (UUID), all foreign keys, XP, badges, and scores untouched.
  - Existing players keep working immediately with uid = NULL until they choose one.

  Custom UID rules:
  - Optional (blank / NULL allowed)
  - 3–20 characters
  - Lowercase letters (a–z) only
  - Optional: at most one full stop (.) and at most one underscore (_)
  - Must start and end with a lowercase letter (a–z), no adjacent ._ or _.
  - Unique across all players (partial unique index on non-null uid)
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS uid text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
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

CREATE UNIQUE INDEX IF NOT EXISTS profiles_uid_idx
  ON public.profiles (uid)
  WHERE uid IS NOT NULL;

-- Drop old 3-arg signature to prevent PostgREST overload ambiguity.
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

REVOKE ALL ON FUNCTION public.verse_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_snapshot() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verse_profile_customize(text, text, text[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_profile_customize(text, text, text[], text) TO authenticated;

REVOKE ALL ON FUNCTION public.verse_public_leaderboard(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_public_leaderboard(text, uuid, integer) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verse_public_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verse_public_profile(uuid) TO anon, authenticated;
