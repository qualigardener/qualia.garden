<script lang="ts">
	// ABOUTME: Question similarity map visualization using UMAP projection.
	// ABOUTME: Shows questions positioned by response pattern similarity across models.

	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { UMAP } from 'umap-js';
	import type { PageData } from './$types';
	import type { QuestionEntity } from './+page.server';

	let { data } = $props<{ data: PageData }>();

	// UMAP state
	interface Point {
		id: string;
		text: string;
		category: string;
		x: number;
		y: number;
	}

	let points = $state<Point[]>([]);
	let hoveredPoint = $state<Point | null>(null);
	let isComputing = $state(true);
	let error = $state<string | null>(null);

	// UMAP parameters - computed default based on question count
	const defaultNeighbors = $derived(Math.min(5, Math.max(2, data.questions.length - 1)));
	let nNeighbors = $state(5);
	let minDist = $state(0.1);
	let spread = $state(1.0);

	// Initialize nNeighbors when data changes
	$effect(() => {
		nNeighbors = defaultNeighbors;
	});

	// Color palette for categories (assigned dynamically)
	const categoryColorPalette = [
		'#2563EB',
		'#DC2626',
		'#059669',
		'#D97706',
		'#7C3AED',
		'#DB2777',
		'#0891B2',
		'#4F46E5',
		'#6B7280'
	];

	const categoryColors = $derived(
		Object.fromEntries(
			data.categories.map((cat: string, i: number) => [cat, categoryColorPalette[i % categoryColorPalette.length]])
		)
	);

	function getColor(category: string): string {
		return categoryColors[category] || '#6B7280';
	}

	// SVG dimensions
	const width = 800;
	const height = 600;
	const padding = 60;

	// Truncate question text for display
	function truncateText(text: string, maxLen: number = 60): string {
		if (text.length <= maxLen) return text;
		return text.slice(0, maxLen - 1) + '\u2026';
	}

	function computeUMAP() {
		if (data.questions.length < 2) {
			error = 'Need at least 2 questions with responses to create a map';
			isComputing = false;
			return;
		}

		isComputing = true;
		error = null;

		setTimeout(() => {
			try {
				const vectors = data.questions.map((q: QuestionEntity) => q.vector);
				const vectorLength = vectors[0].length;
				if (vectorLength === 0) {
					error = 'No response data available';
					isComputing = false;
					return;
				}

				const umap = new UMAP({
					nComponents: 2,
					nNeighbors: Math.min(nNeighbors, data.questions.length - 1),
					minDist,
					spread
				});

				const embedding = umap.fit(vectors);

				let minX = Infinity,
					maxX = -Infinity;
				let minY = Infinity,
					maxY = -Infinity;
				for (const [x, y] of embedding) {
					minX = Math.min(minX, x);
					maxX = Math.max(maxX, x);
					minY = Math.min(minY, y);
					maxY = Math.max(maxY, y);
				}

				const scaleX = (x: number) => padding + ((x - minX) / (maxX - minX || 1)) * (width - 2 * padding);
				const scaleY = (y: number) => padding + ((y - minY) / (maxY - minY || 1)) * (height - 2 * padding);

				points = data.questions.map((question: QuestionEntity, i: number) => ({
					id: question.id,
					text: question.text,
					category: question.category,
					x: scaleX(embedding[i][0]),
					y: scaleY(embedding[i][1])
				}));

				isComputing = false;
			} catch (err) {
				error = err instanceof Error ? err.message : 'Failed to compute UMAP';
				isComputing = false;
			}
		}, 10);
	}

	onMount(() => {
		computeUMAP();
	});

	function handleMouseEnter(point: Point) {
		hoveredPoint = point;
	}

	function handleMouseLeave() {
		hoveredPoint = null;
	}

	function handleClick(point: Point) {
		goto(`/polls/questions/${point.id}`);
	}

	// Calculate tooltip position to avoid clipping at edges
	function getTooltipPosition(point: Point): { x: number; anchorLeft: boolean } {
		const displayText = truncateText(point.text);
		const tooltipWidth = displayText.length * 7 + 16;
		const rightEdge = point.x + 12 + tooltipWidth;
		if (rightEdge > width - 10) {
			return { x: point.x - 12 - tooltipWidth, anchorLeft: true };
		}
		return { x: point.x + 12, anchorLeft: false };
	}
