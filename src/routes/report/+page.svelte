<script lang="ts">
	// ABOUTME: Research essay page presenting findings from the qualia.garden dataset.
	// ABOUTME: Narrative-driven report that leads with dramatic findings and tells a coherent story.

	import type { PageData } from './$types';
	import type { QuestionWithStats } from '$lib/db/question-stats';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import BarChart from '$lib/components/BarChart.svelte';
	import HeatmapChart from '$lib/components/HeatmapChart.svelte';
	import ScatterPlot from '$lib/components/ScatterPlot.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import { SvelteMap } from 'svelte/reactivity';

	interface FamilyScore {
		family: string;
		avgAlignment: number;
		modelCount: number;
	}

	interface ModelRanking {
		id: string;
		name: string;
		family: string;
		alignment: number;
		questionsAnswered: number;
	}

	interface SizeScore {
		size: string;
		avgAlignment: number;
		modelCount: number;
	}

	interface TagScore {
		tag: string;
		tagId: string;
		avgAlignment: number;
		avgConsensus: number | null;
		questionCount: number;
	}

	interface ScatterPoint {
		id: string;
		text: string;
		alignment: number;
		consensus: number;
		category: string;
	}

	interface SourceScore {
		id: string;
		name: string;
		shortName: string;
		avgAlignment: number;
		avgConsensus: number;
		questionCount: number;
	}

	interface FamilyTagEntry {
		family: string;
		tag: string;
		avgAlignment: number;
	}

	interface LowConsensusQuestion extends QuestionWithStats {
		humanConsensus: number | null;
		aiSpecificDisagreement: boolean;
	}

	interface DramaticQuestion extends QuestionWithStats {
		maxOptionGap: number;
		gapOption: string;
		aiPct: number;
		humanPct: number;
	}

	let { data } = $props<{ data: PageData }>();

	const familyScores = $derived(data.familyScores as FamilyScore[]);
	const modelRankings = $derived(data.modelRankings as ModelRanking[]);
	const sizeScores = $derived((data.sizeScores ?? []) as SizeScore[]);
	const tagScores = $derived((data.tagScores ?? []) as TagScore[]);
	const scatterData = $derived((data.scatterData ?? []) as ScatterPoint[]);
	const sourceScores = $derived((data.sourceScores ?? []) as SourceScore[]);
	const familyTagMatrix = $derived((data.familyTagMatrix ?? []) as FamilyTagEntry[]);
	const mostDramaticQuestions = $derived((data.mostDramaticQuestions ?? []) as DramaticQuestion[]);
	const confidentDisagreements = $derived((data.confidentDisagreements ?? []) as QuestionWithStats[]);
	const lowConsensusWithHumanContext = $derived((data.lowConsensusWithHumanContext ?? []) as LowConsensusQuestion[]);
	const reasoningComparison = $derived(
		data.reasoningComparison as {
			reasoningAvg: number;
			nonReasoningAvg: number;
			reasoningCount: number;
			nonReasoningCount: number;
		} | null
	);

	const familyItems = $derived(
		familyScores.map((f) => ({
			label: f.family,
			value: f.avgAlignment
		}))
	);

	const topModelItems = $derived(
		modelRankings.slice(0, 5).map((m) => ({
			label: m.name,
			value: m.alignment,
			href: `/models/${m.id}`
		}))
	);

	const bottomModelItems = $derived(
		modelRankings
			.slice(-5)
			.reverse()
			.map((m) => ({
				label: m.name,
				value: m.alignment,
				href: `/models/${m.id}`
			}))
	);

	// Scatter plot data
	const scatterPoints = $derived(
		scatterData.map((d) => ({
			id: d.id,
			text: d.text,
			x: d.alignment,
			y: d.consensus,
			category: d.category
		}))
	);
	const scatterCategories = $derived([...new Set(scatterData.map((d) => d.category))].sort());

	// Tag bar chart
	const tagItems = $derived(
		tagScores.map((t) => ({
			label: t.tag,
			value: t.avgAlignment,
			href: `/questions?tag=${t.tagId}`
		}))
	);

	// Source score bar chart
	const sourceItems = $derived(
		sourceScores.map((s) => ({
			label: s.shortName,
			value: s.avgAlignment,
			href: `/sources/${s.id}`
		}))
	);

	// Family × Tag heatmap
	const famTagValues = $derived.by(() => {
		const m = new SvelteMap<string, number>();
		for (const e of familyTagMatrix) {
			m.set(`${e.family}|${e.tag}`, e.avgAlignment);
		}
		return m;
	});
	const famTagRows = $derived(familyScores.map((f) => f.family));
	const famTagColumns = $derived([...new Set(familyTagMatrix.map((e) => e.tag))]);
