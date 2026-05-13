-- Tritium assessments: minimal schema for Cloudflare Pages + Supabase

create extension if not exists pgcrypto;

create table if not exists public.assessment_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  assessment_test text,
  technician text,
  model text,
  started_at timestamptz,
  submitted_at timestamptz,
  exported_at timestamptz,
  duration_seconds integer,
  question_ids jsonb not null default '[]'::jsonb,
  score_percent numeric,
  total_weight numeric,
  earned_score numeric,
  failed_count integer,
  failed_percent numeric,
  critical_fails integer,
  second_try_count integer,
  tech_percent numeric,
  level text,
  passed boolean,
  area_percents jsonb not null default '{}'::jsonb,
  payload jsonb not null default '{}'::jsonb
);

create table if not exists public.assessment_comments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  assessment_test text,
  technician text,
  model text,
  started_at timestamptz,
  exported_at timestamptz,
  comments jsonb not null default '{}'::jsonb
);

create table if not exists public.assessment_session_starts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  assessment_test text,
  technician text,
  model text,
  started_at timestamptz,
  path text,
  client_meta jsonb not null default '{}'::jsonb
);

create table if not exists public.assessment_logins (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ts timestamptz not null default now(),
  user_name text,
  ip text,
  details jsonb not null default '{}'::jsonb
);

alter table public.assessment_results enable row level security;
alter table public.assessment_comments enable row level security;
alter table public.assessment_session_starts enable row level security;
alter table public.assessment_logins enable row level security;

-- Simple start: public insert/select from browser.
-- Later, harden with Cloudflare Access or Supabase Auth.

do $$ begin
  create policy "public read results" on public.assessment_results for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public insert results" on public.assessment_results for insert with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public read comments" on public.assessment_comments for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public insert comments" on public.assessment_comments for insert with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public read starts" on public.assessment_session_starts for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public insert starts" on public.assessment_session_starts for insert with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public read logins" on public.assessment_logins for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "public insert logins" on public.assessment_logins for insert with check (true);
exception when duplicate_object then null; end $$;

create index if not exists idx_assessment_results_submitted_at on public.assessment_results (submitted_at desc);
create index if not exists idx_assessment_results_technician on public.assessment_results (technician);
create index if not exists idx_assessment_starts_started_at on public.assessment_session_starts (started_at desc);
