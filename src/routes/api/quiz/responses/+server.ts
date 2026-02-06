// ABOUTME: POST endpoint to create a quiz response record.
// ABOUTME: Accepts respondent_type, score, answers, and computed results.

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createQuizResponse } from '$lib/db/queries';
import type { RespondentType } from '$lib/db/types';

const VALID_RESPONDENT_TYPES: RespondentType[] = ['human', 'ai'];

export const POST: RequestHandler = async ({ request, platform }) => {
	if (!platform?.env?.DB) {
		return json({ error: 'Database not available' }, { status: 500 });
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const body = (await request.json()) as any;
	const { respondent_type, score, score_label, answers, category_scores, model_matches, question_count } = body;

	if (!VALID_RESPONDENT_TYPES.includes(respondent_type)) {
		return json({ error: 'Invalid respondent_type' }, { status: 400 });
	}
	if (typeof score !== 'number' || typeof score_label !== 'string') {
		return json({ error: 'Invalid score or score_label' }, { status: 400 });
	}
	if (!Array.isArray(answers) || !Array.isArray(category_scores) || !Array.isArray(model_matches)) {
		return json({ error: 'Invalid answers, category_scores, or model_matches' }, { status: 400 });
	}
	if (typeof question_count !== 'number' || question_count < 1) {
		return json({ error: 'Invalid question_count' }, { status: 400 });
	}

	const record = await createQuizResponse(platform.env.DB, {
		respondent_type,
		score,
		score_label,
		answers: JSON.stringify(answers),
		category_scores: JSON.stringify(category_scores),
		model_matches: JSON.stringify(model_matches),
		question_count
	});

	return json({ id: record.id }, { status: 201 });
};
