// ABOUTME: Pure scoring functions for the "How Human Are Your Values?" quiz.
// ABOUTME: Computes log-likelihood ratios, sigmoid scores, model matching, and question selection.

export interface QuizQuestion {
	id: string;
	text: string;
	options: string[];
	responseType: string;
	category: string | null;
	sourceId: string | null;
	sourceShortName: string | null;
	humanDistribution: Record<string, number>;
	aiDistribution: Record<string, number>;
	discriminativePower: number;
	modelAnswers: Array<{ modelId: string; modelName: string; modelFamily: string; answer: string }>;
}

export interface QuizAnswer {
	questionId: string;
	answer: string; // 1-based key
	category: string | null;
}

export interface ModelMatch {
	modelId: string;
	modelName: string;
	modelFamily: string;
	agreementRate: number; // 0-100
	agreementCount: number;
	totalQuestions: number;
}

export interface CategoryScore {
	category: string;
	score: number;
	questionCount: number;
}

const LAPLACE_ALPHA = 1;
const SCALE_FACTOR = 0.5;
const LOG_LR_CLAMP = 1.0;
const QUIZ_QUESTION_COUNT = 10;
const CANDIDATE_POOL_SIZE = 30;

/**
 * Laplace-smooth a distribution and return P(answer) for a given key.
 * Distribution values are raw counts; keys are 1-based option indices.
 */
export function smoothedProbability(
	distribution: Record<string, number>,
	answerKey: string,
	optionCount: number
): number {
	const total = Object.values(distribution).reduce((a, b) => a + b, 0);
	const count = distribution[answerKey] || 0;
	return (count + LAPLACE_ALPHA) / (total + LAPLACE_ALPHA * optionCount);
}

/**
 * Compute log-likelihood ratio for a single answer, clamped to [-LOG_LR_CLAMP, LOG_LR_CLAMP].
 * Positive = more human-like, negative = more AI-like.
 * Clamping prevents any single question from dominating the score.
 */
export function logLikelihoodRatio(
	humanDist: Record<string, number>,
	aiDist: Record<string, number>,
	answerKey: string,
	optionCount: number
): number {
	const pHuman = smoothedProbability(humanDist, answerKey, optionCount);
	const pAI = smoothedProbability(aiDist, answerKey, optionCount);
	const raw = Math.log(pHuman) - Math.log(pAI);
	return Math.max(-LOG_LR_CLAMP, Math.min(LOG_LR_CLAMP, raw));
}

/**
 * Standard sigmoid function.
 */
export function sigmoid(x: number): number {
	return 1 / (1 + Math.exp(-x));
}

/**
 * Convert a sum of log-LRs to a 0-100 score.
 * 50 = perfectly ambiguous, >50 = more human-like, <50 = more AI-like.
 */
export function computeScore(logLRSum: number): number {
	return sigmoid(SCALE_FACTOR * logLRSum) * 100;
}

/**
 * Compute running score from a list of answers against quiz questions.
 */
export function computeRunningScore(answers: QuizAnswer[], questions: QuizQuestion[]): number {
	if (answers.length === 0) return 50;
	const questionMap = new Map(questions.map((q) => [q.id, q]));
	let logLRSum = 0;
	for (const a of answers) {
		const q = questionMap.get(a.questionId);
		if (!q) continue;
		logLRSum += logLikelihoodRatio(q.humanDistribution, q.aiDistribution, a.answer, q.options.length);
	}
	return computeScore(logLRSum);
}

/**
 * Compute per-category scores from answers.
 */
export function computeCategoryScores(answers: QuizAnswer[], questions: QuizQuestion[]): CategoryScore[] {
	const questionMap = new Map(questions.map((q) => [q.id, q]));
	const categoryLogLRs = new Map<string, { sum: number; count: number }>();

	for (const a of answers) {
		const q = questionMap.get(a.questionId);
		if (!q || !q.category) continue;
		const lr = logLikelihoodRatio(q.humanDistribution, q.aiDistribution, a.answer, q.options.length);
		const existing = categoryLogLRs.get(q.category) || { sum: 0, count: 0 };
		existing.sum += lr;
		existing.count += 1;
		categoryLogLRs.set(q.category, existing);
	}

	return Array.from(categoryLogLRs.entries())
		.map(([category, { sum, count }]) => ({
			category,
			score: computeScore(sum),
			questionCount: count
		}))
		.sort((a, b) => b.score - a.score);
}

