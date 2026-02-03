// ABOUTME: Data loader for experimental maps page.
// ABOUTME: Computes per-model, per-family, and per-tag scores for scatter plot exploration.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats } from '$lib/db/question-stats';
import { getLatestPollFilter, getTagsForQuestions } from '$lib/db/queries';
import {
	ordinalAgreementScore,
	nominalAgreementScore,
	ordinalInternalAgreement,
	nominalInternalAgreement
} from '$lib/alignment';

interface ModelRow {
	id: string;
	name: string;
	family: string;
	size: string | null;
	supports_reasoning: boolean;
}

interface ResponseRow {
	model_id: string;
	question_id: string;
	response_type: string;
	parsed_answer: string;
}

interface HumanDistRow {
	question_id: string;
	distribution: string;
}

export interface ModelPoint {
	id: string;
	name: string;
	family: string;
	size: string | null;
	reasoning: boolean;
	alignment: number;
	consensus: number;
	confidence: number;
	questionsAnswered: number;
}

export interface FamilyPoint {
	family: string;
	alignment: number;
	consensus: number;
	confidence: number;
	modelCount: number;
}

export interface TagPoint {
	tag: string;
	tagId: string;
	alignment: number;
	consensus: number;
	questionCount: number;
}

export interface QuestionPoint {
	id: string;
	text: string;
	category: string;
	alignment: number;
	consensus: number;
	confidence: number;
}

