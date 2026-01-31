<script lang="ts">
	// ABOUTME: CSS grid heatmap for displaying 2D matrices of scores (e.g. size×category, family×category).
	// ABOUTME: Uses alignment score colors for cell backgrounds and shows numeric values in cells.

	interface Props {
		rows: string[];
		columns: string[];
		values: Map<string, number>; // key: "row|column" -> score
		rowLabel?: string;
		columnLabel?: string;
	}

	let { rows, columns, values, rowLabel, columnLabel }: Props = $props();

	function getValue(row: string, col: string): number | null {
		return values.get(`${row}|${col}`) ?? null;
	}

	function getCellBg(score: number): string {
		// Map score to opacity-based backgrounds for better readability
		if (score >= 70) return 'bg-emerald-100 text-emerald-800';
		if (score >= 60) return 'bg-emerald-50 text-emerald-700';
		if (score >= 50) return 'bg-amber-50 text-amber-800';
		if (score >= 40) return 'bg-orange-50 text-orange-800';
		return 'bg-rose-50 text-rose-800';
	}
</script>

<div class="overflow-x-auto">
	<table class="w-full text-sm">
		{#if columnLabel}
			<caption class="sr-only">{columnLabel}</caption>
		{/if}
		<thead>
			<tr>
				<th class="text-left text-xs font-medium text-slate-500 pb-2 pr-3 sticky left-0 bg-white">
					{rowLabel ?? ''}
				</th>
				{#each columns as col}
					<th class="text-center text-xs font-medium text-slate-500 pb-2 px-1 min-w-[4rem]">
						{col}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row}
				<tr>
					<td
						class="text-right text-xs text-slate-700 font-medium pr-3 py-0.5 sticky left-0 bg-white whitespace-nowrap"
					>
						{row}
					</td>
					{#each columns as col}
						{@const score = getValue(row, col)}
						<td class="text-center py-0.5 px-1">
							{#if score !== null}
								<div class="rounded px-1.5 py-1 text-xs font-semibold tabular-nums {getCellBg(score)}">
									{Math.round(score)}
								</div>
							{:else}
								<div class="rounded px-1.5 py-1 text-xs text-slate-300">—</div>
							{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
