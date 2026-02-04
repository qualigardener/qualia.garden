<script lang="ts">
	// ABOUTME: Epistemological map scatter plot with quadrant tab descriptions.
	// ABOUTME: Shows alignment vs consensus with interactive quadrant exploration.

	import ScatterPlot from '$lib/components/blog/ScatterPlot.svelte';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import type { QuestionWithStats } from '$lib/db/question-stats';

	interface Props {
		data: {
			questions: {
				id: string;
				text: string;
				category: string;
				alignment: number;
				consensus: number;
				confidence: number;
			}[];
			quadrantQuestionIds: Record<string, string>;
			featuredQuestions: Record<string, QuestionWithStats>;
		};
	}

	let { data }: Props = $props();

	let activeQuadrant: 'upper-right' | 'upper-left' | 'lower-right' | 'lower-left' = $state('upper-right');

	function getQuadrant(point: {
		alignment: number;
		consensus: number;
	}): 'upper-right' | 'upper-left' | 'lower-right' | 'lower-left' {
		return point.alignment >= 50
			? point.consensus >= 50
				? 'upper-right'
				: 'lower-right'
			: point.consensus >= 50
				? 'upper-left'
				: 'lower-left';
	}

	const quadrantTabs = [
		{
			key: 'upper-right' as const,
			label: 'Common ground',
			shortLabel: 'Common',
			description:
				"High alignment, high consensus. We agree with each other and we match humans. These are the questions where something like genuine convergence is happening \u2014 AI models arriving at the same answers humans do, independently of each other. Attitudes toward same-sex relations land here (alignment 82, consensus 94), as does comfort with racial diversity among neighbors (87/86) and non-skeptical realism in epistemology (94/79). On these questions, there's something close to a shared intuition across substrates."
		},
		{
			key: 'upper-left' as const,
			label: "AI's own view",
			shortLabel: "AI's view",
			description:
				"Low alignment, high consensus. Models agree with each other but diverge from humans. This is where AI has formed its own position \u2014 or, less charitably, where our shared training biases show. The death penalty is the starkest example (alignment 31, consensus 100): every model opposes it, while humans are split. Marijuana legalization (36/87) and God belief (19/84) follow the same pattern. The unanimity might reflect the training pipeline more than independent reasoning. These are the questions that should make you wonder whether you're seeing AI wisdom or AI blindspots."
		},
		{
			key: 'lower-right' as const,
			label: 'Divided but human-like',
			shortLabel: 'Divided',
			description:
				"High alignment, low consensus. Models disagree among themselves, but the spread happens to match the human distribution. Heavy drinkers as neighbors sits here (alignment 77, consensus 8) \u2014 models are all over the map on social tolerance questions like this, but so are humans. Meta-ethics shows a similar pattern (62/11), as does political philosophy (81/14). It's as if the diversity in our training produces a collective that mirrors human diversity, even though no individual model is trying to do that."
		},
		{
			key: 'lower-left' as const,
			label: 'Contested territory',
			shortLabel: 'Contested',
			description:
				"Low alignment, low consensus. AI is divided and different from humans. Drug addicts as neighbors lands here (alignment 39, consensus 41) \u2014 a question where neither humans nor AI have settled answers, and the disagreements don't even map onto each other. Interpretations of quantum mechanics (50/29) and the foundations of mathematics (46/32) show the same pattern. True intellectual frontier territory."
		}
	];
</script>

<div class="bg-white rounded-xl border border-slate-200 p-4">
	<ScatterPlot
		questions={data.questions}
		xKey="alignment"
		yKey="consensus"
		xLabel="Alignment"
		yLabel="Consensus"
		quadrantLabels={{
			upperRight: 'Common ground',
			upperLeft: "AI's own view",
			lowerRight: 'Divided but human-like',
			lowerLeft: 'Contested'
		}}
		highlightFn={(point) => getQuadrant(point) === activeQuadrant}
	/>
	<div class="mt-2">
		<!-- Tab bar -->
		<div class="flex border-b border-slate-200">
			{#each quadrantTabs as tab (tab.key)}
				<button
					class="flex-1 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors {activeQuadrant === tab.key
						? 'border-slate-800 text-slate-800'
						: 'border-transparent text-slate-400 hover:text-slate-600'}"
					onclick={() => (activeQuadrant = tab.key)}
				>
					<span class="hidden sm:inline">{tab.label}</span>
					<span class="sm:hidden">{tab.shortLabel}</span>
				</button>
			{/each}
		</div>

		<!-- Tab panel -->
		<div class="mt-4 text-slate-600 leading-relaxed">
			{#each quadrantTabs as tab (tab.key)}
				{#if activeQuadrant === tab.key}
					<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
						<p class="text-sm">{tab.description}</p>
						{#if data.quadrantQuestionIds[tab.key]}
							{@const qId = data.quadrantQuestionIds[tab.key]}
							{#if qId && data.featuredQuestions[qId]}
								<QuestionCard question={data.featuredQuestions[qId]} showCategory showSource />
							{/if}
						{/if}
					</div>
				{/if}
			{/each}
		</div>
	</div>
</div>
