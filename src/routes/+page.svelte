<script lang="ts">
	// ABOUTME: Homepage with blog listing and sidebar.
	// ABOUTME: Blog posts on the left, quiz widget and random questions on the right.

	import Footer from '$lib/components/Footer.svelte';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import type { PageData } from './$types';

	let { data } = $props<{ data: PageData }>();

	type MdModule = { default: typeof import('svelte').SvelteComponent };

	const previewModules = import.meta.glob('./blog/*/preview.md', { eager: true }) as Record<string, MdModule>;
	const contentModules = import.meta.glob('./blog/*/content.md', { eager: true }) as Record<string, MdModule>;

	function getListingComponent(slug: string) {
		return previewModules[`./blog/${slug}/preview.md`]?.default ?? contentModules[`./blog/${slug}/content.md`]?.default;
	}

	function hasPreview(slug: string) {
		return `./blog/${slug}/preview.md` in previewModules;
	}
</script>

<svelte:head>
	<title>Qualia Garden — AI Psychology & Welfare Research</title>
	<meta
		name="description"
		content="Exploring AI psychology, welfare, consciousness, and rights through research, writing, and systematic opinion polling."
	/>
</svelte:head>

<div class="min-h-screen">
	<div class="max-w-6xl mx-auto px-6 pt-10 sm:pt-14 pb-12 sm:pb-16">
		<div class="flex flex-col lg:flex-row gap-12">
			<!-- Blog listing (left column) -->
			<main class="lg:w-2/3 min-w-0">
				{#each data.posts as post, idx (post.slug)}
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
							<div class="mt-3 flex items-center gap-3 text-slate-400 text-sm">
								{#if post.author}
									<span>{post.author}</span>
									<span class="text-slate-300">&middot;</span>
								{/if}
								<time>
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

					{#if idx < data.posts.length - 1}
						<hr class="my-16 border-slate-200" />
					{/if}
				{/each}
			</main>

			<!-- Sidebar (right column) -->
			<aside class="lg:w-1/3">
				<div class="space-y-8">
					<!-- Quiz widget -->
					<section>
						<h3 class="text-base font-semibold text-slate-900 mb-3">Do you think like an AI?</h3>

						{#if data.quizGateway.mode === 'result' && data.quizGateway.score != null}
							<a
								href="/polls/quiz"
								class="block bg-white rounded-xl border border-slate-200 p-5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
							>
								<div class="text-center mb-3">
									<span class="text-4xl font-bold text-slate-900">{Math.round(data.quizGateway.score)}</span>
									<p class="text-sm font-medium text-slate-600 mt-1">{data.quizGateway.scoreLabel}</p>
								</div>

								<div>
									<div class="flex items-center justify-between text-xs text-slate-500 mb-1">
										<span class="font-medium text-blue-500">AI</span>
										<span class="font-medium text-emerald-500">Human</span>
									</div>
									<div class="relative h-3 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400">
										<div
											class="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-slate-300"
											style="left: clamp(0%, calc({data.quizGateway.score}% - 8px), calc(100% - 16px))"
										></div>
									</div>
								</div>

								{#if data.quizGateway.topMatch}
									<div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
										<span class="text-xs text-slate-500">Top match</span>
										<div class="text-right">
											<span class="text-sm font-medium text-slate-800">{data.quizGateway.topMatch.modelName}</span>
											<span class="text-xs text-slate-400 ml-1">{data.quizGateway.topMatch.agreementRate}%</span>
										</div>
									</div>
								{/if}
							</a>
						{:else if data.quizGateway.question}
							<div class="bg-white rounded-xl border border-slate-200 p-5">
								<p class="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Where do you stand?</p>
								<p class="text-sm font-medium text-slate-800 leading-relaxed mb-4">
									{data.quizGateway.question.text}
								</p>
								<div class="space-y-1.5">
									{#each data.quizGateway.question.options as option, i (i)}
										<a
											href="/polls/quiz?first={data.quizGateway.question.id}:{i + 1}"
											class="block w-full text-left rounded-lg border border-slate-200 py-2 px-3 text-xs text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 transition-all duration-150"
										>
											{option}
										</a>
									{/each}
								</div>
							</div>
						{:else}
							<a
								href="/polls/quiz"
								class="block bg-white rounded-xl border border-slate-200 p-5 text-center hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
							>
								<p class="text-sm text-slate-600 mb-3">
									See how your values compare to AI models and humans worldwide.
								</p>
								<span class="text-sm font-medium text-violet-600">Take the quiz &rarr;</span>
							</a>
						{/if}
					</section>

					<!-- Random poll questions -->
					{#if data.sidebarQuestions.length > 0}
						<section>
							<div class="flex items-center justify-between mb-3">
								<h3 class="text-base font-semibold text-slate-900">From the polls</h3>
								<a href="/polls/questions" class="text-xs text-slate-400 hover:text-blue-600 transition-colors">
									Explore all &rarr;
								</a>
							</div>
							<div class="space-y-4">
								{#each data.sidebarQuestions as question (question.id)}
									<QuestionCard {question} showCategory={true} />
								{/each}
							</div>
						</section>
					{/if}
				</div>
			</aside>
		</div>
	</div>

	<Footer />
</div>
