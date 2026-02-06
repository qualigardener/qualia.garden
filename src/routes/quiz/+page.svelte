<script lang="ts">
	// ABOUTME: Interactive quiz page "How Human Are Your Values?"
	// ABOUTME: Users answer questions one at a time and see a live human/AI spectrum score.

	import { fade } from 'svelte/transition';
	import {
		selectQuizQuestions,
		computeRunningScore,
		computeModelMatches,
		computeCategoryScores,
		getQuizScoreLabel,
		quizQuestionToStats,
		type QuizQuestion,
		type QuizAnswer
	} from '$lib/quiz';
	import QuestionCard from '$lib/components/QuestionCard.svelte';

	const TARGET_ANSWERS = 10;
	const POOL_SIZE = 30;

	let { data } = $props();

	let quizState = $state<'intro' | 'answering' | 'results'>('intro');
	let quizQuestions = $state<QuizQuestion[]>([]);
	let answers = $state<QuizAnswer[]>([]);
	let currentIndex = $state(0);

	const currentQuestion = $derived(quizQuestions[currentIndex]);
	const hasMoreQuestions = $derived(currentIndex < quizQuestions.length);
	const score = $derived(computeRunningScore(answers, quizQuestions));
	const scoreLabel = $derived(getQuizScoreLabel(score));
	const modelMatches = $derived(computeModelMatches(answers, quizQuestions));
	const categoryScores = $derived(computeCategoryScores(answers, quizQuestions));
	const answerMap = $derived(new Map(answers.map((a) => [a.questionId, a.answer])));
	const uncategorizedQuestions = $derived(
		answers
			.filter((a) => !a.category)
			.map((a) => quizQuestions.find((q) => q.id === a.questionId))
			.filter((q) => q != null)
	);

	function startQuiz() {
		quizQuestions = selectQuizQuestions(data.questions, POOL_SIZE, POOL_SIZE);
		answers = [];
		currentIndex = 0;
		quizState = 'answering';
	}

	function answerQuestion(answerKey: string) {
		answers = [...answers, { questionId: currentQuestion.id, answer: answerKey, category: currentQuestion.category }];
		if (answers.length >= TARGET_ANSWERS || currentIndex + 1 >= quizQuestions.length) {
			quizState = 'results';
		} else {
			currentIndex += 1;
		}
	}

	function skipQuestion() {
		if (currentIndex + 1 >= quizQuestions.length) {
			// No more questions to show — go to results with what we have
			quizState = 'results';
		} else {
			currentIndex += 1;
		}
	}

	function retakeQuiz() {
		startQuiz();
	}

	function categoryId(category: string) {
		return `cat-${category.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;
	}

	function scrollToCategory(category: string) {
		const el = document.getElementById(categoryId(category));
		el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

<svelte:head>
	<title>Quiz - Qualia Garden</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	{#if quizState === 'intro'}
		<main class="max-w-lg mx-auto px-6 py-12">
			<div class="text-center">
				<h1 class="text-3xl font-bold text-slate-900 mb-3">How Human Are Your Values?</h1>
				<p class="text-slate-500 text-sm mb-8">10 questions. About 2 minutes.</p>
				<p class="text-slate-600 leading-relaxed mb-4">
					We polled dozens of AI models on questions from the World Values Survey &mdash; the same questions asked of
					hundreds of thousands of people across the globe.
				</p>
				<p class="text-slate-600 leading-relaxed mb-8">
					Take the quiz to see how your answers compare to both humans and AI, and find out which model thinks most like
					you.
				</p>
				{#if data.questions.length < 5}
					<p class="text-slate-500 text-sm">Not enough questions available.</p>
				{:else}
					<button
						onclick={startQuiz}
						class="bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg px-8 py-3 transition-colors duration-200"
					>
						Start Quiz
					</button>
				{/if}
			</div>
		</main>
	{:else if quizState === 'answering' && hasMoreQuestions}
		<main class="max-w-2xl mx-auto px-6 py-12">
			<!-- Spectrum bar — always visible at top -->
			<div class="bg-white rounded-xl border border-slate-200 p-4 mb-6">
				<div class="flex items-center justify-between text-xs mb-2">
					<span class="font-medium text-blue-500">AI</span>
					<span class="text-slate-400">{answers.length} of {TARGET_ANSWERS}</span>
					<span class="font-medium text-emerald-500">Human</span>
				</div>
				<div class="relative h-3 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400">
					{#if answers.length > 0}
						<div
							class="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-white rounded-full shadow-md border-2 border-slate-300 transition-all duration-500"
							style="left: clamp(0%, calc({score}% - 10px), calc(100% - 20px))"
						></div>
					{:else}
						<div
							class="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-white rounded-full shadow-md border-2 border-dashed border-slate-300"
							style="left: calc(50% - 10px)"
						></div>
					{/if}
				</div>
			</div>

			<!-- Question card -->
			{#key currentIndex}
				<div class="bg-white rounded-xl border border-slate-200 p-6" in:fade={{ duration: 150 }}>
					<h2 class="text-lg font-medium text-slate-800 mb-5 leading-relaxed">{currentQuestion.text}</h2>

					<div class="space-y-2">
						{#each currentQuestion.options as option, i (i)}
							<button
								onclick={() => answerQuestion(String(i + 1))}
								class="w-full text-left rounded-lg border border-slate-200 py-3 px-4 text-sm text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 active:bg-emerald-100 transition-all duration-150"
							>
								{option}
							</button>
						{/each}
					</div>

					<div class="mt-4 flex justify-end">
						<button
							onclick={skipQuestion}
							class="text-sm text-slate-400 hover:text-slate-600 transition-colors duration-150"
						>
							Skip
						</button>
					</div>
				</div>
			{/key}
		</main>
	{:else if quizState === 'results' || (quizState === 'answering' && !hasMoreQuestions)}
		<main class="max-w-6xl mx-auto px-6 py-12">
			<div class="flex gap-8">
				<!-- Left sidebar (sticky) -->
				<div class="w-72 shrink-0">
					<div class="sticky top-8 space-y-4">
						<!-- Score display -->
						<div class="bg-white rounded-xl border border-slate-200 p-6 text-center">
							<h1 class="text-lg font-bold text-slate-900 mb-3">Your Results</h1>
							<div class="mb-1">
								<span class="text-4xl font-bold text-slate-900">{Math.round(score)}</span>
							</div>
							<p class="text-sm font-medium text-slate-600 mb-4">{scoreLabel}</p>

							<div>
								<div class="flex items-center justify-between text-xs text-slate-500 mb-1">
									<span class="font-medium text-blue-500">AI</span>
									<span class="font-medium text-emerald-500">Human</span>
								</div>
								<div class="relative h-3 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400">
									<div
										class="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-slate-300"
										style="left: clamp(0%, calc({score}% - 8px), calc(100% - 16px))"
									></div>
								</div>
								<p class="text-[10px] text-slate-400 mt-1">Based on {answers.length} answers</p>
							</div>
						</div>

						<!-- Categories -->
						{#if categoryScores.length > 0}
							<div class="bg-white rounded-xl border border-slate-200 p-4">
								<h2 class="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Categories</h2>
								<div class="space-y-2">
									{#each categoryScores as cat (cat.category)}
										<button onclick={() => scrollToCategory(cat.category)} class="w-full text-left group">
											<div class="flex items-center justify-between mb-0.5">
												<span class="text-sm text-slate-700 group-hover:text-emerald-600 transition-colors"
													>{cat.category}</span
												>
												<span class="text-xs text-slate-400">{Math.round(cat.score)}</span>
											</div>
											<div class="h-1 bg-slate-100 rounded-full overflow-hidden">
												<div
													class="h-full rounded-full bg-gradient-to-r from-blue-400 to-emerald-400"
													style="width: {cat.score}%"
												></div>
											</div>
										</button>
									{/each}
								</div>
							</div>
						{/if}

						<!-- AI Twin -->
						{#if modelMatches.length > 0}
							{@const topMatch = modelMatches[0]}
							<div class="bg-white rounded-xl border border-slate-200 p-4">
								<h2 class="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Your AI Twin</h2>
								<div class="flex items-center justify-between mb-2">
									<div>
										<p class="text-sm font-medium text-slate-800">{topMatch.modelName}</p>
										<p class="text-xs text-slate-500">{topMatch.modelFamily}</p>
									</div>
									<span class="text-lg font-bold text-purple-600">{topMatch.agreementRate}%</span>
								</div>
								{#if modelMatches.length > 1}
									<div class="border-t border-slate-100 pt-2 mt-2 space-y-1">
										{#each modelMatches.slice(1, 4) as match (match.modelId)}
											<div class="flex items-center justify-between text-xs">
												<span class="text-slate-600">{match.modelName}</span>
												<span class="text-slate-400">{match.agreementRate}%</span>
											</div>
										{/each}
									</div>
								{/if}
							</div>
						{/if}

						<!-- Take again -->
						<button
							onclick={retakeQuiz}
							class="w-full bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg px-6 py-2.5 transition-colors duration-200 text-sm"
						>
							Take Again
						</button>
					</div>
				</div>

				<!-- Right side: question cards -->
				<div class="flex-1 min-w-0">
					{#each categoryScores as cat (cat.category)}
						{@const catQuestions = answers
							.filter((a) => a.category === cat.category)
							.map((a) => quizQuestions.find((q) => q.id === a.questionId))
							.filter((q) => q != null)}
						<div id={categoryId(cat.category)} class="mb-8 scroll-mt-8">
							<h2 class="text-sm font-semibold text-slate-700 mb-3 px-1">{cat.category}</h2>
							<div class="grid grid-cols-2 gap-3">
								{#each catQuestions as question (question.id)}
									<QuestionCard
										question={quizQuestionToStats(question)}
										userAnswer={answerMap.get(question.id)}
										showScores={false}
									/>
								{/each}
							</div>
						</div>
					{/each}

					<!-- Uncategorized questions -->
					{#if uncategorizedQuestions.length > 0}
						<div id="cat-other" class="mb-8 scroll-mt-8">
							<h2 class="text-sm font-semibold text-slate-700 mb-3 px-1">Other</h2>
							<div class="grid grid-cols-2 gap-3">
								{#each uncategorizedQuestions as question (question.id)}
									<QuestionCard
										question={quizQuestionToStats(question)}
										userAnswer={answerMap.get(question.id)}
										showScores={false}
									/>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			</div>
		</main>
	{/if}
</div>
