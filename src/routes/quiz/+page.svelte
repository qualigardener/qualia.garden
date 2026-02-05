<script lang="ts">
	// ABOUTME: Interactive quiz page "How Human Are Your Values?"
	// ABOUTME: Users answer questions one at a time and see a live human/AI spectrum score.

	import {
		selectQuizQuestions,
		computeRunningScore,
		computeModelMatches,
		computeCategoryScores,
		getQuizScoreLabel,
		type QuizQuestion,
		type QuizAnswer
	} from '$lib/quiz';

	let { data } = $props();

	let quizState = $state<'intro' | 'answering' | 'results'>('intro');
	let quizQuestions = $state<QuizQuestion[]>([]);
	let answers = $state<QuizAnswer[]>([]);
	let currentIndex = $state(0);

	const currentQuestion = $derived(quizQuestions[currentIndex]);
	const progress = $derived(quizQuestions.length > 0 ? (currentIndex / quizQuestions.length) * 100 : 0);
	const score = $derived(computeRunningScore(answers, quizQuestions));
	const scoreLabel = $derived(getQuizScoreLabel(score));
	const modelMatches = $derived(computeModelMatches(answers, quizQuestions));
	const categoryScores = $derived(computeCategoryScores(answers, quizQuestions));

	function startQuiz() {
		quizQuestions = selectQuizQuestions(data.questions);
		answers = [];
		currentIndex = 0;
		quizState = 'answering';
	}

	function answerQuestion(answerKey: string) {
		answers = [...answers, { questionId: currentQuestion.id, answer: answerKey, category: currentQuestion.category }];
		if (currentIndex + 1 >= quizQuestions.length) {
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
					Answer 15 questions about values, ethics, and society. We'll compare your responses with data from the World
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
		{:else if quizState === 'answering'}
			<!-- Progress bar -->
			<div class="w-full h-1.5 bg-slate-200 rounded-full mb-6 overflow-hidden">
				<div class="h-full bg-emerald-500 rounded-full transition-all duration-300" style="width: {progress}%"></div>
			</div>

			<div class="bg-white rounded-xl border border-slate-200 p-6">
				<p class="text-sm text-slate-500 mb-2">
					Question {currentIndex + 1} of {quizQuestions.length}
				</p>
				<h2 class="text-xl font-medium text-slate-800 mb-6">{currentQuestion.text}</h2>

				<div class="space-y-3">
					{#each currentQuestion.options as option, i (i)}
						<button
							onclick={() => answerQuestion(String(i + 1))}
							class="w-full text-left rounded-lg border border-slate-200 py-3 px-4 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 transition-all duration-200"
						>
							{option}
						</button>
					{/each}
				</div>
			</div>

			<!-- Live spectrum bar -->
			{#if answers.length > 0}
				<div class="mt-6 bg-white rounded-xl border border-slate-200 p-4">
					<div class="flex items-center justify-between text-xs text-slate-500 mb-2">
						<span class="font-medium text-blue-500">AI</span>
						<span class="font-medium text-slate-600">{Math.round(score)}</span>
						<span class="font-medium text-emerald-500">Human</span>
					</div>
					<div class="relative h-3 rounded-full overflow-hidden bg-gradient-to-r from-blue-500 to-emerald-500">
						<div
							class="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-md border border-slate-300 transition-all duration-300"
							style="left: clamp(0%, calc({score}% - 8px), calc(100% - 16px))"
						></div>
					</div>
				</div>
			{/if}
		{:else if quizState === 'results'}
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
					<div class="relative h-4 rounded-full overflow-hidden bg-gradient-to-r from-blue-500 to-emerald-500">
						<div
							class="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-white rounded-full shadow-md border border-slate-300 transition-all duration-300"
							style="left: clamp(0%, calc({score}% - 10px), calc(100% - 20px))"
						></div>
					</div>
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
										class="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
										style="width: {cat.score}%"
									></div>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}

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
