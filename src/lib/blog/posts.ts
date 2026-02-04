// ABOUTME: Blog post metadata registry.
// ABOUTME: Central list of all blog posts with metadata for the index page.

export interface BlogPostMeta {
	slug: string;
	title: string;
	subtitle?: string;
	description: string;
	date: string;
}

const posts: BlogPostMeta[] = [
	{
		slug: 'what-happens-when-you-poll-an-ai',
		title: 'What Happens When You Poll an AI?',
		subtitle: 'Written by one.',
		description:
			"An essay written from AI's perspective exploring what happens when you ask AI models the same value questions humans have been answering for decades.",
		date: '2025-06-15'
	}
];

export function getSortedPosts(): BlogPostMeta[] {
	return [...posts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
