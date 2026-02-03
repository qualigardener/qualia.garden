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

type QuadrantKey = 'upper-right' | 'upper-left' | 'lower-right' | 'lower-left';

function pickQuadrantRepresentatives(questions: QuestionPoint[]): Record<QuadrantKey, string | null> {
	const result: Record<QuadrantKey, { id: string; dist: number } | null> = {
		'upper-right': null,
		'upper-left': null,
		'lower-right': null,
		'lower-left': null
	};
	for (const q of questions) {
		const quadrant: QuadrantKey =
			q.alignment >= 50
				? q.consensus >= 50
					? 'upper-right'
					: 'lower-right'
				: q.consensus >= 50
					? 'upper-left'
					: 'lower-left';
		// Euclidean distance from center (50,50)
		const dist = Math.sqrt((q.alignment - 50) ** 2 + (q.consensus - 50) ** 2);
		if (!result[quadrant] || dist > result[quadrant]!.dist) {
			result[quadrant] = { id: q.id, dist };
		}
	}
	return {
		'upper-right': result['upper-right']?.id ?? null,
		'upper-left': result['upper-left']?.id ?? null,
		'lower-right': result['lower-right']?.id ?? null,
		'lower-left': result['lower-left']?.id ?? null
	};
}

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		modelCount: 0,
		questionCount: 0,
		overallAlignment: null as number | null,
		overallConsensus: null as number | null,
		overallConfidence: null as number | null,
		featuredQuestions: {} as Record<string, QuestionWithStats>,
		questions: [] as QuestionPoint[],
		categories: [] as string[],
		quadrantQuestionIds: {} as Record<string, string | null>
	};

	if (!platform?.env?.DB) return empty;
	const db = platform.env.DB;

	// Load all published questions (used for overall stats + featured extraction)
	const allQuestions = await loadQuestionsWithStats(db, { status: 'published' });
	const overall = computeOverallStats(allQuestions);

	// Load chart data (questions + categories) from maps data
	const mapsData = await loadMapsData(db);

	// Pick representative questions for each quadrant
	const quadrantQuestionIds = pickQuadrantRepresentatives(mapsData.questions);

	// Extract featured questions from the already-loaded set
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	const featuredSet = new Set(FEATURED_IDS);
	// Also include quadrant representative questions
	for (const id of Object.values(quadrantQuestionIds)) {
		if (id) featuredSet.add(id);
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
		quadrantQuestionIds
	};
};
