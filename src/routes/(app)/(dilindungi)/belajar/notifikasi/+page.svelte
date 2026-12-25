<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import NotificationList from '#lib/ui/NotificationList.svelte';
</script>

<svelte:head><title>{m.notify_title()} · AQRJ</title></svelte:head>

<h1 class="mb-5 text-2xl font-bold">{m.notify_title()}</h1>
<NotificationList />
