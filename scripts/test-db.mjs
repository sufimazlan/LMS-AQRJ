// Runs supabase/tests/*.sql on PGlite (Postgres compiled to WebAssembly): no Docker needed.
//   npm run test:db
// GitHub still runs the same files on the real Supabase image.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

/** @param {string} path */
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
/** @param {string} dir */
const list = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url)).sort();

let failed = 0;
for (const file of list('supabase/tests')) {
	const db = new PGlite();
	await db.exec(read('demo/stubs.sql'));
	for (const name of list('supabase/migrations'))
		await db.exec(read(`supabase/migrations/${name}`));
	await db.exec(read('demo/pgtap.sql'));

	const sql = read(`supabase/tests/${file}`)
		.replace(/^create extension.*$/gm, '')
		.replace(/^rollback;\s*$/gm, '');
	try {
		await db.exec(sql);
	} catch (error) {
		failed += 1;
		console.error(`${file}: stopped. ${error instanceof Error ? error.message : error}`);
		await db.close();
		continue;
	}
	const { rows } = await db.query('select ok, label, info from public.tap_results order by n');
	const planned = Number(/plan\((\d+)\)/.exec(sql)?.[1]);
	const bad = rows.filter((row) => !row.ok);
	for (const row of bad) console.error(`  not ok: ${row.label} ${row.info ?? ''}`);
	if (planned !== rows.length) console.error(`  planned ${planned}, ran ${rows.length}`);
	if (bad.length > 0 || planned !== rows.length) failed += 1;
	console.log(`${file}: ${rows.length - bad.length} of ${rows.length} passed`);
	await db.close();
}
process.exit(failed ? 1 : 0);
