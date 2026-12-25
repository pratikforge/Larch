-- Larch Optional Supabase Sync Schema (Text-Only Community Layer)
-- Zero photo/video URLs stored: user progress photos remain strictly on-device.
-- If Supabase is not configured or unreachable, Larch falls back cleanly to local Dexie.

create table if not exists public.larch_club_posts (
  id text primary key,
  author_name text not null check (char_length(author_name) between 1 and 40),
  author_initials text not null check (char_length(author_initials) between 1 and 3),
  visibility text not null check (visibility in ('friends', 'public')),
  self_logged boolean not null default true check (self_logged = true),
  title text not null check (char_length(title) between 1 and 80),
  checkpoint_number integer not null check (checkpoint_number between 1 and 10000),
  muscle_intensity jsonb not null,
  relative_milestone text not null check (char_length(relative_milestone) between 1 and 160),
  shown_pr_number text check (shown_pr_number is null or char_length(shown_pr_number) <= 40),
  partner_tag text check (partner_tag is null or char_length(partner_tag) <= 32),
  event_prep_stamp text check (event_prep_stamp is null or char_length(event_prep_stamp) <= 60),
  human_note text not null default '' check (char_length(human_note) <= 220),
  respect_count integer not null default 0 check (respect_count >= 0),
  created_at bigint not null
);

create index if not exists idx_larch_club_posts_visibility_created
  on public.larch_club_posts (visibility, created_at desc);

create table if not exists public.larch_mutual_friends (
  id text primary key,
  name text not null check (char_length(name) between 1 and 40),
  initials text not null check (char_length(initials) between 1 and 3),
  invite_code text not null check (invite_code ~ '^LARCH-[A-Z0-9]{4}$'),
  status text not null check (status in ('accepted', 'pending_incoming')),
  monthly_checkpoints integer not null default 0 check (monthly_checkpoints >= 0),
  all_checkpoints integer not null default 0 check (all_checkpoints >= 0),
  weekly_done integer not null default 0 check (weekly_done between 0 and 14),
  weekly_target integer not null default 3 check (weekly_target between 2 and 7),
  event_prep_label text check (event_prep_label is null or char_length(event_prep_label) <= 50),
  created_at bigint not null
);

alter table public.larch_club_posts enable row level security;
alter table public.larch_mutual_friends enable row level security;

-- Append-only read/insert policies safe for zero-login hackathon demo (no destructive delete/overwrite via anon key)
drop policy if exists "larch_posts_read" on public.larch_club_posts;
create policy "larch_posts_read" on public.larch_club_posts
  for select using (visibility = 'public');

drop policy if exists "larch_posts_insert" on public.larch_club_posts;
create policy "larch_posts_insert" on public.larch_club_posts
  for insert with check (
    self_logged = true
    and char_length(title) <= 80
    and respect_count = 0
    and pg_column_size(muscle_intensity) <= 1024
  );

drop policy if exists "larch_friends_read" on public.larch_mutual_friends;
create policy "larch_friends_read" on public.larch_mutual_friends
  for select using (true);

drop policy if exists "larch_friends_insert" on public.larch_mutual_friends;
create policy "larch_friends_insert" on public.larch_mutual_friends
  for insert with check (char_length(name) <= 40);

-- Deterministic Down-Migration (Rollback)
-- drop table if exists public.larch_club_posts;
-- drop table if exists public.larch_mutual_friends;
