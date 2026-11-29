-- Video orders can wait for a day (not_before): e.g. styles that need Claude while its monthly limit is reached.
alter table public.video_orders add column if not exists not_before timestamptz;
-- _start_video_orders: same as 0051, plus: and (not_before is null or not_before <= now()) in the pending loop (applied in the database)
