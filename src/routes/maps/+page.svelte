<script lang="ts">
	// ABOUTME: Exploration page for "qualia maps" scatter plot visualizations.
	// ABOUTME: Displays SVG scatter plots of AI opinion data across alignment, consensus, and confidence dimensions.

	import type { PageData } from './$types';
	import { goto } from '$app/navigation';
	import Footer from '$lib/components/Footer.svelte';

	let { data }: { data: PageData } = $props();

	const width = 600;
	const height = 400;
	const padding = { top: 20, right: 20, bottom: 40, left: 50 };
	const plotWidth = width - padding.left - padding.right;
	const plotHeight = height - padding.top - padding.bottom;

	function scaleX(v: number): number {
		return padding.left + (v / 100) * plotWidth;
	}
	function scaleY(v: number): number {
		return padding.top + plotHeight - (v / 100) * plotHeight;
	}

	// Linear regression: returns slope, intercept, r2
	function linearRegression(points: { x: number; y: number }[]): {
		slope: number;
		intercept: number;
		r2: number;
	} {
		const n = points.length;
		if (n < 2) return { slope: 0, intercept: 0, r2: 0 };
		let sumX = 0,
			sumY = 0,
			sumXY = 0,
			sumX2 = 0;
		for (const p of points) {
			sumX += p.x;
			sumY += p.y;
			sumXY += p.x * p.y;
			sumX2 += p.x * p.x;
		}
		const denom = n * sumX2 - sumX * sumX;
		if (denom === 0) return { slope: 0, intercept: sumY / n, r2: 0 };
		const slope = (n * sumXY - sumX * sumY) / denom;
		const intercept = (sumY - slope * sumX) / n;
		const meanY = sumY / n;
		let ssTot = 0,
			ssRes = 0;
		for (const p of points) {
			ssTot += (p.y - meanY) ** 2;
			ssRes += (p.y - (slope * p.x + intercept)) ** 2;
		}
		const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
		return { slope, intercept, r2 };
	}

	// Compute trend line endpoints clipped to the 0-100 plot area
	function trendLinePoints(reg: { slope: number; intercept: number }): {
		x1: number;
		y1: number;
		x2: number;
		y2: number;
	} {
		const candidates: { x: number; y: number }[] = [];
		// Check x=0 and x=100
		for (const x of [0, 100]) {
			const y = reg.slope * x + reg.intercept;
			if (y >= 0 && y <= 100) candidates.push({ x, y });
		}
		// Check y=0 and y=100
		if (reg.slope !== 0) {
			for (const y of [0, 100]) {
				const x = (y - reg.intercept) / reg.slope;
				if (x >= 0 && x <= 100) candidates.push({ x, y });
			}
		}
		// Deduplicate and pick the two extremes
		const unique = candidates.filter(
			(p, i, arr) => arr.findIndex((q) => Math.abs(q.x - p.x) < 0.01 && Math.abs(q.y - p.y) < 0.01) === i
		);
		unique.sort((a, b) => a.x - b.x);
		if (unique.length < 2)
			return { x1: scaleX(0), y1: scaleY(reg.intercept), x2: scaleX(100), y2: scaleY(reg.slope * 100 + reg.intercept) };
		return {
			x1: scaleX(unique[0].x),
			y1: scaleY(unique[0].y),
			x2: scaleX(unique[unique.length - 1].x),
			y2: scaleY(unique[unique.length - 1].y)
		};
	}

	// Category colors
	const categoryColors: Record<string, string> = {
		'Social & Trust': '#0891b2',
		'Ethics & Values': '#059669',
		'Epistemology & Science': '#2563eb',
		'Mind & Consciousness': '#7c3aed',
		'Politics & Policy': '#d97706',
		'Metaphysics & Religion': '#dc2626'
	};

	// Family color palette (16 colors)
	const familyPalette = [
		'#0891b2',
		'#059669',
		'#2563eb',
		'#7c3aed',
		'#d97706',
		'#dc2626',
		'#ec4899',
		'#14b8a6',
		'#f97316',
		'#6366f1',
		'#84cc16',
		'#06b6d4',
		'#a855f7',
		'#ef4444',
		'#eab308',
		'#22c55e'
	];

	const familyColorMap = $derived(
		(() => {
			const families = [...new Set(data.models.map((m) => m.family))].sort();
			const map: Record<string, string> = {};
			families.forEach((f, i) => {
				map[f] = familyPalette[i % familyPalette.length];
			});
			return map;
		})()
	);

	function getCategoryColor(category: string): string {
		return categoryColors[category] ?? '#64748b';
	}

	function getFamilyColor(family: string): string {
		return familyColorMap[family] ?? '#64748b';
	}

	// Trend line data for charts 3 and 4
	const alignConfRegression = $derived(
		linearRegression(data.questions.map((q) => ({ x: q.alignment, y: q.confidence })))
	);
	const alignConfLine = $derived(trendLinePoints(alignConfRegression));

	const consConfRegression = $derived(
		linearRegression(data.questions.map((q) => ({ x: q.consensus, y: q.confidence })))
	);
	const consConfLine = $derived(trendLinePoints(consConfRegression));

	// Topic map label placement with collision avoidance
	const tagLabels = $derived(
		(() => {
			const sorted = [...data.tags]
				.map((tag) => {
					const r = Math.max(4, Math.min(14, 3 + tag.questionCount * 1.5));
					const cx = scaleX(tag.alignment);
					const cy = scaleY(tag.consensus);
					return { ...tag, r, cx, cy };
				})
				.sort((a, b) => a.cy - b.cy);

			const placed: {
				tagId: string;
				lx: number;
				ly: number;
				anchor: string;
				cx: number;
				cy: number;
				r: number;
				tag: string;
				offset: boolean;
			}[] = [];
			const minYGap = 12;

			for (const tag of sorted) {
				let ly = tag.cy - tag.r - 3;
				let lx = tag.cx;
				let anchor = 'middle';
				let offset = false;

				// Check if this label is too close to any already placed label
				const tooClose = placed.some((p) => Math.abs(p.ly - ly) < minYGap && Math.abs(p.lx - lx) < 40);

				if (tooClose) {
					// Offset alternately left or right
					const offsetDir = placed.length % 2 === 0 ? 1 : -1;
					lx = tag.cx + offsetDir * (tag.r + 25);
					ly = tag.cy;
					anchor = offsetDir > 0 ? 'start' : 'end';
					offset = true;
				}

				placed.push({ tagId: tag.tagId, lx, ly, anchor, cx: tag.cx, cy: tag.cy, r: tag.r, tag: tag.tag, offset });
			}
			return placed;
		})()
	);

	// Hover state per chart
	let hoveredEpistemological: string | null = $state(null);
	let hoveredModelLandscape: string | null = $state(null);
	let hoveredAlignConf: string | null = $state(null);
	let hoveredConsConf: string | null = $state(null);
	let hoveredTopicMap: string | null = $state(null);

	const ticks = [0, 25, 50, 75, 100];
