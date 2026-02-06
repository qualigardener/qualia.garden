// ABOUTME: Tests for quiz scoring functions.
// ABOUTME: Covers log-likelihood ratios, sigmoid scores, model matching, and question selection.

import { describe, it, expect } from 'vitest';
import {
	smoothedProbability,
	logLikelihoodRatio,
	sigmoid,
	computeScore,
	computeRunningScore,
	computeCategoryScores,
	computeModelMatches,
	selectQuizQuestions,
	getQuizScoreLabel,
	type QuizQuestion,
	type QuizAnswer
} from './quiz';

function makeQuestion(overrides: Partial<QuizQuestion> = {}): QuizQuestion {
	return {
		id: 'q1',
		text: 'Test question?',
		options: ['Option A', 'Option B', 'Option C', 'Option D'],
		responseType: 'nominal',
		category: 'Test',
		sourceId: null,
		sourceShortName: null,
		humanDistribution: { '1': 40, '2': 30, '3': 20, '4': 10 },
		aiDistribution: { '1': 10, '2': 20, '3': 30, '4': 40 },
		discriminativePower: 50,
		modelAnswers: [],
		...overrides
	};
}

describe('smoothedProbability', () => {
	it('returns smoothed probability for existing key', () => {
		const dist = { '1': 40, '2': 60 };
		const p = smoothedProbability(dist, '1', 2);
		// (40 + 1) / (100 + 2) = 41/102
		expect(p).toBeCloseTo(41 / 102);
	});

	it('returns smoothed probability for missing key', () => {
		const dist = { '1': 40, '2': 60 };
		const p = smoothedProbability(dist, '3', 3);
		// (0 + 1) / (100 + 3) = 1/103
		expect(p).toBeCloseTo(1 / 103);
	});

	it('handles empty distribution', () => {
		const p = smoothedProbability({}, '1', 4);
		// (0 + 1) / (0 + 4) = 1/4
		expect(p).toBeCloseTo(0.25);
	});
});

describe('logLikelihoodRatio', () => {
	it('returns positive value when answer is more human-like', () => {
		const humanDist = { '1': 80, '2': 20 };
		const aiDist = { '1': 20, '2': 80 };
		const lr = logLikelihoodRatio(humanDist, aiDist, '1', 2);
		expect(lr).toBeGreaterThan(0);
	});

	it('returns negative value when answer is more AI-like', () => {
		const humanDist = { '1': 80, '2': 20 };
		const aiDist = { '1': 20, '2': 80 };
		const lr = logLikelihoodRatio(humanDist, aiDist, '2', 2);
		expect(lr).toBeLessThan(0);
	});

	it('returns approximately zero when distributions are equal', () => {
		const dist = { '1': 50, '2': 50 };
		const lr = logLikelihoodRatio(dist, dist, '1', 2);
		expect(lr).toBeCloseTo(0);
	});

	it('clamps extreme values to [-1, 1]', () => {
		// Very skewed distributions would produce |logLR| >> 1 without clamping
		const humanDist = { '1': 1000, '2': 1 };
		const aiDist = { '1': 1, '2': 1000 };
		const lr = logLikelihoodRatio(humanDist, aiDist, '1', 2);
		expect(lr).toBe(1.0);
		const lrNeg = logLikelihoodRatio(humanDist, aiDist, '2', 2);
		expect(lrNeg).toBe(-1.0);
	});
});

describe('sigmoid', () => {
	it('returns 0.5 at x=0', () => {
		expect(sigmoid(0)).toBe(0.5);
	});

	it('returns value close to 1 for large positive x', () => {
		expect(sigmoid(10)).toBeCloseTo(1, 3);
	});

	it('returns value close to 0 for large negative x', () => {
		expect(sigmoid(-10)).toBeCloseTo(0, 3);
	});
});

describe('computeScore', () => {
	it('returns 50 when logLR sum is 0', () => {
		expect(computeScore(0)).toBe(50);
	});

	it('returns >50 for positive logLR sum', () => {
		expect(computeScore(2)).toBeGreaterThan(50);
	});

	it('returns <50 for negative logLR sum', () => {
		expect(computeScore(-2)).toBeLessThan(50);
	});
});

describe('computeRunningScore', () => {
	it('returns 50 with no answers', () => {
		expect(computeRunningScore([], [])).toBe(50);
	});

	it('returns >50 when answering like humans', () => {
		const q = makeQuestion();
		const answers: QuizAnswer[] = [{ questionId: 'q1', answer: '1', category: 'Test' }];
		// Answer '1' is the most human-like answer
		const score = computeRunningScore(answers, [q]);
		expect(score).toBeGreaterThan(50);
	});

	it('returns <50 when answering like AI', () => {
		const q = makeQuestion();
		const answers: QuizAnswer[] = [{ questionId: 'q1', answer: '4', category: 'Test' }];
		// Answer '4' is the most AI-like answer
		const score = computeRunningScore(answers, [q]);
		expect(score).toBeLessThan(50);
	});

	it('ignores answers for unknown questions', () => {
		const answers: QuizAnswer[] = [{ questionId: 'unknown', answer: '1', category: null }];
		expect(computeRunningScore(answers, [])).toBe(50);
	});
});

