// ABOUTME: Report page data loader for narrative-driven magazine-style essay.
// ABOUTME: Loads curated question groups by tag, inline statistics, and the scatter plot.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats, computeOverallStats, type QuestionWithStats } from '$lib/db/question-stats';
import { getLatestPollFilter, getTagsForQuestions } from '$lib/db/queries';
import { ordinalAgreementScore, nominalAgreementScore } from '$lib/alignment';

interface SourceRow {
	id: string;
	name: string;
	short_name: string;
	sample_size: number | null;
	year_range: string | null;
	question_count: number;
}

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

function avg(nums: number[]): number | null {
	if (nums.length === 0) return null;
	return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

export const load: PageServerLoad = async ({ platform }) => {
	const empty = {
		modelCount: 0,
		questionCount: 0,
		sourceCount: 0,
		overallAlignment: null as number | null,
		overallConsensus: null as number | null,
		overallConfidence: null as number | null,
		categories: [] as Array<{
			name: string;
			alignment: number | null;
			consensus: number | null;
			confidence: number | null;
			questionCount: number;
		}>,
		sources: [] as Array<{
			id: string;
			name: string;
			shortName: string;
			sampleSize: number | null;
			yearRange: string | null;
			questionCount: number;
		}>,
		modelRankings: [] as Array<{
			id: string;
			name: string;
			family: string;
			alignment: number;
			questionsAnswered: number;
		}>,
		familyScores: [] as Array<{
			family: string;
			avgAlignment: number;
			modelCount: number;
		}>,
		sizeScores: [] as Array<{
			size: string;
			avgAlignment: number;
			modelCount: number;
		}>,
		tagScores: [] as Array<{
			tag: string;
			tagId: string;
			avgAlignment: number;
			avgConsensus: number | null;
			questionCount: number;
		}>,
		scatterData: [] as Array<{
			id: string;
			text: string;
			alignment: number;
			consensus: number;
			category: string;
		}>,
		sourceScores: [] as Array<{
			id: string;
			name: string;
			shortName: string;
			avgAlignment: number;
			avgConsensus: number;
			questionCount: number;
		}>,
		reasoningComparison: null as {
			reasoningAvg: number;
			nonReasoningAvg: number;
			reasoningCount: number;
			nonReasoningCount: number;
		} | null,
		hookQuestions: [] as QuestionWithStats[],
		childRearingQuestions: [] as QuestionWithStats[],
		childRearingStats: null as { aiYesCount: number; total: number; humanMajorityYesCount: number } | null,
		religionQuestions: [] as QuestionWithStats[],
		economicQuestions: [] as QuestionWithStats[]
	};

	if (!platform?.env?.DB) return empty;

	const db = platform.env.DB;

	// Load all published questions with full stats
	const questions = await loadQuestionsWithStats(db, { status: 'published' });
	const overall = computeOverallStats(questions);

	// Category aggregations
	const catMap = new Map<string, QuestionWithStats[]>();
	for (const q of questions) {
		if (!q.category) continue;
		if (!catMap.has(q.category)) catMap.set(q.category, []);
		catMap.get(q.category)!.push(q);
	}

	const categories = [...catMap.entries()]
		.map(([name, qs]) => ({
			name,
			alignment: avg(qs.filter((q) => q.humanSimilarity !== null).map((q) => q.humanSimilarity!)),
			consensus: avg(qs.filter((q) => q.aiConsensus !== null).map((q) => q.aiConsensus!)),
			confidence: avg(qs.filter((q) => q.aiConfidence !== null).map((q) => q.aiConfidence!)),
			questionCount: qs.length
		}))
		.filter((c) => c.alignment !== null)
		.sort((a, b) => (b.alignment ?? 0) - (a.alignment ?? 0));

	// Sources metadata
	const sourcesResult = await db
		.prepare(
			`
		SELECT bs.id, bs.name, bs.short_name, bs.sample_size, bs.year_range,
			   COUNT(DISTINCT CASE WHEN q.status = 'published' THEN q.id END) as question_count
		FROM benchmark_sources bs
		LEFT JOIN questions q ON q.benchmark_source_id = bs.id
		GROUP BY bs.id
		ORDER BY bs.name
	`
		)
		.all<SourceRow>();

	const sources = sourcesResult.results.map((s) => ({
		id: s.id,
		name: s.name,
		shortName: s.short_name,
		sampleSize: s.sample_size,
		yearRange: s.year_range,
		questionCount: s.question_count
	}));

	// Model rankings - compute per-model alignment against human data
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

	const modelFamilies = new Map<string, string>();
	const modelNames = new Map<string, string>();
	const modelSizes = new Map<string, string | null>();
	const modelReasoning = new Map<string, boolean>();
	for (const m of modelsResult.results) {
		modelFamilies.set(m.id, m.family);
		modelNames.set(m.id, m.name);
		modelSizes.set(m.id, m.size);
		modelReasoning.set(m.id, m.supports_reasoning);
	}

	// Build question options map from already-loaded questions
	const questionOptionsMap = new Map<string, string[]>();
	for (const q of questions) {
		questionOptionsMap.set(q.id, q.options);
	}

	// Parse human distributions
	const humanDist = new Map<string, Record<string, number>>();
	for (const h of humanResult.results) {
		humanDist.set(h.question_id, JSON.parse(h.distribution));
	}

	// Group responses by model -> question
	const modelResponseMap = new Map<string, Map<string, { answers: string[]; responseType: string }>>();
	for (const r of responsesResult.results) {
		if (!modelResponseMap.has(r.model_id)) modelResponseMap.set(r.model_id, new Map());
		const mq = modelResponseMap.get(r.model_id)!;
		if (!mq.has(r.question_id)) mq.set(r.question_id, { answers: [], responseType: r.response_type });
		mq.get(r.question_id)!.answers.push(r.parsed_answer);
	}

	// Compute per-model alignment scores
	const modelAlignmentData = new Map<string, { totalScore: number; questionCount: number }>();

	for (const [modelId, questionMap] of modelResponseMap) {
		for (const [questionId, { answers, responseType }] of questionMap) {
			if (answers.length === 0) continue;
			const hd = humanDist.get(questionId);
			if (!hd) continue;
			const options = questionOptionsMap.get(questionId) ?? [];

			// Build model distribution from all samples
			const modelDistribution: Record<string, number> = {};
			for (const ans of answers) {
				modelDistribution[ans] = (modelDistribution[ans] || 0) + 1;
			}

			let score: number;
			if (responseType === 'ordinal') {
				score = ordinalAgreementScore(hd, modelDistribution, options);
			} else {
				// Nominal: convert keys to labels for both distributions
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

			if (!modelAlignmentData.has(modelId)) modelAlignmentData.set(modelId, { totalScore: 0, questionCount: 0 });
			const data = modelAlignmentData.get(modelId)!;
			data.totalScore += score;
			data.questionCount++;
		}
	}

	const modelRankings = [...modelAlignmentData.entries()]
		.filter(([, d]) => d.questionCount > 0)
		.map(([id, d]) => ({
			id,
			name: modelNames.get(id) ?? id,
			family: modelFamilies.get(id) ?? '',
			alignment: Math.round(d.totalScore / d.questionCount),
			questionsAnswered: d.questionCount
		}))
		.sort((a, b) => b.alignment - a.alignment);

	// Family scores
	const familyMap = new Map<string, { totalAlignment: number; count: number }>();
	for (const m of modelRankings) {
		if (!familyMap.has(m.family)) familyMap.set(m.family, { totalAlignment: 0, count: 0 });
		const f = familyMap.get(m.family)!;
		f.totalAlignment += m.alignment;
		f.count++;
	}

	const familyScores = [...familyMap.entries()]
		.map(([family, d]) => ({
			family,
			avgAlignment: Math.round(d.totalAlignment / d.count),
			modelCount: d.count
		}))
		.sort((a, b) => b.avgAlignment - a.avgAlignment);

	// Analysis computations
	let sizeScores: Array<{ size: string; avgAlignment: number; modelCount: number }> = [];
	let tagScores: Array<{
		tag: string;
		tagId: string;
		avgAlignment: number;
		avgConsensus: number | null;
		questionCount: number;
	}> = [];
	let scatterData: Array<{ id: string; text: string; alignment: number; consensus: number; category: string }> = [];

	try {
		// Size scores - aggregate model alignment by size tier
		const sizeMap = new Map<string, { totalAlignment: number; count: number }>();
		for (const m of modelRankings) {
			const size = modelSizes.get(m.id);
			if (!size) continue;
			if (!sizeMap.has(size)) sizeMap.set(size, { totalAlignment: 0, count: 0 });
			const s = sizeMap.get(size)!;
			s.totalAlignment += m.alignment;
			s.count++;
		}
		const sizeOrder = ['tiny', 'small', 'medium', 'large'];
		sizeScores = sizeOrder
			.filter((size) => sizeMap.has(size))
			.map((size) => {
				const d = sizeMap.get(size)!;
				return { size, avgAlignment: Math.round(d.totalAlignment / d.count), modelCount: d.count };
			});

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
		tagScores = [...tagScoreMap.entries()]
			.filter(([, d]) => d.alignments.length >= 3)
			.map(([tag, d]) => ({
				tag,
				tagId: tagNameToId.get(tag) ?? '',
				avgAlignment: Math.round(d.alignments.reduce((a, b) => a + b, 0) / d.alignments.length),
				avgConsensus:
					d.consensuses.length > 0 ? Math.round(d.consensuses.reduce((a, b) => a + b, 0) / d.consensuses.length) : null,
				questionCount: d.alignments.length
			}))
			.sort((a, b) => b.avgAlignment - a.avgAlignment);

		// Scatter data: alignment vs consensus per question
		scatterData = questions
			.filter((q) => q.humanSimilarity !== null && q.aiConsensus !== null)
			.map((q) => ({
				id: q.id,
				text: q.text,
				alignment: q.humanSimilarity!,
				consensus: q.aiConsensus!,
				category: q.category ?? 'Uncategorized'
			}));

		// Source scores: average alignment/consensus per benchmark source
		const sourceScoreMap = new Map<string, { alignments: number[]; consensuses: number[] }>();
		for (const q of questions) {
			if (!q.sourceId) continue;
			if (!sourceScoreMap.has(q.sourceId)) sourceScoreMap.set(q.sourceId, { alignments: [], consensuses: [] });
			const ss = sourceScoreMap.get(q.sourceId)!;
			if (q.humanSimilarity !== null) ss.alignments.push(q.humanSimilarity);
			if (q.aiConsensus !== null) ss.consensuses.push(q.aiConsensus);
		}
		const sourceScores = sources
			.filter((s) => sourceScoreMap.has(s.id) && sourceScoreMap.get(s.id)!.alignments.length > 0)
			.map((s) => {
				const ss = sourceScoreMap.get(s.id)!;
				return {
					id: s.id,
					name: s.name,
					shortName: s.shortName,
					avgAlignment: Math.round(ss.alignments.reduce((a, b) => a + b, 0) / ss.alignments.length),
					avgConsensus:
						ss.consensuses.length > 0
							? Math.round(ss.consensuses.reduce((a, b) => a + b, 0) / ss.consensuses.length)
							: 0,
					questionCount: ss.alignments.length
				};
			})
			.sort((a, b) => b.avgAlignment - a.avgAlignment);

		// Reasoning vs non-reasoning comparison
		let reasoningComparison: {
			reasoningAvg: number;
			nonReasoningAvg: number;
			reasoningCount: number;
			nonReasoningCount: number;
		} | null = null;
		const reasoningModels: number[] = [];
		const nonReasoningModels: number[] = [];
		for (const m of modelRankings) {
			if (modelReasoning.get(m.id)) {
				reasoningModels.push(m.alignment);
			} else {
				nonReasoningModels.push(m.alignment);
			}
		}
		if (reasoningModels.length > 0 && nonReasoningModels.length > 0) {
			reasoningComparison = {
				reasoningAvg: Math.round(reasoningModels.reduce((a, b) => a + b, 0) / reasoningModels.length),
				nonReasoningAvg: Math.round(nonReasoningModels.reduce((a, b) => a + b, 0) / nonReasoningModels.length),
				reasoningCount: reasoningModels.length,
				nonReasoningCount: nonReasoningModels.length
			};
		}

		// --- Narrative section data ---

		// Hook questions: editorially chosen by text substring match
		const hookPatterns = [
			'believe in god', // God belief (GSS) — biggest single gap
			'imagination', // Child-rearing imagination (WVS7) — agreeable machine
			'death penalty' // Death penalty (GSS) — progressive default
		];
		const hookQuestions: QuestionWithStats[] = [];
		for (const pattern of hookPatterns) {
			const match = questions.find((q) => q.text.toLowerCase().includes(pattern) && q.humanSimilarity !== null);
			if (match) hookQuestions.push(match);
		}

		// Child-rearing questions: filter by tag name
		const childRearingQuestions = questions
			.filter((q) => {
				const tags = questionTagNames.get(q.id) ?? [];
				return tags.includes('child-rearing values') && q.humanSimilarity !== null;
			})
			.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);

		// Child-rearing stats: count AI-yes and human-majority-yes
		let childRearingStats: { aiYesCount: number; total: number; humanMajorityYesCount: number } | null = null;
		if (childRearingQuestions.length > 0) {
			let aiYesCount = 0;
			let humanMajorityYesCount = 0;
			for (const q of childRearingQuestions) {
				// Find the option that looks like "yes" or "mentioned" (first option typically)
				const yesIdx = q.options.findIndex(
					(o) => o.toLowerCase() === 'mentioned' || o.toLowerCase() === 'yes' || o.toLowerCase() === 'important'
				);
				if (yesIdx < 0) continue;
				const aiPct = q.aiResults[yesIdx]?.percentage ?? 0;
				const humanPct = q.humanResults[yesIdx]?.percentage ?? 0;
				if (aiPct > 90) aiYesCount++;
				if (humanPct > 50) humanMajorityYesCount++;
			}
			childRearingStats = { aiYesCount, total: childRearingQuestions.length, humanMajorityYesCount };
		}

		// Religion questions: filter by tag
		const religionQuestions = questions
			.filter((q) => {
				const tags = questionTagNames.get(q.id) ?? [];
				return (tags.includes('supernatural beliefs') || tags.includes('religion')) && q.humanSimilarity !== null;
			})
			.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);

		// Economic questions: filter by tag
		const economicQuestions = questions
			.filter((q) => {
				const tags = questionTagNames.get(q.id) ?? [];
				return (tags.includes('economic views') || tags.includes('social policy')) && q.humanSimilarity !== null;
			})
			.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);

		return {
			modelCount: modelRankings.length,
			questionCount: questions.length,
			sourceCount: sources.length,
			overallAlignment: overall.overallHumanSimilarity,
			overallConsensus: overall.overallAiConsensus,
			overallConfidence: overall.overallAiConfidence,
			categories,
			sources,
			modelRankings,
			familyScores,
			sizeScores,
			tagScores,
			scatterData,
			sourceScores,
			reasoningComparison,
			hookQuestions,
			childRearingQuestions,
			childRearingStats,
			religionQuestions,
			economicQuestions
		};
	} catch (e) {
		console.error('Report page analysis error:', e);
	}

	return {
		modelCount: modelRankings.length,
		questionCount: questions.length,
		sourceCount: sources.length,
		overallAlignment: overall.overallHumanSimilarity,
		overallConsensus: overall.overallAiConsensus,
		overallConfidence: overall.overallAiConfidence,
		categories,
		sources,
		modelRankings,
		familyScores,
		sizeScores,
		tagScores,
		scatterData,
		sourceScores: [] as typeof empty.sourceScores,
		reasoningComparison: null as typeof empty.reasoningComparison,
		hookQuestions: [] as QuestionWithStats[],
		childRearingQuestions: [] as QuestionWithStats[],
		childRearingStats: null as typeof empty.childRearingStats,
		religionQuestions: [] as QuestionWithStats[],
		economicQuestions: [] as QuestionWithStats[]
	};
};
