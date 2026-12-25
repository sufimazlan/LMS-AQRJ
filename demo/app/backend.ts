// The demo's stand-in for Supabase: a real Postgres (PGlite) running in the page, with the
// real migrations and access rules, behind a small copy of the REST interface.
// Everything stays in this browser. Used only by `npm run demo`.
import { PGlite, type Transaction } from '@electric-sql/pglite';
import stubs from './stubs.sql?raw';
import seed from './seed.sql?raw';
import demoSeed from './demo.sql?raw';

const migrations = Object.entries(
	import.meta.glob('./migrations/*.sql', { eager: true, query: '?raw', import: 'default' })
)
	.sort(([a], [b]) => (a < b ? -1 : 1))
	.map(([, sql]) => sql as string);

export const DEMO_URL = 'https://demo.invalid';
const STORE = 'aqrj-demo-3';

type Fn = { args: Map<string, string>; set: boolean; kind: string; name: string };
let functions = new Map<string, Fn>();
let who: string | null = null;
export const actAs = (id: string | null) => (who = id);

const file = (path: string) =>
	new URL(path, (window as unknown as { DEMO_HOME: string }).DEMO_HOME).href;

async function engine() {
	const [pg, initdb, data] = await Promise.all([
		fetch(file('pg/pglite.wasm')).then((r) => r.arrayBuffer()),
		fetch(file('pg/initdb.wasm')).then((r) => r.arrayBuffer()),
		fetch(file('pg/data.wasm')).then((r) => r.blob())
	]);
	return {
		pgliteWasmModule: await WebAssembly.compile(pg),
		initdbWasmModule: await WebAssembly.compile(initdb),
		fsBundle: data
	};
}

async function open(): Promise<PGlite> {
	const options = await engine();
	const keep = await new Promise<boolean>((resolve) => {
		try {
			const request = indexedDB.open('aqrj-probe');
			request.onsuccess = () => (request.result.close(), resolve(true));
			request.onerror = () => resolve(false);
			setTimeout(() => resolve(false), 1500);
		} catch {
			resolve(false);
		}
	});
	if (keep) {
		try {
			const db = await PGlite.create({
				dataDir: `idb://${STORE}`,
				relaxedDurability: true,
				...options
			});
			await db.query('select 1');
			return db;
		} catch (error) {
			console.warn('Demo: keeping data only until the page closes.', error);
		}
	}
	return PGlite.create(options);
}

async function start(): Promise<PGlite> {
	const db = await open();
	const ready = await db.query<{ ok: boolean }>(
		`select to_regclass('public.demo_ready') is not null as ok`
	);
	if (!ready.rows[0].ok) {
		// One transaction, so that a page closed half-way starts again cleanly. The
		// enum value must be committed before it is used, so the first part goes alone.
		const cut = migrations.findIndex((sql) => /add value/.test(sql)) + 1;
		await db.exec(
			`drop schema if exists public, private, auth, storage cascade; create schema public;`
		);
		await db.exec([stubs, ...migrations.slice(0, cut)].join('\n'));
		await db.exec(['begin;', ...migrations.slice(cut), seed, demoSeed].join('\n') + ';commit;');
		await db.exec('create table public.demo_ready (at timestamptz default now())');
	}
	// The practice class began a moment ago, whatever the time is.
	await db.exec(`update public.classes set starts = least(t, time '23:00'), ends = case
			when t < time '20:00' then t + interval '3 hours' else time '23:59' end
		from (select date_trunc('minute', now() at time zone 'Asia/Kuala_Lumpur')::time as t) x
		where id = '00000000-0000-4000-8000-0000000000c5'`);
	const { rows } = await db.query<{
		name: string;
		set: boolean;
		kind: string;
		names: string[] | null;
		types: string[];
	}>(`select p.proname as name, p.proretset as set, t.typtype::text || ':' || t.typname as kind,
			p.proargnames as names,
			array(select format_type(x, null) from unnest(p.proargtypes) with ordinality u(x, n) order by n) as types
		from pg_proc p join pg_type t on t.oid = p.prorettype
		where p.pronamespace = 'public'::regnamespace`);
	functions = new Map(
		rows.map((row) => [
			row.name,
			{
				name: row.name,
				set: row.set,
				kind: row.kind,
				args: new Map(row.types.map((type, i) => [row.names?.[i] ?? '', type]))
			}
		])
	);
	return db;
}

let database: Promise<PGlite> | null = null;
export const boot = () => (database ??= start());

async function run<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
	const db = await boot();
	return db.transaction(async (tx) => {
		const role = who ? 'authenticated' : 'anon';
		await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
			JSON.stringify(who ? { sub: who, role } : { role })
		]);
		await tx.exec(`set local role ${role}`);
		return work(tx);
	});
}

const id = (name: string) => `"${name.trim().replace(/"/g, '')}"`;
const COMPARE: Record<string, string> = {
	eq: '=',
	neq: '<>',
	gt: '>',
	gte: '>=',
	lt: '<',
	lte: '<='
};

function where(params: URLSearchParams, values: unknown[]): string {
	const parts: string[] = [];
	for (const [key, raw] of params) {
		if (['select', 'order', 'limit', 'offset', 'columns'].includes(key)) continue;
		const not = raw.startsWith('not.');
		const [, op, value] = /^(\w+)\.(.*)$/s.exec(not ? raw.slice(4) : raw) ?? [];
		let part: string;
		if (op === 'is')
			part = `${id(key)} is ${value === 'null' ? 'null' : value === 'true' ? 'true' : 'false'}`;
		else if (op === 'in') {
			const list = value
				.slice(1, -1)
				.split(',')
				.filter(Boolean)
				.map((v) => v.replace(/^"|"$/g, ''));
			part = list.length
				? `${id(key)} in (${list.map((v) => `$${values.push(v)}`).join(', ')})`
				: 'false';
		} else part = `${id(key)} ${COMPARE[op]} $${values.push(value)}`;
		parts.push(not ? `not (${part})` : part);
	}
	return parts.length ? ` where ${parts.join(' and ')}` : '';
}

