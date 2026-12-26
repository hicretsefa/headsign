-- writes down how late every tracked bus leaves the 3 campuses.
-- postgres does the whole job by itself: pg_cron wakes up every 2 min, http asks the site
-- what's leaving right now, and the last guess before the bus is gone is the one that stays.
-- paste this into the supabase sql editor and thats the entire setup.

create extension if not exists pg_cron;
create extension if not exists http with schema extensions;

create table if not exists public.headsign_seen (
  campus text not null,
  id text not null, -- day.agency.trip.stop
  agency text not null,
  route text not null,
  sched timestamptz not null,
  late int not null, -- seconds, negative = early
  primary key (campus, id)
);
create index if not exists headsign_seen_sched on public.headsign_seen (campus, sched);

-- no policies on purpose. the raw table is nobody's business, reads go through the function below
alter table public.headsign_seen enable row level security;

create or replace function public.headsign_collect()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  reply jsonb;
  n int;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '12');
  select content::jsonb into reply
  from extensions.http_get('https://headsign.vercel.app/api/observations')
  where status = 200;

  insert into public.headsign_seen (campus, id, agency, route, sched, late)
  select r->>0, r->>1, r->>2, r->>3, to_timestamp((r->>4)::bigint), (r->>5)::int
  from jsonb_array_elements(coalesce(reply->'rows', '[]')) r
  where abs((r->>5)::int) < 5400
  on conflict (campus, id) do update set late = excluded.late;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.headsign_collect() from public, anon, authenticated;

-- one row per route, with a little histogram: buckets are whole minutes from -3 to 12
create or replace function public.headsign_punctuality(for_campus text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with seen as (
    select agency, route, late, sched
    from public.headsign_seen
    where campus = for_campus and sched > now() - interval '28 days' and sched < now()
  ),
  bins as (
    select agency, route, greatest(-3, least(12, floor(late / 60.0)))::int as m, count(*) as n
    from seen group by 1, 2, 3
  ),
  routes as (
    select agency, route, count(*) as n,
      percentile_cont(0.5) within group (order by late) as median,
      avg((late between -60 and 180)::int) as fine
    from seen group by 1, 2 having count(*) >= 8
  )
  select jsonb_build_object(
    'since', (select min(sched) from seen),
    'seen', (select count(*) from seen),
    'routes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'agency', r.agency, 'route', r.route, 'n', r.n,
        'median', round(r.median), 'fine', round(r.fine, 3),
        'bins', (
          select jsonb_agg(coalesce(b.n, 0) order by g)
          from generate_series(-3, 12) g
          left join bins b on b.agency = r.agency and b.route = r.route and b.m = g
        )
      ) order by r.n desc)
      from routes r
    ), '[]')
  );
$$;
revoke all on function public.headsign_punctuality(text) from public;
grant execute on function public.headsign_punctuality(text) to anon;

-- hours are utc. skips the middle of the night when nothing moves
select cron.schedule('headsign-collect', '*/2 0-7,9-23 * * *', 'select public.headsign_collect()');
select cron.schedule('headsign-tidy', '40 8 * * *', $$
  delete from public.headsign_seen where sched < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days';
$$);
