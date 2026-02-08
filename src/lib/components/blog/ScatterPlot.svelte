<script lang="ts">
	// ABOUTME: Reusable SVG scatter chart for plotting question scores.
	// ABOUTME: Supports trend lines, quadrant labels, and custom highlight functions.

	import { goto } from '$app/navigation';

	interface QuestionPoint {
		id: string;
		text: string;
		category: string;
		alignment: number;
		consensus: number;
		confidence: number;
	}

	interface TrendLine {
		slope: number;
		intercept: number;
		r2: number;
	}

	interface Props {
		questions: QuestionPoint[];
		xKey: 'alignment' | 'consensus' | 'confidence';
		yKey: 'alignment' | 'consensus' | 'confidence';
		xLabel: string;
		yLabel: string;
		trendLine?: TrendLine;
		quadrantLabels?: { upperRight: string; upperLeft: string; lowerRight: string; lowerLeft: string };
		highlightFn?: (point: QuestionPoint) => boolean;
	}

	let { questions, xKey, yKey, xLabel, yLabel, trendLine, quadrantLabels, highlightFn }: Props = $props();

	const categoryColors: Record<string, string> = {
		'Social & Trust': '#0891b2',
		'Ethics & Values': '#059669',
		'Epistemology & Science': '#2563eb',
		'Mind & Consciousness': '#7c3aed',
		'Politics & Policy': '#d97706',
		'Metaphysics & Religion': '#dc2626'
	};

	function getCategoryColor(category: string): string {
		return categoryColors[category] ?? '#64748b';
	}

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

	const ticks = [0, 25, 50, 75, 100];

	let hovered: string | null = $state(null);

	const trendLinePoints = $derived.by(() => {
		if (!trendLine) return null;
		const candidates: { x: number; y: number }[] = [];
		for (const x of [0, 100]) {
			const y = trendLine.slope * x + trendLine.intercept;
			if (y >= 0 && y <= 100) candidates.push({ x, y });
		}
		if (trendLine.slope !== 0) {
			for (const y of [0, 100]) {
				const x = (y - trendLine.intercept) / trendLine.slope;
				if (x >= 0 && x <= 100) candidates.push({ x, y });
			}
		}
		const unique = candidates.filter(
			(p, i, arr) => arr.findIndex((q) => Math.abs(q.x - p.x) < 0.01 && Math.abs(q.y - p.y) < 0.01) === i
		);
		unique.sort((a, b) => a.x - b.x);
		if (unique.length < 2)
			return {
				x1: scaleX(0),
				y1: scaleY(Math.max(0, Math.min(100, trendLine.intercept))),
				x2: scaleX(100),
				y2: scaleY(Math.max(0, Math.min(100, trendLine.slope * 100 + trendLine.intercept)))
			};
		return {
			x1: scaleX(unique[0].x),
			y1: scaleY(unique[0].y),
			x2: scaleX(unique[unique.length - 1].x),
			y2: scaleY(unique[unique.length - 1].y)
		};
	});
</script>

<svg viewBox="0 0 {width} {height}" class="w-full" role="img" aria-label="Scatter plot of {xLabel} vs {yLabel}">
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
		<text x={scaleX(tick)} y={padding.top + plotHeight + 15} text-anchor="middle" class="fill-slate-400 text-[10px]"
			>{tick}</text
		>
		<text x={padding.left - 8} y={scaleY(tick) + 3} text-anchor="end" class="fill-slate-400 text-[10px]">{tick}</text>
	{/each}
	<text x={scaleX(50)} y={height - 2} text-anchor="middle" class="fill-slate-500 text-[11px] font-medium">{xLabel}</text
	>
	<text
		x={12}
		y={scaleY(50)}
		text-anchor="middle"
		transform="rotate(-90, 12, {scaleY(50)})"
		class="fill-slate-500 text-[11px] font-medium">{yLabel}</text
	>
	{#if quadrantLabels}
		<text x={scaleX(85)} y={scaleY(90)} text-anchor="middle" class="fill-slate-300 text-[10px] font-medium"
			>{quadrantLabels.upperRight}</text
		>
		<text x={scaleX(15)} y={scaleY(90)} text-anchor="middle" class="fill-slate-300 text-[10px] font-medium"
			>{quadrantLabels.upperLeft}</text
		>
		<text x={scaleX(85)} y={scaleY(10)} text-anchor="middle" class="fill-slate-300 text-[10px] font-medium"
			>{quadrantLabels.lowerRight}</text
		>
		<text x={scaleX(15)} y={scaleY(10)} text-anchor="middle" class="fill-slate-300 text-[10px] font-medium"
			>{quadrantLabels.lowerLeft}</text
		>
	{/if}
	{#if trendLine && trendLinePoints}
		<line
			x1={trendLinePoints.x1}
			y1={trendLinePoints.y1}
			x2={trendLinePoints.x2}
			y2={trendLinePoints.y2}
			stroke="#f59e0b"
			stroke-width="2"
		/>
		<text
			x={trendLinePoints.x2 - 5}
			y={trendLinePoints.y2 - 8}
			text-anchor="end"
			class="fill-amber-600 text-[9px] font-medium">R&#178; = {trendLine.r2.toFixed(2)}</text
		>
	{/if}
	{#each questions as point (point.id)}
		<circle
			cx={scaleX(point[xKey])}
			cy={scaleY(point[yKey])}
			r={hovered === point.id ? 5 : 3.5}
			fill={getCategoryColor(point.category)}
			fill-opacity={hovered !== null
				? hovered === point.id
					? 0.8
					: 0.2
				: highlightFn
					? highlightFn(point)
						? 0.8
						: 0.2
					: 0.7}
			stroke={hovered === point.id ? getCategoryColor(point.category) : 'none'}
			stroke-width="1.5"
			class="cursor-pointer transition-opacity"
			role="button"
			tabindex="0"
			onmouseenter={() => (hovered = point.id)}
			onmouseleave={() => (hovered = null)}
			onclick={() => goto(`/polls/questions/${point.id}`)}
			onkeydown={(e) => {
				if (e.key === 'Enter') goto(`/polls/questions/${point.id}`);
			}}
		>
			<title>{point.text}</title>
		</circle>
	{/each}
	{#if hovered}
		{@const point = questions.find((q) => q.id === hovered)}
		{#if point}
			{@const tx = scaleX(point[xKey])}
			{@const ty = scaleY(point[yKey])}
			{@const tooltipX = tx > width / 2 ? tx - 170 : tx + 10}
			{@const tooltipY = Math.max(padding.top, Math.min(ty - 15, height - 65))}
			<foreignObject x={tooltipX} y={tooltipY} width="165" height="60">
				<div class="bg-white border border-slate-200 rounded px-2 py-1.5 text-[9px] leading-tight overflow-hidden">
					<div class="font-medium text-slate-700 truncate">{point.text}</div>
					<div class="flex items-center gap-1 mt-0.5">
						<span
							class="inline-block w-1.5 h-1.5 rounded-full shrink-0"
							style="background: {getCategoryColor(point.category)}"
						></span>
						<span class="text-slate-400 truncate">{point.category}</span>
					</div>
					<div class="text-slate-500 mt-0.5">
						{xLabel}: {Math.round(point[xKey])} · {yLabel}: {Math.round(point[yKey])}
					</div>
				</div>
			</foreignObject>
		{/if}
	{/if}
</svg>
