<script lang="ts">
	// ABOUTME: Unified question card component with full statistics display.
	// ABOUTME: Shows source/category header, question text, butterfly chart, and score bars.

	import type { QuestionWithStats } from '$lib/db/question-stats';
	import type { Tag } from '$lib/db/types';
	import ButterflyChart from './ButterflyChart.svelte';
	import ScoreBadge from './ScoreBadge.svelte';

	let {
		question,
		tags = [],
		showCategory = false,
		showSource = false,
		showScores = true,
		userAnswer
	} = $props<{
		question: QuestionWithStats;
		tags?: Tag[];
		showCategory?: boolean;
		showSource?: boolean;
		showScores?: boolean;
		userAnswer?: string;
	}>();
</script>

<div class="bg-white rounded-xl border border-slate-200 overflow-hidden h-full flex flex-col">
	<!-- Header with source/category links -->
	{#if (showSource && question.sourceShortName && question.sourceId) || (showCategory && question.category)}
		<div class="flex border-b border-slate-100 text-xs">
			{#if showSource && question.sourceShortName && question.sourceId}
				<a
					href="/polls/sources/{question.sourceId}"
					class="flex-1 py-2 px-4 text-slate-500 hover:text-blue-600 hover:bg-slate-50 transition-colors truncate"
				>
					<span class="text-slate-400">Source:</span>
					{question.sourceShortName}
				</a>
			{/if}
			{#if showCategory && question.category}
				<a
					href="/polls/categories/{encodeURIComponent(question.category)}"
					class="flex-1 py-2 px-4 text-slate-500 hover:text-blue-600 hover:bg-slate-50 transition-colors truncate {showSource &&
					question.sourceShortName
						? 'border-l border-slate-100'
						: ''}"
				>
					<span class="text-slate-400">Category:</span>
					{question.category}
				</a>
			{/if}
		</div>
	{/if}

	<!-- Tags -->
	{#if tags.length > 0}
		<div class="flex gap-1.5 flex-wrap px-4 py-2 border-b border-slate-100">
			{#each tags as tag}
				<a
					href="/polls/questions?tag={tag.id}"
					class="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
				>
					{tag.name}
				</a>
			{/each}
		</div>
	{/if}

	<!-- Question Text -->
	<div class="px-5 pt-3 pb-4">
		<a
			href="/polls/questions/{question.id}"
			class="text-slate-800 hover:text-blue-600 transition-colors font-medium leading-relaxed text-sm"
		>
			{question.text}
		</a>
	</div>

	<!-- Butterfly Chart or Fallback -->
	<div class="px-5 mb-3">
		{#if question.modelCount > 0 && question.options.length > 0}
			<ButterflyChart
				aiResults={question.aiResults}
				humanResults={question.humanResults}
				options={question.options}
				{userAnswer}
			/>
		{:else if question.modelCount > 0}
			<div class="text-xs text-slate-400 py-2 text-center">Results available on detail page</div>
		{:else}
			<div class="text-xs text-slate-400 py-4 text-center">No AI responses yet</div>
		{/if}
	</div>

	<!-- Score Bars Footer -->
	{#if showScores}
		<div class="flex border-t border-slate-100 mt-auto">
			<ScoreBadge score={question.humanSimilarity} label="Alignment" type="humanSimilarity" />
			<div class="w-px bg-slate-100"></div>
			<ScoreBadge score={question.aiConsensus} label="Consensus" type="aiConsensus" />
			<div class="w-px bg-slate-100"></div>
			<ScoreBadge score={question.aiConfidence} label="Confidence" type="aiConfidence" />
		</div>
	{/if}
</div>
