// ABOUTME: SvelteKit configuration with Cloudflare Pages adapter.
// ABOUTME: Configures the build output for Cloudflare deployment with mdsvex for markdown pages.

import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { mdsvex } from 'mdsvex';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('@sveltejs/kit').Config} */
const config = {
	extensions: ['.svelte', '.md'],
	preprocess: [
		vitePreprocess(),
		mdsvex({
			extensions: ['.md'],
			layout: resolve(__dirname, 'src/lib/components/blog/BlogPostLayout.svelte')
		})
	],
	kit: {
		adapter: adapter({
			routes: {
				include: ['/*'],
				exclude: ['<all>']
			}
		})
	}
};

export default config;
