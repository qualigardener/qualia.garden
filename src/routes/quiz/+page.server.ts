// ABOUTME: Quiz page data loader.
// ABOUTME: Loads published questions with human/AI distributions and per-model answers.

import type { PageServerLoad } from './$types';
import { getLatestPollFilter } from '$lib/db/queries';
import { normalizeDistributionKeys } from '$lib/alignment';
import { computeMedian, computeMode } from '$lib/db/types';
import type { QuizQuestion } from '$lib/quiz';

interface QuestionRow {
	id: string;
	text: string;
	category: string | null;
	response_type: string;
	options: string | null;
}

interface ResponseRow {
	model_id: string;
	model_name: string;
	model_family: string;
	question_id: string;
	response_type: string;
	parsed_answer: string;
}

interface HumanDistRow {
	question_id: string;
	distribution: string;
}

export const load: PageServerLoad = async ({ platform }) => {
	if (!platform?.env?.DB) {
		return { questions: [] as QuizQuestion[] };
	}

	const db = platform.env.DB;

	// Get published questions, excluding PhilPapers (too academic) and child-rearing questions
	const questionsResult = await db
		.prepare(
			`SELECT q.id, q.text, q.category, q.response_type, q.options
			FROM questions q
			WHERE q.status = 'published'
				AND q.benchmark_source_id NOT IN (
					SELECT id FROM benchmark_sources WHERE short_name = 'PhilPapers'
				)
				AND q.text NOT LIKE 'Is it especially important that children%'
			ORDER BY q.created_at DESC`
		)
		.all<QuestionRow>();

	const questions = questionsResult.results;
	if (questions.length === 0) return { questions: [] as QuizQuestion[] };

	// Get AI responses (latest batch per model per question) with model info
	const responsesResult = await db
		.prepare(
			`SELECT
				m.id as model_id,
				m.name as model_name,
				m.family as model_family,
				p.question_id,
				q.response_type,
				r.parsed_answer
			FROM polls p
			JOIN models m ON p.model_id = m.id
			JOIN responses r ON p.id = r.poll_id
			JOIN questions q ON p.question_id = q.id
			WHERE p.status = 'complete'
				AND r.parsed_answer IS NOT NULL
				AND p.question_id IN (
					SELECT q2.id FROM questions q2
					WHERE q2.status = 'published'
						AND q2.benchmark_source_id NOT IN (
							SELECT id FROM benchmark_sources WHERE short_name = 'PhilPapers'
						)
						AND q2.text NOT LIKE 'Is it especially important that children%'
				)
				${getLatestPollFilter()}`
		)
		.all<ResponseRow>();

	// Group responses by question → model
	const responsesByQuestion = new Map<
		string,
		Map<string, { name: string; family: string; answers: string[]; responseType: string }>
	>();
	for (const r of responsesResult.results) {
		if (!responsesByQuestion.has(r.question_id)) {
			responsesByQuestion.set(r.question_id, new Map());
		}
		const qResponses = responsesByQuestion.get(r.question_id)!;
		if (!qResponses.has(r.model_id)) {
			qResponses.set(r.model_id, {
				name: r.model_name,
				family: r.model_family,
				answers: [],
				responseType: r.response_type
			});
		}
		qResponses.get(r.model_id)!.answers.push(r.parsed_answer);
	}

	// Get human distributions (overall only)
	const humanResult = await db
		.prepare(
			`SELECT question_id, distribution
			FROM human_response_distributions
			WHERE question_id IN (
					SELECT q2.id FROM questions q2
					WHERE q2.status = 'published'
						AND q2.benchmark_source_id NOT IN (
							SELECT id FROM benchmark_sources WHERE short_name = 'PhilPapers'
						)
						AND q2.text NOT LIKE 'Is it especially important that children%'
				)
				AND continent IS NULL
				AND education_level IS NULL
				AND age_group IS NULL
				AND gender IS NULL`
		)
		.all<HumanDistRow>();

	const humanDistributions = new Map<string, Record<string, number>>();
	for (const d of humanResult.results) {
		humanDistributions.set(d.question_id, JSON.parse(d.distribution));
	}

	// Build quiz questions
	const quizQuestions: QuizQuestion[] = [];

	for (const q of questions) {
		const options = q.options ? (JSON.parse(q.options) as string[]) : [];
		const humanDistRaw = humanDistributions.get(q.id);
		const questionResponses = responsesByQuestion.get(q.id);

		if (!humanDistRaw || !questionResponses || questionResponses.size < 2) continue;

		// Normalize human distribution to 1-indexed keys
		const humanDistribution = normalizeDistributionKeys(humanDistRaw, options);

		// Aggregate AI responses per model
		const aiDistribution: Record<string, number> = {};
		const modelAnswers: QuizQuestion['modelAnswers'] = [];

		for (const [modelId, data] of questionResponses) {
			const aggregated = data.responseType === 'ordinal' ? computeMedian(data.answers) : computeMode(data.answers);
			if (aggregated) {
				aiDistribution[aggregated] = (aiDistribution[aggregated] || 0) + 1;
				modelAnswers.push({
					modelId,
					modelName: data.name,
					modelFamily: data.family,
					answer: aggregated
				});
			}
		}

		// Compute discriminative power = 100 - humanSimilarity
		// Use simple overlap as a quick proxy
		const humanTotal = Object.values(humanDistribution).reduce((a, b) => a + b, 0);
		const aiTotal = Object.values(aiDistribution).reduce((a, b) => a + b, 0);
		let overlap = 0;
		if (humanTotal > 0 && aiTotal > 0) {
			const allKeys = new Set([...Object.keys(humanDistribution), ...Object.keys(aiDistribution)]);
			for (const key of allKeys) {
				const pH = (humanDistribution[key] || 0) / humanTotal;
				const pA = (aiDistribution[key] || 0) / aiTotal;
				overlap += Math.min(pH, pA);
			}
		}
		const humanSimilarity = Math.round(overlap * 100);
		const discriminativePower = 100 - humanSimilarity;

		quizQuestions.push({
			id: q.id,
			text: q.text,
			options,
			responseType: q.response_type,
			category: q.category,
			humanDistribution,
			aiDistribution,
			discriminativePower,
			modelAnswers
		});
	}

	return { questions: quizQuestions };
};
