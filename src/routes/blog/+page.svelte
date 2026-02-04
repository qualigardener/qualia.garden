<script lang="ts">
	// ABOUTME: Blog index page listing all posts.
	// ABOUTME: Shows post titles, dates, and descriptions with links.

	import Footer from '$lib/components/Footer.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Blog — Qualia Garden</title>
	<meta name="description" content="Essays exploring AI values, opinions, and how they compare to human survey data." />
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<div class="bg-slate-900 py-16 px-6">
		<div class="max-w-3xl mx-auto">
			<h1 class="text-3xl sm:text-4xl font-bold text-white">Blog</h1>
			<p class="text-slate-400 mt-2 text-lg">Essays on AI values and opinions.</p>
		</div>
	</div>

	<main class="py-12 sm:py-16">
		<div class="max-w-3xl mx-auto px-6 space-y-8">
			{#each data.posts as post (post.slug)}
				<a href="/blog/{post.slug}" class="block group">
					<article class="bg-white rounded-xl border border-slate-200 p-6 transition-colors hover:border-slate-300">
						<time class="text-sm text-slate-400"
							>{new Date(post.date).toLocaleDateString('en-US', {
								year: 'numeric',
								month: 'long',
								day: 'numeric'
							})}</time
						>
						<h2 class="text-xl font-bold text-slate-900 mt-1 group-hover:text-blue-600 transition-colors">
							{post.title}
						</h2>
						<p class="text-slate-600 mt-2 leading-relaxed">{post.description}</p>
					</article>
				</a>
			{/each}
		</div>
	</main>

	<Footer />
</div>
