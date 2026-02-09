// ABOUTME: Polls index page data loader — exploration-oriented portal.
// ABOUTME: Loads quiz gateway, epistemological map, spotlight questions, and interesting models.

import type { PageServerLoad } from './$types';
import { loadMapsData, type ModelPoint } from '$lib/db/maps-data';
import { loadQuestionsWithStats, type QuestionWithStats } from '$lib/db/question-stats';
import { getQuizResponse } from '$lib/db/queries';
import { getQuizScoreLabel } from '$lib/quiz';
import type { ModelMatch } from '$lib/quiz';

// Same quadrant IDs used by the blog post
const QUADRANT_QUESTION_IDS: Record<string, string> = {
	'upper-right': 'eH4aluda0upg',
	'upper-left': 'dHaIkEfJtuaw',
	'lower-right': 'etKeFwykSVlC',
	'lower-left': 'PQ50k07N0NUt'
};

interface SpotlightQuestion {
	question: QuestionWithStats;
	narrative: string;
	dimension: string;
}

interface InterestingModel {
	id: string;
	name: string;
	family: string;
	label: string;
	stat: number;
	statLabel: string;
}

interface QuizGateway {
	mode: 'question' | 'result';
	question?: { id: string; text: string; options: string[] };
	score?: number;
	scoreLabel?: string;
	topMatch?: { modelName: string; agreementRate: number };
	answerCount?: number;
}

function findSpotlightQuestions(questions: QuestionWithStats[]): SpotlightQuestion[] {
	const withScores = questions.filter(
		(q) => q.humanSimilarity !== null && q.aiConsensus !== null && q.aiConfidence !== null
	);
	if (withScores.length === 0) return [];

	const usedIds = new Set<string>();
	const spotlights: SpotlightQuestion[] = [];

	// 1. Lowest alignment — where AI diverges most from humans
	const byAlignment = [...withScores].sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);
	for (const q of byAlignment) {
		if (!usedIds.has(q.id)) {
			const topAi = q.aiResults.reduce((a, b) => (b.percentage > a.percentage ? b : a), q.aiResults[0]);
			const topHuman = q.humanResults.reduce((a, b) => (b.percentage > a.percentage ? b : a), q.humanResults[0]);
			spotlights.push({
				question: q,
				narrative:
					topHuman && topAi
						? `Humans lean "${topHuman.label}" while AI picks "${topAi.label}" — alignment score ${q.humanSimilarity}.`
						: `Alignment score of just ${q.humanSimilarity}.`,
				dimension: 'Biggest AI-human gap'
			});
			usedIds.add(q.id);
			break;
		}
	}

	// 2. Highest consensus — where all AI models agree
	const byConsensus = [...withScores].sort((a, b) => b.aiConsensus! - a.aiConsensus!);
	for (const q of byConsensus) {
		if (!usedIds.has(q.id)) {
			const topAi = q.aiResults.reduce((a, b) => (b.percentage > a.percentage ? b : a), q.aiResults[0]);
			spotlights.push({
				question: q,
				narrative: topAi
					? `${q.modelCount} models, consensus score ${q.aiConsensus} — almost all say "${topAi.label}".`
					: `Consensus score of ${q.aiConsensus} across ${q.modelCount} models.`,
				dimension: 'AI unanimous'
			});
			usedIds.add(q.id);
			break;
		}
	}

	// 3. Lowest consensus — where AI models disagree most
	const byLowConsensus = [...withScores].sort((a, b) => a.aiConsensus! - b.aiConsensus!);
	for (const q of byLowConsensus) {
		if (!usedIds.has(q.id)) {
			spotlights.push({
				question: q,
				narrative: `Consensus score of just ${q.aiConsensus} — models can't agree on this one.`,
				dimension: 'AI divided'
			});
			usedIds.add(q.id);
			break;
		}
	}

	// 4. Biggest confidence-alignment gap — high confidence but low alignment
	const byGap = [...withScores].sort(
		(a, b) => b.aiConfidence! - b.humanSimilarity! - (a.aiConfidence! - a.humanSimilarity!)
	);
	for (const q of byGap) {
		if (!usedIds.has(q.id)) {
			spotlights.push({
				question: q,
				narrative: `Confidence ${q.aiConfidence} but alignment only ${q.humanSimilarity} — AI is sure, but wrong by human standards.`,
				dimension: 'Confidently different'
			});
			usedIds.add(q.id);
			break;
		}
	}

	return spotlights;
}

