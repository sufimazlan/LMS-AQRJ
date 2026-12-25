<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Head from '#lib/ui/Head.svelte';
	import NotificationList from '#lib/ui/NotificationList.svelte';
</script>

<svelte:head><title>{m.notify_title()} · AQRJ</title></svelte:head>

<Head title={m.notify_title()} />
<NotificationList />
