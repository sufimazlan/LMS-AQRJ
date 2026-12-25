<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import NotificationList from '#lib/ui/NotificationList.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
</script>

<svelte:head><title>{m.notify_title()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl">
	<PageHead title={m.notify_title()} back={resolve('/(app)/(dilindungi)/urus')} />
	<NotificationList />
</div>