const columns = (params: URLSearchParams) =>
	(params.get('select') ?? '*')
		.split(',')
		.map((c) => (c.trim() === '*' ? '*' : id(c)))
		.join(', ');

const reply = (body: unknown, status = 200) =>
	new Response(status === 204 ? null : JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' }
	});

async function rest(url: URL, init: RequestInit): Promise<Response> {
	const name = url.pathname.replace('/rest/v1/', '');
	const params = url.searchParams;
	const headers = new Headers(init.headers);
	const body = init.body ? JSON.parse(init.body as string) : null;
	const values: unknown[] = [];

	const result = await run(async (tx) => {
		const one = async (sql: string) => (await tx.query<{ v: unknown }>(sql, values)).rows[0]?.v;

		if (name.startsWith('rpc/')) {
			const fn = functions.get(name.slice(4));
			if (!fn) throw Object.assign(new Error('No such function'), { code: 'PGRST202' });
			const args = Object.entries(body ?? {}).map(([key, value]) => {
				values.push(value);
				return `${id(key)} => $${values.length}::${fn.args.get(key)}`;
			});
			const call = `public.${id(fn.name)}(${args.join(', ')})`;
			if (fn.set) return one(`select coalesce(json_agg(t), '[]') as v from ${call} t`);
			if (fn.kind.endsWith(':void')) {
				await tx.query(`select ${call}`, values);
				return null;
			}
			return one(`select to_json(${call}) as v`);
		}

		const table = `public.${id(name)}`;
		if ((init.method ?? 'GET') === 'GET') {
			const filter = where(params, values);
			const order = (params.get('order') ?? '')
				.split(',')
				.filter(Boolean)
				.map((part) => {
					const [column, ...rest] = part.split('.');
					return `${id(column)} ${rest.includes('desc') ? 'desc' : 'asc'}`;
				})
				.join(', ');
			return one(
				`select coalesce(json_agg(t), '[]') as v from (select ${columns(params)} from ${table}${filter}
					${order ? `order by ${order}` : ''}
					${params.has('limit') ? `limit ${Number(params.get('limit'))}` : ''}
					${params.has('offset') ? `offset ${Number(params.get('offset'))}` : ''}) t`
			);
		}

		const keys = Object.keys(Array.isArray(body) ? body[0] : body);
		const source = `json_populate_record(null::${table}, $${values.push(JSON.stringify(Array.isArray(body) ? body[0] : body))}::text::json)`;
		const back = headers.get('Prefer')?.includes('return=representation');
		const returning = back ? ` returning ${columns(params)}` : '';
		const sql =
			init.method === 'POST'
				? `insert into ${table} (${keys.map(id).join(', ')}) select ${keys.map(id).join(', ')} from ${source}${returning}`
				: `update ${table} set (${keys.map(id).join(', ')}) = (select ${keys.map((k) => `r.${id(k)}`).join(', ')} from ${source} r)${where(params, values)}${returning}`;
		const { rows } = await tx.query(sql, values);
		return back ? rows : null;
	});

	if (headers.get('Accept')?.includes('vnd.pgrst.object')) {
		const rows = name.startsWith('rpc/') ? [result] : (result as unknown[]);
		return rows.length === 1
			? reply(rows[0])
			: reply({ code: 'PGRST116', message: `${rows.length} rows` }, 406);
	}
	return result === undefined ? reply(null, 204) : reply(result);
}

async function storage(url: URL, init: RequestInit): Promise<Response> {
	const [bucket, ...rest] = url.pathname
		.replace(/^\/storage\/v1\/object\/(authenticated\/)?/, '')
		.split('/');
	const name = rest.join('/');
	return run(async (tx) => {
		if (init.method === 'POST') {
			const blob = new Blob([init.body as Blob]);
			await tx.query(
				'insert into storage.objects (bucket_id, name, data, type) values ($1, $2, $3, $4)',
				[
					bucket,
					name,
					new Uint8Array(await blob.arrayBuffer()),
					new Headers(init.headers).get('Content-Type')
				]
			);
			return reply({ Key: name });
		}
		const { rows } = await tx.query<{ data: Uint8Array<ArrayBuffer>; type: string }>(
			'select data, type from storage.objects where bucket_id = $1 and name = $2',
			[bucket, name]
		);
		if (!rows[0]?.data) return reply({ message: 'Not found' }, 404);
		return new Response(rows[0].data, { headers: { 'Content-Type': rows[0].type } });
	});
}

/** Answers the app's own requests; everything else goes to the network. */
export async function demoFetch(
	input: RequestInfo | URL,
	init: RequestInit = {}
): Promise<Response> {
	const url = new URL(input instanceof Request ? input.url : String(input), location.href);
	try {
		if (url.pathname.startsWith('/storage/')) return await storage(url, init);
		return await rest(url, init);
	} catch (error) {
		const { code, message } = error as { code?: string; message: string };
		if (!code) console.error('Demo backend', url.pathname, error);
		return reply(
			{ code: code ?? 'XX000', message, details: null, hint: null },
			code === '42501' ? 403 : 400
		);
	}
}

/** Throws the demo data away and starts again. */
export async function startAgain(): Promise<void> {
	const db = await boot();
	await db.exec('drop table if exists public.demo_ready');
	await db.close().catch(() => {});
	indexedDB.deleteDatabase(`/pglite/${STORE}`);
}
