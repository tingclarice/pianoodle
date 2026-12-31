create table if not exists public.songs (
  id text primary key,
  title text not null,
  public_domain_reference text not null,
  difficulty text not null default 'beginner'
);

create table if not exists public.user_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  song_id text not null references public.songs(id) on delete cascade,
  completed_notes integer not null default 0,
  stars integer not null default 0,
  last_played_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

alter table public.songs enable row level security;
alter table public.user_progress enable row level security;

drop policy if exists "Public songs are readable" on public.songs;
drop policy if exists "Users can read their progress" on public.user_progress;
drop policy if exists "Users can insert their progress" on public.user_progress;
drop policy if exists "Users can update their progress" on public.user_progress;

create policy "Public songs are readable"
  on public.songs for select
  using (true);

create policy "Users can read their progress"
  on public.user_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert their progress"
  on public.user_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update their progress"
  on public.user_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into public.songs (id, title, public_domain_reference) values
  ('twinkle-twinkle', 'Twinkle, Twinkle, Little Star', 'Traditional melody; public domain'),
  ('mary-lamb', 'Mary Had a Little Lamb', 'Traditional song; public domain'),
  ('ode-to-joy', 'Ode to Joy', 'Ludwig van Beethoven, 1824; public domain')
on conflict (id) do update set
  title = excluded.title,
  public_domain_reference = excluded.public_domain_reference;
