-- Create an extension for UUIDs
create extension if not exists "uuid-ossp";

-- Preview databases may already contain the base profile schema.
create table if not exists public.profiles (
  id uuid references auth.users not null primary key,
  updated_at timestamp with time zone,
  username text unique,
  full_name text,
  avatar_url text,
  website text,

  constraint username_length check (char_length(username) >= 3)
);

-- Set up Row Level Security (RLS)
alter table public.profiles enable row level security;

drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
create policy "Public profiles are viewable by everyone." on public.profiles
  for select using (true);

drop policy if exists "Users can insert their own profile." on public.profiles;
create policy "Users can insert their own profile." on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile." on public.profiles;
create policy "Users can update own profile." on public.profiles
  for update using (auth.uid() = id);

-- Create a table for bookmarks
create table if not exists public.bookmarks (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  book_id text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  notes text,

  unique(user_id, book_id)
);

alter table public.bookmarks enable row level security;

drop policy if exists "Users can view their own bookmarks." on public.bookmarks;
create policy "Users can view their own bookmarks." on public.bookmarks
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own bookmarks." on public.bookmarks;
create policy "Users can insert their own bookmarks." on public.bookmarks
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own bookmarks." on public.bookmarks;
create policy "Users can update their own bookmarks." on public.bookmarks
  for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own bookmarks." on public.bookmarks;
create policy "Users can delete their own bookmarks." on public.bookmarks
  for delete using (auth.uid() = user_id);

-- Set up Realtime subscriptions for bookmarks
do $$
begin
  alter publication supabase_realtime add table public.bookmarks;
exception
  when duplicate_object then null;
end
$$;
