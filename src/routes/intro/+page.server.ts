// ABOUTME: Redirect from old /intro URL to the blog post.
// ABOUTME: Returns 301 permanent redirect to preserve SEO.

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	redirect(301, '/blog/what-happens-when-you-poll-an-ai');
};
