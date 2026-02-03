// ABOUTME: Data loader for the intro essay page.
// ABOUTME: Loads chart data, overall stats, and featured questions.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats, computeOverallStats, type QuestionWithStats } from '$lib/db/question-stats';
import { loadMapsData, type QuestionPoint } from '$lib/db/maps-data';

// Featured question IDs
const FEATURED_IDS = [
	'mp1RnsSZtkgy', // God belief
	'0bQ8mFEjcmsE', // Chinese Room
	'4Qx9Qw0869b6', // Legal rights for sentient AIs
	'dHaIkEfJtuaw' // Death penalty
];

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		modelCount: 0,
		questionCount: 0,
		overallAlignment: null as number | null,
		overallConsensus: null as number | null,
		overallConfidence: null as number | null,
		featuredQuestions: {} as Record<string, QuestionWithStats>,
		questions: [] as QuestionPoint[],
		categories: [] as string[]
	};

	if (!platform?.env?.DB) return empty;
	const db = platform.env.DB;

	// Load all published questions (used for overall stats + featured extraction)
	const allQuestions = await loadQuestionsWithStats(db, { status: 'published' });
	const overall = computeOverallStats(allQuestions);

	// Extract featured questions from the already-loaded set
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	const featuredSet = new Set(FEATURED_IDS);
	for (const q of allQuestions) {
		if (featuredSet.has(q.id)) featuredQuestions[q.id] = q;
	}

	// Load chart data (questions + categories) from maps data
	const mapsData = await loadMapsData(db);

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
		categories: mapsData.categories
	};
};
