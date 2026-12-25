-- The free system ($0, its own dashboard at /free/): OpenCode free models + open-source voices, built on the channels' best videos.
-- free_channels: which channels it runs, with what voice, formats and pace. free_orders: its own queue (one video each).
create table if not exists public.free_channels (
  channel_id uuid primary key references public.channels(id) on delete cascade,
  enabled boolean not null default false,
  voice text,                       -- kokoro-<v>-<G> | piper-<v>-<G> | an Edge voice (<ll-CC-NameNeural>-<G>)
  language text,
  formats jsonb not null default '["quiz","story"]'::jsonb,   -- which formats it makes, in the order they rotate
  look text default 'glow',
  per_day int not null default 2 check (per_day between 0 and 6),
  buffer_days int not null default 3 check (buffer_days between 1 and 14),  -- keeps this many days of videos scheduled ahead
  notes text,                       -- the channel's identity, for the writer
  updated_at timestamptz not null default now()
);

create table if not exists public.free_orders (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete set null,
  format text not null check (format in ('quiz','story','long')),
  topic text not null,
  why text,                         -- which winning video it builds on
  status text not null default 'pending' check (status in ('pending','started','done','failed','cancelled')),
  run_id uuid references public.video_runs(id) on delete set null,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz
);
create index if not exists free_orders_status on public.free_orders (status, created_at);

-- each channel's best videos (the patterns the free writer copies): views vs the channel's median
create or replace view public.v_free_winners with (security_invoker = true) as
with m as (
  select channel_id, percentile_cont(0.5) within group (order by views) as med
  from public.v_own_video_latest where views is not null group by channel_id
)
select v.channel_id, v.youtube_video_id, v.title, v.views, round(v.duration_s) as duration_s, v.published_at, v.is_short,
  round((v.views / nullif(m.med, 0))::numeric, 1) as x_median,
  rank() over (partition by v.channel_id order by v.views desc) as rank
from public.v_own_video_latest v join m using (channel_id) where v.views is not null;

alter table public.free_channels enable row level security;
alter table public.free_orders enable row level security;
drop policy if exists app_users_all on public.free_channels;
drop policy if exists app_users_all on public.free_orders;
create policy app_users_all on public.free_channels for all to authenticated using (public.is_app_user()) with check (public.is_app_user());
create policy app_users_all on public.free_orders for all to authenticated using (public.is_app_user()) with check (public.is_app_user());
grant select on public.v_free_winners to authenticated;
