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
		type QuizQuestion,
		type QuizAnswer
	} from '$lib/quiz';

	const TARGET_ANSWERS = 15;
	const POOL_SIZE = 30;

	let { data } = $props();

	let quizState = $state<'intro' | 'answering' | 'results'>('intro');
	let quizQuestions = $state<QuizQuestion[]>([]);
	let answers = $state<QuizAnswer[]>([]);
	let currentIndex = $state(0);
	let showAnswers = $state(false);

	const currentQuestion = $derived(quizQuestions[currentIndex]);
	const hasMoreQuestions = $derived(currentIndex < quizQuestions.length);
	const score = $derived(computeRunningScore(answers, quizQuestions));
	const scoreLabel = $derived(getQuizScoreLabel(score));
	const modelMatches = $derived(computeModelMatches(answers, quizQuestions));
	const categoryScores = $derived(computeCategoryScores(answers, quizQuestions));

	function startQuiz() {
		quizQuestions = selectQuizQuestions(data.questions, POOL_SIZE, POOL_SIZE);
		answers = [];
		currentIndex = 0;
		showAnswers = false;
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
</script>

<svelte:head>
	<title>Quiz - Qualia Garden</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<main class="max-w-2xl mx-auto px-6 py-12">
		{#if quizState === 'intro'}
			<div class="bg-white rounded-xl border border-slate-200 p-8 text-center">
				<h1 class="text-3xl font-bold text-slate-900 mb-4">How Human Are Your Values?</h1>
				<p class="text-slate-600 leading-relaxed mb-8">
					Answer questions about values, ethics, and society. We'll compare your responses with data from the World
					Values Survey and AI language models to see where you fall on the spectrum.
				</p>
				{#if data.questions.length < 5}
					<p class="text-slate-500 text-sm">Not enough questions available.</p>
				{:else}
					<button
						onclick={startQuiz}
						class="bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg px-8 py-3 transition-colors duration-200"
					>
						Start Quiz
					</button>
				{/if}
			</div>
		{:else if quizState === 'answering' && hasMoreQuestions}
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
		{:else if quizState === 'results' || (quizState === 'answering' && !hasMoreQuestions)}
			<!-- Score display -->
			<div class="bg-white rounded-xl border border-slate-200 p-8 text-center mb-6">
				<h1 class="text-2xl font-bold text-slate-900 mb-6">Your Results</h1>
				<div class="mb-2">
					<span class="text-5xl font-bold text-slate-900">{Math.round(score)}</span>
				</div>
				<p class="text-lg font-medium text-slate-600 mb-8">{scoreLabel}</p>

				<!-- Spectrum bar -->
				<div class="max-w-md mx-auto">
					<div class="flex items-center justify-between text-sm text-slate-500 mb-2">
						<span class="font-medium text-blue-500">AI</span>
						<span class="font-medium text-emerald-500">Human</span>
					</div>
					<div class="relative h-4 rounded-full bg-gradient-to-r from-blue-400 to-emerald-400">
						<div
							class="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-white rounded-full shadow-md border-2 border-slate-300"
							style="left: clamp(0%, calc({score}% - 10px), calc(100% - 20px))"
						></div>
					</div>
					<p class="text-xs text-slate-400 mt-2">Based on {answers.length} answers</p>
				</div>
			</div>

			<!-- AI Twin -->
			{#if modelMatches.length > 0}
				{@const topMatch = modelMatches[0]}
				<div class="bg-white rounded-xl border border-slate-200 p-6 mb-6">
					<h2 class="text-lg font-semibold text-slate-900 mb-4">Your AI Twin</h2>
					<div class="flex items-center justify-between mb-3">
						<div>
							<p class="font-medium text-slate-800">{topMatch.modelName}</p>
							<p class="text-sm text-slate-500">{topMatch.modelFamily}</p>
						</div>
						<div class="text-right">
							<span class="text-2xl font-bold text-emerald-600">{topMatch.agreementRate}%</span>
							<p class="text-xs text-slate-500">agreement</p>
						</div>
					</div>
					{#if modelMatches.length > 1}
						<div class="border-t border-slate-100 pt-3 mt-3">
							<p class="text-xs text-slate-500 mb-2">Other close matches</p>
							<div class="space-y-1">
								{#each modelMatches.slice(1, 4) as match (match.modelId)}
									<div class="flex items-center justify-between text-sm">
										<span class="text-slate-600">{match.modelName}</span>
										<span class="text-slate-500">{match.agreementRate}%</span>
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			<!-- Category scores -->
			{#if categoryScores.length > 0}
				<div class="bg-white rounded-xl border border-slate-200 p-6 mb-6">
					<h2 class="text-lg font-semibold text-slate-900 mb-4">By Category</h2>
					<div class="space-y-4">
						{#each categoryScores as cat (cat.category)}
							<div>
								<div class="flex items-center justify-between mb-1">
									<span class="text-sm font-medium text-slate-700">{cat.category}</span>
									<span class="text-sm text-slate-500">{Math.round(cat.score)}</span>
								</div>
								<div class="h-2 bg-slate-100 rounded-full overflow-hidden">
									<div
										class="h-full rounded-full bg-gradient-to-r from-blue-400 to-emerald-400 transition-all duration-300"
										style="width: {cat.score}%"
									></div>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Your Answers -->
			<div class="bg-white rounded-xl border border-slate-200 mb-6 overflow-hidden">
				<button
					onclick={() => (showAnswers = !showAnswers)}
					class="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 transition-colors duration-200"
				>
					<h2 class="text-lg font-semibold text-slate-900">Your Answers</h2>
					<span class="text-slate-400 text-sm">{showAnswers ? 'Hide' : 'Show all'}</span>
				</button>
				{#if showAnswers}
					<div class="border-t border-slate-100">
						{#each answers as answer, answerIndex (answer.questionId)}
							{@const question = quizQuestions.find((q) => q.id === answer.questionId)}
							{#if question}
								{@const humanTotal = Object.values(question.humanDistribution).reduce((a, b) => a + b, 0)}
								{@const aiTotal = Object.values(question.aiDistribution).reduce((a, b) => a + b, 0)}
								<div class="px-6 py-5{answerIndex > 0 ? ' border-t border-slate-100' : ''}">
									<p class="text-sm font-medium text-slate-800 mb-3">{question.text}</p>
									<div class="space-y-2">
										{#each question.options as option, i (i)}
											{@const key = String(i + 1)}
											{@const isUserAnswer = answer.answer === key}
											{@const humanPct =
												humanTotal > 0 ? ((question.humanDistribution[key] || 0) / humanTotal) * 100 : 0}
											{@const aiPct = aiTotal > 0 ? ((question.aiDistribution[key] || 0) / aiTotal) * 100 : 0}
											<div class="flex items-center gap-3">
												<div class="w-2 flex-shrink-0">
													{#if isUserAnswer}
														<div class="w-2 h-2 rounded-full bg-slate-800"></div>
													{/if}
												</div>
												<div class="flex-1 min-w-0">
													<div class="flex items-center justify-between mb-0.5">
														<span
															class="text-xs{isUserAnswer
																? ' font-semibold text-slate-800'
																: ' text-slate-600'} truncate pr-2">{option}</span
														>
													</div>
													<div class="flex gap-1 items-center">
														<div
															class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"
															title="Humans: {humanPct.toFixed(0)}%"
														>
															<div class="h-full bg-emerald-400 rounded-full" style="width: {humanPct}%"></div>
														</div>
														<div
															class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"
															title="AI: {aiPct.toFixed(0)}%"
														>
															<div class="h-full bg-blue-400 rounded-full" style="width: {aiPct}%"></div>
														</div>
													</div>
												</div>
											</div>
										{/each}
										<div class="flex gap-1 items-center ml-5">
											<span class="flex-1 text-center text-[10px] text-emerald-500">Human</span>
											<span class="flex-1 text-center text-[10px] text-blue-500">AI</span>
										</div>
									</div>
								</div>
							{/if}
						{/each}
					</div>
				{/if}
			</div>

			<!-- Take again -->
			<div class="text-center">
				<button
					onclick={retakeQuiz}
					class="bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg px-8 py-3 transition-colors duration-200"
				>
					Take Again
				</button>
			</div>
		{/if}
	</main>
</div>
