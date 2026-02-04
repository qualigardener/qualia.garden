// ABOUTME: Blog listing page server loader.
// ABOUTME: Loads post metadata and chart data needed for inline post content rendering.

import { getSortedPosts } from '$lib/blog/posts';
import { loadQuestionsWithStats, type QuestionWithStats } from '$lib/db/question-stats';
import { loadMapsData } from '$lib/db/maps-data';

// All featured question IDs used across post content
const FEATURED_IDS = ['mp1RnsSZtkgy', '0bQ8mFEjcmsE', '4Qx9Qw0869b6', 'dHaIkEfJtuaw'];

const SCORE_EXAMPLE_IDS = {
	alignment: { high: 'VNQarv4RxrvJ', low: 'Z5gsiDJclSrr' },
	consensus: { high: 'PZ5s0TcIaSL3', low: 'ruVIxAoxdomy' },
	confidence: { high: 'PEN3oM2qtwoR', low: '0SHeshdseghj' }
};

const QUADRANT_QUESTION_IDS: Record<string, string> = {
	'upper-right': 'eH4aluda0upg',
	'upper-left': 'dHaIkEfJtuaw',
	'lower-right': 'etKeFwykSVlC',
	'lower-left': 'PQ50k07N0NUt'
};

export async function load({ platform }: { platform: App.Platform | undefined }) {
	const posts = getSortedPosts();

	const emptyData = {
		posts,
		postData: {
			modelCount: 0,
			questionCount: 0,
			featuredQuestions: {} as Record<string, QuestionWithStats>,
			questions: [] as {
				id: string;
				text: string;
				category: string;
				alignment: number;
				consensus: number;
				confidence: number;
			}[],
			quadrantQuestionIds: QUADRANT_QUESTION_IDS,
			scoreExamples: SCORE_EXAMPLE_IDS
		}
	};

	if (!platform?.env?.DB) return emptyData;
	const db = platform.env.DB;

	const allQuestions = await loadQuestionsWithStats(db, { status: 'published' });
	const mapsData = await loadMapsData(db);

	const featuredSet = new Set<string>(FEATURED_IDS);
	for (const id of Object.values(QUADRANT_QUESTION_IDS)) featuredSet.add(id);
	for (const pair of Object.values(SCORE_EXAMPLE_IDS)) {
		featuredSet.add(pair.high);
		featuredSet.add(pair.low);
	}

	const featuredQuestions: Record<string, QuestionWithStats> = {};
	for (const q of allQuestions) {
		if (featuredSet.has(q.id)) featuredQuestions[q.id] = q;
	}

	const modelCountResult = await db
		.prepare('SELECT COUNT(*) as count FROM models WHERE active = 1')
		.first<{ count: number }>();

	return {
		posts,
		postData: {
			modelCount: modelCountResult?.count ?? 0,
			questionCount: allQuestions.length,
			featuredQuestions,
			questions: mapsData.questions,
			quadrantQuestionIds: QUADRANT_QUESTION_IDS,
			scoreExamples: SCORE_EXAMPLE_IDS
		}
	};
}
