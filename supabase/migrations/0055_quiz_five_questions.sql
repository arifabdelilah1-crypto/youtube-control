-- Quiz orders: 5 questions (was 3)
do $$ begin execute replace(pg_get_functiondef('public._start_video_orders'::regproc), '''questions'',3', '''questions'',5'); end $$;
