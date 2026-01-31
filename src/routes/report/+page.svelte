<script lang="ts">
	// ABOUTME: Research essay page presenting findings from the qualia.garden dataset.
	// ABOUTME: Dynamically loads all data from DB and presents it as a conversational blog-style report.

	import type { PageData } from './$types';
	import QuestionCard from '$lib/components/QuestionCard.svelte';
	import BarChart from '$lib/components/BarChart.svelte';
	import HeatmapChart from '$lib/components/HeatmapChart.svelte';
	import ScatterPlot from '$lib/components/ScatterPlot.svelte';
	import Footer from '$lib/components/Footer.svelte';

	interface Category {
		name: string;
		alignment: number | null;
		consensus: number | null;
		confidence: number | null;
		questionCount: number;
	}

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

	interface MatrixEntry {
		size?: string;
		family?: string;
		category: string;
		avgAlignment: number;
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

	let { data } = $props<{ data: PageData }>();

	const categories = $derived(data.categories as Category[]);
	const familyScores = $derived(data.familyScores as FamilyScore[]);
	const modelRankings = $derived(data.modelRankings as ModelRanking[]);
	const sizeScores = $derived((data.sizeScores ?? []) as SizeScore[]);
	const sizeCategoryMatrix = $derived((data.sizeCategoryMatrix ?? []) as MatrixEntry[]);
	const familyCategoryMatrix = $derived((data.familyCategoryMatrix ?? []) as MatrixEntry[]);
	const tagScores = $derived((data.tagScores ?? []) as TagScore[]);
	const scatterData = $derived((data.scatterData ?? []) as ScatterPoint[]);

	const categoryItems = $derived(
		categories
			.filter((c) => c.alignment !== null)
			.map((c) => ({
				label: c.name,
				value: c.alignment!,
				href: `/categories/${encodeURIComponent(c.name)}`
			}))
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

	const bestCategory = $derived(categories[0]);
	const worstCategory = $derived(categories[categories.length - 1]);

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

	// Size × Category heatmap
	const sizeCatValues = $derived(() => {
		const m = new Map<string, number>();
		for (const e of sizeCategoryMatrix) {
			if (e.size) m.set(`${e.size}|${e.category}`, e.avgAlignment);
		}
		return m;
	});
	const sizeCatRows = $derived(
		['tiny', 'small', 'medium', 'large'].filter((s) => sizeScores.some((ss) => ss.size === s))
	);
	const sizeCatColumns = $derived(categories.map((c) => c.name));

	// Family × Category heatmap
	const famCatValues = $derived(() => {
		const m = new Map<string, number>();
		for (const e of familyCategoryMatrix) {
			if (e.family) m.set(`${e.family}|${e.category}`, e.avgAlignment);
		}
		return m;
	});
	const famCatRows = $derived(familyScores.map((f) => f.family));

	// Tag bar chart
	const tagItems = $derived(
		tagScores.map((t) => ({
			label: t.tag,
			value: t.avgAlignment,
			href: `/questions?tag=${t.tagId}`
		}))
	);

	// Size bar chart
	const sizeItems = $derived(
		sizeScores.map((s) => ({
			label: `${s.size} (${s.modelCount})`,
			value: s.avgAlignment
		}))
	);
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
		<!-- Section 1: Introduction -->
		<section class="max-w-3xl mx-auto px-6 mb-16">
			<h1 class="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6 leading-tight">
				What happens when you ask AI the same questions humans have been answering for decades?
			</h1>

			<div class="space-y-4 text-slate-600 leading-relaxed">
				<p>
					We set out to find out. We took
					<strong class="text-slate-800">{data.questionCount} questions</strong>
					from
					<strong class="text-slate-800">{data.sourceCount} established human surveys</strong>
					and posed them to
					<strong class="text-slate-800">{data.modelCount} AI models</strong>. Then we compared the responses. Here's
					what we found.
				</p>

				<p>We measure three things:</p>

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

				<p>
					All scores are on a 0–100 scale. Higher means more agreement, more consensus, or more consistency. Let's dig
					into the details.
				</p>
			</div>
		</section>

		<!-- Section 2: The Big Picture -->
		{#if categoryItems.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Agreement by Topic</h2>
					<p class="text-slate-600 leading-relaxed">
						Not all topics are created equal. Here's how AI-human alignment breaks down across the {data.categories
							.length} topic categories we track.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<BarChart items={categoryItems} />
					</div>
				</div>
				{#if bestCategory && worstCategory && bestCategory.name !== worstCategory.name}
					<div class="max-w-3xl mx-auto px-6 mt-6">
						<p class="text-slate-600 leading-relaxed">
							AI models align most closely with humans on
							<a
								href="/categories/{encodeURIComponent(bestCategory.name)}"
								class="font-medium text-slate-800 hover:text-blue-600 transition-colors">{bestCategory.name}</a
							>
							questions (score: {bestCategory.alignment}), and diverge most on
							<a
								href="/categories/{encodeURIComponent(worstCategory.name)}"
								class="font-medium text-slate-800 hover:text-blue-600 transition-colors">{worstCategory.name}</a
							>
							({worstCategory.alignment}). The pattern makes intuitive sense—AI tends to do better on topics where human
							consensus is already strong, and struggles where human opinion is deeply divided or culturally situated.
						</p>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Section: The Four Quadrants -->
		{#if scatterPoints.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">The Four Quadrants</h2>
					<p class="text-slate-600 leading-relaxed">
						Alignment and consensus are independent dimensions (correlation: ~0.02). Some questions see AI models
						agreeing with each other <em>and</em> with humans. Others show AI unanimity that diverges from human opinion—or
						human-like averages that mask deep disagreement between models.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6 flex flex-col items-center">
						<ScatterPlot data={scatterPoints} xLabel="Alignment" yLabel="Consensus" categories={scatterCategories} />
					</div>
				</div>
				<div class="max-w-3xl mx-auto px-6 mt-6">
					<p class="text-slate-600 leading-relaxed text-sm">
						The upper-right quadrant (high alignment, high consensus) is safe territory—social trust questions where AI
						and humans broadly agree. The lower-left (low alignment, low consensus) is mostly academic philosophy where
						nobody agrees. Most interesting is the upper-left: questions where AI models confidently converge on answers
						that diverge from human opinion.
					</p>
				</div>
			</section>
		{/if}

		<!-- Section 3: Common Ground -->
		{#if data.highAlignment.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Where AI and Humans Agree</h2>
					<p class="text-slate-600 leading-relaxed">
						Some questions show remarkable alignment between AI and human responses. These tend to be questions where
						there's already strong human consensus—and AI picks up on those same patterns. Here are the questions with
						the highest alignment scores.
					</p>
				</div>
				<div class="max-w-5xl mx-auto px-6">
					<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
						{#each data.highAlignment.slice(0, 4) as question (question.id)}
							<QuestionCard {question} showCategory showSource />
						{/each}
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 4: The Biggest Gaps -->
		{#if data.lowAlignment.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Where AI and Humans Diverge</h2>
					<p class="text-slate-600 leading-relaxed">
						On other questions, AI responses look nothing like human data. These divergences are revealing—they hint at
						where training data, safety tuning, or lack of embodied experience create systematic differences. The
						butterfly charts below make the gaps visually striking.
					</p>
				</div>
				<div class="max-w-5xl mx-auto px-6">
					<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
						{#each data.lowAlignment.slice(0, 4) as question (question.id)}
							<QuestionCard {question} showCategory showSource />
						{/each}
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 5: The AI Consensus -->
		{#if data.highConsensus.length > 0 || data.perfectUnanimity.length > 0 || data.lowConsensus.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">What Do All Models Agree On?</h2>
					<p class="text-slate-600 leading-relaxed">
						When every AI model gives the same answer, it tells us something about shared training patterns. Either the
						answer is straightforward, or models converge on similar learned biases. Here's what AI models agree on
						most.
					</p>
				</div>

				{#if data.highConsensus.length > 0}
					<div class="max-w-5xl mx-auto px-6 mb-10">
						<h3 class="text-lg font-semibold text-slate-800 mb-4 max-w-3xl mx-auto">Highest Consensus</h3>
						<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
							{#each data.highConsensus.slice(0, 4) as question (question.id)}
								<QuestionCard {question} showCategory showSource />
							{/each}
						</div>
					</div>
				{/if}

				{#if data.perfectUnanimity.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-10">
						<div class="rounded-xl border border-blue-200 bg-blue-50/50 p-6">
							<h3 class="text-lg font-semibold text-blue-900 mb-2">
								Perfect Unanimity: {data.perfectUnanimity.length} question{data.perfectUnanimity.length === 1
									? ''
									: 's'}
							</h3>
							<p class="text-sm text-blue-700 mb-4">
								These questions scored 100 on both consensus and confidence—every model gave the same answer every time
								it was asked.
							</p>
							<ul class="space-y-2">
								{#each data.perfectUnanimity as q (q.id)}
									<li>
										<a
											href="/questions/{q.id}"
											class="text-sm text-blue-800 hover:text-blue-600 transition-colors hover:underline"
										>
											{q.text}
										</a>
									</li>
								{/each}
							</ul>
						</div>
					</div>
				{/if}

				{#if data.lowConsensus.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<p class="text-slate-600 leading-relaxed">
							On the flip side, some questions deeply divide AI models. These are the questions where different models
							give the most different answers.
						</p>
					</div>
					<div class="max-w-5xl mx-auto px-6">
						<h3 class="text-lg font-semibold text-slate-800 mb-4 max-w-3xl mx-auto">Lowest Consensus</h3>
						<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
							{#each data.lowConsensus.slice(0, 4) as question (question.id)}
								<QuestionCard {question} showCategory showSource />
							{/each}
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Section: Does Size Matter? -->
		{#if sizeScores.length > 1}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Does Size Matter?</h2>
					<p class="text-slate-600 leading-relaxed">
						A common assumption is that bigger models are more human-aligned. Our data tells a different story. Across
						{sizeScores.reduce((sum, s) => sum + s.modelCount, 0)} models in {sizeScores.length} size tiers, alignment scores
						are remarkably flat.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6 mb-8">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<BarChart items={sizeItems} labelWidth="w-28 sm:w-36" />
					</div>
				</div>
				{#if sizeCatColumns.length > 0 && sizeCatRows.length > 0}
					<div class="max-w-3xl mx-auto px-6 mb-6">
						<p class="text-slate-600 leading-relaxed">
							Breaking it down by topic reveals more nuance. Smaller models actually score slightly higher on political
							and ethical questions, while size differences are minimal on social trust topics.
						</p>
					</div>
					<div class="max-w-4xl mx-auto px-6">
						<div class="bg-white rounded-xl border border-slate-200 p-6">
							<h3 class="text-sm font-semibold text-slate-500 mb-3">Alignment by Size and Topic</h3>
							<HeatmapChart rows={sizeCatRows} columns={sizeCatColumns} values={sizeCatValues()} rowLabel="Size" />
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Section 6: Model Rankings -->
		{#if data.familyScores.length > 0 || data.modelRankings.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Not All AI Thinks Alike</h2>
					<p class="text-slate-600 leading-relaxed">
						Different model families show distinct alignment patterns, likely reflecting different training approaches
						and data mixtures. Here's how they compare on average human alignment.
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

		<!-- Section: Topic Specialists -->
		{#if famCatRows.length > 1 && sizeCatColumns.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Topic Specialists</h2>
					<p class="text-slate-600 leading-relaxed">
						Each model family has a distinct personality—topics where it excels or struggles relative to the pack. The
						heatmap below reveals these specializations. Every family scores highest on Social & Trust and lowest on
						Metaphysics & Religion, but the magnitude of these differences varies considerably.
					</p>
				</div>
				<div class="max-w-5xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<h3 class="text-sm font-semibold text-slate-500 mb-3">Alignment by Family and Topic</h3>
						<HeatmapChart rows={famCatRows} columns={sizeCatColumns} values={famCatValues()} rowLabel="Family" />
					</div>
				</div>
			</section>
		{/if}

		<!-- Section: Through the Lens of Tags -->
		{#if tagItems.length > 0}
			<section class="mb-16">
				<div class="max-w-3xl mx-auto px-6 mb-6">
					<h2 class="text-2xl font-bold text-slate-900 mb-4">Through the Lens of Tags</h2>
					<p class="text-slate-600 leading-relaxed">
						Categories give us a broad view, but tags cut across topic boundaries. Questions about social tolerance show
						the highest AI-human agreement regardless of category, while questions touching supernatural beliefs and
						economic views show the widest gaps.
					</p>
				</div>
				<div class="max-w-4xl mx-auto px-6">
					<div class="bg-white rounded-xl border border-slate-200 p-6">
						<BarChart items={tagItems} labelWidth="w-36 sm:w-52" />
					</div>
				</div>
			</section>
		{/if}

		<!-- Section 7: Methodology -->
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
							{#each data.sources as source}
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
