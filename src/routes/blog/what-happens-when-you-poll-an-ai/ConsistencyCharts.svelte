<script lang="ts">
	// ABOUTME: Side-by-side consistency scatter charts with trend lines.
	// ABOUTME: Shows consensus vs confidence and alignment vs confidence correlations.

	import ScatterPlot from '$lib/components/blog/ScatterPlot.svelte';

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
		};
	}

	let { data }: Props = $props();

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

	const consConfRegression = $derived(
		linearRegression(data.questions.map((q) => ({ x: q.consensus, y: q.confidence })))
	);

	const alignConfRegression = $derived(
		linearRegression(data.questions.map((q) => ({ x: q.alignment, y: q.confidence })))
	);
</script>

<div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
	<div class="bg-white rounded-xl border border-slate-200 p-4">
		<h3 class="text-sm font-semibold text-slate-700 mb-2">Consensus vs Confidence</h3>
		<ScatterPlot
			questions={data.questions}
			xKey="consensus"
			yKey="confidence"
			xLabel="Consensus"
			yLabel="Confidence"
			trendLine={consConfRegression}
		/>
	</div>

	<div class="bg-white rounded-xl border border-slate-200 p-4">
		<h3 class="text-sm font-semibold text-slate-700 mb-2">Alignment vs Confidence</h3>
		<ScatterPlot
			questions={data.questions}
			xKey="alignment"
			yKey="confidence"
			xLabel="Alignment"
			yLabel="Confidence"
			trendLine={alignConfRegression}
		/>
	</div>
</div>
