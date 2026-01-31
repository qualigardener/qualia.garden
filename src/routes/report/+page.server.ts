// ABOUTME: Report page data loader.
// ABOUTME: Loads all data for the narrative-driven research essay with dramatic findings, tag analysis, and model personalities.

import type { PageServerLoad } from './$types';
import { loadQuestionsWithStats, computeOverallStats, type QuestionWithStats } from '$lib/db/question-stats';
import { getLatestPollFilter, getTagsForQuestions } from '$lib/db/queries';
import { ordinalAgreementScore, nominalAgreementScore, distributionInternalAgreement } from '$lib/alignment';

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
		highAlignment: [] as QuestionWithStats[],
		lowAlignment: [] as QuestionWithStats[],
		highConsensus: [] as QuestionWithStats[],
		lowConsensus: [] as QuestionWithStats[],
		perfectUnanimity: [] as QuestionWithStats[],
		unanimousAligned: [] as QuestionWithStats[],
		unanimousMisaligned: [] as QuestionWithStats[],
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
		sizeCategoryMatrix: [] as Array<{
			size: string;
			category: string;
			avgAlignment: number;
		}>,
		familyCategoryMatrix: [] as Array<{
			family: string;
			category: string;
			avgAlignment: number;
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
		mostDramaticQuestions: [] as Array<
			QuestionWithStats & { maxOptionGap: number; gapOption: string; aiPct: number; humanPct: number }
		>,
		confidentDisagreements: [] as QuestionWithStats[],
		sourceScores: [] as Array<{
			id: string;
			name: string;
			shortName: string;
			avgAlignment: number;
			avgConsensus: number;
			questionCount: number;
		}>,
		familyTagMatrix: [] as Array<{
			family: string;
			tag: string;
			avgAlignment: number;
		}>,
		reasoningComparison: null as {
			reasoningAvg: number;
			nonReasoningAvg: number;
			reasoningCount: number;
			nonReasoningCount: number;
		} | null,
		lowConsensusWithHumanContext: [] as Array<
			QuestionWithStats & { humanConsensus: number | null; aiSpecificDisagreement: boolean }
		>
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

	// Highlighted questions
	const withAlignment = questions.filter((q) => q.humanSimilarity !== null);
	const highAlignment = [...withAlignment].sort((a, b) => b.humanSimilarity! - a.humanSimilarity!).slice(0, 5);
	const lowAlignment = [...withAlignment].sort((a, b) => a.humanSimilarity! - b.humanSimilarity!).slice(0, 5);

	const withConsensus = questions.filter((q) => q.aiConsensus !== null && q.modelCount >= 2);
	const highConsensus = [...withConsensus].sort((a, b) => b.aiConsensus! - a.aiConsensus!).slice(0, 5);
	const lowConsensus = [...withConsensus].sort((a, b) => a.aiConsensus! - b.aiConsensus!).slice(0, 5);

	const perfectUnanimity = questions.filter((q) => q.aiConsensus === 100 && q.aiConfidence === 100);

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
	const questionResponseTypes = new Map<string, string>();
	for (const q of questions) {
		questionOptionsMap.set(q.id, q.options);
		questionResponseTypes.set(q.id, q.responseType);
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

	// Compute per-model alignment scores, also tracking per-question scores for breakdowns
	const modelAlignmentData = new Map<string, { totalScore: number; questionCount: number }>();
	const modelQuestionScores = new Map<string, Map<string, number>>(); // model_id -> question_id -> score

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

			if (!modelQuestionScores.has(modelId)) modelQuestionScores.set(modelId, new Map());
			modelQuestionScores.get(modelId)!.set(questionId, score);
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

	// New analysis computations - wrapped in try-catch to isolate failures
	let sizeScores: Array<{ size: string; avgAlignment: number; modelCount: number }> = [];
	let sizeCategoryMatrix: Array<{ size: string; category: string; avgAlignment: number }> = [];
	let familyCategoryMatrix: Array<{ family: string; category: string; avgAlignment: number }> = [];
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

		// Build question lookup for efficient iteration
		const questionById = new Map(questions.map((q) => [q.id, q]));

		// Size × Category matrix
		const sizeCatMap = new Map<string, Map<string, { total: number; count: number }>>();
		for (const [modelId, qScores] of modelQuestionScores) {
			const size = modelSizes.get(modelId);
			if (!size) continue;
			if (!sizeCatMap.has(size)) sizeCatMap.set(size, new Map());
			const catScores = sizeCatMap.get(size)!;
			for (const [qId, score] of qScores) {
				const q = questionById.get(qId);
				if (!q?.category) continue;
				if (!catScores.has(q.category)) catScores.set(q.category, { total: 0, count: 0 });
				const c = catScores.get(q.category)!;
				c.total += score;
				c.count++;
			}
		}
		sizeCategoryMatrix = [];
		for (const size of sizeOrder) {
			const catScores = sizeCatMap.get(size);
			if (!catScores) continue;
			for (const [category, d] of catScores) {
				sizeCategoryMatrix.push({ size, category, avgAlignment: Math.round(d.total / d.count) });
			}
		}

		// Family × Category matrix
		const famCatMap = new Map<string, Map<string, { total: number; count: number }>>();
		for (const [modelId, qScores] of modelQuestionScores) {
			const family = modelFamilies.get(modelId);
			if (!family) continue;
			if (!famCatMap.has(family)) famCatMap.set(family, new Map());
			const catScores = famCatMap.get(family)!;
			for (const [qId, score] of qScores) {
				const q = questionById.get(qId);
				if (!q?.category) continue;
				if (!catScores.has(q.category)) catScores.set(q.category, { total: 0, count: 0 });
				const c = catScores.get(q.category)!;
				c.total += score;
				c.count++;
			}
		}
		familyCategoryMatrix = [];
		for (const f of familyScores) {
			const catScores = famCatMap.get(f.family);
			if (!catScores) continue;
			for (const [category, d] of catScores) {
				familyCategoryMatrix.push({ family: f.family, category, avgAlignment: Math.round(d.total / d.count) });
			}
		}

		// Tag scores
		const questionIds = questions.map((q) => q.id);
		const tagMap = await getTagsForQuestions(db, questionIds);
		// Build tag name -> id lookup, and question -> tag names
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
		// Build tag -> question alignment/consensus scores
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

		// Most dramatic questions: largest per-option gap between AI% and human%
		const questionsWithBothDists = questions.filter(
			(q) => q.aiResults.length > 0 && q.humanResults.length > 0 && q.modelCount > 0
		);
		const dramaticCandidates = questionsWithBothDists.map((q) => {
			let maxGap = 0;
			let gapOption = '';
			let gapAiPct = 0;
			let gapHumanPct = 0;
			for (let i = 0; i < q.options.length; i++) {
				const aiPct = q.aiResults[i]?.percentage ?? 0;
				const humanPct = q.humanResults[i]?.percentage ?? 0;
				const gap = Math.abs(aiPct - humanPct);
				if (gap > maxGap) {
					maxGap = gap;
					gapOption = q.options[i];
					gapAiPct = aiPct;
					gapHumanPct = humanPct;
				}
			}
			return {
				...q,
				maxOptionGap: Math.round(maxGap),
				gapOption,
				aiPct: Math.round(gapAiPct),
				humanPct: Math.round(gapHumanPct)
			};
		});
		const mostDramaticQuestions = dramaticCandidates.sort((a, b) => b.maxOptionGap - a.maxOptionGap).slice(0, 4);

		// Confident disagreements: high AI consensus + low human alignment
		const confidentDisagreements = questions
			.filter(
				(q) => q.aiConsensus !== null && q.humanSimilarity !== null && q.aiConsensus > 70 && q.humanSimilarity < 40
			)
			.sort((a, b) => b.aiConsensus! - b.humanSimilarity! - (a.aiConsensus! - a.humanSimilarity!))
			.slice(0, 6);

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

		// Split perfect unanimity into aligned vs misaligned
		const unanimousAligned = perfectUnanimity
			.filter((q) => q.humanSimilarity !== null && q.humanSimilarity >= 60)
			.sort((a, b) => b.humanSimilarity! - a.humanSimilarity!);
		const unanimousMisaligned = perfectUnanimity
			.filter((q) => q.humanSimilarity !== null && q.humanSimilarity < 60)
			.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);

		// Family × Tag matrix: top/bottom 5 tags by overall alignment
		const topTags = tagScores.slice(0, 5);
		const bottomTags = [...tagScores].sort((a, b) => a.avgAlignment - b.avgAlignment).slice(0, 5);
		const extremeTags = [...new Set([...topTags, ...bottomTags].map((t) => t.tag))];

		// Build family × tag alignment scores
		const famTagMap = new Map<string, Map<string, { total: number; count: number }>>();
		for (const [modelId, qScores] of modelQuestionScores) {
			const family = modelFamilies.get(modelId);
			if (!family) continue;
			if (!famTagMap.has(family)) famTagMap.set(family, new Map());
			const tagAlignments = famTagMap.get(family)!;
			for (const [qId, score] of qScores) {
				const qTags = questionTagNames.get(qId) ?? [];
				for (const tag of qTags) {
					if (!extremeTags.includes(tag)) continue;
					if (!tagAlignments.has(tag)) tagAlignments.set(tag, { total: 0, count: 0 });
					const t = tagAlignments.get(tag)!;
					t.total += score;
					t.count++;
				}
			}
		}
		const familyTagMatrix: Array<{ family: string; tag: string; avgAlignment: number }> = [];
		for (const f of familyScores) {
			const tagAlignments = famTagMap.get(f.family);
			if (!tagAlignments) continue;
			for (const tag of extremeTags) {
				const d = tagAlignments.get(tag);
				if (!d || d.count === 0) continue;
				familyTagMatrix.push({ family: f.family, tag, avgAlignment: Math.round(d.total / d.count) });
			}
		}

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

		// Low consensus with human context: annotate whether humans are also divided
		const lowConsensusWithHumanContext = lowConsensus.map((q) => {
			const hd = humanDist.get(q.id);
			const options = questionOptionsMap.get(q.id) ?? [];
			let humanConsensus: number | null = null;
			if (hd) {
				const isOrdinal = questionResponseTypes.get(q.id) === 'ordinal';
				const normalizedHd = isOrdinal
					? hd
					: (() => {
							const labeled: Record<string, number> = {};
							for (const [key, count] of Object.entries(hd)) {
								const idx = parseInt(key, 10) - 1;
								const label = idx >= 0 && idx < options.length ? options[idx] : key;
								labeled[label] = (labeled[label] || 0) + count;
							}
							return labeled;
						})();
				humanConsensus = distributionInternalAgreement(
					normalizedHd,
					options.length,
					questionResponseTypes.get(q.id) === 'ordinal'
				);
			}
			return {
				...q,
				humanConsensus,
				aiSpecificDisagreement: humanConsensus !== null && humanConsensus > 50 && (q.aiConsensus ?? 0) < 30
			};
		});

		return {
			modelCount: modelRankings.length,
			questionCount: questions.length,
			sourceCount: sources.length,
			overallAlignment: overall.overallHumanSimilarity,
			overallConsensus: overall.overallAiConsensus,
			overallConfidence: overall.overallAiConfidence,
			categories,
			sources,
			highAlignment,
			lowAlignment,
			highConsensus,
			lowConsensus,
			perfectUnanimity,
			unanimousAligned,
			unanimousMisaligned,
			modelRankings,
			familyScores,
			sizeScores,
			sizeCategoryMatrix,
			familyCategoryMatrix,
			tagScores,
			scatterData,
			mostDramaticQuestions,
			confidentDisagreements,
			sourceScores,
			familyTagMatrix,
			reasoningComparison,
			lowConsensusWithHumanContext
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
		highAlignment,
		lowAlignment,
		highConsensus,
		lowConsensus,
		perfectUnanimity,
		unanimousAligned: [] as QuestionWithStats[],
		unanimousMisaligned: [] as QuestionWithStats[],
		modelRankings,
		familyScores,
		sizeScores,
		sizeCategoryMatrix,
		familyCategoryMatrix,
		tagScores,
		scatterData,
		mostDramaticQuestions: [] as typeof empty.mostDramaticQuestions,
		confidentDisagreements: [] as QuestionWithStats[],
		sourceScores: [] as typeof empty.sourceScores,
		familyTagMatrix: [] as typeof empty.familyTagMatrix,
		reasoningComparison: null as typeof empty.reasoningComparison,
		lowConsensusWithHumanContext: [] as typeof empty.lowConsensusWithHumanContext
	};
};
