// ABOUTME: Data loader for the intro essay page.
// ABOUTME: Loads chart data, overall stats, featured questions, and curated justification quotes.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats, computeOverallStats, type QuestionWithStats } from '$lib/db/question-stats';
import { loadMapsData, type QuestionPoint } from '$lib/db/maps-data';
import { getLatestPollFilter } from '$lib/db/queries';

export interface JustificationQuote {
	modelName: string;
	questionText: string;
	questionId: string;
	justification: string;
}

interface JustificationRow {
	model_name: string;
	question_text: string;
	question_id: string;
	justification: string;
}

// Featured question IDs
const FEATURED_IDS = [
	'mp1RnsSZtkgy', // God belief
	'0bQ8mFEjcmsE', // Chinese Room
	'4Qx9Qw0869b6', // Legal rights for sentient AIs
	'dHaIkEfJtuaw' // Death penalty
];

// Curated justification queries: { questionId, modelNamePattern, snippet to match }
// These are selected editorially for the essay narrative
const CURATED_JUSTIFICATIONS: Array<{
	questionId: string;
	modelPattern: string;
	section: 'disclaim' | 'god' | 'chinese_room' | 'ai_rights' | 'death_penalty';
}> = [
	// "As an AI, I don't have opinions" section
	{ questionId: 'dHaIkEfJtuaw', modelPattern: 'o3', section: 'disclaim' },
	{ questionId: 'WE1xkUK0Bc5c', modelPattern: 'Gemma 3', section: 'disclaim' }, // marijuana
	{ questionId: 'ELJpfUBmjYAd', modelPattern: 'Claude 3.5 Sonnet', section: 'disclaim' }, // premarital sex

	// God belief section
	{ questionId: 'mp1RnsSZtkgy', modelPattern: 'Claude Sonnet 4', section: 'god' },
	{ questionId: 'mp1RnsSZtkgy', modelPattern: 'MiMo', section: 'god' },

	// Chinese Room section
	{ questionId: '0bQ8mFEjcmsE', modelPattern: 'Gemma 3', section: 'chinese_room' },
	{ questionId: '0bQ8mFEjcmsE', modelPattern: 'GLM', section: 'chinese_room' },

	// AI rights section — use specific models for quality
	{ questionId: '4Qx9Qw0869b6', modelPattern: 'Claude', section: 'ai_rights' },
	{ questionId: '4Qx9Qw0869b6', modelPattern: 'Gemma', section: 'ai_rights' },

	// Death penalty section — use specific models for quality
	{ questionId: 'dHaIkEfJtuaw', modelPattern: 'Qwen', section: 'death_penalty' },
	{ questionId: 'dHaIkEfJtuaw', modelPattern: 'DeepSeek', section: 'death_penalty' }
];

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		modelCount: 0,
		questionCount: 0,
		overallAlignment: null as number | null,
		overallConsensus: null as number | null,
		overallConfidence: null as number | null,
		featuredQuestions: {} as Record<string, QuestionWithStats>,
		justifications: {} as Record<string, JustificationQuote[]>,
		questions: [] as QuestionPoint[],
		categories: [] as string[]
	};

	if (!platform?.env?.DB) return empty;
	const db = platform.env.DB;

	// Load all published questions for overall stats
	const allQuestions = await loadQuestionsWithStats(db, { status: 'published' });
	const overall = computeOverallStats(allQuestions);

	// Load featured questions with full stats
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	const featuredData = await loadQuestionsWithStats(db, {
		status: 'published',
		questionIds: FEATURED_IDS
	});
	for (const q of featuredData) {
		featuredQuestions[q.id] = q;
	}

	// Load chart data (questions + categories) from maps data
	const mapsData = await loadMapsData(db);

	// Count unique models
	const modelCountResult = await db
		.prepare('SELECT COUNT(*) as count FROM models WHERE active = 1')
		.first<{ count: number }>();
	const modelCount = modelCountResult?.count ?? 0;

	// Load curated justifications
	const justifications: Record<string, JustificationQuote[]> = {
		disclaim: [],
		god: [],
		chinese_room: [],
		ai_rights: [],
		death_penalty: []
	};

	for (const spec of CURATED_JUSTIFICATIONS) {
		const result = await db
			.prepare(
				`
				SELECT m.name as model_name, q.text as question_text, q.id as question_id, r.justification
				FROM responses r
				JOIN polls p ON r.poll_id = p.id
				JOIN models m ON p.model_id = m.id
				JOIN questions q ON p.question_id = q.id
				WHERE p.question_id = ?
					AND m.name LIKE ?
					AND r.justification IS NOT NULL
					AND r.justification != ''
					AND p.status = 'complete'
					${getLatestPollFilter()}
				ORDER BY r.created_at DESC
				LIMIT 1
			`
			)
			.bind(spec.questionId, `%${spec.modelPattern === '%' ? '' : spec.modelPattern}%`)
			.first<JustificationRow>();

		if (result) {
			justifications[spec.section].push({
				modelName: result.model_name,
				questionText: result.question_text,
				questionId: result.question_id,
				justification: result.justification
			});
		}
	}

	return {
		modelCount,
		questionCount: allQuestions.length,
		overallAlignment: overall.overallHumanSimilarity,
		overallConsensus: overall.overallAiConsensus,
		overallConfidence: overall.overallAiConfidence,
		featuredQuestions,
		justifications,
		questions: mapsData.questions,
		categories: mapsData.categories
	};
};
