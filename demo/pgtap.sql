-- The few pgTAP functions our tests use, so that `npm run test:db` needs no Docker.
create table public.tap_results (n serial primary key, ok boolean, label text, info text);
grant all on public.tap_results to public;
grant usage on sequence public.tap_results_n_seq to public;
create function public.plan(n integer) returns text language sql as $$ select '1..' || n $$;
create function public.finish() returns setof text language sql as $$ select ''::text where false $$;
create function public.ok(v boolean, l text default '') returns text language plpgsql as $$
begin insert into public.tap_results (ok, label) values (coalesce(v, false), l); return ''; end $$;
create function public.is(a anyelement, b anyelement, l text default '') returns text language plpgsql as $$
begin insert into public.tap_results (ok, label, info)
	values (a is not distinct from b, l, format('got %s, wanted %s', a, b)); return ''; end $$;
create function public.is(a text, b text, l text) returns text language plpgsql as $$ begin insert into public.tap_results (ok, label, info) values (a is not distinct from b, l, format('got %s, wanted %s', a, b)); return ''; end $$;
create function public.throws_ok(q text, code text, msg text, l text) returns text language plpgsql as $$
begin
	begin execute q; exception when others then
		return public.ok(code is null or sqlstate = code, l || ' [' || sqlstate || ' ' || sqlerrm || ']');
	end;
	return public.ok(false, l || ' [no error]');
end $$;
create function public.lives_ok(q text, l text) returns text language plpgsql as $$
begin
	begin execute q; exception when others then return public.ok(false, l || ' [' || sqlerrm || ']'); end;
	return public.ok(true, l);
end $$;
