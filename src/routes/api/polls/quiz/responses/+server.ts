// ABOUTME: POST endpoint to create a quiz response record with cookie session.
// ABOUTME: Accepts just answers for incremental saving; sets quiz_session cookie.

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createQuizResponse } from '$lib/db/queries';

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
	if (!platform?.env?.DB) {
		return json({ error: 'Database not available' }, { status: 500 });
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const body = (await request.json()) as any;
	const { answers } = body;

	if (!Array.isArray(answers) || answers.length < 1) {
		return json({ error: 'Invalid answers' }, { status: 400 });
	}

	const record = await createQuizResponse(platform.env.DB, {
		answers: JSON.stringify(answers),
		question_count: answers.length
	});

	cookies.set('quiz_session', record.id, {
		path: '/quiz',
		httpOnly: true,
		secure: url.protocol === 'https:',
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * 365 // 1 year
	});

	return json({ id: record.id }, { status: 201 });
};
