<script lang="ts">
	// ABOUTME: Blog index page with inline post previews.
	// ABOUTME: Uses preview.md if available, otherwise falls back to full content.md.

	import Footer from '$lib/components/Footer.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type MdModule = { default: typeof import('svelte').SvelteComponent };

	const previewModules = import.meta.glob('./*/preview.md', { eager: true }) as Record<string, MdModule>;
	const contentModules = import.meta.glob('./*/content.md', { eager: true }) as Record<string, MdModule>;

	function getListingComponent(slug: string) {
		return previewModules[`./${slug}/preview.md`]?.default ?? contentModules[`./${slug}/content.md`]?.default;
	}

	function hasPreview(slug: string) {
		return `./${slug}/preview.md` in previewModules;
	}
</script>

<svelte:head>
	<title>Blog — Qualia Garden</title>
	<meta name="description" content="Essays exploring AI values, opinions, and how they compare to human survey data." />
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<div class="bg-slate-900 py-12 sm:py-20 px-6">
		<div class="max-w-3xl mx-auto">
			<h1 class="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">Blog</h1>
			<p class="text-slate-400 mt-4 text-lg">Essays on AI values and opinions.</p>
		</div>
	</div>

	<main class="py-12 sm:py-16">
		<div class="max-w-3xl mx-auto px-6">
			{#each data.posts as post (post.slug)}
				{@const ListingComponent = getListingComponent(post.slug)}
				<article>
					<header class="mb-8">
						<a href="/blog/{post.slug}" class="group">
							<h2
								class="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight group-hover:text-blue-600 transition-colors"
							>
								{post.title}
							</h2>
						</a>
						<div class="mt-3 flex items-center gap-3 text-slate-400">
							{#if post.subtitle}
								<span class="text-base">{post.subtitle}</span>
								<span class="text-slate-300">·</span>
							{/if}
							<time class="text-sm">
								{new Date(post.date + 'T00:00:00').toLocaleDateString('en-US', {
									year: 'numeric',
									month: 'long',
									day: 'numeric'
								})}
							</time>
						</div>
					</header>

					{#if ListingComponent}
						<div class="prose">
							<ListingComponent data={data.postData} />
						</div>
					{:else}
						<p class="text-slate-600 leading-relaxed">{post.description}</p>
					{/if}

					{#if hasPreview(post.slug)}
						<a
							href="/blog/{post.slug}"
							class="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium transition-colors mt-8"
						>
							Continue reading
							<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
							</svg>
						</a>
					{/if}
				</article>

				{#if data.posts.indexOf(post) < data.posts.length - 1}
					<hr class="my-16 border-slate-200" />
				{/if}
			{/each}
		</div>
	</main>

	<Footer />
</div>
