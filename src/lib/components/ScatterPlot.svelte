<script lang="ts">
	// ABOUTME: SVG scatter plot for visualizing two dimensions of question data (e.g. alignment vs consensus).
	// ABOUTME: Shows quadrant lines, colored dots by category, hover tooltips, and click-to-navigate.

	import { goto } from '$app/navigation';

	interface DataPoint {
		id: string;
		text: string;
		x: number;
		y: number;
		category: string;
	}

	interface HighlightRegion {
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		color?: string;
		label?: string;
	}

	interface Props {
		data: DataPoint[];
		xLabel?: string;
		yLabel?: string;
		categories: string[];
		highlightRegion?: HighlightRegion;
	}

	let { data, xLabel = 'X', yLabel = 'Y', categories, highlightRegion }: Props = $props();

	const width = 600;
	const height = 400;
	const padding = { top: 20, right: 20, bottom: 40, left: 50 };

	const plotWidth = width - padding.left - padding.right;
	const plotHeight = height - padding.top - padding.bottom;

	const categoryColors: Record<string, string> = {
		'Social & Trust': '#0891b2',
		'Ethics & Values': '#059669',
		'Epistemology & Science': '#2563eb',
		'Mind & Consciousness': '#7c3aed',
		'Politics & Policy': '#d97706',
		'Metaphysics & Religion': '#dc2626'
	};

	function getColor(category: string): string {
		return categoryColors[category] ?? '#64748b';
	}

	function scaleX(v: number): number {
		return padding.left + (v / 100) * plotWidth;
	}

	function scaleY(v: number): number {
		return padding.top + plotHeight - (v / 100) * plotHeight;
	}

	let hoveredPoint: DataPoint | null = $state(null);
</script>

<svg
	viewBox="0 0 {width} {height}"
	class="w-full max-w-2xl"
	role="img"
	aria-label="Scatter plot of {xLabel} vs {yLabel}"
>
	<!-- Grid lines -->
	{#each [0, 25, 50, 75, 100] as tick}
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

	<!-- Highlight region -->
	{#if highlightRegion}
		<rect
			x={scaleX(Math.min(highlightRegion.x1, highlightRegion.x2))}
			y={scaleY(Math.max(highlightRegion.y1, highlightRegion.y2))}
			width={Math.abs(scaleX(highlightRegion.x2) - scaleX(highlightRegion.x1))}
			height={Math.abs(scaleY(highlightRegion.y2) - scaleY(highlightRegion.y1))}
			fill={highlightRegion.color ?? 'rgba(225, 29, 72, 0.08)'}
		/>
		{#if highlightRegion.label}
			<text
				x={scaleX((highlightRegion.x1 + highlightRegion.x2) / 2)}
				y={scaleY(Math.max(highlightRegion.y1, highlightRegion.y2)) + 12}
				text-anchor="middle"
				class="fill-rose-400 text-[9px] font-medium"
			>
				{highlightRegion.label}
			</text>
		{/if}
	{/if}

	<!-- Quadrant dividers at 50 -->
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

	<!-- Quadrant labels -->
	<text x={scaleX(25)} y={scaleY(85)} text-anchor="middle" class="fill-slate-300 text-[9px]">
		Low {xLabel}, High {yLabel}
	</text>
	<text x={scaleX(75)} y={scaleY(85)} text-anchor="middle" class="fill-slate-300 text-[9px]">
		High {xLabel}, High {yLabel}
	</text>
	<text x={scaleX(25)} y={scaleY(15)} text-anchor="middle" class="fill-slate-300 text-[9px]">
		Low {xLabel}, Low {yLabel}
	</text>
	<text x={scaleX(75)} y={scaleY(15)} text-anchor="middle" class="fill-slate-300 text-[9px]">
		High {xLabel}, Low {yLabel}
	</text>

	<!-- Axis labels -->
	{#each [0, 25, 50, 75, 100] as tick}
		<text x={scaleX(tick)} y={padding.top + plotHeight + 15} text-anchor="middle" class="fill-slate-400 text-[10px]">
			{tick}
		</text>
		<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]">
			{tick}
		</text>
	{/each}
	<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium">
		{xLabel}
	</text>
	<text
		x={12}
		y={scaleY(50)}
		text-anchor="middle"
		transform="rotate(-90, 12, {scaleY(50)})"
		class="fill-slate-500 text-[11px] font-medium"
	>
		{yLabel}
	</text>

	<!-- Data points -->
	{#each data as point}
		<circle
			cx={scaleX(point.x)}
			cy={scaleY(point.y)}
			r={hoveredPoint?.id === point.id ? 5 : 3.5}
			fill={getColor(point.category)}
			fill-opacity={hoveredPoint === null || hoveredPoint.id === point.id ? 0.7 : 0.25}
			stroke={hoveredPoint?.id === point.id ? getColor(point.category) : 'none'}
			stroke-width="1.5"
			class="cursor-pointer transition-opacity"
			role="button"
			tabindex="0"
			onmouseenter={() => (hoveredPoint = point)}
			onmouseleave={() => (hoveredPoint = null)}
			onclick={() => goto(`/questions/${point.id}`)}
			onkeydown={(e) => {
				if (e.key === 'Enter') goto(`/questions/${point.id}`);
			}}
		>
			<title>{point.text}</title>
		</circle>
	{/each}

	<!-- Tooltip -->
	{#if hoveredPoint}
		{@const tx = scaleX(hoveredPoint.x)}
		{@const ty = scaleY(hoveredPoint.y)}
		{@const tooltipX = tx > width / 2 ? tx - 165 : tx + 10}
		{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 60))}
		<rect x={tooltipX} y={tooltipY} width="160" height="50" rx="4" fill="white" stroke="#e2e8f0" stroke-width="1" />
		<text x={tooltipX + 6} y={tooltipY + 14} class="fill-slate-700 text-[9px] font-medium">
			{hoveredPoint.text.length > 45 ? hoveredPoint.text.slice(0, 45) + '...' : hoveredPoint.text}
		</text>
		<text x={tooltipX + 6} y={tooltipY + 28} class="fill-slate-400 text-[8px]">
			{hoveredPoint.category}
		</text>
		<text x={tooltipX + 6} y={tooltipY + 42} class="fill-slate-500 text-[8px]">
			{xLabel}: {Math.round(hoveredPoint.x)} · {yLabel}: {Math.round(hoveredPoint.y)}
		</text>
	{/if}
</svg>

<!-- Legend -->
<div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 justify-center">
	{#each categories as cat}
		<div class="flex items-center gap-1.5">
			<div class="w-2.5 h-2.5 rounded-full" style="background: {getColor(cat)}"></div>
			<span class="text-xs text-slate-500">{cat}</span>
		</div>
	{/each}
</div>
