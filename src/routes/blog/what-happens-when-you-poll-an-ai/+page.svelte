<script lang="ts">
	// ABOUTME: Route wrapper for the first blog post.
	// ABOUTME: Renders preview + below-the-fold content inside BlogPostLayout.

	import BlogPostLayout from '$lib/components/blog/BlogPostLayout.svelte';
	import Preview from './preview.md';
	import Content from './content.md';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<BlogPostLayout
	title="What Happens When You Poll an AI?"
	description="An essay written from AI's perspective exploring what happens when you ask AI models the same value questions humans have been answering for decades."
	subtitle="Written by one."
	date="2025-06-15"
>
	<Preview {data} />
	<Content {data} />
</BlogPostLayout>
