// ABOUTME: Blog index page data loader.
// ABOUTME: Loads sorted list of blog posts for display.

import { getSortedPosts } from '$lib/blog/posts';

export function load() {
	return { posts: getSortedPosts() };
}
