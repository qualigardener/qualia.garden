// ABOUTME: Data loader for question similarity map.
// ABOUTME: Computes response vectors per question for UMAP projection.

import type { PageServerLoad } from './$types';
import { computeMedian, computeMode } from '$lib/db/types';
import { getLatestPollFilter } from '$lib/db/queries';

interface QuestionRow {
	id: string;
	text: string;
	options: string | null;
	response_type: string;
	category: string | null;
}

interface ModelResponseRow {
	model_id: string;
	model_name: string;
	model_family: string;
	question_id: string;
	response_type: string;
	batch_id: string | null;
	parsed_answer: string;
}

interface HumanDistribution {
	question_id: string;
	distribution: string;
	sample_size: number;
}

export interface QuestionEntity {
	id: string;
	text: string;
	category: string;
	vector: number[];
	responseCount: number;
}

export interface QuestionMapData {
	questions: QuestionEntity[];
	entityCount: number;
	categories: string[];
	excludedQuestionCount: number;
}

const MIN_MODEL_COVERAGE = 0.8;

export const load: PageServerLoad = async ({ platform }) => {
	const emptyResult: QuestionMapData = {
		questions: [],
		entityCount: 0,
		categories: [],
		excludedQuestionCount: 0
	};

	if (!platform?.env?.DB) {
		return emptyResult;
	}

	const db = platform.env.DB;

	// Get human overall distributions - defines our question set
	const humanResult = await db
		.prepare(
			`
			SELECT h.question_id, h.distribution, h.sample_size
			FROM human_response_distributions h
			JOIN questions q ON h.question_id = q.id
			WHERE q.status = 'published'
				AND h.continent IS NULL
				AND h.education_level IS NULL
		`
		)
		.all<HumanDistribution>();

	if (humanResult.results.length === 0) {
		return emptyResult;
	}

	const humanQuestionIds = new Set(humanResult.results.map((h) => h.question_id));
	const humanDistributions = new Map<string, Record<string, number>>();
	for (const h of humanResult.results) {
		humanDistributions.set(h.question_id, JSON.parse(h.distribution));
	}

	// Get question metadata
	const questionsResult = await db
		.prepare(
			`
			SELECT q.id, q.text, q.options, q.response_type, q.category
			FROM questions q
			WHERE q.status = 'published'
				AND q.id IN (
					SELECT h.question_id
					FROM human_response_distributions h
					JOIN questions q2 ON h.question_id = q2.id
					WHERE q2.status = 'published'
						AND h.continent IS NULL
						AND h.education_level IS NULL
				)
			ORDER BY q.id
		`
		)
		.all<QuestionRow>();

	const questionMeta = questionsResult.results.map((q) => ({
		id: q.id,
		text: q.text,
		options: q.options ? (JSON.parse(q.options) as string[]) : [],
		responseType: q.response_type,
		category: q.category || 'Uncategorized'
	}));

	if (questionMeta.length === 0) {
		return emptyResult;
	}

	// Get all model responses
	const responsesResult = await db
		.prepare(
			`
			SELECT
				m.id as model_id,
				m.name as model_name,
				m.family as model_family,
				p.question_id,
				q.response_type,
				p.batch_id,
				r.parsed_answer
			FROM polls p
			JOIN models m ON p.model_id = m.id
			JOIN responses r ON p.id = r.poll_id
			JOIN questions q ON p.question_id = q.id
			WHERE p.status = 'complete'
				AND r.parsed_answer IS NOT NULL
				AND q.status = 'published'
				${getLatestPollFilter()}
		`
		)
		.all<ModelResponseRow>();

	// Group by model, then aggregate
	const rawResponses = new Map<
		string,
		{
			name: string;
			family: string;
			byQuestion: Map<string, { answers: string[]; responseType: string }>;
		}
	>();

	for (const r of responsesResult.results) {
		if (!humanQuestionIds.has(r.question_id)) continue;

		if (!rawResponses.has(r.model_id)) {
			rawResponses.set(r.model_id, {
				name: r.model_name,
				family: r.model_family,
				byQuestion: new Map()
			});
		}
		const model = rawResponses.get(r.model_id)!;
		if (!model.byQuestion.has(r.question_id)) {
			model.byQuestion.set(r.question_id, { answers: [], responseType: r.response_type });
		}
		model.byQuestion.get(r.question_id)!.answers.push(r.parsed_answer);
	}

	// Filter models by coverage (same threshold as model map)
	const qualifiedModels: Array<{ id: string; responses: Map<string, string> }> = [];
	for (const [modelId, data] of rawResponses) {
		const aggregated = new Map<string, string>();
		for (const [questionId, { answers, responseType }] of data.byQuestion) {
			const result = responseType === 'ordinal' ? computeMedian(answers) : computeMode(answers);
			if (result) aggregated.set(questionId, result);
		}

		const coverage = aggregated.size / humanQuestionIds.size;
		if (coverage >= MIN_MODEL_COVERAGE) {
			qualifiedModels.push({ id: modelId, responses: aggregated });
		}
	}

	// Sort models by ID for consistent vector ordering
	qualifiedModels.sort((a, b) => a.id.localeCompare(b.id));

	// Build question vectors
	// Each question gets one value per entity (models + human), normalized to [0, 1]
	const questionEntities: QuestionEntity[] = [];
	let excludedQuestionCount = 0;

	for (const q of questionMeta) {
		const maxIndex = q.options.length - 1;
		if (maxIndex <= 0) {
			excludedQuestionCount++;
			continue;
		}

		const vector: number[] = [];
		let answeredCount = 0;

		// One normalized value per model
		for (const model of qualifiedModels) {
			const answer = model.responses.get(q.id);
			if (answer) {
				const idx = parseInt(answer, 10) - 1;
				vector.push(idx / maxIndex);
				answeredCount++;
			} else {
				vector.push(0.5); // Missing: midpoint
			}
		}

		// Human: expected value of distribution, normalized
		const dist = humanDistributions.get(q.id);
		if (dist) {
			const total = Object.values(dist).reduce((a, b) => a + b, 0);
			let weightedSum = 0;
			for (let i = 0; i < q.options.length; i++) {
				const key = String(i + 1);
				const count = dist[key] || 0;
				weightedSum += i * (total > 0 ? count / total : 0);
			}
			vector.push(weightedSum / maxIndex);
		} else {
			vector.push(0.5);
		}

		questionEntities.push({
			id: q.id,
			text: q.text,
			category: q.category,
			vector,
			responseCount: answeredCount
		});
	}

	const categories = [...new Set(questionEntities.map((q) => q.category))].sort();

	return {
		questions: questionEntities,
		entityCount: qualifiedModels.length + 1,
		categories,
		excludedQuestionCount
	} as QuestionMapData;
};
