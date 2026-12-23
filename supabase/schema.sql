-- =============================================================================
-- 50th Golden Anniversary Quiz — Supabase Schema, RLS & Scoring RPCs
-- Run this entire script once in your Supabase SQL Editor.
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE).
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Core Tables
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'lobby'
    check (status in ('lobby', 'question', 'reveal', 'leaderboard', 'finished')),
  current_question_index integer not null default -1,
  question_started_at timestamptz,
  question_duration_sec integer not null default 20,
  created_at timestamptz not null default now()
);

-- Private host credentials (never readable by public clients)
create table if not exists public.game_hosts (
  game_id uuid primary key references public.games(id) on delete cascade,
  host_token text not null
);

-- Private answer keys per started question (never readable by public clients)
create table if not exists public.game_question_keys (
  game_id uuid not null references public.games(id) on delete cascade,
  question_index integer not null,
  correct_option_index integer not null,
  primary key (game_id, question_index)
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  name text not null,
  score integer not null default 0,
  streak integer not null default 0,
  last_points integer not null default 0,
  joined_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  question_index integer not null,
  option_index integer not null,
  is_correct boolean not null default false,
  points_awarded integer not null default 0,
  response_time_ms integer not null default 0,
  answered_at timestamptz not null default now(),
  unique (game_id, player_id, question_index)
);

-- 2. Indexes for fast 50-150+ player performance
create index if not exists idx_games_code on public.games (code);
create index if not exists idx_players_game_score on public.players (game_id, score desc, joined_at asc);
create index if not exists idx_answers_game_q on public.answers (game_id, question_index);
create index if not exists idx_answers_player_q on public.answers (player_id, question_index);

-- 3. Row Level Security (RLS)
alter table public.games enable row level security;
alter table public.game_hosts enable row level security;
alter table public.game_question_keys enable row level security;
alter table public.players enable row level security;
alter table public.answers enable row level security;

-- Public read policies (all writes go exclusively through SECURITY DEFINER RPCs)
drop policy if exists "Public can read games" on public.games;
create policy "Public can read games"
  on public.games for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read players" on public.players;
create policy "Public can read players"
  on public.players for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read answers" on public.answers;
create policy "Public can read answers"
  on public.answers for select
  to anon, authenticated
  using (true);

-- Note: game_hosts and game_question_keys intentionally have NO public policies.

-- 4. RPC Functions (Authoritative game control + Kahoot-style speed scoring)

create or replace function public.create_game()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_game_id uuid;
  v_host_token text;
  v_attempt integer := 0;
  v_i integer;
begin
  loop
    v_attempt := v_attempt + 1;
    v_code := '';
    for v_i in 1..4 loop
      v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    end loop;

    exit when not exists (select 1 from public.games where code = v_code);
    if v_attempt > 50 then
      raise exception 'Could not generate a unique room code';
    end if;
  end loop;

  v_host_token := encode(gen_random_bytes(24), 'hex');

  insert into public.games (code, status, current_question_index)
  values (v_code, 'lobby', -1)
  returning id into v_game_id;

  insert into public.game_hosts (game_id, host_token)
  values (v_game_id, v_host_token);

  return jsonb_build_object(
    'game_id', v_game_id,
    'code', v_code,
    'host_token', v_host_token
  );
end;
$$;