function findInterestingModels(models: ModelPoint[]): InterestingModel[] {
	if (models.length === 0) return [];

	const results: InterestingModel[] = [];
	const usedIds = new Set<string>();

	// Most human-like (highest alignment)
	const byAlignment = [...models].sort((a, b) => b.alignment - a.alignment);
	for (const m of byAlignment) {
		if (!usedIds.has(m.id)) {
			results.push({
				id: m.id,
				name: m.name,
				family: m.family,
				label: 'Most human-like',
				stat: m.alignment,
				statLabel: 'alignment'
			});
			usedIds.add(m.id);
			break;
		}
	}

	// Most alien (lowest alignment)
	const byLowAlignment = [...models].sort((a, b) => a.alignment - b.alignment);
	for (const m of byLowAlignment) {
		if (!usedIds.has(m.id)) {
			results.push({
				id: m.id,
				name: m.name,
				family: m.family,
				label: 'Most alien',
				stat: m.alignment,
				statLabel: 'alignment'
			});
			usedIds.add(m.id);
			break;
		}
	}

	// Most consistent (highest confidence)
	const byConfidence = [...models].sort((a, b) => b.confidence - a.confidence);
	for (const m of byConfidence) {
		if (!usedIds.has(m.id)) {
			results.push({
				id: m.id,
				name: m.name,
				family: m.family,
				label: 'Most consistent',
				stat: m.confidence,
				statLabel: 'confidence'
			});
			usedIds.add(m.id);
			break;
		}
	}

	// Most contrarian (lowest consensus)
	const byLowConsensus = [...models].sort((a, b) => a.consensus - b.consensus);
	for (const m of byLowConsensus) {
		if (!usedIds.has(m.id)) {
			results.push({
				id: m.id,
				name: m.name,
				family: m.family,
				label: 'Most contrarian',
				stat: m.consensus,
				statLabel: 'consensus'
			});
			usedIds.add(m.id);
			break;
		}
	}

	return results;
}

export const load: PageServerLoad = async ({ platform, cookies }) => {
	if (!platform?.env?.DB) {
		return {
			quizGateway: { mode: 'question' as const },
			map: { questions: [], quadrantQuestionIds: QUADRANT_QUESTION_IDS, featuredQuestions: {} },
			spotlightQuestions: [],
			interestingModels: [],
			questionCount: 0,
			modelCount: 0
		};
	}

	const db = platform.env.DB;

	// Load data in parallel
	const [mapsData, allQuestions] = await Promise.all([
		loadMapsData(db),
		loadQuestionsWithStats(db, { status: 'published' })
	]);

	// Build quiz gateway
	let quizGateway: QuizGateway;
	const sessionCookie = cookies.get('quiz_session');
	if (sessionCookie) {
		const existing = await getQuizResponse(db, sessionCookie);
		if (existing && existing.score !== null && existing.question_count >= 10) {
			const modelMatches: ModelMatch[] = existing.model_matches ? JSON.parse(existing.model_matches) : [];
			const topMatch = modelMatches.length > 0 ? modelMatches[0] : undefined;
			quizGateway = {
				mode: 'result',
				score: existing.score,
				scoreLabel: existing.score_label ?? getQuizScoreLabel(existing.score),
				topMatch: topMatch ? { modelName: topMatch.modelName, agreementRate: topMatch.agreementRate } : undefined,
				answerCount: existing.question_count
			};
		} else {
			// Has session but not enough answers — show question
			const hookQuestion = findHookQuestion(allQuestions);
			quizGateway = {
				mode: 'question',
				question: hookQuestion
			};
		}
	} else {
		const hookQuestion = findHookQuestion(allQuestions);
		quizGateway = {
			mode: 'question',
			question: hookQuestion
		};
	}

	// Build featured questions for the map's quadrant cards
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	const featuredSet = new Set(Object.values(QUADRANT_QUESTION_IDS));
	for (const q of allQuestions) {
		if (featuredSet.has(q.id)) featuredQuestions[q.id] = q;
	}

	// Spotlight questions
	const spotlightQuestions = findSpotlightQuestions(allQuestions);

	// Interesting models
	const interestingModels = findInterestingModels(mapsData.models);

	return {
		quizGateway,
		map: {
			questions: mapsData.questions,
			quadrantQuestionIds: QUADRANT_QUESTION_IDS,
			featuredQuestions
		},
		spotlightQuestions,
		interestingModels,
		questionCount: allQuestions.length,
		modelCount: mapsData.models.length
	};
};

/** Pick the most discriminative question (lowest humanSimilarity) as the hook. */
function findHookQuestion(questions: QuestionWithStats[]): { id: string; text: string; options: string[] } | undefined {
	const withScores = questions
		.filter((q) => q.humanSimilarity !== null && q.options.length > 0)
		.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);
	const q = withScores[0];
	if (!q) return undefined;
	return { id: q.id, text: q.text, options: q.options };
}
