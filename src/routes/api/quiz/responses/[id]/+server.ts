// ABOUTME: PATCH endpoint to update quiz response with demographic details.
// ABOUTME: Accepts human demographics or AI model name based on respondent type.

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getQuizResponse, updateQuizResponseDetails } from '$lib/db/queries';
import type { QuizResponseDetails } from '$lib/db/types';

const VALID_CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];
const VALID_AGE_GROUPS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const VALID_GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
const VALID_EDUCATION = ['Less than secondary', 'Secondary', 'Post-secondary non-tertiary', 'Tertiary'];

function validateInList(value: unknown, list: string[]): string | null {
	if (typeof value !== 'string') return null;
	return list.includes(value) ? value : null;
}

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

	if (record.respondent_type === 'human') {
		if (body.continent) details.continent = validateInList(body.continent, VALID_CONTINENTS) ?? undefined;
		if (body.age_group) details.age_group = validateInList(body.age_group, VALID_AGE_GROUPS) ?? undefined;
		if (body.gender) details.gender = validateInList(body.gender, VALID_GENDERS) ?? undefined;
		if (body.education_level)
			details.education_level = validateInList(body.education_level, VALID_EDUCATION) ?? undefined;
	} else if (record.respondent_type === 'ai') {
		if (typeof body.ai_model_name === 'string' && body.ai_model_name.trim()) {
			details.ai_model_name = body.ai_model_name.trim().slice(0, 200);
		}
	}

	await updateQuizResponseDetails(platform.env.DB, params.id, details);
	return json({ ok: true });
};
