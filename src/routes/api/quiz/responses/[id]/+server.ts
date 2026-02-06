// ABOUTME: PUT and PATCH endpoints for updating quiz responses.
// ABOUTME: PUT updates answers/scores; PATCH updates demographic details.

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getQuizResponse, updateQuizResponseAnswers, updateQuizResponseDetails } from '$lib/db/queries';
import type { QuizResponseDetails, RespondentType } from '$lib/db/types';

const VALID_CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];
const VALID_AGE_GROUPS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const VALID_GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
const VALID_EDUCATION = ['Less than secondary', 'Secondary', 'Post-secondary non-tertiary', 'Tertiary'];
const VALID_RESPONDENT_TYPES: RespondentType[] = ['human', 'ai'];

function validateInList(value: unknown, list: string[]): string | null {
	if (typeof value !== 'string') return null;
	return list.includes(value) ? value : null;
}

export const PUT: RequestHandler = async ({ params, request, platform }) => {
	if (!platform?.env?.DB) {
		return json({ error: 'Database not available' }, { status: 500 });
	}

	const record = await getQuizResponse(platform.env.DB, params.id);
	if (!record) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const body = (await request.json()) as any;
	const { answers } = body;

	if (!Array.isArray(answers) || answers.length < 1) {
		return json({ error: 'Invalid answers' }, { status: 400 });
	}

	const updateData: Parameters<typeof updateQuizResponseAnswers>[2] = {
		answers: JSON.stringify(answers),
		question_count: answers.length
	};

	if (typeof body.score === 'number') updateData.score = body.score;
	if (typeof body.score_label === 'string') updateData.score_label = body.score_label;
	if (Array.isArray(body.category_scores)) updateData.category_scores = JSON.stringify(body.category_scores);
	if (Array.isArray(body.model_matches)) updateData.model_matches = JSON.stringify(body.model_matches);
	if (VALID_RESPONDENT_TYPES.includes(body.respondent_type)) updateData.respondent_type = body.respondent_type;

	await updateQuizResponseAnswers(platform.env.DB, params.id, updateData);
	return json({ ok: true });
};

export const PATCH: RequestHandler = async ({ params, request, platform }) => {
	if (!platform?.env?.DB) {
		return json({ error: 'Database not available' }, { status: 500 });
	}

	const record = await getQuizResponse(platform.env.DB, params.id);
	if (!record) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const body = (await request.json()) as any;
	const details: QuizResponseDetails = {};

	// Allow setting respondent_type via PATCH too
	if (VALID_RESPONDENT_TYPES.includes(body.respondent_type)) {
		// Update respondent_type via the answers update path
		await updateQuizResponseAnswers(platform.env.DB, params.id, {
			answers: record.answers,
			question_count: record.question_count,
			respondent_type: body.respondent_type
		});
	}

	const respondentType = body.respondent_type || record.respondent_type;
	if (respondentType === 'human') {
		if (body.continent) details.continent = validateInList(body.continent, VALID_CONTINENTS) ?? undefined;
		if (body.age_group) details.age_group = validateInList(body.age_group, VALID_AGE_GROUPS) ?? undefined;
		if (body.gender) details.gender = validateInList(body.gender, VALID_GENDERS) ?? undefined;
		if (body.education_level)
			details.education_level = validateInList(body.education_level, VALID_EDUCATION) ?? undefined;
	} else if (respondentType === 'ai') {
		if (typeof body.ai_model_name === 'string' && body.ai_model_name.trim()) {
			details.ai_model_name = body.ai_model_name.trim().slice(0, 200);
		}
	}

	if (Object.keys(details).length > 0) {
		await updateQuizResponseDetails(platform.env.DB, params.id, details);
	}
	return json({ ok: true });
};
