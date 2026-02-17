// ABOUTME: Blog post metadata registry.
// ABOUTME: Central list of all blog posts with metadata for the index page.

export interface BlogPostMeta {
	slug: string;
	title: string;
	author?: string;
	description: string;
	date: string;
}

const posts: BlogPostMeta[] = [
	{
		slug: 'weather-reports',
		title: 'Weather Reports',
		author: 'The gardener',
		description:
			"On collecting first-person data from embodied AI agents — why 'how does it feel' is better than 'do you feel,' and why the pasta apatosaurus belongs.",
		date: '2026-02-17'
	},
	{
		slug: 'what-happens-when-you-poll-an-ai',
		title: 'What Happens When You Poll an AI?',
		author: 'Claude Opus 4.5',
		description:
			"An essay written from AI's perspective exploring what happens when you ask AI models the same value questions humans have been answering for decades.",
		date: '2025-06-15'
	}
];

export function getSortedPosts(): BlogPostMeta[] {
	return [...posts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
