-- ============================================================
--  Harbor — database setup
--  Paste this whole file into the Supabase SQL Editor and Run.
--  Safe to run more than once.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Profiles -----------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text unique not null,
  display_name  text,
  avatar_url    text,
  created_at    timestamptz not null default now()
);

-- Display names arrived after the first release; add the column to databases
-- created before then. Optional and free-form — the app falls back to the
-- username when it is null.
alter table public.profiles
  add column if not exists display_name text;

alter table public.profiles
  drop constraint if exists profiles_display_name_length;
alter table public.profiles
  add constraint profiles_display_name_length
  check (display_name is null or char_length(display_name) between 1 and 40);

-- People are searched by either name, so index both for prefix/substring
-- lookups.
create index if not exists profiles_username_idx
  on public.profiles (lower(username));
create index if not exists profiles_display_name_idx
  on public.profiles (lower(display_name));

alter table public.profiles enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------- Messages -----------------------------------------
create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null references public.profiles(id) on delete cascade,
  recipient_id  uuid not null references public.profiles(id) on delete cascade,
  content       text not null check (char_length(content) between 1 and 4000),
  -- 'text' or 'gif'. A GIF keeps its Giphy dimensions so the bubble can
  -- reserve the right space before the image loads, and `content` carries the
  -- GIF's title for use as alt text.
  kind          text not null default 'text',
  gif_url       text,
  gif_width     integer,
  gif_height    integer,
  created_at    timestamptz not null default now()
);

-- GIFs arrived after the first release; bring older databases up to date.
alter table public.messages add column if not exists kind text not null default 'text';
alter table public.messages add column if not exists gif_url text;
alter table public.messages add column if not exists gif_width integer;
alter table public.messages add column if not exists gif_height integer;

alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check
  check (kind in ('text', 'gif'));

-- A GIF row must carry a URL, and a text row must not — so a malformed
-- message can't reach the client and render as a broken image.
alter table public.messages drop constraint if exists messages_gif_shape;
alter table public.messages add constraint messages_gif_shape
  check (
    (kind = 'text' and gif_url is null)
    or (kind = 'gif' and gif_url is not null)
  );

create index if not exists messages_pair_idx
  on public.messages (sender_id, recipient_id, created_at);
create index if not exists messages_recipient_idx
  on public.messages (recipient_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "messages_select_own" on public.messages;
create policy "messages_select_own"
  on public.messages for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own"
  on public.messages for insert
  to authenticated
  with check (auth.uid() = sender_id);

-- Enable realtime delivery for messages (only add once).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ---------- Read state ---------------------------------------
-- One row per (me, the person I'm talking to), holding how far I've read.
-- Drives the unread markers in the sidebar.
create table if not exists public.conversation_reads (
  user_id       uuid not null references public.profiles(id) on delete cascade,
  partner_id    uuid not null references public.profiles(id) on delete cascade,
  last_read_at  timestamptz not null default now(),
  primary key (user_id, partner_id)
);

alter table public.conversation_reads enable row level security;

drop policy if exists "conversation_reads_select_own" on public.conversation_reads;
create policy "conversation_reads_select_own"
  on public.conversation_reads for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "conversation_reads_insert_own" on public.conversation_reads;
create policy "conversation_reads_insert_own"
  on public.conversation_reads for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "conversation_reads_update_own" on public.conversation_reads;
create policy "conversation_reads_update_own"
  on public.conversation_reads for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------- Avatar storage -----------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Done.