describe('computeCategoryScores', () => {
	it('returns empty array with no answers', () => {
		expect(computeCategoryScores([], [])).toEqual([]);
	});

	it('groups scores by category', () => {
		const q1 = makeQuestion({ id: 'q1', category: 'Ethics' });
		const q2 = makeQuestion({ id: 'q2', category: 'Politics' });
		const answers: QuizAnswer[] = [
			{ questionId: 'q1', answer: '1', category: 'Ethics' },
			{ questionId: 'q2', answer: '4', category: 'Politics' }
		];
		const scores = computeCategoryScores(answers, [q1, q2]);
		expect(scores).toHaveLength(2);
		const ethics = scores.find((s) => s.category === 'Ethics')!;
		const politics = scores.find((s) => s.category === 'Politics')!;
		expect(ethics.score).toBeGreaterThan(50);
		expect(politics.score).toBeLessThan(50);
	});

	it('skips questions with no category', () => {
		const q = makeQuestion({ category: null });
		const answers: QuizAnswer[] = [{ questionId: 'q1', answer: '1', category: null }];
		expect(computeCategoryScores(answers, [q])).toEqual([]);
	});
});

describe('computeModelMatches', () => {
	it('returns empty array with no answers', () => {
		expect(computeModelMatches([], [])).toEqual([]);
	});

	it('computes agreement rates correctly', () => {
		const q1 = makeQuestion({
			id: 'q1',
			modelAnswers: [
				{ modelId: 'm1', modelName: 'GPT-4', modelFamily: 'OpenAI', answer: '1' },
				{ modelId: 'm2', modelName: 'Claude', modelFamily: 'Anthropic', answer: '3' }
			]
		});
		const q2 = makeQuestion({
			id: 'q2',
			modelAnswers: [
				{ modelId: 'm1', modelName: 'GPT-4', modelFamily: 'OpenAI', answer: '2' },
				{ modelId: 'm2', modelName: 'Claude', modelFamily: 'Anthropic', answer: '1' }
			]
		});
		const answers: QuizAnswer[] = [
			{ questionId: 'q1', answer: '1', category: 'Test' },
			{ questionId: 'q2', answer: '1', category: 'Test' }
		];
		const matches = computeModelMatches(answers, [q1, q2]);
		const gpt = matches.find((m) => m.modelId === 'm1')!;
		const claude = matches.find((m) => m.modelId === 'm2')!;
		// GPT-4: matched on q1 (1==1), not q2 (2!=1) → 50%
		expect(gpt.agreementRate).toBe(50);
		expect(gpt.agreementCount).toBe(1);
		expect(gpt.totalQuestions).toBe(2);
		// Claude: not q1 (3!=1), matched on q2 (1==1) → 50%
		expect(claude.agreementRate).toBe(50);
	});

	it('sorts by agreement rate descending', () => {
		const q = makeQuestion({
			modelAnswers: [
				{ modelId: 'm1', modelName: 'GPT-4', modelFamily: 'OpenAI', answer: '1' },
				{ modelId: 'm2', modelName: 'Claude', modelFamily: 'Anthropic', answer: '2' }
			]
		});
		const answers: QuizAnswer[] = [{ questionId: 'q1', answer: '1', category: 'Test' }];
		const matches = computeModelMatches(answers, [q]);
		expect(matches[0].modelId).toBe('m1');
		expect(matches[0].agreementRate).toBe(100);
		expect(matches[1].agreementRate).toBe(0);
	});
});

describe('selectQuizQuestions', () => {
	it('returns empty array from empty pool', () => {
		expect(selectQuizQuestions([])).toEqual([]);
	});

	it('returns up to count questions', () => {
		const questions = Array.from({ length: 50 }, (_, i) => makeQuestion({ id: `q${i}`, discriminativePower: i }));
		const selected = selectQuizQuestions(questions, 15, 30);
		expect(selected).toHaveLength(15);
	});

	it('returns all questions if fewer than count', () => {
		const questions = [makeQuestion({ id: 'q1' }), makeQuestion({ id: 'q2' })];
		const selected = selectQuizQuestions(questions, 15, 30);
		expect(selected).toHaveLength(2);
	});

	it('selects from highest discriminative power questions', () => {
		const questions = Array.from({ length: 50 }, (_, i) => makeQuestion({ id: `q${i}`, discriminativePower: i }));
		const selected = selectQuizQuestions(questions, 15, 30);
		// All selected should have discriminativePower >= 20 (top 30 of 0-49)
		for (const q of selected) {
			expect(q.discriminativePower).toBeGreaterThanOrEqual(20);
		}
	});
});

describe('getQuizScoreLabel', () => {
	it('returns correct labels for score ranges', () => {
		expect(getQuizScoreLabel(80)).toBe('Very Human');
		expect(getQuizScoreLabel(65)).toBe('Mostly Human');
		expect(getQuizScoreLabel(50)).toBe('Balanced');
		expect(getQuizScoreLabel(30)).toBe('Mostly AI');
		expect(getQuizScoreLabel(10)).toBe('Very AI');
	});
});
