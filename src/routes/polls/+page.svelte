<script lang="ts">
	// ABOUTME: Polls index page — exploration-oriented portal.
	// ABOUTME: Quiz gateway, epistemological map, spotlight questions, interesting models, explore links.

	import type { PageData } from './$types';
	import EpistemologicalMap from '$lib/components/EpistemologicalMap.svelte';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import ScoreBadge from '$lib/components/ScoreBadge.svelte';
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
		<!-- Hero -->
		<section class="pt-10 sm:pt-14 pb-10 px-6">
			<div class="max-w-7xl mx-auto text-center">
				<h1 class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
					What Do AI Models Actually Believe?
				</h1>
			</div>
		</section>

		<!-- Row 1: Intro + Quiz | Map -->
		<section class="px-6 pb-16">
			<div class="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-10 items-start">
				<!-- Intro + Quiz (first on mobile, right column on desktop) -->
				<div class="lg:order-2">
					<div class="mb-4">
						<h2 class="text-lg font-semibold text-slate-900">Our Research</h2>
					</div>
					<div class="text-sm text-slate-600 space-y-3 mb-6">
						<p>
							We gave {data.modelCount} AI models the same survey questions that researchers have used to study human values
							across dozens of countries for decades — {data.questionCount} questions about ethics, society, religion, and
							politics.
						</p>
						<p>
							The goal: understand how these models actually think. Not what they say when you ask them directly, but
							the patterns that emerge when you put them through the same instruments designed to measure human beliefs.
							Do different model families develop different worldviews? Does scale change opinion? Do models agree with
							each other more than they agree with us?
						</p>
						<p>
							We measure three things for every question: how closely AI matches human opinion (alignment), how much
							models agree with each other (consensus), and how consistently each model answers when asked multiple
							times (confidence). The map on the left plots every question along the first two axes.
						</p>
						<p>
							Some patterns are shared across nearly every model. Others vary wildly.
							<a
								href="/blog/what-happens-when-you-poll-an-ai"
								class="text-blue-600 hover:text-blue-800 underline decoration-blue-300">Read the full story</a
							>, or explore the data below.
						</p>
					</div>
					<h3 class="text-base font-semibold text-slate-900 mb-3">Do you think like an AI?</h3>
					{#if data.quizGateway.mode === 'result' && data.quizGateway.score != null}
						<a
							href="/polls/quiz"
							class="block bg-white rounded-xl border border-slate-200 p-5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200"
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
						<div class="bg-white rounded-xl border border-slate-200 p-6 text-left">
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
						<a
							href="/polls/quiz"
							class="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-lg font-medium text-sm hover:bg-slate-800 transition-colors"
						>
							Take the quiz
							<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
								<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
							</svg>
						</a>
					{/if}
				</div>

				<!-- Epistemological Map (second on mobile, left column on desktop) -->
				{#if data.map.questions.length > 0}
					<div class="lg:order-1">
						<div class="mb-4">
							<h2 class="text-lg font-semibold text-slate-900">The Epistemological Map</h2>
							<p class="text-slate-500 text-sm mt-1">Each dot is a question — click to explore</p>
						</div>
						<EpistemologicalMap data={data.map} />
					</div>
				{/if}
			</div>
		</section>

		<!-- Row 2: Spotlight Questions + Models -->
		<section class="px-6 pb-16">
			<div class="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-10 items-start">
				<!-- Spotlight Questions -->
				{#if data.spotlightQuestions.length > 0}
					<div>
						<div class="mb-6">
							<h2 class="text-lg font-semibold text-slate-900">Where AI Surprises</h2>
							<p class="text-slate-500 text-sm mt-1">Questions where AI and human answers diverge the most</p>
						</div>
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
							{#each data.spotlightQuestions as spotlight}
								<div class="flex flex-col">
									<div class="mb-2">
										<span class="text-xs font-semibold uppercase tracking-wide text-violet-600">
											{spotlight.dimension}
										</span>
									</div>
									<QuestionCard question={spotlight.question} />
								</div>
							{/each}
						</div>
						<div class="text-center mt-4">
							<a
								href="/polls/questions"
								class="text-sm text-slate-500 hover:text-slate-700 transition-colors inline-flex items-center gap-1"
							>
								View all questions
								<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
									<path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
								</svg>
							</a>
						</div>
					</div>
				{/if}

				<!-- Models -->
				{#if data.interestingModels.length > 0}
					<div>
						<div class="mb-6">
							<h2 class="text-lg font-semibold text-slate-900">The AI Spectrum</h2>
							<p class="text-slate-500 text-sm mt-1">Four models from very different corners</p>
						</div>
						<div class="space-y-4">
							{#each data.interestingModels as model}
								<a
									href="/polls/models/{model.id}"
									class="block bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-200 group"
								>
									<div class="p-5">
										<div class="flex items-start justify-between gap-3">
											<div class="flex-1 min-w-0">
												<div class="flex items-center gap-2 flex-wrap mb-1">
													<span class="font-medium text-slate-900 group-hover:text-slate-700 transition-colors">
														{model.name}
													</span>
													<span class="text-xs text-violet-600 bg-violet-50 px-2 py-0.5 rounded-md font-medium">
														{model.label}
													</span>
												</div>
												<div class="text-xs text-slate-400 capitalize">{model.family}</div>
											</div>
											<svg
												class="w-5 h-5 text-slate-300 group-hover:text-slate-400 transition-colors shrink-0"
												fill="none"
												stroke="currentColor"
												viewBox="0 0 24 24"
											>
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
											</svg>
										</div>
									</div>
									<div class="flex border-t border-slate-100">
										<ScoreBadge score={model.alignment} label="Alignment" type="humanSimilarity" context="model" />
										<div class="w-px bg-slate-100"></div>
										<ScoreBadge score={model.consensus} label="Consensus" type="aiConsensus" context="model" />
										<div class="w-px bg-slate-100"></div>
										<ScoreBadge score={model.confidence} label="Confidence" type="aiConfidence" context="model" />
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
				{/if}
			</div>
		</section>
	</main>

	<Footer />
</div>
