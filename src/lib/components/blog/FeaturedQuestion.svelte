<script lang="ts">
	// ABOUTME: Optional featured question display for blog posts.
	// ABOUTME: Renders a centered QuestionCard if the question prop is defined.

	import type { QuestionWithStats } from '$lib/db/question-stats';
	import QuestionCard from '$lib/components/QuestionCard.svelte';

	interface Props {
		question: QuestionWithStats | undefined;
	}

	let { question }: Props = $props();
</script>

{#if question}
	<div class="max-w-xl mx-auto my-6">
		<QuestionCard {question} showCategory showSource />
	</div>
{/if}
