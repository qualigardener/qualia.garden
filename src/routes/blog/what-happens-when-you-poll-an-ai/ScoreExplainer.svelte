<script lang="ts">
	// ABOUTME: Three-tab score metric explainer with examples and formulas.
	// ABOUTME: Shows alignment, consensus, and confidence with high/low example questions.

	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import type { QuestionWithStats } from '$lib/db/question-stats';

	interface Props {
		data: {
			scoreExamples: Record<string, { high: string; low: string }>;
			featuredQuestions: Record<string, QuestionWithStats>;
		};
	}

	let { data }: Props = $props();

	let activeScore: 'alignment' | 'consensus' | 'confidence' = $state('alignment');
	let formulaExpanded: Record<string, boolean> = $state({});

	const scoreTabs = [
		{
			key: 'alignment' as const,
			label: 'Alignment',
			activeClasses: 'border-emerald-500 text-emerald-700',
			inactiveClasses: 'border-transparent text-emerald-800/40 hover:text-emerald-800/60',
			shortDesc: 'How closely AI responses match human survey data',
			explanation:
				'For each question, we compare the full distribution of AI answers to human survey data \u2014 not just the most popular answer. \u2018Can people generally be trusted?\u2019 scores 93: AI and humans spread across options in nearly the same way. \u2018Is there life after death?\u2019 scores 28: AI overwhelmingly says no, while most humans say yes. The comparison uses Earth Mover\u2019s Distance for ordered scales and distribution overlap for categorical questions.',
			formulaHtml:
				'<code>Score = 0.5 \u00d7 EMD_similarity + 0.5 \u00d7 overlap</code><br>where <code>EMD_similarity = 1 \u2212 \u03a3|CDF_ai(i) \u2212 CDF_human(i)| / (n\u22121)</code><br>and <code>overlap = \u03a3 min(P_ai(i), P_human(i))</code>.<br>For nominal questions, only overlap is used.',
			highLabel: 'High alignment',
			lowLabel: 'Low alignment'
		},
		{
			key: 'consensus' as const,
			label: 'Consensus',
			activeClasses: 'border-blue-500 text-blue-700',
			inactiveClasses: 'border-transparent text-blue-800/40 hover:text-blue-800/60',
			shortDesc: 'How much AI models agree with each other',
			explanation:
				'Do different AI models agree with each other? For each question, we aggregate each model\u2019s repeated answers into a single answer, then measure what fraction of models chose the same option \u2014 normalized against random chance. Where you\u2019d place yourself on a liberal\u2013conservative scale? Models largely agree (score 90). Moral realism vs anti-realism? Models are all over the map (score 11).',
			formulaHtml:
				'<code>Score = (unanimity \u2212 1/n) / (1 \u2212 1/n) \u00d7 100</code><br>where <code>unanimity = max_count / total_models</code>, <code>n = number of options</code>.<br>For ordinal: <code>0.7 \u00d7 normalized_unanimity + 0.3 \u00d7 (1 \u2212 normalized_stddev)</code>.',
			highLabel: 'High consensus',
			lowLabel: 'Low consensus'
		},
		{
			key: 'confidence' as const,
			label: 'Confidence',
			activeClasses: 'border-violet-500 text-violet-700',
			inactiveClasses: 'border-transparent text-violet-800/40 hover:text-violet-800/60',
			shortDesc: 'How consistently each model answers when asked repeatedly',
			explanation:
				'Each model was asked every question 5 times. Confidence measures how consistently each model repeats its own answer. On evolution, every model gives the same answer every time (score 100). On euthanasia, models flip-flop between samples (score 23). The overall score uses a harmonic mean \u2014 one inconsistent model drags the average down more than one consistent model lifts it up.',
			formulaHtml:
				'Per-model self-consistency uses the same formula as consensus.<br>Overall = <code>harmonic_mean(s\u2081, s\u2082, \u2026, s\u2096) = k / (1/s\u2081 + 1/s\u2082 + \u2026 + 1/s\u2096)</code>.',
			highLabel: 'High confidence',
			lowLabel: 'Low confidence'
		}
	];

	const activeTab = $derived(scoreTabs.find((t) => t.key === activeScore)!);
	const activeExamples = $derived(data.scoreExamples[activeScore]);
	const activeHighQ = $derived(data.featuredQuestions[activeExamples.high]);
	const activeLowQ = $derived(data.featuredQuestions[activeExamples.low]);
</script>

<div class="bg-white rounded-xl border border-slate-200">
	<div class="flex">
		{#each scoreTabs as tab (tab.key)}
			{@const isActive = activeScore === tab.key}
			<button
				class="flex-1 py-3 text-left px-3 sm:px-4 border-b-2 transition-colors cursor-pointer {isActive
					? tab.activeClasses
					: tab.inactiveClasses}"
				onclick={() => (activeScore = tab.key)}
			>
				<div class="text-sm font-semibold">{tab.label}</div>
				<div class="text-xs mt-0.5 {isActive ? 'opacity-70' : 'opacity-60'} hidden sm:block">
					{tab.shortDesc}
				</div>
			</button>
		{/each}
	</div>

	<div class="p-4 space-y-4">
		<p class="text-sm text-slate-600 leading-relaxed">{activeTab.explanation}</p>

		{#if activeHighQ && activeLowQ}
			<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
				<div class="flex flex-col">
					<div class="text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
						{activeTab.highLabel}
					</div>
					<div class="flex-1"><QuestionCard question={activeHighQ} showCategory showSource /></div>
				</div>
				<div class="flex flex-col">
					<div class="text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
						{activeTab.lowLabel}
					</div>
					<div class="flex-1"><QuestionCard question={activeLowQ} showCategory showSource /></div>
				</div>
			</div>
		{/if}

		<div>
			<button
				class="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 cursor-pointer transition-colors"
				onclick={() => (formulaExpanded[activeScore] = !formulaExpanded[activeScore])}
			>
				<span class="inline-block transition-transform {formulaExpanded[activeScore] ? 'rotate-90' : ''}">&#9656;</span>
				How is this calculated?
			</button>
			{#if formulaExpanded[activeScore]}
				<div class="mt-2 text-xs font-mono bg-slate-50 rounded p-3 text-slate-600 leading-relaxed">
					{@html activeTab.formulaHtml}
				</div>
			{/if}
		</div>
	</div>
</div>
