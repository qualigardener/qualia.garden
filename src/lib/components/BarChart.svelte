<script lang="ts">
	// ABOUTME: Simple horizontal bar chart component for displaying scored items.
	// ABOUTME: Shows label, colored bar proportional to value, and score number.

	import { getScoreColor, getScoreBgColor } from '$lib/alignment';

	interface BarItem {
		label: string;
		value: number;
		href?: string;
	}

	interface Props {
		items: BarItem[];
		maxValue?: number;
		labelWidth?: string;
	}

	let { items, maxValue = 100, labelWidth = 'w-28 sm:w-44' }: Props = $props();
</script>

<div class="space-y-2.5">
	{#each items as item}
		<div class="flex items-center gap-3">
			<div class="{labelWidth} shrink-0 text-right">
				{#if item.href}
					<a href={item.href} class="text-sm text-slate-700 hover:text-blue-600 transition-colors truncate block">
						{item.label}
					</a>
				{:else}
					<span class="text-sm text-slate-700 truncate block">{item.label}</span>
				{/if}
			</div>
			<div class="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
				<div
					class="h-full rounded-full {getScoreBgColor(item.value)} transition-all"
					style="width: {Math.max(2, (item.value / maxValue) * 100)}%"
				></div>
			</div>
			<span class="text-sm font-semibold tabular-nums w-8 text-right {getScoreColor(item.value)}">
				{Math.round(item.value)}
			</span>
		</div>
	{/each}
</div>