function avg(nums: number[]): number {
	if (nums.length === 0) return 0;
	return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		models: [] as ModelPoint[],
		families: [] as FamilyPoint[],
		tags: [] as TagPoint[],
		questions: [] as QuestionPoint[],
		categories: [] as string[]
	};

	if (!platform?.env?.DB) return empty;
	const db = platform.env.DB;

	const questions = await loadQuestionsWithStats(db, { status: 'published' });

	// Get per-model data
	const [modelsResult, responsesResult, humanResult] = await Promise.all([
		db.prepare('SELECT id, name, family, size, supports_reasoning FROM models WHERE active = 1').all<ModelRow>(),
		db
			.prepare(
				`
			SELECT m.id as model_id, p.question_id, q.response_type, r.parsed_answer
			FROM polls p
			JOIN models m ON p.model_id = m.id
			JOIN responses r ON p.id = r.poll_id
			JOIN questions q ON p.question_id = q.id
			WHERE p.status = 'complete'
				AND r.parsed_answer IS NOT NULL
				AND q.status = 'published'
				AND q.benchmark_source_id IS NOT NULL
				${getLatestPollFilter()}
		`
			)
			.all<ResponseRow>(),
		db
			.prepare(
				`
			SELECT question_id, distribution
			FROM human_response_distributions
			WHERE continent IS NULL AND education_level IS NULL AND age_group IS NULL AND gender IS NULL
		`
			)
			.all<HumanDistRow>()
	]);

	const modelInfo = new Map<string, ModelRow>();
	for (const m of modelsResult.results) {
		modelInfo.set(m.id, m);
	}

	const questionOptionsMap = new Map<string, string[]>();
	const questionTypeMap = new Map<string, string>();
	for (const q of questions) {
		questionOptionsMap.set(q.id, q.options);
		questionTypeMap.set(q.id, q.responseType);
	}

	const humanDist = new Map<string, Record<string, number>>();
	for (const h of humanResult.results) {
		humanDist.set(h.question_id, JSON.parse(h.distribution));
	}

	// Group responses by model -> question (keeping all samples)
	const modelResponseMap = new Map<string, Map<string, { answers: string[]; responseType: string }>>();
	for (const r of responsesResult.results) {
		if (!modelResponseMap.has(r.model_id)) modelResponseMap.set(r.model_id, new Map());
		const mq = modelResponseMap.get(r.model_id)!;
		if (!mq.has(r.question_id)) mq.set(r.question_id, { answers: [], responseType: r.response_type });
		mq.get(r.question_id)!.answers.push(r.parsed_answer);
	}

	// Compute per-model: alignment, consensus, confidence
	const models: ModelPoint[] = [];

	for (const [modelId, questionMap] of modelResponseMap) {
		const info = modelInfo.get(modelId);
		if (!info) continue;

		const alignmentScores: number[] = [];
		const selfConsistencies: number[] = [];

		for (const [questionId, { answers, responseType }] of questionMap) {
			if (answers.length === 0) continue;
			const options = questionOptionsMap.get(questionId) ?? [];

			// Alignment: this model's distribution vs human
			const hd = humanDist.get(questionId);
			if (hd) {
				const modelDistribution: Record<string, number> = {};
				for (const ans of answers) {
					modelDistribution[ans] = (modelDistribution[ans] || 0) + 1;
				}

				let score: number;
				if (responseType === 'ordinal') {
					score = ordinalAgreementScore(hd, modelDistribution, options);
				} else {
					const humanLabeled: Record<string, number> = {};
					for (const [key, count] of Object.entries(hd)) {
						const idx = parseInt(key, 10) - 1;
						const label = idx >= 0 && idx < options.length ? options[idx] : key;
						humanLabeled[label] = (humanLabeled[label] || 0) + count;
					}
					const modelLabeled: Record<string, number> = {};
					for (const [key, count] of Object.entries(modelDistribution)) {
						const idx = parseInt(key, 10) - 1;
						const label = idx >= 0 && idx < options.length ? options[idx] : key;
						modelLabeled[label] = (modelLabeled[label] || 0) + count;
					}
					score = nominalAgreementScore(humanLabeled, modelLabeled);
				}
				alignmentScores.push(score);
			}

			// Self-consistency (confidence) for this model on this question
			if (answers.length >= 2) {
				const sc =
					responseType === 'ordinal'
						? ordinalInternalAgreement(answers, options.length)
						: nominalInternalAgreement(answers, options.length);
				selfConsistencies.push(sc);
			}
		}

		if (alignmentScores.length === 0) continue;

		models.push({
			id: modelId,
			name: info.name,
			family: info.family,
			size: info.size,
			reasoning: info.supports_reasoning,
			alignment: avg(alignmentScores),
			consensus: avg(alignmentScores), // placeholder - we'll compute cross-model consensus below
			confidence: selfConsistencies.length > 0 ? avg(selfConsistencies) : 0,
			questionsAnswered: alignmentScores.length
		});
	}

	// For per-model "consensus", compute how much each model agrees with the overall AI consensus answer
	// For each question, get the overall AI majority answer, then score each model on how often they match
	const questionMajority = new Map<string, string>();
	for (const q of questions) {
		if (q.aiResults.length === 0) continue;
		const top = q.aiResults.reduce((a, b) => (b.count > a.count ? b : a));
		if (top.count > 0) questionMajority.set(q.id, top.answer);
	}

	for (const model of models) {
		const questionMap = modelResponseMap.get(model.id);
		if (!questionMap) continue;

		const agreementScores: number[] = [];
		for (const [questionId, { answers, responseType }] of questionMap) {
			const majority = questionMajority.get(questionId);
			if (!majority) continue;
			const options = questionOptionsMap.get(questionId) ?? [];

			// What fraction of this model's answers match the overall AI majority?
			if (responseType === 'ordinal') {
				// For ordinal, use distance from majority
				const majorityNum = parseInt(majority, 10);
				const distances = answers.map((a) => Math.abs(parseInt(a, 10) - majorityNum));
				const maxDist = options.length - 1;
				const avgDist = distances.reduce((a, b) => a + b, 0) / distances.length;
				agreementScores.push(Math.round(100 * (1 - avgDist / Math.max(1, maxDist))));
			} else {
				// For nominal, fraction matching
				const matchCount = answers.filter((a) => a === majority).length;
				agreementScores.push(Math.round((100 * matchCount) / answers.length));
			}
		}

		model.consensus = agreementScores.length > 0 ? avg(agreementScores) : 0;
	}

	// Aggregate by family
	const familyMap = new Map<string, ModelPoint[]>();
	for (const m of models) {
		if (!familyMap.has(m.family)) familyMap.set(m.family, []);
		familyMap.get(m.family)!.push(m);
	}

	const families: FamilyPoint[] = [...familyMap.entries()].map(([family, ms]) => ({
		family,
		alignment: avg(ms.map((m) => m.alignment)),
		consensus: avg(ms.map((m) => m.consensus)),
		confidence: avg(ms.map((m) => m.confidence)),
		modelCount: ms.length
	}));

	// Tag scores
	const questionIds = questions.map((q) => q.id);
	const tagMap = await getTagsForQuestions(db, questionIds);
	const tagNameToId = new Map<string, string>();
	const questionTagNames = new Map<string, string[]>();
	for (const [qId, tags] of tagMap) {
		questionTagNames.set(
			qId,
			tags.map((t) => t.name)
		);
		for (const t of tags) {
			tagNameToId.set(t.name, t.id);
		}
	}

	const tagScoreMap = new Map<string, { alignments: number[]; consensuses: number[] }>();
	for (const q of questions) {
		const tags = questionTagNames.get(q.id) ?? [];
		for (const tag of tags) {
			if (!tagScoreMap.has(tag)) tagScoreMap.set(tag, { alignments: [], consensuses: [] });
			const ts = tagScoreMap.get(tag)!;
			if (q.humanSimilarity !== null) ts.alignments.push(q.humanSimilarity);
			if (q.aiConsensus !== null) ts.consensuses.push(q.aiConsensus);
		}
	}

	const tags: TagPoint[] = [...tagScoreMap.entries()]
		.filter(([, d]) => d.alignments.length >= 2)
		.map(([tag, d]) => ({
			tag,
			tagId: tagNameToId.get(tag) ?? '',
			alignment: avg(d.alignments),
			consensus: d.consensuses.length > 0 ? avg(d.consensuses) : 0,
			questionCount: d.alignments.length
		}));

	// Question points with all three scores
	const questionPoints: QuestionPoint[] = questions
		.filter((q) => q.humanSimilarity !== null && q.aiConsensus !== null && q.aiConfidence !== null)
		.map((q) => ({
			id: q.id,
			text: q.text,
			category: q.category ?? 'Uncategorized',
			alignment: q.humanSimilarity!,
			consensus: q.aiConsensus!,
			confidence: q.aiConfidence!
		}));

	const categories = [...new Set(questions.map((q) => q.category).filter(Boolean))] as string[];

	return {
		models,
		families,
		tags,
		questions: questionPoints,
		categories
	};
};
