// ABOUTME: Homepage server loader — blog listing with sidebar data.
// ABOUTME: Loads blog posts, quiz gateway state, and random poll questions for sidebar.

import { getSortedPosts } from '$lib/blog/posts';
import { loadQuestionsWithStats, type QuestionWithStats } from '$lib/db/question-stats';
import { loadMapsData } from '$lib/db/maps-data';
import { getQuizResponse } from '$lib/db/queries';
import { getQuizScoreLabel } from '$lib/quiz';
import type { ModelMatch } from '$lib/quiz';
import type { PageServerLoad } from './$types';

// Only IDs needed by preview components (ScoreExplainer + EpistemologicalMap)
const SCORE_EXAMPLE_IDS = {
	alignment: { high: 'VNQarv4RxrvJ', low: 'Z5gsiDJclSrr' },
	consensus: { high: 'PZ5s0TcIaSL3', low: 'ruVIxAoxdomy' },
	confidence: { high: 'PEN3oM2qtwoR', low: '0SHeshdseghj' }
};

const QUADRANT_QUESTION_IDS: Record<string, string> = {
	'upper-right': 'eH4aluda0upg',
	'upper-left': 'dHaIkEfJtuaw',
	'lower-right': 'etKeFwykSVlC',
	'lower-left': 'PQ50k07N0NUt'
};

interface QuizGateway {
	mode: 'question' | 'result';
	question?: { id: string; text: string; options: string[] };
	score?: number;
	scoreLabel?: string;
	topMatch?: { modelName: string; agreementRate: number };
	answerCount?: number;
}

export const load: PageServerLoad = async ({ platform, cookies }) => {
	const posts = getSortedPosts();

	const emptyData = {
		posts,
		postData: {
			modelCount: 0,
			questionCount: 0,
			featuredQuestions: {} as Record<string, QuestionWithStats>,
			questions: [] as {
				id: string;
				text: string;
				category: string;
				alignment: number;
				consensus: number;
				confidence: number;
			}[],
			quadrantQuestionIds: QUADRANT_QUESTION_IDS,
			scoreExamples: SCORE_EXAMPLE_IDS
		},
		quizGateway: { mode: 'question' as const } as QuizGateway,
		sidebarQuestions: [] as QuestionWithStats[]
	};

	if (!platform?.env?.DB) return emptyData;
	const db = platform.env.DB;

	const [allQuestions, mapsData] = await Promise.all([
		loadQuestionsWithStats(db, { status: 'published' }),
		loadMapsData(db)
	]);

	// Blog post preview data
	const featuredSet = new Set<string>();
	for (const id of Object.values(QUADRANT_QUESTION_IDS)) featuredSet.add(id);
	for (const pair of Object.values(SCORE_EXAMPLE_IDS)) {
		featuredSet.add(pair.high);
		featuredSet.add(pair.low);
	}
	const featuredQuestions: Record<string, QuestionWithStats> = {};
	for (const q of allQuestions) {
		if (featuredSet.has(q.id)) featuredQuestions[q.id] = q;
	}

	const modelCountResult = await db
		.prepare('SELECT COUNT(*) as count FROM models WHERE active = 1')
		.first<{ count: number }>();

	// Quiz gateway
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
			quizGateway = { mode: 'question', question: findHookQuestion(allQuestions) };
		}
	} else {
		quizGateway = { mode: 'question', question: findHookQuestion(allQuestions) };
	}

	// Pick 3 random questions with scores for sidebar
	const withScores = allQuestions.filter(
		(q) => q.humanSimilarity !== null && q.aiConsensus !== null && q.modelCount > 0
	);
	const sidebarQuestions = pickRandom(withScores, 3);

	return {
		posts,
		postData: {
			modelCount: modelCountResult?.count ?? 0,
			questionCount: allQuestions.length,
			featuredQuestions,
			questions: mapsData.questions,
			quadrantQuestionIds: QUADRANT_QUESTION_IDS,
			scoreExamples: SCORE_EXAMPLE_IDS
		},
		quizGateway,
		sidebarQuestions
	};
};

function findHookQuestion(questions: QuestionWithStats[]): { id: string; text: string; options: string[] } | undefined {
	const withScores = questions
		.filter((q) => q.humanSimilarity !== null && q.options.length > 0)
		.sort((a, b) => a.humanSimilarity! - b.humanSimilarity!);
	const q = withScores[0];
	if (!q) return undefined;
	return { id: q.id, text: q.text, options: q.options };
}

function pickRandom<T>(arr: T[], n: number): T[] {
	const shuffled = [...arr].sort(() => Math.random() - 0.5);
	return shuffled.slice(0, n);
}