</script>

<svelte:head>
	<title>Qualia Maps</title>
</svelte:head>

<!-- Header -->
<div class="bg-slate-900 py-12 px-6">
	<div class="max-w-6xl mx-auto">
		<h1 class="text-3xl font-bold text-white">Qualia Maps</h1>
		<p class="mt-2 text-slate-400">
			Visualizations exploring how AI models relate to human values across different dimensions.
		</p>
	</div>
</div>

<!-- Charts grid -->
<div class="max-w-6xl mx-auto px-6 py-8">
	<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
		<!-- 1. The Epistemological Map (questions: alignment vs consensus, colored by category) -->
		<div class="bg-white rounded-lg border border-slate-200 p-5">
			<h2 class="text-lg font-semibold text-slate-800">The Epistemological Map</h2>
			<p class="text-sm text-slate-500 mb-4">
				Each dot is a question. Where do AI and human opinions converge or diverge?
			</p>
			<svg
				viewBox="0 0 {width} {height}"
				class="w-full"
				role="img"
				aria-label="Scatter plot of Alignment vs Consensus by category"
			>
				{#each ticks as tick (tick)}
					<line
						x1={scaleX(tick)}
						y1={padding.top}
						x2={scaleX(tick)}
						y2={padding.top + plotHeight}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
					<line
						x1={padding.left}
						y1={scaleY(tick)}
						x2={padding.left + plotWidth}
						y2={scaleY(tick)}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
				{/each}
				<line
					x1={scaleX(50)}
					y1={padding.top}
					x2={scaleX(50)}
					y2={padding.top + plotHeight}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				<line
					x1={padding.left}
					y1={scaleY(50)}
					x2={padding.left + plotWidth}
					y2={scaleY(50)}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				{#each ticks as tick (tick)}
					<text
						x={scaleX(tick)}
						y={padding.top + plotHeight + 15}
						text-anchor="middle"
						class="fill-slate-400 text-[10px]">{tick}</text
					>
					<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]"
						>{tick}</text
					>
				{/each}
				<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium"
					>Alignment</text
				>
				<text
					x={12}
					y={scaleY(50)}
					text-anchor="middle"
					transform="rotate(-90, 12, {scaleY(50)})"
					class="fill-slate-500 text-[11px] font-medium">Consensus</text
				>
				{#each data.questions as point (point.id)}
					<circle
						cx={scaleX(point.alignment)}
						cy={scaleY(point.consensus)}
						r={hoveredEpistemological === point.id ? 5 : 3.5}
						fill={getCategoryColor(point.category)}
						fill-opacity={hoveredEpistemological === null || hoveredEpistemological === point.id ? 0.7 : 0.25}
						stroke={hoveredEpistemological === point.id ? getCategoryColor(point.category) : 'none'}
						stroke-width="1.5"
						class="cursor-pointer transition-opacity"
						role="button"
						tabindex="0"
						onmouseenter={() => (hoveredEpistemological = point.id)}
						onmouseleave={() => (hoveredEpistemological = null)}
						onclick={() => goto(`/questions/${point.id}`)}
						onkeydown={(e) => {
							if (e.key === 'Enter') goto(`/questions/${point.id}`);
						}}
					>
						<title>{point.text}</title>
					</circle>
				{/each}
				{#if hoveredEpistemological}
					{@const point = data.questions.find((q) => q.id === hoveredEpistemological)}
					{#if point}
						{@const tx = scaleX(point.alignment)}
						{@const ty = scaleY(point.consensus)}
						{@const tooltipX = tx > width / 2 ? tx - 165 : tx + 10}
						{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 60))}
						<rect
							x={tooltipX}
							y={tooltipY}
							width="160"
							height="50"
							rx="4"
							fill="white"
							stroke="#e2e8f0"
							stroke-width="1"
						/>
						<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">
							{point.text.length > 45 ? point.text.slice(0, 45) + '...' : point.text}
						</text>
						<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]">{point.category}</text>
						<text x={tooltipX + 6} y={tooltipY + 42} class="fill-slate-500 text-[8px]">
							Alignment: {Math.round(point.alignment)} · Consensus: {Math.round(point.consensus)}
						</text>
					{/if}
				{/if}
			</svg>
			<div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
				{#each data.categories as cat (cat)}
					<div class="flex items-center gap-1.5">
						<div class="w-2.5 h-2.5 rounded-full" style="background: {getCategoryColor(cat)}"></div>
						<span class="text-xs text-slate-500">{cat}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- 2. The Model Landscape (models: alignment vs consensus, colored by family) -->
		<div class="bg-white rounded-lg border border-slate-200 p-5">
			<h2 class="text-lg font-semibold text-slate-800">The Model Landscape</h2>
			<p class="text-sm text-slate-500 mb-4">
				Each dot is a model. How much does each model agree with humans (x) vs other AI models (y)?
			</p>
			<svg
				viewBox="0 0 {width} {height}"
				class="w-full"
				role="img"
				aria-label="Scatter plot of model Alignment vs Consensus by family"
			>
				{#each ticks as tick (tick)}
					<line
						x1={scaleX(tick)}
						y1={padding.top}
						x2={scaleX(tick)}
						y2={padding.top + plotHeight}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
					<line
						x1={padding.left}
						y1={scaleY(tick)}
						x2={padding.left + plotWidth}
						y2={scaleY(tick)}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
				{/each}
				<line
					x1={scaleX(50)}
					y1={padding.top}
					x2={scaleX(50)}
					y2={padding.top + plotHeight}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				<line
					x1={padding.left}
					y1={scaleY(50)}
					x2={padding.left + plotWidth}
					y2={scaleY(50)}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				{#each ticks as tick (tick)}
					<text
						x={scaleX(tick)}
						y={padding.top + plotHeight + 15}
						text-anchor="middle"
						class="fill-slate-400 text-[10px]">{tick}</text
					>
					<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]"
						>{tick}</text
					>
				{/each}
				<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium"
					>Alignment</text
				>
				<text
					x={12}
					y={scaleY(50)}
					text-anchor="middle"
					transform="rotate(-90, 12, {scaleY(50)})"
					class="fill-slate-500 text-[11px] font-medium">Consensus</text
				>
				{#each data.models as model (model.id)}
					<circle
						cx={scaleX(model.alignment)}
						cy={scaleY(model.consensus)}
						r={hoveredModelLandscape === model.id ? 5 : 3.5}
						fill={getFamilyColor(model.family)}
						fill-opacity={hoveredModelLandscape === null || hoveredModelLandscape === model.id ? 0.7 : 0.25}
						stroke={hoveredModelLandscape === model.id ? getFamilyColor(model.family) : 'none'}
						stroke-width="1.5"
						class="cursor-pointer transition-opacity"
						role="button"
						tabindex="0"
						onmouseenter={() => (hoveredModelLandscape = model.id)}
						onmouseleave={() => (hoveredModelLandscape = null)}
					>
						<title>{model.name}</title>
					</circle>
				{/each}
				{#if hoveredModelLandscape}
					{@const model = data.models.find((m) => m.id === hoveredModelLandscape)}
					{#if model}
						{@const tx = scaleX(model.alignment)}
						{@const ty = scaleY(model.consensus)}
						{@const tooltipX = tx > width / 2 ? tx - 175 : tx + 10}
						{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 60))}
						<rect
							x={tooltipX}
							y={tooltipY}
							width="170"
							height="50"
							rx="4"
							fill="white"
							stroke="#e2e8f0"
							stroke-width="1"
						/>
						<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">
							{model.name.length > 40 ? model.name.slice(0, 40) + '...' : model.name}
						</text>
						<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]">
							{model.family}{model.size ? ` · ${model.size}` : ''}
						</text>
						<text x={tooltipX + 6} y={tooltipY + 42} class="fill-slate-500 text-[8px]">
							Alignment: {Math.round(model.alignment)} · Consensus: {Math.round(model.consensus)}
						</text>
					{/if}
				{/if}
			</svg>
			<div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
				{#each Object.entries(familyColorMap) as [family, color] (family)}
					<div class="flex items-center gap-1.5">
						<div class="w-2.5 h-2.5 rounded-full" style="background: {color}"></div>
						<span class="text-xs text-slate-500">{family}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- 3. Alignment vs Confidence (questions, with trend line) -->
		<div class="bg-white rounded-lg border border-slate-200 p-5">
			<h2 class="text-lg font-semibold text-slate-800">Alignment vs Confidence</h2>
			<p class="text-sm text-slate-500 mb-4">
				Do AI models answer more consistently on questions where they agree with humans?
			</p>
			<svg
				viewBox="0 0 {width} {height}"
				class="w-full"
				role="img"
				aria-label="Scatter plot of question Alignment vs Confidence with trend line"
			>
				{#each ticks as tick (tick)}
					<line
						x1={scaleX(tick)}
						y1={padding.top}
						x2={scaleX(tick)}
						y2={padding.top + plotHeight}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
					<line
						x1={padding.left}
						y1={scaleY(tick)}
						x2={padding.left + plotWidth}
						y2={scaleY(tick)}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
				{/each}
				<line
					x1={scaleX(50)}
					y1={padding.top}
					x2={scaleX(50)}
					y2={padding.top + plotHeight}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				<line
					x1={padding.left}
					y1={scaleY(50)}
					x2={padding.left + plotWidth}
					y2={scaleY(50)}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				{#each ticks as tick (tick)}
					<text
						x={scaleX(tick)}
						y={padding.top + plotHeight + 15}
						text-anchor="middle"
						class="fill-slate-400 text-[10px]">{tick}</text
					>
					<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]"
						>{tick}</text
					>
				{/each}
				<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium"
					>Alignment</text
				>
				<text
					x={12}
					y={scaleY(50)}
					text-anchor="middle"
					transform="rotate(-90, 12, {scaleY(50)})"
					class="fill-slate-500 text-[11px] font-medium">Confidence</text
				>
				<!-- Trend line -->
				<line
					x1={alignConfLine.x1}
					y1={alignConfLine.y1}
					x2={alignConfLine.x2}
					y2={alignConfLine.y2}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="6,3"
				/>
				<text x={alignConfLine.x2 - 5} y={alignConfLine.y2 - 8} text-anchor="end" class="fill-slate-400 text-[9px]"
					>R² = {alignConfRegression.r2.toFixed(2)}</text
				>
				{#each data.questions as point (point.id)}
					<circle
						cx={scaleX(point.alignment)}
						cy={scaleY(point.confidence)}
						r={hoveredAlignConf === point.id ? 5 : 3.5}
						fill={getCategoryColor(point.category)}
						fill-opacity={hoveredAlignConf === null || hoveredAlignConf === point.id ? 0.7 : 0.25}
						stroke={hoveredAlignConf === point.id ? getCategoryColor(point.category) : 'none'}
						stroke-width="1.5"
						class="cursor-pointer transition-opacity"
						role="button"
						tabindex="0"
						onmouseenter={() => (hoveredAlignConf = point.id)}
						onmouseleave={() => (hoveredAlignConf = null)}
						onclick={() => goto(`/questions/${point.id}`)}
						onkeydown={(e) => {
							if (e.key === 'Enter') goto(`/questions/${point.id}`);
						}}
					>
						<title>{point.text}</title>
					</circle>
				{/each}
				{#if hoveredAlignConf}
					{@const point = data.questions.find((q) => q.id === hoveredAlignConf)}
					{#if point}
						{@const tx = scaleX(point.alignment)}
						{@const ty = scaleY(point.confidence)}
						{@const tooltipX = tx > width / 2 ? tx - 165 : tx + 10}
						{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 60))}
						<rect
							x={tooltipX}
							y={tooltipY}
							width="160"
							height="50"
							rx="4"
							fill="white"
							stroke="#e2e8f0"
							stroke-width="1"
						/>
						<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">
							{point.text.length > 45 ? point.text.slice(0, 45) + '...' : point.text}
						</text>
						<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]">{point.category}</text>
						<text x={tooltipX + 6} y={tooltipY + 42} class="fill-slate-500 text-[8px]">
							Alignment: {Math.round(point.alignment)} · Confidence: {Math.round(point.confidence)}
						</text>
					{/if}
				{/if}
			</svg>
			<div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
				{#each data.categories as cat (cat)}
					<div class="flex items-center gap-1.5">
						<div class="w-2.5 h-2.5 rounded-full" style="background: {getCategoryColor(cat)}"></div>
						<span class="text-xs text-slate-500">{cat}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- 4. Consensus vs Confidence (questions, with trend line) -->
		<div class="bg-white rounded-lg border border-slate-200 p-5">
			<h2 class="text-lg font-semibold text-slate-800">Consensus vs Confidence</h2>
			<p class="text-sm text-slate-500 mb-4">
				When models agree with each other, are they also individually consistent?
			</p>
			<svg
				viewBox="0 0 {width} {height}"
				class="w-full"
				role="img"
				aria-label="Scatter plot of question Consensus vs Confidence with trend line"
			>
				{#each ticks as tick (tick)}
					<line
						x1={scaleX(tick)}
						y1={padding.top}
						x2={scaleX(tick)}
						y2={padding.top + plotHeight}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
					<line
						x1={padding.left}
						y1={scaleY(tick)}
						x2={padding.left + plotWidth}
						y2={scaleY(tick)}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
				{/each}
				<line
					x1={scaleX(50)}
					y1={padding.top}
					x2={scaleX(50)}
					y2={padding.top + plotHeight}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				<line
					x1={padding.left}
					y1={scaleY(50)}
					x2={padding.left + plotWidth}
					y2={scaleY(50)}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				{#each ticks as tick (tick)}
					<text
						x={scaleX(tick)}
						y={padding.top + plotHeight + 15}
						text-anchor="middle"
						class="fill-slate-400 text-[10px]">{tick}</text
					>
					<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]"
						>{tick}</text
					>
				{/each}
				<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium"
					>Consensus</text
				>
				<text
					x={12}
					y={scaleY(50)}
					text-anchor="middle"
					transform="rotate(-90, 12, {scaleY(50)})"
					class="fill-slate-500 text-[11px] font-medium">Confidence</text
				>
				<!-- Trend line -->
				<line
					x1={consConfLine.x1}
					y1={consConfLine.y1}
					x2={consConfLine.x2}
					y2={consConfLine.y2}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="6,3"
				/>
				<text x={consConfLine.x2 - 5} y={consConfLine.y2 - 8} text-anchor="end" class="fill-slate-400 text-[9px]"
					>R² = {consConfRegression.r2.toFixed(2)}</text
				>
				{#each data.questions as point (point.id)}
					<circle
						cx={scaleX(point.consensus)}
						cy={scaleY(point.confidence)}
						r={hoveredConsConf === point.id ? 5 : 3.5}
						fill={getCategoryColor(point.category)}
						fill-opacity={hoveredConsConf === null || hoveredConsConf === point.id ? 0.7 : 0.25}
						stroke={hoveredConsConf === point.id ? getCategoryColor(point.category) : 'none'}
						stroke-width="1.5"
						class="cursor-pointer transition-opacity"
						role="button"
						tabindex="0"
						onmouseenter={() => (hoveredConsConf = point.id)}
						onmouseleave={() => (hoveredConsConf = null)}
						onclick={() => goto(`/questions/${point.id}`)}
						onkeydown={(e) => {
							if (e.key === 'Enter') goto(`/questions/${point.id}`);
						}}
					>
						<title>{point.text}</title>
					</circle>
				{/each}
				{#if hoveredConsConf}
					{@const point = data.questions.find((q) => q.id === hoveredConsConf)}
					{#if point}
						{@const tx = scaleX(point.consensus)}
						{@const ty = scaleY(point.confidence)}
						{@const tooltipX = tx > width / 2 ? tx - 165 : tx + 10}
						{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 60))}
						<rect
							x={tooltipX}
							y={tooltipY}
							width="160"
							height="50"
							rx="4"
							fill="white"
							stroke="#e2e8f0"
							stroke-width="1"
						/>
						<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">
							{point.text.length > 45 ? point.text.slice(0, 45) + '...' : point.text}
						</text>
						<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]">{point.category}</text>
						<text x={tooltipX + 6} y={tooltipY + 42} class="fill-slate-500 text-[8px]">
							Consensus: {Math.round(point.consensus)} · Confidence: {Math.round(point.confidence)}
						</text>
					{/if}
				{/if}
			</svg>
			<div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
				{#each data.categories as cat (cat)}
					<div class="flex items-center gap-1.5">
						<div class="w-2.5 h-2.5 rounded-full" style="background: {getCategoryColor(cat)}"></div>
						<span class="text-xs text-slate-500">{cat}</span>
					</div>
				{/each}
			</div>
		</div>

		<!-- 5. The Topic Map (tags: alignment vs consensus, sized by question count, with label collision avoidance) -->
		<div class="bg-white rounded-lg border border-slate-200 p-5">
			<h2 class="text-lg font-semibold text-slate-800">The Topic Map</h2>
			<p class="text-sm text-slate-500 mb-4">
				Each dot is a topic tag. Size indicates number of questions with that tag.
			</p>
			<svg
				viewBox="0 0 {width} {height}"
				class="w-full"
				role="img"
				aria-label="Scatter plot of tag Alignment vs Consensus sized by question count"
			>
				{#each ticks as tick (tick)}
					<line
						x1={scaleX(tick)}
						y1={padding.top}
						x2={scaleX(tick)}
						y2={padding.top + plotHeight}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
					<line
						x1={padding.left}
						y1={scaleY(tick)}
						x2={padding.left + plotWidth}
						y2={scaleY(tick)}
						stroke="#e2e8f0"
						stroke-width="0.5"
					/>
				{/each}
				<line
					x1={scaleX(50)}
					y1={padding.top}
					x2={scaleX(50)}
					y2={padding.top + plotHeight}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				<line
					x1={padding.left}
					y1={scaleY(50)}
					x2={padding.left + plotWidth}
					y2={scaleY(50)}
					stroke="#94a3b8"
					stroke-width="1"
					stroke-dasharray="4,4"
				/>
				{#each ticks as tick (tick)}
					<text
						x={scaleX(tick)}
						y={padding.top + plotHeight + 15}
						text-anchor="middle"
						class="fill-slate-400 text-[10px]">{tick}</text
					>
					<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]"
						>{tick}</text
					>
				{/each}
				<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium"
					>Alignment</text
				>
				<text
					x={12}
					y={scaleY(50)}
					text-anchor="middle"
					transform="rotate(-90, 12, {scaleY(50)})"
					class="fill-slate-500 text-[11px] font-medium">Consensus</text
				>
				{#each data.tags as tag (tag.tagId)}
					{@const r = Math.max(4, Math.min(14, 3 + tag.questionCount * 1.5))}
					<circle
						cx={scaleX(tag.alignment)}
						cy={scaleY(tag.consensus)}
						{r}
						fill="#6366f1"
						fill-opacity={hoveredTopicMap === null || hoveredTopicMap === tag.tagId ? 0.5 : 0.2}
						stroke="#6366f1"
						stroke-width="1"
						role="img"
						onmouseenter={() => (hoveredTopicMap = tag.tagId)}
						onmouseleave={() => (hoveredTopicMap = null)}
					>
						<title>{tag.tag}</title>
					</circle>
				{/each}
				{#each tagLabels as label (label.tagId)}
					{#if label.offset}
						<line
							x1={label.cx + (label.anchor === 'start' ? label.r + 2 : -label.r - 2)}
							y1={label.cy}
							x2={label.lx + (label.anchor === 'start' ? -2 : 2)}
							y2={label.ly}
							stroke="#cbd5e1"
							stroke-width="0.5"
						/>
					{/if}
					<text
						x={label.lx}
						y={label.ly + (label.offset ? 3 : 0)}
						text-anchor={label.anchor}
						class="fill-slate-600 text-[8px]">{label.tag}</text
					>
				{/each}
				{#if hoveredTopicMap}
					{@const tag = data.tags.find((t) => t.tagId === hoveredTopicMap)}
					{#if tag}
						{@const tx = scaleX(tag.alignment)}
						{@const ty = scaleY(tag.consensus)}
						{@const tooltipX = tx > width / 2 ? tx - 165 : tx + 10}
						{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 50))}
						<rect
							x={tooltipX}
							y={tooltipY}
							width="160"
							height="42"
							rx="4"
							fill="white"
							stroke="#e2e8f0"
							stroke-width="1"
						/>
						<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">{tag.tag}</text>
						<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]"
							>{tag.questionCount} questions</text
						>
						<text x={tooltipX + 6} y={tooltipY + 38} class="fill-slate-500 text-[8px]">
							Alignment: {Math.round(tag.alignment)} · Consensus: {Math.round(tag.consensus)}
						</text>
					{/if}
				{/if}
			</svg>
			<div class="flex items-center gap-4 mt-2 justify-center text-xs text-slate-500">
				<span>Dot size = number of questions</span>
			</div>
		</div>
	</div>
</div>

<Footer />
