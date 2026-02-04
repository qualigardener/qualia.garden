<script lang="ts">
	// ABOUTME: Layout component for blog posts.
	// ABOUTME: Renders hero with back link, head tags, prose wrapper, and footer.

	import type { Snippet } from 'svelte';
	import Footer from '$lib/components/Footer.svelte';

	interface Props {
		title: string;
		description: string;
		author?: string;
		date?: string;
		children: Snippet;
		[key: string]: unknown;
	}

	let { title, description, author, date, children, ..._ }: Props = $props();

	const formattedDate = $derived(
		date
			? new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
					year: 'numeric',
					month: 'long',
					day: 'numeric'
				})
			: null
	);
</script>

<svelte:head>
	<title>{title} — Qualia Garden</title>
	<meta name="description" content={description} />
</svelte:head>

<div class="min-h-screen">
	<header class="max-w-3xl mx-auto px-6 pt-10 sm:pt-14 pb-8">
		<h1 class="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">{title}</h1>
		{#if author || formattedDate}
			<div class="mt-3 flex items-center gap-3 text-slate-400 text-sm">
				{#if author}
					<span>{author}</span>
				{/if}
				{#if author && formattedDate}
					<span class="text-slate-300">·</span>
				{/if}
				{#if formattedDate}
					<time>{formattedDate}</time>
				{/if}
			</div>
		{/if}
	</header>

	<main class="pb-12 sm:pb-16 max-w-3xl mx-auto px-6 prose">
		{@render children()}
	</main>

	<Footer />
</div>
