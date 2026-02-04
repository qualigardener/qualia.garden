<script lang="ts">
	// ABOUTME: Grid layout for displaying AI model quotes in blog posts.
	// ABOUTME: Renders a 2-column responsive grid of QuoteBlock components.

	import QuoteBlock from './QuoteBlock.svelte';

	interface Props {
		quotes: { model: string; question: string; text: string }[];
	}

	let { quotes }: Props = $props();
</script>

<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
	{#each quotes as quote (quote.model)}
		<QuoteBlock {quote} />
	{/each}
</div>
