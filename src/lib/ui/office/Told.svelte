<script lang="ts">
	import Notice from '#lib/ui/Notice.svelte';
	import type { Act } from './act.svelte.js';

	let { act }: { act: Act } = $props();
</script>

{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
{#if act.message}<Notice tone="success">{act.message}</Notice>{/if}
