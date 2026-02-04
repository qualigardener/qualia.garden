// ABOUTME: Type declarations for mdsvex-processed markdown files.
// ABOUTME: Allows importing .md files as Svelte components.

declare module '*.md' {
	import type { SvelteComponent } from 'svelte';
	const component: typeof SvelteComponent;
	export default component;
}
