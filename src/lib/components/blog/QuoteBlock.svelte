<script lang="ts">
	// ABOUTME: Reusable AI quote display with expand/collapse for long text.
	// ABOUTME: Shows model name, question topic, and truncated/full quote text.

	interface Props {
		quote: { model: string; question: string; text: string };
	}

	let { quote }: Props = $props();

	const TRUNCATE_LENGTH = 250;
	let expanded = $state(false);

	const shouldTruncate = $derived(quote.text.length > TRUNCATE_LENGTH);
	const displayText = $derived(
		shouldTruncate && !expanded ? quote.text.slice(0, TRUNCATE_LENGTH).replace(/\s+\S*$/, '') + '...' : quote.text
	);
</script>

<blockquote class="border-l-4 border-slate-200 pl-4 py-2 bg-slate-50 rounded-r-lg h-full flex flex-col">
	<p class="text-slate-400 text-xs mb-1">On {quote.question}:</p>
	<p class="text-slate-600 text-sm italic leading-relaxed">
		{#if shouldTruncate && !expanded}
			"{displayText}"
			<button class="text-blue-600 hover:text-blue-800 text-xs not-italic ml-1" onclick={() => (expanded = true)}>
				read more
			</button>
		{:else}
			"{quote.text}"
			{#if shouldTruncate}
				<button class="text-blue-600 hover:text-blue-800 text-xs not-italic ml-1" onclick={() => (expanded = false)}>
					show less
				</button>
			{/if}
		{/if}
	</p>
	<p class="text-slate-500 text-xs mt-2 font-medium">&mdash; {quote.model}</p>
</blockquote>
