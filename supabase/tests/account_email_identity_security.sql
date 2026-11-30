-- Run on a development or staging database after migration 0069. Rolls back all changes.
begin;
create function pg_temp.identity_assert(value boolean, message text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'Assertion failed: %', message; end if; end $$;
insert into auth.users(id, email) values
  ('a0690000-0000-4000-8000-000000000001', 'identity-a@example.invalid'),
  ('b0690000-0000-4000-8000-000000000001', 'identity-b@example.invalid');
insert into public.profiles(id, email) values
  ('a0690000-0000-4000-8000-000000000001', 'identity-a@example.invalid'),
  ('b0690000-0000-4000-8000-000000000001', 'identity-b@example.invalid')
on conflict (id) do nothing;

-- ACC-01: a user edits their display fields, never the email copy.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0690000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{}}', true);
update public.profiles set display_name = 'DJ A', artist_name = 'A', avatar_url = null where id = 'a0690000-0000-4000-8000-000000000001';
do $$
begin
  begin
    update public.profiles set email = 'someone-else@example.invalid' where id = 'a0690000-0000-4000-8000-000000000001';
    raise exception 'Assertion failed: a user changed their profile email';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select pg_temp.identity_assert((select display_name = 'DJ A' and email = 'identity-a@example.invalid' from public.profiles where id = 'a0690000-0000-4000-8000-000000000001'),
  'display fields save and the email copy is unchanged');

-- The copy follows a login email change.
update auth.users set email = 'identity-a-new@example.invalid' where id = 'a0690000-0000-4000-8000-000000000001';
select pg_temp.identity_assert((select email = 'identity-a-new@example.invalid' from public.profiles where id = 'a0690000-0000-4000-8000-000000000001'),
  'the profile email follows the login email');

-- Admins see the login email even if the copy were out of step.
update public.profiles set email = 'stale@example.invalid' where id = 'b0690000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0690000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"admin"}}', true);
select pg_temp.identity_assert((select email = 'identity-b@example.invalid' from public.admin_list_users() where id = 'b0690000-0000-4000-8000-000000000001'),
  'the admin list shows the login email');

-- SUPPORT-07: backdated reports are stamped with the arrival time and count toward the daily limit.
select set_config('request.jwt.claims', '{"sub":"a0690000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{}}', true);
insert into public.beta_issue_reports(category, summary, app_version, created_at)
  select 'other', 'backdated ' || n, '1.0.0', now() - interval '30 days' from generate_series(1, 20) as n;
select pg_temp.identity_assert((select count(*) = 20 from public.beta_issue_reports where created_at > now() - interval '1 minute'),
  'client-supplied report times are replaced by the arrival time');
do $$
begin
  begin
    insert into public.beta_issue_reports(category, summary, app_version, created_at) values ('other', 'one too many', '1.0.0', now() - interval '30 days');
    raise exception 'Assertion failed: a 21st report in one day was accepted';
  exception when raise_exception then
    if sqlerrm <> 'Daily issue report limit reached' then raise; end if;
  end;
end $$;
reset role;
rollback;