/**
 * Find the closest AI model match based on agreement rate.
 */
export function computeModelMatches(answers: QuizAnswer[], questions: QuizQuestion[]): ModelMatch[] {
	const questionMap = new Map(questions.map((q) => [q.id, q]));

	// Collect per-model agreement counts
	const modelStats = new Map<string, { name: string; family: string; agreements: number; total: number }>();

	for (const a of answers) {
		const q = questionMap.get(a.questionId);
		if (!q) continue;
		for (const ma of q.modelAnswers) {
			const stats = modelStats.get(ma.modelId) || {
				name: ma.modelName,
				family: ma.modelFamily,
				agreements: 0,
				total: 0
			};
			stats.total += 1;
			if (ma.answer === a.answer) {
				stats.agreements += 1;
			}
			modelStats.set(ma.modelId, stats);
		}
	}

	return Array.from(modelStats.entries())
		.map(([modelId, stats]) => ({
			modelId,
			modelName: stats.name,
			modelFamily: stats.family,
			agreementRate: stats.total > 0 ? Math.round((stats.agreements / stats.total) * 100) : 0,
			agreementCount: stats.agreements,
			totalQuestions: stats.total
		}))
		.sort((a, b) => b.agreementRate - a.agreementRate);
}

/**
 * Select quiz questions from the pool.
 * Takes top `candidatePoolSize` by discriminative power, then randomly picks `count`.
 */
export function selectQuizQuestions(
	allQuestions: QuizQuestion[],
	count: number = QUIZ_QUESTION_COUNT,
	candidatePoolSize: number = CANDIDATE_POOL_SIZE
): QuizQuestion[] {
	// Sort by discriminative power descending
	const sorted = [...allQuestions].sort((a, b) => b.discriminativePower - a.discriminativePower);
	const pool = sorted.slice(0, candidatePoolSize);

	// Shuffle pool and pick `count`
	for (let i = pool.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[pool[i], pool[j]] = [pool[j], pool[i]];
	}

	return pool.slice(0, Math.min(count, pool.length));
}

/**
 * Get a human-readable label for a score.
 */
export function getQuizScoreLabel(score: number): string {
	if (score >= 75) return 'Very Human';
	if (score >= 60) return 'Mostly Human';
	if (score >= 40) return 'Balanced';
	if (score >= 25) return 'Mostly AI';
	return 'Very AI';
}

/**
 * Convert a raw count distribution to AggregateResult[] with percentages.
 */
function distributionToResults(
	dist: Record<string, number>,
	options: string[]
): Array<{ answer: string; label: string; count: number; percentage: number }> {
	const total = Object.values(dist).reduce((a, b) => a + b, 0);
	return options.map((label, i) => {
		const key = String(i + 1);
		const count = dist[key] || 0;
		return { answer: key, label, count, percentage: total > 0 ? (count / total) * 100 : 0 };
	});
}

/**
 * Convert a QuizQuestion to a QuestionWithStats-compatible object for QuestionCard.
 */
export function quizQuestionToStats(q: QuizQuestion) {
	return {
		id: q.id,
		text: q.text,
		category: q.category,
		responseType: q.responseType,
		options: q.options,
		sourceId: q.sourceId,
		sourceShortName: q.sourceShortName,
		aiResults: distributionToResults(q.aiDistribution, q.options),
		humanResults: distributionToResults(q.humanDistribution, q.options),
		humanSampleSize: Object.values(q.humanDistribution).reduce((a, b) => a + b, 0),
		humanSimilarity: 100 - q.discriminativePower,
		aiConsensus: null,
		aiConfidence: null,
		modelCount: q.modelAnswers.length,
		createdAt: ''
	};
}