</script>

<svelte:head>
	<title>Question Map - Qualia Garden</title>
</svelte:head>

<div class="min-h-screen bg-gray-50">
	<main class="max-w-7xl mx-auto px-4 py-8">
		<h1 class="text-2xl font-bold text-gray-900 mb-2">Question Similarity Map</h1>
		<p class="text-gray-600 mb-6">
			Questions clustered by response patterns across {data.entityCount} models and human groups.
		</p>

		{#if error}
			<div class="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">{error}</div>
		{:else if isComputing}
			<div class="bg-white rounded-lg shadow p-8 flex items-center justify-center">
				<div class="text-center">
					<div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
					<p class="text-gray-600">Computing similarity map...</p>
				</div>
			</div>
		{:else}
			<div class="bg-white rounded-lg shadow p-6">
				<div class="flex gap-8">
					<div class="flex-1">
						<svg {width} {height} class="border border-gray-200 rounded">
							{#each points as point (point.id)}
								{@const isHovered = hoveredPoint?.id === point.id}
								<g
									role="button"
									tabindex="0"
									onmouseenter={() => handleMouseEnter(point)}
									onmouseleave={handleMouseLeave}
									onclick={() => handleClick(point)}
									onkeydown={(e) => e.key === 'Enter' && handleClick(point)}
									class="cursor-pointer"
								>
									<circle
										cx={point.x}
										cy={point.y}
										r={isHovered ? 10 : 8}
										fill={getColor(point.category)}
										stroke="white"
										stroke-width="2"
									/>
								</g>
							{/each}
							{#if hoveredPoint}
								{@const displayText = truncateText(hoveredPoint.text)}
								{@const tooltipPos = getTooltipPosition(hoveredPoint)}
								{@const tooltipWidth = displayText.length * 7 + 16}
								<g>
									<rect
										x={tooltipPos.x}
										y={hoveredPoint.y - 12}
										width={tooltipWidth}
										height="24"
										rx="4"
										fill="rgba(0,0,0,0.8)"
									/>
									<text x={tooltipPos.x + 8} y={hoveredPoint.y + 4} fill="white" font-size="12">
										{displayText}
									</text>
								</g>
							{/if}
						</svg>
					</div>
					<div class="w-56">
						<h3 class="font-semibold text-gray-900 mb-3">Parameters</h3>
						<div class="space-y-4">
							<div>
								<label for="neighbors-input" class="block text-sm text-gray-600 mb-1">Neighbors: {nNeighbors}</label>
								<input
									id="neighbors-input"
									type="range"
									min="2"
									max={Math.max(2, data.questions.length - 1)}
									bind:value={nNeighbors}
									class="w-full"
								/>
							</div>
							<div>
								<label for="min-dist-input" class="block text-sm text-gray-600 mb-1"
									>Min Distance: {minDist.toFixed(2)}</label
								>
								<input
									id="min-dist-input"
									type="range"
									min="0.01"
									max="1"
									step="0.01"
									bind:value={minDist}
									class="w-full"
								/>
							</div>
							<div>
								<label for="spread-input" class="block text-sm text-gray-600 mb-1">Spread: {spread.toFixed(1)}</label>
								<input id="spread-input" type="range" min="0.5" max="3" step="0.1" bind:value={spread} class="w-full" />
							</div>
							<button
								onclick={computeUMAP}
								disabled={isComputing}
								class="w-full px-3 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
							>
								{isComputing ? 'Computing...' : 'Recompute'}
							</button>
						</div>
						<div class="mt-6 pt-4 border-t">
							<h3 class="font-semibold text-gray-900 mb-3">Legend</h3>
							<div class="space-y-2">
								{#each data.categories as category (category)}
									<div class="flex items-center gap-2">
										<div class="w-4 h-4 rounded-full" style="background-color: {getColor(category)}"></div>
										<span class="text-sm text-gray-700">{category}</span>
									</div>
								{/each}
							</div>
						</div>
					</div>
				</div>
			</div>
		{/if}

		<!-- Footer info -->
		<div class="mt-6 text-sm text-gray-500 text-center">
			{data.questions.length} questions · {data.entityCount} entities
			{#if data.excludedQuestionCount > 0}
				<span class="text-gray-400">· {data.excludedQuestionCount} questions excluded (insufficient responses)</span>
			{/if}
		</div>
	</main>
</div>
