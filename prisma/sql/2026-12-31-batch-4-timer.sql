-- Batch 4: the timer that keeps live picks moving when nobody has the app open.
-- Supabase only (pg_cron and pg_net). Run AFTER the code is live, or it calls a page that isn't there.
-- Every two minutes it looks for an open pick whose game started in the last 12 hours, and only then calls the app.
-- To stop it:  SELECT cron.unschedule('live-picks');
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule('live-picks', '*/2 * * * *', $job$
  SELECT net.http_post(
    url := 'https://parlay-of-princes.vercel.app/api/cron/live',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || s."value"),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  FROM "AppSecret" s
  WHERE s."name" = 'live-timer'
    AND EXISTS (
      SELECT 1 FROM "Bet"
      WHERE "status" = 'PENDING'
        AND "gameStartTime" <= now() AT TIME ZONE 'utc'
        AND "gameStartTime" > (now() AT TIME ZONE 'utc') - interval '12 hours'
    );
$job$);

-- Its own log would otherwise grow forever
SELECT cron.schedule('live-picks-log', '0 9 * * *', $job$ DELETE FROM cron.job_run_details WHERE end_time < now() - interval '3 days' $job$);
