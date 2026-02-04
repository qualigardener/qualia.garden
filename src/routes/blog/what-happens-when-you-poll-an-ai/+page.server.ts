// ABOUTME: Data loader for the intro essay blog post.
// ABOUTME: Loads chart data, overall stats, and featured questions.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats, computeOverallStats, type QuestionWithStats } from '$lib/db/question-stats';
import { loadMapsData } from '$lib/db/maps-data';

// Featured question IDs
const FEATURED_IDS = [
	'mp1RnsSZtkgy', // God belief
	'0bQ8mFEjcmsE', // Chinese Room
	'4Qx9Qw0869b6', // Legal rights for sentient AIs
	'dHaIkEfJtuaw' // Death penalty
];

// Hand-picked example questions for each score metric (high/low pairs)
const SCORE_EXAMPLE_IDS = {
	alignment: { high: 'VNQarv4RxrvJ', low: 'Z5gsiDJclSrr' },
	consensus: { high: 'PZ5s0TcIaSL3', low: 'ruVIxAoxdomy' },
	confidence: { high: 'PEN3oM2qtwoR', low: '0SHeshdseghj' }
};

// Hand-picked representative questions for each quadrant (diverse topics)
const QUADRANT_QUESTION_IDS: Record<string, string> = {
	'upper-right': 'eH4aluda0upg', // Same-sex relations (alignment 82, consensus 94)
	'upper-left': 'dHaIkEfJtuaw', // Death penalty (alignment 31, consensus 100)
	'lower-right': 'etKeFwykSVlC', // Heavy drinkers as neighbors (alignment 77, consensus 8)
	'lower-left': 'PQ50k07N0NUt' // Drug addicts as neighbors (alignment 39, consensus 41)
};

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		modelCount: 0,
		questionCount: 0,
		overallAlignment: null as number | null,
		overallConsensus: null as number | null,
		overallConfidence: null as number | null,
		featuredQuestions: {} as Record<string, QuestionWithStats>,
		questions: [] as {
			id: string;
			text: string;
			category: string;
			alignment: number;
			consensus: number;
			confidence: number;
		}[],
		categories: [] as string[],
		quadrantQuestionIds: QUADRANT_QUESTION_IDS,
		scoreExamples: SCORE_EXAMPLE_IDS
	};

	if (!platform?.env?.DB) return empty;
	const db = platform.env.DB;

	// Load all published questions (used for overall stats + featured extraction)
	const allQuestions = await loadQuestionsWithStats(db, { status: 'published' });
	const overall = computeOverallStats(allQuestions);

	// Load chart data (questions + categories) from maps data
	const mapsData = await loadMapsData(db);

	// Extract featured questions from the already-loaded set
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	const featuredSet = new Set(FEATURED_IDS);
	// Also include quadrant representative questions
	for (const id of Object.values(QUADRANT_QUESTION_IDS)) {
		featuredSet.add(id);
	}
	// Also include score example questions
	for (const pair of Object.values(SCORE_EXAMPLE_IDS)) {
		featuredSet.add(pair.high);
		featuredSet.add(pair.low);
	}
	for (const q of allQuestions) {
		if (featuredSet.has(q.id)) featuredQuestions[q.id] = q;
	}

	// Count unique models
	const modelCountResult = await db
		.prepare('SELECT COUNT(*) as count FROM models WHERE active = 1')
		.first<{ count: number }>();
	const modelCount = modelCountResult?.count ?? 0;

	return {
		modelCount,
		questionCount: allQuestions.length,
		overallAlignment: overall.overallHumanSimilarity,
		overallConsensus: overall.overallAiConsensus,
		overallConfidence: overall.overallAiConfidence,
		featuredQuestions,
		questions: mapsData.questions,
		categories: mapsData.categories,
		quadrantQuestionIds: QUADRANT_QUESTION_IDS,
		scoreExamples: SCORE_EXAMPLE_IDS
	};
};
