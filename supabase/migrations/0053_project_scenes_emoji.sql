-- An animated emoji (video/emoji-names.js) that pops in at a scene's key moment (script line EMOJI: name)
alter table public.project_scenes add column if not exists emoji text;
