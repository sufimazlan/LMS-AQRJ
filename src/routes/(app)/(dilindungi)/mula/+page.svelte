<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { office } from '#lib/office/office.svelte.js';
	import Spinner from '#lib/ui/Spinner.svelte';

	// Where every sign-in and every launch from the home screen lands: staff go
	// to the office, everyone else goes to their lessons.
	$effect(() => {
		void office
			.load()
			.then(() =>
				goto(
					office.isStaff
						? resolve('/(app)/(dilindungi)/urus')
						: resolve('/(app)/(dilindungi)/belajar'),
					{ replace: true }
				)
			);
	});
</script>

<svelte:head><title>AQRJ</title></svelte:head>

<Spinner fullPage />
