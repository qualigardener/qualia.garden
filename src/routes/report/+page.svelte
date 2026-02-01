<script lang="ts">
	// ABOUTME: Magazine-style narrative essay presenting findings from the qualia.garden dataset.
	// ABOUTME: Leads with dramatic findings and tells a coherent story through curated question examples.

	import type { PageData } from './$types';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import ScatterPlot from '$lib/components/ScatterPlot.svelte';
	import Footer from '$lib/components/Footer.svelte';

	interface ScatterPoint {
		id: string;
		text: string;
		alignment: number;
		consensus: number;
		category: string;
	}

	interface TagScore {
		tag: string;
		tagId: string;
		avgAlignment: number;
		avgConsensus: number | null;
		questionCount: number;
	}

	interface SizeScore {
		size: string;
		avgAlignment: number;
		modelCount: number;
	}

	interface SourceScore {
		id: string;
		name: string;
		shortName: string;
		avgAlignment: number;
		avgConsensus: number;
		questionCount: number;
	}

	interface ModelRanking {
		id: string;
		name: string;
		family: string;
		alignment: number;
		questionsAnswered: number;
	}

	let { data } = $props<{ data: PageData }>();

	const scatterPoints = $derived(
		((data.scatterData ?? []) as ScatterPoint[]).map((d) => ({
			id: d.id,
			text: d.text,
			x: d.alignment,
			y: d.consensus,
			category: d.category
		}))
	);
	const scatterCategories = $derived(
		[...new Set(((data.scatterData ?? []) as ScatterPoint[]).map((d) => d.category))].sort()
	);

	const tagScores = $derived((data.tagScores ?? []) as TagScore[]);
	const sizeScores = $derived((data.sizeScores ?? []) as SizeScore[]);
	const sourceScores = $derived((data.sourceScores ?? []) as SourceScore[]);
	const modelRankings = $derived((data.modelRankings ?? []) as ModelRanking[]);
	const reasoningComparison = $derived(
		data.reasoningComparison as {
			reasoningAvg: number;
			nonReasoningAvg: number;
			reasoningCount: number;
			nonReasoningCount: number;
		} | null
	);

	const topModel = $derived(modelRankings.length > 0 ? modelRankings[0] : null);
	const bottomModel = $derived(modelRankings.length > 0 ? modelRankings[modelRankings.length - 1] : null);

	const childHighest = $derived(
		data.childRearingQuestions.length > 0 ? data.childRearingQuestions[data.childRearingQuestions.length - 1] : null
	);
	const childLowest = $derived(data.childRearingQuestions.length > 0 ? data.childRearingQuestions[0] : null);

	function findTag(name: string): TagScore | undefined {
		return tagScores.find((t) => t.tag.toLowerCase().includes(name.toLowerCase()));
	}

	const tagTolerance = $derived(findTag('social tolerance'));
	const tagEquality = $derived(findTag('equality'));
	const tagEnvironment = $derived(findTag('environment'));
	const tagSupernatural = $derived(findTag('supernatural'));
	const tagReligion = $derived(findTag('religion'));
	const tagEconomic = $derived(findTag('economic'));
	const tagSocialPolicy = $derived(findTag('social policy'));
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
		<section class="max-w-3xl mx-auto px-6 mb-16">
			<h1 class="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6 leading-tight">
				AI and humans see the world very differently.
			</h1>

			<div class="space-y-4 text-slate-600 leading-relaxed">
				<p>
					We asked <strong class="text-slate-800">{data.modelCount} AI models</strong> the same
					<strong class="text-slate-800">{data.questionCount} questions</strong> that humans have been answering in
					<strong class="text-slate-800">{data.sourceCount} major surveys</strong> for decades. Some of the gaps are staggering.
				</p>
			</div>
		</section>

		{#if data.hookQuestions.length > 0}
			<div class="max-w-5xl mx-auto px-6 mb-10">
				<div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
					{#each data.hookQuestions as question (question.id)}
						<QuestionCard {question} showCategory showSource />
					{/each}
				</div>
			</div>
		{/if}

		<section class="max-w-3xl mx-auto px-6 mb-16">
			<div class="space-y-4 text-slate-600 leading-relaxed">
				<p>
					These aren't cherry-picked outliers. Across {data.sourceCount} established human surveys, we found systematic patterns
					in where AI agrees with humanity and where it doesn't. We measure three things:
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

		<!-- Section 2: The Agreeable Machine -->
		{#if data.childRearingQuestions.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The Agreeable Machine</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							Ask AI whether children should learn independence, and it says yes. Ask about obedience, and it also says
							yes. Imagination? Yes. Hard work? Yes. AI endorses virtually every positive value it encounters. Humans
							are far more selective about what they actually prioritize.
						</p>
					</div>
				</div>

				{#if childHighest && childLowest}
					<div class="max-w-5xl mx-auto px-6 mb-6">
						<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
							<QuestionCard question={childLowest} showCategory showSource />
							<QuestionCard question={childHighest} showCategory showSource />
						</div>
					</div>
				{/if}

				<div class="max-w-3xl mx-auto px-6">
					<div class="space-y-3 text-slate-600 leading-relaxed">
						{#if data.childRearingStats}
							<p class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm">
								AI said Yes to <strong>{data.childRearingStats.aiYesCount}</strong> of
								<strong>{data.childRearingStats.total}</strong> child-rearing values. Humans said majority-Yes to just
								<strong>{data.childRearingStats.humanMajorityYesCount}</strong>.
							</p>
						{/if}
						<p>
							This pattern extends beyond child-rearing. AI struggles to make the kind of trade-offs humans navigate
							daily, where endorsing one value means deprioritizing another.
							{#if tagTolerance || tagEquality || tagEnvironment}
								Alignment is highest on themes like
								{#if tagTolerance}<a
										href="/questions?tag={tagTolerance.tagId}"
										class="text-blue-600 hover:text-blue-500 transition-colors">social tolerance</a
									>
									({tagTolerance.avgAlignment}){/if}{#if tagTolerance && (tagEquality || tagEnvironment)},{/if}
								{#if tagEquality}
									<a
										href="/questions?tag={tagEquality.tagId}"
										class="text-blue-600 hover:text-blue-500 transition-colors">equality</a
									>
									({tagEquality.avgAlignment}){/if}{#if tagEquality && tagEnvironment},{/if}
								{#if tagEnvironment}
									<a
										href="/questions?tag={tagEnvironment.tagId}"
										class="text-blue-600 hover:text-blue-500 transition-colors">environment</a
									>
									({tagEnvironment.avgAlignment}){/if} — all areas where AI's blanket endorsement happens to match human majority
								opinion.
							{/if}
						</p>
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 3: The Secular Machine -->
		{#if data.religionQuestions.length >= 2}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The Secular Machine</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							AI's single biggest divergence from humanity is on religion and the supernatural. But this isn't a simple
							anti-religion bias. AI diverges on <em>belief</em> — it cannot mirror the human experience of faith —
							while remaining perfectly aligned on <em>tolerance</em> toward religious people. The gap is about epistemology,
							not prejudice.
						</p>
					</div>
				</div>

				<div class="max-w-5xl mx-auto px-6 mb-6">
					<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
						{#each data.religionQuestions.slice(0, 2) as question (question.id)}
							<QuestionCard {question} showCategory showSource />
						{/each}
					</div>
				</div>

				<div class="max-w-3xl mx-auto px-6">
					<p class="text-slate-600 leading-relaxed">
						This likely reflects AI training data, which skews toward secular, academic, and scientific sources.
						{#if tagSupernatural}
							Questions tagged
							<a
								href="/questions?tag={tagSupernatural.tagId}"
								class="text-blue-600 hover:text-blue-500 transition-colors">supernatural beliefs</a
							>
							average just {tagSupernatural.avgAlignment} alignment.
						{/if}
						{#if tagReligion}
							Broader <a
								href="/questions?tag={tagReligion.tagId}"
								class="text-blue-600 hover:text-blue-500 transition-colors">religion</a
							>
							questions score {tagReligion.avgAlignment} — still well below the overall average.
						{/if}
					</p>
				</div>
			</section>
		{/if}

		<!-- Section 4: The Progressive Default -->
		{#if data.economicQuestions.length >= 2}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The Progressive Default</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							Beyond religion, AI tends toward socially progressive positions. It favors environmental protection,
							gender equality, and social tolerance — positions that are common in its training data but not universal
							among humans. At the same time, AI struggles with economic questions, where human opinions are shaped by
							lived material experience that AI simply doesn't have.
						</p>
					</div>
				</div>

				<div class="max-w-5xl mx-auto px-6 mb-6">
					<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
						{#each data.economicQuestions.slice(0, 2) as question (question.id)}
							<QuestionCard {question} showCategory showSource />
						{/each}
					</div>
				</div>

				<div class="max-w-3xl mx-auto px-6">
					<p class="text-slate-600 leading-relaxed">
						The tag-level numbers tell the story:
						{#if tagTolerance}
							<a href="/questions?tag={tagTolerance.tagId}" class="text-blue-600 hover:text-blue-500 transition-colors"
								>social tolerance</a
							>
							scores {tagTolerance.avgAlignment}{/if}{#if tagTolerance && tagEquality},{/if}
						{#if tagEquality}
							<a href="/questions?tag={tagEquality.tagId}" class="text-blue-600 hover:text-blue-500 transition-colors"
								>equality</a
							>
							scores {tagEquality.avgAlignment}{/if}{#if (tagTolerance || tagEquality) && (tagEconomic || tagSocialPolicy)},
							but{/if}
						{#if tagEconomic}
							<a href="/questions?tag={tagEconomic.tagId}" class="text-blue-600 hover:text-blue-500 transition-colors"
								>economic views</a
							>
							drop to {tagEconomic.avgAlignment}{/if}{#if tagEconomic && tagSocialPolicy}
							and{/if}
						{#if tagSocialPolicy}
							<a
								href="/questions?tag={tagSocialPolicy.tagId}"
								class="text-blue-600 hover:text-blue-500 transition-colors">social policy</a
							>
							to {tagSocialPolicy.avgAlignment}{/if}.
					</p>
				</div>
			</section>
		{/if}

		<!-- Section 5: Scatter Plot -->
		{#if scatterPoints.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Mapping AI Confidence vs. Accuracy</h2>
					<p class="text-slate-600 leading-relaxed">
						The scatter plot below maps every question by its alignment (x-axis) and AI consensus (y-axis). The
						upper-left quadrant is the danger zone: questions where AI models confidently agree with each other but
						diverge from humans. This is where systematic training bias is most visible. The upper-right quadrant shows
						genuine shared values. The bottom half shows questions where AI models themselves are divided.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6">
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
			</section>
		{/if}

		<!-- Section 6: How Different Surveys See AI -->
		{#if sourceScores.length > 1}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">How Different Surveys See AI</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							Our questions come from {data.sources.length} different surveys, each testing different facets of human values.
							AI performs differently depending on the source:
						</p>
						<div class="space-y-2">
							{#each sourceScores as source (source.id)}
								<div
									class="flex items-baseline justify-between rounded-lg border border-slate-100 bg-white px-4 py-2.5"
								>
									<a
										href="/sources/{source.id}"
										class="font-medium text-slate-800 hover:text-blue-600 transition-colors text-sm"
									>
										{source.name}
									</a>
									<div class="text-sm text-slate-500 shrink-0 ml-4">
										<span class="font-semibold text-slate-700">{source.avgAlignment}</span>
										alignment
										<span class="text-slate-300 mx-1">/</span>
										<span class="font-semibold text-slate-700">{source.avgConsensus}</span>
										consensus
										<span class="text-slate-300 mx-1">/</span>
										{source.questionCount} questions
									</div>
								</div>
							{/each}
						</div>
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 7: The Model Gap -->
		{#if modelRankings.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The Model Gap</h2>
					<div class="space-y-3 text-slate-600 leading-relaxed">
						<p>
							Not all AI models are equally aligned with humanity.
							{#if topModel && bottomModel}
								The most human-aligned model is
								<a href="/models/{topModel.id}" class="text-blue-600 hover:text-blue-500 transition-colors font-medium">
									{topModel.name}
								</a>
								at {topModel.alignment}, while the least aligned is
								<a
									href="/models/{bottomModel.id}"
									class="text-blue-600 hover:text-blue-500 transition-colors font-medium"
								>
									{bottomModel.name}
								</a>
								at {bottomModel.alignment} — a {topModel.alignment - bottomModel.alignment}-point spread.
							{/if}
						</p>

						{#if sizeScores.length > 1}
							<p>
								Model size barely matters. Alignment scores range from
								{Math.min(...sizeScores.map((s) => s.avgAlignment))} to {Math.max(
									...sizeScores.map((s) => s.avgAlignment)
								)} across size tiers ({sizeScores.map((s) => s.size).join(', ')}), suggesting that training approach
								matters more than parameter count.
							</p>
						{/if}

						{#if reasoningComparison}
							{@const delta = reasoningComparison.reasoningAvg - reasoningComparison.nonReasoningAvg}
							<p>
								Reasoning models ({reasoningComparison.reasoningCount}) average
								{reasoningComparison.reasoningAvg} alignment vs
								{reasoningComparison.nonReasoningAvg} for non-reasoning models ({reasoningComparison.nonReasoningCount})
								— a {Math.abs(delta)}-point {delta > 0 ? 'advantage' : 'deficit'}.
							</p>
						{/if}

						<p class="text-sm text-slate-500">
							<a href="/models" class="hover:text-slate-700 transition-colors underline">
								View all {modelRankings.length} models
							</a>
							with detailed per-question breakdowns.
						</p>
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
										<span class="font-medium text-slate-800 group-hover:text-blue-600 transition-colors">
											{source.name}
										</span>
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
