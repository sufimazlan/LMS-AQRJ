-- The parts of Supabase that the migrations expect, just enough for the demo and the
-- local database tests. Never run this on a real project.
do $$ begin
	create role anon nologin;
	create role authenticated nologin;
	create role service_role nologin bypassrls;
exception when duplicate_object then null; end $$;

create schema if not exists extensions;
create schema auth;
create table auth.users (
	id uuid primary key default gen_random_uuid(),
	email text unique,
	email_confirmed_at timestamptz,
	raw_user_meta_data jsonb default '{}'
);
create function auth.uid() returns uuid language sql stable as $$
	select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid;
$$;

create schema storage;
create table storage.buckets (
	id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
	id uuid primary key default gen_random_uuid(), bucket_id text, name text, data bytea, type text,
	unique (bucket_id, name)
);
alter table storage.objects enable row level security;

grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant select, insert on storage.objects to authenticated;
