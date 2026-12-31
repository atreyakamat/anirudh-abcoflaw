-- Asks the practice's server every 15 minutes to send the consultation reminders that are due.
-- Optional: the server also looks by itself while it is awake.
-- Run it once in Supabase > SQL Editor, after filling in the two values below. Do not save them in the repository.
-- The secret is the server's SCHEDULER_SECRET.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://YOUR-SERVER/api/v1/scheduler/run', 'practice_server_url');
select vault.create_secret('YOUR-SCHEDULER-SECRET', 'practice_scheduler_secret');

select cron.schedule(
  'send-due-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'practice_server_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-scheduler-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'practice_scheduler_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- To stop it:       select cron.unschedule('send-due-reminders');
-- To see the runs:  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
