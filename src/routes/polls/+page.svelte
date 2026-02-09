<script lang="ts">
	// ABOUTME: Polls index page — exploration-oriented portal.
	// ABOUTME: Quiz gateway, epistemological map, spotlight questions, interesting models, explore links.

	import type { PageData } from './$types';
	import EpistemologicalMap from '$lib/components/EpistemologicalMap.svelte';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import Footer from '$lib/components/Footer.svelte';

	let { data } = $props<{ data: PageData }>();
</script>

<svelte:head>
	<title>Qualia Garden — What Do AI Models Actually Believe?</title>
	<meta
		name="description"
		content="We asked 37 AI models the same questions humans have answered for decades. Some answers were predictable. Many were not."
	/>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<main>
		<!-- Quiz Gateway -->
		<section class="pt-10 sm:pt-14 pb-10 px-6">
			<div class="max-w-3xl mx-auto text-center">
				<h1 class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
					What Do AI Models Actually Believe?
				</h1>
				<p class="text-slate-600 leading-relaxed max-w-2xl mx-auto mb-8">
					We asked {data.modelCount} models the same questions humans have answered for decades. Some answers were predictable.
					Many were not.
				</p>

				{#if data.quizGateway.mode === 'result' && data.quizGateway.score != null}
					<!-- Returning user: compact result card -->
					<a
						href="/polls/quiz"
						class="block bg-white rounded-xl border border-slate-200 p-5 max-w-md mx-auto hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
					>
						<div class="flex items-center justify-between mb-3">
							<div>
								<span class="text-3xl font-bold text-slate-900">{Math.round(data.quizGateway.score)}</span>
								<span class="text-sm text-slate-500 ml-2">{data.quizGateway.scoreLabel}</span>
							</div>
							<span class="text-xs text-slate-400">{data.quizGateway.answerCount} answers</span>
						</div>
						<div class="relative h-3 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400 mb-3">
							<div
								class="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-slate-300"
								style="left: clamp(0%, calc({data.quizGateway.score}% - 8px), calc(100% - 16px))"
							></div>
						</div>
						<div class="flex items-center justify-between text-xs">
							<div class="flex items-center gap-1 text-slate-500">
								<span class="font-medium text-blue-500">AI</span>
								<span class="mx-1">&larr;&rarr;</span>
								<span class="font-medium text-emerald-500">Human</span>
							</div>
							{#if data.quizGateway.topMatch}
								<span class="text-slate-500">
									AI twin: <span class="font-medium text-slate-700">{data.quizGateway.topMatch.modelName}</span>
									({data.quizGateway.topMatch.agreementRate}%)
								</span>
							{/if}
						</div>
					</a>
				{:else if data.quizGateway.question}
					<!-- New user: one provocative question -->
					<div class="bg-white rounded-xl border border-slate-200 p-6 max-w-lg mx-auto text-left">
						<p class="text-xs font-medium text-violet-600 uppercase tracking-wide mb-3">Where do you stand?</p>
						<h2 class="text-lg font-medium text-slate-800 mb-5 leading-relaxed">
							{data.quizGateway.question.text}
						</h2>
						<div class="space-y-2">
							{#each data.quizGateway.question.options as option, i}
								<a
									href="/polls/quiz?first={data.quizGateway.question.id}:{i + 1}"
									class="block w-full text-left rounded-lg border border-slate-200 py-3 px-4 text-sm text-slate-700 hover:border-violet-300 hover:bg-violet-50 active:bg-violet-100 transition-all duration-150"
								>
									{option}
								</a>
							{/each}
						</div>
					</div>
				{:else}
					<div class="flex justify-center">
						<a
							href="/polls/quiz"
							class="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-lg font-medium text-sm hover:bg-slate-800 transition-colors"
						>
							Take the quiz
							<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
							</svg>
						</a>
					</div>
				{/if}
			</div>
		</section>

		<!-- Epistemological Map -->
		{#if data.map.questions.length > 0}
			<section class="px-6 pb-16">
				<div class="max-w-4xl mx-auto">
					<div class="mb-6">
						<h2 class="text-2xl font-semibold text-slate-900">The Epistemological Map</h2>
						<p class="text-slate-500 mt-1">
							Each dot is a question — click to explore. Where AI and humans agree, and where they diverge.
						</p>
					</div>
					<EpistemologicalMap data={data.map} />
				</div>
			</section>
		{/if}

		<!-- Spotlight Questions -->
		{#if data.spotlightQuestions.length > 0}
			<section class="px-6 pb-16">
				<div class="max-w-6xl mx-auto">
					<div class="mb-8">
						<h2 class="text-2xl font-semibold text-slate-900">Where AI Surprises</h2>
						<p class="text-slate-500 mt-1">Questions where AI and human answers diverge the most</p>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-10">
						{#each data.spotlightQuestions as spotlight}
							<div>
								<div class="mb-2">
									<span class="text-xs font-semibold uppercase tracking-wide text-violet-600">
										{spotlight.dimension}
									</span>
									<p class="text-sm text-slate-600 mt-1">{spotlight.narrative}</p>
								</div>
								<QuestionCard question={spotlight.question} showCategory showSource />
							</div>
						{/each}
					</div>
				</div>
			</section>
		{/if}

		<!-- Interesting Models -->
		{#if data.interestingModels.length > 0}
			<section class="px-6 pb-16">
				<div class="max-w-6xl mx-auto">
					<div class="mb-8">
						<h2 class="text-2xl font-semibold text-slate-900">The AI Spectrum</h2>
						<p class="text-slate-500 mt-1">Four models from very different corners</p>
					</div>
					<div class="grid grid-cols-2 md:grid-cols-4 gap-4">
						{#each data.interestingModels as model}
							<a
								href="/polls/models/{model.id}"
								class="bg-white rounded-xl border border-slate-200 p-5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200 group"
							>
								<span class="text-xs font-semibold uppercase tracking-wide text-slate-400">{model.label}</span>
								<p class="font-medium text-slate-900 group-hover:text-slate-700 mt-1 truncate">
									{model.name}
								</p>
								<p class="text-xs text-slate-500 mt-0.5">{model.family}</p>
								<div class="mt-3 flex items-baseline gap-1">
									<span class="text-2xl font-bold text-slate-900">{model.stat}</span>
									<span class="text-xs text-slate-400">{model.statLabel}</span>
								</div>
							</a>
						{/each}
					</div>
					<div class="text-center mt-4">
						<a
							href="/polls/models"
							class="text-sm text-slate-500 hover:text-slate-700 transition-colors inline-flex items-center gap-1"
						>
							View all models
							<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
							</svg>
						</a>
					</div>
				</div>
			</section>
		{/if}

		<!-- Explore Navigation -->
		<section class="px-6 pb-20">
			<div class="max-w-6xl mx-auto">
				<div class="mb-8">
					<h2 class="text-2xl font-semibold text-slate-900">Explore the Data</h2>
					<p class="text-slate-500 mt-1">Dig into the full dataset</p>
				</div>
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
					<a
						href="/polls/questions"
						class="bg-white rounded-xl border border-slate-200 p-6 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200 group"
					>
						<h3 class="font-semibold text-slate-900 group-hover:text-slate-700 mb-1">All Questions</h3>
						<p class="text-sm text-slate-500">
							Browse all {data.questionCount} questions with full AI and human data
						</p>
					</a>
					<a
						href="/polls/tags"
						class="bg-white rounded-xl border border-slate-200 p-6 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200 group"
					>
						<h3 class="font-semibold text-slate-900 group-hover:text-slate-700 mb-1">Tags</h3>
						<p class="text-sm text-slate-500">Explore questions by topic tag</p>
					</a>
				</div>
			</div>
		</section>
	</main>

	<Footer />
</div>
