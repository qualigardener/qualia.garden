<script lang="ts">
	// ABOUTME: Layout component for blog posts.
	// ABOUTME: Renders hero with back link, head tags, prose wrapper, and footer.

	import type { Snippet } from 'svelte';
	import Footer from '$lib/components/Footer.svelte';

	interface Props {
		title: string;
		description: string;
		subtitle?: string;
		date?: string;
		children: Snippet;
		[key: string]: unknown;
	}

	let { title, description, subtitle, date, children, ..._ }: Props = $props();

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

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<div class="bg-slate-900 py-12 sm:py-20 px-6">
		<div class="max-w-3xl mx-auto">
			<a
				href="/blog"
				class="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-300 transition-colors mb-6"
			>
				<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
					<path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
				</svg>
				Blog
			</a>
			<h1 class="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">{title}</h1>
			{#if subtitle || formattedDate}
				<div class="mt-4 flex items-center gap-3 text-slate-400">
					{#if subtitle}
						<span class="text-lg">{subtitle}</span>
					{/if}
					{#if subtitle && formattedDate}
						<span class="text-slate-600">·</span>
					{/if}
					{#if formattedDate}
						<time class="text-sm">{formattedDate}</time>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	<main class="py-12 sm:py-16 max-w-3xl mx-auto px-6 prose">
		{@render children()}
	</main>

	<Footer />
</div>
