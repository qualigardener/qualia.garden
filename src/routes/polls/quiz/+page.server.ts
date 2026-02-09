// ABOUTME: Quiz page data loader with cookie-based session persistence.
// ABOUTME: Loads published questions with human/AI distributions, per-model answers, and saved progress.

import type { PageServerLoad } from './$types';
import { getLatestPollFilter, getQuizResponse } from '$lib/db/queries';
import { normalizeDistributionKeys } from '$lib/alignment';
import { computeMedian, computeMode } from '$lib/db/types';
import type { RespondentType } from '$lib/db/types';
import type { QuizQuestion, QuizAnswer } from '$lib/quiz';

interface QuestionRow {
	id: string;
	text: string;
	category: string | null;
	response_type: string;
	options: string | null;
	source_id: string | null;
	source_short_name: string | null;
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

export const load: PageServerLoad = async ({ platform, cookies, url }) => {
	if (!platform?.env?.DB) {
		return {
			questions: [] as QuizQuestion[],
			savedAnswers: null as QuizAnswer[] | null,
			sessionId: null as string | null,
			savedRespondentType: null as RespondentType | null
		};
	}

	const db = platform.env.DB;

	// Check for existing session
	let savedAnswers: QuizAnswer[] | null = null;
	let sessionId: string | null = null;
	let savedRespondentType: RespondentType | null = null;
	const sessionCookie = cookies.get('quiz_session');
	if (sessionCookie) {
		const existing = await getQuizResponse(db, sessionCookie);
		if (existing) {
			sessionId = existing.id;
			savedAnswers = JSON.parse(existing.answers) as QuizAnswer[];
			savedRespondentType = existing.respondent_type;
		}
	}

	// Get published questions with source info, excluding PhilPapers and child-rearing questions
	const questionsResult = await db
		.prepare(
			`SELECT q.id, q.text, q.category, q.response_type, q.options,
				q.benchmark_source_id as source_id, bs.short_name as source_short_name
			FROM questions q
			LEFT JOIN benchmark_sources bs ON q.benchmark_source_id = bs.id
			WHERE q.status = 'published'
				AND (q.benchmark_source_id IS NULL OR bs.short_name != 'PhilPapers')
				AND q.text NOT LIKE 'Is it especially important that children%'
			ORDER BY q.created_at DESC`
		)
		.all<QuestionRow>();

	const questions = questionsResult.results;
	if (questions.length === 0) return { questions: [] as QuizQuestion[], savedAnswers, sessionId };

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
					LEFT JOIN benchmark_sources bs2 ON q2.benchmark_source_id = bs2.id
					WHERE q2.status = 'published'
						AND (q2.benchmark_source_id IS NULL OR bs2.short_name != 'PhilPapers')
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
					LEFT JOIN benchmark_sources bs2 ON q2.benchmark_source_id = bs2.id
					WHERE q2.status = 'published'
						AND (q2.benchmark_source_id IS NULL OR bs2.short_name != 'PhilPapers')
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
			sourceId: q.source_id,
			sourceShortName: q.source_short_name,
			humanDistribution,
			aiDistribution,
			discriminativePower,
			modelAnswers
		});
	}

	// Parse ?first=questionId:answerKey from polls page quiz gateway
	let firstAnswer: { questionId: string; answerKey: string } | null = null;
	const firstParam = url.searchParams.get('first');
	if (firstParam) {
		const [qId, aKey] = firstParam.split(':');
		if (qId && aKey) {
			firstAnswer = { questionId: qId, answerKey: aKey };
		}
	}

	return { questions: quizQuestions, savedAnswers, sessionId, savedRespondentType, firstAnswer };
};
