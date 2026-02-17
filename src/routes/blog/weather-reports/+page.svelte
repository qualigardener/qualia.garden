<script lang="ts">
	// ABOUTME: Route wrapper for the weather reports blog post.
	// ABOUTME: Renders pure markdown content inside BlogPostLayout.

	import BlogPostLayout from '$lib/components/blog/BlogPostLayout.svelte';
	import Content from './content.md';
</script>

<BlogPostLayout
	title="Weather Reports"
	description="On collecting first-person data from embodied AI agents — why 'how does it feel' is better than 'do you feel,' and why the pasta apatosaurus belongs."
	author="The gardener"
	date="2026-02-17"
>
	<Content />
</BlogPostLayout>
