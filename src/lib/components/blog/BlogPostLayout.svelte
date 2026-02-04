<script lang="ts">
	// ABOUTME: mdsvex layout component for blog posts.
	// ABOUTME: Renders hero, head tags, prose wrapper, and footer from frontmatter props.

	import type { Snippet } from 'svelte';
	import Footer from '$lib/components/Footer.svelte';

	interface Props {
		title: string;
		description: string;
		subtitle?: string;
		children: Snippet;
		[key: string]: unknown;
	}

	let { title, description, subtitle, children, ..._ }: Props = $props();
</script>

<svelte:head>
	<title>{title} — Qualia Garden</title>
	<meta name="description" content={description} />
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<div class="bg-slate-900 py-16 px-6">
		<div class="max-w-3xl mx-auto">
			<h1 class="text-3xl sm:text-4xl font-bold text-white">{title}</h1>
			{#if subtitle}
				<p class="text-slate-400 mt-2 text-lg">{subtitle}</p>
			{/if}
		</div>
	</div>

	<main class="py-12 sm:py-16 max-w-3xl mx-auto px-6 prose">
		{@render children()}
	</main>

	<Footer />
</div>