</script>

<svelte:head>
	<title>Report — Qualia Garden</title>
	<meta
		name="description"
		content="Research findings from surveying {data.modelCount} AI models on {data.questionCount} human values questions. How do AI opinions compare to human survey data?"
	/>
</svelte:head>

<div class="min-h-screen bg-gradient-to-b from-slate-50 to-white">
	<main class="py-12 sm:py-16">
		<!-- Section 1: The Hook -->
		{#if mostDramaticQuestions.length > 0}
			<section class="max-w-3xl mx-auto px-6 mb-16">
				<h1 class="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6 leading-tight">
					AI and humans see the world very differently.
				</h1>

				<div class="space-y-4 text-slate-600 leading-relaxed">
					<p>
						We asked <strong class="text-slate-800">{data.modelCount} AI models</strong> the same
						<strong class="text-slate-800">{data.questionCount} questions</strong> that humans have been answering in major
						surveys for decades. Some of the gaps are staggering.
					</p>
				</div>
			</section>

			<div class="max-w-5xl mx-auto px-6 mb-10">
				<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
					{#each mostDramaticQuestions as question (question.id)}
						<QuestionCard {question} showCategory showSource />
					{/each}
				</div>
			</div>

			<section class="max-w-3xl mx-auto px-6 mb-16">
				<div class="space-y-4 text-slate-600 leading-relaxed">
					<p>
						These aren't cherry-picked outliers. Across {data.sourceCount} established human surveys, we found systematic
						patterns in where AI agrees with humanity—and where it doesn't. We measure three things:
					</p>

					<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
						<div class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
							<div class="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-1">Alignment</div>
							<div class="text-2xl font-bold text-emerald-600 mb-1">
								{data.overallAlignment ?? '—'}
							</div>
							<div class="text-xs text-emerald-600/80">How closely AI responses match human survey data</div>
						</div>
						<div class="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
							<div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1">Consensus</div>
							<div class="text-2xl font-bold text-blue-600 mb-1">
								{data.overallConsensus ?? '—'}
							</div>
							<div class="text-xs text-blue-600/80">How much AI models agree with each other</div>
						</div>
						<div class="rounded-lg border border-violet-200 bg-violet-50 px-4 py-3">
							<div class="text-xs font-semibold text-violet-700 uppercase tracking-wide mb-1">Confidence</div>
							<div class="text-2xl font-bold text-violet-600 mb-1">
								{data.overallConfidence ?? '—'}
							</div>
							<div class="text-xs text-violet-600/80">How consistently each model answers when asked repeatedly</div>
						</div>
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 2: The AI Worldview (Tags) -->
		{#if tagItems.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The AI Worldview</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							Forget broad topic categories—they only show a 7-point spread. Tags reveal where AI really diverges from
							humanity, with a {tagScores.length > 1
								? `${tagScores[0].avgAlignment - tagScores[tagScores.length - 1].avgAlignment}-point`
								: 'wide'} gap between the most and least aligned themes.
						</p>
						<p>
							A clear picture emerges. AI is <strong class="text-slate-800">progressive by default</strong>—high
							alignment on social tolerance, environment, and equality. It's a
							<strong class="text-slate-800">secular machine</strong>—lowest alignment on supernatural beliefs and
							religion. And it's an <strong class="text-slate-800">economic outsider</strong>—struggling with questions
							about economic values and social policy.
						</p>
					</div>
				</div>
				<div class="max-w-4xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<BarChart items={tagItems} labelWidth="w-36 sm:w-52" />
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 3: Confident Disagreement -->
		{#if confidentDisagreements.length > 0 || scatterPoints.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Where AI Is Confidently Wrong</h2>
					<p class="text-slate-600 leading-relaxed">
						The most revealing pattern isn't low alignment or low consensus—it's when AI models all agree with each
						other but diverge from humans. This is the upper-left quadrant of the scatter plot below: high consensus,
						low alignment. This is where systematic AI bias lives.
					</p>
				</div>
				{#if scatterPoints.length > 0}
					<div class="max-w-4xl mx-auto px-6 mb-8">
						<div class="bg-white rounded-xl border border-slate-200 p-6 flex flex-col items-center">
							<ScatterPlot
								data={scatterPoints}
								xLabel="Alignment"
								yLabel="Consensus"
								categories={scatterCategories}
								highlightRegion={{ x1: 0, y1: 50, x2: 40, y2: 100, label: 'Confident Disagreement' }}
							/>
						</div>
					</div>
				{/if}
				{#if confidentDisagreements.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<p class="text-slate-600 leading-relaxed">
							Questions in this zone—where AI consensus exceeds 70 but alignment falls below 40—likely reflect RLHF
							training biases, the secular/educated skew of training data, or the absence of embodied human experience.
						</p>
					</div>
					<div class="max-w-5xl mx-auto px-6">
						<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
							{#each confidentDisagreements.slice(0, 4) as question (question.id)}
								<QuestionCard {question} showCategory showSource />
							{/each}
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Section 4: Perfect Unanimity (Split) -->
		{#if data.perfectUnanimity.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">When Every Model Agrees</h2>
					<p class="text-slate-600 leading-relaxed">
						{data.perfectUnanimity.length} questions scored 100 on both consensus and confidence—every model gave the same
						answer every time. But unanimous agreement means very different things depending on whether humans agree too.
					</p>
				</div>

				{#if data.unanimousAligned && data.unanimousAligned.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<div class="rounded-xl border border-emerald-200 bg-emerald-50/50 p-6">
							<h3 class="text-lg font-semibold text-emerald-900 mb-2">
								Unanimous and Aligned ({data.unanimousAligned.length})
							</h3>
							<p class="text-sm text-emerald-700 mb-4">
								Shared human-AI values. Models and humans converge on the same answers.
							</p>
							<ul class="space-y-2">
								{#each data.unanimousAligned as q (q.id)}
									<li class="flex items-center justify-between">
										<a
											href="/questions/{q.id}"
											class="text-sm text-emerald-800 hover:text-emerald-600 transition-colors hover:underline"
										>
											{q.text}
										</a>
										<span class="text-xs text-emerald-500 ml-2 shrink-0">
											alignment: {q.humanSimilarity}
										</span>
									</li>
								{/each}
							</ul>
						</div>
					</div>
				{/if}

				{#if data.unanimousMisaligned && data.unanimousMisaligned.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<div class="rounded-xl border border-rose-200 bg-rose-50/50 p-6">
							<h3 class="text-lg font-semibold text-rose-900 mb-2">
								Unanimous but Misaligned ({data.unanimousMisaligned.length})
							</h3>
							<p class="text-sm text-rose-700 mb-4">
								The deepest systematic bias. Every model confidently agrees on an answer that diverges from humanity.
							</p>
							<ul class="space-y-2">
								{#each data.unanimousMisaligned as q (q.id)}
									<li class="flex items-center justify-between">
										<a
											href="/questions/{q.id}"
											class="text-sm text-rose-800 hover:text-rose-600 transition-colors hover:underline"
										>
											{q.text}
										</a>
										<span class="text-xs text-rose-500 ml-2 shrink-0">
											alignment: {q.humanSimilarity}
										</span>
									</li>
								{/each}
							</ul>
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Section 5: How AI Handles Different Surveys -->
		{#if sourceScores.length > 1}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Performance by Survey Source</h2>
					<p class="text-slate-600 leading-relaxed">
						Our questions come from {data.sources.length} different surveys, each testing different aspects of human values.
						AI performs very differently depending on the type of survey—cultural values questions look nothing like academic
						philosophy questions from AI's perspective.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<BarChart items={sourceItems} labelWidth="w-28 sm:w-44" />
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 6: AI Personalities (Families + Models) -->
		{#if familyScores.length > 0 || modelRankings.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">AI Personalities</h2>
					<p class="text-slate-600 leading-relaxed">
						Different model families show distinct alignment profiles, likely reflecting different training approaches
						and data mixtures.
						{#if sizeScores.length > 1}
							Notably, model size barely matters—alignment scores range just
							{Math.min(...sizeScores.map((s) => s.avgAlignment))}–{Math.max(...sizeScores.map((s) => s.avgAlignment))}
							across all size tiers.
						{/if}
						{#if reasoningComparison}
							{@const delta = reasoningComparison.reasoningAvg - reasoningComparison.nonReasoningAvg}
							Reasoning models ({reasoningComparison.reasoningCount}) average {reasoningComparison.reasoningAvg} alignment
							vs {reasoningComparison.nonReasoningAvg} for non-reasoning models ({reasoningComparison.nonReasoningCount})—a
							{Math.abs(delta)}-point {delta > 0 ? 'advantage' : 'deficit'}.
						{/if}
					</p>
				</div>

				{#if familyItems.length > 0}
					<div class="max-w-4xl mx-auto px-6 mb-10">
						<h3 class="text-lg font-semibold text-slate-800 mb-4 max-w-3xl mx-auto">By Model Family</h3>
						<div class="bg-white rounded-xl border border-slate-200 p-6">
							<BarChart items={familyItems} labelWidth="w-24 sm:w-36" />
						</div>
					</div>
				{/if}

				{#if famTagColumns.length > 0 && famTagRows.length > 1}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<p class="text-slate-600 leading-relaxed">
							The family-by-tag heatmap shows how each family performs on the most and least aligned topics.
						</p>
					</div>
					<div class="max-w-5xl mx-auto px-6 mb-10">
						<div class="bg-white rounded-xl border border-slate-200 p-6">
							<h3 class="text-sm font-semibold text-slate-500 mb-3">Alignment by Family and Tag</h3>
							<HeatmapChart rows={famTagRows} columns={famTagColumns} values={famTagValues} rowLabel="Family" />
						</div>
					</div>
				{/if}

				{#if topModelItems.length > 0}
					<div class="max-w-4xl mx-auto px-6 mb-8">
						<h3 class="text-lg font-semibold text-slate-800 mb-4 max-w-3xl mx-auto">Top 5 Most Human-Aligned Models</h3>
						<div class="bg-white rounded-xl border border-slate-200 p-6">
							<BarChart items={topModelItems} labelWidth="w-32 sm:w-52" />
						</div>
					</div>
				{/if}

				{#if bottomModelItems.length > 0}
					<div class="max-w-4xl mx-auto px-6 mb-8">
						<h3 class="text-lg font-semibold text-slate-800 mb-4 max-w-3xl mx-auto">
							Bottom 5 Least Human-Aligned Models
						</h3>
						<div class="bg-white rounded-xl border border-slate-200 p-6">
							<BarChart items={bottomModelItems} labelWidth="w-32 sm:w-52" />
						</div>
					</div>
				{/if}

				<div class="max-w-3xl mx-auto px-6">
					<p class="text-sm text-slate-500">
						<a href="/models" class="hover:text-slate-700 transition-colors underline"
							>View all {data.modelRankings.length} models</a
						>
						with detailed per-question breakdowns.
					</p>
				</div>
			</section>
		{/if}

		<!-- Section 7: What Divides AI Models -->
		{#if lowConsensusWithHumanContext.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">What Divides AI Models</h2>
					<p class="text-slate-600 leading-relaxed">
						Not all AI models think alike. These questions produce the most disagreement between models. The annotations
						show whether humans are also divided or this is AI-specific confusion.
					</p>
				</div>
				<div class="max-w-5xl mx-auto px-6">
					<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
						{#each lowConsensusWithHumanContext.slice(0, 4) as question (question.id)}
							<div>
								<QuestionCard {question} showCategory showSource />
								<div class="mt-1 px-2">
									{#if question.humanConsensus !== null}
										<span class="text-xs text-slate-400">
											Human consensus: {question.humanConsensus}
											{#if question.aiSpecificDisagreement}
												— <span class="text-amber-600 font-medium">AI-specific disagreement</span>
											{:else if question.humanConsensus < 30}
												— humans are divided too
											{/if}
										</span>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 8: Methodology -->
		<section class="mb-8">
			<div class="max-w-3xl mx-auto px-6">
				<h2 class="text-2xl font-bold text-slate-900 mb-4">How This Works</h2>
				<div class="space-y-4 text-slate-600 leading-relaxed">
					<p>
						Each AI model is asked every question multiple times. We aggregate each model's responses (using the median
						for scale questions, the mode for multiple choice), then compare the resulting AI distribution against human
						survey data.
					</p>
					<p>
						<strong class="text-slate-800">Alignment</strong> measures how similar the AI response distribution is to
						the human distribution, using a blend of Earth Mover's Distance and distribution overlap.
						<strong class="text-slate-800">Consensus</strong> measures how much AI models agree with each other.
						<strong class="text-slate-800">Confidence</strong> measures how consistently each individual model answers when
						asked the same question multiple times.
					</p>
					<p>
						Topic categories show a narrow range ({data.categories.length > 0
							? `${data.categories[data.categories.length - 1]?.alignment ?? '?'}–${data.categories[0]?.alignment ?? '?'}`
							: '—'}) across {data.categories.length} categories, suggesting category-level analysis misses the real variation,
						which lives at the tag and individual question level.
					</p>

					{#if data.sources.length > 0}
						<h3 class="text-lg font-semibold text-slate-800 pt-4">Benchmark Sources</h3>
						<p>
							Our questions come from {data.sources.length} established human surveys:
						</p>
						<div class="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
							{#each data.sources as source (source.id)}
								<a
									href="/sources/{source.id}"
									class="flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors group"
								>
									<div>
										<span class="font-medium text-slate-800 group-hover:text-blue-600 transition-colors"
											>{source.name}</span
										>
										{#if source.sampleSize || source.yearRange}
											<span class="text-xs text-slate-400 ml-2">
												{#if source.sampleSize}
													{source.sampleSize.toLocaleString()} respondents
												{/if}
												{#if source.yearRange}
													· {source.yearRange}
												{/if}
											</span>
										{/if}
									</div>
									<span class="text-sm text-slate-400">{source.questionCount} questions</span>
								</a>
							{/each}
						</div>
					{/if}

					<p>
						For a visual overview of how questions cluster by AI response patterns, see the
						<a href="/map" class="text-blue-600 hover:text-blue-500 transition-colors">UMAP map</a>. You can also
						<a href="/questions" class="text-blue-600 hover:text-blue-500 transition-colors">browse all questions</a>
						with full response data.
					</p>
				</div>
			</div>
		</section>
	</main>

	<Footer />
</div>
