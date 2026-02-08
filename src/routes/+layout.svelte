<script lang="ts">
	// ABOUTME: Root layout component for the application.
	// ABOUTME: Imports global styles, renders shared header, and wraps all pages.

	import '../app.css';
	import Header from '$lib/components/Header.svelte';
	import { page } from '$app/state';

	let { children }: { children: any } = $props();
</script>

<Header currentPath={page.url.pathname} />
{@render children()}