create or replace function public.join_game(p_code text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_code text := upper(trim(coalesce(p_code, '')));
  v_clean_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_game public.games%rowtype;
  v_player_id uuid;
begin
  if length(v_clean_name) < 1 or length(v_clean_name) > 24 then
    raise exception 'Please enter a name between 1 and 24 characters.';
  end if;

  select * into v_game
  from public.games
  where code = v_clean_code;

  if not found then
    raise exception 'Room code "%" not found. Please check the screen and try again.', v_clean_code;
  end if;

  if v_game.status = 'finished' then
    raise exception 'This trivia game has already finished.';
  end if;

  insert into public.players (game_id, name)
  values (v_game.id, v_clean_name)
  returning id into v_player_id;

  return jsonb_build_object(
    'game_id', v_game.id,
    'code', v_game.code,
    'player_id', v_player_id,
    'player_name', v_clean_name
  );
end;
$$;

create or replace function public.host_start_question(
  p_game_id uuid,
  p_host_token text,
  p_question_index integer,
  p_duration_sec integer,
  p_correct_option_index integer
)
returns public.games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
begin
  if not exists (
    select 1 from public.game_hosts
    where game_id = p_game_id and host_token = p_host_token
  ) then
    raise exception 'Unauthorized host token';
  end if;

  insert into public.game_question_keys (game_id, question_index, correct_option_index)
  values (p_game_id, p_question_index, p_correct_option_index)
  on conflict (game_id, question_index)
  do update set correct_option_index = excluded.correct_option_index;

  update public.games
  set
    status = 'question',
    current_question_index = p_question_index,
    question_started_at = now(),
    question_duration_sec = greatest(5, least(120, coalesce(p_duration_sec, 20)))
  where id = p_game_id
  returning * into v_game;

  return v_game;
end;
$$;

create or replace function public.submit_answer(
  p_game_id uuid,
  p_player_id uuid,
  p_question_index integer,
  p_option_index integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_correct_index integer;
  v_elapsed_ms integer;
  v_duration_ms integer;
  v_ratio numeric;
  v_is_correct boolean;
  v_points integer;
  v_existing integer;
begin
  select * into v_game
  from public.games
  where id = p_game_id;

  if not found then
    raise exception 'Game not found.';
  end if;

  if v_game.status <> 'question' or v_game.current_question_index <> p_question_index then
    return jsonb_build_object('accepted', false, 'reason', 'Voting is closed for this question.');
  end if;

  if not exists (
    select 1 from public.players where id = p_player_id and game_id = p_game_id
  ) then
    raise exception 'Player not found in this game.';
  end if;

  -- Check if already answered (idempotent on accidental double-tap)
  select option_index into v_existing
  from public.answers
  where game_id = p_game_id and player_id = p_player_id and question_index = p_question_index;

  if found then
    return jsonb_build_object('accepted', true, 'option_index', v_existing, 'already_answered', true);
  end if;

  v_duration_ms := greatest(1000, v_game.question_duration_sec * 1000);
  v_elapsed_ms := greatest(0, floor(extract(epoch from (now() - v_game.question_started_at)) * 1000)::integer);

  -- Allow a 2-second network grace window after timer ends
  if v_elapsed_ms > (v_duration_ms + 2000) then
    return jsonb_build_object('accepted', false, 'reason', 'Time is up!');
  end if;

  select correct_option_index into v_correct_index
  from public.game_question_keys
  where game_id = p_game_id and question_index = p_question_index;

  v_is_correct := (p_option_index = v_correct_index);

  -- Kahoot-style speed scoring: 1,000 pts instant -> 500 pts at the buzzer
  if v_is_correct then
    v_ratio := least(1.0, greatest(0.0, v_elapsed_ms::numeric / v_duration_ms::numeric));
    v_points := round(1000.0 * (1.0 - (v_ratio / 2.0)))::integer;
  else
    v_points := 0;
  end if;

  insert into public.answers (
    game_id,
    player_id,
    question_index,
    option_index,
    is_correct,
    points_awarded,
    response_time_ms
  )
  values (
    p_game_id,
    p_player_id,
    p_question_index,
    p_option_index,
    v_is_correct,
    v_points,
    v_elapsed_ms
  )
  on conflict (game_id, player_id, question_index) do nothing;

  return jsonb_build_object('accepted', true, 'option_index', p_option_index, 'already_answered', false);
end;
$$;

create or replace function public.host_reveal_question(
  p_game_id uuid,
  p_host_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_counts integer[];
  v_total integer;
  v_correct integer;
begin
  if not exists (
    select 1 from public.game_hosts
    where game_id = p_game_id and host_token = p_host_token
  ) then
    raise exception 'Unauthorized host token';
  end if;

  -- Lock game row so reveal scoring only runs once per question
  select * into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Game not found';
  end if;

  if v_game.status = 'question' then
    update public.players p
    set
      score = p.score + coalesce(a.points_awarded, 0),
      last_points = coalesce(a.points_awarded, 0),
      streak = case when coalesce(a.is_correct, false) then p.streak + 1 else 0 end
    from (
      select p2.id as pid, ans.points_awarded, ans.is_correct
      from public.players p2
      left join public.answers ans
        on ans.player_id = p2.id
       and ans.game_id = p_game_id
       and ans.question_index = v_game.current_question_index
      where p2.game_id = p_game_id
    ) a
    where p.id = a.pid;

    update public.games
    set status = 'reveal'
    where id = p_game_id;
  end if;

  select
    array[
      count(*) filter (where option_index = 0),
      count(*) filter (where option_index = 1),
      count(*) filter (where option_index = 2),
      count(*) filter (where option_index = 3)
    ]::integer[],
    count(*)::integer,
    count(*) filter (where is_correct)::integer
  into v_counts, v_total, v_correct
  from public.answers
  where game_id = p_game_id and question_index = v_game.current_question_index;

  return jsonb_build_object(
    'option_counts', coalesce(v_counts, array[0, 0, 0, 0]),
    'total_answers', coalesce(v_total, 0),
    'correct_count', coalesce(v_correct, 0)
  );
end;
$$;

create or replace function public.host_set_status(
  p_game_id uuid,
  p_host_token text,
  p_status text
)
returns public.games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
begin
  if not exists (
    select 1 from public.game_hosts
    where game_id = p_game_id and host_token = p_host_token
  ) then
    raise exception 'Unauthorized host token';
  end if;

  if p_status not in ('lobby', 'leaderboard', 'finished') then
    raise exception 'Invalid status transition';
  end if;

  update public.games
  set status = p_status
  where id = p_game_id
  returning * into v_game;

  return v_game;
end;
$$;

create or replace function public.get_player_round_result(
  p_game_id uuid,
  p_player_id uuid,
  p_question_index integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_player public.players%rowtype;
  v_answer public.answers%rowtype;
  v_has_answer boolean := false;
  v_rank integer;
  v_total_players integer;
begin
  select * into v_player
  from public.players
  where id = p_player_id and game_id = p_game_id;

  if not found then
    return null;
  end if;

  select * into v_answer
  from public.answers
  where game_id = p_game_id
    and player_id = p_player_id
    and question_index = p_question_index;

  if found then
    v_has_answer := true;
  end if;

  select count(*)::integer into v_total_players
  from public.players
  where game_id = p_game_id;

  select (count(*) + 1)::integer into v_rank
  from public.players
  where game_id = p_game_id
    and (score > v_player.score or (score = v_player.score and joined_at < v_player.joined_at));

  return jsonb_build_object(
    'score', v_player.score,
    'streak', v_player.streak,
    'last_points', v_player.last_points,
    'rank', v_rank,
    'total_players', v_total_players,
    'answered', v_has_answer,
    'option_index', case when v_has_answer then v_answer.option_index else null end,
    'is_correct', case when v_has_answer then v_answer.is_correct else false end,
    'points_awarded', case when v_has_answer then v_answer.points_awarded else 0 end
  );
end;
$$;

-- Grant execute permissions to anon & authenticated roles
grant execute on function public.create_game() to anon, authenticated;
grant execute on function public.join_game(text, text) to anon, authenticated;
grant execute on function public.host_start_question(uuid, text, integer, integer, integer) to anon, authenticated;
grant execute on function public.submit_answer(uuid, uuid, integer, integer) to anon, authenticated;
grant execute on function public.host_reveal_question(uuid, text) to anon, authenticated;
grant execute on function public.host_set_status(uuid, text, text) to anon, authenticated;
grant execute on function public.get_player_round_result(uuid, uuid, integer) to anon, authenticated;

-- 5. Enable Supabase Realtime on games, players, and answers
do $$
begin
  alter publication supabase_realtime add table public.games;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.players;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.answers;
exception when duplicate_object then null;
end $$;
